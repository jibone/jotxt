import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { Button } from "./button"

const WIDTH = 40
const HEIGHT = 8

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

/** The label's global cell: its row and column in the frame. */
function labelAt(
  frame: string,
  needle: string,
): { row: number; column: number } {
  const rows = frame.split("\n")
  const row = rows.findIndex((value) => value.includes(needle))
  return { row, column: (rows[row] ?? "").indexOf(needle) }
}

/** A mouse move's over/out pair and the repaint it triggers ride
 *  the event loop; the harness's idle waits can break out before
 *  they land, so hover assertions wait real milliseconds first. */
const MOUSE_SETTLE_MS = 100

describe("Button", () => {
  test("idle: surface fill, plain text", async () => {
    const setup = await testRender(() => <Button label="Idle" />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("Idle"))
      expect(spanFor(setup, "Idle")?.bg.slot).toBe(8)
      expect(spanFor(setup, "Idle")?.fg.intent).toBe("default")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused: primary fill, surface text", async () => {
    const setup = await testRender(() => <Button label="Hot" focused />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("Hot"))
      expect(spanFor(setup, "Hot")?.bg.slot).toBe(4)
      expect(spanFor(setup, "Hot")?.fg.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("hover: muted fill, primary text — back to idle on leave", async () => {
    const setup = await testRender(() => <Button label="Hover me" />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Hover me"),
      )
      const { row, column } = labelAt(frame, "Hover me")
      await setup.mockMouse.moveTo(column, row)
      await new Promise((resolve) => setTimeout(resolve, MOUSE_SETTLE_MS))
      await setup.flush()
      expect(spanFor(setup, "Hover me")?.bg.slot).toBe(8)
      expect(spanFor(setup, "Hover me")?.fg.slot).toBe(4)
      // Leaving the chip drops the hover look — the corner cell is
      // far outside the chip (which sits at the origin here).
      await setup.mockMouse.moveTo(WIDTH - 1, HEIGHT - 1)
      await new Promise((resolve) => setTimeout(resolve, MOUSE_SETTLE_MS))
      await setup.flush()
      expect(spanFor(setup, "Hover me")?.bg.slot).toBe(8)
      expect(spanFor(setup, "Hover me")?.fg.intent).toBe("default")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused beats hover: passing over the focused chip never dims it", async () => {
    const setup = await testRender(() => <Button label="Hot" focused />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) => value.includes("Hot"))
      const { row, column } = labelAt(frame, "Hot")
      await setup.mockMouse.moveTo(column, row)
      await new Promise((resolve) => setTimeout(resolve, MOUSE_SETTLE_MS))
      await setup.flush()
      expect(spanFor(setup, "Hot")?.bg.slot).toBe(4)
      expect(spanFor(setup, "Hot")?.fg.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("focused danger: danger fill, surface text", async () => {
    const setup = await testRender(
      () => <Button label="Burn" variant="danger" focused />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("Burn"))
      expect(spanFor(setup, "Burn")?.bg.slot).toBe(1)
      expect(spanFor(setup, "Burn")?.fg.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("hover on danger: muted fill, danger text", async () => {
    const setup = await testRender(
      () => <Button label="Careful" variant="danger" />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Careful"),
      )
      const { row, column } = labelAt(frame, "Careful")
      await setup.mockMouse.moveTo(column, row)
      await new Promise((resolve) => setTimeout(resolve, MOUSE_SETTLE_MS))
      await setup.flush()
      expect(spanFor(setup, "Careful")?.bg.slot).toBe(8)
      expect(spanFor(setup, "Careful")?.fg.slot).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a left-button click fires onPress", async () => {
    let presses = 0
    const setup = await testRender(
      () => <Button label="Press" onPress={() => presses++} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) => value.includes("Press"))
      const { row, column } = labelAt(frame, "Press")
      await setup.mockMouse.click(column, row)
      await setup.flush()
      expect(presses).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a click starts no text selection", async () => {
    const setup = await testRender(
      () => <Button label="No select" onPress={() => undefined} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No select"),
      )
      const { row, column } = labelAt(frame, "No select")
      await setup.mockMouse.click(column, row)
      await setup.flush()
      expect(setup.renderer.hasSelection).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })
})
