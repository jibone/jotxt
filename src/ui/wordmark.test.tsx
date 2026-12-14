import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { CliRenderEvents } from "@opentui/core"
import type { RGBA, TerminalColors } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { ThemeProvider } from "./theme-provider"
import { Wordmark } from "./wordmark"

const WIDTH = 80
const HEIGHT = 10

/** Any character the block font draws with: fat strokes and thin
 *  outlines. */
const BLOCK_GLYPH = /[█╔╗║╚╝═]/u

/** The same gruvbox-shaped dark palette as theme-provider.test.tsx:
 *  bright blue (slot 12) outranks base blue against the background,
 *  so primary resolves to slot 12, secondary to slot 14, muted to
 *  slot 8. */
const DARK_COLORS: TerminalColors = {
  palette: [
    "#282828",
    "#cc241d",
    "#98971a",
    "#d79921",
    "#458588",
    "#b16286",
    "#689d6a",
    "#a89984",
    "#928374",
    "#fb4934",
    "#b8bb26",
    "#fabd2f",
    "#83a598",
    "#d3869b",
    "#8ec07c",
    "#ebdbb2",
  ],
  defaultForeground: "#ebdbb2",
  defaultBackground: "#282828",
  cursorColor: "#ebdbb2",
  mouseForeground: null,
  mouseBackground: null,
  tekForeground: null,
  tekBackground: null,
  highlightBackground: "#3c3836",
  highlightForeground: "#ebdbb2",
}

/** Foreground of the stroke span — the `█` run — on a wordmark row. */
function strokeFg(setup: TestRendererSetup, row: number): RGBA | undefined {
  const line = setup.captureSpans().lines[row]
  for (const span of line?.spans ?? []) {
    if (span.text.includes("█")) return span.fg
  }
  return undefined
}

describe("Wordmark", () => {
  test("draws six clipped rows of block glyphs", async () => {
    const setup = await testRender(() => <Wordmark />, {
      width: WIDTH,
      height: HEIGHT,
    })
    try {
      const frame = await setup.waitForFrame((value) => value.includes("█████"))
      const rows = frame.split("\n")
      const firstGlyphRow = rows.findIndex((row) => BLOCK_GLYPH.test(row))
      expect(firstGlyphRow).toBe(0)
      for (let row = firstGlyphRow; row < firstGlyphRow + 6; row++) {
        expect(BLOCK_GLYPH.test(rows[row] ?? "")).toBe(true)
      }
      expect(BLOCK_GLYPH.test(rows[firstGlyphRow + 6] ?? "")).toBe(false)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("steps through tokens while the terminal is silent, then blends once it reports", async () => {
    const setup = await testRender(
      () => (
        <ThemeProvider>
          <Wordmark />
        </ThemeProvider>
      ),
      { width: WIDTH, height: HEIGHT },
    )
    try {
      await setup.waitForFrame((value) => value.includes("█████"))
      // Silent terminal: the stepped fallback paints palette slots,
      // not literal blends. (Row 5 is all thin outlines — the block
      // font draws no strokes there — so row 4 is the last stroke
      // row; it steps to muted.)
      expect(strokeFg(setup, 0)?.intent).toBe("indexed")
      expect(strokeFg(setup, 0)?.slot).toBe(4)
      expect(strokeFg(setup, 3)?.slot).toBe(6)
      expect(strokeFg(setup, 4)?.slot).toBe(8)

      // A palette answer arrives: every stroke row repaints with a
      // blend of the reported hexes — top row exactly slot 12's
      // #83a598, row 1 40% toward slot 14's #8ec07c, row 4 60% from
      // secondary toward slot 8's #928374.
      setup.renderer.emit(CliRenderEvents.PALETTE, DARK_COLORS)
      await setup.flush({ maxPasses: 20 })
      expect(strokeFg(setup, 0)?.toInts()).toEqual([131, 165, 152, 255])
      expect(strokeFg(setup, 1)?.toInts()).toEqual([135, 176, 141, 255])
      expect(strokeFg(setup, 4)?.toInts()).toEqual([144, 155, 119, 255])
    } finally {
      setup.renderer.destroy()
    }
  })
})
