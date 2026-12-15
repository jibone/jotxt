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
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import { App } from "./app"

const WIDTH = 80
const HEIGHT = 24

/** A lone ESC byte arms the input parser's escape-sequence deadline;
 * the keypress only fires once it passes. The harness's idle waits
 * return before that, so the Esc test waits it out in real
 * milliseconds — exactly what a terminal does. */
const ESC_SEQUENCE_FLUSH_MS = 300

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

/** The text span whose text is exactly `needle`, straight from the
 *  presented frame — button labels paint as one span. */
function spanFor(
  setup: TestRendererSetup,
  needle: string,
): CapturedSpan | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text === needle) return span
    }
  }
  return undefined
}

describe("App", () => {
  test("renders the header/footer skeleton around the body", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Header left") &&
          value.includes("Header right") &&
          value.includes("No home folder detected") &&
          value.includes("Set up home folder") &&
          value.includes("Footer left") &&
          value.includes("Footer right"),
      )
      const rows = frame.split("\n")
      expect(rows[0]?.startsWith(" Header left")).toBe(true)
      expect(rows[0]?.endsWith("Header right ")).toBe(true)
      expect(rows[1]).toBe("─".repeat(WIDTH))
      const noteRowIndex = rows.findIndex((row) =>
        row.includes("No home folder detected"),
      )
      expect(noteRowIndex).toBeGreaterThan(1)
      expect(noteRowIndex).toBeLessThan(HEIGHT - 2)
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
      // Setup button: one gap row below the note — a focused chip,
      // ready for Enter or a click.
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Set up home folder"),
      )
      expect(buttonRowIndex).toBe(noteRowIndex + 2)
      expect(buttonRowIndex).toBeLessThan(HEIGHT - 2)
      expect(rows[HEIGHT - 2]).toBe("─".repeat(WIDTH))
      expect(rows[HEIGHT - 1]?.startsWith(" Footer left")).toBe(true)
      expect(rows[HEIGHT - 1]?.endsWith("Footer right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an existing config replaces the empty state with the New file button", async () => {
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
      expect(frame.includes("No home folder detected")).toBe(false)
      expect(frame.includes("Set up home folder")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a corrupt config falls back to the empty state", async () => {
    mkdirSync(dirname(configFile()), { recursive: true })
    writeFileSync(configFile(), "{ not json")
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      expect(frame.includes("New file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Enter opens the setup modal; the body steps aside", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      setup.mockInput.pressEnter()
      const modal = await setup.waitForFrame(
        (value) =>
          value.includes("Set up home folder") && value.includes("~/jotxt"),
      )
      // With the modal open the label belongs to its title alone.
      expect(modal.includes("No home folder detected")).toBe(false)
      const rows = modal.split("\n")
      const titleRowIndex = rows.findIndex((row) =>
        row.includes("Set up home folder"),
      )
      const labelRowIndex = rows.findIndex((row) =>
        row.includes("Your jotxt notes home folder:"),
      )
      const inputRowIndex = rows.findIndex((row) => row.includes("~/jotxt"))
      const submitRowIndex = rows.findIndex((row) => row.includes("Submit"))
      // The header is the border title: the label rides the panel's
      // top border row, a ten-row box.
      expect(rows[titleRowIndex]?.includes("┌")).toBe(true)
      expect(rows[titleRowIndex + 9]?.includes("└")).toBe(true)
      // Border title, padding, field label, gap, the input field,
      // gap, the focused submit chip, the error line — centered
      // between the dividers.
      expect(labelRowIndex).toBe(titleRowIndex + 2)
      expect(inputRowIndex).toBe(labelRowIndex + 2)
      expect(submitRowIndex).toBe(inputRowIndex + 2)
      expect(titleRowIndex).toBeGreaterThan(1)
      expect(titleRowIndex + 9).toBeLessThan(HEIGHT - 2)
      // The submit chip carries the focused look: primary fill,
      // surface text.
      expect(spanFor(setup, "Submit")?.bg.slot).toBe(4)
      expect(spanFor(setup, "Submit")?.fg.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a mouse click on the setup button opens the modal", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      const rows = frame.split("\n")
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Set up home folder"),
      )
      const buttonColumn = (rows[buttonRowIndex] ?? "").indexOf(
        "Set up home folder",
      )
      await setup.mockMouse.click(buttonColumn, buttonRowIndex)
      const modal = await setup.waitForFrame((value) =>
        value.includes("~/jotxt"),
      )
      expect(modal.includes("No home folder detected")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the modal input is prefilled and editable; Enter saves the config", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      // Typing lands in the input, after the prefilled path.
      await setup.mockInput.typeText("-draft")
      const edited = await setup.waitForFrame((value) =>
        value.includes("~/jotxt-draft"),
      )
      expect(edited.includes("Set up home folder")).toBe(true)
      // Enter inside the input saves: the modal closes and the body
      // switches to the configured state.
      setup.mockInput.pressEnter()
      const configured = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(configured.includes("~/jotxt")).toBe(false)
      expect(configured.includes("No home folder detected")).toBe(false)
      // The config file and the home folder it names both exist.
      const saved: unknown = JSON.parse(readFileSync(configFile(), "utf8"))
      expect(saved).toEqual({ home_dir: "~/jotxt-draft" })
      expect(existsSync(join(home, "jotxt-draft"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a mouse click on the submit button saves the config", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      setup.mockInput.pressEnter()
      const modal = await setup.waitForFrame((value) =>
        value.includes("~/jotxt"),
      )
      const rows = modal.split("\n")
      const submitRowIndex = rows.findIndex((row) => row.includes("Submit"))
      const submitColumn = (rows[submitRowIndex] ?? "").indexOf("Submit")
      await setup.mockMouse.click(submitColumn, submitRowIndex)
      await setup.waitForFrame((value) => value.includes("New file"))
      const saved: unknown = JSON.parse(readFileSync(configFile(), "utf8"))
      expect(saved).toEqual({ home_dir: "~/jotxt" })
      expect(existsSync(join(home, "jotxt"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a failed save keeps the modal open with the error line", async () => {
    // A file where the config directory should go makes the write fail.
    mkdirSync(join(home, ".config"), { recursive: true })
    writeFileSync(join(home, ".config", "jotxt"), "not a directory")
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressEnter()
      const failed = await setup.waitForFrame((value) =>
        value.includes("Could not save config"),
      )
      expect(failed.includes("Your jotxt notes home folder:")).toBe(true)
      expect(failed.includes("New file")).toBe(false)
      expect(existsSync(configFile())).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Escape closes the modal", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) =>
        value.includes("No home folder detected"),
      )
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressEscape()
      await new Promise((resolve) => setTimeout(resolve, ESC_SEQUENCE_FLUSH_MS))
      const closed = await setup.waitForFrame(
        (value) => !value.includes("~/jotxt"),
      )
      expect(closed.includes("No home folder detected")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })
})
