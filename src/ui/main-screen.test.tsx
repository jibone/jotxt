import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { testRender } from "@opentui/solid"
import { App } from "./app"

const WIDTH = 80
const HEIGHT = 24
/** The sidebar column's width in cells, including its resize handle. */
const SIDEBAR_WIDTH = 20

/** Sandboxed home for the test: the app resolves its config path and
 *  `~` against `$HOME`, so every file it reads or writes stays in a
 *  temp dir. */
let home: string
let previousHome: string | undefined

beforeEach(() => {
  previousHome = process.env.HOME
  home = mkdtempSync(join(tmpdir(), "jotxt-home-"))
  process.env.HOME = home
})

afterEach(() => {
  if (previousHome === undefined) delete process.env.HOME
  else process.env.HOME = previousHome
  rmSync(home, { recursive: true, force: true })
})

/** `~/.config/jotxt/config.json` inside the sandboxed home. */
function configFile(): string {
  return join(home, ".config", "jotxt", "config.json")
}

/** Writes a valid config and creates its home folder. */
function writeConfig(): void {
  mkdirSync(dirname(configFile()), { recursive: true })
  writeFileSync(configFile(), JSON.stringify({ home_dir: "~/jotxt" }))
  mkdirSync(join(home, "jotxt"), { recursive: true })
}

/** Writes a jot into the home folder with an explicit modified time,
 *  so list order is deterministic. */
function writeJot(name: string, content: string, modifiedAt: number): string {
  const path = join(home, "jotxt", name)
  writeFileSync(path, content)
  utimesSync(path, new Date(modifiedAt), new Date(modifiedAt))
  return path
}

/** The captured background slot of the span painting `text`. */
function spanBg(setup: TestRendererSetup, text: string): number | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text === text) return span.bg.slot
    }
  }
  return undefined
}

/** The captured foreground slot of the span painting `text`. */
function spanFg(setup: TestRendererSetup, text: string): number | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text === text) return span.fg.slot
    }
  }
  return undefined
}

/** Left-clicks the sidebar row whose title contains `title` in the
 *  current frame (right of the content column's text). */
async function clickRow(
  setup: TestRendererSetup,
  title: string,
): Promise<void> {
  const rows = setup.captureCharFrame().split("\n")
  const row = rows.findIndex((value) => value.indexOf(title) > WIDTH / 2)
  const column = (rows[row] ?? "").indexOf(title)
  await setup.mockMouse.click(column, row)
}

/** Left-clicks a label's cell in the current frame. */
async function clickLabel(
  setup: TestRendererSetup,
  label: string,
): Promise<void> {
  const rows = setup.captureCharFrame().split("\n")
  const row = rows.findIndex((value) => value.includes(label))
  await setup.mockMouse.click((rows[row] ?? "").indexOf(label), row)
}

/** Row index of a sidebar entry in the frame, or -1. Only the frame's
 *  right half counts, so the editor's bar is ignored. */
function sidebarRow(frame: string, title: string): number {
  return frame
    .split("\n")
    .findIndex((row) => row.slice(WIDTH / 2).includes(title))
}

describe("App", () => {
  test("renders the header/footer skeleton around the setup form", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("Header left") &&
          value.includes("Header right") &&
          value.includes("No config detected") &&
          value.includes("Create config file") &&
          value.includes("Footer left") &&
          value.includes("Footer right"),
      )
      const rows = frame.split("\n")
      expect(rows[0]?.startsWith(" Header left")).toBe(true)
      expect(rows[0]?.endsWith("Header right ")).toBe(true)
      expect(rows[1]).toBe("─".repeat(WIDTH))
      const noteRowIndex = rows.findIndex((row) =>
        row.includes("No config detected"),
      )
      expect(noteRowIndex).toBeGreaterThan(1)
      expect(noteRowIndex).toBeLessThan(HEIGHT - 2)
      // Sidebar column: empty while no config exists, docked right with
      // the content area to its left.
      for (let i = 2; i < HEIGHT - 2; i++) {
        expect((rows[i] ?? "").slice(WIDTH - SIDEBAR_WIDTH + 1).trim()).toBe("")
      }
      const noteColumn = (rows[noteRowIndex] ?? "").indexOf(
        "No config detected",
      )
      expect(noteColumn).toBeLessThan(WIDTH - SIDEBAR_WIDTH)
      // Wordmark: six rows of block glyphs — fat █ strokes and thin
      // ╔╗║╚╝═ outlines — sit one gap row above the note, fully inside
      // the body between the dividers.
      const BLOCK_GLYPH = /[█╔╗║╚╝═]/u
      const wordmarkTop = noteRowIndex - 7
      expect(wordmarkTop).toBeGreaterThan(1)
      for (let i = wordmarkTop; i < wordmarkTop + 6; i++) {
        expect(BLOCK_GLYPH.test(rows[i] ?? "")).toBe(true)
      }
      expect(BLOCK_GLYPH.test(rows[noteRowIndex - 1] ?? "")).toBe(false)
      // Field row, create button, and path hint stack below the note,
      // one gap row apart, still inside the body.
      const fieldRowIndex = rows.findIndex((row) => row.includes("home_dir:"))
      const buttonRowIndex = rows.findIndex((row) =>
        row.includes("Create config file"),
      )
      const hintRowIndex = rows.findIndex((row) =>
        row.includes("jotxt config is at ~/.config/jotxt/config.json"),
      )
      expect(fieldRowIndex).toBe(noteRowIndex + 2)
      expect(buttonRowIndex).toBe(fieldRowIndex + 2)
      expect(hintRowIndex).toBe(buttonRowIndex + 2)
      expect(hintRowIndex).toBeLessThan(HEIGHT - 2)
      expect(rows[HEIGHT - 2]).toBe("─".repeat(WIDTH))
      expect(rows[HEIGHT - 1]?.startsWith(" Footer left")).toBe(true)
      expect(rows[HEIGHT - 1]?.endsWith("Footer right ")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an existing config with an empty folder shows the New file button", async () => {
    writeConfig()
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(frame.includes("No config detected")).toBe(false)
      expect(frame.includes("Create config file")).toBe(false)
      expect(frame.includes("Rename")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("startup opens the most recently edited jot", async () => {
    writeConfig()
    writeJot("older.txt", "older body", 1_000)
    writeJot("newer.txt", "newer body", 2_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame(
        (value) =>
          value.includes("newer body") &&
          value.includes("newer.txt") &&
          value.includes("Rename"),
      )
      // The sidebar lists both, newest first, and the open one is marked.
      const rows = frame.split("\n")
      const newerRow = rows.findIndex((row) => row.includes("newer"))
      const olderRow = rows.findIndex((row) => row.includes("older"))
      expect(newerRow).toBeGreaterThan(1)
      expect(olderRow).toBeGreaterThan(newerRow)
      expect(spanFg(setup, "newer")).toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a corrupt config falls back to the setup form", async () => {
    mkdirSync(dirname(configFile()), { recursive: true })
    writeFileSync(configFile(), "{ not json")
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No config detected"),
      )
      expect(frame.includes("New file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a config without home_dir falls back to the setup form", async () => {
    mkdirSync(dirname(configFile()), { recursive: true })
    writeFileSync(configFile(), JSON.stringify({ theme: "dark" }))
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No config detected"),
      )
      expect(frame.includes("New file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("editing the field and pressing Enter creates the config and home folder", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("No config detected"))
      await setup.mockInput.typeText("-draft")
      await setup.waitForFrame((value) => value.includes("~/jotxt-draft"))
      setup.mockInput.pressEnter()
      const configured = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(configured.includes("No config detected")).toBe(false)
      expect(configured.includes("~/jotxt")).toBe(false)
      const saved: unknown = JSON.parse(readFileSync(configFile(), "utf8"))
      expect(saved).toEqual({ home_dir: "~/jotxt-draft" })
      expect(existsSync(join(home, "jotxt-draft"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a mouse click on the create button writes the config", async () => {
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("Create config file"))
      await clickLabel(setup, "Create config file")
      await setup.waitForFrame((value) => value.includes("New file"))
      const saved: unknown = JSON.parse(readFileSync(configFile(), "utf8"))
      expect(saved).toEqual({ home_dir: "~/jotxt" })
      expect(existsSync(join(home, "jotxt"))).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a failed save keeps the setup form with the error line", async () => {
    // A file where the config directory should go makes the write fail.
    mkdirSync(join(home, ".config"), { recursive: true })
    writeFileSync(join(home, ".config", "jotxt"), "not a directory")
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("No config detected"))
      setup.mockInput.pressEnter()
      const failed = await setup.waitForFrame((value) =>
        value.includes("Could not save config"),
      )
      expect(failed.includes("home_dir:")).toBe(true)
      expect(failed.includes("New file")).toBe(false)
      expect(existsSync(configFile())).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("Shift+Tab reaches the sidebar; arrows highlight; Enter opens", async () => {
    writeConfig()
    writeJot("older.txt", "older body", 1_000)
    writeJot("newer.txt", "newer body", 2_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame(
        (value) =>
          value.includes("newer body") &&
          value.includes("newer") &&
          value.includes("older"),
      )
      // Content → sidebar; newer is already open and selected, so one
      // Down moves the highlight to older.
      setup.mockInput.pressTab({ shift: true })
      setup.mockInput.pressArrow("down")
      await setup.flush()
      expect(spanBg(setup, "older")).toBe(4)
      setup.mockInput.pressEnter()
      const frame = await setup.waitForFrame(
        (value) => value.includes("Rename") && value.includes("older body"),
      )
      expect(frame.includes("older.txt")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a mouse click highlights a row, opens it, and focuses the editor", async () => {
    writeConfig()
    writeJot("older.txt", "", 1_000)
    writeJot("newer.txt", "", 2_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame(
        (value) => value.includes("newer") && value.includes("older"),
      )
      await clickRow(setup, "older")
      await setup.waitForFrame((value) => value.includes("older.txt"))
      await setup.flush()
      // The click moved the keyboard to the editor: the row stays marked
      // with primary text, not the filled focused look.
      expect(spanBg(setup, "older")).not.toBe(4)
      expect(spanFg(setup, "older")).toBe(4)
      expect(spanBg(setup, "newer")).not.toBe(4)
      // Shift+Tab back into the list fills the selected row.
      setup.mockInput.pressTab({ shift: true })
      await setup.flush()
      expect(spanBg(setup, "older")).toBe(4)
      // Enter gives the keyboard back to the editor: typing lands in
      // the text area.
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("Rename"))
      await setup.mockInput.typeText("typed")
      await setup.waitForFrame((value) => value.includes("typed"))
    } finally {
      setup.renderer.destroy()
    }
  })

  test("clicking another file saves the open one first", async () => {
    writeConfig()
    const first = writeJot("alpha.txt", "", 2_000)
    writeJot("beta.txt", "", 1_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame(
        (value) => value.includes("alpha") && value.includes("beta"),
      )
      // Startup opened alpha; type into it.
      await setup.mockInput.typeText("draft")
      await setup.waitForFrame((value) => value.includes("draft"))
      // Clicking beta switches the editor, saving alpha on the way out.
      await clickRow(setup, "beta")
      await setup.waitForFrame((value) => value.includes("beta.txt"))
      expect(readFileSync(first, "utf8")).toBe("draft")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("opening another file without edits keeps the sidebar order", async () => {
    writeConfig()
    writeJot("alpha.txt", "", 2_000)
    writeJot("beta.txt", "", 1_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame(
        (value) =>
          sidebarRow(value, "alpha") > -1 && sidebarRow(value, "beta") > -1,
      )
      // Opening beta autosaves alpha first; with nothing edited, that
      // must not bump alpha's modified time and reorder the list.
      await clickRow(setup, "beta")
      await setup.waitForFrame((value) => value.includes("beta.txt"))
      await setup.flush()
      let frame = setup.captureCharFrame()
      expect(sidebarRow(frame, "alpha")).toBeLessThan(sidebarRow(frame, "beta"))
      // And back again: beta is untouched too.
      await clickRow(setup, "alpha")
      await setup.waitForFrame((value) => value.includes("alpha.txt"))
      await setup.flush()
      frame = setup.captureCharFrame()
      expect(sidebarRow(frame, "alpha")).toBeLessThan(sidebarRow(frame, "beta"))
    } finally {
      setup.renderer.destroy()
    }
  })

  test("saving a jot moves it to the top of the sidebar", async () => {
    writeConfig()
    writeJot("alpha.txt", "", 2_000)
    const beta = writeJot("beta.txt", "", 1_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame(
        (value) =>
          sidebarRow(value, "alpha") > -1 && sidebarRow(value, "beta") > -1,
      )
      // Open beta (the older jot), edit it, and Save.
      await clickRow(setup, "beta")
      await setup.waitForFrame((value) => value.includes("beta.txt"))
      await setup.mockInput.typeText("edited")
      await setup.waitForFrame((value) => value.includes("edited"))
      // Text area → Save → Enter.
      setup.mockInput.pressTab()
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => {
        const betaRow = sidebarRow(value, "beta")
        const alphaRow = sidebarRow(value, "alpha")
        return betaRow > -1 && alphaRow > -1 && betaRow < alphaRow
      })
      expect(readFileSync(beta, "utf8")).toBe("edited")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("switching away from an edited jot moves it to the top", async () => {
    writeConfig()
    writeJot("alpha.txt", "", 2_000)
    const beta = writeJot("beta.txt", "", 1_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame(
        (value) =>
          sidebarRow(value, "alpha") > -1 && sidebarRow(value, "beta") > -1,
      )
      await clickRow(setup, "beta")
      await setup.waitForFrame((value) => value.includes("beta.txt"))
      await setup.mockInput.typeText("draft")
      await setup.waitForFrame((value) => value.includes("draft"))
      // Back to the list, up to alpha, and open it: beta autosaves.
      setup.mockInput.pressTab({ shift: true })
      setup.mockInput.pressArrow("up")
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("alpha.txt"))
      await setup.waitForFrame((value) => {
        const betaRow = sidebarRow(value, "beta")
        const alphaRow = sidebarRow(value, "alpha")
        return betaRow > -1 && alphaRow > -1 && betaRow < alphaRow
      })
      expect(readFileSync(beta, "utf8")).toBe("draft")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("switching files saves the editor's text first", async () => {
    writeConfig()
    const first = writeJot("a.txt", "", 2_000)
    writeJot("b.txt", "", 1_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("a.txt"))
      await setup.mockInput.typeText("draft")
      await setup.waitForFrame((value) => value.includes("draft"))
      // Browse to b.txt and open it: a.txt is saved on the way out.
      setup.mockInput.pressTab({ shift: true })
      setup.mockInput.pressArrow("down")
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("b.txt"))
      expect(readFileSync(first, "utf8")).toBe("draft")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("the search bar filters and opens a jot with Enter", async () => {
    writeConfig()
    writeJot("older.txt", "older body", 1_000)
    writeJot("newer.txt", "newer body", 2_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("newer body"))
      // Text area → search (Up on the first line), then filter.
      setup.mockInput.pressArrow("up")
      await setup.mockInput.typeText("old")
      await setup.waitForFrame(
        (value) => value.includes("older") && !value.includes("No matches"),
      )
      setup.mockInput.pressEnter()
      const frame = await setup.waitForFrame((value) =>
        value.includes("older body"),
      )
      expect(frame.includes("older.txt")).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an unmatched search creates a named jot", async () => {
    writeConfig()
    writeJot("alpha.txt", "alpha body", 2_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("alpha body"))
      setup.mockInput.pressArrow("up")
      await setup.mockInput.typeText("fresh")
      await setup.waitForFrame((value) => value.includes("fresh"))
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("fresh.txt"))
      expect(
        readdirSync(join(home, "jotxt")).sort((a, b) => a.localeCompare(b)),
      ).toEqual(["alpha.txt", "fresh.txt"])
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a rename refreshes the list and keeps the jot selected", async () => {
    writeConfig()
    writeJot("old.txt", "x", 1_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("old.txt"))
      // The startup jot is open: Rename flips the bar into its form.
      await clickLabel(setup, "Rename")
      await setup.waitForFrame((value) => value.includes("Rename:"))
      setup.mockInput.pressKey("END")
      for (let i = 0; i < "old.txt".length; i++)
        setup.mockInput.pressBackspace()
      await setup.mockInput.typeText("new")
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("new.txt"))
      await setup.flush()
      expect(readdirSync(join(home, "jotxt"))).toEqual(["new.txt"])
      expect(spanFg(setup, "new")).toBe(4)
      expect(spanBg(setup, "new")).not.toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("deleting the open jot opens the next one", async () => {
    writeConfig()
    writeJot("keep.txt", "keep body", 1_000)
    const gone = writeJot("gone.txt", "gone body", 2_000)
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      await setup.waitForFrame((value) => value.includes("gone body"))
      // Open the confirmation from the action bar's Delete button.
      await clickLabel(setup, "Delete")
      const dialog = await setup.waitForFrame((value) =>
        value.includes('Delete "gone.txt"?'),
      )
      // Confirm in the dialog.
      const dialogRows = dialog.split("\n")
      const yesRow = dialogRows.findIndex((value) => value.includes("Yes"))
      await setup.mockMouse.click(
        (dialogRows[yesRow] ?? "").indexOf("Yes"),
        yesRow,
      )
      await setup.waitForFrame(
        (value) =>
          sidebarRow(value, "gone") === -1 &&
          value.includes("keep body") &&
          value.includes("keep.txt"),
      )
      expect(existsSync(gone)).toBe(false)
      expect(sidebarRow(setup.captureCharFrame(), "keep")).toBeGreaterThan(-1)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("New file refreshes the list and selects the new jot", async () => {
    writeConfig()
    const setup = await testRender(() => <App />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      const rows = frame.split("\n")
      const row = rows.findIndex((value) => value.includes("New file"))
      const column = (rows[row] ?? "").indexOf("New file")
      await setup.mockMouse.click(column, row)
      await setup.waitForFrame((value) => value.includes("Rename"))
      const created = readdirSync(join(home, "jotxt"))[0] ?? ""
      const title = created.replace(/\.txt$/u, "")
      await setup.waitForFrame((value) => value.includes(title))
      // Selected but not focused (the editor has the keyboard): primary
      // text, not the filled row.
      expect(spanFg(setup, title)).toBe(4)
      expect(spanBg(setup, title)).not.toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })
})
