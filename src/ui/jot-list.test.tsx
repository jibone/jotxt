import { describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import { createSignal } from "solid-js"
import type { JotSummary } from "../logic/jot"
import { JotList } from "./jot-list"

const WIDTH = 30
const HEIGHT = 8

/** Jots as the sidebar passes them: newest first, with the path and
 *  modified time the list does not render. */
function jots(titles: string[]): JotSummary[] {
  return titles.map((title) => ({
    path: `/home/${title}.txt`,
    title,
    modifiedAt: 0,
  }))
}

/** The captured span painting `text`, or undefined when the frame has
 *  none. */
function spanAt(
  setup: TestRendererSetup,
  text: string,
): { bg: { slot: number }; fg: { slot: number } } | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text === text) return span
    }
  }
  return undefined
}

describe("JotList", () => {
  test("renders each name underlined by a rule", async () => {
    const setup = await testRender(
      () => (
        <JotList
          jots={jots(["newer", "older"])}
          selectedPath={null}
          focused={false}
          onSelect={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) => value.includes("older"))
      const rows = frame.split("\n")
      expect(rows[0]?.startsWith("newer")).toBe(true)
      expect(rows[1]?.slice(0, WIDTH)).toBe("─".repeat(WIDTH))
      expect(rows[2]?.startsWith("older")).toBe(true)
      expect(rows[3]?.slice(0, WIDTH)).toBe("─".repeat(WIDTH))
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the selected row is filled while the list has focus", async () => {
    const setup = await testRender(
      () => (
        <JotList
          jots={jots(["newer", "older"])}
          selectedPath="/home/older.txt"
          focused={true}
          onSelect={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("older"))
      // Fallback theme: primary is slot 4, surface is slot 8.
      expect(spanAt(setup, "older")?.bg.slot).toBe(4)
      expect(spanAt(setup, "older")?.fg.slot).toBe(8)
      expect(spanAt(setup, "newer")?.bg.slot).not.toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("without focus the selected row keeps primary text, not a fill", async () => {
    const setup = await testRender(
      () => (
        <JotList
          jots={jots(["newer", "older"])}
          selectedPath="/home/older.txt"
          focused={false}
          onSelect={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("older"))
      expect(spanAt(setup, "older")?.fg.slot).toBe(4)
      expect(spanAt(setup, "older")?.bg.slot).not.toBe(4)
      expect(spanAt(setup, "newer")?.fg.slot).not.toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a left click selects the row under the pointer", async () => {
    const Harness = () => {
      const [selected, setSelected] = createSignal<string | null>(null)
      return (
        <JotList
          jots={jots(["newer", "older"])}
          selectedPath={selected()}
          focused={true}
          onSelect={setSelected}
        />
      )
    }
    const setup = await testRender(() => <Harness />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("older"))
      // Row 2 is the second name ("older"); row 1 is its divider.
      await setup.mockMouse.click(2, 2)
      await setup.flush()
      expect(spanAt(setup, "older")?.bg.slot).toBe(4)
      expect(spanAt(setup, "newer")?.bg.slot).not.toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a long list scrolls instead of collapsing the names", async () => {
    const titles = Array.from(
      { length: 20 },
      (_, i) => `note-${String(i).padStart(2, "0")}`,
    )
    const setup = await testRender(
      () => (
        <JotList
          jots={jots(titles)}
          selectedPath={null}
          focused={false}
          onSelect={() => undefined}
        />
      ),
      { width: WIDTH, height: 6 },
    )
    try {
      // Even though the list is taller than the frame, name rows keep
      // their height instead of shrinking to zero under the rules.
      const frame = await setup.waitForFrame((value) =>
        value.includes("note-01"),
      )
      const rows = frame.split("\n")
      expect(rows[0]?.startsWith("note-00")).toBe(true)
      expect(rows[1]?.startsWith("─")).toBe(true)
      expect(rows[2]?.startsWith("note-01")).toBe(true)
      expect(rows[3]?.startsWith("─")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a selected row below the viewport is scrolled into view", async () => {
    const titles = Array.from(
      { length: 20 },
      (_, i) => `note-${String(i).padStart(2, "0")}`,
    )
    const setup = await testRender(
      () => (
        <JotList
          jots={jots(titles)}
          selectedPath="/home/note-15.txt"
          focused={false}
          onSelect={() => undefined}
        />
      ),
      { width: WIDTH, height: 6 },
    )
    try {
      await setup.waitForFrame((value) => value.includes("note-15"))
    } finally {
      setup.renderer.destroy()
    }
  })
})
