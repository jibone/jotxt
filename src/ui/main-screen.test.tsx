import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { App } from "./app"

const WIDTH = 80
const HEIGHT = 24

/** A lone ESC byte arms the input parser's escape-sequence deadline;
 * the keypress only fires once it passes. The harness's idle waits
 * return before that, so the Esc test waits it out in real
 * milliseconds — exactly what a terminal does. */
const ESC_SEQUENCE_FLUSH_MS = 300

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
        row.includes("Your notes location"),
      )
      const inputRowIndex = rows.findIndex((row) => row.includes("~/jotxt"))
      const submitRowIndex = rows.findIndex((row) => row.includes("Submit"))
      // The header is the border title: the label rides the panel's
      // top border row, a nine-row box.
      expect(rows[titleRowIndex]?.includes("┌")).toBe(true)
      expect(rows[titleRowIndex + 8]?.includes("└")).toBe(true)
      // Border title, padding, field label, gap, the input field,
      // gap, the focused submit chip — centered between the
      // dividers.
      expect(labelRowIndex).toBe(titleRowIndex + 2)
      expect(inputRowIndex).toBe(labelRowIndex + 2)
      expect(submitRowIndex).toBe(inputRowIndex + 2)
      expect(titleRowIndex).toBeGreaterThan(1)
      expect(titleRowIndex + 8).toBeLessThan(HEIGHT - 2)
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

  test("the modal input is prefilled and editable; Enter submits", async () => {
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
      // Enter inside the input submits: the modal closes and the
      // body — note and button — returns.
      setup.mockInput.pressEnter()
      const closed = await setup.waitForFrame(
        (value) => !value.includes("~/jotxt"),
      )
      expect(closed.includes("No home folder detected")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a mouse click on the submit button closes the modal", async () => {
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
      const closed = await setup.waitForFrame(
        (value) => !value.includes("~/jotxt"),
      )
      expect(closed.includes("No home folder detected")).toBe(true)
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
