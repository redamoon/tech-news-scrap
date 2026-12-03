import { marked } from "marked";
import { formatJpDate, monthKey } from "./parse.mjs";

marked.setOptions({ gfm: true, breaks: true });

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function markdownToHtml(markdown) {
  if (!markdown) return "";
  const html = marked.parse(markdown, { async: false });
  return html.replace(
    /<a\s+([^>]*href="https?:\/\/[^"]+"[^>]*)>/gi,
    '<a $1 target="_blank" rel="noopener noreferrer">',
  );
}

function asset(from, file) {
  return from === "index" ? `./assets/${file}` : `../assets/${file}`;
}

function href(from, to) {
  if (from === "index" && to === "index") return "./";
  if (from === "index") return `./days/${to}.html`;
  if (to === "index") return "../index.html";
  return `./${to}.html`;
}

function tagClass(name) {
  const key = {
    AI: "ai",
    Frontend: "frontend",
    "C/C++/C#": "lang",
    Windows: "windows",
    Security: "security",
  }[name];
  return key ? `tag tag-${key}` : "tag";
}

function tagsHtml(tags) {
  return tags
    .map((tag) => `<span class="${tagClass(tag)}">${escapeHtml(tag)}</span>`)
    .join("");
}

function layout({ site, from, title, description, body }) {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(site.lang)}" data-theme="system">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="${asset(from, "favicon.svg")}" type="image/svg+xml">
  <link rel="stylesheet" href="${asset(from, "style.css")}">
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
      <a class="brand" href="${href(from, "index")}">
        <span class="hanko" aria-hidden="true">日刊</span>
        <span class="brand-text">
          <span class="brand-title">${escapeHtml(site.title)}</span>
          <span class="brand-tagline">${escapeHtml(site.tagline)}</span>
        </span>
      </a>
      <div class="header-actions">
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
  <script src="${asset(from, "app.js")}" defer></script>
</body>
</html>
`;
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

export function renderIndex({ site, scraps, facets }) {
  const cards = scraps
    .map((scrap) => {
      const topicPreview = scrap.topics
        .slice(0, 4)
        .map((topic) => `<li><span class="${tagClass(topic.category)}">${escapeHtml(topic.category)}</span><span>${escapeHtml(topic.title)}</span></li>`)
        .join("");
      return `
        <article class="day-card" data-date="${escapeHtml(scrap.date)}" data-month="${monthKey(scrap.date)}" data-tags="${escapeHtml(scrap.tags.join(","))}" data-search="${escapeHtml(searchBlob(scrap))}">
          <a class="day-card-link" href="${href("index", scrap.date)}">
            <div class="day-card-meta">
              <time datetime="${escapeHtml(scrap.date)}">${formatJpDate(scrap.date)}</time>
              <span class="count">${scrap.topics.length} トピック</span>
            </div>
            <h2>${escapeHtml(scrap.title)}</h2>
            <p class="highlight">${escapeHtml(scrap.highlight)}</p>
            <div class="tag-row">${tagsHtml(scrap.tags)}</div>
            ${topicPreview ? `<ul class="topic-preview">${topicPreview}</ul>` : ""}
          </a>
        </article>`;
    })
    .join("\n");

  const tagFilters = facets.tags
    .map(
      (tag) =>
        `<button type="button" class="filter-chip" data-tag="${escapeHtml(tag.name)}" aria-pressed="false">${escapeHtml(tag.name)}<span>${tag.count}</span></button>`,
    )
    .join("");

  const monthFilters = facets.months
    .map(
      (month) =>
        `<button type="button" class="filter-chip" data-month="${escapeHtml(month.key)}" aria-pressed="false">${escapeHtml(month.label)}<span>${month.count}</span></button>`,
    )
    .join("");

  const body = `
    <div class="layout">
      <aside class="sidebar" aria-label="絞り込み">
        <section>
          <h2>カテゴリ</h2>
          <div class="chip-stack" data-tag-filters>
            <button type="button" class="filter-chip is-active" data-tag="" aria-pressed="true">すべて</button>
            ${tagFilters}
          </div>
        </section>
        <section>
          <h2>月別アーカイブ</h2>
          <div class="chip-stack" data-month-filters>
            <button type="button" class="filter-chip is-active" data-month="" aria-pressed="true">すべての月</button>
            ${monthFilters}
          </div>
        </section>
      </aside>
      <main id="main" class="layout-main">
        <div class="toolbar">
          <label class="search-field">
            <span class="sr-only">スクラップを検索</span>
            <input type="search" name="q" placeholder="タイトル・本文・タグで検索" autocomplete="off" data-search-input>
          </label>
          <p class="result-count" data-result-count>${scraps.length} 日分</p>
        </div>
        <div class="card-list" data-card-list>
          ${cards || `<p class="empty">まだスクラップがありません。<code>scraps/YYYY-MM-DD.md</code> を追加してください。</p>`}
        </div>
        <p class="empty is-hidden" data-empty-filter>条件に合うスクラップはありません。検索語やフィルタを変えてみてください。</p>
      </main>
    </div>`;

  return layout({
    site,
    from: "index",
    title: `${site.title} — ${site.tagline}`,
    description: site.description,
    body,
  });
}

export function renderDay({ site, scrap, prev, next }) {
  const intro = markdownToHtml(scrap.introMarkdown);
  const topics = scrap.topics
    .map((topic, index) => {
      const body = markdownToHtml(topic.bodyMarkdown);
      return `
        <article class="topic" id="topic-${index + 1}">
          <header>
            <span class="${tagClass(topic.category)}">${escapeHtml(topic.category)}</span>
            <h2>${escapeHtml(topic.title)}</h2>
          </header>
          ${topic.summary ? `<p class="summary">${escapeHtml(topic.summary)}</p>` : ""}
          ${body ? `<div class="prose">${body}</div>` : ""}
          ${sourceList(topic.sources)}
        </article>`;
    })
    .join("\n");

  const nav = `
    <nav class="day-nav" aria-label="前後の日付">
      ${prev ? `<a class="nav-link prev" href="${href("day", prev.date)}"><span>新しい日付</span>${formatJpDate(prev.date)}</a>` : `<span></span>`}
      ${next ? `<a class="nav-link next" href="${href("day", next.date)}"><span>古い日付</span>${formatJpDate(next.date)}</a>` : `<span></span>`}
    </nav>`;

  const body = `
    <main id="main" class="article-main">
      <p class="crumb"><a href="${href("day", "index")}">スクラップ一覧</a><span aria-hidden="true">/</span><span>${formatJpDate(scrap.date)}</span></p>
      <header class="article-header">
        <time datetime="${escapeHtml(scrap.date)}">${formatJpDate(scrap.date)}</time>
        <h1>${escapeHtml(scrap.title)}</h1>
        <p class="highlight-banner">${escapeHtml(scrap.highlight)}</p>
        <div class="tag-row">${tagsHtml(scrap.tags)}</div>
      </header>
      ${intro ? `<div class="prose intro">${intro}</div>` : ""}
      <div class="topics">${topics || `<p class="empty">この日のトピックはまだありません。</p>`}</div>
      ${nav}
    </main>`;

  return layout({
    site,
    from: "day",
    title: `${scrap.title} — ${site.title}`,
    description: scrap.highlight || site.description,
    body,
  });
}

export function renderNotFound(site) {
  const body = `
    <main id="main" class="article-main">
      <header class="article-header">
        <h1>ページが見つかりません</h1>
        <p class="highlight-banner">指定されたスクラップは存在しないか、まだビルドされていません。</p>
      </header>
      <p><a href="${href("index", "index")}">一覧へ戻る</a></p>
    </main>`;
  return layout({
    site,
    from: "index",
    title: `見つかりません — ${site.title}`,
    description: site.description,
    body,
  });
}

function searchBlob(scrap) {
  return [
    scrap.title,
    scrap.highlight,
    scrap.tags.join(" "),
    scrap.introMarkdown,
    ...scrap.topics.flatMap((topic) => [topic.title, topic.category, topic.summary, topic.bodyMarkdown]),
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildSearchIndex(scraps) {
  return {
    days: scraps.map((scrap) => ({
      date: scrap.date,
      title: scrap.title,
      highlight: scrap.highlight,
      tags: scrap.tags,
      topicCount: scrap.topics.length,
      url: `days/${scrap.date}.html`,
      topics: scrap.topics.map((topic) => ({
        title: topic.title,
        category: topic.category,
        summary: topic.summary,
      })),
    })),
  };
}
