import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

export const CANONICAL_TAGS = ["AI", "Frontend", "C/C++/C#", "Windows", "Security"];

const CATEGORY_ALIASES = new Map([
  ["ai", "AI"],
  ["frontend", "Frontend"],
  ["front-end", "Frontend"],
  ["front end", "Frontend"],
  ["c/c++/c#", "C/C++/C#"],
  ["c++", "C/C++/C#"],
  ["c#", "C/C++/C#"],
  [".net", "C/C++/C#"],
  ["dotnet", "C/C++/C#"],
  ["windows", "Windows"],
  ["desktop", "Windows"],
  ["e2e", "Windows"],
  ["security", "Security"],
  ["脆弱性", "Security"],
]);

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

function parseTopic(block) {
  const lines = block.replace(/\r\n/g, "\n").split("\n");
  const title = (lines.shift() ?? "").replace(/\s*\{#[^}]+\}\s*$/, "").trim();
  const meta = { category: "Other", summary: "", sources: [] };
  const bodyLines = [];
  let inMetaList = true;

  for (const line of lines) {
    if (inMetaList) {
      if (!line.trim()) continue;
      const item = line.match(/^\s*[-*]\s*(カテゴリ|要点|出典)\s*[:：]\s*(.*)$/);
      if (item) {
        const [, key, value] = item;
        if (key === "カテゴリ") meta.category = normalizeCategory(value);
        else if (key === "要点") meta.summary = value.trim();
        else if (key === "出典" && value.trim()) meta.sources.push(parseSourceLine(value.trim()));
        continue;
      }
      inMetaList = false;
    }
    bodyLines.push(line);
  }

  return {
    title,
    category: meta.category,
    summary: meta.summary,
    sources: meta.sources,
    bodyMarkdown: bodyLines.join("\n").trim(),
  };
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

  const frontTags = Array.isArray(data.tags)
    ? data.tags.map((tag) => normalizeCategory(tag))
    : [];
  const tags = unique([
    ...frontTags,
    ...topics.map((topic) => topic.category).filter((tag) => tag !== "Other"),
  ]);

  return {
    date,
    title: String(data.title ?? `${formatJpDate(date)}の技術ニュース`).trim(),
    highlight: String(data.highlight ?? topics[0]?.title ?? "").trim(),
    tags,
    introMarkdown,
    topics,
    fileName,
  };
}

export async function loadScraps(scrapsDir) {
  const entries = await fs.readdir(scrapsDir);
  const files = entries
    .filter((name) => name.endsWith(".md") && !name.startsWith("_"))
    .sort()
    .reverse();

  const scraps = [];
  for (const fileName of files) {
    const raw = await fs.readFile(path.join(scrapsDir, fileName), "utf8");
    scraps.push(parseScrapMarkdown(raw, fileName));
  }
  return scraps;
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

export function collectFacets(scraps) {
  const tagCounts = new Map();
  const monthCounts = new Map();
  for (const scrap of scraps) {
    monthCounts.set(monthKey(scrap.date), (monthCounts.get(monthKey(scrap.date)) ?? 0) + 1);
    for (const tag of scrap.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }

  const tags = [
    ...CANONICAL_TAGS.filter((tag) => tagCounts.has(tag)),
    ...[...tagCounts.keys()].filter((tag) => !CANONICAL_TAGS.includes(tag)).sort(),
  ].map((name) => ({ name, count: tagCounts.get(name) }));

  const months = [...monthCounts.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, count]) => ({ key, label: formatJpMonth(key), count }));

  return { tags, months };
}
