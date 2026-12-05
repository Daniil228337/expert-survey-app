#!/usr/bin/env node
/**
 * Снимок проекта: дерево + содержимое исходников в один текстовый файл.
 * Использование:
 *   npm run snapshot
 *   npm run snapshot -- --only=src-tauri
 *   npm run snapshot -- --tree-only
 *   npm run snapshot -- --out=docs/code.txt --max-size=300 --with-locks
 */
import { readdirSync, statSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative, resolve, dirname, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ─────────── аргументы ───────────
const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const value = (name, fallback) => {
  const found = args.find((a) => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
};

if (has("help")) {
  console.log(`
Снимок проекта (дерево + содержимое файлов)

  --out=<путь>       куда сохранить (по умолчанию snapshots/project-<дата>.txt)
  --only=<подпапка>  снять только часть проекта, например src или src-tauri
  --max-size=<КБ>    порог размера файла, по умолчанию 200
  --with-locks       включить package-lock.json и Cargo.lock
  --tree-only        только дерево, без содержимого
  --md               формат Markdown с блоками кода вместо текстовых разделителей
`);
  process.exit(0);
}

const maxSizeKb = Number(value("max-size", "200")) || 200;
const MAX_SIZE = maxSizeKb * 1024;
const withLocks = has("with-locks");
const treeOnly = has("tree-only");
const markdown = has("md");
const onlyPrefix = value("only", "").replace(/\\/g, "/").replace(/^\.?\/+/, "").replace(/\/+$/, "");

const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
const outPath = resolve(ROOT, value("out", `snapshots/project-${stamp}.${markdown ? "md" : "txt"}`));
const outRel = relative(ROOT, outPath).replace(/\\/g, "/");

// ─────────── что исключаем ───────────
const EXCLUDED_DIRS = new Set([
  "node_modules", "target", "dist", "dist-survey", "dist-report",
  ".git", ".idea", ".vscode", ".cache", ".turbo", "coverage",
  "gen", "snapshots", "build", "out", ".next", ".venv", "__pycache__",
]);

const LOCK_FILES = new Set(["package-lock.json", "Cargo.lock", "yarn.lock", "pnpm-lock.yaml"]);

const EXCLUDED_FILE_RE = [
  /\.tsbuildinfo$/, /\.log$/, /\.map$/,
  /\.db$/, /\.db-wal$/, /\.db-shm$/, /\.db-journal$/, /\.sqlite3?$/,
  /\.backup-/, /^\.env/, /^\.DS_Store$/, /^Thumbs\.db$/,
];

const GENERATED_PATHS = [
  /^src-tauri\/resources\/.*\.html$/,   // собранные бандлы анкеты/отчёта
  /^src-tauri\/gen\//,
];

const BINARY_EXT = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".icns", ".webp", ".bmp",
  ".ttf", ".otf", ".woff", ".woff2", ".eot",
  ".exe", ".dll", ".so", ".dylib", ".bin", ".wasm", ".node",
  ".pdf", ".zip", ".7z", ".rar", ".gz", ".tar",
  ".mp3", ".wav", ".mp4", ".webm",
]);

const LANG_BY_EXT = {
  ".ts": "ts", ".tsx": "tsx", ".js": "js", ".mjs": "js", ".jsx": "jsx",
  ".rs": "rust", ".sql": "sql", ".json": "json", ".toml": "toml",
  ".css": "css", ".html": "html", ".md": "markdown", ".yml": "yaml", ".yaml": "yaml",
};

// ─────────── обход ───────────
const skipped = { dirs: 0, files: 0, reasons: {} };
const note = (reason) => {
  skipped.files += 1;
  skipped.reasons[reason] = (skipped.reasons[reason] ?? 0) + 1;
};

function skipReason(name, rel, full) {
  if (rel === outRel) return "сам снимок";
  if (!withLocks && LOCK_FILES.has(name)) return "lock-файлы";
  if (EXCLUDED_FILE_RE.some((re) => re.test(name))) return "служебные и временные";
  if (GENERATED_PATHS.some((re) => re.test(rel))) return "сгенерированные бандлы";
  if (BINARY_EXT.has(extname(name).toLowerCase())) return "бинарные файлы";
  let st;
  try { st = statSync(full); } catch { return "нечитаемые"; }
  if (st.size === 0) return "пустые";
  if (st.size > MAX_SIZE) return `больше ${maxSizeKb} КБ`;
  return null;
}

function walk(dir, acc = []) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    const rel = relative(ROOT, full).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) { skipped.dirs += 1; continue; }
      walk(full, acc);
    } else if (entry.isFile()) {
      if (onlyPrefix && !rel.startsWith(`${onlyPrefix}/`)) continue;
      const reason = skipReason(entry.name, rel, full);
      if (reason) { note(reason); continue; }
      acc.push({ rel, full });
    }
  }
  return acc;
}

function readText(full) {
  const buf = readFileSync(full);
  if (buf.subarray(0, Math.min(buf.length, 8000)).includes(0)) return null;
  const text = buf.toString("utf8");
  const bad = (text.match(/\uFFFD/g) ?? []).length;
  if (bad > text.length * 0.01) return null;
  return text;
}

// ─────────── дерево ───────────
function buildTree(paths) {
  const root = {};
  for (const p of paths) {
    const parts = p.split("/");
    let node = root;
    parts.forEach((part, i) => {
      const isFile = i === parts.length - 1;
      if (isFile) { node[part] = null; }
      else { node[part] ??= {}; node = node[part]; }
    });
  }
  return root;
}

function renderTree(node, prefix = "") {
  const names = Object.keys(node).sort((a, b) => {
    const aDir = node[a] !== null;
    const bDir = node[b] !== null;
    if (aDir !== bDir) return aDir ? -1 : 1;
    return a.localeCompare(b, "ru");
  });
  const lines = [];
  names.forEach((name, i) => {
    const last = i === names.length - 1;
    const isDir = node[name] !== null;
    lines.push(prefix + (last ? "└── " : "├── ") + name + (isDir ? "/" : ""));
    if (isDir) lines.push(...renderTree(node[name], prefix + (last ? "    " : "│   ")));
  });
  return lines;
}

// ─────────── сборка ───────────
const files = walk(onlyPrefix ? join(ROOT, onlyPrefix) : ROOT).sort((a, b) =>
  a.rel.localeCompare(b.rel, "ru")
);

const readable = [];
for (const file of files) {
  const text = readText(file.full);
  if (text === null) { note("бинарные файлы"); continue; }
  readable.push({ ...file, text });
}

const fmtSize = (bytes) =>
  bytes < 1024 ? `${bytes} Б`
    : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} КБ`
      : `${(bytes / 1024 / 1024).toFixed(2)} МБ`;

const BAR = "=".repeat(80);
const projectName = basename(ROOT);
const totalLines = readable.reduce((sum, f) => sum + f.text.split("\n").length, 0);
const out = [];

if (markdown) {
  out.push(`# Снимок проекта: ${projectName}`, "");
  out.push(`- Дата: ${now.toLocaleString("ru-RU")}`);
  out.push(`- Область: ${onlyPrefix || "весь проект"}`);
  out.push(`- Файлов: ${readable.length} · строк: ${totalLines}`, "");
  out.push("## Дерево проекта", "", "```text", `${projectName}/`, ...renderTree(buildTree(readable.map((f) => f.rel))), "```", "");
  if (!treeOnly) {
    out.push("## Содержимое файлов", "");
    for (const f of readable) {
      const lang = LANG_BY_EXT[extname(f.rel).toLowerCase()] ?? "";
      out.push(`### ${f.rel}`, "", `\`\`\`${lang}`, f.text.replace(/\s+$/, ""), "```", "");
    }
  }
} else {
  out.push(BAR, `СНИМОК ПРОЕКТА: ${projectName}`, BAR);
  out.push(`Дата:    ${now.toLocaleString("ru-RU")}`);
  out.push(`Корень:  ${ROOT}`);
  out.push(`Область: ${onlyPrefix || "весь проект"}`);
  out.push(`Файлов:  ${readable.length} · строк: ${totalLines}`);
  out.push(BAR, "", BAR, "ДЕРЕВО ПРОЕКТА", BAR, "");
  out.push(`${projectName}/`, ...renderTree(buildTree(readable.map((f) => f.rel))));
  out.push("");

  if (!treeOnly) {
    out.push(BAR, "СОДЕРЖИМОЕ ФАЙЛОВ", BAR, "");
    for (const f of readable) {
      const size = Buffer.byteLength(f.text, "utf8");
      out.push(BAR);
      out.push(`ФАЙЛ: ${f.rel}`);
      out.push(`Строк: ${f.text.split("\n").length} · Размер: ${fmtSize(size)}`);
      out.push(BAR, "");
      out.push(f.text.replace(/\s+$/, ""), "");
    }
  }

  out.push(BAR, "ПРОПУЩЕНО", BAR);
  out.push(`Каталогов исключено: ${skipped.dirs} (node_modules, target, dist*, .git и др.)`);
  out.push(`Файлов пропущено:    ${skipped.files}`);
  for (const [reason, count] of Object.entries(skipped.reasons).sort((a, b) => b[1] - a[1])) {
    out.push(`  — ${reason}: ${count}`);
  }
  out.push("", "Конец снимка.");
}

mkdirSync(dirname(outPath), { recursive: true });
const content = out.join("\n");
writeFileSync(outPath, content, "utf8");

console.log(`[snapshot] ${relative(ROOT, outPath)}`);
console.log(`[snapshot] файлов: ${readable.length}, строк: ${totalLines}, размер: ${fmtSize(Buffer.byteLength(content, "utf8"))}`);
console.log(`[snapshot] пропущено файлов: ${skipped.files}, каталогов: ${skipped.dirs}`);