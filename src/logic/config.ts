/** The app's persisted configuration, read from and written to
 *  `~/.config/jotxt/config.json`.
 *
 * Plain data in, plain data out: paths and file I/O only, no renderer.
 * The UI layer turns the loaded config into screen state.
 */
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

/** The configuration file's shape. One field today; more land here as
 *  the app grows. */
export interface JotxtConfig {
  readonly home_dir: string
}

/** The configuration offered at setup, before one exists. */
export const DEFAULT_CONFIG: JotxtConfig = { home_dir: "~/jotxt" }

/** The user's home directory: `$HOME` when the shell sets it (what
 *  `~` means), else the OS answer. Read at call time, never cached. */
function homeDir(): string {
  return process.env.HOME || homedir()
}

/** The config file location: `~/.config/jotxt/config.json`. */
export function configPath(): string {
  return join(homeDir(), ".config", "jotxt", "config.json")
}

/** Resolves a leading `~` or `~/…` against the user's home directory;
 *  every other path passes through untouched. */
export function expandHome(path: string): string {
  if (path === "~") return homeDir()
  if (path.startsWith("~/")) return join(homeDir(), path.slice(2))
  return path
}

/** Whether an unknown parsed value is a usable config: an object with
 *  a non-empty `home_dir` string. */
function isConfig(value: unknown): value is JotxtConfig {
  if (typeof value !== "object" || value === null) return false
  const { home_dir: homeDir } = value as { home_dir?: unknown }
  return typeof homeDir === "string" && homeDir.trim().length > 0
}

/** Reads the config at `path`, defaulting to `configPath()`. Returns
 *  `null` when the file is missing, unreadable, not valid JSON, or not
 *  a usable config shape (e.g. no `home_dir`) — the caller then shows
 *  the setup state, and a save overwrites the broken file. */
export function readConfig(path: string = configPath()): JotxtConfig | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"))
    // Keep unknown fields so future config keys survive a read/save
    // round-trip, and trim home_dir so padded values still expand ~.
    return isConfig(parsed)
      ? { ...parsed, home_dir: parsed.home_dir.trim() }
      : null
  } catch {
    return null
  }
}

/** Saves the config at `path`, defaulting to `configPath()`: creates
 *  the home folder it names (expanding `~`) and the config file's
 *  directory, then writes the JSON atomically (temp file + rename) so
 *  a crash can't leave a truncated config. Returns false when any step
 *  fails, so the caller can keep the setup UI open. */
export function saveConfig(
  config: JotxtConfig,
  path: string = configPath(),
): boolean {
  const tmp = `${path}.tmp`
  try {
    const next: JotxtConfig = { ...config, home_dir: config.home_dir.trim() }
    mkdirSync(expandHome(next.home_dir), { recursive: true })
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`)
    renameSync(tmp, path)
    return true
  } catch {
    try {
      rmSync(tmp, { force: true })
    } catch {
      // Best-effort cleanup; the save already failed.
    }
    return false
  }
}
