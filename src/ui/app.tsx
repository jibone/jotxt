import { createSignal } from "solid-js"
import type { Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import { readConfig, saveConfig } from "../logic/config"
import { MainScreen } from "./main-screen"
import { ThemeProvider } from "./theme-provider"

/** Top-level shell: loads the app config once at startup and owns it
 *  for the rest of the session; routing between views grows here. */
export const App: Component = () => {
  const [config, setConfig] = createSignal<JotxtConfig | null>(readConfig())

  /** Persists a home folder and adopts it; true when it was written.
   *  On failure the setup form stays visible. */
  const createConfig = (homeDir: string): boolean => {
    const next: JotxtConfig = { home_dir: homeDir.trim() }
    if (next.home_dir.length === 0 || !saveConfig(next)) return false
    setConfig(next)
    return true
  }

  return (
    <ThemeProvider>
      <MainScreen config={config()} onCreateConfig={createConfig} />
    </ThemeProvider>
  )
}
