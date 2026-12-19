import { describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import type { JotSummary } from "../logic/jot"
import { Sidebar } from "./sidebar"

const WIDTH = 80
const HEIGHT = 6
const BODY_ROW = 3
/** The sidebar's starting width, in cells. */
const SIDEBAR_WIDTH = 24
/** The handle's column with the sidebar docked right. */
const HANDLE_START = WIDTH - SIDEBAR_WIDTH
/** The first column inside the sidebar's content area. */
const CONTENT_START = HANDLE_START + 1
/** The first column of the padded jot list. */
const LIST_START = CONTENT_START + 1

/** Jots as the main screen passes them: newest first. */
function jots(titles: string[]): JotSummary[] {
  return titles.map((title) => ({
    path: `/home/${title}.txt`,
    title,
    modifiedAt: 0,
  }))
}

/** Column of the resize handle's vertical rule on a rendered row. */
function handleColumn(row: string): number {
  return row.indexOf("│")
}

/** Foreground slot of the resize handle's rule. */
function ruleFg(setup: TestRendererSetup): number | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text.includes("│")) return span.fg.slot
    }
  }
  return undefined
}

/** The sidebar as the main screen mounts it: at the right edge of a
 *  full-width row. */
async function renderSidebar(
  jotList: JotSummary[] = [],
  onSelect: (path: string) => void = () => undefined,
  focused = false,
) {
  return testRender(
    () => (
      <box width="100%" height="100%" flexDirection="row">
        <box flexGrow={1} flexBasis={0} />
        <Sidebar
          jots={jotList}
          selectedPath={null}
          focused={focused}
          onSelect={onSelect}
        />
      </box>
    ),
    { width: WIDTH, height: HEIGHT },
  )
}

describe("Sidebar", () => {
  test("renders the jots it is given inside its panel", async () => {
    const setup = await renderSidebar(jots(["newer", "older"]))
    try {
      const frame = await setup.waitForFrame((value) => value.includes("newer"))
      const rows = frame.split("\n")
      const newerRow = rows.findIndex((row) =>
        row.slice(LIST_START).startsWith("newer"),
      )
      const olderRow = rows.findIndex((row) =>
        row.slice(LIST_START).startsWith("older"),
      )
      expect(newerRow).toBeGreaterThan(-1)
      expect(olderRow).toBeGreaterThan(newerRow)
      expect(frame.includes(".txt")).toBe(false)
      // The handle's rule spans every panel row at the sidebar's left
      // edge.
      for (const row of rows.slice(0, HEIGHT)) {
        expect(handleColumn(row)).toBe(HANDLE_START)
      }
    } finally {
      setup.renderer.destroy()
    }
  })

  test("renders an empty panel without jots", async () => {
    const setup = await renderSidebar()
    try {
      const frame = await setup.waitForFrame((value) => value.includes("│"))
      for (const row of frame.split("\n").slice(0, HEIGHT)) {
        expect(row.slice(CONTENT_START, WIDTH).trim()).toBe("")
      }
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a left click on a row selects its jot", async () => {
    const selected: string[] = []
    const setup = await renderSidebar(jots(["newer", "older"]), (path) => {
      selected.push(path)
    })
    try {
      await setup.waitForFrame((value) => value.includes("newer"))
      // The list's first row sits under the panel's top padding.
      await setup.mockMouse.click(LIST_START, 1)
      await setup.flush()
      expect(selected).toEqual(["/home/newer.txt"])
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the handle rule lights up while the sidebar has focus", async () => {
    const idle = await renderSidebar()
    try {
      await idle.waitForFrame((value) => value.includes("│"))
      expect(ruleFg(idle)).not.toBe(4)
    } finally {
      idle.renderer.destroy()
    }
    const focused = await renderSidebar([], () => undefined, true)
    try {
      await focused.waitForFrame((value) => value.includes("│"))
      // Fallback theme: primary is slot 4.
      expect(ruleFg(focused)).toBe(4)
    } finally {
      focused.renderer.destroy()
    }
  })

  test("dragging the handle left widens the sidebar", async () => {
    const setup = await renderSidebar()
    try {
      await setup.waitForFrame((value) => value.includes("│"))
      await setup.mockMouse.drag(
        HANDLE_START,
        BODY_ROW,
        HANDLE_START - 5,
        BODY_ROW,
      )
      await setup.waitForFrame(
        (value) =>
          handleColumn(value.split("\n")[BODY_ROW] ?? "") === HANDLE_START - 5,
      )
    } finally {
      setup.renderer.destroy()
    }
  })

  test("dragging past the right bound clamps to the minimum width", async () => {
    const setup = await renderSidebar()
    try {
      await setup.waitForFrame((value) => value.includes("│"))
      await setup.mockMouse.drag(HANDLE_START, BODY_ROW, WIDTH - 1, BODY_ROW)
      // The sidebar's minimum width is 20 cells, so its handle stops at
      // column 60.
      await setup.waitForFrame(
        (value) =>
          handleColumn(value.split("\n")[BODY_ROW] ?? "") === WIDTH - 20,
      )
    } finally {
      setup.renderer.destroy()
    }
  })
})
