import { Show } from "solid-js"
import type { Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import { Button } from "./button"
import { ConfigSetup } from "./config-setup"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { Wordmark } from "./wordmark"

export interface MainScreenProps {
  /** The loaded config, or null when no config is set up yet. */
  config: JotxtConfig | null
  /** Creates the config for a home folder; true when it was written. */
  onCreateConfig: (homeDir: string) => boolean
}

/** Main screen skeleton: header, divider, body, divider, footer. */
export const MainScreen: Component<MainScreenProps> = (props) => {
  return (
    <box width="100%" height="100%" flexDirection="column">
      <Header />

      <Divider />
      {/* Body: the area between the dividers. Without a config it is
          the inline setup form under the wordmark; once a config
          exists, the form gives way to the focused "New file" button. */}
      <box
        flexGrow={1}
        flexBasis={0}
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
      >
        <Wordmark />
        <Show
          when={props.config === null}
          fallback={
            <box marginTop={1}>
              <Button label="▤ New file" focused={true} />
            </box>
          }
        >
          <ConfigSetup onCreate={props.onCreateConfig} />
        </Show>
      </box>

      <Divider />

      <Footer />
    </box>
  )
}
