import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { RGBA } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { Divider } from "./divider"

const WIDTH = 80

/** Foreground color of the rule's span, straight from the presented
 *  frame. */
function ruleFg(setup: TestRendererSetup): RGBA | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text.includes("─")) return span.fg
    }
  }
  return undefined
}

describe("Divider", () => {
  test("renders a full-width rule on exactly one row", async () => {
    const setup = await testRender(() => <Divider />, {
      width: WIDTH,
      height: 4,
    })
    try {
      const frame = await setup.waitForFrame((value) => value.includes("─"))
      const rows = frame.split("\n")
      expect(rows[0]).toBe("─".repeat(WIDTH))
      expect(rows[1]?.trim()).toBe("")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a borderColor prop overrides the theme's border color", async () => {
    const setup = await testRender(() => <Divider borderColor="#ff0000" />, {
      width: WIDTH,
      height: 4,
    })
    try {
      await setup.waitForFrame((value) => value.includes("─"))
      expect(ruleFg(setup)?.equals(RGBA.fromHex("#ff0000"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })
})
