import { describe, expect, test } from "bun:test"
import { testRender } from "@opentui/solid"
import { CliRenderEvents, RGBA } from "@opentui/core"
import type { ColorInput, TerminalColors } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { Header } from "./header"
import { ThemeProvider } from "./theme-provider"

const WIDTH = 80

/** A dark, gruvbox-shaped palette as a terminal would report it:
 *  the bright blue (slot 12) reads better against the background
 *  than the base blue (slot 4). */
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

/** Foreground color of the span containing `needle`, straight from
 *  the presented frame. */
function spanFg(setup: TestRendererSetup, needle: string): RGBA | undefined {
  for (const line of setup.captureSpans().lines) {
    for (const span of line.spans) {
      if (span.text.includes(needle)) return span.fg
    }
  }
  return undefined
}

describe("ThemeProvider", () => {
  test("without a provider, tokens stay palette slots", async () => {
    const setup = await testRender(() => <Header right="Header right" />, {
      width: WIDTH,
      height: 4,
    })
    try {
      await setup.waitForFrame((value) => value.includes("jotxt"))
      expect(spanFg(setup, "jotxt")?.intent).toBe("indexed")
      expect(spanFg(setup, "jotxt")?.slot).toBe(4)
      expect(spanFg(setup, "Header right")?.slot).toBe(8)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("adapts tokens to reported palettes and mode switches", async () => {
    const setup = await testRender(
      () => (
        <ThemeProvider>
          <Header right="Header right" />
        </ThemeProvider>
      ),
      { width: WIDTH, height: 4 },
    )
    try {
      await setup.waitForFrame((value) => value.includes("jotxt"))
      // Test renderers reject palette queries; slot defaults hold.
      expect(spanFg(setup, "jotxt")?.slot).toBe(4)

      // A palette reply re-resolves tokens: bright blue outranks base.
      setup.renderer.emit(CliRenderEvents.PALETTE, DARK_COLORS)
      await setup.flush({ maxPasses: 20 })
      expect(spanFg(setup, "jotxt")?.slot).toBe(12)

      // A theme-mode switch drops the (now stale) palette and adapts
      // by mode: light picks the base blue again.
      setup.renderer.emit(CliRenderEvents.THEME_MODE, "light")
      await setup.flush({ maxPasses: 20 })
      expect(spanFg(setup, "jotxt")?.slot).toBe(4)
    } finally {
      setup.renderer.destroy()
    }
  })

  test("applies reported selection colors, then resets them on mode switches", async () => {
    const setup = await testRender(
      () => (
        <ThemeProvider>
          <Header right="Header right" />
        </ThemeProvider>
      ),
      { width: WIDTH, height: 4 },
    )
    try {
      await setup.waitForFrame((value) => value.includes("jotxt"))
      // Spy late: the initial (fallback) apply already ran with no colors.
      const calls: Array<[ColorInput | undefined, ColorInput | undefined]> = []
      const original = setup.renderer.setSelectionColors.bind(setup.renderer)
      setup.renderer.setSelectionColors = (bg, fg) => {
        calls.push([bg, fg])
        original(bg, fg)
      }

      // Reported highlight colors become the renderer's selection colors.
      setup.renderer.emit(CliRenderEvents.PALETTE, DARK_COLORS)
      await setup.flush({ maxPasses: 20 })
      const [reportedBg, reportedFg] = calls[calls.length - 1] ?? []
      expect(reportedBg instanceof RGBA ? reportedBg.toInts() : null).toEqual([
        60, 56, 54, 255,
      ])
      expect(reportedFg instanceof RGBA ? reportedFg.toInts() : null).toEqual([
        235, 219, 178, 255,
      ])

      // A mode switch without a palette report resets selection to the
      // terminal's own default until fresh colors arrive.
      setup.renderer.emit(CliRenderEvents.THEME_MODE, "light")
      await setup.flush({ maxPasses: 20 })
      const [resetBg, resetFg] = calls[calls.length - 1] ?? []
      expect(resetBg).toBeUndefined()
      expect(resetFg).toBeUndefined()
    } finally {
      setup.renderer.destroy()
    }
  })
})
