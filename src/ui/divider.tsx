import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

/** Full-width one-row rule between the header and the body, and the body
 *  and the footer. */
export const Divider: Component = () => {
  const t = useTheme()
  return (
    <box
      width="100%"
      height={1}
      flexShrink={0}
      border={["bottom"]}
      borderStyle="single"
      borderColor={t().border}
    />
  )
}
