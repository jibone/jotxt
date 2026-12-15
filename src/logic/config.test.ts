import { afterEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import type { JotxtConfig } from "./config"
import { configPath, expandHome, readConfig, saveConfig } from "./config"

/** Temp dirs created by a test, removed after it. */
let dirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "jotxt-config-"))
  dirs.push(dir)
  return dir
}

/** Runs `body` with `HOME` pointed at `home`, restoring it after. */
function withHome(home: string, body: () => void): void {
  const previous = process.env.HOME
  process.env.HOME = home
  try {
    body()
  } finally {
    if (previous === undefined) delete process.env.HOME
    else process.env.HOME = previous
  }
}

afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  dirs = []
})

describe("configPath", () => {
  test("sits under ~/.config/jotxt", () => {
    expect(configPath()).toBe(
      join(homedir(), ".config", "jotxt", "config.json"),
    )
  })
})

describe("expandHome", () => {
  test("expands a leading tilde", () => {
    expect(expandHome("~")).toBe(homedir())
    expect(expandHome("~/jotxt")).toBe(join(homedir(), "jotxt"))
  })

  test("leaves other paths untouched", () => {
    expect(expandHome("/tmp/jotxt")).toBe("/tmp/jotxt")
    expect(expandHome("relative/path")).toBe("relative/path")
    expect(expandHome("~someone/notes")).toBe("~someone/notes")
  })
})

describe("readConfig", () => {
  test("returns null when the file is missing", () => {
    expect(readConfig(join(tempDir(), "config.json"))).toBeNull()
  })

  test("reads a saved config back", () => {
    const path = join(tempDir(), "config.json")
    const config: JotxtConfig = { home_dir: join(tempDir(), "notes") }
    expect(saveConfig(config, path)).toBe(true)
    expect(readConfig(path)).toEqual(config)
  })

  test("returns null for invalid JSON", () => {
    const path = join(tempDir(), "config.json")
    writeFileSync(path, "{ not json")
    expect(readConfig(path)).toBeNull()
  })

  test("returns null when home_dir is missing or unusable", () => {
    const path = join(tempDir(), "config.json")
    for (const body of [
      JSON.stringify({ other: true }),
      JSON.stringify({ home_dir: 42 }),
      JSON.stringify({ home_dir: "   " }),
    ]) {
      writeFileSync(path, body)
      expect(readConfig(path)).toBeNull()
    }
  })

  test("trims home_dir and keeps unknown fields", () => {
    const path = join(tempDir(), "config.json")
    writeFileSync(
      path,
      JSON.stringify({ home_dir: "  ~/jotxt  ", theme: "dark" }),
    )
    // Unknown fields are kept at runtime so future config keys
    // survive a read/save round-trip; the type only names today's.
    const read: unknown = readConfig(path)
    expect(read).toEqual({ home_dir: "~/jotxt", theme: "dark" })
  })
})

describe("saveConfig", () => {
  test("writes pretty JSON with a trailing newline, creating directories", () => {
    const root = tempDir()
    const path = join(root, "nested", "config.json")
    const home = join(root, "notes")
    expect(saveConfig({ home_dir: home }, path)).toBe(true)
    expect(readFileSync(path, "utf8")).toBe(
      `{\n  "home_dir": ${JSON.stringify(home)}\n}\n`,
    )
    expect(existsSync(home)).toBe(true)
  })

  test("creates the home folder, expanding a leading tilde", () => {
    const root = tempDir()
    withHome(root, () => {
      expect(
        saveConfig({ home_dir: "~/notes" }, join(root, "config.json")),
      ).toBe(true)
      expect(existsSync(join(root, "notes"))).toBe(true)
    })
  })

  test("writes home_dir trimmed", () => {
    const root = tempDir()
    const path = join(root, "config.json")
    const home = join(root, "notes")
    expect(saveConfig({ home_dir: `  ${home}  ` }, path)).toBe(true)
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ home_dir: home })
  })

  test("returns false when the config path cannot be written", () => {
    const root = tempDir()
    const blocker = join(root, "blocker")
    writeFileSync(blocker, "not a directory")
    expect(
      saveConfig(
        { home_dir: join(root, "notes") },
        join(blocker, "config.json"),
      ),
    ).toBe(false)
  })
})
