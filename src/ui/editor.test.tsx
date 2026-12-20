import { afterEach, describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { JotFile, JotSummary, RenamedJot } from "../logic/jot"
import { Editor } from "./editor"

const WIDTH = 60
const HEIGHT = 20

/** Temp dirs created by a test, removed after it. */
let dirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "jotxt-editor-"))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  dirs = []
})

/** An open jot backed by a real file in a temp dir. */
function jot(content = "", name = "note.txt"): JotFile {
  const dir = tempDir()
  const path = join(dir, name)
  writeFileSync(path, content)
  return { path, name, content }
}

/** The sidebar-style summaries for a set of jots, newest first. */
function summaries(...files: JotFile[]): JotSummary[] {
  return files.map((file, index) => ({
    path: file.path,
    title: file.name.replace(/\.txt$/u, ""),
    modifiedAt: files.length - index,
  }))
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

/** The painted background slot of a label: `primary` (4) when its
 *  button is focused, `surface` (8) when idle. */
function labelBg(setup: TestRendererSetup, label: string): number | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text === label) return span.bg.slot
    }
  }
  return undefined
}

/** Left-clicks a label's cell in the current frame. */
async function clickLabel(
  setup: TestRendererSetup,
  label: string,
): Promise<void> {
  const at = labelAt(setup.captureCharFrame(), label)
  await setup.mockMouse.click(at.column, at.row)
}

/** Focuses the search input from the text area: content → Save →
 *  Delete → search. */
function focusSearch(setup: TestRendererSetup): void {
  setup.mockInput.pressTab()
  setup.mockInput.pressTab()
  setup.mockInput.pressTab()
}

/** Focuses the search row's action button (from the search input). */
function focusAction(setup: TestRendererSetup): void {
  setup.mockInput.pressTab()
}

/** Renders the editor with inert sinks; a test overrides the ones it
 *  observes. */
function renderEditor(
  file: JotFile,
  handlers: {
    jots?: JotSummary[]
    onRenamed?: (renamed: RenamedJot, savedContent: string) => void
    onOpenJot?: (path: string) => boolean
    onCreateNamedJot?: (name: string) => boolean
    onContentChange?: (content: string) => void
    onSaved?: () => void
    onDeleted?: () => void
  } = {},
) {
  return testRender(
    () => (
      <Editor
        file={file}
        active={true}
        error={null}
        jots={handlers.jots ?? []}
        onRenamed={handlers.onRenamed ?? (() => undefined)}
        onOpenJot={handlers.onOpenJot ?? (() => true)}
        onCreateNamedJot={handlers.onCreateNamedJot ?? (() => true)}
        onContentChange={handlers.onContentChange ?? (() => undefined)}
        onSaved={handlers.onSaved ?? (() => undefined)}
        onDeleted={handlers.onDeleted ?? (() => undefined)}
        onFocusContent={() => undefined}
      />
    ),
    { width: WIDTH, height: HEIGHT },
  )
}

describe("Editor", () => {
  test("lays out the search bar, text area, and action bar", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("note.txt"),
      )
      const name = labelAt(frame, "note.txt")
      const rename = labelAt(frame, "Rename")
      const save = labelAt(frame, "Save")
      const del = labelAt(frame, "Delete")
      // Search bar: the placeholder name and Rename share the top row,
      // Rename at the row's right end.
      expect(rename.row).toBe(name.row)
      expect(rename.column).toBeGreaterThan(name.column)
      expect(rename.column).toBeGreaterThan(WIDTH / 2)
      // Action bar: below the text area; Save at the left edge, Delete
      // at the right edge of the same row.
      expect(save.row).toBeGreaterThan(name.row)
      expect(del.row).toBe(save.row)
      expect(save.column).toBe(3)
      expect(del.column).toBeGreaterThan(save.column)
      expect(del.column).toBeGreaterThan(WIDTH / 2)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("typing lands in the text area and Save writes it to the file", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await setup.mockInput.typeText("hello")
      setup.mockInput.pressEnter()
      await setup.mockInput.typeText("world")
      const frame = await setup.waitForFrame((value) => value.includes("world"))
      const save = labelAt(frame, "Save")
      await setup.mockMouse.click(save.column, save.row)
      await setup.flush()
      expect(readFileSync(file.path, "utf8")).toBe("hello\nworld")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Tab reaches Save and Enter saves the file", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await setup.mockInput.typeText("new")
      setup.mockInput.pressTab()
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(readFileSync(file.path, "utf8")).toBe("new")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("loads the file's existing contents", async () => {
    const file = jot("already here")
    const setup = await renderEditor(file)
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("already here"),
      )
      expect(frame.includes("already here")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Up from the text area's first line returns to the search bar", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      setup.mockInput.pressArrow("up")
      await setup.mockInput.typeText("zzz")
      const frame = await setup.waitForFrame((value) => value.includes("zzz"))
      // The query sits in the bar, not the text area.
      const barRow = labelAt(frame, "zzz").row
      expect(barRow).toBeLessThan(2)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("right at the end of the query focuses the action; left returns", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      focusSearch(setup)
      setup.mockInput.pressKey("END")
      await setup.flush()
      expect(labelBg(setup, "Rename")).toBe(8)
      setup.mockInput.pressArrow("right")
      await setup.flush()
      expect(labelBg(setup, "Rename")).toBe(4)
      setup.mockInput.pressArrow("left")
      await setup.flush()
      expect(labelBg(setup, "Rename")).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("typing filters the dropdown and Enter opens the highlighted jot", async () => {
    const alpha = jot("", "alpha.txt")
    const beta = jot("", "beta.txt")
    let opened: string | null = null
    const setup = await renderEditor(alpha, {
      jots: summaries(alpha, beta),
      onOpenJot: (path) => {
        opened = path
        return true
      },
    })
    try {
      await setup.waitForFrame((value) => value.includes("alpha"))
      focusSearch(setup)
      await setup.mockInput.typeText("be")
      const frame = await setup.waitForFrame((value) => value.includes("beta"))
      expect(frame.includes("alpha")).toBe(false)
      setup.mockInput.pressEnter()
      await setup.flush()
      expect<string | null>(opened).toBe(beta.path)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Down moves the highlight before Enter opens", async () => {
    const alpha = jot("", "alpha.txt")
    const beta = jot("", "beta.txt")
    let opened: string | null = null
    const setup = await renderEditor(alpha, {
      jots: summaries(alpha, beta),
      onOpenJot: (path) => {
        opened = path
        return true
      },
    })
    try {
      await setup.waitForFrame((value) => value.includes("alpha"))
      focusSearch(setup)
      await setup.flush()
      setup.mockInput.pressArrow("down")
      setup.mockInput.pressEnter()
      await setup.flush()
      expect<string | null>(opened).toBe(beta.path)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Escape clears the query", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      focusSearch(setup)
      await setup.mockInput.typeText("abc")
      await setup.waitForFrame((value) => value.includes("abc"))
      setup.mockInput.pressEscape()
      // A lone Escape waits for the input parser's deadline.
      await new Promise((resolve) => setTimeout(resolve, 20))
      await setup.flush()
      expect(setup.captureCharFrame().includes("abc")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an unmatched query creates a jot with the typed name", async () => {
    const file = jot()
    let created: string | null = null
    const setup = await renderEditor(file, {
      onCreateNamedJot: (name) => {
        created = name
        return true
      },
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      focusSearch(setup)
      await setup.mockInput.typeText("fresh")
      setup.mockInput.pressEnter()
      await setup.flush()
      expect<string | null>(created).toBe("fresh")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the action button flips to New file for an unmatched query", async () => {
    const file = jot()
    let created: string | null = null
    const setup = await renderEditor(file, {
      onCreateNamedJot: (name) => {
        created = name
        return true
      },
    })
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      focusSearch(setup)
      await setup.mockInput.typeText("fresh")
      focusAction(setup)
      await setup.waitForFrame((value) => value.includes("New file"))
      setup.mockInput.pressEnter()
      await setup.flush()
      expect<string | null>(created).toBe("fresh")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the action button opens an exactly-typed jot", async () => {
    const alpha = jot("", "alpha.txt")
    let opened: string | null = null
    const setup = await renderEditor(alpha, {
      jots: summaries(alpha),
      onOpenJot: (path) => {
        opened = path
        return true
      },
    })
    try {
      await setup.waitForFrame((value) => value.includes("alpha"))
      focusSearch(setup)
      await setup.mockInput.typeText("alpha")
      focusAction(setup)
      await setup.waitForFrame((value) => value.includes("Open"))
      setup.mockInput.pressEnter()
      await setup.flush()
      expect<string | null>(opened).toBe(alpha.path)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Rename opens the rename form and Cancel returns to search", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("Rename"))
      focusSearch(setup)
      focusAction(setup)
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("Rename:"))
      setup.mockInput.pressEscape()
      await new Promise((resolve) => setTimeout(resolve, 20))
      await setup.flush()
      const frame = setup.captureCharFrame()
      expect(frame.includes("Rename:")).toBe(false)
      expect(frame.includes("note.txt")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("saving the rename form renames the file", async () => {
    const file = jot()
    let renamed: RenamedJot | null = null
    const setup = await renderEditor(file, {
      onRenamed: (next) => (renamed = next),
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Rename")
      await setup.waitForFrame((value) => value.includes("Rename:"))
      setup.mockInput.pressKey("END")
      for (let i = 0; i < "note.txt".length; i++)
        setup.mockInput.pressBackspace()
      await setup.mockInput.typeText("renamed")
      await clickLabel(setup, "Save")
      await setup.waitForFrame((value) => value.includes("renamed"))
      const next = renamed as RenamedJot | null
      expect(next?.name).toBe("renamed.txt")
      expect(existsSync(file.path)).toBe(false)
      expect(existsSync(join(dirname(file.path), "renamed.txt"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a taken name keeps the rename form and the file", async () => {
    const file = jot()
    writeFileSync(join(dirname(file.path), "taken.txt"), "other")
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Rename")
      await setup.waitForFrame((value) => value.includes("Rename:"))
      setup.mockInput.pressKey("END")
      for (let i = 0; i < "note.txt".length; i++)
        setup.mockInput.pressBackspace()
      await setup.mockInput.typeText("taken")
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) =>
        value.includes("Could not rename file"),
      )
      expect(existsSync(file.path)).toBe(true)
      // Still in the input: the next character extends the draft.
      await setup.mockInput.typeText("x")
      const frame = await setup.waitForFrame((value) =>
        value.includes("takenx"),
      )
      expect(frame.includes("takenx")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("saving an unchanged name returns to the search", async () => {
    const file = jot()
    let renames = 0
    const setup = await renderEditor(file, {
      onRenamed: () => (renames += 1),
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Rename")
      await setup.waitForFrame((value) => value.includes("Rename:"))
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => !value.includes("Rename:"))
      expect(renames).toBe(0)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an empty rename draft shows an error and keeps the form", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Rename")
      await setup.waitForFrame((value) => value.includes("Rename:"))
      setup.mockInput.pressKey("END")
      for (let i = 0; i < "note.txt".length; i++)
        setup.mockInput.pressBackspace()
      setup.mockInput.pressEnter()
      const frame = await setup.waitForFrame((value) =>
        value.includes("Enter a file name"),
      )
      expect(frame.includes("Rename:")).toBe(true)
      expect(existsSync(file.path)).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("clicking the text area leaves the rename form", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Rename")
      await setup.waitForFrame((value) => value.includes("Rename:"))
      await setup.mockMouse.click(5, 8)
      await setup.waitForFrame((value) => !value.includes("Rename:"))
      await setup.mockInput.typeText("typed")
      await setup.waitForFrame((value) => value.includes("typed"))
    } finally {
      setup.renderer.destroy()
    }
  })

  test("reports the text area's text as it changes", async () => {
    const file = jot()
    let latest = ""
    const setup = await renderEditor(file, {
      onContentChange: (content) => (latest = content),
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await setup.mockInput.typeText("draft")
      await setup.waitForFrame((value) => value.includes("draft"))
      expect(latest).toBe("draft")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a successful Save reports the write to the owner", async () => {
    const file = jot()
    let saves = 0
    const setup = await renderEditor(file, { onSaved: () => (saves += 1) })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await setup.mockInput.typeText("kept")
      // Text area → Save, then Enter activates it.
      setup.mockInput.pressTab()
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(saves).toBe(1)
      expect(readFileSync(file.path, "utf8")).toBe("kept")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Save without edits writes nothing and reports nothing", async () => {
    const file = jot()
    let saves = 0
    const setup = await renderEditor(file, { onSaved: () => (saves += 1) })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      // Text area → Save, then Enter activates it.
      setup.mockInput.pressTab()
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(saves).toBe(0)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Delete opens the confirmation with Cancel focused", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Delete")
      await setup.waitForFrame((value) => value.includes('Delete "note.txt"?'))
      await setup.flush()
      expect(labelBg(setup, "Yes")).toBe(8)
      expect(labelBg(setup, "Cancel")).toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Enter on the default Cancel keeps the file", async () => {
    const file = jot()
    let deletes = 0
    const setup = await renderEditor(file, {
      onDeleted: () => (deletes += 1),
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      // Text area → Save → Delete, then Enter opens the dialog; Enter
      // again activates the focused Cancel.
      setup.mockInput.pressTab()
      setup.mockInput.pressTab()
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("Cancel"))
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(existsSync(file.path)).toBe(true)
      expect(deletes).toBe(0)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Escape cancels the confirmation and keeps the file", async () => {
    const file = jot()
    let deletes = 0
    const setup = await renderEditor(file, {
      onDeleted: () => (deletes += 1),
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Delete")
      await setup.waitForFrame((value) => value.includes("Cancel"))
      setup.mockInput.pressEscape()
      // A lone Escape waits for the input parser's disambiguation
      // deadline (a real timer), so give it a moment before flushing.
      await new Promise((resolve) => setTimeout(resolve, 20))
      await setup.flush()
      expect(setup.captureCharFrame().includes("Cancel")).toBe(false)
      expect(existsSync(file.path)).toBe(true)
      expect(deletes).toBe(0)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("right focuses Yes and Enter confirms", async () => {
    const file = jot()
    let deletes = 0
    const setup = await renderEditor(file, {
      onDeleted: () => {
        rmSync(file.path)
        deletes += 1
      },
    })
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Delete")
      await setup.waitForFrame((value) => value.includes("Yes"))
      setup.mockInput.pressArrow("right")
      await setup.flush()
      expect(labelBg(setup, "Yes")).toBe(1)
      setup.mockInput.pressEnter()
      await setup.flush()
      expect(existsSync(file.path)).toBe(false)
      expect(deletes).toBe(1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a click on Cancel closes the confirmation", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await clickLabel(setup, "Delete")
      await setup.waitForFrame((value) => value.includes("Cancel"))
      await clickLabel(setup, "Cancel")
      await setup.flush()
      expect(setup.captureCharFrame().includes("Cancel")).toBe(false)
      expect(existsSync(file.path)).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })
})
