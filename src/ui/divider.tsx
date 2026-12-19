import type { ColorInput } from "@opentui/core"
import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

export interface DividerProps {
  /** The rule's color; defaults to the theme's `border` token. */
  borderColor?: ColorInput
}

/** Full-width one-row rule between the header and the body, and the body
 *  and the footer; also separates entries inside panels such as the
 *  sidebar. */
export const Divider: Component<DividerProps> = (props) => {
  const t = useTheme()

  return (
    <box
      width="100%"
      height={1}
      flexShrink={0}
      border={["bottom"]}
      borderStyle="single"
      borderColor={props.borderColor ?? t().border}
    />
  )
}
