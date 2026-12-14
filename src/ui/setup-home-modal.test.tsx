import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { SetupHomeModal } from "./setup-home-modal"

const WIDTH = 80
const HEIGHT = 24

/** A lone ESC byte arms the input parser's escape-sequence deadline;
 * the keypress only fires once it passes. The harness's idle waits
 * return before that, so the Esc test waits it out in real
 * milliseconds — exactly what a terminal does. */
const ESC_SEQUENCE_FLUSH_MS = 300

/** The modal's row count; the centering test anchors on it. */
const MODAL_HEIGHT = 9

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

describe("SetupHomeModal", () => {
  test("renders a centered panel: border title, field label, prefilled input, focused submit", async () => {
    const setup = await testRender(
      () => <SetupHomeModal onClose={() => undefined} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Set up home folder") && value.includes("~/jotxt"),
      )
      const rows = frame.split("\n")
      const titleRowIndex = rows.findIndex((row) =>
        row.includes("Set up home folder"),
      )
      // The header is the border title, riding the top border of a
      // nine-row box, centered in the terminal.
      expect(rows[titleRowIndex]?.includes("┌")).toBe(true)
      expect(titleRowIndex).toBe(Math.floor((HEIGHT - MODAL_HEIGHT) / 2))
      expect(rows[titleRowIndex + 8]?.includes("└")).toBe(true)
      // Border title, padding, the field label, a gap, the input
      // field, a gap, the submit chip.
      const labelRowIndex = rows.findIndex((row) =>
        row.includes("Your notes location"),
      )
      const inputRowIndex = rows.findIndex((row) => row.includes("~/jotxt"))
      const submitRowIndex = rows.findIndex((row) => row.includes("Submit"))
      expect(labelRowIndex).toBe(titleRowIndex + 2)
      expect(inputRowIndex).toBe(labelRowIndex + 2)
      expect(submitRowIndex).toBe(inputRowIndex + 2)
      // The panel paints a background: the row under the title
      // border is filled, not left transparent.
      const fillRow = setup.captureSpans().lines[titleRowIndex + 1]?.spans ?? []
      expect(fillRow.some((span) => span.bg.a > 0)).toBe(true)
      // The submit chip carries the focused look: primary fill,
      // surface text.
      expect(spanFor(setup, "Submit")?.bg.slot).toBe(4)
      expect(spanFor(setup, "Submit")?.fg.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("typing lands in the prefilled input — focus on mount, no click", async () => {
    const setup = await testRender(
      () => <SetupHomeModal onClose={() => undefined} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      await setup.mockInput.typeText("-draft")
      const edited = await setup.waitForFrame((value) =>
        value.includes("~/jotxt-draft"),
      )
      expect(edited.includes("Set up home folder")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Enter in the input submits: onClose runs once", async () => {
    let closes = 0
    const setup = await testRender(
      () => <SetupHomeModal onClose={() => closes++} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(closes).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a click on the submit chip submits: onClose runs once", async () => {
    let closes = 0
    const setup = await testRender(
      () => <SetupHomeModal onClose={() => closes++} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("~/jotxt"),
      )
      const rows = frame.split("\n")
      const submitRowIndex = rows.findIndex((row) => row.includes("Submit"))
      const submitColumn = (rows[submitRowIndex] ?? "").indexOf("Submit")
      await setup.mockMouse.click(submitColumn, submitRowIndex)
      await setup.flush()
      expect(closes).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Escape dismisses: onClose runs once", async () => {
    let closes = 0
    const setup = await testRender(
      () => <SetupHomeModal onClose={() => closes++} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressEscape()
      await new Promise((resolve) => setTimeout(resolve, ESC_SEQUENCE_FLUSH_MS))
      await setup.flush()
      expect(closes).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })
})
