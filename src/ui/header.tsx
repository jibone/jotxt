import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

/** Placeholder texts — swap these (or pass props) when real content lands. */
const HEADER_LEFT_PLACEHOLDER = "Header left"
const HEADER_RIGHT_PLACEHOLDER = "Header right"

export interface HeaderProps {
  /** Left section: left-aligned text. Defaults to the placeholder. */
  left?: string
  /** Right section: right-aligned text. Defaults to the placeholder. */
  right?: string
}

/** Top strip of a screen: a left section and a right section of text. */
export const Header: Component<HeaderProps> = (props) => {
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
      <text flexShrink={0} wrapMode="none" fg={t().primary}>
        {props.left ?? HEADER_LEFT_PLACEHOLDER}
      </text>
      <text
        flexGrow={1}
        flexBasis={0}
        flexShrink={0}
        wrapMode="none"
        textAlign="right"
        fg={t().muted}
      >
        {props.right ?? HEADER_RIGHT_PLACEHOLDER}
      </text>
    </box>
  )
}
