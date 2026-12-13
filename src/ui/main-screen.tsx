import type { Component } from "solid-js"

/** Placeholder main screen: a centered hello until the real jotting UI lands. */
export const MainScreen: Component = () => {
  return (
    <box width="100%" height="100%" alignItems="center" justifyContent="center">
      <text>Hello world</text>
    </box>
  )
}
