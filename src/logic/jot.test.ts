import { afterEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createJot,
  deleteJot,
  finalizeFileName,
  listJots,
  readJot,
  renameJot,
  sanitizeFileName,
  saveJot,
} from "./jot"

/** Temp dirs created by a test, removed after it. */
let dirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "jotxt-jot-"))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  dirs = []
})

/** Milliseconds whose Unix timestamp in seconds is 1700000000. */
const NOW = 1_700_000_000_500

describe("createJot", () => {
  test("creates an empty untitled file named by the Unix timestamp", () => {
    const home = tempDir()
    const jot = createJot(join(home, "jotxt"), NOW)
    if (jot === null) throw new Error("expected a jot")
    expect(jot.name).toBe("untitled-1700000000.txt")
    expect(jot.path).toBe(join(home, "jotxt", "untitled-1700000000.txt"))
    expect(jot.content).toBe("")
    expect(readFileSync(jot.path, "utf8")).toBe("")
  })

  test("expands a leading ~ against HOME", () => {
    const home = tempDir()
    const previous = process.env.HOME
    process.env.HOME = home
    try {
      const jot = createJot("~/jotxt", NOW)
      if (jot === null) throw new Error("expected a jot")
      expect(jot.path).toBe(join(home, "jotxt", "untitled-1700000000.txt"))
    } finally {
      if (previous === undefined) delete process.env.HOME
      else process.env.HOME = previous
    }
  })

  test("never overwrites an existing untitled file", () => {
    const home = tempDir()
    const existing = join(home, "untitled-1700000000.txt")
    writeFileSync(existing, "keep me")
    const jot = createJot(home, NOW)
    if (jot === null) throw new Error("expected a jot")
    expect(jot.name).toBe("untitled-1700000001.txt")
    expect(readFileSync(existing, "utf8")).toBe("keep me")
  })

  test("returns null when the home folder cannot be created", () => {
    const home = tempDir()
    const blocked = join(home, "blocked")
    writeFileSync(blocked, "not a directory")
    expect(createJot(blocked, NOW)).toBeNull()
  })
})

describe("readJot", () => {
  test("reads an existing file's name and contents", () => {
    const home = tempDir()
    const path = join(home, "note.txt")
    writeFileSync(path, "body")
    expect(readJot(path)).toEqual({ path, name: "note.txt", content: "body" })
  })

  test("returns null for a missing file", () => {
    const home = tempDir()
    expect(readJot(join(home, "missing.txt"))).toBeNull()
  })
})

describe("listJots", () => {
  test("lists only .txt files, titled without the extension", () => {
    const home = tempDir()
    writeFileSync(join(home, "note.txt"), "")
    writeFileSync(join(home, "other.md"), "")
    mkdirSync(join(home, "folder.txt"))
    const jots = listJots(home)
    expect(jots).toEqual([
      {
        path: join(home, "note.txt"),
        title: "note",
        modifiedAt: expect.any(Number),
      },
    ])
  })

  test("orders most recently modified first", () => {
    const home = tempDir()
    const older = join(home, "older.txt")
    const newer = join(home, "newer.txt")
    writeFileSync(older, "")
    writeFileSync(newer, "")
    utimesSync(older, new Date(1_000), new Date(1_000))
    utimesSync(newer, new Date(2_000), new Date(2_000))
    expect(listJots(home).map((jot) => jot.title)).toEqual(["newer", "older"])
  })

  test("ties in modified time order by title", () => {
    const home = tempDir()
    for (const name of ["b.txt", "a.txt"]) {
      writeFileSync(join(home, name), "")
      utimesSync(join(home, name), new Date(1_000), new Date(1_000))
    }
    expect(listJots(home).map((jot) => jot.title)).toEqual(["a", "b"])
  })

  test("lists nothing for a missing folder", () => {
    expect(listJots(join(tempDir(), "missing"))).toEqual([])
  })

  test("expands a leading ~ against HOME", () => {
    const home = tempDir()
    const previous = process.env.HOME
    process.env.HOME = home
    try {
      writeFileSync(join(home, "note.txt"), "")
      expect(listJots("~").map((jot) => jot.title)).toEqual(["note"])
    } finally {
      if (previous === undefined) delete process.env.HOME
      else process.env.HOME = previous
    }
  })
})

describe("deleteJot", () => {
  test("removes the file", () => {
    const home = tempDir()
    const path = join(home, "note.txt")
    writeFileSync(path, "bye")
    expect(deleteJot(path)).toBe(true)
    expect(existsSync(path)).toBe(false)
  })

  test("returns false for a missing file", () => {
    const home = tempDir()
    expect(deleteJot(join(home, "missing.txt"))).toBe(false)
  })
})

describe("saveJot", () => {
  test("writes the content back to the file", () => {
    const home = tempDir()
    const path = join(home, "note.txt")
    writeFileSync(path, "old")
    expect(saveJot(path, "new text")).toBe(true)
    expect(readFileSync(path, "utf8")).toBe("new text")
    expect(existsSync(`${path}.tmp`)).toBe(false)
  })

  test("returns false when the file cannot be written", () => {
    const home = tempDir()
    expect(saveJot(join(home, "missing", "note.txt"), "x")).toBe(false)
  })
})

describe("sanitizeFileName", () => {
  test("keeps letters, numbers, dots, dashes, and underscores", () => {
    expect(sanitizeFileName("my_note-1.txt")).toBe("my_note-1.txt")
  })

  test("turns whitespace runs into one dash", () => {
    expect(sanitizeFileName("my  note")).toBe("my-note")
  })

  test("drops path separators and other unsafe characters", () => {
    expect(sanitizeFileName('../a/b\\c:d*e?f"g<h>i|j')).toBe("..abcdefghij")
  })

  test("keeps unicode letters", () => {
    expect(sanitizeFileName("näme 日本語")).toBe("näme-日本語")
  })
})

describe("finalizeFileName", () => {
  test("trims edge dashes", () => {
    expect(finalizeFileName("  my note  ")).toBe("my-note.txt")
  })

  test("adds the .txt extension only when missing", () => {
    expect(finalizeFileName("note")).toBe("note.txt")
    expect(finalizeFileName("note.txt")).toBe("note.txt")
    expect(finalizeFileName("note.TXT")).toBe("note.TXT")
  })

  test("is empty when nothing usable is left", () => {
    expect(finalizeFileName(" / ")).toBe("")
    expect(finalizeFileName("---")).toBe("")
  })
})

describe("renameJot", () => {
  test("renames the file in the same folder with the .txt name", () => {
    const home = tempDir()
    const path = join(home, "note.txt")
    writeFileSync(path, "body")
    const renamed = renameJot(path, "my note")
    if (renamed === null) throw new Error("expected a rename")
    expect(renamed).toEqual({
      path: join(home, "my-note.txt"),
      name: "my-note.txt",
    })
    expect(existsSync(path)).toBe(false)
    expect(readFileSync(renamed.path, "utf8")).toBe("body")
  })

  test("refuses a name another file already has", () => {
    const home = tempDir()
    const path = join(home, "a.txt")
    writeFileSync(path, "a")
    writeFileSync(join(home, "b.txt"), "b")
    expect(renameJot(path, "b")).toBeNull()
    expect(readFileSync(join(home, "b.txt"), "utf8")).toBe("b")
  })

  test("refuses empty names", () => {
    const home = tempDir()
    const path = join(home, "a.txt")
    writeFileSync(path, "a")
    expect(renameJot(path, "  / ")).toBeNull()
    expect(existsSync(path)).toBe(true)
  })

  test("renaming to the current name is a no-op success", () => {
    const home = tempDir()
    const path = join(home, "a.txt")
    writeFileSync(path, "a")
    expect(renameJot(path, "a")).toEqual({ path, name: "a.txt" })
  })
})
