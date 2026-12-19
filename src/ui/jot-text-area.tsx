import type { TextareaRenderable } from "@opentui/core"
import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

export interface JotTextAreaProps {
  content: string
  focused: boolean
  onFocus: () => void
  /** The area's latest text, reported on every edit for autosave. */
  onContentChange: (content: string) => void
  contentRef: (area: TextareaRenderable) => void
}

/** The jot itself: the multiline plain-text editor filling the middle. */
export const JotTextArea: Component<JotTextAreaProps> = (props) => {
  const t = useTheme()
  let area: TextareaRenderable | undefined

  return (
    <box
      flexGrow={1}
      flexBasis={0}
      border
      borderStyle="rounded"
      borderColor={t().surface}
      paddingX={1}
    >
      <textarea
        ref={(el) => {
          area = el
          props.contentRef(el)
        }}
        width="100%"
        height="100%"
        initialValue={props.content}
        focused={props.focused}
        wrapMode="word"
        textColor={t().fg}
        focusedTextColor={t().fg}
        backgroundColor={t().bg}
        focusedBackgroundColor={t().bg}
        cursorColor={t().cursor}
        onMouseDown={() => props.onFocus()}
        onContentChange={() => {
          if (area !== undefined) props.onContentChange(area.plainText)
        }}
      />
    </box>
  )
}
