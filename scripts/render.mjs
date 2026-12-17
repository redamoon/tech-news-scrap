import { marked } from "marked";
import {
  categoryMeta,
  categorySearchText,
  formatJpDate,
  isXTopic,
  monthKey,
  periodLabel,
  PICKUP_LIMIT,
  splitTopics,
} from "./parse.mjs";
import { absoluteUrl, ogImageUrl, pageCanonicalPath } from "./ogp.mjs";

marked.setOptions({ gfm: true, breaks: true });

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export const PICKUP_EXCERPT_LIMIT = 32;
export const DAYS_PAGE_SIZE = 25;

export function pickupExcerpt(text, limit = PICKUP_EXCERPT_LIMIT) {
  const value = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!value) return "";
  if (value.length <= limit) return value;
  const slice = value.slice(0, limit);
  const breakAt = Math.max(slice.lastIndexOf("、"), slice.lastIndexOf("。"), slice.lastIndexOf(" "));
  const cut = breakAt >= limit - 8 ? slice.slice(0, breakAt) : slice.trimEnd();
  return `${cut}…`;
}

export function paginateItems(items, pageSize = DAYS_PAGE_SIZE) {
  const list = Array.isArray(items) ? items : [];
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize) || 1);
  if (!list.length) {
    return [{ page: 1, pageCount: 1, items: [], prev: null, next: null }];
  }
  const pages = [];
  for (let page = 1; page <= pageCount; page++) {
    const start = (page - 1) * pageSize;
    pages.push({
      page,
      pageCount,
      items: list.slice(start, start + pageSize),
      prev: page > 1 ? page - 1 : null,
      next: page < pageCount ? page + 1 : null,
    });
  }
  return pages;
}

function markdownToHtml(markdown) {
  if (!markdown) return "";
  const html = marked.parse(markdown, { async: false });
  return html.replace(
    /<a\s+([^>]*href="https?:\/\/[^"]+"[^>]*)>/gi,
    '<a $1 target="_blank" rel="noopener noreferrer">',
  );
}

const ASSET_PREFIX = {
  home: "./assets/",
  day: "../assets/",
  days: "../assets/",
  "days-page": "../../assets/",
  archive: "../assets/",
  period: "../../assets/",
  "period-page": "../../../assets/",
  "archive-day": "../../../assets/",
};

function asset(loc, file) {
  return `${ASSET_PREFIX[loc] ?? "./assets/"}${file}`;
}

function homeHref(loc) {
  return {
    home: "./",
    day: "../index.html",
    days: "../index.html",
    "days-page": "../../index.html",
    archive: "../index.html",
    period: "../../index.html",
    "period-page": "../../../index.html",
    "archive-day": "../../../index.html",
  }[loc] ?? "./";
}

function archiveHref(loc) {
  return {
    home: "./archive/",
    day: "../archive/",
    days: "../archive/",
    "days-page": "../../archive/",
    archive: "./",
    period: "../",
    "period-page": "../../",
    "archive-day": "../../",
  }[loc] ?? "./archive/";
}

function daysHref(loc, page = 1) {
  if (page <= 1) {
    return {
      home: "./days/",
      day: "./",
      days: "./",
      "days-page": "../",
      archive: "../days/",
      period: "../../days/",
      "period-page": "../../../days/",
      "archive-day": "../../../days/",
    }[loc] ?? "./days/";
  }
  return {
    home: `./days/page/${page}.html`,
    day: `./page/${page}.html`,
    days: `./page/${page}.html`,
    "days-page": `./${page}.html`,
    archive: `../days/page/${page}.html`,
    period: `../../days/page/${page}.html`,
    "period-page": `../../../days/page/${page}.html`,
    "archive-day": `../../../days/page/${page}.html`,
  }[loc] ?? `./days/page/${page}.html`;
}

function listingPageHref(loc, page) {
  if (loc === "days" || loc === "period") {
    return page <= 1 ? "./" : `./page/${page}.html`;
  }
  if (loc === "days-page" || loc === "period-page") {
    return page <= 1 ? "../" : `./${page}.html`;
  }
  return daysHref(loc, page);
}

function dayHref(loc, date, period, currentPeriod) {
  const archived = period !== currentPeriod;
  if (!archived) {
    if (loc === "home") return `./days/${date}.html`;
    if (loc === "day" || loc === "days") return `./${date}.html`;
    if (loc === "days-page") return `../${date}.html`;
    return `${homeHref(loc)}days/${date}.html`;
  }
  if (loc === "period") return `./days/${date}.html`;
  if (loc === "period-page") return `../days/${date}.html`;
  if (loc === "archive-day") return `./${date}.html`;
  if (loc === "home") return `./archive/${period}/days/${date}.html`;
  if (loc === "day" || loc === "days") return `../archive/${period}/days/${date}.html`;
  if (loc === "days-page") return `../../archive/${period}/days/${date}.html`;
  if (loc === "archive") return `./${period}/days/${date}.html`;
  return `./${date}.html`;
}

function periodIndexHref(loc, period, page = 1) {
  const leaf = page <= 1 ? "" : `page/${page}.html`;
  if (loc === "archive-day") return page <= 1 ? "../" : `../page/${page}.html`;
  if (loc === "period") return page <= 1 ? "./" : `./page/${page}.html`;
  if (loc === "period-page") return page <= 1 ? "../" : `./${page}.html`;
  if (loc === "archive") return `./${period}/${leaf}`;
  if (loc === "home") return `./archive/${period}/${leaf}`;
  if (loc === "day" || loc === "days") return `../archive/${period}/${leaf}`;
  if (loc === "days-page") return `../../archive/${period}/${leaf}`;
  return `./archive/${period}/${leaf}`;
}

function tagClass(name) {
  const slug = categoryMeta(name)?.slug;
  return slug ? `tag tag-${slug}` : "tag";
}

function tagHint(name) {
  return categoryMeta(name)?.hint ?? name;
}

function tagsHtml(tags) {
  return tags
    .map(
      (tag) =>
        `<span class="${tagClass(tag)}" title="${escapeHtml(tagHint(tag))}">${escapeHtml(tag)}</span>`,
    )
    .join("");
}

function layout({ site, loc, title, description, body, date, period, page, canonicalPath }) {
  const navHome = loc === "home" ? " is-current" : "";
  const navDays = loc === "days" || loc === "days-page" || loc === "day" ? " is-current" : "";
  const navArchive = loc === "archive" || loc === "period" || loc === "period-page" || loc === "archive-day" ? " is-current" : "";
  const pathname = canonicalPath ?? pageCanonicalPath(loc, { date, period, page });
  const ogUrl = absoluteUrl(site, pathname);
  const dayPage = loc === "day" || loc === "archive-day";
  const ogImage = ogImageUrl(site, dayPage ? date : undefined);
  const ogType = dayPage ? "article" : "website";
  return `<!DOCTYPE html>
<html lang="${escapeHtml(site.lang)}" data-theme="system">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:url" content="${escapeHtml(ogUrl)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:site_name" content="${escapeHtml(site.title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
  <meta name="color-scheme" content="light dark">${canonicalPath && dayPage ? `
  <link rel="canonical" href="${escapeHtml(ogUrl)}">` : ""}
  <link rel="icon" href="${asset(loc, "favicon.svg")}" type="image/svg+xml">
  <link rel="stylesheet" href="${asset(loc, "style.css")}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@400;500;600;700&family=Shippori+Mincho:wght@600;700&display=swap">
  <script>
    (function () {
      try {
        var stored = localStorage.getItem("tech-news-scrap-theme");
        var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        document.documentElement.dataset.theme = stored === "light" || stored === "dark"
          ? stored
          : (dark ? "dark" : "light");
        document.documentElement.dataset.themeMode = stored === "light" || stored === "dark" ? stored : "system";
      } catch (error) {}
    })();
  </script>
</head>
<body>
  <a class="skip-link" href="#main">本文へスキップ</a>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="${homeHref(loc)}">
        <span class="hanko" aria-hidden="true">日刊</span>
        <span class="brand-text">
          <span class="brand-title">${escapeHtml(site.title)}</span>
          <span class="brand-tagline">${escapeHtml(site.tagline)}</span>
        </span>
      </a>
      <div class="header-actions">
        <nav class="site-nav" aria-label="サイト内">
          <a class="nav-item${navHome}" href="${homeHref(loc)}">現行</a>
          <a class="nav-item${navDays}" href="${daysHref(loc)}">日別</a>
          <a class="nav-item${navArchive}" href="${archiveHref(loc)}">アーカイブ</a>
        </nav>
        <button type="button" class="theme-toggle" data-theme-toggle aria-label="テーマを切り替える">
          <span class="theme-icon" aria-hidden="true"></span>
          <span data-theme-label>テーマ</span>
        </button>
      </div>
    </div>
  </header>
  <div class="shell">
    ${body}
  </div>
  <footer class="site-footer">
    <p>${escapeHtml(site.title)} — 平日の技術ニュースを1日1スクラップで残す。</p>
  </footer>
  <script src="${asset(loc, "app.js")}" defer></script>
</body>
</html>
`;
}

function chipMark(name) {
  const slug = categoryMeta(name)?.slug;
  return slug ? `<span class="chip-mark tag-${slug}" aria-hidden="true"></span>` : "";
}

function filterChips(items) {
  return (items ?? [])
    .map(
      (tag) =>
        `<button type="button" class="filter-chip" data-tag="${escapeHtml(tag.name)}" title="${escapeHtml(tag.hint)}" aria-pressed="false"><span class="chip-label">${chipMark(tag.name)}${escapeHtml(tag.name)}</span><span>${tag.count}</span></button>`,
    )
    .join("");
}

function sourceList(sources) {
  if (!sources.length) return "";
  const items = sources
    .map((source) => {
      if (!source.url) return `<li>${escapeHtml(source.label)}</li>`;
      return `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a></li>`;
    })
    .join("");
  return `<div class="sources"><h3>出典</h3><ul>${items}</ul></div>`;
}

function dayCards(scraps, loc, currentPeriod) {
  return scraps
    .map((scrap) => {
      return `
        <article class="day-card day-card-compact" data-date="${escapeHtml(scrap.date)}" data-month="${monthKey(scrap.date)}" data-tags="${escapeHtml(scrap.tags.join("|"))}" data-search="${escapeHtml(searchBlob(scrap))}">
          <a class="day-card-link" href="${dayHref(loc, scrap.date, scrap.period, currentPeriod)}">
            <div class="day-card-meta">
              <time datetime="${escapeHtml(scrap.date)}">${formatJpDate(scrap.date)}</time>
              <span class="count">${scrap.topics.length} 本</span>
            </div>
            <h2>${escapeHtml(scrap.title)}</h2>
            <p class="highlight">${escapeHtml(scrap.highlight)}</p>
            <div class="tag-row">${tagsHtml(scrap.tags)}</div>
          </a>
        </article>`;
    })
    .join("\n");
}

function topicCard(item, href) {
  const { topic } = item;
  const labels = topic.labels?.length ? topic.labels : [topic.category];
  const kind = isXTopic(topic) ? "x" : "article";
  return `
    <article class="topic-preview-card" data-topic-kind="${kind}" data-topic-index="${item.index}">
      <a class="topic-preview-link" href="${escapeHtml(href)}">
        <div class="topic-preview-head">
          <span class="tag-row">${topic.pickup ? `<span class="pickup-badge">Pickup</span>` : ""}${tagsHtml(labels)}</span>
          <span class="topic-preview-title">${escapeHtml(topic.title)}</span>
        </div>
        ${topic.summary ? `<p class="topic-preview-summary">${escapeHtml(topic.summary)}</p>` : ""}
      </a>
    </article>`;
}

function topicArticle(item) {
  const { topic, index } = item;
  const hasSections = (topic.sections ?? []).length > 0;
  const lead = hasSections ? markdownToHtml(topic.leadMarkdown) : "";
  const sections = (topic.sections ?? [])
    .map(
      (section) => `
            <section class="brief">
              <h3>${escapeHtml(section.heading)}</h3>
              <div class="prose">${markdownToHtml(section.markdown)}</div>
            </section>`,
    )
    .join("");
  const fallback = !hasSections && topic.bodyMarkdown
    ? `<div class="prose">${markdownToHtml(topic.bodyMarkdown)}</div>`
    : "";
  const kind = isXTopic(topic) ? "x" : "article";
  return `
        <article class="topic" id="topic-${index}" data-topic-kind="${kind}">
          <header>
            <div class="tag-row">${topic.pickup ? `<span class="pickup-badge">Pickup</span>` : ""}${tagsHtml(topic.labels?.length ? topic.labels : [topic.category])}</div>
            <h2>${escapeHtml(topic.title)}</h2>
          </header>
          ${topic.summary ? `<p class="summary">${escapeHtml(topic.summary)}</p>` : ""}
          ${lead ? `<div class="prose lead">${lead}</div>` : ""}
          ${sections ? `<div class="brief-sections">${sections}</div>` : fallback}
          ${sourceList(topic.sources)}
        </article>`;
}

function sourceTabs({ articlesHtml, postsHtml, articleCount, postCount }) {
  const xEnabled = postCount > 0;
  const xTab = xEnabled
    ? `<a class="source-tab" role="tab" id="tab-x" href="#x" aria-controls="x" aria-selected="false" tabindex="-1">X <span class="tab-count">${postCount}</span></a>`
    : `<button type="button" class="source-tab is-disabled" role="tab" id="tab-x" aria-selected="false" aria-disabled="true" disabled>X <span class="tab-count">0</span></button>`;
  const xPanel = xEnabled
    ? `
      <section class="tab-panel" id="x" role="tabpanel" aria-labelledby="tab-x" data-tab="x" tabindex="0">
        <h2 class="tab-panel-title">X</h2>
        <div class="tab-panel-body">
          ${postsHtml}
        </div>
      </section>`
    : "";

  return `
    <div class="source-tabs" data-source-tabs>
      <div class="source-tablist" role="tablist" aria-label="記事とXの切り替え">
        <a class="source-tab is-active" role="tab" id="tab-articles" href="#articles" aria-controls="articles" aria-selected="true" tabindex="0">記事 <span class="tab-count">${articleCount}</span></a>
        ${xTab}
      </div>
      <section class="tab-panel is-active" id="articles" role="tabpanel" aria-labelledby="tab-articles" data-tab="articles" tabindex="0">
        <h2 class="tab-panel-title">記事</h2>
        <div class="tab-panel-body">
          ${articlesHtml || `<p class="empty">この日の記事はありません。</p>`}
        </div>
      </section>
      ${xPanel}
    </div>`;
}

function pickupSection(pickups, loc, currentPeriod) {
  if (!pickups?.length) return "";
  const usedFallback = pickups.some((item) => item.fallback);
  const cards = pickups
    .map((item, index) => {
      const href = `${dayHref(loc, item.date, item.period, currentPeriod)}#topic-${item.topicIndex}`;
      const labels = item.topic.labels?.length ? item.topic.labels : [item.topic.category];
      return `
        <article class="pickup-card">
          <a class="pickup-card-link" href="${href}">
            <div class="pickup-card-meta">
              <span class="pickup-index">${String(index + 1).padStart(2, "0")}</span>
              <time datetime="${escapeHtml(item.date)}">${formatJpDate(item.date)}</time>
              ${item.fallback ? `<span class="pickup-fallback">自動</span>` : `<span class="pickup-badge">Pickup</span>`}
            </div>
            <div class="tag-row">${tagsHtml(labels)}</div>
            <h3>${escapeHtml(item.topic.title)}</h3>
            ${item.topic.summary ? `<p class="pickup-excerpt">${escapeHtml(pickupExcerpt(item.topic.summary))}</p>` : ""}
          </a>
        </article>`;
    })
    .join("\n");

  return `
    <section class="pickup" aria-labelledby="pickup-heading">
      <header class="pickup-header">
        <p class="pickup-kicker">Pickup</p>
        <h1 id="pickup-heading">注目ピックアップ</h1>
        <p>最新日のスクラップから、指定したトピックを最大 ${PICKUP_LIMIT} 件。毎日のスクラップで <code>pickup: true</code> を付けるとここに上がります。${usedFallback ? " 指定が足りない分は、近い分野の新しいトピックで補っています。" : ""}</p>
      </header>
      <div class="pickup-grid">
        ${cards}
      </div>
    </section>`;
}

function searchBar(scraps, placeholder) {
  return `
    <div class="search-bar" role="search">
      <label class="search-field">
        <span class="sr-only">スクラップを検索</span>
        <span class="search-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"></circle>
            <path d="M20 20l-3.4-3.4"></path>
          </svg>
        </span>
        <input type="search" name="q" placeholder="${escapeHtml(placeholder)}" autocomplete="off" data-search-input>
        <kbd class="search-hotkey" title="スラッシュキーで検索">/</kbd>
      </label>
      <p class="result-count" data-result-count>${scraps.length} 日分</p>
    </div>`;
}

function paginationNav(loc, page, pageCount) {
  if (pageCount <= 1) return "";
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)
    .map((item) => {
      const current = item === page;
      return `<li><a class="page-link${current ? " is-current" : ""}" href="${listingPageHref(loc, item)}"${current ? ' aria-current="page"' : ""}>${item}</a></li>`;
    })
    .join("");
  const prev = page > 1
    ? `<a class="page-link page-prev" rel="prev" href="${listingPageHref(loc, page - 1)}">前へ</a>`
    : `<span class="page-link page-prev is-disabled">前へ</span>`;
  const next = page < pageCount
    ? `<a class="page-link page-next" rel="next" href="${listingPageHref(loc, page + 1)}">次へ</a>`
    : `<span class="page-link page-next is-disabled">次へ</span>`;
  return `
    <nav class="pagination" aria-label="一覧のページ">
      ${prev}
      <ol class="page-list">${pages}</ol>
      ${next}
    </nav>
    <p class="page-status">${page} / ${pageCount} ページ</p>`;
}

function listingBody({ scraps, facets, loc, currentPeriod, banner, emptyHtml, page, pageCount }) {
  const domainFilters = filterChips(facets.domains);
  const vendorFilters = filterChips(facets.vendors);
  const extraFilters = facets.extra?.length ? filterChips(facets.extra) : "";
  const monthFilters = facets.months
    .map(
      (month) =>
        `<button type="button" class="filter-chip" data-month="${escapeHtml(month.key)}" aria-pressed="false"><span class="chip-label">${escapeHtml(month.label)}</span><span>${month.count}</span></button>`,
    )
    .join("");
  const cards = dayCards(scraps, loc, currentPeriod);

  return `
    <div class="layout">
      <aside class="sidebar" aria-label="絞り込み">
        <section>
          <h2>分野</h2>
          <p class="sidebar-note">トピック件数。分野か注目タグで絞り込めます。検索とフィルタは表示中のページが対象です。</p>
          <div class="chip-stack" data-tag-filters>
            <button type="button" class="filter-chip is-active" data-tag="" aria-pressed="true"><span class="chip-label">すべて</span></button>
            ${domainFilters}
            ${extraFilters}
          </div>
        </section>
        <section>
          <h2>注目タグ</h2>
          <div class="chip-stack" data-tag-filters>
            ${vendorFilters}
          </div>
        </section>
        <section>
          <h2>月別</h2>
          <div class="chip-stack" data-month-filters>
            <button type="button" class="filter-chip is-active" data-month="" aria-pressed="true"><span class="chip-label">すべての月</span></button>
            ${monthFilters}
          </div>
        </section>
      </aside>
      <main id="main" class="layout-main">
        ${banner}
        <div class="card-list" data-card-list>
          ${cards || emptyHtml}
        </div>
        <p class="empty is-hidden" data-empty-filter>条件に合うスクラップはありません。検索語やフィルタを変えてみてください。</p>
        ${paginationNav(loc, page, pageCount)}
      </main>
    </div>`;
}

export function renderIndex({ site, scrap, currentPeriod, pickups = [] }) {
  if (!scrap) {
    const body = `
    <main id="main" class="today-main">
      <p class="empty">現行の半期（${escapeHtml(periodLabel(currentPeriod))}）のスクラップはまだありません。<code>scraps/YYYY-MM-DD.md</code> を追加してください。</p>
    </main>`;
    return layout({
      site,
      loc: "home",
      title: `${site.title} — ${site.tagline}`,
      description: site.description,
      body,
    });
  }

  const { articles, posts } = splitTopics(scrap.topics);
  const dayUrl = dayHref("home", scrap.date, scrap.period, currentPeriod);
  const articlesHtml = articles
    .map((item) => topicCard(item, `${dayUrl}#topic-${item.index}`))
    .join("\n");
  const postsHtml = posts
    .map((item) => topicCard(item, `${dayUrl}#topic-${item.index}`))
    .join("\n");

  const body = `
    <main id="main" class="today-main">
      <div class="period-banner">
        <p><strong>${formatJpDate(scrap.date)}</strong> のスクラップです。過去の日は <a href="${daysHref("home")}">日別一覧</a>、過去の半期は <a href="${archiveHref("home")}">アーカイブ</a> から開けます。</p>
      </div>
      ${pickupSection(pickups, "home", currentPeriod)}
      <header class="today-header">
        <time datetime="${escapeHtml(scrap.date)}">${formatJpDate(scrap.date)}</time>
        <h1>${escapeHtml(scrap.title)}</h1>
        <p class="highlight-banner">${escapeHtml(scrap.highlight)}</p>
        <div class="tag-row">${tagsHtml(scrap.tags)}</div>
        <p class="today-detail-link"><a href="${dayUrl}">この日の詳細を読む</a></p>
      </header>
      ${sourceTabs({
        articlesHtml,
        postsHtml,
        articleCount: articles.length,
        postCount: posts.length,
      })}
      <aside class="listing-cta" aria-labelledby="past-days-heading">
        <h2 id="past-days-heading">過去の日</h2>
        <p>現行半期の日付一覧（各日の件数とハイライト）を、1ページ ${DAYS_PAGE_SIZE} 日ずつに分けています。</p>
        <p><a class="cta-link" href="${daysHref("home")}">日別一覧を見る</a></p>
      </aside>
    </main>`;

  return layout({
    site,
    loc: "home",
    title: `${site.title} — ${site.tagline}`,
    description: site.description,
    body,
  });
}

export function renderDaysIndex({ site, scraps, facets, currentPeriod, page = 1, pageCount = 1, totalDays = scraps.length }) {
  const loc = page <= 1 ? "days" : "days-page";
  const banner = `
        <p class="crumb"><a href="${homeHref(loc)}">トップ</a><span aria-hidden="true">/</span><span>日別一覧</span></p>
        <div class="period-banner">
          <p><strong>${escapeHtml(periodLabel(currentPeriod))}</strong> の日別一覧です（全 ${totalDays} 日）。1ページ ${DAYS_PAGE_SIZE} 日です。最新日は <a href="${homeHref(loc)}">トップ</a>、過去の半期は <a href="${archiveHref(loc)}">アーカイブ</a> から開けます。</p>
        </div>`;
  const listing = listingBody({
    scraps,
    facets,
    loc,
    currentPeriod,
    banner,
    page,
    pageCount,
    emptyHtml: `<p class="empty">現行の半期（${escapeHtml(periodLabel(currentPeriod))}）のスクラップはまだありません。</p>`,
  });
  const body = `${searchBar(scraps, "このページのタイトル・本文・タグで検索")}${listing}`;
  const pageLabel = pageCount > 1 ? `（${page}/${pageCount}）` : "";

  return layout({
    site,
    loc,
    title: `日別一覧${pageLabel} — ${site.title}`,
    description: `${periodLabel(currentPeriod)}の日別スクラップ一覧`,
    body,
    page,
  });
}

export function renderPeriodIndex({ site, period, scraps, facets, currentPeriod, page = 1, pageCount = 1, totalDays = scraps.length }) {
  const loc = page <= 1 ? "period" : "period-page";
  const banner = `
        <p class="crumb"><a href="${archiveHref(loc)}">アーカイブ</a><span aria-hidden="true">/</span><span>${escapeHtml(period)}</span></p>
        <div class="period-banner is-archive">
          <p><strong>${escapeHtml(periodLabel(period))}</strong> のアーカイブです（全 ${totalDays} 日、1ページ ${DAYS_PAGE_SIZE} 日）。検索とフィルタはこのページの日付が対象です。現行の半期は <a href="${homeHref(loc)}">トップ</a> にあります。</p>
        </div>`;
  const listing = listingBody({
    scraps,
    facets,
    loc,
    currentPeriod,
    banner,
    page,
    pageCount,
    emptyHtml: `<p class="empty">この半期のスクラップはまだありません。</p>`,
  });
  const body = `${searchBar(scraps, "このページのタイトル・本文・タグで検索")}${listing}`;
  const pageLabel = pageCount > 1 ? `（${page}/${pageCount}）` : "";

  return layout({
    site,
    loc,
    title: `${periodLabel(period)}${pageLabel} — ${site.title}`,
    description: `${periodLabel(period)}の技術ニュース・スクラップ`,
    body,
    period,
    page,
  });
}

export function renderArchiveIndex({ site, currentPeriod, archivePeriods }) {
  const currentCard = `
        <article class="period-card is-current">
          <a class="period-card-link" href="${homeHref("archive")}">
            <p class="period-key">${escapeHtml(currentPeriod)}</p>
            <h2>${escapeHtml(periodLabel(currentPeriod))}</h2>
            <p>いまの半期です。トップは最新日、過去の日は <span class="cta-inline">日別一覧</span> から開きます。</p>
          </a>
        </article>`;
  const pastCards = archivePeriods
    .map(
      (period) => `
        <article class="period-card">
          <a class="period-card-link" href="${periodIndexHref("archive", period.key)}">
            <p class="period-key">${escapeHtml(period.key)}</p>
            <h2>${escapeHtml(period.label)}</h2>
            <p>${period.dayCount} 日分・${period.topicCount} 本</p>
          </a>
        </article>`,
    )
    .join("\n");

  const body = `
    <main id="main" class="article-main">
      <header class="article-header">
        <h1>アーカイブ</h1>
        <p class="highlight-banner">スクラップは半年ごと（YYYY-H1 / YYYY-H2）に分けています。トップは最新日だけを出し、現行半期の過去日は日別一覧、過去の半期はここから開きます。</p>
      </header>
      <p><a class="cta-link" href="${daysHref("archive")}">現行半期の日別一覧</a></p>
      <div class="period-grid">
        ${currentCard}
        ${pastCards || `<p class="empty">過去の半期はまだありません。半期が終わったら <code>npm run archive</code> で <code>archive/YYYY-H1/</code> へ移します。</p>`}
      </div>
    </main>`;

  return layout({
    site,
    loc: "archive",
    title: `アーカイブ — ${site.title}`,
    description: "半期ごとの技術ニュース・スクラップ一覧",
    body,
  });
}

export function renderDay({ site, scrap, prev, next, currentPeriod, legacyUrl = false }) {
  const archived = scrap.period !== currentPeriod;
  const loc = archived && !legacyUrl ? "archive-day" : "day";
  const intro = markdownToHtml(scrap.introMarkdown);
  const { articles, posts } = splitTopics(scrap.topics);
  const articlesHtml = articles.map(topicArticle).join("\n");
  const postsHtml = posts.map(topicArticle).join("\n");

  const nav = `
    <nav class="day-nav" aria-label="前後の日付">
      ${prev ? `<a class="nav-link prev" href="${dayHref(loc, prev.date, prev.period, currentPeriod)}"><span>新しい日付</span>${formatJpDate(prev.date)}</a>` : `<span></span>`}
      ${next ? `<a class="nav-link next" href="${dayHref(loc, next.date, next.period, currentPeriod)}"><span>古い日付</span>${formatJpDate(next.date)}</a>` : `<span></span>`}
    </nav>`;

  const crumb = archived
    ? `<p class="crumb"><a href="${archiveHref(loc)}">アーカイブ</a><span aria-hidden="true">/</span><a href="${periodIndexHref(loc, scrap.period)}">${escapeHtml(periodLabel(scrap.period))}</a><span aria-hidden="true">/</span><span>${formatJpDate(scrap.date)}</span></p>`
    : `<p class="crumb"><a href="${homeHref(loc)}">トップ</a><span aria-hidden="true">/</span><a href="${daysHref(loc)}">日別一覧</a><span aria-hidden="true">/</span><span>${formatJpDate(scrap.date)}</span></p>`;

  const body = `
    <main id="main" class="article-main">
      ${crumb}
      <header class="article-header">
        <time datetime="${escapeHtml(scrap.date)}">${formatJpDate(scrap.date)}</time>
        <h1>${escapeHtml(scrap.title)}</h1>
        <p class="highlight-banner">${escapeHtml(scrap.highlight)}</p>
        <div class="tag-row">${tagsHtml(scrap.tags)}</div>
      </header>
      ${intro ? `<div class="prose intro">${intro}</div>` : ""}
      ${sourceTabs({
        articlesHtml: articlesHtml || `<p class="empty">この日の記事はありません。</p>`,
        postsHtml,
        articleCount: articles.length,
        postCount: posts.length,
      })}
      ${nav}
    </main>`;

  return layout({
    site,
    loc,
    title: `${scrap.title} — ${site.title}`,
    description: scrap.highlight || site.description,
    body,
    date: scrap.date,
    period: scrap.period,
    canonicalPath: legacyUrl ? pageCanonicalPath("archive-day", scrap) : undefined,
  });
}

export function renderNotFound(site) {
  const body = `
    <main id="main" class="article-main">
      <header class="article-header">
        <h1>ページが見つかりません</h1>
        <p class="highlight-banner">指定されたスクラップは存在しないか、まだビルドされていません。</p>
      </header>
      <p><a href="${homeHref("home")}">一覧へ戻る</a></p>
    </main>`;
  return layout({
    site,
    loc: "home",
    title: `見つかりません — ${site.title}`,
    description: site.description,
    body,
    canonicalPath: "/404.html",
  });
}

function searchBlob(scrap) {
  return [
    scrap.title,
    scrap.highlight,
    scrap.tags.join(" "),
    ...scrap.tags.map((tag) => categorySearchText(tag)),
    scrap.introMarkdown,
    ...scrap.topics.flatMap((topic) => [
      topic.title,
      topic.category,
      ...(topic.labels ?? []),
      categorySearchText(topic.category),
      topic.summary,
      topic.bodyMarkdown,
    ]),
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildSearchIndex(scraps, { urlPrefix = "days/" } = {}) {
  return {
    period: scraps[0]?.period ?? null,
    days: scraps.map((scrap) => ({
      date: scrap.date,
      period: scrap.period,
      title: scrap.title,
      highlight: scrap.highlight,
      tags: scrap.tags,
      topicCount: scrap.topics.length,
      url: `${urlPrefix}${scrap.date}.html`,
      topics: scrap.topics.map((topic) => ({
        title: topic.title,
        category: topic.category,
        summary: topic.summary,
        kind: isXTopic(topic) ? "x" : "article",
        sections: (topic.sections ?? []).map((section) => section.heading),
      })),
    })),
  };
}
