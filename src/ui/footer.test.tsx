import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { Footer } from "./footer"

const WIDTH = 80

describe("Footer", () => {
  test("renders placeholders aligned left and right", async () => {
    const setup = await testRender(() => <Footer />, {
      width: WIDTH,
      height: 4,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Footer left") && value.includes("Footer right"),
      )
      const row = frame.split("\n")[0]
      expect(row?.startsWith(" Footer left")).toBe(true)
      expect(row?.endsWith("Footer right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("renders custom sections passed via props", async () => {
    const setup = await testRender(
      () => <Footer left="Custom left" right="Custom right" />,
      { width: WIDTH, height: 4 },
    )
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Custom left") && value.includes("Custom right"),
      )
      const row = frame.split("\n")[0]
      expect(row?.startsWith(" Custom left")).toBe(true)
      expect(row?.endsWith("Custom right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })
})
