import { useKeyboard } from "@opentui/solid"
import { createSignal, Show } from "solid-js"
import type { Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import { createJot, readJot } from "../logic/jot"
import type { JotFile, RenamedJot } from "../logic/jot"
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
}

/** The body's right column: the wordmark plus one of three states — the
 *  inline config setup form while no config exists, the focused
 *  "New file" button once one does, or the editor for an open jot. */
export const ContentArea: Component<ContentAreaProps> = (props) => {
  const t = useTheme()
  const [jot, setJot] = createSignal<JotFile | null>(null)
  const [error, setError] = createSignal<string | null>(null)

  /** Creates an untitled jot in the home folder and opens it; a failure
   *  keeps the button state and shows an error line. */
  const openNewJot = (): void => {
    if (props.config === null) return
    const created = createJot(props.config.home_dir)
    if (created === null) {
      setError("Could not create file")
      return
    }
    setError(null)
    setJot(created)
  }

  useKeyboard((key) => {
    if (key.name === "return" && jot() === null && props.config !== null) {
      key.stopPropagation()
      openNewJot()
    }
  })

  /** Reloads a just-renamed jot from disk and swaps it in; the keyed
   *  Show then remounts the editor from the fresh file. */
  const adoptRenamed = (renamed: RenamedJot, savedContent: string): void => {
    const reloaded = readJot(renamed.path)
    setJot({
      path: renamed.path,
      name: renamed.name,
      content: reloaded?.content ?? savedContent,
    })
  }

  return (
    <box flexGrow={1} flexBasis={0} flexDirection="column">
      <Show
        when={jot()}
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
                    focused={true}
                    onPress={openNewJot}
                  />
                </box>
              }
            >
              <ConfigSetup onCreate={props.onCreateConfig} />
            </Show>
            <Show when={error() !== null}>
              <text marginTop={1} fg={t().danger}>
                {error()}
              </text>
            </Show>
          </box>
        }
      >
        {(file: JotFile) => <Editor file={file} onRenamed={adoptRenamed} />}
      </Show>
    </box>
  )
}
