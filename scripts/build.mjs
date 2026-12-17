import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { collectFacets, collectPickups, currentPeriodKey, loadAllScraps, partitionScraps } from "./parse.mjs";
import { writeOgImages } from "./ogp.mjs";
import {
  buildSearchIndex,
  paginateItems,
  renderArchiveIndex,
  renderDay,
  renderDaysIndex,
  renderIndex,
  renderNotFound,
  renderPeriodIndex,
} from "./render.mjs";

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true });
  const entries = await fs.readdir(from, { withFileTypes: true });
  for (const entry of entries) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) await copyDir(source, target);
    else await fs.copyFile(source, target);
  }
}

async function writeDays(dir, scraps, site, currentPeriod, { legacyUrl = false } = {}) {
  await fs.mkdir(dir, { recursive: true });
  for (const [index, scrap] of scraps.entries()) {
    const prev = scraps[index - 1];
    const next = scraps[index + 1];
    await fs.writeFile(
      path.join(dir, `${scrap.date}.html`),
      renderDay({ site, scrap, prev, next, currentPeriod, legacyUrl }),
    );
  }
}

async function writePagedListing(dir, pages, renderPage) {
  await fs.mkdir(dir, { recursive: true });
  for (const chunk of pages) {
    const html = renderPage(chunk);
    if (chunk.page <= 1) {
      await fs.writeFile(path.join(dir, "index.html"), html);
      continue;
    }
    const pageDir = path.join(dir, "page");
    await fs.mkdir(pageDir, { recursive: true });
    await fs.writeFile(path.join(pageDir, `${chunk.page}.html`), html);
  }
}

export async function buildSite(root = projectRoot) {
  const dist = path.join(root, "dist");
  const assetsSrc = path.join(root, "src", "assets");
  const site = JSON.parse(await fs.readFile(path.join(root, "site.config.json"), "utf8"));
  const currentPeriod = currentPeriodKey(new Date(), site.currentPeriod);
  const scraps = await loadAllScraps(root);
  const { current, archivePeriods } = partitionScraps(scraps, currentPeriod);
  const leftovers = current.filter((scrap) => scrap.source === "archive");
  const misplaced = scraps.filter((scrap) => scrap.source === "scraps" && scrap.period !== currentPeriod);

  if (misplaced.length) {
    console.warn(
      `warn: scraps/ に現行半期以外が ${misplaced.length} 件あります。HTML は archive/${misplaced[0].period}/ へ振り分けます。リポジトリ側は npm run archive で移動してください。`,
    );
    for (const scrap of misplaced) {
      console.warn(`  - ${scrap.fileName} → archive/${scrap.period}/`);
    }
  }
  if (leftovers.length) {
    console.warn(`warn: archive/ に現行半期のファイルが ${leftovers.length} 件あります。トップへ戻す場合は scraps/ へ移してください。`);
  }

  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(path.join(dist, "days"), { recursive: true });
  await fs.mkdir(path.join(dist, "archive"), { recursive: true });
  await copyDir(assetsSrc, path.join(dist, "assets"));
  await fs.writeFile(path.join(dist, ".nojekyll"), "");
  const ogp = await writeOgImages({ dist, site, scraps });
  console.log(`generated ${ogp.defaultCount} default + ${ogp.dayCount} day OGP image(s)`);

  const currentFacets = collectFacets(current);
  const latest = current[0] ?? null;
  const pickups = latest ? collectPickups([latest]) : [];
  await fs.writeFile(
    path.join(dist, "index.html"),
    renderIndex({ site, scrap: latest, currentPeriod, pickups }),
  );
  await fs.writeFile(path.join(dist, "404.html"), renderNotFound(site));
  await fs.writeFile(
    path.join(dist, "assets", "index.json"),
    JSON.stringify(buildSearchIndex(current), null, 2),
  );
  await writeDays(path.join(dist, "days"), current, site, currentPeriod);
  await writePagedListing(path.join(dist, "days"), paginateItems(current), (chunk) =>
    renderDaysIndex({
      site,
      scraps: chunk.items,
      facets: currentFacets,
      currentPeriod,
      page: chunk.page,
      pageCount: chunk.pageCount,
      totalDays: current.length,
    }),
  );

  await fs.writeFile(
    path.join(dist, "archive", "index.html"),
    renderArchiveIndex({ site, currentPeriod, archivePeriods }),
  );

  for (const period of archivePeriods) {
    const periodDir = path.join(dist, "archive", period.key);
    const daysDir = path.join(periodDir, "days");
    const facets = collectFacets(period.scraps);
    await fs.mkdir(daysDir, { recursive: true });
    await writePagedListing(periodDir, paginateItems(period.scraps), (chunk) =>
      renderPeriodIndex({
        site,
        period: period.key,
        scraps: chunk.items,
        facets,
        currentPeriod,
        page: chunk.page,
        pageCount: chunk.pageCount,
        totalDays: period.scraps.length,
      }),
    );
    await fs.writeFile(
      path.join(periodDir, "index.json"),
      JSON.stringify(buildSearchIndex(period.scraps, { urlPrefix: "days/" }), null, 2),
    );
    await writeDays(daysDir, period.scraps, site, currentPeriod);
    // 日付付きの共有URLは、半期をまたいでも同じ本文とアンカーを開けるようにする。
    await writeDays(path.join(dist, "days"), period.scraps, site, currentPeriod, { legacyUrl: true });
  }

  console.log(
    `built current ${current.length} + archive ${archivePeriods.reduce((sum, period) => sum + period.dayCount, 0)} scrap(s) → dist/ (${currentPeriod})`,
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  buildSite().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
