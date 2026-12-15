import { useKeyboard } from "@opentui/solid"
import { createSignal, Show } from "solid-js"
import type { Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import { Button } from "./button"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { SetupHomeModal } from "./setup-home-modal"
import { useTheme } from "./theme-provider"
import { Wordmark } from "./wordmark"

/** The empty state's note, shown until a config exists. */
const NO_HOME_FOLDER_NOTE = "No home folder detected"

export interface MainScreenProps {
  /** The loaded config, or null when no home folder is set up yet. */
  config: JotxtConfig | null
  /** Saves a home folder; true when the config was written. */
  onSaveHome: (homeDir: string) => boolean
}

/** Main screen skeleton: header, divider, body, divider, footer. */
export const MainScreen: Component<MainScreenProps> = (props) => {
  const t = useTheme()
  const [setupOpen, setSetupOpen] = createSignal(false)

  // The setup button owns Enter while the modal is closed; the modal
  // takes over the keyboard (its input holds real renderer focus)
  // while it is open, so this stays gated. Opening consumes the key:
  // without stopPropagation the same Enter would reach the input the
  // modal just focused and submit it closed at once. With a config
  // loaded, Enter belongs to the "New file" button instead (a
  // placeholder until the jotting flow lands).
  useKeyboard((key) => {
    if (setupOpen() || key.name !== "return") return
    key.stopPropagation()
    if (props.config === null) setSetupOpen(true)
  })

  return (
    <box width="100%" height="100%" flexDirection="column">
      <Header />

      <Divider />
      {/* Body: the area between the dividers. Unconfigured, it is the
          empty state (wordmark, note, focused setup button); once a
          config exists, the note and setup button give way to the
          focused "New file" button. While the modal is open the note
          and setup button step aside (the wordmark stays behind the
          panel), keeping the region behind the modal clean. */}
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
              <Button label="▤ New file" focused={true} />
            </box>
          }
        >
          <Show when={!setupOpen()}>
            <text marginTop={1} fg={t().muted}>
              {NO_HOME_FOLDER_NOTE}
            </text>
            <box marginTop={1}>
              <Button
                label="Set up home folder"
                focused={true}
                onPress={() => setSetupOpen(true)}
              />
            </box>
          </Show>
        </Show>
      </box>

      <Divider />

      <Footer />

      <Show when={setupOpen()}>
        <SetupHomeModal
          onSubmit={(homeDir) => props.onSaveHome(homeDir)}
          onClose={() => setSetupOpen(false)}
        />
      </Show>
    </box>
  )
}
