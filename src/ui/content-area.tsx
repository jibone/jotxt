import { useKeyboard } from "@opentui/solid"
import { Show } from "solid-js"
import type { Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import type { JotFile, JotSummary, RenamedJot } from "../logic/jot"
import { Button } from "./button"
import { ConfigSetup } from "./config-setup"
import { Editor } from "./editor"
import { useTheme } from "./theme-provider"
import { Wordmark } from "./wordmark"

export interface ContentAreaProps {
  /** The loaded config, or null when no config is set up yet. */
  config: JotxtConfig | null
  /** Creates the config for a home folder; true when it was written. */
  onCreateConfig: (homeDir: string) => boolean
  /** Whether this column owns the keyboard (the sidebar is the other
   *  pane). */
  active: boolean
  /** The jot open in the editor, or null when none is. */
  jot: JotFile | null
  /** Workspace error to show under the content (save/open/create). */
  error: string | null
  /** The home folder's jots, newest first: the editor's search bar
   *  filters them. */
  jots: JotSummary[]
  /** Creates and opens a new jot; false when it could not be made. */
  onCreateJot: () => boolean
  /** Opens the jot at `path` from the editor's search bar; true when the
   *  editor now shows it. */
  onOpenJot: (path: string) => boolean
  /** Creates and opens a jot named after the search query; true when it
   *  was made. */
  onCreateNamedJot: (name: string) => boolean
  /** Adopts a committed rename: the new identity plus the content that
   *  was saved just before renaming. */
  onRenamed: (renamed: RenamedJot, savedContent: string) => void
  /** The editor's latest text, reported for autosave on file switches. */
  onContentChange: (content: string) => void
  /** The editor wrote its jot, so the sidebar list should be re-read. */
  onSaved: () => void
  /** The editor's confirmed delete removed the open jot, so close it and
   *  re-read the sidebar list. */
  onDeleted: () => void
  /** The user reached into this column (click, key) while the sidebar
   *  had the keyboard. */
  onFocusContent: () => void
}

/** The body's left column: the wordmark plus one of three states — the
 *  inline config setup form while no config exists, the focused
 *  "New file" button once one does, or the editor for an open jot. */
export const ContentArea: Component<ContentAreaProps> = (props) => {
  const t = useTheme()

  useKeyboard((key) => {
    if (
      key.name === "return" &&
      props.active &&
      props.jot === null &&
      props.config !== null
    ) {
      key.stopPropagation()
      props.onCreateJot()
    }
  })

  return (
    <box flexGrow={1} flexBasis={0} flexDirection="column">
      <Show
        when={props.jot}
        keyed
        fallback={
          <box
            flexGrow={1}
            flexBasis={0}
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
          >
            <Wordmark />
            <Show
              when={props.config === null}
              fallback={
                <box marginTop={1}>
                  <Button
                    label="▤ New file"
                    focused={props.active}
                    onPress={props.onCreateJot}
                  />
                </box>
              }
            >
              <ConfigSetup onCreate={props.onCreateConfig} />
            </Show>
            <Show when={props.error !== null}>
              <text marginTop={1} fg={t().danger}>
                {props.error}
              </text>
            </Show>
          </box>
        }
      >
        {(file: JotFile) => (
          <Editor
            file={file}
            active={props.active}
            error={props.error}
            jots={props.jots}
            onRenamed={props.onRenamed}
            onOpenJot={props.onOpenJot}
            onCreateNamedJot={props.onCreateNamedJot}
            onContentChange={props.onContentChange}
            onSaved={props.onSaved}
            onDeleted={props.onDeleted}
            onFocusContent={props.onFocusContent}
          />
        )}
      </Show>
    </box>
  )
}
