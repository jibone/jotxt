import { useKeyboard, useTerminalDimensions } from "@opentui/solid"
import { createSignal } from "solid-js"
import type { Component } from "solid-js"
import { DEFAULT_CONFIG } from "../logic/config"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

export interface SetupHomeModalProps {
  /** Saves the home folder; true when the config was written. On
   *  success the modal closes itself, on failure it stays open. */
  onSubmit: (homeDir: string) => boolean
  /** Closes the modal. */
  onClose: () => void
}

/** Modal width, inner padding and border included. */
const MODAL_WIDTH = 48
const MODAL_HEIGHT = 10

/** "Set up home folder" modal: shown when jotxt detects no home
 *  folder. A centered panel on the `surface` token with its header
 *  as the border title, an editable path input (prefilled with the
 *  default), and a submit button. Esc closes; Enter in the input
 *  submits. A successful submit writes the config and closes; a
 *  failed one keeps the modal open with an error line. */
export const SetupHomeModal: Component<SetupHomeModalProps> = (props) => {
  const t = useTheme()
  const dimensions = useTerminalDimensions()
  const [homeDir, setHomeDir] = createSignal(DEFAULT_CONFIG.home_dir)
  const [error, setError] = createSignal<string | null>(null)

  useKeyboard((key) => {
    if (key.name === "escape") props.onClose()
  })

  const submit = (): void => {
    const value = homeDir().trim()
    if (value.length === 0) {
      setError("Enter a folder path")
      return
    }
    if (props.onSubmit(value)) {
      props.onClose()
    } else {
      setError("Could not save config")
    }
  }

  // Center the modal...
  const top = (): number =>
    Math.max(0, Math.floor((dimensions().height - MODAL_HEIGHT) / 2))
  const left = (): number =>
    Math.max(0, Math.floor((dimensions().width - MODAL_WIDTH) / 2))

  return (
    <box
      position="absolute"
      top={top()}
      left={left()}
      width={MODAL_WIDTH}
      height={MODAL_HEIGHT}
      border={true}
      borderStyle="single"
      borderColor={t().primary}
      backgroundColor={t().surface}
      title="Set up home folder"
      titleAlignment="left"
      titleColor={t().primary}
      flexDirection="column"
      alignItems="center"
      paddingTop={1}
      paddingBottom={1}
      paddingLeft={1}
      paddingRight={1}
    >
      <box width="100%">
        <text>Your jotxt notes home folder:</text>
      </box>

      <box
        width="100%"
        boxSizing="border-box"
        paddingX={1}
        marginTop={1}
        backgroundColor={t().muted}
      >
        <input
          width="100%"
          value={DEFAULT_CONFIG.home_dir}
          focused={true}
          onInput={(value) => {
            setHomeDir(value)
            setError(null)
          }}
          onSubmit={() => submit()}
        />
      </box>

      <box marginTop={1}>
        {/* The modal's primary action, in the focused look. */}
        <Button label="Submit" focused={true} onPress={() => submit()} />
      </box>

      <box width="100%" height={1}>
        <text fg={t().danger}>{error() ?? ""}</text>
      </box>
    </box>
  )
}
