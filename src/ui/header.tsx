import type { Component } from "solid-js"
import { versionLabel } from "../logic/version"
import { useTheme } from "./theme-provider"

/** Placeholder text for the right section until real content lands. */
const HEADER_RIGHT_PLACEHOLDER = "."

export interface HeaderProps {
  /** Right section: right-aligned text. Defaults to the placeholder. */
  right?: string
}

/** Top strip of a screen: the app name with its version badge, and a
 *  right section of text. */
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
        jotxt
      </text>
      <text flexShrink={0} wrapMode="none" fg={t().muted}>
        {` (${versionLabel()})`}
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
