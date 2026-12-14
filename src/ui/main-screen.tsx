import { useKeyboard } from "@opentui/solid"
import { createSignal, Show } from "solid-js"
import type { Component } from "solid-js"
import { Button } from "./button"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { SetupHomeModal } from "./setup-home-modal"
import { useTheme } from "./theme-provider"
import { Wordmark } from "./wordmark"

/** Placeholder note under the wordmark — the empty state until home
 *  folder detection lands; swap the constant (or pass a prop) then. */
const BODY_NOTE_PLACEHOLDER = "No home folder detected"

/** Main screen skeleton: header, divider, body, divider, footer. */
export const MainScreen: Component = () => {
  const t = useTheme()
  const [setupOpen, setSetupOpen] = createSignal(false)

  // The setup button owns Enter while the modal is closed; the modal
  // takes over the keyboard (its input holds real renderer focus)
  // while it is open, so this stays gated. Opening consumes the key:
  // without stopPropagation the same Enter would reach the input the
  // modal just focused and submit it closed at once.
  useKeyboard((key) => {
    if (setupOpen() || key.name !== "return") return
    key.stopPropagation()
    setSetupOpen(true)
  })

  return (
    <box width="100%" height="100%" flexDirection="column">
      <Header />

      <Divider />
      {/* Body: the area between the dividers — the real jotting UI
          lands here. Today a centered wordmark, the no-home-folder
          empty state, and the focused setup button that opens the
          setup modal. While the modal is open the content steps
          aside: the modal paints no opaque backdrop, so the body
          empties to keep the region behind it clean. */}
      <box
        flexGrow={1}
        flexBasis={0}
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
      >
        <Show when={!setupOpen()}>
          <Wordmark />
          <text marginTop={1} fg={t().muted}>
            {BODY_NOTE_PLACEHOLDER}
          </text>
          <box marginTop={1}>
            <Button
              label="Set up home folder"
              focused={true}
              onPress={() => setSetupOpen(true)}
            />
          </box>
        </Show>
      </box>

      <Divider />

      <Footer />

      <Show when={setupOpen()}>
        <SetupHomeModal onClose={() => setSetupOpen(false)} />
      </Show>
    </box>
  )
}
