import { invoke } from "@tauri-apps/api/core";

/** Ошибка бэкенда в контракте { kind, message } (Б8 §7.2). */
export class AppError extends Error {
  readonly kind: string;
  constructor(kind: string, message: string) {
    super(message);
    this.name = "AppError";
    this.kind = kind;
  }
}

interface BackendError {
  kind: string;
  message: string;
}

function isBackendError(e: unknown): e is BackendError {
  return (
    typeof e === "object" &&
    e !== null &&
    "kind" in e &&
    "message" in e &&
    typeof (e as BackendError).kind === "string" &&
    typeof (e as BackendError).message === "string"
  );
}

/** Единая точка вызова команд. Превращает Err бэкенда в AppError. */
export async function call<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (e) {
    if (isBackendError(e)) {
      throw new AppError(e.kind, e.message);
    }
    throw new AppError("Internal", e instanceof Error ? e.message : String(e));
  }
}

/* ── Типы результатов (синхронизированы с Rust) ── */
export interface AppInfo {
  version: string;
  db_path: string;
  logs_dir: string;
}

export interface DbHealth {
  journal_mode: string;
  foreign_keys: number;
}

/* ── Команды Этапа 0 ── */
export const ping = () => call<string>("ping");
export const appInfo = () => call<AppInfo>("app_info");
export const dbHealth = () => call<DbHealth>("db_health");
export const forceError = (kind: string) => call<string>("force_error", { kind });