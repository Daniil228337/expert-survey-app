import { mkdirSync, copyFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(root, "src-tauri/resources");
mkdirSync(target, { recursive: true });

for (const [from, to] of [
  ["dist-survey/offline.html", "survey_bundle.html"],
  ["dist-report/report.html", "report_bundle.html"],
]) {
  const src = resolve(root, from);
  if (!existsSync(src)) continue;
  copyFileSync(src, resolve(target, to));
  console.log(`[bundles] ${from} -> src-tauri/resources/${to}`);
}