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
import type { JotFile } from "../logic/jot"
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
function jot(content = ""): JotFile {
  const dir = tempDir()
  const path = join(dir, "note.txt")
  writeFileSync(path, content)
  return { path, name: "note.txt", content }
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

/** The Rename button's painted background slot. */
function renameButtonBg(setup: TestRendererSetup): number | undefined {
  return labelBg(setup, "Rename")
}

/** Left-clicks a label's cell in the current frame. */
async function clickLabel(
  setup: TestRendererSetup,
  label: string,
): Promise<void> {
  const at = labelAt(setup.captureCharFrame(), label)
  await setup.mockMouse.click(at.column, at.row)
}

/** Focuses the filename input from the text area: Tab walks the controls
 *  forward (content → Save → Delete → name). */
function focusName(setup: TestRendererSetup): void {
  setup.mockInput.pressTab()
  setup.mockInput.pressTab()
  setup.mockInput.pressTab()
  setup.mockInput.pressKey("END")
}

/** Types `name` into the filename input, clearing the prefilled name. */
async function editName(
  setup: TestRendererSetup,
  name: string,
  clear = "note.txt",
): Promise<void> {
  focusName(setup)
  for (let i = 0; i < clear.length; i++) setup.mockInput.pressBackspace()
  await setup.mockInput.typeText(name)
}

/** The editor with a no-op rename sink; rename flows are covered where
 *  the owning state lives (content-area tests). */
function renderEditor(file: JotFile, onDeleted: () => void = () => undefined) {
  return testRender(
    () => (
      <Editor
        file={file}
        active={true}
        error={null}
        onRenamed={() => undefined}
        onContentChange={() => undefined}
        onSaved={() => undefined}
        onDeleted={onDeleted}
        onFocusContent={() => undefined}
      />
    ),
    { width: WIDTH, height: HEIGHT },
  )
}

describe("Editor", () => {
  test("lays out the filename bar, text area, and action bar", async () => {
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
      // Filename bar: the name and Rename share the top row, Rename at
      // the row's right end.
      expect(rename.row).toBe(name.row)
      expect(rename.column).toBeGreaterThan(name.column)
      expect(rename.column).toBeGreaterThan(WIDTH / 2)
      // Action bar: below the text area; Save at the left edge, Delete
      // at the right edge of the same row.
      expect(save.row).toBeGreaterThan(name.row)
      expect(del.row).toBe(save.row)
      // The bar's border and padding put the chip at column 2; its
      // label is one cell in, at the chip's padding.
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

  test("arrow keys bridge the filename bar and the text area", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      // content → Save → Delete → filename input
      setup.mockInput.pressTab()
      setup.mockInput.pressTab()
      setup.mockInput.pressTab()
      // Down enters the text area.
      setup.mockInput.pressArrow("down")
      await setup.mockInput.typeText("typed")
      let frame = await setup.waitForFrame((value) => value.includes("typed"))
      const nameRow = frame
        .split("\n")
        .findIndex((row) => row.includes("note.txt"))
      expect(frame.split("\n")[nameRow]?.includes("typed")).toBe(false)
      // Up on the first line returns to the filename input.
      setup.mockInput.pressArrow("up")
      await setup.mockInput.typeText("z")
      frame = await setup.waitForFrame((value) => value.includes("note.txtz"))
      expect(frame.includes("note.txtz")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("right at the end of the filename focuses Rename; left returns", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      focusName(setup)
      await setup.flush()
      expect(renameButtonBg(setup)).toBe(8)
      setup.mockInput.pressArrow("right")
      await setup.flush()
      expect(renameButtonBg(setup)).toBe(4)
      setup.mockInput.pressArrow("left")
      await setup.flush()
      expect(renameButtonBg(setup)).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("right inside the filename moves the cursor instead", async () => {
    const file = jot()
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      focusName(setup)
      setup.mockInput.pressKey("HOME")
      setup.mockInput.pressArrow("right")
      await setup.flush()
      expect(renameButtonBg(setup)).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("ArrowDown with a taken name keeps focus in the bar", async () => {
    const file = jot()
    writeFileSync(join(dirname(file.path), "taken.txt"), "other")
    const setup = await renderEditor(file)
    try {
      await setup.waitForFrame((value) => value.includes("note.txt"))
      await editName(setup, "taken")
      setup.mockInput.pressArrow("down")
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

  test("reports the text area's text as it changes", async () => {
    const file = jot()
    let latest = ""
    const setup = await testRender(
      () => (
        <Editor
          file={file}
          active={true}
          error={null}
          onRenamed={() => undefined}
          onContentChange={(content) => (latest = content)}
          onSaved={() => undefined}
          onDeleted={() => undefined}
          onFocusContent={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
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
    const setup = await testRender(
      () => (
        <Editor
          file={file}
          active={true}
          error={null}
          onRenamed={() => undefined}
          onContentChange={() => undefined}
          onSaved={() => (saves += 1)}
          onDeleted={() => undefined}
          onFocusContent={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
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
    const setup = await testRender(
      () => (
        <Editor
          file={file}
          active={true}
          error={null}
          onRenamed={() => undefined}
          onContentChange={() => undefined}
          onSaved={() => (saves += 1)}
          onDeleted={() => undefined}
          onFocusContent={() => undefined}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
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
    const setup = await renderEditor(file, () => (deletes += 1))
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
    const setup = await renderEditor(file, () => (deletes += 1))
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
    const setup = await renderEditor(file, () => {
      rmSync(file.path)
      deletes += 1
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
