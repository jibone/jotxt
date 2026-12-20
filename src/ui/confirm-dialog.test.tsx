import { describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import type { ConfirmChoice } from "./confirm-dialog"
import { ConfirmDialog } from "./confirm-dialog"

const WIDTH = 40
const HEIGHT = 10

/** Fallback-theme slots: `primary` fills a focused button, `surface` an
 *  idle one, `danger` (red) the destructive Yes. */
const FOCUSED_SLOT = 4
const IDLE_SLOT = 8
const DANGER_SLOT = 1

const MESSAGE = 'Delete "note.txt"?'

function renderDialog(
  focused: ConfirmChoice,
  handlers: Readonly<{ onYes?: () => void; onCancel?: () => void }> = {},
) {
  return testRender(
    () => (
      <ConfirmDialog
        message={MESSAGE}
        focused={focused}
        onYes={handlers.onYes ?? (() => undefined)}
        onCancel={handlers.onCancel ?? (() => undefined)}
      />
    ),
    { width: WIDTH, height: HEIGHT },
  )
}

/** The painted background slot of a button's label. */
function labelBg(setup: TestRendererSetup, label: string): number | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text === label) return span.bg.slot
    }
  }
  return undefined
}

/** The label's global cell: its row and column in the frame. */
function labelAt(
  frame: string,
  needle: string,
): { row: number; column: number } {
  const rows = frame.split("\n")
  const row = rows.findIndex((value) => value.includes(needle))
  return { row, column: (rows[row] ?? "").indexOf(needle) }
}

describe("ConfirmDialog", () => {
  test("renders the message with Yes and Cancel", async () => {
    const setup = await renderDialog("cancel")
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes(MESSAGE) &&
          value.includes("Yes") &&
          value.includes("Cancel"),
      )
      expect(frame.includes(MESSAGE)).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused Yes paints danger", async () => {
    const setup = await renderDialog("yes")
    try {
      await setup.waitForFrame((value) => value.includes("Yes"))
      expect(labelBg(setup, "Yes")).toBe(DANGER_SLOT)
      expect(labelBg(setup, "Cancel")).toBe(IDLE_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused Cancel paints primary", async () => {
    const setup = await renderDialog("cancel")
    try {
      await setup.waitForFrame((value) => value.includes("Cancel"))
      expect(labelBg(setup, "Yes")).toBe(IDLE_SLOT)
      expect(labelBg(setup, "Cancel")).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a left click on Yes confirms", async () => {
    let yes = 0
    let cancel = 0
    const setup = await renderDialog("cancel", {
      onYes: () => (yes += 1),
      onCancel: () => (cancel += 1),
    })
    try {
      const frame = await setup.waitForFrame((value) => value.includes("Yes"))
      const button = labelAt(frame, "Yes")
      await setup.mockMouse.click(button.column, button.row)
      await setup.flush()
      expect(yes).toBe(1)
      expect(cancel).toBe(0)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a left click on Cancel cancels", async () => {
    let yes = 0
    let cancel = 0
    const setup = await renderDialog("yes", {
      onYes: () => (yes += 1),
      onCancel: () => (cancel += 1),
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Cancel"),
      )
      const button = labelAt(frame, "Cancel")
      await setup.mockMouse.click(button.column, button.row)
      await setup.flush()
      expect(yes).toBe(0)
      expect(cancel).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })
})
