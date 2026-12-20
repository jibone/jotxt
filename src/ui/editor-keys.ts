import type {
  InputRenderable,
  KeyEvent,
  TextareaRenderable,
} from "@opentui/core"
import type { JotSummary } from "../logic/jot"
import type { ConfirmChoice } from "./confirm-dialog"
import type { FilenameBarMode } from "./filename-bar"

/** Controls that can own the keyboard while searching, in Tab order. */
const SEARCH_FOCUS_ORDER = [
  "search",
  "action",
  "content",
  "save",
  "delete",
] as const

/** Controls that can own the keyboard while renaming: the form keeps
 *  the keyboard until it saves or cancels. */
const RENAME_FOCUS_ORDER = [
  "rename-input",
  "rename-save",
  "rename-cancel",
] as const

export type FocusTarget =
  (typeof SEARCH_FOCUS_ORDER)[number] | (typeof RENAME_FOCUS_ORDER)[number]

/** What the key router reads from the editor: the mode, the focused
 *  control, the text renderables, the search results, and the actions it
 *  can trigger. */
export interface EditorKeyContext {
  mode: () => FilenameBarMode
  focus: () => FocusTarget
  setFocus: (target: FocusTarget) => void
  contentArea: () => TextareaRenderable | undefined
  searchInput: () => InputRenderable | undefined
  matches: () => JotSummary[]
  moveHighlight: (delta: 1 | -1) => void
  openHighlighted: () => void
  createFromQuery: () => void
  runAction: () => void
  enterRename: () => void
  commitRename: () => void
  cancelRename: () => void
  clearQuery: () => void
  save: () => void
  requestDelete: () => void
}

/** Whether the input's cursor sits at the end of its text, so the next
 *  right arrow should leave it for the neighboring button. */
function atEndOfInput(input: InputRenderable | undefined): boolean {
  if (input === undefined) return true
  const index = input.editBuffer.cellOffsetToStringIndex(input.cursorOffset)
  return index >= input.plainText.length
}

/** The Tab order for the current mode. */
function focusOrder(mode: FilenameBarMode): readonly FocusTarget[] {
  return mode === "rename" ? RENAME_FOCUS_ORDER : SEARCH_FOCUS_ORDER
}

/** Moves through the current mode's Tab order, wrapping at both ends.
 *  An off-order focus (a click moved it) restarts at the first entry. */
function cycleFocus(ctx: EditorKeyContext, direction: 1 | -1): void {
  const order = focusOrder(ctx.mode())
  const index = order.indexOf(ctx.focus())
  const next =
    index === -1 ? 0 : (index + direction + order.length) % order.length
  ctx.setFocus(order[next] ?? "content")
}

/** Keys the search input owns: Up/Down walk the results, Enter opens the
 *  highlighted jot (or creates the typed name when nothing matches), and
 *  right at the end of the text reaches the action button. Returns true
 *  when consumed. */
function routeSearchInputKey(key: KeyEvent, ctx: EditorKeyContext): boolean {
  if (key.name === "down" || key.name === "up") {
    key.stopPropagation()
    ctx.moveHighlight(key.name === "down" ? 1 : -1)
    return true
  }
  if (key.name === "return") {
    key.stopPropagation()
    if (ctx.matches().length > 0) ctx.openHighlighted()
    else ctx.createFromQuery()
    return true
  }
  if (key.name === "right" && atEndOfInput(ctx.searchInput())) {
    key.stopPropagation()
    ctx.setFocus("action")
    return true
  }
  return false
}

/** Keys the search row's action button owns: left returns to the input,
 *  Enter runs Rename/Open/New file, down enters the text area. Returns
 *  true when consumed. */
function routeActionKey(key: KeyEvent, ctx: EditorKeyContext): boolean {
  if (key.name === "left") {
    key.stopPropagation()
    ctx.setFocus("search")
    return true
  }
  if (key.name === "return") {
    key.stopPropagation()
    ctx.runAction()
    return true
  }
  if (key.name === "down") {
    key.stopPropagation()
    ctx.setFocus("content")
    return true
  }
  return false
}

/** Routes a key while searching: Tab cycles the editor's controls
 *  (Shift+Tab leaves for the sidebar, which the owning screen handles),
 *  Escape clears the query, the search input and action button handle
 *  their own keys, Up from the text area's first line returns to the
 *  search, and Enter activates Save/Delete. */
function routeSearchKey(key: KeyEvent, ctx: EditorKeyContext): void {
  if (key.name === "tab") {
    if (key.shift) return
    key.stopPropagation()
    cycleFocus(ctx, 1)
    return
  }
  if (key.name === "escape") {
    key.stopPropagation()
    ctx.clearQuery()
    return
  }
  const focus = ctx.focus()
  if (focus === "search" && routeSearchInputKey(key, ctx)) return
  if (focus === "action" && routeActionKey(key, ctx)) return
  if (
    key.name === "up" &&
    focus === "content" &&
    ctx.contentArea()?.logicalCursor.row === 0
  ) {
    key.stopPropagation()
    ctx.setFocus("search")
    return
  }
  if (key.name !== "return") return
  if (focus === "save") {
    key.stopPropagation()
    ctx.save()
  } else if (focus === "delete") {
    key.stopPropagation()
    ctx.requestDelete()
  }
}

/** Routes a key while renaming: Tab/Shift+Tab cycle the form's three
 *  controls, Enter saves (from the input or Save) or cancels (from
 *  Cancel), and Escape cancels. Everything else reaches the input. */
function routeRenameKey(key: KeyEvent, ctx: EditorKeyContext): void {
  if (key.name === "tab") {
    key.stopPropagation()
    cycleFocus(ctx, key.shift ? -1 : 1)
    return
  }
  if (key.name === "escape") {
    key.stopPropagation()
    ctx.cancelRename()
    return
  }
  if (key.name === "return") {
    key.stopPropagation()
    if (ctx.focus() === "rename-cancel") ctx.cancelRename()
    else ctx.commitRename()
  }
}

/** Routes a key to the active mode's router. */
export function routeEditorKey(key: KeyEvent, ctx: EditorKeyContext): void {
  if (ctx.mode() === "rename") routeRenameKey(key, ctx)
  else routeSearchKey(key, ctx)
}

/** What the confirmation dialog's key router reads and triggers. */
export interface ConfirmKeyContext {
  choice: () => ConfirmChoice
  setChoice: (choice: ConfirmChoice) => void
  confirm: () => void
  cancel: () => void
}

/** Routes a key while the delete confirmation is open: left/right/Tab
 *  toggle the choice, Enter activates it, Escape cancels. Every key is
 *  consumed, so nothing types into the editor behind the dialog. */
export function routeConfirmKey(key: KeyEvent, ctx: ConfirmKeyContext): void {
  key.stopPropagation()
  if (key.name === "escape") {
    ctx.cancel()
    return
  }
  if (key.name === "return") {
    if (ctx.choice() === "yes") ctx.confirm()
    else ctx.cancel()
    return
  }
  if (key.name === "left" || key.name === "right" || key.name === "tab") {
    ctx.setChoice(ctx.choice() === "yes" ? "cancel" : "yes")
  }
}
