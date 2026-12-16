import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { testRender } from "@opentui/solid"
import { App } from "./app"

const WIDTH = 80
const HEIGHT = 24

/** Sandboxed home for the test: the app resolves its config path and
 *  `~` against `$HOME`, so every file it reads or writes stays in a
 *  temp dir. */
let home: string
let previousHome: string | undefined

beforeEach(() => {
  previousHome = process.env.HOME
  home = mkdtempSync(join(tmpdir(), "jotxt-home-"))
  process.env.HOME = home
})

afterEach(() => {
  if (previousHome === undefined) delete process.env.HOME
  else process.env.HOME = previousHome
  rmSync(home, { recursive: true, force: true })
})

/** `~/.config/jotxt/config.json` inside the sandboxed home. */
function configFile(): string {
  return join(home, ".config", "jotxt", "config.json")
}

describe("App", () => {
  test("renders the header/footer skeleton around the setup form", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Header left") &&
          value.includes("Header right") &&
          value.includes("sidebar content") &&
          value.includes("No config detected") &&
          value.includes("Create config file") &&
          value.includes("Footer left") &&
          value.includes("Footer right"),
      )
      const rows = frame.split("\n")
      expect(rows[0]?.startsWith(" Header left")).toBe(true)
      expect(rows[0]?.endsWith("Header right ")).toBe(true)
      expect(rows[1]).toBe("─".repeat(WIDTH))
      const noteRowIndex = rows.findIndex((row) =>
        row.includes("No config detected"),
      )
      expect(noteRowIndex).toBeGreaterThan(1)
      expect(noteRowIndex).toBeLessThan(HEIGHT - 2)
      // Sidebar column: the placeholder padded one cell in, in a body
      // row, with the content area starting to its right.
      const sidebarRowIndex = rows.findIndex((row) =>
        row.includes("sidebar content"),
      )
      expect(sidebarRowIndex).toBeGreaterThan(1)
      expect(sidebarRowIndex).toBeLessThan(HEIGHT - 2)
      const sidebarColumn = (rows[sidebarRowIndex] ?? "").indexOf(
        "sidebar content",
      )
      expect(sidebarColumn).toBe(1)
      const noteColumn = (rows[noteRowIndex] ?? "").indexOf(
        "No config detected",
      )
      expect(noteColumn).toBeGreaterThan(
        sidebarColumn + "sidebar content".length,
      )
      // Wordmark: six rows of block glyphs — fat █ strokes and thin
      // ╔╗║╚╝═ outlines — sit one gap row above the note, fully inside
      // the body between the dividers.
      const BLOCK_GLYPH = /[█╔╗║╚╝═]/u
      const wordmarkTop = noteRowIndex - 7
      expect(wordmarkTop).toBeGreaterThan(1)
      for (let i = wordmarkTop; i < wordmarkTop + 6; i++) {
        expect(BLOCK_GLYPH.test(rows[i] ?? "")).toBe(true)
      }
      expect(BLOCK_GLYPH.test(rows[noteRowIndex - 1] ?? "")).toBe(false)
      // Field row, create button, and path hint stack below the note,
      // one gap row apart, still inside the body.
      const fieldRowIndex = rows.findIndex((row) => row.includes("home_dir:"))
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Create config file"),
      )
      const hintRowIndex = rows.findIndex((row) =>
        row.includes("jotxt config is at ~/.config/jotxt/config.json"),
      )
      expect(fieldRowIndex).toBe(noteRowIndex + 2)
      expect(buttonRowIndex).toBe(fieldRowIndex + 2)
      expect(hintRowIndex).toBe(buttonRowIndex + 2)
      expect(hintRowIndex).toBeLessThan(HEIGHT - 2)
      expect(rows[HEIGHT - 2]).toBe("─".repeat(WIDTH))
      expect(rows[HEIGHT - 1]?.startsWith(" Footer left")).toBe(true)
      expect(rows[HEIGHT - 1]?.endsWith("Footer right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an existing config replaces the setup form with the New file button", async () => {
    mkdirSync(dirname(configFile()), { recursive: true })
    writeFileSync(configFile(), JSON.stringify({ home_dir: "~/jotxt" }))
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(frame.includes("No config detected")).toBe(false)
      expect(frame.includes("Create config file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a corrupt config falls back to the setup form", async () => {
    mkdirSync(dirname(configFile()), { recursive: true })
    writeFileSync(configFile(), "{ not json")
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No config detected"),
      )
      expect(frame.includes("New file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a config without home_dir falls back to the setup form", async () => {
    mkdirSync(dirname(configFile()), { recursive: true })
    writeFileSync(configFile(), JSON.stringify({ theme: "dark" }))
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No config detected"),
      )
      expect(frame.includes("New file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("editing the field and pressing Enter creates the config and home folder", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("No config detected"))
      await setup.mockInput.typeText("-draft")
      await setup.waitForFrame((value) => value.includes("~/jotxt-draft"))
      setup.mockInput.pressEnter()
      const configured = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(configured.includes("No config detected")).toBe(false)
      expect(configured.includes("~/jotxt")).toBe(false)
      const saved: unknown = JSON.parse(readFileSync(configFile(), "utf8"))
      expect(saved).toEqual({ home_dir: "~/jotxt-draft" })
      expect(existsSync(join(home, "jotxt-draft"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a mouse click on the create button writes the config", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Create config file"),
      )
      const rows = frame.split("\n")
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Create config file"),
      )
      const buttonColumn = (rows[buttonRowIndex] ?? "").indexOf(
        "Create config file",
      )
      await setup.mockMouse.click(buttonColumn, buttonRowIndex)
      await setup.waitForFrame((value) => value.includes("New file"))
      const saved: unknown = JSON.parse(readFileSync(configFile(), "utf8"))
      expect(saved).toEqual({ home_dir: "~/jotxt" })
      expect(existsSync(join(home, "jotxt"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a failed save keeps the setup form with the error line", async () => {
    // A file where the config directory should go makes the write fail.
    mkdirSync(join(home, ".config"), { recursive: true })
    writeFileSync(join(home, ".config", "jotxt"), "not a directory")
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("No config detected"))
      setup.mockInput.pressEnter()
      const failed = await setup.waitForFrame((value) =>
        value.includes("Could not save config"),
      )
      expect(failed.includes("home_dir:")).toBe(true)
      expect(failed.includes("New file")).toBe(false)
      expect(existsSync(configFile())).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })
})
