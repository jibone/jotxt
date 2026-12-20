import { createEffect, createSignal } from "solid-js"
import type { Accessor } from "solid-js"
import type { JotSummary } from "../logic/jot"
import { filterJots, findExactJot } from "../logic/jot"
import type { FocusTarget } from "./editor-keys"
import type { FilenameBarMode } from "./filename-bar"

/** What the file search reads and the editor state it moves. */
export interface FileSearchDeps {
  /** The home folder's jots, newest first. */
  jots: () => JotSummary[]
  /** The open jot's file name: the search placeholder and rename draft. */
  fileName: () => string
  /** Opens a jot; true when the editor now shows it. */
  openJot: (path: string) => boolean
  /** Creates a jot named after the query; true when it was made. */
  createNamedJot: (name: string) => boolean
  /** Moves the keyboard within the bar's controls. */
  setFocus: (target: FocusTarget) => void
  /** Shows or clears the editor's error line. */
  setError: (message: string | null) => void
}

/** The filename bar's state: the search query and its results, the
 *  highlighted match, and the rename draft, plus the actions that move
 *  between them. */
export interface FileSearchState {
  mode: Accessor<FilenameBarMode>
  query: Accessor<string>
  highlighted: Accessor<number>
  renameDraft: Accessor<string>
  matches: Accessor<JotSummary[]>
  exactMatch: Accessor<JotSummary | null>
  /** The right button's label, mirroring what pressing it does. */
  actionLabel: Accessor<string>
  changeQuery: (value: string) => void
  clearQuery: () => void
  moveHighlight: (delta: 1 | -1) => void
  openMatch: (path: string) => void
  openHighlighted: () => void
  createFromQuery: () => void
  runAction: () => void
  enterRename: () => void
  cancelRename: () => void
  setRenameDraft: (value: string) => void
}

/** The search button's label, mirroring what pressing it does. */
function actionLabelFor(query: string, exact: JotSummary | null): string {
  if (query.trim().length === 0) return "Rename"
  return exact === null ? "New file" : "Open"
}

/** Owns the bar's two modes. Searching filters the home folder's jots and
 *  can open one or create the typed name; renaming edits the open jot's
 *  file name. A success clears the query and hands the draft back to the
 *  search; the rename itself is committed by the editor, which also
 *  saves the text area first. */
export function createFileSearch(deps: FileSearchDeps): FileSearchState {
  const [mode, setMode] = createSignal<FilenameBarMode>("search")
  const [query, setQuery] = createSignal("")
  const [highlighted, setHighlighted] = createSignal(0)
  const [renameDraft, setRenameDraft] = createSignal("")

  const matches = (): JotSummary[] => filterJots(deps.jots(), query())
  const exactMatch = (): JotSummary | null => findExactJot(deps.jots(), query())

  const actionLabel = (): string => actionLabelFor(query(), exactMatch())

  // Keep the highlight inside the list as the query narrows it.
  createEffect(() => {
    const count = matches().length
    setHighlighted((index) => (count === 0 ? 0 : Math.min(index, count - 1)))
  })

  const changeQuery = (value: string): void => {
    setQuery(value)
    setHighlighted(0)
    deps.setError(null)
  }

  const clearQuery = (): void => {
    setQuery("")
    setHighlighted(0)
  }

  const openMatch = (path: string): void => {
    if (deps.openJot(path)) clearQuery()
  }

  const openHighlighted = (): void => {
    const match = matches()[highlighted()]
    if (match !== undefined) openMatch(match.path)
  }

  const createFromQuery = (): void => {
    if (query().trim().length === 0) return
    if (deps.createNamedJot(query())) clearQuery()
  }

  const moveHighlight = (delta: 1 | -1): void => {
    const count = matches().length
    if (count === 0) return
    setHighlighted((index) => Math.min(count - 1, Math.max(0, index + delta)))
  }

  const enterRename = (): void => {
    setRenameDraft(deps.fileName())
    setMode("rename")
    deps.setFocus("rename-input")
    deps.setError(null)
  }

  const cancelRename = (): void => {
    setMode("search")
    setRenameDraft("")
    clearQuery()
    deps.setError(null)
    deps.setFocus("search")
  }

  /** The search button: Rename on an empty query, else open the exact
   *  match or create the typed name. */
  const runAction = (): void => {
    if (query().trim().length === 0) {
      enterRename()
      return
    }
    const exact = exactMatch()
    if (exact !== null) openMatch(exact.path)
    else createFromQuery()
  }

  return {
    mode,
    query,
    highlighted,
    renameDraft,
    matches,
    exactMatch,
    actionLabel,
    changeQuery,
    clearQuery,
    moveHighlight,
    openMatch,
    openHighlighted,
    createFromQuery,
    runAction,
    enterRename,
    cancelRename,
    setRenameDraft,
  }
}
