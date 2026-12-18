import { describe, expect, test } from "bun:test"
import type { TextareaRenderable } from "@opentui/core"
import { testRender } from "@opentui/solid"
import { JotTextArea } from "./jot-text-area"

const WIDTH = 30
const HEIGHT = 6

describe("JotTextArea", () => {
  test("renders the content and hands the renderable to the owner", async () => {
    let area: TextareaRenderable | undefined
    const setup = await testRender(
      () => (
        <JotTextArea
          content="hello jot"
          focused={false}
          onFocus={() => undefined}
          contentRef={(el) => (area = el)}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("hello jot"))
      expect(area).toBeDefined()
    } finally {
      setup.renderer.destroy()
    }
  })

  test("clicking the text area reports focus", async () => {
    let focused = false
    const setup = await testRender(
      () => (
        <JotTextArea
          content="hello"
          focused={false}
          onFocus={() => (focused = true)}
          contentRef={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("hello"))
      await setup.mockMouse.click(5, 2)
      await setup.flush()
      expect(focused).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })
})
