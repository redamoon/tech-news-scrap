import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

export const DOMAINS = [
  {
    id: "AI / LLM",
    hint: "AI・LLM・エージェント全般",
    slug: "ai",
    group: "domain",
    aliases: ["ai", "llm", "エージェント", "ai / llm", "ai/llm", "ai・llm", "ai全般"],
  },
  {
    id: "Frontend / UI",
    hint: "フロントエンド・UI・デザインシステム",
    slug: "frontend",
    group: "domain",
    aliases: [
      "frontend / ui",
      "frontend",
      "front-end",
      "front end",
      "フロントエンド",
      "フロントエンド・ui",
      "css",
      "react",
      "vue",
      "svelte",
      "typescript",
      "ui",
      "uiデザイン",
      "デザインシステム",
      "アクセシビリティ",
      "a11y",
    ],
  },
  {
    id: "Mac",
    hint: "macOS・Apple Silicon・Mac向け開発",
    slug: "mac",
    group: "domain",
    aliases: ["mac", "macos", "os x", "apple silicon", "m series", "xcode", "swift", "apple"],
  },
  {
    id: "C / C++ / .NET",
    hint: "C / C++ / C# / .NET",
    slug: "lang",
    group: "domain",
    aliases: [
      "c / c++ / .net",
      "c/c++/c#",
      "c / c++ / c#",
      "c++",
      "c#",
      ".net",
      "dotnet",
      "csharp",
    ],
  },
  {
    id: "Rust",
    hint: "Rust",
    slug: "rust",
    group: "domain",
    aliases: ["rust", "cargo"],
  },
  {
    id: "Windows",
    hint: "Windows・デスクトップ・E2E",
    slug: "windows",
    group: "domain",
    aliases: ["windows", "desktop", "e2e", "winui", "winappsdk"],
  },
  {
    id: "アジャイル",
    hint: "チーム開発・スクラム・XP（エクストリームプログラミング）",
    slug: "agile",
    group: "domain",
    aliases: [
      "アジャイル",
      "agile",
      "アジャイル・チーム開発",
      "チーム開発",
      "スクラム",
      "scrum",
      "xp",
      "エクストリームプログラミング",
      "extreme programming",
      "extremeprogramming",
      "カンバン",
      "kanban",
      "ペアプログラミング",
      "pair programming",
      "tdd",
      "テスト駆動",
      "スプリント",
      "sprint",
      "レトロスペクティブ",
      "retrospective",
      "開発プロセス",
      "エンジニアリングマネジメント",
      "em",
    ],
    keywords: [
      "チーム開発",
      "スクラム",
      "スクラムマスター",
      "XP",
      "エクストリームプログラミング",
      "extreme programming",
      "カンバン",
      "ペアプロ",
      "TDD",
      "スプリント",
      "レトロ",
      "開発プロセス",
    ],
  },
  {
    id: "技術書",
    hint: "新刊・注目の技術書",
    slug: "books",
    group: "domain",
    aliases: [
      "技術書",
      "books",
      "book",
      "オライリー",
      "オライリージャパン",
      "o'reilly",
      "oreilly",
      "翔泳社",
      "技術評論社",
    ],
  },
  {
    id: "脆弱性情報",
    hint: "セキュリティ・CVE・アドバイザリ",
    slug: "security",
    group: "domain",
    aliases: ["脆弱性情報", "security", "脆弱性", "cve", "advisory"],
  },
  {
    id: "Cloud / DevTools",
    hint: "クラウド・インフラ・DevTools",
    slug: "cloud",
    group: "domain",
    aliases: ["cloud / devtools", "cloud", "infra", "devtools", "ci", "github actions", "インフラ"],
  },
  {
    id: "OSS",
    hint: "OSS・リリース",
    slug: "oss",
    group: "domain",
    aliases: ["oss", "release", "リリース", "oss / リリース"],
  },
];

export const VENDOR_TAGS = [
  {
    id: "OpenAI",
    hint: "OpenAI",
    slug: "openai",
    group: "vendor",
    aliases: ["openai", "gpt", "chatgpt"],
  },
  {
    id: "Anthropic",
    hint: "Anthropic / Claude",
    slug: "anthropic",
    group: "vendor",
    aliases: ["anthropic", "claude", "anthropic（claude）", "anthropic (claude)"],
  },
  {
    id: "Grok",
    hint: "xAI / Grok",
    slug: "grok",
    group: "vendor",
    aliases: ["grok", "xai", "x.ai", "grok（xai）", "grok (xai)"],
  },
  {
    id: "Cursor",
    hint: "Cursor",
    slug: "cursor",
    group: "vendor",
    aliases: ["cursor"],
  },
];

export const CATEGORIES = [...DOMAINS, ...VENDOR_TAGS];
export const CANONICAL_TAGS = CATEGORIES.map((category) => category.id);
export const DOMAIN_IDS = DOMAINS.map((item) => item.id);
export const VENDOR_IDS = VENDOR_TAGS.map((item) => item.id);

const CATEGORY_ALIASES = new Map(
  CATEGORIES.flatMap((category) => [
    [category.id.toLowerCase(), category.id],
    ...category.aliases.map((alias) => [alias.toLowerCase(), category.id]),
  ]),
);

export function categoryMeta(name) {
  return CATEGORIES.find((category) => category.id === name) ?? null;
}

export function categorySearchText(name) {
  const meta = categoryMeta(name);
  if (!meta) return String(name ?? "");
  return unique([
    meta.id,
    meta.hint,
    ...(meta.aliases ?? []),
    ...(meta.keywords ?? []),
  ]).join(" ");
}

export function normalizeCategory(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "Other";
  const alias = CATEGORY_ALIASES.get(value.toLowerCase());
  if (alias) return alias;
  const canonical = CANONICAL_TAGS.find((tag) => tag.toLowerCase() === value.toLowerCase());
  return canonical ?? value;
}

export function parseSourceLine(text) {
  const markdownLink = text.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  if (markdownLink) {
    return { label: markdownLink[1].trim(), url: markdownLink[2].trim() };
  }
  const url = text.match(/https?:\/\/\S+/);
  if (url) {
    const label = text.replace(url[0], "").replace(/^[\s:：\-–—]+/, "").trim() || url[0];
    return { label, url: url[0] };
  }
  return { label: text, url: "" };
}

const X_HOST = /(?:^|\.)(?:x|twitter)\.com$/i;

export function isXUrl(url) {
  const text = String(url ?? "").trim();
  if (!text) return false;
  try {
    const host = new URL(text).hostname.replace(/^www\./i, "").toLowerCase();
    return X_HOST.test(host);
  } catch {
    return /https?:\/\/(?:www\.)?(?:mobile\.)?(?:x|twitter)\.com(?:[:/]|$)/i.test(text);
  }
}

export function isXTag(value) {
  return /^x$/i.test(String(value ?? "").trim());
}

export function isXTopic(topic) {
  const labels = [topic?.category, ...(topic?.tags ?? []), ...(topic?.labels ?? [])];
  if (labels.some(isXTag)) return true;
  return (topic?.sources ?? []).some((source) => isXUrl(source?.url));
}

export function splitTopics(topics) {
  const articles = [];
  const posts = [];
  (topics ?? []).forEach((topic, index) => {
    const item = { topic, index: index + 1 };
    if (isXTopic(topic)) posts.push(item);
    else articles.push(item);
  });
  return { articles, posts };
}

function parseBodySections(markdown) {
  if (!markdown) return { leadMarkdown: "", sections: [] };
  const chunks = markdown.replace(/\r\n/g, "\n").split(/^### /m);
  const leadMarkdown = (chunks.shift() ?? "").trim();
  const sections = chunks
    .map((chunk) => {
      const lines = chunk.split("\n");
      const heading = (lines.shift() ?? "").trim();
      return { heading, markdown: lines.join("\n").trim() };
    })
    .filter((section) => section.heading);
  return { leadMarkdown, sections };
}

export function isTruthyFlag(value) {
  return /^(true|yes|1|on|はい)$/i.test(String(value ?? "").trim());
}

function parseTopic(block) {
  const lines = block.replace(/\r\n/g, "\n").split("\n");
  const title = (lines.shift() ?? "").replace(/\s*\{#[^}]+\}\s*$/, "").trim();
  const meta = { category: "Other", tags: [], summary: "", sources: [], pickup: false };
  const bodyLines = [];
  let inMetaList = true;

  for (const line of lines) {
    if (inMetaList) {
      if (!line.trim()) continue;
      const item = line.match(/^\s*[-*]\s*(カテゴリ|タグ|要旨|要点|要約|出典|pickup|ピックアップ)\s*[:：]\s*(.*)$/i);
      if (item) {
        const [, key, value] = item;
        if (key === "カテゴリ") meta.category = normalizeCategory(value);
        else if (key === "タグ") meta.tags = parseTagList(value);
        else if ((key === "要旨" || key === "要点" || key === "要約") && !meta.summary) {
          meta.summary = value.trim();
        } else if (key === "出典" && value.trim()) {
          meta.sources.push(parseSourceLine(value.trim()));
        } else if (/^(pickup|ピックアップ)$/i.test(key)) {
          meta.pickup = isTruthyFlag(value);
        }
        continue;
      }
      inMetaList = false;
    }
    bodyLines.push(line);
  }

  const bodyMarkdown = bodyLines.join("\n").trim();
  const { leadMarkdown, sections } = parseBodySections(bodyMarkdown);

  const tags = unique(meta.tags.filter((tag) => tag && tag !== meta.category && tag !== "Other"));

  return {
    title,
    category: meta.category,
    tags,
    labels: unique([meta.category, ...tags].filter((tag) => tag && tag !== "Other")),
    summary: meta.summary,
    sources: meta.sources,
    pickup: Boolean(meta.pickup),
    bodyMarkdown,
    leadMarkdown,
    sections,
  };
}

function applyFrontmatterPickup(topics, pickup) {
  if (!topics.length || pickup == null || pickup === false) return;
  if (isTruthyFlag(pickup)) {
    if (!topics.some((topic) => topic.pickup)) topics[0].pickup = true;
    return;
  }
  const titles = (Array.isArray(pickup) ? pickup : [pickup])
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);
  if (!titles.length) return;
  const wanted = new Set(titles.map((title) => title.toLowerCase()));
  for (const topic of topics) {
    if (wanted.has(topic.title.toLowerCase())) topic.pickup = true;
  }
}

export function parseTagList(value) {
  return String(value ?? "")
    .split(/[,、]/)
    .map((item) => normalizeCategory(item.trim()))
    .filter((item) => item && item !== "Other");
}

function toIsoDate(value, fileName) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  throw new Error(`${fileName}: date は YYYY-MM-DD 形式にしてください（現在: ${text || value}）`);
}

export function parseScrapMarkdown(raw, fileName) {
  const { data, content } = matter(raw);
  const date = toIsoDate(data.date ?? fileName.replace(/\.md$/i, ""), fileName);

  const sections = content.replace(/\r\n/g, "\n").split(/^## /m);
  const introMarkdown = (sections.shift() ?? "").trim();
  const topics = sections.map(parseTopic).filter((topic) => topic.title);
  applyFrontmatterPickup(topics, data.pickup);

  const frontTags = Array.isArray(data.tags)
    ? data.tags.map((tag) => normalizeCategory(tag))
    : [];
  const tags = unique([
    ...frontTags,
    ...topics.flatMap((topic) => topic.labels ?? [topic.category]),
  ].filter((tag) => tag && tag !== "Other"));

  return {
    date,
    title: String(data.title ?? `${formatJpDate(date)}の技術ニュース`).trim(),
    highlight: String(data.highlight ?? topics[0]?.title ?? "").trim(),
    tags,
    introMarkdown,
    topics,
    fileName,
    period: periodKey(date),
  };
}

export function periodKey(isoDate) {
  const [year, month] = isoDate.split("-").map(Number);
  return `${year}-H${month <= 6 ? 1 : 2}`;
}

export function periodLabel(key) {
  const [year, half] = key.split("-H");
  return half === "1" ? `${year}年上半期（1〜6月）` : `${year}年下半期（7〜12月）`;
}

export function currentPeriodKey(now = new Date(), override) {
  if (override && /^\d{4}-H[12]$/.test(override)) return override;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return `${year}-H${month <= 6 ? 1 : 2}`;
}

async function loadMarkdownDir(dir, source = "scraps") {
  let entries = [];
  try {
    entries = await fs.readdir(dir);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  const files = entries.filter((name) => name.endsWith(".md") && !name.startsWith("_")).sort().reverse();
  const scraps = [];
  for (const fileName of files) {
    const raw = await fs.readFile(path.join(dir, fileName), "utf8");
    scraps.push({ ...parseScrapMarkdown(raw, fileName), source, sourceDir: dir });
  }
  return scraps;
}

export async function loadScraps(scrapsDir) {
  return loadMarkdownDir(scrapsDir, "scraps");
}

export async function loadAllScraps(root) {
  const live = await loadMarkdownDir(path.join(root, "scraps"), "scraps");
  const archived = [];
  const archiveRoot = path.join(root, "archive");
  let periodDirs = [];
  try {
    periodDirs = await fs.readdir(archiveRoot, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  for (const entry of periodDirs) {
    if (!entry.isDirectory() || !/^\d{4}-H[12]$/.test(entry.name)) continue;
    const loaded = await loadMarkdownDir(path.join(archiveRoot, entry.name), "archive");
    archived.push(...loaded);
  }

  const byDate = new Map();
  for (const scrap of [...live, ...archived]) {
    const existing = byDate.get(scrap.date);
    if (!existing || scrap.source === "archive") byDate.set(scrap.date, scrap);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function partitionScraps(scraps, currentPeriod) {
  const current = scraps.filter((scrap) => scrap.period === currentPeriod);
  const archived = scraps.filter((scrap) => scrap.period !== currentPeriod);
  const periods = new Map();
  for (const scrap of archived) {
    if (!periods.has(scrap.period)) periods.set(scrap.period, []);
    periods.get(scrap.period).push(scrap);
  }
  const archivePeriods = [...periods.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, items]) => ({
      key,
      label: periodLabel(key),
      scraps: items,
      dayCount: items.length,
      topicCount: items.reduce((sum, scrap) => sum + scrap.topics.length, 0),
    }));
  return { current, archived, archivePeriods };
}

export const PICKUP_LIMIT = 4;
const PICKUP_FALLBACK_DOMAINS = new Set([
  "AI / LLM",
  "Frontend / UI",
  "Mac",
  "アジャイル",
  "技術書",
]);

export function collectPickups(scraps, limit = PICKUP_LIMIT) {
  const marked = [];
  const preferred = [];
  const others = [];

  for (const scrap of scraps) {
    scrap.topics.forEach((topic, index) => {
      const item = {
        date: scrap.date,
        period: scrap.period,
        scrapTitle: scrap.title,
        topicIndex: index + 1,
        topic,
        pickup: Boolean(topic.pickup),
        fallback: false,
      };
      if (topic.pickup) marked.push(item);
      else if (PICKUP_FALLBACK_DOMAINS.has(topic.category)) preferred.push(item);
      else others.push(item);
    });
  }

  const selected = marked.slice(0, limit).map((item) => ({ ...item, fallback: false }));
  for (const item of [...preferred, ...others]) {
    if (selected.length >= limit) break;
    selected.push({ ...item, fallback: true });
  }
  return selected;
}

export function unique(values) {
  return [...new Set(values)];
}

export function formatJpDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][date.getUTCDay()];
  return `${year}年${month}月${day}日（${weekday}）`;
}

export function monthKey(isoDate) {
  return isoDate.slice(0, 7);
}

export function formatJpMonth(key) {
  const [year, month] = key.split("-");
  return `${year}年${Number(month)}月`;
}

function countLabel(scraps, name) {
  return scraps.reduce((total, scrap) => {
    const hits = scrap.topics.filter((topic) => (topic.labels ?? [topic.category]).includes(name)).length;
    return total + hits;
  }, 0);
}

function facetItems(ids, scraps) {
  return ids.map((name) => ({
    name,
    hint: categoryMeta(name)?.hint ?? name,
    count: countLabel(scraps, name),
  }));
}

export function collectFacets(scraps) {
  const used = unique(scraps.flatMap((scrap) => scrap.tags));
  const extra = used.filter((name) => !CANONICAL_TAGS.includes(name) && name !== "Other").sort();
  const monthCounts = new Map();
  for (const scrap of scraps) {
    monthCounts.set(monthKey(scrap.date), (monthCounts.get(monthKey(scrap.date)) ?? 0) + 1);
  }

  const months = [...monthCounts.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, count]) => ({ key, label: formatJpMonth(key), count }));

  return {
    domains: facetItems(DOMAIN_IDS, scraps),
    vendors: facetItems(VENDOR_IDS, scraps),
    extra: facetItems(extra, scraps),
    months,
  };
}
