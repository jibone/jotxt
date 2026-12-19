import type { Component } from "solid-js"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

/** Which button the confirmation dialog has focused. */
export type ConfirmChoice = "yes" | "cancel"

export interface ConfirmDialogProps {
  /** The question shown above the buttons, e.g. `Delete "note.txt"?`. */
  message: string
  /** The button painted focused; Enter activates it. */
  focused: ConfirmChoice
  onYes: () => void
  onCancel: () => void
}

/** A centered confirmation box over the whole content area: the message
 *  and the Yes/Cancel pair. It is presentational like `Button` — the
 *  owning screen routes the keys (left/right/Tab toggle the choice,
 *  Enter activates it, Escape cancels) and decides what Yes means. The
 *  overlay spans its parent so mouse clicks land on it instead of the
 *  controls behind the dialog. */
export const ConfirmDialog: Component<ConfirmDialogProps> = (props) => {
  const t = useTheme()

  return (
    <box
      position="absolute"
      top={0}
      left={0}
      width="100%"
      height="100%"
      zIndex={10}
      alignItems="center"
      justifyContent="center"
    >
      <box
        flexDirection="column"
        alignItems="center"
        border
        borderStyle="rounded"
        borderColor={t().danger}
        backgroundColor={t().surface}
        paddingX={2}
        paddingY={1}
      >
        <text fg={t().fg}>{props.message}</text>
        <box flexDirection="row" marginTop={1}>
          <Button
            label="Yes"
            variant="danger"
            focused={props.focused === "yes"}
            onPress={props.onYes}
          />
          <box marginLeft={2} />
          <Button
            label="Cancel"
            focused={props.focused === "cancel"}
            onPress={props.onCancel}
          />
        </box>
      </box>
    </box>
  )
}
