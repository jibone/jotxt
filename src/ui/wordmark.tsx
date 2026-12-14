import { measureText } from "@opentui/core"
import type { ASCIIFontName, ColorInput } from "@opentui/core"
import { Index } from "solid-js"
import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

const TEXT = "jotxt"
const FONT: ASCIIFontName = "block"
const { width, height: ROWS } = measureText({ text: TEXT, font: FONT })

/** The app wordmark: the name in block ASCII font, its fat strokes
 *  fading from top to bottom. The fade blends smoothly between the
 *  colors the terminal reported for its own scheme; terminals that
 *  stay silent get the same three tokens stepped two rows at a time.
 *  The thin outlines stay muted throughout. */
export const Wordmark: Component = () => {
  const t = useTheme()

  const rowColor = (row: number): ColorInput => {
    const stops = t().gradientStops
    if (stops !== null && stops.length === ROWS) {
      return stops[row] ?? t().muted
    }
    const stepped: readonly ColorInput[] = [
      t().primary,
      t().primary,
      t().secondary,
      t().secondary,
      t().muted,
      t().muted,
    ]
    return stepped[row] ?? t().muted
  }

  return (
    <box flexDirection="column" alignItems="center">
      <Index each={Array.from({ length: ROWS }, (_, row) => row)}>
        {(row) => (
          <box width={width} height={1} overflow="hidden">
            <ascii_font
              position="absolute"
              top={-row()}
              text={TEXT}
              font={FONT}
              color={[rowColor(row()), t().muted]}
            />
          </box>
        )}
      </Index>
    </box>
  )
}
