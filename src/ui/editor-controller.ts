import type { InputRenderable, TextareaRenderable } from "@opentui/core"
import { useKeyboard } from "@opentui/solid"
import { createSignal } from "solid-js"
import type { Accessor } from "solid-js"
import type { JotFile, RenamedJot } from "../logic/jot"
import { finalizeFileName, renameJot, saveJot } from "../logic/jot"
import type { ConfirmChoice } from "./confirm-dialog"
import type { EditorProps } from "./editor"
import type { ConfirmKeyContext, FocusTarget } from "./editor-keys"
import { routeConfirmKey, routeEditorKey } from "./editor-keys"
import type { FileSearchState } from "./file-search"
import { createFileSearch } from "./file-search"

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

/** What the editor's write actions read and update. */
interface EditorActionInput {
  file: () => JotFile
  name: () => string
  contentArea: () => TextareaRenderable | undefined
  setFocus: (target: FocusTarget) => void
  setError: (message: string | null) => void
  cancelRename: () => void
  onRenamed: (renamed: RenamedJot, savedContent: string) => void
  onSaved: () => void
}

/** Binds the editor's two write actions to the live renderables: `save`
 *  writes the text area back to the jot's file, `commitRename` validates
 *  the rename draft and renames on disk. */
function createEditorActions(input: EditorActionInput): {
  save: () => void
  commitRename: () => void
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

  /** Saves the text area, then renames (never overwriting another). On
   *  success the owner swaps in the renamed jot, remounting the editor
   *  from disk; on failure the draft stays with an error line. */
  const rename = (): void => {
    const file = input.file()
    const finalName = finalizeFileName(input.name())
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

  /** Commits the rename form unless it is empty (keeps the form with an
   *  error) or a no-op (returns to the search). Focus returns to the
   *  input when the rename does not go through, so the draft stays
   *  editable. */
  const commitRename = (): void => {
    const finalName = finalizeFileName(input.name())
    if (finalName.length === 0) {
      input.setError("Enter a file name")
      input.setFocus("rename-input")
      return
    }
    if (finalName === input.file().name) {
      input.cancelRename()
      return
    }
    rename()
    input.setFocus("rename-input")
  }

  return { save, commitRename }
}

/** What the editor's component needs from its controller. */
export interface EditorController {
  focus: Accessor<FocusTarget>
  error: Accessor<string | null>
  search: FileSearchState
  save: () => void
  commitRename: () => void
  /** Moves the editor's focus, activates its column, and runs the
   *  control's action. */
  focusControl: (target: FocusTarget, action?: () => void) => void
  confirmDelete: DeleteConfirmation
  contentAreaRef: (area: TextareaRenderable) => void
  searchInputRef: (input: InputRenderable) => void
}

/** Wires the editor's state together: the filename bar's search and
 *  rename state, the two write actions, the keyboard's focus target, and
 *  the delete confirmation. The key router is registered here, so the
 *  component below only renders. */
export function createEditorController(props: EditorProps): EditorController {
  const [focus, setFocus] = createSignal<FocusTarget>("content")
  const [error, setError] = createSignal<string | null>(null)
  let contentArea: TextareaRenderable | undefined
  let searchInput: InputRenderable | undefined

  const search = createFileSearch({
    jots: () => props.jots,
    fileName: () => props.file.name,
    openJot: props.onOpenJot,
    createNamedJot: props.onCreateNamedJot,
    setFocus,
    setError,
  })

  /** Moves the focus, tells the owner its column is active again (a
   *  click can reach here while the sidebar has it), and runs the
   *  control's action. A click outside the rename form leaves it,
   *  dropping the draft like Cancel. */
  const focusControl = (target: FocusTarget, action?: () => void): void => {
    if (search.mode() === "rename" && target === "content")
      search.cancelRename()
    setFocus(target)
    props.onFocusContent()
    action?.()
  }

  const { save, commitRename } = createEditorActions({
    file: () => props.file,
    name: search.renameDraft,
    contentArea: () => contentArea,
    setFocus,
    setError,
    cancelRename: search.cancelRename,
    onRenamed: props.onRenamed,
    onSaved: props.onSaved,
  })

  const confirmDelete = createDeleteConfirmation(setFocus, props.onDeleted)

  useKeyboard((key) => {
    if (!props.active) return
    if (confirmDelete.confirming()) return routeConfirmKey(key, confirmDelete)
    routeEditorKey(key, {
      mode: search.mode,
      focus,
      setFocus,
      contentArea: () => contentArea,
      searchInput: () => searchInput,
      matches: search.matches,
      moveHighlight: search.moveHighlight,
      openHighlighted: search.openHighlighted,
      createFromQuery: search.createFromQuery,
      runAction: search.runAction,
      enterRename: search.enterRename,
      commitRename,
      cancelRename: search.cancelRename,
      clearQuery: search.clearQuery,
      save,
      requestDelete: confirmDelete.request,
    })
  })

  return {
    focus,
    error,
    search,
    save,
    commitRename,
    focusControl,
    confirmDelete,
    contentAreaRef: (area) => (contentArea = area),
    searchInputRef: (input) => (searchInput = input),
  }
}
