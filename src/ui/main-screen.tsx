import type { Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import { ContentArea } from "./content-area"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { Sidebar } from "./sidebar"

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
      {/* Body: the area between the dividers, split into the sidebar
          column and the content column. */}
      <box flexGrow={1} flexBasis={0} flexDirection="row">
        <Sidebar />
        <ContentArea
          config={props.config}
          onCreateConfig={props.onCreateConfig}
        />
      </box>

      <Divider />

      <Footer />
    </box>
  )
}
