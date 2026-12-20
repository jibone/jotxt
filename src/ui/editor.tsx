import { Show } from "solid-js"
import type { Component } from "solid-js"
import type { JotFile, JotSummary, RenamedJot } from "../logic/jot"
import { ActionBar } from "./action-bar"
import { ConfirmDialog } from "./confirm-dialog"
import { createEditorController } from "./editor-controller"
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
  /** The home folder's jots, newest first: the search bar filters them. */
  jots: JotSummary[]
  /** Adopts a committed rename: the new identity plus the content that
   *  was saved just before renaming. The owner swaps the jot, which
   *  remounts the editor from the renamed file. */
  onRenamed: (renamed: RenamedJot, savedContent: string) => void
  /** Opens the jot at `path` from the search bar; true when the editor
   *  now shows it. */
  onOpenJot: (path: string) => boolean
  /** Creates and opens a jot named after the search query; true when it
   *  was made. */
  onCreateNamedJot: (name: string) => boolean
  /** The text area's latest text, reported for autosave on switches. */
  onContentChange: (content: string) => void
  /** A write reached the file, so the owner can re-read the list (the
   *  saved jot moves to the top of the modified-time order). */
  onSaved: () => void
  /** A click or key reached into the editor while the sidebar had the
   *  keyboard. */
  onFocusContent: () => void
  /** The confirmed delete removed the open jot's file, so the owner
   *  should close it, open the next most recent jot, and re-read the
   *  sidebar list. */
  onDeleted: () => void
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

/** The open jot's editor, filling the content area: a filename bar on
 *  top, the text area in the middle, and an action bar with Save on the
 *  left and Delete on the right. The bar searches the home folder's jots
 *  as you type (Enter opens the highlighted match, an unmatched name can
 *  be created) and its Rename button flips it into a rename form with
 *  Save/Cancel. The text area is focused on open; Tab walks the controls,
 *  Shift+Tab leaves for the sidebar while searching, the arrow keys
 *  bridge the bar and the text area, and Delete asks for confirmation in
 *  a centered Yes/Cancel dialog before the file is removed. The
 *  controller owns the state and the key routing; this component lays it
 *  out. */
export const Editor: Component<EditorProps> = (props) => {
  const editor = createEditorController(props)
  const search = editor.search

  return (
    <box flexGrow={1} flexBasis={0} flexDirection="column">
      <FilenameBar
        mode={search.mode()}
        name={
          search.mode() === "rename" ? search.renameDraft() : props.file.name
        }
        query={search.query()}
        matches={search.matches()}
        highlighted={search.highlighted()}
        actionLabel={search.actionLabel()}
        searchFocused={props.active && editor.focus() === "search"}
        actionFocused={props.active && editor.focus() === "action"}
        renameInputFocused={props.active && editor.focus() === "rename-input"}
        renameSaveFocused={props.active && editor.focus() === "rename-save"}
        renameCancelFocused={props.active && editor.focus() === "rename-cancel"}
        onQueryChange={search.changeQuery}
        onOpenMatch={search.openMatch}
        onAction={() => editor.focusControl("action", search.runAction)}
        onSearchFocus={() => editor.focusControl("search")}
        onRenameInputFocus={() => editor.focusControl("rename-input")}
        onRenameDraft={search.setRenameDraft}
        onRenameSave={() =>
          editor.focusControl("rename-save", editor.commitRename)
        }
        onRenameCancel={search.cancelRename}
        searchInputRef={editor.searchInputRef}
      />

      <JotTextArea
        content={props.file.content}
        focused={props.active && editor.focus() === "content"}
        onFocus={() => editor.focusControl("content")}
        onContentChange={props.onContentChange}
        contentRef={editor.contentAreaRef}
      />

      <ActionBar
        saveFocused={
          props.active &&
          !editor.confirmDelete.confirming() &&
          editor.focus() === "save"
        }
        deleteFocused={
          props.active &&
          !editor.confirmDelete.confirming() &&
          editor.focus() === "delete"
        }
        onSave={() => editor.focusControl("save", editor.save)}
        onDelete={() =>
          editor.focusControl("delete", editor.confirmDelete.request)
        }
      />

      <ErrorLine message={props.error ?? editor.error()} />

      <Show when={editor.confirmDelete.confirming()}>
        <ConfirmDialog
          message={`Delete "${props.file.name}"?`}
          focused={editor.confirmDelete.choice()}
          onYes={editor.confirmDelete.confirm}
          onCancel={editor.confirmDelete.cancel}
        />
      </Show>
    </box>
  )
}
