import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/solid"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ContentArea } from "./content-area"

const WIDTH = 60
const HEIGHT = 24

const noopCreate = (): boolean => true

/** Sandboxed home for the test: the New file flow resolves `~` and the
 *  home folder against `$HOME`, so nothing escapes the temp dir. */
let home: string
let previousHome: string | undefined

beforeEach(() => {
  previousHome = process.env.HOME
  home = mkdtempSync(join(tmpdir(), "jotxt-content-"))
  process.env.HOME = home
})

afterEach(() => {
  if (previousHome === undefined) delete process.env.HOME
  else process.env.HOME = previousHome
  rmSync(home, { recursive: true, force: true })
})

/** The label's global cell: its row and column in the frame. */
function labelAt(
  frame: string,
  needle: string,
): { row: number; column: number } {
  const rows = frame.split("\n")
  const row = rows.findIndex((value) => value.includes(needle))
  return { row, column: (rows[row] ?? "").indexOf(needle) }
}

/** The jot folder inside the sandboxed home. */
function jotDir(): string {
  return join(home, "jotxt")
}

/** The single jot file in the home folder. */
function onlyJot(): string {
  const files = readdirSync(jotDir())
  expect(files).toHaveLength(1)
  return files[0] ?? ""
}

/** Clicks the New file button and waits for the editor. */
async function openEditor(setup: TestRendererSetup): Promise<void> {
  const frame = await setup.waitForFrame((value) => value.includes("New file"))
  const button = labelAt(frame, "New file")
  await setup.mockMouse.click(button.column, button.row)
  await setup.waitForFrame(
    (value) => value.includes("Rename") && value.includes("Save"),
  )
}

/** Focuses the filename input, clears `current`, and types `name`. */
async function editName(
  setup: TestRendererSetup,
  current: string,
  name: string,
): Promise<void> {
  setup.mockInput.pressTab({ shift: true })
  setup.mockInput.pressArrow("left")
  for (let i = 0; i < current.length; i++) setup.mockInput.pressBackspace()
  await setup.mockInput.typeText(name)
}

describe("ContentArea", () => {
  test("without a config renders the setup form, not the New file button", async () => {
    const setup = await testRender(
      () => <ContentArea config={null} onCreateConfig={noopCreate} />,
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("No config detected"),
      )
      expect(frame.includes("Create config file")).toBe(true)
      expect(frame.includes("New file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("an existing config renders the New file button instead of the form", async () => {
    const setup = await testRender(
      () => (
        <ContentArea
          config={{ home_dir: "~/jotxt" }}
          onCreateConfig={noopCreate}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      expect(frame.includes("No config detected")).toBe(false)
      expect(frame.includes("Create config file")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("clicking New file creates an untitled jot and opens the editor", async () => {
    const setup = await testRender(
      () => (
        <ContentArea
          config={{ home_dir: "~/jotxt" }}
          onCreateConfig={noopCreate}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      const frame = await setup.waitForFrame((value) =>
        value.includes("New file"),
      )
      const button = labelAt(frame, "New file")
      await setup.mockMouse.click(button.column, button.row)
      const editor = await setup.waitForFrame(
        (value) =>
          value.includes("Rename") &&
          value.includes("Save") &&
          value.includes("Delete"),
      )
      expect(editor.includes("New file")).toBe(false)
      const created = onlyJot()
      expect(created).toMatch(/^untitled-\d+\.txt$/)
      expect(editor.includes(created)).toBe(true)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("renaming through the editor reloads the open jot", async () => {
    const setup = await testRender(
      () => (
        <ContentArea
          config={{ home_dir: "~/jotxt" }}
          onCreateConfig={noopCreate}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await openEditor(setup)
      await editName(setup, onlyJot(), "renamed")
      setup.mockInput.pressEnter()
      const frame = await setup.waitForFrame((value) =>
        value.includes("renamed.txt"),
      )
      expect(frame.includes("Rename")).toBe(true)
      expect(readdirSync(jotDir())).toEqual(["renamed.txt"])
    } finally {
      setup.renderer.destroy()
    }
  })

  test("renaming saves the text typed so far", async () => {
    const setup = await testRender(
      () => (
        <ContentArea
          config={{ home_dir: "~/jotxt" }}
          onCreateConfig={noopCreate}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await openEditor(setup)
      await setup.mockInput.typeText("hello")
      await setup.waitForFrame((value) => value.includes("hello"))
      await editName(setup, onlyJot(), "kept")
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) => value.includes("kept.txt"))
      expect(readFileSync(join(jotDir(), "kept.txt"), "utf8")).toBe("hello")
    } finally {
      setup.renderer.destroy()
    }
  })

  test("ArrowDown commits the name and returns to the text area", async () => {
    const setup = await testRender(
      () => (
        <ContentArea
          config={{ home_dir: "~/jotxt" }}
          onCreateConfig={noopCreate}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await openEditor(setup)
      await editName(setup, onlyJot(), "arrow")
      setup.mockInput.pressArrow("down")
      await setup.waitForFrame((value) => value.includes("arrow.txt"))
      expect(readdirSync(jotDir())).toEqual(["arrow.txt"])
      // The remounted editor focuses the text area: typing lands there.
      await setup.mockInput.typeText("typed")
      const frame = await setup.waitForFrame((value) => value.includes("typed"))
      const nameRow = frame
        .split("\n")
        .findIndex((row) => row.includes("arrow.txt"))
      expect(frame.split("\n")[nameRow]?.includes("typed")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("a taken name keeps the draft and the file", async () => {
    const setup = await testRender(
      () => (
        <ContentArea
          config={{ home_dir: "~/jotxt" }}
          onCreateConfig={noopCreate}
        />
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await openEditor(setup)
      const current = onlyJot()
      writeFileSync(join(jotDir(), "taken.txt"), "other")
      await editName(setup, current, "taken")
      setup.mockInput.pressEnter()
      await setup.waitForFrame((value) =>
        value.includes("Could not rename file"),
      )
      expect(existsSync(join(jotDir(), current))).toBe(true)
      // No remount: typing extends the filename draft.
      await setup.mockInput.typeText("x")
      await setup.waitForFrame((value) => value.includes("takenx"))
    } finally {
      setup.renderer.destroy()
    }
  })
})
