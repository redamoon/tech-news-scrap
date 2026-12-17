import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "./build.mjs";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

function scrap(date, title) {
  return `---
date: ${date}
title: ${title}
highlight: ハイライト
---

## 記事トピック

- カテゴリ: AI / LLM
- 要旨: 記事の要旨
- 出典: [記事](https://example.com/article)

## Xトピック

- カテゴリ: AI / LLM
- タグ: X
- 要旨: 投稿の要旨
- 出典: [投稿](https://x.com/example/status/1)
`;
}

test("rollover preserves shared day URLs and fragment targets", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "tech-news-rollover-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const oldDate = "2026-12-06";
  const newDate = "2027-01-04";
  const site = JSON.parse(await fs.readFile(path.join(projectRoot, "site.config.json"), "utf8"));
  await fs.writeFile(path.join(root, "site.config.json"), JSON.stringify({ ...site, currentPeriod: "2027-H1" }));
  await fs.mkdir(path.join(root, "scraps"));
  await fs.mkdir(path.join(root, "src"));
  await fs.cp(path.join(projectRoot, "src", "assets"), path.join(root, "src", "assets"), { recursive: true });
  await fs.writeFile(path.join(root, "scraps", `${oldDate}.md`), scrap(oldDate, "旧半期の記事"));
  await fs.writeFile(path.join(root, "scraps", `${newDate}.md`), scrap(newDate, "新半期の記事"));

  await buildSite(root);

  const dist = path.join(root, "dist");
  const read = (name) => fs.readFile(path.join(dist, name), "utf8");
  const archivePath = `archive/2026-H2/days/${oldDate}.html`;
  const archived = await read(archivePath);
  const legacy = await read(`days/${oldDate}.html`);
  for (const html of [archived, legacy]) {
    assert.match(html, /旧半期の記事/);
    for (const fragment of ["articles", "x", "topic-1", "topic-2"]) {
      assert.ok(html.includes(`id="${fragment}"`), `missing fragment #${fragment}`);
    }
  }
  assert.ok(legacy.includes(`rel="canonical" href="${site.baseUrl}/${archivePath}"`));
  assert.match(legacy, /href="\.\.\/assets\/style\.css"/);
  assert.match(legacy, /src="\.\.\/assets\/app\.js"/);
  assert.match(legacy, /href="\.\.\/archive\/2026-H2\//);
  assert.match(archived, /href="\.\.\/\.\.\/\.\.\/assets\/style\.css"/);

  assert.match(await read(`days/${newDate}.html`), /新半期の記事/);
  await assert.rejects(read(`archive/2027-H1/days/${newDate}.html`), { code: "ENOENT" });
  assert.doesNotMatch(await read("index.html"), /旧半期の記事/);
  assert.doesNotMatch(await read("days/index.html"), /2026-12-06/);
});
