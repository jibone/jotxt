import { describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import { ActionBar } from "./action-bar"

const WIDTH = 40
const HEIGHT = 3

/** Fallback-theme slots: `primary` fills a focused button, `surface` an
 *  idle one. */
const FOCUSED_SLOT = 4
const IDLE_SLOT = 8

const noop = (): void => undefined

function renderBar(saveFocused = false, deleteFocused = false) {
  return testRender(
    () => (
      <ActionBar
        saveFocused={saveFocused}
        deleteFocused={deleteFocused}
        onSave={noop}
        onDelete={noop}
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

describe("ActionBar", () => {
  test("renders Save on the left and Delete on the right", async () => {
    const setup = await renderBar()
    try {
      const frame = await setup.waitForFrame(
        (value) => value.includes("Save") && value.includes("Delete"),
      )
      const row = frame.split("\n").find((line) => line.includes("Save")) ?? ""
      expect(row.indexOf("Save")).toBeLessThan(row.indexOf("Delete"))
    } finally {
      setup.renderer.destroy()
    }
  })

  test("buttons stay surface while nothing is focused", async () => {
    const setup = await renderBar()
    try {
      await setup.waitForFrame((value) => value.includes("Save"))
      expect(labelBg(setup, "Save")).toBe(IDLE_SLOT)
      expect(labelBg(setup, "Delete")).toBe(IDLE_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused Save paints primary", async () => {
    const setup = await renderBar(true)
    try {
      await setup.waitForFrame((value) => value.includes("Save"))
      expect(labelBg(setup, "Save")).toBe(FOCUSED_SLOT)
      expect(labelBg(setup, "Delete")).toBe(IDLE_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused Delete paints primary", async () => {
    const setup = await renderBar(false, true)
    try {
      await setup.waitForFrame((value) => value.includes("Delete"))
      expect(labelBg(setup, "Save")).toBe(IDLE_SLOT)
      expect(labelBg(setup, "Delete")).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })
})
