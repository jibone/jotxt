import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { Divider } from "./divider"

const WIDTH = 80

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
})
