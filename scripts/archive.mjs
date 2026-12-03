import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { currentPeriodKey, loadScraps, periodKey } from "./parse.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const flags = new Set(argv.filter((arg) => arg.startsWith("--")));
  return {
    dryRun: flags.has("--dry-run"),
    help: flags.has("--help") || flags.has("-h"),
  };
}

async function main() {
  const { dryRun, help } = parseArgs(process.argv.slice(2));
  if (help) {
    console.log(`Usage: npm run archive [-- --dry-run]

現行半期以外の scraps/*.md を archive/YYYY-H1/ または archive/YYYY-H2/ へ移動します。
ビルド時にも HTML は半期へ振り分けますが、リポジトリを軽く保つには半期の切り替わり後にこのコマンドを実行してください。`);
    return;
  }

  const site = JSON.parse(await fs.readFile(path.join(root, "site.config.json"), "utf8"));
  const currentPeriod = currentPeriodKey(new Date(), site.currentPeriod);
  const live = await loadScraps(path.join(root, "scraps"));
  const moves = live.filter((scrap) => periodKey(scrap.date) !== currentPeriod);

  if (!moves.length) {
    console.log(`現行半期 ${currentPeriod} 以外のファイルは scraps/ にありません。`);
    return;
  }

  for (const scrap of moves) {
    const period = periodKey(scrap.date);
    const from = path.join(root, "scraps", scrap.fileName);
    const toDir = path.join(root, "archive", period);
    const to = path.join(toDir, scrap.fileName);
    if (dryRun) {
      console.log(`would move scraps/${scrap.fileName} → archive/${period}/${scrap.fileName}`);
      continue;
    }
    await fs.mkdir(toDir, { recursive: true });
    try {
      await fs.access(to);
      throw new Error(`already exists: archive/${period}/${scrap.fileName}`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await fs.rename(from, to);
    console.log(`moved scraps/${scrap.fileName} → archive/${period}/${scrap.fileName}`);
  }

  if (dryRun) console.log(`${moves.length} file(s) would be archived (current=${currentPeriod}).`);
  else console.log(`archived ${moves.length} file(s). current period remains ${currentPeriod}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
