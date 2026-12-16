import type { InputRenderable } from "@opentui/core"
import type { Component } from "solid-js"
import { sanitizeFileName } from "../logic/jot"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

export interface FilenameBarProps {
  name: string
  focused: boolean
  renameFocused: boolean
  onInput: (value: string) => void
  onSubmit: () => void
  onFocus: () => void
  onRename: () => void
  /** Hands the input renderable to the owner, which routes arrow keys by
   *  the cursor position (e.g. right at the end reaches Rename). */
  inputRef?: (input: InputRenderable) => void
}

/** The editor's top bar: the editable filename filling the row, Rename at
 *  its right. Typed text is sanitized into a safe file name (whitespace
 *  becomes a dash, path separators and other unsafe characters vanish).
 *  The border highlights with the `primary` token while either control
 *  owns the keyboard, signalling that the filename is being edited, and
 *  stays `surface` otherwise. */
export const FilenameBar: Component<FilenameBarProps> = (props) => {
  const t = useTheme()
  let input: InputRenderable | undefined
  return (
    <box
      width="100%"
      flexDirection="row"
      alignItems="center"
      border
      borderStyle="rounded"
      borderColor={
        props.focused || props.renameFocused ? t().primary : t().surface
      }
    >
      <box
        flexGrow={1}
        flexBasis={0}
        paddingX={1}
        backgroundColor={t().fg}
        onMouseDown={() => props.onFocus()}
      >
        <input
          ref={(el) => {
            input = el
            props.inputRef?.(el)
          }}
          width="100%"
          value={props.name}
          focused={props.focused}
          textColor={t().fg}
          focusedTextColor={t().fg}
          cursorColor={t().cursor}
          onInput={(value) => {
            const clean = sanitizeFileName(value)
            // The controlled value prop can't force a repaint when the
            // sanitized text equals the previous name, so reset the
            // renderable itself to drop the rejected character.
            if (clean !== value && input !== undefined) input.value = clean
            props.onInput(clean)
          }}
          onSubmit={() => props.onSubmit()}
        />
      </box>
      <box marginLeft={1}>
        <Button
          label="Rename"
          focused={props.renameFocused}
          onPress={props.onRename}
        />
      </box>
    </box>
  )
}
