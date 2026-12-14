import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { Header } from "./header"

const WIDTH = 80

describe("Header", () => {
  test("renders placeholders aligned left and right", async () => {
    const setup = await testRender(() => <Header />, {
      width: WIDTH,
      height: 4,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Header left") && value.includes("Header right"),
      )
      const row = frame.split("\n")[0]
      expect(row?.startsWith(" Header left")).toBe(true)
      expect(row?.endsWith("Header right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("renders custom sections passed via props", async () => {
    const setup = await testRender(
      () => <Header left="Custom left" right="Custom right" />,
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
