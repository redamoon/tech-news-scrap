import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectFacets, collectPickups, parseScrapMarkdown } from "./parse.mjs";
import { renderIndex } from "./render.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("index markup highlights pickup, search, and per-topic cards", async () => {
  const site = JSON.parse(await fs.readFile(path.join(root, "site.config.json"), "utf8"));
  const raw = await fs.readFile(path.join(root, "scraps", "2026-12-03.md"), "utf8");
  const scrap = parseScrapMarkdown(raw, "2026-12-03.md");
  const html = renderIndex({
    site,
    scraps: [scrap],
    facets: collectFacets([scrap]),
    currentPeriod: scrap.period,
    pickups: collectPickups([scrap]),
  });

  assert.match(html, /class="search-bar"/);
  assert.match(html, /class="pickup"/);
  assert.match(html, /class="pickup-card"/);
  assert.match(html, /class="search-icon"/);
  assert.match(html, /class="search-hotkey"/);
  assert.match(html, /class="topic-preview-card"/);
  assert.match(html, /class="chip-mark tag-ai"/);
  assert.match(html, /data-search-input/);
  assert.ok(
    html.indexOf("data-search-input") < html.indexOf('class="pickup"'),
    "search should appear above the pickup section",
  );
});

test("styles keep pickup contrast, searchable input, and a scrollable sidebar", async () => {
  const css = await fs.readFile(path.join(root, "src", "assets", "style.css"), "utf8");
  assert.match(css, /--pickup-bg:/);
  assert.match(css, /--pickup-card-bg:/);
  assert.match(css, /\.sidebar\s*\{[\s\S]*max-height:\s*calc\(100dvh/);
  assert.match(css, /\.sidebar\s*\{[\s\S]*overflow-y:\s*auto/);
  assert.match(css, /\.search-bar\s*\{[\s\S]*position:\s*sticky/);
  assert.match(css, /\.search-icon\s*\{/);
  assert.match(css, /\.topic-preview-card\s*\{/);
  assert.match(css, /\.chip-mark\s*\{[\s\S]*0\.48rem/);
  assert.match(css, /\.tag::before\s*\{[\s\S]*0\.42rem/);
});
