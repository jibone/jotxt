import type { Component } from "solid-js"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { useTheme } from "./theme-provider"

/** Main screen skeleton: header, divider, body, divider, footer. */
export const MainScreen: Component = () => {
  const t = useTheme()
  return (
    <box width="100%" height="100%" flexDirection="column">
      <Header />

      <Divider />
      {/* Body: the area between the dividers — the real jotting UI lands
          here. Today a centered placeholder. */}
      <box
        flexGrow={1}
        flexBasis={0}
        alignItems="center"
        justifyContent="center"
      >
        <text fg={t().fg}>Hello world</text>
      </box>

      <Divider />

      <Footer />
    </box>
  )
}
