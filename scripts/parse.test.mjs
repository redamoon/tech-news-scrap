import test from "node:test";
import assert from "node:assert/strict";
import { parseScrapMarkdown, normalizeCategory } from "./parse.mjs";

test("parses front matter, topics, and sources", () => {
  const scrap = parseScrapMarkdown(
    `---
date: 2026-12-04
title: テスト
highlight: ハイライト
tags:
  - AI
---

> 導入

## 見出し

- カテゴリ: Frontend
- 要点: 要約です。
- 出典: [公式](https://example.com/a)

補足です。
`,
    "2026-12-04.md",
  );

  assert.equal(scrap.date, "2026-12-04");
  assert.equal(scrap.topics.length, 1);
  assert.equal(scrap.topics[0].category, "Frontend");
  assert.equal(scrap.topics[0].summary, "要約です。");
  assert.equal(scrap.topics[0].sources[0].url, "https://example.com/a");
  assert.equal(scrap.topics[0].bodyMarkdown, "補足です。");
  assert.deepEqual(scrap.tags, ["AI", "Frontend"]);
});

test("normalizes aliases and YAML dates", () => {
  assert.equal(normalizeCategory(".NET"), "C/C++/C#");
  const scrap = parseScrapMarkdown("---\ndate: 2026-12-03\n---\n\n## A\n\n- カテゴリ: 脆弱性\n", "x.md");
  assert.equal(scrap.date, "2026-12-03");
  assert.equal(scrap.topics[0].category, "Security");
});
