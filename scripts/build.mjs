import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectFacets, loadScraps } from "./parse.mjs";
import { buildSearchIndex, renderDay, renderIndex, renderNotFound } from "./render.mjs";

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

async function main() {
  const site = JSON.parse(await fs.readFile(path.join(root, "site.config.json"), "utf8"));
  const scraps = await loadScraps(path.join(root, "scraps"));
  const facets = collectFacets(scraps);

  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(path.join(dist, "days"), { recursive: true });
  await copyDir(assetsSrc, path.join(dist, "assets"));
  await fs.writeFile(path.join(dist, ".nojekyll"), "");

  await fs.writeFile(path.join(dist, "index.html"), renderIndex({ site, scraps, facets }));
  await fs.writeFile(path.join(dist, "404.html"), renderNotFound(site));
  await fs.writeFile(
    path.join(dist, "assets", "index.json"),
    JSON.stringify(buildSearchIndex(scraps), null, 2),
  );

  for (const [index, scrap] of scraps.entries()) {
    const prev = scraps[index - 1];
    const next = scraps[index + 1];
    await fs.writeFile(
      path.join(dist, "days", `${scrap.date}.html`),
      renderDay({ site, scrap, prev, next }),
    );
  }

  console.log(`built ${scraps.length} scrap(s) → dist/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
