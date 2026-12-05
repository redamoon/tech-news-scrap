import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  categorySearchText,
  collectPickups,
  currentPeriodKey,
  isXTopic,
  isXUrl,
  normalizeCategory,
  parseScrapMarkdown,
  partitionScraps,
  periodKey,
  periodLabel,
  splitTopics,
} from "./parse.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("parses front matter, topics, 要旨, and sources", () => {
  const scrap = parseScrapMarkdown(
    `---
date: 2026-12-04
title: テスト
highlight: ハイライト
tags:
  - AI / LLM
---

> 導入

## 見出し

- カテゴリ: Frontend
- タグ: Cursor
- pickup: true
- 要旨: 要約です。
- 出典: [公式](https://example.com/a)

### 背景

前提です。

補足です。
`,
    "2026-12-04.md",
  );

  assert.equal(scrap.date, "2026-12-04");
  assert.equal(scrap.period, "2026-H2");
  assert.equal(scrap.topics.length, 1);
  assert.equal(scrap.topics[0].category, "Frontend / UI");
  assert.equal(scrap.topics[0].pickup, true);
  assert.equal(scrap.topics[0].summary, "要約です。");
  assert.equal(scrap.topics[0].sources[0].url, "https://example.com/a");
  assert.ok(scrap.topics[0].sections.some((section) => section.heading === "背景"));
  assert.deepEqual(scrap.tags, ["AI / LLM", "Frontend / UI", "Cursor"]);
});

test("normalizes aliases and YAML dates", () => {
  assert.equal(normalizeCategory(".NET"), "C / C++ / .NET");
  assert.equal(normalizeCategory("脆弱性"), "脆弱性情報");
  assert.equal(normalizeCategory("AI"), "AI / LLM");
  assert.equal(normalizeCategory("macOS"), "Mac");
  assert.equal(normalizeCategory("Books"), "技術書");
  assert.equal(normalizeCategory("スクラム"), "アジャイル");
  assert.equal(normalizeCategory("チーム開発"), "アジャイル");
  assert.equal(normalizeCategory("XP"), "アジャイル");
  assert.equal(normalizeCategory("エクストリームプログラミング"), "アジャイル");
  assert.equal(normalizeCategory("extreme programming"), "アジャイル");
  assert.equal(normalizeCategory("React"), "Frontend / UI");
  const agileSearch = categorySearchText("アジャイル");
  assert.match(agileSearch, /チーム開発/);
  assert.match(agileSearch, /スクラム/);
  assert.match(agileSearch, /XP/);
  assert.match(agileSearch, /エクストリームプログラミング/);
  const scrap = parseScrapMarkdown("---\ndate: 2026-12-03\n---\n\n## A\n\n- カテゴリ: 脆弱性\n", "x.md");
  assert.equal(scrap.date, "2026-12-03");
  assert.equal(scrap.topics[0].category, "脆弱性情報");
});

test("splits half-year periods at June and July", () => {
  assert.equal(periodKey("2026-06-30"), "2026-H1");
  assert.equal(periodKey("2026-07-01"), "2026-H2");
  assert.equal(periodLabel("2026-H1"), "2026年上半期（1〜6月）");
  assert.equal(periodLabel("2026-H2"), "2026年下半期（7〜12月）");
  assert.equal(currentPeriodKey(new Date("2026-12-03T00:00:00Z")), "2026-H2");
  assert.equal(currentPeriodKey(new Date("2026-12-03T00:00:00Z"), "2025-H1"), "2025-H1");
});

test("keeps current half-year on top and groups the rest into archives", () => {
  const scraps = [
    { date: "2026-12-03", period: "2026-H2", topics: [{ title: "a" }] },
    { date: "2026-06-30", period: "2026-H1", topics: [{ title: "b" }, { title: "c" }] },
  ];
  const { current, archivePeriods } = partitionScraps(scraps, "2026-H2");
  assert.equal(current.length, 1);
  assert.equal(current[0].date, "2026-12-03");
  assert.equal(archivePeriods.length, 1);
  assert.equal(archivePeriods[0].key, "2026-H1");
  assert.equal(archivePeriods[0].dayCount, 1);
  assert.equal(archivePeriods[0].topicCount, 2);
});

test("collects the latest four pickup topics and fills the rest", () => {
  const marked = parseScrapMarkdown(
    `---
date: 2026-12-03
---

## 指定A

- カテゴリ: Mac
- pickup: true
- 要旨: a

## 指定B

- カテゴリ: 技術書
- ピックアップ: true
- 要旨: b

## 穴埋め

- カテゴリ: Rust
- 要旨: c
`,
    "2026-12-03.md",
  );
  const older = parseScrapMarkdown(
    `---
date: 2026-12-01
pickup:
  - フロント指定
---

## フロント指定

- カテゴリ: アジャイル
- 要旨: d

## 古い指定

- カテゴリ: Frontend / UI
- pickup: true
- 要旨: e
`,
    "2026-12-01.md",
  );

  const four = collectPickups([marked, older], 4);
  assert.deepEqual(
    four.map((item) => item.topic.title),
    ["指定A", "指定B", "フロント指定", "古い指定"],
  );
  assert.equal(four.every((item) => item.pickup && !item.fallback), true);

  const filled = collectPickups([marked], 4);
  assert.equal(filled.length, 3);
  assert.equal(filled[2].topic.title, "穴埋め");
  assert.equal(filled[2].fallback, true);
});

test("classifies X posts by tag or x.com / twitter.com source URL", () => {
  assert.equal(isXUrl("https://x.com/user/status/1"), true);
  assert.equal(isXUrl("https://twitter.com/user/status/1"), true);
  assert.equal(isXUrl("https://mobile.twitter.com/user/status/1"), true);
  assert.equal(isXUrl("https://example.com/x.com"), false);
  assert.equal(isXUrl("https://grok.com/status"), false);

  const tagged = {
    tags: ["X"],
    labels: ["AI / LLM", "X"],
    sources: [{ url: "https://example.com" }],
  };
  const fromUrl = {
    tags: [],
    labels: ["AI / LLM"],
    sources: [{ url: "https://x.com/dev/status/9" }],
  };
  const article = {
    tags: ["Anthropic"],
    labels: ["AI / LLM", "Anthropic"],
    sources: [{ url: "https://github.com/example" }],
  };
  assert.equal(isXTopic(tagged), true);
  assert.equal(isXTopic(fromUrl), true);
  assert.equal(isXTopic(article), false);

  const { articles, posts } = splitTopics([article, tagged, fromUrl]);
  assert.equal(articles.length, 1);
  assert.equal(posts.length, 2);
  assert.deepEqual(posts.map((item) => item.index), [2, 3]);
});

test("parses the 2026-12-03 production scrap with 12 topics and 4 pickups", async () => {
  const fileName = "2026-12-03.md";
  const raw = await fs.readFile(path.join(root, "scraps", fileName), "utf8");
  const scrap = parseScrapMarkdown(raw, fileName);
  const pickups = scrap.topics.filter((topic) => topic.pickup);

  assert.equal(scrap.date, "2026-12-03");
  assert.equal(scrap.period, "2026-H2");
  assert.equal(scrap.title.includes("サンプル"), false);
  assert.equal(scrap.topics.length, 12);
  assert.equal(pickups.length, 4);
  assert.equal(scrap.topics.every((topic) => topic.summary.length > 0), true);
  assert.equal(scrap.topics.every((topic) => topic.sources.length > 0), true);
  assert.deepEqual(
    pickups.map((topic) => topic.title),
    [
      "Cursor が Grok Build に統合、Agents Window を全面書き換え",
      "Claude Managed Agents が Amazon Bedrock でプレビュー、Claude が AWS AI Factories でオンプレ提供へ",
      "Chrome が WebMCP の Shopify 事例を公開、チェックアウトで 2.7 倍高速・58% 低コスト",
      ".NET 11 の Runtime Async：コードは変えずに async をランタイム側へ",
    ],
  );
});
