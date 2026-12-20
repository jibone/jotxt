import { describe, expect, test } from "bun:test"
import type { CapturedSpan } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import type { JotSummary } from "../logic/jot"
import type { FilenameBarMode } from "./filename-bar"
import { FilenameBar } from "./filename-bar"

const WIDTH = 40
const HEIGHT = 14

/** Fallback-theme slots: `primary` and `surface`. */
const FOCUSED_SLOT = 4
const IDLE_SLOT = 8

const noop = (): void => undefined

const JOTS: JotSummary[] = [
  { path: "/j/alpha.txt", title: "alpha", modifiedAt: 3 },
  { path: "/j/beta.txt", title: "beta", modifiedAt: 2 },
]

interface BarOptions {
  mode?: FilenameBarMode
  name?: string
  query?: string
  matches?: JotSummary[]
  highlighted?: number
  actionLabel?: string
  searchFocused?: boolean
  actionFocused?: boolean
  renameInputFocused?: boolean
  renameSaveFocused?: boolean
  renameCancelFocused?: boolean
  onQueryChange?: (value: string) => void
  onOpenMatch?: (path: string) => void
  onAction?: () => void
  onRenameDraft?: (value: string) => void
  onRenameSave?: () => void
  onRenameCancel?: () => void
}

function renderBar(options: BarOptions = {}) {
  return testRender(
    () => (
      <FilenameBar
        mode={options.mode ?? "search"}
        name={options.name ?? "note.txt"}
        query={options.query ?? ""}
        matches={options.matches ?? JOTS}
        highlighted={options.highlighted ?? 0}
        actionLabel={options.actionLabel ?? "Rename"}
        searchFocused={options.searchFocused ?? false}
        actionFocused={options.actionFocused ?? false}
        renameInputFocused={options.renameInputFocused ?? false}
        renameSaveFocused={options.renameSaveFocused ?? false}
        renameCancelFocused={options.renameCancelFocused ?? false}
        onQueryChange={options.onQueryChange ?? noop}
        onOpenMatch={options.onOpenMatch ?? noop}
        onAction={options.onAction ?? noop}
        onSearchFocus={noop}
        onRenameInputFocus={noop}
        onRenameDraft={options.onRenameDraft ?? noop}
        onRenameSave={options.onRenameSave ?? noop}
        onRenameCancel={options.onRenameCancel ?? noop}
      />
    ),
    { width: WIDTH, height: HEIGHT },
  )
}

/** The top-left rounded corner span of the bar's border. */
function borderSpan(setup: TestRendererSetup): CapturedSpan | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text.includes("╭")) return span
    }
  }
  return undefined
}

/** The label's global cell: its row and column in the frame. */
function labelAt(
  frame: string,
  needle: string,
): { row: number; column: number } {
  const rows = frame.split("\n")
  const row = rows.findIndex((value) => value.includes(needle))
  return { row, column: (rows[row] ?? "").indexOf(needle) }
}

describe("FilenameBar", () => {
  test("search mode shows the open name as placeholder and the action", async () => {
    const setup = await renderBar()
    try {
      const frame = await setup.waitForFrame(
        (value) => value.includes("note.txt") && value.includes("Rename"),
      )
      expect(frame.includes("note.txt")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the dropdown lists the matches while the search is focused", async () => {
    const setup = await renderBar({ searchFocused: true })
    try {
      const frame = await setup.waitForFrame(
        (value) => value.includes("alpha") && value.includes("beta"),
      )
      expect(frame.includes("alpha")).toBe(true)
      expect(frame.includes("beta")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the dropdown stays hidden while the bar is unfocused", async () => {
    const setup = await renderBar()
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Rename"),
      )
      expect(frame.includes("alpha")).toBe(false)
      expect(frame.includes("beta")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the dropdown shows a no-matches note for an empty result", async () => {
    const setup = await renderBar({ searchFocused: true, matches: [] })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No matches"),
      )
      expect(frame.includes("No matches")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the action label follows the query's state", async () => {
    const setup = await renderBar({
      query: "new",
      actionLabel: "New file",
      matches: [],
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(frame.includes("Rename")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("rename mode renders the form with Save and Cancel", async () => {
    const setup = await renderBar({
      mode: "rename",
      renameInputFocused: true,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Rename:") &&
          value.includes("note.txt") &&
          value.includes("Save") &&
          value.includes("Cancel"),
      )
      expect(frame.includes("Rename:")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("typed rename text is sanitized into a safe filename", async () => {
    const drafts: string[] = []
    const setup = await renderBar({
      mode: "rename",
      renameInputFocused: true,
      onRenameDraft: (value) => drafts.push(value),
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      setup.mockInput.pressKey("END")
      await setup.mockInput.typeText("a b/c")
      expect(drafts.at(-1)).toBe("note.txta-bc")
      expect(drafts.some((draft) => draft.includes("/"))).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the Save and Cancel buttons press their callbacks", async () => {
    let saves = 0
    let cancels = 0
    const setup = await renderBar({
      mode: "rename",
      onRenameSave: () => (saves += 1),
      onRenameCancel: () => (cancels += 1),
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("Cancel"),
      )
      const save = labelAt(frame, "Save")
      const cancel = labelAt(frame, "Cancel")
      await setup.mockMouse.click(save.column, save.row)
      await setup.mockMouse.click(cancel.column, cancel.row)
      expect(saves).toBe(1)
      expect(cancels).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border stays surface while nothing is focused", async () => {
    const setup = await renderBar()
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      expect(borderSpan(setup)?.fg.slot).toBe(IDLE_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border turns primary while the search input is focused", async () => {
    const setup = await renderBar({ searchFocused: true })
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      expect(borderSpan(setup)?.fg.slot).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border turns primary while the action button is focused", async () => {
    const setup = await renderBar({ actionFocused: true })
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      expect(borderSpan(setup)?.fg.slot).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("border turns primary while the rename input is focused", async () => {
    const setup = await renderBar({
      mode: "rename",
      renameInputFocused: true,
    })
    try {
      await setup.waitForFrame((value) => value.includes("Cancel"))
      expect(borderSpan(setup)?.fg.slot).toBe(FOCUSED_SLOT)
    } finally {
      setup.renderer.destroy()
    }
  })
})
