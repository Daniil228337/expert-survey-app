import { mkdirSync, copyFileSync, existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const targetDir = resolve(root, "src-tauri/resources/fonts");
mkdirSync(targetDir, { recursive: true });

const REGULAR = resolve(targetDir, "Inter-Regular.ttf");
const BOLD = resolve(targetDir, "Inter-Bold.ttf");
const base = (p) => p.split(/[\\/]/).pop();
const ready = (p) => existsSync(p) && statSync(p).size > 20_000;

if (ready(REGULAR) && ready(BOLD)) {
  console.log("[fonts] шрифты уже подготовлены");
  process.exit(0);
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.ttf$/i.test(e.name)) out.push(full);
  }
  return out;
}

const pick = (files, patterns) => {
  for (const re of patterns) {
    const hit = files.find((f) => re.test(base(f)));
    if (hit) return hit;
  }
  return null;
};

for (const pkg of ["@expo-google-fonts/inter", "@expo-google-fonts/pt-sans", "@expo-google-fonts/roboto"]) {
  const files = walk(resolve(root, "node_modules", pkg));
  if (files.length === 0) continue;
  const r = pick(files, [/400Regular\.ttf$/i, /(^|[-_])Regular\.ttf$/i, /[-_]400\.ttf$/i]);
  const b = pick(files, [/700Bold\.ttf$/i, /(^|[-_])Bold\.ttf$/i, /[-_]700\.ttf$/i]);
  if (r && b) {
    copyFileSync(r, REGULAR);
    copyFileSync(b, BOLD);
    console.log(`[fonts] источник: ${pkg}`);
    console.log(`[fonts] ${base(r)} -> Inter-Regular.ttf`);
    console.log(`[fonts] ${base(b)} -> Inter-Bold.ttf`);
    process.exit(0);
  }
  console.log(`[fonts] ${pkg}: найдено ${files.length} TTF, но нет пары Regular/Bold:`);
  for (const f of files.slice(0, 20)) console.log("   " + base(f));
}

const RAW = "https://raw.githubusercontent.com/google/fonts/main";
const FAMILIES = [
  { name: "PT Sans", r: `${RAW}/ofl/ptsans/PT_Sans-Web-Regular.ttf`, b: `${RAW}/ofl/ptsans/PT_Sans-Web-Bold.ttf` },
  { name: "PT Sans (alt)", r: `${RAW}/ofl/ptsans/PTSans-Regular.ttf`, b: `${RAW}/ofl/ptsans/PTSans-Bold.ttf` },
  { name: "PT Serif", r: `${RAW}/ofl/ptserif/PT_Serif-Web-Regular.ttf`, b: `${RAW}/ofl/ptserif/PT_Serif-Web-Bold.ttf` },
];

async function grab(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 20_000 ? buf : null;
  } catch {
    return null;
  }
}

console.log("[fonts] локальные пакеты не дали пару TTF — беру статический шрифт с кириллицей из Google Fonts");
for (const family of FAMILIES) {
  const [r, b] = await Promise.all([grab(family.r), grab(family.b)]);
  if (!r || !b) continue;
  writeFileSync(REGULAR, r);
  writeFileSync(BOLD, b);
  console.log(`[fonts] ${family.name}: Regular ${(r.length / 1024).toFixed(0)} КБ, Bold ${(b.length / 1024).toFixed(0)} КБ`);
  console.log("[fonts] имена файлов сохранены как Inter-*.ttf, реальный тип — " + family.name);
  process.exit(0);
}

console.error("[fonts] не удалось получить TTF ни из пакетов, ни из сети");
process.exit(1);