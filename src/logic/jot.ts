/** Jot files: plain text notes kept in the configured home folder.
 *
 * `createJot` makes a fresh, empty `untitled-<unixtimestamp>.txt` (never
 * overwriting an existing file); `createNamedJot` makes one under a
 * chosen name; `renameJot` commits a sanitized, `.txt`-suffixed name;
 * `saveJot` writes an open jot's text back atomically; `deleteJot`
 * removes one; `listJots` reads the folder back for the sidebar, and
 * `filterJots`/`findExactJot` search that list for the filename bar.
 * Paths and file I/O only, no renderer.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { basename, dirname, join } from "node:path"
import { expandHome } from "./config"

/** An open jot: its on-disk path, display name, and loaded contents. */
export interface JotFile {
  readonly path: string
  readonly name: string
  readonly content: string
}

/** A jot's identity after a rename: its new path and display name. */
export interface RenamedJot {
  readonly path: string
  readonly name: string
}

/** A jot as the sidebar lists it: its path, display title (the file
 *  name without the `.txt` extension), and modified time. */
export interface JotSummary {
  readonly path: string
  readonly title: string
  readonly modifiedAt: number
}

/** The name of a fresh jot, keyed by a Unix timestamp in seconds. */
function untitledName(timestamp: number): string {
  return `untitled-${timestamp}.txt`
}

/** Cleans a filename as it is typed: whitespace runs become one dash and
 *  every character outside the allowlist (Unicode letters and numbers,
 *  dot, dash, underscore) is dropped. That keeps the name a plain file
 *  name, never a path: slashes, backslashes, quotes, and control
 *  characters all disappear. */
export function sanitizeFileName(value: string): string {
  return value
    .replace(/\s+/gu, "-")
    .replace(/[^\p{L}\p{N}._-]/gu, "")
    .replace(/-+/gu, "-")
}

/** Strips leading and trailing dashes, without a backtracking regex. */
function trimDashes(value: string): string {
  let start = 0
  let end = value.length
  while (start < end && value[start] === "-") start += 1
  while (end > start && value[end - 1] === "-") end -= 1
  return value.slice(start, end)
}

/** The name a rename commits: sanitized, edges trimmed, and carrying the
 *  `.txt` extension every jot has (added when missing). Empty when
 *  nothing usable is left, which callers treat as an invalid name. */
export function finalizeFileName(value: string): string {
  const name = trimDashes(sanitizeFileName(value))
  if (name.length === 0) return ""
  return /\.txt$/iu.test(name) ? name : `${name}.txt`
}

/** Renames the jot at `path` to `newName` in the same folder, committing
 *  the finalized name (trimmed, `.txt`-suffixed). Returns the new
 *  identity, or null when the name is unusable, another file already has
 *  it, or the rename fails. Renaming to the current name is a no-op
 *  success. */
export function renameJot(path: string, newName: string): RenamedJot | null {
  const name = finalizeFileName(newName)
  if (name.length === 0 || name.includes("/") || name.includes("\\")) {
    return null
  }
  const next = join(dirname(path), name)
  if (next === path) return { path, name }
  if (existsSync(next)) return null
  try {
    renameSync(path, next)
    return { path: next, name }
  } catch {
    return null
  }
}

/** Reads the jot at `path`: its display name and contents. Returns null
 *  when the file is unreadable. */
export function readJot(path: string): JotFile | null {
  try {
    return { path, name: basename(path), content: readFileSync(path, "utf8") }
  } catch {
    return null
  }
}

/** Lists the jots in `homeDir` (expanding `~`), most recently modified
 *  first. Only regular files carrying the `.txt` extension count; ties
 *  in modified time order by title so the list is stable. A missing or
 *  unreadable folder lists nothing, and a file that vanishes mid-listing
 *  is skipped. */
export function listJots(homeDir: string): JotSummary[] {
  const dir = expandHome(homeDir)
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    return []
  }
  const jots: JotSummary[] = []
  for (const name of names) {
    if (!/\.txt$/iu.test(name)) continue
    const path = join(dir, name)
    try {
      const stats = statSync(path)
      if (!stats.isFile()) continue
      jots.push({
        path,
        title: name.replace(/\.txt$/iu, ""),
        modifiedAt: stats.mtimeMs,
      })
    } catch {
      // The file vanished between listing and stat; skip it.
    }
  }
  return jots.sort(
    (a, b) => b.modifiedAt - a.modifiedAt || a.title.localeCompare(b.title),
  )
}

/** Creates an empty jot named `name` (finalized: sanitized, trimmed,
 *  `.txt`-suffixed) in `homeDir` (expanding `~`) and returns it loaded.
 *  Refuses an unusable name and never overwrites an existing file:
 *  callers open the existing jot instead. Returns null when the name is
 *  unusable, taken, or the file cannot be created. */
export function createNamedJot(homeDir: string, name: string): JotFile | null {
  const dir = expandHome(homeDir)
  const finalName = finalizeFileName(name)
  if (finalName.length === 0 || finalName.includes("/")) return null
  const path = join(dir, finalName)
  if (existsSync(path)) return null
  try {
    mkdirSync(dir, { recursive: true })
    writeFileSync(path, "")
    return readJot(path)
  } catch {
    return null
  }
}

/** The query as search needles: the raw text plus its filename-
 *  sanitized form (with and without `.txt`), so "my note" still finds
 *  `my-note.txt`. Empty when the query has nothing to match on. */
function searchNeedles(query: string): string[] {
  const raw = query.trim().toLocaleLowerCase()
  if (raw.length === 0) return []
  const clean = trimDashes(sanitizeFileName(query)).toLocaleLowerCase()
  const withoutExt = clean.replace(/\.txt$/u, "")
  return [...new Set([raw, clean, withoutExt])].filter(
    (needle) => needle.length > 0,
  )
}

/** How well a title matches the needles: 0 exact, 1 prefix, 2 substring,
 *  null no match; the best rank any needle reaches counts. */
function matchRank(title: string, needles: readonly string[]): number | null {
  const lower = title.toLocaleLowerCase()
  let best: number | null = null
  for (const needle of needles) {
    let rank: number | null = null
    if (lower === needle) rank = 0
    else if (lower.startsWith(needle)) rank = 1
    else if (lower.includes(needle)) rank = 2
    if (rank !== null && (best === null || rank < best)) best = rank
  }
  return best
}

/** The jots matching `query`, best match first: an exact title beats a
 *  prefix, which beats a substring; equal ranks keep the list's order
 *  (most recently modified first). An empty query returns every jot, so
 *  focusing the search field doubles as a quick switcher. */
export function filterJots(jots: JotSummary[], query: string): JotSummary[] {
  const needles = searchNeedles(query)
  if (needles.length === 0) return jots
  const ranked: { jot: JotSummary; index: number; rank: number }[] = []
  jots.forEach((jot, index) => {
    const rank = matchRank(jot.title, needles)
    if (rank !== null) ranked.push({ jot, index, rank })
  })
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index)
  return ranked.map((entry) => entry.jot)
}

/** The jot whose file name `query` finalizes to, or null. The comparison
 *  is case-insensitive, matching the file systems jotxt runs on. */
export function findExactJot(
  jots: JotSummary[],
  query: string,
): JotSummary | null {
  const name = finalizeFileName(query).toLocaleLowerCase()
  if (name.length === 0) return null
  return (
    jots.find((jot) => `${jot.title}.txt`.toLocaleLowerCase() === name) ?? null
  )
}

/** Creates a new empty jot in `homeDir` (expanding `~`) and returns it
 *  loaded. The name starts at the current Unix timestamp in seconds;
 *  when that file already exists (two jots in the same second) the
 *  timestamp is bumped until the name is free, so no jot is ever
 *  overwritten. Returns null when the folder or file cannot be
 *  created. */
export function createJot(
  homeDir: string,
  now: number = Date.now(),
): JotFile | null {
  const dir = expandHome(homeDir)
  let timestamp = Math.floor(now / 1000)
  try {
    mkdirSync(dir, { recursive: true })
    let name = untitledName(timestamp)
    let path = join(dir, name)
    while (existsSync(path)) {
      timestamp += 1
      name = untitledName(timestamp)
      path = join(dir, name)
    }
    writeFileSync(path, "")
    return readJot(path)
  } catch {
    return null
  }
}

/** Writes an open jot's text back to `path`, atomically (temp file +
 *  rename) so a crash can't leave it truncated. Returns false when the
 *  write fails. */
export function saveJot(path: string, content: string): boolean {
  const tmp = `${path}.tmp`
  try {
    writeFileSync(tmp, content)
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

/** Deletes the jot at `path`. Returns false when the file cannot be
 *  removed (it is already gone, or the folder refuses the write). */
export function deleteJot(path: string): boolean {
  try {
    rmSync(path)
    return true
  } catch {
    return false
  }
}
