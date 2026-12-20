import { describe, expect, test } from "bun:test"
import { createRoot, createSignal } from "solid-js"
import type { JotSummary } from "../logic/jot"
import type { FocusTarget } from "./editor-keys"
import type { FileSearchState } from "./file-search"
import { createFileSearch } from "./file-search"

const ALPHA: JotSummary = {
  path: "/j/alpha.txt",
  title: "alpha",
  modifiedAt: 3,
}
const BETA: JotSummary = { path: "/j/beta.txt", title: "beta", modifiedAt: 2 }
const JOTS = [ALPHA, BETA]

/** A mounted file search and the spies around it. `openResult` and
 *  `createResult` decide what its callbacks report. */
interface Harness {
  search: FileSearchState
  focus: FocusTarget[]
  errors: (string | null)[]
  opened: string[]
  created: string[]
  openResult: { value: boolean }
  createResult: { value: boolean }
  setJots: (jots: JotSummary[]) => void
  dispose: () => void
}

function mount(): Harness {
  const focus: FocusTarget[] = []
  const errors: (string | null)[] = []
  const opened: string[] = []
  const created: string[] = []
  const openResult = { value: true }
  const createResult = { value: true }
  const [jots, setJots] = createSignal<JotSummary[]>(JOTS)
  let search!: FileSearchState
  // The highlight-clamp effect needs an owner; the root is disposed by
  // each test's harness.
  const dispose = createRoot((disposeRoot) => {
    search = createFileSearch({
      jots,
      fileName: () => "alpha.txt",
      openJot: (path) => {
        opened.push(path)
        return openResult.value
      },
      createNamedJot: (name) => {
        created.push(name)
        return createResult.value
      },
      setFocus: (target) => focus.push(target),
      setError: (message) => errors.push(message),
    })
    return disposeRoot
  })
  return {
    search,
    focus,
    errors,
    opened,
    created,
    openResult,
    createResult,
    setJots,
    dispose,
  }
}

/** Mounts, runs the assertions, and always disposes the root. */
function withSearch(run: (harness: Harness) => void): void {
  const harness = mount()
  try {
    run(harness)
  } finally {
    harness.dispose()
  }
}

describe("createFileSearch", () => {
  test("an empty query lists every jot", () => {
    withSearch(({ search }) => {
      expect(search.matches()).toEqual(JOTS)
    })
  })

  test("typing filters the matches and resets the highlight", () => {
    withSearch(({ search }) => {
      search.moveHighlight(1)
      expect(search.highlighted()).toBe(1)
      search.changeQuery("be")
      expect(search.matches()).toEqual([BETA])
      expect(search.highlighted()).toBe(0)
    })
  })

  test("the highlight clamps when the list shrinks under it", () => {
    withSearch(({ search, setJots }) => {
      search.moveHighlight(1)
      expect(search.highlighted()).toBe(1)
      setJots([ALPHA])
      expect(search.highlighted()).toBe(0)
    })
  })

  test("the action label follows the query", () => {
    withSearch(({ search }) => {
      expect(search.actionLabel()).toBe("Rename")
      search.changeQuery("alpha")
      expect(search.actionLabel()).toBe("Open")
      search.changeQuery("zzz")
      expect(search.actionLabel()).toBe("New file")
    })
  })

  test("moveHighlight clamps at both ends and no-ops when empty", () => {
    withSearch(({ search }) => {
      search.moveHighlight(-1)
      expect(search.highlighted()).toBe(0)
      search.moveHighlight(1)
      expect(search.highlighted()).toBe(1)
      search.moveHighlight(1)
      expect(search.highlighted()).toBe(1)
      search.changeQuery("zzz")
      search.moveHighlight(1)
      expect(search.highlighted()).toBe(0)
    })
  })

  test("openMatch clears the query on success, keeps it on failure", () => {
    withSearch(({ search, opened, openResult }) => {
      openResult.value = false
      search.changeQuery("al")
      search.openMatch(ALPHA.path)
      expect(opened).toEqual([ALPHA.path])
      expect(search.query()).toBe("al")
      openResult.value = true
      search.openMatch(ALPHA.path)
      expect(search.query()).toBe("")
    })
  })

  test("openHighlighted opens the highlighted jot, or nothing", () => {
    withSearch(({ search, opened }) => {
      search.moveHighlight(1)
      search.openHighlighted()
      expect(opened).toEqual([BETA.path])
      search.changeQuery("zzz")
      search.openHighlighted()
      expect(opened).toEqual([BETA.path])
    })
  })

  test("createFromQuery creates and clears on success", () => {
    withSearch(({ search, created }) => {
      search.changeQuery("fresh")
      search.createFromQuery()
      expect(created).toEqual(["fresh"])
      expect(search.query()).toBe("")
    })
  })

  test("createFromQuery keeps the query when creation fails", () => {
    withSearch(({ search, created, createResult }) => {
      createResult.value = false
      search.changeQuery("fresh")
      search.createFromQuery()
      expect(created).toEqual(["fresh"])
      expect(search.query()).toBe("fresh")
    })
  })

  test("createFromQuery ignores an empty query", () => {
    withSearch(({ search, created }) => {
      search.createFromQuery()
      expect(created).toEqual([])
    })
  })

  test("runAction enters rename on an empty query", () => {
    withSearch(({ search, focus, errors }) => {
      search.runAction()
      expect(search.mode()).toBe("rename")
      expect(search.renameDraft()).toBe("alpha.txt")
      expect(focus).toEqual(["rename-input"])
      expect(errors).toContain(null)
    })
  })

  test("runAction opens an exact match", () => {
    withSearch(({ search, opened }) => {
      search.changeQuery("alpha")
      search.runAction()
      expect(opened).toEqual([ALPHA.path])
    })
  })

  test("runAction creates when nothing matches exactly", () => {
    withSearch(({ search, created }) => {
      search.changeQuery("fresh")
      search.runAction()
      expect(created).toEqual(["fresh"])
    })
  })

  test("cancelRename returns to the search", () => {
    withSearch(({ search, focus }) => {
      search.enterRename()
      search.setRenameDraft("x")
      search.changeQuery("al")
      search.cancelRename()
      expect(search.mode()).toBe("search")
      expect(search.renameDraft()).toBe("")
      expect(search.query()).toBe("")
      expect(focus).toEqual(["rename-input", "search"])
    })
  })

  test("typing clears the error line", () => {
    withSearch(({ search, errors }) => {
      search.changeQuery("a")
      expect(errors).toContain(null)
    })
  })
})
