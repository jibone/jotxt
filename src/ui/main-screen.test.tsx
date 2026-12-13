import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { App } from "./app"

describe("App", () => {
  test("renders the placeholder main screen", async () => {
    const setup = await testRender(() => <App />, { width: 80, height: 24 })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Hello world"),
      )
      expect(frame).toContain("Hello world")
    } finally {
      setup.renderer.destroy()
    }
  })
})
