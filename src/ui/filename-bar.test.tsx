import { describe, expect, test } from "bun:test"
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import { FilenameBar } from "./filename-bar"

const WIDTH = 40
const HEIGHT = 5

/** Fallback-theme slots: `primary` and `surface`. */
const FOCUSED_SLOT = 4
const IDLE_SLOT = 8

const noop = (): void => undefined

function renderBar(focused = false, renameFocused = false) {
  return testRender(
    () => (
      <FilenameBar
        name="note.txt"
        focused={focused}
        renameFocused={renameFocused}
        onInput={noop}
        onSubmit={noop}
        onFocus={noop}
        onRename={noop}
      />
    ),
    { width: WIDTH, height: HEIGHT },
  )
}

/** The top-left rounded corner span of the border. */
function borderSpan(setup: TestRendererSetup): CapturedSpan | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text.includes("╭")) return span
    }
  }
  return undefined
}

describe("FilenameBar", () => {
  test("renders the filename and the Rename button", async () => {
    const setup = await renderBar()
    try {
      const frame = await setup.waitForFrame(
        (value) => value.includes("note.txt") && value.includes("Rename"),
      )
      expect(frame.includes("note.txt")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border stays surface while nothing is focused", async () => {
    const setup = await renderBar()
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      expect(borderSpan(setup)?.fg.slot).toBe(IDLE_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border turns primary while the filename input is focused", async () => {
    const setup = await renderBar(true)
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      expect(borderSpan(setup)?.fg.slot).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border turns primary while Rename is focused", async () => {
    const setup = await renderBar(false, true)
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      expect(borderSpan(setup)?.fg.slot).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("typed text is sanitized into a safe filename", async () => {
    const setup = await renderBar(true)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await setup.mockInput.typeText("a b/c")
      const frame = await setup.waitForFrame((value) =>
        value.includes("note.txta-bc"),
      )
      expect(frame.includes("/")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })
})
