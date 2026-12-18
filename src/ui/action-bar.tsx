import type { Component } from "solid-js"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

export interface ActionBarProps {
  saveFocused: boolean
  deleteFocused: boolean
  onSave: () => void
  onDelete: () => void
}

/** Bottom bar in a rounded border: Save on the left, Delete on the right. */
export const ActionBar: Component<ActionBarProps> = (props) => {
  const t = useTheme()

  return (
    <box
      width="100%"
      flexDirection="row"
      justifyContent="space-between"
      border
      borderStyle="rounded"
      borderColor={t().surface}
      paddingX={1}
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
