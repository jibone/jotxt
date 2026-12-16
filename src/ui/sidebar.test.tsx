import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { Sidebar } from "./sidebar"

const WIDTH = 80
const HEIGHT = 6
const BODY_ROW = 3
const HANDLE_START = 19

/** Column of the resize handle's vertical rule on a rendered row. */
function handleColumn(row: string): number {
  return row.indexOf("│")
}

describe("Sidebar", () => {
  test("renders the placeholder text and the resize handle", async () => {
    const setup = await testRender(() => <Sidebar />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("sidebar content"),
      )
      const rows = frame.split("\n")
      expect(rows[1]?.startsWith(" sidebar content")).toBe(true)
      // The handle's rule spans every panel row at the right edge.
      for (const row of rows.slice(0, HEIGHT)) {
        expect(handleColumn(row)).toBe(HANDLE_START)
      }
    } finally {
      setup.renderer.destroy()
    }
  })

  test("dragging the handle widens the sidebar", async () => {
    const setup = await testRender(() => <Sidebar />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("│"))
      await setup.mockMouse.drag(HANDLE_START, BODY_ROW, 25, BODY_ROW)
      const frame = await setup.waitForFrame(
        (value) => handleColumn(value.split("\n")[BODY_ROW] ?? "") === 25,
      )
      expect(frame.split("\n")[1]?.startsWith(" sidebar content")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("dragging past the left bound clamps to the minimum width", async () => {
    const setup = await testRender(() => <Sidebar />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("│"))
      await setup.mockMouse.drag(HANDLE_START, BODY_ROW, 0, BODY_ROW)
      // The sidebar's minimum width is 15 cells, so its handle stops at
      // column 14.
      await setup.waitForFrame(
        (value) => handleColumn(value.split("\n")[BODY_ROW] ?? "") === 14,
      )
    } finally {
      setup.renderer.destroy()
    }
  })
})
