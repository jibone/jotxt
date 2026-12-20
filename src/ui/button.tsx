import { MouseButton } from "@opentui/core"
import type { ColorInput } from "@opentui/core"
import { useRenderer } from "@opentui/solid"
import { createSignal } from "solid-js"
import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

/** The button's color role: plain, or destructive (`danger` accent
 *  instead of `primary`). */
type ButtonVariant = "default" | "danger"

export interface ButtonProps {
  /** The label shown inside the button. */
  label: string
  /** The color role; `default` when omitted. */
  variant?: ButtonVariant
  /** Whether the button has keyboard focus — the focused look. The
   *  owning screen decides what "focused" means and routes Enter. */
  focused?: boolean
  /** Runs when the button is activated: a left-button mouse click, or
   *  Enter while the owning screen gives the button focus. */
  onPress?: () => void
}

/** A pressable button: a filled chip, no border, one cell of padding
 *  on every side — the old bordered button's footprint with the
 *  border glyphs dropped. It paints three looks — idle (surface
 *  fill, plain text), hover (muted fill, accent text), focused
 *  (accent fill, surface text) — and focused beats hover: passing
 *  over the focused button never dims it. The accent is `primary`,
 *  or `danger` for the destructive variant. Hover is internal (mouse
 *  over/out), so callers only manage `focused`. Enter activation
 *  belongs to the owning screen, which routes the key. The label is
 *  not selectable — clicks hit the button, they don't drag a text
 *  selection. */
export const Button: Component<ButtonProps> = (props) => {
  const t = useTheme()
  const renderer = useRenderer()
  const [hovered, setHovered] = createSignal(false)

  const accent = (): ColorInput =>
    props.variant === "danger" ? t().danger : t().primary

  const look = (): { bg: ColorInput; fg: ColorInput } => {
    if (props.focused) return { bg: accent(), fg: t().surface }
    if (hovered()) return { bg: t().muted, fg: accent() }
    return { bg: t().surface, fg: t().fg }
  }

  return (
    <box
      backgroundColor={look().bg}
      paddingLeft={1}
      paddingRight={1}
      onMouseUp={(event) => {
        if (event.button === MouseButton.LEFT) props.onPress?.()
      }}
      onMouseOver={() => {
        setHovered(true)
        renderer.setMousePointer("pointer")
        renderer.requestRender()
      }}
      onMouseOut={() => {
        setHovered(false)
        renderer.setMousePointer("default")
        renderer.requestRender()
      }}
    >
      <text wrapMode="none" selectable={false} bg={look().bg} fg={look().fg}>
        {props.label}
      </text>
    </box>
  )
}
