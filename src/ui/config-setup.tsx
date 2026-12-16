import { useKeyboard } from "@opentui/solid"
import { createSignal, Show } from "solid-js"
import type { Component } from "solid-js"
import { DEFAULT_CONFIG } from "../logic/config"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

export interface ConfigSetupProps {
  /** Creates the config for a home folder; true when it was written. */
  onCreate: (homeDir: string) => boolean
}

/** The unconfigured body's note, shown under the wordmark. */
const NO_CONFIG_NOTE = "No config detected"

/** Where the config file lives, shown under the form. */
const CONFIG_PATH_HINT = "jotxt config is at ~/.config/jotxt/config.json"

/** Width of the editable path field, padding included. */
const INPUT_WIDTH = 40

/** Which control owns the keyboard: the path input or the button. */
type FocusTarget = "input" | "button"

/** Inline first-run setup: the body's content while no valid config
 *  exists. A note under the wordmark, a `home_dir` field row
 *  (prefilled with the default), a create button, and the config path
 *  hint. Tab or the up/down arrows move focus between the input and
 *  the button; Enter in either submits. A successful create is adopted
 *  by the parent and this form goes away; a failed one shows an error
 *  line. */
export const ConfigSetup: Component<ConfigSetupProps> = (props) => {
  const t = useTheme()
  const [homeDir, setHomeDir] = createSignal(DEFAULT_CONFIG.home_dir)
  const [error, setError] = createSignal<string | null>(null)
  const [focus, setFocus] = createSignal<FocusTarget>("input")

  const submit = (): void => {
    const value = homeDir().trim()

    if (value.length === 0) {
      setError("Enter a folder path")
      return
    }

    if (!props.onCreate(value)) setError("Could not save config")
  }

  useKeyboard((key) => {
    if (key.name === "tab") {
      key.stopPropagation()
      setFocus(focus() === "input" ? "button" : "input")
      return
    }

    // Up/down walk the form vertically
    if (key.name === "down") {
      key.stopPropagation()
      setFocus("button")
      return
    }
    if (key.name === "up") {
      key.stopPropagation()
      setFocus("input")
      return
    }

    // Enter in the input submits through the input itself
    if (key.name === "return" && focus() === "button") {
      key.stopPropagation()
      submit()
    }
  })

  return (
    <box flexDirection="column" alignItems="center">
      <text marginTop={1} fg={t().muted}>
        {NO_CONFIG_NOTE}
      </text>

      <box
        marginTop={1}
        flexDirection="row"
        alignItems="center"
        onMouseDown={() => setFocus("input")}
      >
        <text>home_dir:</text>
        <box
          marginLeft={1}
          width={INPUT_WIDTH}
          paddingX={1}
          backgroundColor={t().muted}
        >
          <input
            width="100%"
            value={homeDir()}
            focused={focus() === "input"}
            onInput={(value) => {
              setHomeDir(value)
              setError(null)
            }}
            onSubmit={() => submit()}
          />
        </box>
      </box>

      <box marginTop={1}>
        <Button
          label="Create config file"
          focused={focus() === "button"}
          onPress={() => submit()}
        />
      </box>

      <text marginTop={1} fg={t().muted}>
        {CONFIG_PATH_HINT}
      </text>

      <Show when={error() !== null}>
        <text fg={t().danger}>{error()}</text>
      </Show>
    </box>
  )
}
