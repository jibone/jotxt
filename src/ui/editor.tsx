import type {
  InputRenderable,
  KeyEvent,
  TextareaRenderable,
} from "@opentui/core"
import { useKeyboard } from "@opentui/solid"
import { createSignal, Show } from "solid-js"
import type { Component } from "solid-js"
import type { JotFile, RenamedJot } from "../logic/jot"
import { finalizeFileName, renameJot, saveJot } from "../logic/jot"
import { ActionBar } from "./action-bar"
import type { ConfirmChoice } from "./confirm-dialog"
import { ConfirmDialog } from "./confirm-dialog"
import { FilenameBar } from "./filename-bar"
import { JotTextArea } from "./jot-text-area"
import { useTheme } from "./theme-provider"

export interface EditorProps {
  /** The open jot: its path, display name, and loaded contents. */
  file: JotFile
  /** Whether the editor's column owns the keyboard. While the sidebar
   *  has it, the editor keeps its state but takes no keys. */
  active: boolean
  /** Workspace error to show under the action bar, or null. */
  error: string | null
  /** Adopts a committed rename: the new identity plus the content that
   *  was saved just before renaming. The owner swaps the jot, which
   *  remounts the editor from the renamed file. */
  onRenamed: (renamed: RenamedJot, savedContent: string) => void
  /** The text area's latest text, reported for autosave on switches. */
  onContentChange: (content: string) => void
  /** A write reached the file, so the owner can re-read the list (the
   *  saved jot moves to the top of the modified-time order). */
  onSaved: () => void
  /** A click or key reached into the editor while the sidebar had the
   *  keyboard. */
  onFocusContent: () => void
  /** The confirmed delete removed the open jot's file, so the owner
   *  should close the editor and re-read the sidebar list. */
  onDeleted: () => void
}

/** Controls that can own the keyboard, in Tab order. */
const FOCUS_ORDER = ["name", "rename", "content", "save", "delete"] as const
type FocusTarget = (typeof FOCUS_ORDER)[number]

/** What the key router reads from the editor: the focused control, the
 *  two text renderables, and the actions it can trigger. */
interface EditorKeyContext {
  focus: () => FocusTarget
  contentArea: () => TextareaRenderable | undefined
  nameInput: () => InputRenderable | undefined
  setFocus: (target: FocusTarget) => void
  save: () => void
  rename: () => void
  requestDelete: () => void
}

/** Whether the filename cursor sits at the end of the text, so the next
 *  right arrow should leave the input for Rename. */
function atEndOfName(input: InputRenderable | undefined): boolean {
  if (input === undefined) return true
  const index = input.editBuffer.cellOffsetToStringIndex(input.cursorOffset)
  return index >= input.plainText.length
}

/** Moves through the Tab order, wrapping at both ends. */
function cycleFocus(ctx: EditorKeyContext, direction: 1 | -1): void {
  const index = FOCUS_ORDER.indexOf(ctx.focus())
  const next = (index + direction + FOCUS_ORDER.length) % FOCUS_ORDER.length
  ctx.setFocus(FOCUS_ORDER[next] ?? "content")
}

/** Arrow-key navigation across the filename bar and the text area: down
 *  leaves the bar (committing the edited name first), up on the text's
 *  first line returns to it, right at the end of the name reaches
 *  Rename, and left comes back. Returns true when the key was consumed. */
function routeArrowKey(key: KeyEvent, ctx: EditorKeyContext): boolean {
  if (
    key.name === "down" &&
    (ctx.focus() === "name" || ctx.focus() === "rename")
  ) {
    // The rename keeps the keyboard in the bar when the name can't be
    // committed, so the error line is visible next to the field.
    ctx.rename()
    return true
  }
  if (
    key.name === "up" &&
    ctx.focus() === "content" &&
    ctx.contentArea()?.logicalCursor.row === 0
  ) {
    ctx.setFocus("name")
    return true
  }
  if (
    key.name === "right" &&
    ctx.focus() === "name" &&
    atEndOfName(ctx.nameInput())
  ) {
    ctx.setFocus("rename")
    return true
  }
  if (key.name === "left" && ctx.focus() === "rename") {
    ctx.setFocus("name")
    return true
  }
  return false
}

/** Enter activates the focused button. Returns true when consumed. */
function routeEnterKey(key: KeyEvent, ctx: EditorKeyContext): boolean {
  if (key.name !== "return") return false
  if (ctx.focus() === "save") {
    ctx.save()
    return true
  }
  if (ctx.focus() === "rename") {
    ctx.rename()
    return true
  }
  if (ctx.focus() === "delete") {
    ctx.requestDelete()
    return true
  }
  return false
}

/** Routes a key to the editor's focused control: Tab cycles (Shift+Tab
 *  belongs to the owning screen, which leaves the editor for the
 *  sidebar), arrows and Enter reach the focused control's neighbors or
 *  action. */
function routeEditorKey(key: KeyEvent, ctx: EditorKeyContext): void {
  if (key.name === "tab") {
    if (key.shift) return
    key.stopPropagation()
    cycleFocus(ctx, 1)
    return
  }
  if (routeArrowKey(key, ctx) || routeEnterKey(key, ctx)) key.stopPropagation()
}

/** What the confirmation dialog's key router reads and triggers. */
interface ConfirmKeyContext {
  choice: () => ConfirmChoice
  setChoice: (choice: ConfirmChoice) => void
  confirm: () => void
  cancel: () => void
}

/** Routes a key while the delete confirmation is open: left/right/Tab
 *  toggle the choice, Enter activates it, Escape cancels. Every key is
 *  consumed, so nothing types into the editor behind the dialog. */
function routeConfirmKey(key: KeyEvent, ctx: ConfirmKeyContext): void {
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

/** The delete confirmation's state and the three ways it closes. Only
 *  `confirm` reports the delete; a cancel returns the keyboard to the
 *  text area. Cancel starts focused, so Enter alone never destroys a
 *  jot. */
interface DeleteConfirmation extends ConfirmKeyContext {
  confirming: () => boolean
  request: () => void
}

function createDeleteConfirmation(
  setFocus: (target: FocusTarget) => void,
  onDeleted: () => void,
): DeleteConfirmation {
  const [confirming, setConfirming] = createSignal(false)
  const [choice, setChoice] = createSignal<ConfirmChoice>("cancel")
  return {
    confirming,
    choice,
    setChoice,
    request: () => {
      setChoice("cancel")
      setConfirming(true)
    },
    cancel: () => {
      setConfirming(false)
      setFocus("content")
    },
    confirm: () => {
      setConfirming(false)
      onDeleted()
    },
  }
}

/** The error line under the action bar; nothing when there is no error. */
const ErrorLine: Component<{ message: string | null }> = (props) => {
  const t = useTheme()
  return (
    <Show when={props.message !== null}>
      <text fg={t().danger}>{props.message}</text>
    </Show>
  )
}

/** What the editor's write actions read and update. */
interface EditorActionInput {
  file: () => JotFile
  name: () => string
  contentArea: () => TextareaRenderable | undefined
  setFocus: (target: FocusTarget) => void
  setError: (message: string | null) => void
  onRenamed: (renamed: RenamedJot, savedContent: string) => void
  onSaved: () => void
}

/** Binds the editor's two write actions to the live renderables:
 *  `save` writes the text area back to the jot's file, `rename` commits
 *  the edited name and renames on disk. */
function createEditorActions(input: EditorActionInput): {
  save: () => void
  rename: () => void
} {
  // What is already on disk; a no-op Save writes nothing, so it can't
  // bump the jot's modified time (and reorder the sidebar).
  let savedText = input.file().content

  const save = (): void => {
    const text = input.contentArea()?.plainText ?? ""
    if (text === savedText) {
      input.setError(null)
      return
    }
    if (!saveJot(input.file().path, text)) {
      input.setError("Could not save file")
      return
    }
    savedText = text
    input.setError(null)
    input.onSaved()
  }

  /** Trim the name, add `.txt` when missing, save the text area, then
   *  rename (never overwriting another). On success the owner swaps in
   *  the renamed jot, remounting the editor from disk; on failure the
   *  draft stays with an error line. */
  const rename = (): void => {
    const file = input.file()
    const finalName = finalizeFileName(input.name())
    if (finalName.length === 0) {
      input.setError("Enter a file name")
      return
    }
    if (finalName === file.name) {
      input.setError(null)
      input.setFocus("content")
      return
    }
    const content = input.contentArea()?.plainText ?? ""
    if (content !== savedText) {
      if (!saveJot(file.path, content)) {
        input.setError("Could not save file")
        return
      }
      savedText = content
      input.onSaved()
    }
    const renamed = renameJot(file.path, finalName)
    if (renamed === null) {
      input.setError("Could not rename file")
      return
    }
    input.setError(null)
    input.onRenamed(renamed, content)
  }

  return { save, rename }
}

/** The open jot's editor, filling the content area: a filename bar with a
 *  Rename button on its right, the text area in the middle, and an action
 *  bar with Save on the left and Delete on the right. The text area is
 *  focused on open; Tab walks the controls, Shift+Tab leaves for the
 *  sidebar, the arrow keys bridge the filename bar and the text area,
 *  Enter commits a rename (or activates Save/Delete), and Save writes the
 *  text back to the jot's file. Delete asks for confirmation in a
 *  centered Yes/Cancel dialog before the file is removed. */
export const Editor: Component<EditorProps> = (props) => {
  // Edits to the name stay local until Rename commits them (and the
  // `.txt` extension) to disk.
  const [editedName, setEditedName] = createSignal<string | null>(null)
  const name = (): string => editedName() ?? props.file.name
  const [focus, setFocus] = createSignal<FocusTarget>("content")
  const [error, setError] = createSignal<string | null>(null)
  let contentArea: TextareaRenderable | undefined
  let nameInput: InputRenderable | undefined

  const { save, rename } = createEditorActions({
    file: () => props.file,
    name,
    contentArea: () => contentArea,
    setFocus,
    setError,
    onRenamed: (renamed, savedContent) =>
      props.onRenamed(renamed, savedContent),
    onSaved: () => props.onSaved(),
  })

  /** Moves the editor's own focus, tells the owner its column is active
   *  again (a click can reach here while the sidebar has it), and runs
   *  the control's action when it has one. */
  const focusControl = (target: FocusTarget, action?: () => void): void => {
    setFocus(target)
    props.onFocusContent()
    action?.()
  }

  const handleDeleted = (): void => props.onDeleted()
  const confirmDelete = createDeleteConfirmation(setFocus, handleDeleted)

  useKeyboard((key) => {
    if (!props.active) return
    if (confirmDelete.confirming()) return routeConfirmKey(key, confirmDelete)
    routeEditorKey(key, {
      focus,
      contentArea: () => contentArea,
      nameInput: () => nameInput,
      setFocus,
      save,
      rename,
      requestDelete: confirmDelete.request,
    })
  })

  return (
    <box flexGrow={1} flexBasis={0} flexDirection="column">
      <FilenameBar
        name={name()}
        focused={props.active && focus() === "name"}
        renameFocused={props.active && focus() === "rename"}
        onInput={(value) => setEditedName(value)}
        onSubmit={rename}
        onFocus={() => focusControl("name")}
        onRename={() => focusControl("rename", rename)}
        inputRef={(el) => (nameInput = el)}
      />

      <JotTextArea
        content={props.file.content}
        focused={props.active && focus() === "content"}
        onFocus={() => focusControl("content")}
        onContentChange={props.onContentChange}
        contentRef={(el) => (contentArea = el)}
      />

      <ActionBar
        saveFocused={
          props.active && !confirmDelete.confirming() && focus() === "save"
        }
        deleteFocused={
          props.active && !confirmDelete.confirming() && focus() === "delete"
        }
        onSave={() => focusControl("save", save)}
        onDelete={() => focusControl("delete", confirmDelete.request)}
      />

      <ErrorLine message={props.error ?? error()} />

      <Show when={confirmDelete.confirming()}>
        <ConfirmDialog
          message={`Delete "${props.file.name}"?`}
          focused={confirmDelete.choice()}
          onYes={confirmDelete.confirm}
          onCancel={confirmDelete.cancel}
        />
      </Show>
    </box>
  )
}
