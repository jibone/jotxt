import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

/** Placeholder texts — swap these (or pass props) when real content lands. */
const FOOTER_LEFT_PLACEHOLDER = "."
/** Keyboard hints for the right section. Static for now; the hints can
 *  become pane-specific (editor, sidebar, dialog) later. */
export const FOOTER_SHORTCUTS = "ctrl+c for exit · shift+tab for sidebar"

export interface FooterProps {
  /** Left section: left-aligned text. Defaults to the placeholder. */
  left?: string
  /** Right section: right-aligned text. Defaults to the placeholder. */
  right?: string
}

/** Bottom strip of a screen: a left section and a right section of text. */
export const Footer: Component<FooterProps> = (props) => {
  const t = useTheme()
  return (
    <box
      width="100%"
      height={1}
      flexShrink={0}
      flexDirection="row"
      paddingLeft={1}
      paddingRight={1}
    >
      <text flexShrink={0} wrapMode="none" fg={t().muted}>
        {props.left ?? FOOTER_LEFT_PLACEHOLDER}
      </text>
      <text
        flexGrow={1}
        flexBasis={0}
        flexShrink={0}
        wrapMode="none"
        textAlign="right"
        fg={t().muted}
      >
        {props.right ?? FOOTER_SHORTCUTS}
      </text>
    </box>
  )
}
