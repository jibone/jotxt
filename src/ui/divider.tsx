import type { Component } from "solid-js"

/** Full-width one-row rule between the header and the body, and the body
 *  and the footer. */
export const Divider: Component = () => {
  return (
    <box
      width="100%"
      height={1}
      flexShrink={0}
      border={["bottom"]}
      borderStyle="single"
    />
  )
}
