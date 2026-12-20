import { describe, expect, test } from "bun:test"
import type {
  InputRenderable,
  KeyEvent,
  TextareaRenderable,
} from "@opentui/core"
import type { JotSummary } from "../logic/jot"
import type { ConfirmChoice } from "./confirm-dialog"
import type { EditorKeyContext, FocusTarget } from "./editor-keys"
import { routeConfirmKey, routeEditorKey } from "./editor-keys"
import type { FilenameBarMode } from "./filename-bar"

/** A KeyEvent stand-in that records whether the router consumed it. */
interface FakeKey {
  name: string
  shift: boolean
  stopped: boolean
  stopPropagation: () => void
}

function press(name: string, modifiers: { shift?: boolean } = {}): FakeKey {
  const key: FakeKey = {
    name,
    shift: modifiers.shift ?? false,
    stopped: false,
    stopPropagation: () => {
      key.stopped = true
    },
  }
  return key
}

function asKey(key: FakeKey): KeyEvent {
  return key as unknown as KeyEvent
}

/** An input stand-in with `text` and the cursor at `cursorOffset`. */
function searchInput(text: string, cursorOffset: number): InputRenderable {
  return {
    plainText: text,
    cursorOffset,
    editBuffer: { cellOffsetToStringIndex: (offset: number) => offset },
  } as unknown as InputRenderable
}

/** The context's action spies, one per routed behavior. */
interface Calls {
  focus: FocusTarget[]
  moves: number[]
  opens: number
  creates: number
  actions: number
  enters: number
  commits: number
  cancels: number
  clears: number
  saves: number
  deletes: number
}

interface ContextOptions {
  mode?: FilenameBarMode
  focus?: FocusTarget
  matches?: JotSummary[]
  /** The text area's cursor row; omit for no text area. */
  contentRow?: number
  searchInput?: InputRenderable
}

function makeContext(options: ContextOptions = {}): {
  ctx: EditorKeyContext
  calls: Calls
} {
  const matches = options.matches ?? []
  const calls: Calls = {
    focus: [],
    moves: [],
    opens: 0,
    creates: 0,
    actions: 0,
    enters: 0,
    commits: 0,
    cancels: 0,
    clears: 0,
    saves: 0,
    deletes: 0,
  }
  const contentArea = (): TextareaRenderable | undefined =>
    options.contentRow === undefined
      ? undefined
      : ({
          logicalCursor: { row: options.contentRow },
        } as unknown as TextareaRenderable)
  const ctx: EditorKeyContext = {
    mode: () => options.mode ?? "search",
    focus: () => options.focus ?? "content",
    setFocus: (target) => calls.focus.push(target),
    contentArea,
    searchInput: () => options.searchInput,
    matches: () => matches,
    moveHighlight: (delta) => calls.moves.push(delta),
    openHighlighted: () => (calls.opens += 1),
    createFromQuery: () => (calls.creates += 1),
    runAction: () => (calls.actions += 1),
    enterRename: () => (calls.enters += 1),
    commitRename: () => (calls.commits += 1),
    cancelRename: () => (calls.cancels += 1),
    clearQuery: () => (calls.clears += 1),
    save: () => (calls.saves += 1),
    requestDelete: () => (calls.deletes += 1),
  }
  return { ctx, calls }
}

/** Routes one key and returns it with the context's calls. */
function route(
  name: string,
  options: ContextOptions = {},
  modifiers: { shift?: boolean } = {},
) {
  const { ctx, calls } = makeContext(options)
  const key = press(name, modifiers)
  routeEditorKey(asKey(key), ctx)
  return { key, calls }
}

describe("routeEditorKey in search mode", () => {
  test("Tab cycles the editor's controls forward", () => {
    const tabFrom = (focus: FocusTarget): FocusTarget | undefined =>
      route("tab", { focus }).calls.focus[0]
    expect(tabFrom("content")).toBe("save")
    expect(tabFrom("save")).toBe("delete")
    expect(tabFrom("delete")).toBe("search")
    expect(tabFrom("search")).toBe("action")
    expect(tabFrom("action")).toBe("content")
  })

  test("Shift+Tab is left to the main screen", () => {
    const { key, calls } = route("tab", { focus: "content" }, { shift: true })
    expect(key.stopped).toBe(false)
    expect(calls.focus).toEqual([])
  })

  test("Escape clears the query", () => {
    const { key, calls } = route("escape", { focus: "search" })
    expect(key.stopped).toBe(true)
    expect(calls.clears).toBe(1)
  })

  test("Up and Down walk the search results", () => {
    expect(route("down", { focus: "search" }).calls.moves).toEqual([1])
    expect(route("up", { focus: "search" }).calls.moves).toEqual([-1])
  })

  test("Enter opens the highlighted match when there are matches", () => {
    const matches = [{ path: "/j/a.txt", title: "a", modifiedAt: 1 }]
    const { calls } = route("return", { focus: "search", matches })
    expect(calls.opens).toBe(1)
    expect(calls.creates).toBe(0)
  })

  test("Enter creates the typed name when nothing matches", () => {
    const { calls } = route("return", { focus: "search", matches: [] })
    expect(calls.creates).toBe(1)
    expect(calls.opens).toBe(0)
  })

  test("right at the end of the search text reaches the action button", () => {
    const { calls } = route("right", {
      focus: "search",
      searchInput: searchInput("abc", 3),
    })
    expect(calls.focus).toEqual(["action"])
  })

  test("right inside the text stays with the input", () => {
    const { key, calls } = route("right", {
      focus: "search",
      searchInput: searchInput("abc", 1),
    })
    expect(key.stopped).toBe(false)
    expect(calls.focus).toEqual([])
  })

  test("the action button runs the action and bridges its neighbors", () => {
    expect(route("return", { focus: "action" }).calls.actions).toBe(1)
    expect(route("left", { focus: "action" }).calls.focus).toEqual(["search"])
    expect(route("down", { focus: "action" }).calls.focus).toEqual(["content"])
  })

  test("Up from the text area's first line returns to the search", () => {
    const { calls } = route("up", { focus: "content", contentRow: 0 })
    expect(calls.focus).toEqual(["search"])
  })

  test("Up on a later line stays in the text area", () => {
    const { key, calls } = route("up", { focus: "content", contentRow: 1 })
    expect(key.stopped).toBe(false)
    expect(calls.focus).toEqual([])
  })

  test("Enter activates Save and Delete, and nothing else", () => {
    expect(route("return", { focus: "save" }).calls.saves).toBe(1)
    expect(route("return", { focus: "delete" }).calls.deletes).toBe(1)
    const content = route("return", { focus: "content" })
    expect(content.key.stopped).toBe(false)
    expect(content.calls.saves + content.calls.deletes).toBe(0)
  })
})

describe("routeEditorKey in rename mode", () => {
  test("Tab cycles the rename form forward", () => {
    const tabFrom = (focus: FocusTarget): FocusTarget | undefined =>
      route("tab", { mode: "rename", focus }).calls.focus[0]
    expect(tabFrom("rename-input")).toBe("rename-save")
    expect(tabFrom("rename-save")).toBe("rename-cancel")
    expect(tabFrom("rename-cancel")).toBe("rename-input")
  })

  test("Shift+Tab cycles backward", () => {
    const { calls } = route(
      "tab",
      { mode: "rename", focus: "rename-input" },
      { shift: true },
    )
    expect(calls.focus).toEqual(["rename-cancel"])
  })

  test("an off-order focus restarts the cycle", () => {
    const { calls } = route("tab", { mode: "rename", focus: "content" })
    expect(calls.focus).toEqual(["rename-input"])
  })

  test("Escape cancels", () => {
    const { key, calls } = route("escape", {
      mode: "rename",
      focus: "rename-input",
    })
    expect(key.stopped).toBe(true)
    expect(calls.cancels).toBe(1)
  })

  test("Enter commits from the input and from Save", () => {
    expect(
      route("return", { mode: "rename", focus: "rename-input" }).calls.commits,
    ).toBe(1)
    expect(
      route("return", { mode: "rename", focus: "rename-save" }).calls.commits,
    ).toBe(1)
  })

  test("Enter from Cancel cancels instead", () => {
    const { calls } = route("return", {
      mode: "rename",
      focus: "rename-cancel",
    })
    expect(calls.cancels).toBe(1)
    expect(calls.commits).toBe(0)
  })

  test("other keys reach the input", () => {
    const { key } = route("a", { mode: "rename", focus: "rename-input" })
    expect(key.stopped).toBe(false)
  })
})

describe("routeConfirmKey", () => {
  interface ConfirmCalls {
    choices: ConfirmChoice[]
    confirms: number
    cancels: number
  }

  function makeConfirm(start: ConfirmChoice = "cancel"): {
    ctx: {
      choice: () => ConfirmChoice
      setChoice: (choice: ConfirmChoice) => void
      confirm: () => void
      cancel: () => void
    }
    calls: ConfirmCalls
  } {
    let choice = start
    const calls: ConfirmCalls = { choices: [], confirms: 0, cancels: 0 }
    return {
      ctx: {
        choice: () => choice,
        setChoice: (next) => {
          choice = next
          calls.choices.push(next)
        },
        confirm: () => (calls.confirms += 1),
        cancel: () => (calls.cancels += 1),
      },
      calls,
    }
  }

  test("every key is consumed, even letters", () => {
    const { ctx } = makeConfirm()
    const key = press("a")
    routeConfirmKey(asKey(key), ctx)
    expect(key.stopped).toBe(true)
  })

  test("Escape cancels", () => {
    const { ctx, calls } = makeConfirm()
    routeConfirmKey(asKey(press("escape")), ctx)
    expect(calls.cancels).toBe(1)
  })

  test("Enter activates the chosen button", () => {
    const yes = makeConfirm("yes")
    routeConfirmKey(asKey(press("return")), yes.ctx)
    expect(yes.calls.confirms).toBe(1)
    const cancel = makeConfirm("cancel")
    routeConfirmKey(asKey(press("return")), cancel.ctx)
    expect(cancel.calls.cancels).toBe(1)
  })

  test("left, right, and Tab toggle the choice", () => {
    for (const name of ["left", "right", "tab"]) {
      const { ctx, calls } = makeConfirm("cancel")
      routeConfirmKey(asKey(press(name)), ctx)
      expect(calls.choices).toEqual(["yes"])
    }
    const { ctx, calls } = makeConfirm("yes")
    routeConfirmKey(asKey(press("left")), ctx)
    expect(calls.choices).toEqual(["cancel"])
  })
})
