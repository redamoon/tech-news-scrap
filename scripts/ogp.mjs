import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { formatJpDate } from "./parse.mjs";

export const DEFAULT_BASE_URL = "https://redamoon.github.io/tech-news-scrap";
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_DIR = "assets/ogp";
export const OG_HEADLINE_LIMIT = 3;
export const OG_HEADLINE_MAX_LENGTH = 52;
export const OG_SUBTITLE = "毎朝の技術ニューススクラップ";

const COLORS = {
  bg: "#f3eee4",
  elev: "#fffdf8",
  ink: "#1b1714",
  muted: "#6a635b",
  line: "#ddd4c6",
  accent: "#b42318",
  pickup: "#3f5c78",
};

const FONT_FILE = "NotoSansJP-VF.ttf";
const FONT_URLS = [
  "https://github.com/google/fonts/raw/main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf",
  "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosansjp/NotoSansJP%5Bwght%5D.ttf",
  "https://github.com/googlefonts/noto-cjk/raw/main/Sans/Variable/TTF/Subset/NotoSansJP-VF.ttf",
];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function h(type, props = {}, children = []) {
  const list = (Array.isArray(children) ? children : [children]).filter((child) => child != null && child !== false);
  return {
    type,
    props: {
      ...props,
      children: list.length <= 1 ? (list[0] ?? "") : list,
    },
  };
}

export function siteBaseUrl(site) {
  return String(site?.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function absoluteUrl(site, pathname = "/") {
  const base = siteBaseUrl(site);
  if (!pathname || pathname === "/") return `${base}/`;
  return `${base}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

export function ogImageFileName(date) {
  return date ? `${date}.png` : "default.png";
}

export function ogImageUrl(site, date) {
  return absoluteUrl(site, `/${OG_DIR}/${ogImageFileName(date)}`);
}

export function pageCanonicalPath(loc, { date, period, page = 1 } = {}) {
  switch (loc) {
    case "home":
      return "/";
    case "day":
      return `/days/${date}.html`;
    case "days":
      return "/days/";
    case "days-page":
      return `/days/page/${page}.html`;
    case "archive":
      return "/archive/";
    case "period":
      return `/archive/${period}/`;
    case "period-page":
      return `/archive/${period}/page/${page}.html`;
    case "archive-day":
      return `/archive/${period}/days/${date}.html`;
    default:
      return "/";
  }
}

export function truncateOgText(text, max = OG_HEADLINE_MAX_LENGTH) {
  const value = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!value) return "";
  if (value.length <= max) return value;
  return `${value.slice(0, max).trimEnd()}…`;
}

export function selectOgHeadlines(scrap, limit = OG_HEADLINE_LIMIT) {
  const topics = Array.isArray(scrap?.topics) ? scrap.topics : [];
  const marked = topics.filter((topic) => topic.pickup);
  const rest = topics.filter((topic) => !topic.pickup);
  const selected = [...marked, ...rest].slice(0, limit);
  const titles = selected.map((topic) => truncateOgText(topic.title)).filter(Boolean);
  if (titles.length) return titles;
  const fallback = truncateOgText(scrap?.highlight || scrap?.title || "");
  return fallback ? [fallback] : [];
}

export function readPngSize(buffer) {
  const png = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (png.length < 24 || png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error("not a PNG");
  }
  return {
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
  };
}

function fontCachePath() {
  return path.join(root, ".cache", "fonts", FONT_FILE);
}

function looksLikeFont(buffer) {
  if (!buffer || buffer.length < 10_000) return false;
  const tag = buffer.subarray(0, 4).toString("ascii");
  const ttf = buffer[0] === 0x00 && buffer[1] === 0x01 && buffer[2] === 0x00 && buffer[3] === 0x00;
  return ttf || tag === "OTTO" || tag === "wOFF" || tag === "wOF2" || tag === "ttcf";
}

async function downloadFont(url) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      Accept: "font/ttf,application/font-sfnt,application/octet-stream,*/*",
      "User-Agent": "tech-news-scrap-ogp-builder",
    },
  });
  if (!response.ok) {
    throw new Error(`${url} -> HTTP ${response.status}`);
  }
  const data = Buffer.from(await response.arrayBuffer());
  if (!looksLikeFont(data)) {
    throw new Error(`${url} -> not a font (${data.length} bytes)`);
  }
  return data;
}

export async function loadOgFont({ cacheDir } = {}) {
  const cacheFile = cacheDir ? path.join(cacheDir, FONT_FILE) : fontCachePath();
  try {
    const cached = await fs.readFile(cacheFile);
    if (looksLikeFont(cached)) return cached;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  let lastError;
  for (const url of FONT_URLS) {
    try {
      const data = await downloadFont(url);
      await fs.mkdir(path.dirname(cacheFile), { recursive: true });
      await fs.writeFile(cacheFile, data);
      return data;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Noto Sans JP の取得に失敗しました: ${lastError?.message ?? lastError}`);
}

function ogFonts(fontData) {
  return [
    { name: "Noto Sans JP", data: fontData, weight: 400, style: "normal" },
    { name: "Noto Sans JP", data: fontData, weight: 500, style: "normal" },
    { name: "Noto Sans JP", data: fontData, weight: 700, style: "normal" },
  ];
}

function stamp() {
  return h(
    "div",
    {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "72px",
        height: "72px",
        border: `3px solid ${COLORS.accent}`,
        borderRadius: "999px",
        color: COLORS.accent,
        fontSize: "22px",
        fontWeight: 700,
        letterSpacing: "0.14em",
      },
    },
    "日刊",
  );
}

function brandBlock(site, { compact = false } = {}) {
  return h(
    "div",
    {
      style: {
        display: "flex",
        alignItems: "center",
        gap: "20px",
      },
    },
    [
      stamp(),
      h(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            gap: compact ? "2px" : "6px",
          },
        },
        [
          h(
            "div",
            {
              style: {
                fontSize: compact ? "26px" : "30px",
                fontWeight: 700,
                letterSpacing: "0.04em",
                color: COLORS.ink,
              },
            },
            site.title,
          ),
          h(
            "div",
            {
              style: {
                fontSize: "18px",
                color: COLORS.muted,
                letterSpacing: "0.02em",
              },
            },
            compact ? OG_SUBTITLE : site.tagline || OG_SUBTITLE,
          ),
        ],
      ),
    ],
  );
}

function frame(children) {
  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        backgroundColor: COLORS.bg,
        color: COLORS.ink,
        fontFamily: "Noto Sans JP",
        padding: 28,
      },
    },
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          flexGrow: 1,
          backgroundColor: COLORS.elev,
          border: `1px solid ${COLORS.line}`,
          borderLeft: `14px solid ${COLORS.accent}`,
          padding: "40px 48px",
        },
      },
      children,
    ),
  );
}

export function defaultOgTree(site) {
  const subtitle = site.ogSubtitle || OG_SUBTITLE;
  return frame([
    brandBlock(site),
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "16px",
          flexGrow: 1,
          paddingTop: "12px",
          paddingBottom: "12px",
        },
      },
      [
        h(
          "div",
          {
            style: {
              fontSize: "54px",
              fontWeight: 700,
              lineHeight: 1.3,
              letterSpacing: "0.04em",
              color: COLORS.ink,
            },
          },
          subtitle,
        ),
        h(
          "div",
          {
            style: {
              width: "96px",
              height: "4px",
              backgroundColor: COLORS.accent,
            },
          },
          "",
        ),
      ],
    ),
    h(
      "div",
      {
        style: {
          display: "flex",
          color: COLORS.muted,
          fontSize: "22px",
          lineHeight: 1.5,
          borderTop: `1px solid ${COLORS.line}`,
          paddingTop: "24px",
        },
      },
      "平日の技術ニュースを1日1スクラップで残す",
    ),
  ]);
}

export function dayOgTree(site, scrap) {
  const headlines = selectOgHeadlines(scrap);
  const rows = headlines.map((title, index) =>
    h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          gap: "18px",
        },
      },
      [
        h(
          "div",
          {
            style: {
              display: "flex",
              width: "48px",
              color: COLORS.accent,
              fontSize: "22px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            },
          },
          String(index + 1).padStart(2, "0"),
        ),
        h(
          "div",
          {
            style: {
              display: "flex",
              flex: 1,
              fontSize: "28px",
              fontWeight: 500,
              lineHeight: 1.4,
              color: COLORS.ink,
            },
          },
          title,
        ),
      ],
    ),
  );

  return frame([
    h(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        },
      },
      [
        brandBlock(site, { compact: true }),
        h(
          "div",
          {
            style: {
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "4px",
            },
          },
          [
            h(
              "div",
              {
                style: {
                  fontSize: "36px",
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  color: COLORS.pickup,
                },
              },
              scrap.date,
            ),
            h(
              "div",
              {
                style: {
                  fontSize: "18px",
                  color: COLORS.muted,
                },
              },
              formatJpDate(scrap.date),
            ),
          ],
        ),
      ],
    ),
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          flex: 1,
          justifyContent: "center",
          paddingTop: "12px",
        },
      },
      rows.length
        ? rows
        : h(
            "div",
            {
              style: {
                fontSize: "28px",
                color: COLORS.muted,
              },
            },
            "この日の技術ニューススクラップ",
          ),
    ),
    h(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          color: COLORS.muted,
          fontSize: "20px",
          borderTop: `1px solid ${COLORS.line}`,
          paddingTop: "22px",
        },
      },
      [h("div", {}, site.ogSubtitle || OG_SUBTITLE), h("div", {}, site.title)],
    ),
  ]);
}

export async function renderOgPng(tree, fontData) {
  const [{ default: satori }, { Resvg }] = await Promise.all([import("satori"), import("@resvg/resvg-js")]);
  const svg = await satori(tree, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: ogFonts(fontData),
  });
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: OG_WIDTH },
  });
  return Buffer.from(resvg.render().asPng());
}

export async function generateDefaultOgPng(site, fontData) {
  return renderOgPng(defaultOgTree(site), fontData);
}

export async function generateDayOgPng(site, scrap, fontData) {
  return renderOgPng(dayOgTree(site, scrap), fontData);
}

async function mapLimit(items, limit, fn) {
  if (!items.length) return [];
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function writeOgImages({ dist, site, scraps, concurrency = 8 }) {
  const fontData = await loadOgFont();
  const ogDir = path.join(dist, OG_DIR);
  await fs.mkdir(ogDir, { recursive: true });

  const defaultPng = await generateDefaultOgPng(site, fontData);
  await fs.writeFile(path.join(ogDir, ogImageFileName()), defaultPng);

  const byDate = new Map();
  for (const scrap of scraps ?? []) {
    if (scrap?.date) byDate.set(scrap.date, scrap);
  }
  const days = [...byDate.values()];
  await mapLimit(days, concurrency, async (scrap) => {
    const png = await generateDayOgPng(site, scrap, fontData);
    await fs.writeFile(path.join(ogDir, ogImageFileName(scrap.date)), png);
  });

  return { defaultCount: 1, dayCount: days.length, dir: ogDir };
}
