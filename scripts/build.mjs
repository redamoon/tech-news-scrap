import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectFacets, collectPickups, currentPeriodKey, loadAllScraps, partitionScraps } from "./parse.mjs";
import {
  buildSearchIndex,
  renderArchiveIndex,
  renderDay,
  renderIndex,
  renderNotFound,
  renderPeriodIndex,
} from "./render.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const assetsSrc = path.join(root, "src", "assets");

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

async function writeDays(dir, scraps, site, currentPeriod) {
  await fs.mkdir(dir, { recursive: true });
  for (const [index, scrap] of scraps.entries()) {
    const prev = scraps[index - 1];
    const next = scraps[index + 1];
    await fs.writeFile(
      path.join(dir, `${scrap.date}.html`),
      renderDay({ site, scrap, prev, next, currentPeriod }),
    );
  }
}

async function main() {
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

  const currentFacets = collectFacets(current);
  const pickups = collectPickups(current);
  await fs.writeFile(
    path.join(dist, "index.html"),
    renderIndex({ site, scraps: current, facets: currentFacets, currentPeriod, pickups }),
  );
  await fs.writeFile(path.join(dist, "404.html"), renderNotFound(site));
  await fs.writeFile(
    path.join(dist, "assets", "index.json"),
    JSON.stringify(buildSearchIndex(current), null, 2),
  );
  await writeDays(path.join(dist, "days"), current, site, currentPeriod);

  await fs.writeFile(
    path.join(dist, "archive", "index.html"),
    renderArchiveIndex({ site, currentPeriod, archivePeriods }),
  );

  for (const period of archivePeriods) {
    const periodDir = path.join(dist, "archive", period.key);
    const daysDir = path.join(periodDir, "days");
    const facets = collectFacets(period.scraps);
    await fs.mkdir(daysDir, { recursive: true });
    await fs.writeFile(
      path.join(periodDir, "index.html"),
      renderPeriodIndex({ site, period: period.key, scraps: period.scraps, facets, currentPeriod }),
    );
    await fs.writeFile(
      path.join(periodDir, "index.json"),
      JSON.stringify(buildSearchIndex(period.scraps, { urlPrefix: "days/" }), null, 2),
    );
    await writeDays(daysDir, period.scraps, site, currentPeriod);
  }

  console.log(
    `built current ${current.length} + archive ${archivePeriods.reduce((sum, period) => sum + period.dayCount, 0)} scrap(s) → dist/ (${currentPeriod})`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
