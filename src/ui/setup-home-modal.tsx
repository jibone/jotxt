import { useKeyboard, useTerminalDimensions } from "@opentui/solid"
import type { Component } from "solid-js"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

export interface SetupHomeModalProps {
  /** Closes the modal. */
  onClose: () => void
}

/** Modal width, inner padding and border included. */
const MODAL_WIDTH = 48
/** border 2 + padding 2 + field label 1 + input field 2 (a gap and
 *  its row) + submit button 2 (a gap and its row) — the exact rows
 *  the modal paints, so the centering math below stays honest. The
 *  header costs no row: it rides the top border as the box title. */
const MODAL_HEIGHT = 9

/** The path the input starts with — jotxt's default home folder
 *  location, editable in the input. */
const DEFAULT_HOME = "~/jotxt"

/** "Set up home folder" modal: shown when jotxt detects no home
 *  folder. A centered panel on the `surface` token with its header
 *  as the border title, an editable path input (prefilled with the
 *  default), and a submit button. Esc closes; Enter in the input
 *  submits. The submit action is a placeholder for now — it only
 *  closes the modal; the real home-folder setup lands here later. */
export const SetupHomeModal: Component<SetupHomeModalProps> = (props) => {
  const t = useTheme()
  const dimensions = useTerminalDimensions()

  useKeyboard((key) => {
    if (key.name === "escape") props.onClose()
  })

  // Placeholder submit: the real home-folder setup (reading the
  // path from the input's submit event) lands here later.
  const submit = (): void => {
    props.onClose()
  }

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
        <text>Your notes location</text>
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
          value={DEFAULT_HOME}
          focused={true}
          onSubmit={() => submit()}
        />
      </box>
      <box marginTop={1}>
        {/* The modal's primary action, in the focused look. */}
        <Button label="Submit" focused={true} onPress={() => submit()} />
      </box>
    </box>
  )
}
