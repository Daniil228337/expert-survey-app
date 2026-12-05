import { mkdirSync, copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = resolve(root, "node_modules/@expo-google-fonts/inter");
const targetDir = resolve(root, "src-tauri/resources/fonts");
mkdirSync(targetDir, { recursive: true });

const targets = {
  regular: resolve(targetDir, "Inter-Regular.ttf"),
  bold: resolve(targetDir, "Inter-Bold.ttf"),
};

// Если шрифты уже подготовлены — ничего не делаем
const alreadyOk = Object.values(targets).every(
  (p) => existsSync(p) && statSync(p).size > 10_000
);
if (alreadyOk) {
  console.log("[fonts] Шрифты уже подготовлены, пропускаем.");
  process.exit(0);
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.toLowerCase().endsWith(".ttf")) out.push(full);
  }
  return out;
}

const files = walk(pkgDir);
if (files.length === 0) {
  console.error("[fonts] В пакете @expo-google-fonts/inter нет ни одного .ttf.");
  console.error("[fonts] Проверь установку: npm install @expo-google-fonts/inter");
  process.exit(1);
}

const base = (p) => p.split(/[\\/]/).pop();
const pick = (patterns) => {
  for (const re of patterns) {
    const hit = files.find((f) => re.test(base(f)));
    if (hit) return hit;
  }
  return null;
};

const regular = pick([/400Regular\.ttf$/i, /(^|[-_])Regular\.ttf$/i, /[-_]400\.ttf$/i]);
const bold = pick([/700Bold\.ttf$/i, /(^|[-_])Bold\.ttf$/i, /[-_]700\.ttf$/i]);

if (!regular || !bold) {
  console.error("[fonts] Не удалось определить Regular/Bold. Найденные TTF:");
  for (const f of files) console.error("   " + base(f));
  process.exit(1);
}

copyFileSync(regular, targets.regular);
copyFileSync(bold, targets.bold);
console.log(`[fonts] ${base(regular)} -> Inter-Regular.ttf`);
console.log(`[fonts] ${base(bold)} -> Inter-Bold.ttf`);