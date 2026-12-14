import type { Component } from "solid-js"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { useTheme } from "./theme-provider"
import { Wordmark } from "./wordmark"

/** Placeholder note under the wordmark — the future spot for version or
 *  updates info; swap the constant (or pass a prop) when it lands. */
const BODY_NOTE_PLACEHOLDER = "Body note"

/** Main screen skeleton: header, divider, body, divider, footer. */
export const MainScreen: Component = () => {
  const t = useTheme()
  return (
    <box width="100%" height="100%" flexDirection="column">
      <Header />

      <Divider />
      {/* Body: the area between the dividers — the real jotting UI lands
          here. Today a centered wordmark and note, both placeholders. */}
      <box
        flexGrow={1}
        flexBasis={0}
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
      >
        <Wordmark />
        <text marginTop={1} fg={t().muted}>
          {BODY_NOTE_PLACEHOLDER}
        </text>
      </box>

      <Divider />

      <Footer />
    </box>
  )
}
