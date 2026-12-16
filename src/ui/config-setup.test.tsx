import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { ConfigSetup } from "./config-setup"

const WIDTH = 80
const HEIGHT = 24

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

describe("ConfigSetup", () => {
  test("renders the note, prefilled field row, create button and path hint", async () => {
    const setup = await testRender(
      () => <ConfigSetup onCreate={() => true} />,
      {
        width: WIDTH,
        height: HEIGHT,
      },
    )
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("No config detected") &&
          value.includes("home_dir:") &&
          value.includes("~/jotxt") &&
          value.includes("Create config file") &&
          value.includes("jotxt config is at ~/.config/jotxt/config.json"),
      )
      const rows = frame.split("\n")
      const noteRowIndex = rows.findIndex((row) =>
        row.includes("No config detected"),
      )
      const fieldRowIndex = rows.findIndex((row) => row.includes("home_dir:"))
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Create config file"),
      )
      const hintRowIndex = rows.findIndex((row) =>
        row.includes("jotxt config is at"),
      )
      // Note, gap, the field row (label and prefilled input on one
      // line), gap, the button, gap, the path hint.
      expect(fieldRowIndex).toBe(noteRowIndex + 2)
      expect(buttonRowIndex).toBe(fieldRowIndex + 2)
      expect(hintRowIndex).toBe(buttonRowIndex + 2)
      expect(rows[fieldRowIndex]?.includes("~/jotxt")).toBe(true)
      // The input owns the keyboard on mount, so the button paints
      // its idle look (surface fill), not the focused one.
      expect(spanFor(setup, "Create config file")?.bg.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("typing lands in the prefilled input", async () => {
    const setup = await testRender(
      () => <ConfigSetup onCreate={() => true} />,
      {
        width: WIDTH,
        height: HEIGHT,
      },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      await setup.mockInput.typeText("-draft")
      const edited = await setup.waitForFrame((value) =>
        value.includes("~/jotxt-draft"),
      )
      expect(edited.includes("No config detected")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Enter in the input submits the edited value", async () => {
    const submitted: string[] = []
    const setup = await testRender(
      () => (
        <ConfigSetup
          onCreate={(homeDir) => {
            submitted.push(homeDir)
            return true
          }}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      await setup.mockInput.typeText("-draft")
      await setup.waitForFrame((value) => value.includes("~/jotxt-draft"))
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(submitted).toEqual(["~/jotxt-draft"])
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an empty path shows a specific error and does not submit", async () => {
    const submitted: string[] = []
    const setup = await testRender(
      () => (
        <ConfigSetup
          onCreate={(homeDir) => {
            submitted.push(homeDir)
            return true
          }}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      for (let i = 0; i < "~/jotxt".length; i++)
        setup.mockInput.pressBackspace()
      setup.mockInput.pressEnter()
      const frame = await setup.waitForFrame((value) =>
        value.includes("Enter a folder path"),
      )
      expect(frame.includes("~/jotxt")).toBe(false)
      expect(submitted).toEqual([])
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a click on the create button submits the current value", async () => {
    const submitted: string[] = []
    const setup = await testRender(
      () => (
        <ConfigSetup
          onCreate={(homeDir) => {
            submitted.push(homeDir)
            return true
          }}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Create config file"),
      )
      const rows = frame.split("\n")
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Create config file"),
      )
      const buttonColumn = (rows[buttonRowIndex] ?? "").indexOf(
        "Create config file",
      )
      await setup.mockMouse.click(buttonColumn, buttonRowIndex)
      await setup.flush()
      expect(submitted).toEqual(["~/jotxt"])
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a failed create keeps the form open and shows the error line", async () => {
    const setup = await testRender(
      () => <ConfigSetup onCreate={() => false} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressEnter()
      const failed = await setup.waitForFrame((value) =>
        value.includes("Could not save config"),
      )
      expect(failed.includes("home_dir:")).toBe(true)
      expect(failed.includes("Create config file")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Tab moves focus to the button; Enter activates it; Tab returns to the input", async () => {
    const submitted: string[] = []
    const setup = await testRender(
      () => (
        <ConfigSetup
          onCreate={(homeDir) => {
            submitted.push(homeDir)
            return true
          }}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressTab()
      await setup.flush()
      // The button now carries the focused look: primary fill,
      // surface text.
      expect(spanFor(setup, "Create config file")?.bg.slot).toBe(4)
      expect(spanFor(setup, "Create config file")?.fg.slot).toBe(8)
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(submitted).toEqual(["~/jotxt"])
      // Tab again gives the input the keyboard back.
      setup.mockInput.pressTab()
      await setup.flush()
      await setup.mockInput.typeText("-back")
      await setup.waitForFrame((value) => value.includes("~/jotxt-back"))
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the up/down arrows move focus between the input and the button", async () => {
    const submitted: string[] = []
    const setup = await testRender(
      () => (
        <ConfigSetup
          onCreate={(homeDir) => {
            submitted.push(homeDir)
            return true
          }}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("~/jotxt"))
      setup.mockInput.pressArrow("down")
      await setup.flush()
      expect(spanFor(setup, "Create config file")?.bg.slot).toBe(4)
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(submitted).toEqual(["~/jotxt"])
      setup.mockInput.pressArrow("up")
      await setup.flush()
      await setup.mockInput.typeText("-up")
      await setup.waitForFrame((value) => value.includes("~/jotxt-up"))
    } finally {
      setup.renderer.destroy()
    }
  })
})
