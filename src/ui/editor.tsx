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
import { Button } from "./button"
import { FilenameBar } from "./filename-bar"
import { useTheme } from "./theme-provider"

export interface EditorProps {
  /** The open jot: its path, display name, and loaded contents. */
  file: JotFile
  /** Adopts a committed rename: the new identity plus the content that
   *  was saved just before renaming. The owner swaps the jot, which
   *  remounts the editor from the renamed file. */
  onRenamed: (renamed: RenamedJot, savedContent: string) => void
}

/** Controls that can own the keyboard, in Tab order. */
const FOCUS_ORDER = ["name", "rename", "content", "save", "delete"] as const
type FocusTarget = (typeof FOCUS_ORDER)[number]

interface ActionBarProps {
  saveFocused: boolean
  deleteFocused: boolean
  onSave: () => void
  onDelete: () => void
}

/** Bottom bar: Save on the left, Delete on the right. */
const ActionBar: Component<ActionBarProps> = (props) => {
  return (
    <box
      marginTop={1}
      width="100%"
      flexDirection="row"
      justifyContent="space-between"
    >
      <Button label="Save" focused={props.saveFocused} onPress={props.onSave} />
      <Button
        label="Delete"
        focused={props.deleteFocused}
        onPress={props.onDelete}
      />
    </box>
  )
}

interface JotTextAreaProps {
  content: string
  focused: boolean
  onFocus: () => void
  contentRef: (area: TextareaRenderable) => void
}

/** The jot itself: the multiline plain-text editor filling the middle. */
const JotTextArea: Component<JotTextAreaProps> = (props) => {
  const t = useTheme()
  return (
    <box
      flexGrow={1}
      flexBasis={0}
      border
      borderStyle="rounded"
      borderColor={t().surface}
      paddingX={1}
    >
      <textarea
        ref={(el) => props.contentRef(el)}
        width="100%"
        height="100%"
        initialValue={props.content}
        focused={props.focused}
        wrapMode="word"
        textColor={t().fg}
        focusedTextColor={t().fg}
        backgroundColor={t().bg}
        focusedBackgroundColor={t().bg}
        cursorColor={t().cursor}
        onMouseDown={() => props.onFocus()}
      />
    </box>
  )
}

/** What the key router reads from the editor: the focused control, the
 *  two text renderables, and the actions it can trigger. */
interface EditorKeyContext {
  focus: () => FocusTarget
  contentArea: () => TextareaRenderable | undefined
  nameInput: () => InputRenderable | undefined
  setFocus: (target: FocusTarget) => void
  save: () => void
  rename: () => void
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
  return false
}

/** Routes a key to the editor's focused control: Tab cycles, arrows and
 *  Enter reach the focused control's neighbors or action. */
function routeEditorKey(key: KeyEvent, ctx: EditorKeyContext): void {
  if (key.name === "tab") {
    key.stopPropagation()
    cycleFocus(ctx, key.shift ? -1 : 1)
    return
  }
  if (routeArrowKey(key, ctx) || routeEnterKey(key, ctx)) key.stopPropagation()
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

/** The open jot's editor, filling the content area: a filename bar with a
 *  Rename button on its right, the text area in the middle, and an action
 *  bar with Save on the left and Delete on the right. The text area is
 *  focused on open; Tab and Shift+Tab walk the controls, the arrow keys
 *  bridge the filename bar and the text area, Enter commits a rename (or
 *  activates Save), and Save writes the text back to the jot's file.
 *  Delete is a layout placeholder for now. */
export const Editor: Component<EditorProps> = (props) => {
  // Edits to the name stay local until Rename commits them (and the
  // `.txt` extension) to disk.
  const [editedName, setEditedName] = createSignal<string | null>(null)
  const name = (): string => editedName() ?? props.file.name
  const [focus, setFocus] = createSignal<FocusTarget>("content")
  const [error, setError] = createSignal<string | null>(null)
  let contentArea: TextareaRenderable | undefined
  let nameInput: InputRenderable | undefined

  /** Write the text area's text back to the open jot's file. */
  const save = (): void => {
    const saved = saveJot(props.file.path, contentArea?.plainText ?? "")
    setError(saved ? null : "Could not save file")
  }

  /** Commit the edited name: trim it, add `.txt` when missing, save the
   *  text area's contents, then rename the file on disk (never
   *  overwriting another). On success the owner swaps in the renamed
   *  jot, remounting the editor from disk; on failure the draft stays
   *  with an error line. */
  const rename = (): void => {
    const finalName = finalizeFileName(name())
    if (finalName.length === 0) {
      setError("Enter a file name")
      return
    }
    if (finalName === props.file.name) {
      setError(null)
      setFocus("content")
      return
    }
    const content = contentArea?.plainText ?? ""
    if (!saveJot(props.file.path, content)) {
      setError("Could not save file")
      return
    }
    const renamed = renameJot(props.file.path, finalName)
    if (renamed === null) {
      setError("Could not rename file")
      return
    }
    setError(null)
    props.onRenamed(renamed, content)
  }

  useKeyboard((key) => {
    routeEditorKey(key, {
      focus,
      contentArea: () => contentArea,
      nameInput: () => nameInput,
      setFocus,
      save,
      rename,
    })
  })

  return (
    <box flexGrow={1} flexBasis={0} flexDirection="column">
      <FilenameBar
        name={name()}
        focused={focus() === "name"}
        renameFocused={focus() === "rename"}
        onInput={(value) => setEditedName(value)}
        onSubmit={rename}
        onFocus={() => setFocus("name")}
        onRename={() => {
          setFocus("rename")
          rename()
        }}
        inputRef={(el) => (nameInput = el)}
      />

      <JotTextArea
        content={props.file.content}
        focused={focus() === "content"}
        onFocus={() => setFocus("content")}
        contentRef={(el) => (contentArea = el)}
      />

      <ActionBar
        saveFocused={focus() === "save"}
        deleteFocused={focus() === "delete"}
        onSave={() => {
          setFocus("save")
          save()
        }}
        onDelete={() => setFocus("delete")}
      />

      <ErrorLine message={error()} />
    </box>
  )
}
