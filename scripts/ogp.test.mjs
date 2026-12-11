import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseScrapMarkdown } from "./parse.mjs";
import {
  DEFAULT_BASE_URL,
  OG_HEIGHT,
  OG_WIDTH,
  absoluteUrl,
  generateDayOgPng,
  generateDefaultOgPng,
  loadOgFont,
  ogImageUrl,
  pageCanonicalPath,
  readPngSize,
  selectOgHeadlines,
  truncateOgText,
  writeOgImages,
} from "./ogp.mjs";

const site = {
  title: "tech-news-scrap",
  tagline: "毎日の開発者向け技術ニュース・スクラップ",
  ogSubtitle: "毎朝の技術ニューススクラップ",
  description: "desc",
  lang: "ja",
  baseUrl: DEFAULT_BASE_URL,
};

function scrapFromMarkdown(raw, fileName) {
  return parseScrapMarkdown(raw, fileName);
}

test("truncateOgText keeps short titles and ellipsizes long ones", () => {
  assert.equal(truncateOgText("短い見出し"), "短い見出し");
  const long = "あ".repeat(60);
  const truncated = truncateOgText(long, 52);
  assert.equal(truncated.endsWith("…"), true);
  assert.equal(truncated.length, 53);
});

test("selectOgHeadlines prefers pickup topics then falls back to first items", () => {
  const scrap = scrapFromMarkdown(
    `---
date: 2026-12-11
title: テスト
---

## 先頭の通常記事

- カテゴリ: Rust
- 要旨: a

## 指定ピックアップA

- カテゴリ: AI / LLM
- pickup: true
- 要旨: b

## 指定ピックアップB

- カテゴリ: Frontend / UI
- pickup: true
- 要旨: c

## 後続の通常記事

- カテゴリ: Mac
- 要旨: d
`,
    "2026-12-11.md",
  );

  assert.deepEqual(selectOgHeadlines(scrap, 3), [
    "指定ピックアップA",
    "指定ピックアップB",
    "先頭の通常記事",
  ]);
  assert.deepEqual(selectOgHeadlines(scrap, 2), ["指定ピックアップA", "指定ピックアップB"]);

  const unmarked = scrapFromMarkdown(
    `---
date: 2026-12-10
---

## 一つ目

- カテゴリ: Mac

## 二つ目

- カテゴリ: Rust
`,
    "2026-12-10.md",
  );
  assert.deepEqual(selectOgHeadlines(unmarked), ["一つ目", "二つ目"]);
});

test("canonical and OGP image URLs are absolute under the GitHub Pages origin", () => {
  assert.equal(absoluteUrl(site, "/"), `${DEFAULT_BASE_URL}/`);
  assert.equal(pageCanonicalPath("home"), "/");
  assert.equal(pageCanonicalPath("day", { date: "2026-12-11" }), "/days/2026-12-11.html");
  assert.equal(
    pageCanonicalPath("archive-day", { date: "2026-06-30", period: "2026-H1" }),
    "/archive/2026-H1/days/2026-06-30.html",
  );
  assert.equal(ogImageUrl(site), `${DEFAULT_BASE_URL}/assets/ogp/default.png`);
  assert.equal(ogImageUrl(site, "2026-12-11"), `${DEFAULT_BASE_URL}/assets/ogp/2026-12-11.png`);
});

test("OGP PNGs are 1200x630 and writeOgImages emits default plus day files", async () => {
  const font = await loadOgFont();
  const defaultPng = await generateDefaultOgPng(site, font);
  const defaultSize = readPngSize(defaultPng);
  assert.equal(defaultSize.width, OG_WIDTH);
  assert.equal(defaultSize.height, OG_HEIGHT);

  const scrap = scrapFromMarkdown(
    `---
date: 2026-12-11
title: 2026年12月11日の技術ニュース
highlight: ハイライト
---

## Microsoft、IIS の新しいゼロデイを定例外で修正するとても長い見出しです

- カテゴリ: 脆弱性情報
- pickup: true
- 要旨: a

## Anthropic、Claude Duet を一般提供

- カテゴリ: AI / LLM
- pickup: true
- 要旨: b

## 通常の三本目

- カテゴリ: Mac
- 要旨: c
`,
    "2026-12-11.md",
  );
  const dayPng = await generateDayOgPng(site, scrap, font);
  const daySize = readPngSize(dayPng);
  assert.equal(daySize.width, OG_WIDTH);
  assert.equal(daySize.height, OG_HEIGHT);

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "ogp-"));
  const result = await writeOgImages({
    dist: tmp,
    site,
    scraps: [scrap, { ...scrap, date: "2026-12-10", topics: scrap.topics.slice(1) }],
  });
  assert.equal(result.defaultCount, 1);
  assert.equal(result.dayCount, 2);
  const files = await fs.readdir(path.join(tmp, "assets", "ogp"));
  assert.deepEqual(files.sort(), ["2026-12-10.png", "2026-12-11.png", "default.png"]);
});
