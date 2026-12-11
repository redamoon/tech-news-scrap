import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectFacets, collectPickups, parseScrapMarkdown } from "./parse.mjs";
import {
  DAYS_PAGE_SIZE,
  paginateItems,
  pickupExcerpt,
  renderArchiveIndex,
  renderDay,
  renderDaysIndex,
  renderIndex,
  renderNotFound,
  renderPeriodIndex,
} from "./render.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function fakeScrap(date, extras = {}) {
  return {
    date,
    period: "2026-H2",
    title: `${date}の技術ニュース`,
    highlight: `${date}のハイライト`,
    tags: ["AI / LLM"],
    introMarkdown: "",
    topics: [
      {
        title: "記事トピック",
        category: "AI / LLM",
        tags: [],
        labels: ["AI / LLM"],
        summary: "要旨です",
        sources: [{ label: "公式", url: "https://example.com/a" }],
        pickup: false,
        bodyMarkdown: "",
        leadMarkdown: "",
        sections: [],
      },
    ],
    fileName: `${date}.md`,
    ...extras,
  };
}

test("index markup shows latest-day pickup, tabs, and topic cards", async () => {
  const site = JSON.parse(await fs.readFile(path.join(root, "site.config.json"), "utf8"));
  const raw = await fs.readFile(path.join(root, "scraps", "2026-12-03.md"), "utf8");
  const scrap = parseScrapMarkdown(raw, "2026-12-03.md");
  const older = fakeScrap("2026-12-02");
  const html = renderIndex({
    site,
    scrap,
    currentPeriod: scrap.period,
    pickups: collectPickups([scrap]),
  });

  assert.match(html, /class="pickup"/);
  assert.match(html, /class="pickup-card"/);
  assert.match(html, /class="topic-preview-card"/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /href="#articles"/);
  assert.match(html, /href="\.\/days\/"/);
  assert.match(html, /日別一覧を見る/);
  assert.doesNotMatch(html, /class="search-bar"/);
  assert.doesNotMatch(html, /2026-12-02/);
  assert.ok(!html.includes(older.title));

  const firstPickup = collectPickups([scrap])[0];
  const excerpt = pickupExcerpt(firstPickup.topic.summary);
  assert.ok(excerpt.endsWith("…"));
  assert.ok(excerpt.length <= 33);
  assert.ok(html.includes(`class="pickup-excerpt">${excerpt}`));
  assert.ok(
    html.includes(`class="topic-preview-summary">${firstPickup.topic.summary}`),
    "full summaries remain on the latest-day topic cards",
  );
});

test("index and day pages split X posts into a counted tab", () => {
  const site = {
    title: "tech-news-scrap",
    tagline: "tagline",
    description: "desc",
    lang: "ja",
  };
  const scrap = parseScrapMarkdown(
    `---
date: 2026-12-04
title: タブ確認
highlight: ハイライト
---

## 普通の記事

- カテゴリ: AI / LLM
- 要旨: 記事です。
- 出典: [公式](https://example.com/article)

## Xのポスト

- カテゴリ: AI / LLM
- タグ: X
- 要旨: ポストです。
- 出典: [投稿](https://x.com/example/status/1)

## Twitter出典

- カテゴリ: Frontend / UI
- 要旨: 旧ドメインです。
- 出典: [tweet](https://twitter.com/example/status/2)
`,
    "2026-12-04.md",
  );

  const index = renderIndex({ site, scrap, currentPeriod: scrap.period, pickups: collectPickups([scrap]) });
  assert.match(index, />記事 <span class="tab-count">1<\/span>/);
  assert.match(index, />X <span class="tab-count">2<\/span>/);
  assert.match(index, /id="articles"/);
  assert.match(index, /id="x"/);
  assert.match(index, /href="#x"/);
  assert.doesNotMatch(index, /aria-disabled="true"/);

  const day = renderDay({ site, scrap, prev: null, next: null, currentPeriod: scrap.period });
  assert.match(day, /role="tablist"/);
  assert.match(day, /id="topic-1"/);
  assert.match(day, /id="topic-2"/);
  assert.match(day, /id="topic-3"/);
  assert.match(day, /data-topic-kind="x"/);
  assert.match(day, /href="\.\//);
});

test("days without X posts expose a disabled X tab and keep article content readable", () => {
  const site = {
    title: "tech-news-scrap",
    tagline: "tagline",
    description: "desc",
    lang: "ja",
  };
  const scrap = fakeScrap("2026-12-05");
  const html = renderDay({ site, scrap, prev: null, next: null, currentPeriod: scrap.period });
  assert.match(html, />記事 <span class="tab-count">1<\/span>/);
  assert.match(html, /aria-disabled="true"/);
  assert.match(html, />X <span class="tab-count">0<\/span>/);
  assert.doesNotMatch(html, /id="x"/);
  assert.match(html, /id="articles"/);
  assert.match(html, /記事トピック/);
});

test("paginateItems splits around 25 days and listing pages link prev/next", () => {
  const site = {
    title: "tech-news-scrap",
    tagline: "tagline",
    description: "desc",
    lang: "ja",
  };
  const scraps = Array.from({ length: 30 }, (_, index) => {
    const day = String(30 - index).padStart(2, "0");
    return fakeScrap(`2026-11-${day}`);
  });
  const pages = paginateItems(scraps);
  assert.equal(DAYS_PAGE_SIZE, 25);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].items.length, 25);
  assert.equal(pages[1].items.length, 5);
  assert.equal(pages[0].items[0].date, "2026-11-30");
  assert.equal(pages[1].items[0].date, "2026-11-05");

  const page1 = renderDaysIndex({
    site,
    scraps: pages[0].items,
    facets: collectFacets(scraps),
    currentPeriod: "2026-H2",
    page: 1,
    pageCount: 2,
    totalDays: 30,
  });
  assert.match(page1, /class="search-bar"/);
  assert.match(page1, /class="day-card day-card-compact"/);
  assert.match(page1, /30 日/);
  assert.match(page1, /href="\.\/page\/2\.html"/);
  assert.match(page1, />次へ</);
  assert.match(page1, /class="page-link page-prev is-disabled"/);
  assert.doesNotMatch(page1, /topic-preview-card/);
  assert.ok(page1.includes("2026-11-30"));
  assert.ok(!page1.includes("2026-11-05"));

  const page2 = renderDaysIndex({
    site,
    scraps: pages[1].items,
    facets: collectFacets(scraps),
    currentPeriod: "2026-H2",
    page: 2,
    pageCount: 2,
    totalDays: 30,
  });
  assert.match(page2, /href="\.\.\/"/);
  assert.match(page2, />前へ</);
  assert.match(page2, /class="page-link page-next is-disabled"/);
  assert.match(page2, /\.\.\/\.\.\/assets\/style\.css/);
  assert.ok(page2.includes("2026-11-05"));
  assert.ok(!page2.includes("2026-11-30"));
});

test("archive period listing paginates with the same compact cards", () => {
  const site = {
    title: "tech-news-scrap",
    tagline: "tagline",
    description: "desc",
    lang: "ja",
  };
  const scraps = Array.from({ length: 26 }, (_, index) => {
    const day = String(26 - index).padStart(2, "0");
    return { ...fakeScrap(`2026-06-${day}`), period: "2026-H1" };
  });
  const html = renderPeriodIndex({
    site,
    period: "2026-H1",
    scraps: scraps.slice(0, 25),
    facets: collectFacets(scraps),
    currentPeriod: "2026-H2",
    page: 1,
    pageCount: 2,
    totalDays: 26,
  });
  assert.match(html, /class="pagination"/);
  assert.match(html, /href="\.\/page\/2\.html"/);
  assert.match(html, /day-card-compact/);
  assert.match(html, /26 日/);
});

test("pickupExcerpt trims around 30 characters without touching short text", () => {
  assert.equal(pickupExcerpt("短い要旨"), "短い要旨");
  const long = "Cursor は Grok Build デスクトップアプリとなり、ターミナル版も統一されました。";
  const excerpt = pickupExcerpt(long);
  assert.equal(excerpt.endsWith("…"), true);
  assert.ok(excerpt.length <= 33);
  assert.equal(excerpt.includes("ターミナル版"), false);
});

function assertSocialMeta(html, { title, description, type, url, image }) {
  assert.ok(html.includes(`<meta property="og:title" content="${title}">`));
  assert.ok(html.includes(`<meta property="og:description" content="${description}">`));
  assert.ok(html.includes(`<meta property="og:type" content="${type}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}">`));
  assert.ok(html.includes(`<meta property="og:image" content="${image}">`));
  assert.ok(html.includes(`<meta property="og:site_name" content="tech-news-scrap">`));
  assert.ok(html.includes(`<meta name="twitter:card" content="summary_large_image">`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${image}">`));
  assert.ok(url.startsWith("https://redamoon.github.io/tech-news-scrap"));
  assert.ok(image.startsWith("https://redamoon.github.io/tech-news-scrap/assets/ogp/"));
}

test("index, day, listing, and 404 pages include Open Graph and Twitter meta tags", () => {
  const site = {
    title: "tech-news-scrap",
    tagline: "tagline",
    description: "desc",
    lang: "ja",
    baseUrl: "https://redamoon.github.io/tech-news-scrap",
  };
  const scrap = fakeScrap("2026-12-11");
  const origin = "https://redamoon.github.io/tech-news-scrap";

  const index = renderIndex({ site, scrap, currentPeriod: scrap.period, pickups: [] });
  assertSocialMeta(index, {
    title: "tech-news-scrap — tagline",
    description: "desc",
    type: "website",
    url: `${origin}/`,
    image: `${origin}/assets/ogp/default.png`,
  });

  const day = renderDay({ site, scrap, prev: null, next: null, currentPeriod: scrap.period });
  assertSocialMeta(day, {
    title: "2026-12-11の技術ニュース — tech-news-scrap",
    description: "2026-12-11のハイライト",
    type: "article",
    url: `${origin}/days/2026-12-11.html`,
    image: `${origin}/assets/ogp/2026-12-11.png`,
  });

  const days = renderDaysIndex({
    site,
    scraps: [scrap],
    facets: collectFacets([scrap]),
    currentPeriod: "2026-H2",
    page: 2,
    pageCount: 2,
    totalDays: 1,
  });
  assertSocialMeta(days, {
    title: "日別一覧（2/2） — tech-news-scrap",
    description: "2026年下半期（7〜12月）の日別スクラップ一覧",
    type: "website",
    url: `${origin}/days/page/2.html`,
    image: `${origin}/assets/ogp/default.png`,
  });

  const archive = renderArchiveIndex({ site, currentPeriod: "2026-H2", archivePeriods: [] });
  assertSocialMeta(archive, {
    title: "アーカイブ — tech-news-scrap",
    description: "半期ごとの技術ニュース・スクラップ一覧",
    type: "website",
    url: `${origin}/archive/`,
    image: `${origin}/assets/ogp/default.png`,
  });

  const notFound = renderNotFound(site);
  assertSocialMeta(notFound, {
    title: "見つかりません — tech-news-scrap",
    description: "desc",
    type: "website",
    url: `${origin}/404.html`,
    image: `${origin}/assets/ogp/default.png`,
  });
});

test("styles keep pickup contrast, tabs, pagination, and a scrollable sidebar", async () => {
  const css = await fs.readFile(path.join(root, "src", "assets", "style.css"), "utf8");
  assert.match(css, /--pickup-bg:/);
  assert.match(css, /--pickup-card-bg:/);
  assert.match(css, /--pickup-accent:/);
  assert.match(css, /\.sidebar\s*\{[\s\S]*max-height:\s*calc\(100dvh/);
  assert.match(css, /\.sidebar\s*\{[\s\S]*overflow-y:\s*auto/);
  assert.match(css, /\.search-bar\s*\{[\s\S]*position:\s*sticky/);
  assert.match(css, /\.search-icon\s*\{/);
  assert.match(css, /\.topic-preview-card\s*\{/);
  assert.match(css, /\.chip-mark\s*\{[\s\S]*0\.48rem/);
  assert.match(css, /\.tag::before\s*\{[\s\S]*0\.42rem/);
  assert.match(css, /\.source-tablist/);
  assert.match(css, /\.pagination/);
  assert.match(css, /\.source-tabs\.is-enhanced \.tab-panel:not\(\.is-active\)/);
});
