import type { Component } from "solid-js"
import { MainScreen } from "./main-screen"
import { ThemeProvider } from "./theme-provider"

/** Top-level shell: one view today; routing between views grows here. */
export const App: Component = () => {
  return (
    <ThemeProvider>
      <MainScreen />
    </ThemeProvider>
  )
}
