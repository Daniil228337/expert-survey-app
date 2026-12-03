/** SQLite datetime('now') хранит UTC без маркера. Показываем в локальном времени (ДС §5.3). */
export function formatDateTime(value: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return "—";
  const iso = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const withZone = iso.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const date = new Date(withZone);
  if (Number.isNaN(date.getTime())) return value;
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${date.getFullYear()} ${hh}:${mi}`;
}