import { describe, expect, test } from "bun:test"
import {
  NO_REPORT,
  gradientStops,
  resolveTheme,
  type ResolvedTheme,
  type TerminalThemeReport,
} from "./theme"

/** Slots as a sparse map: every unlisted slot counts as unknown. */
function slots(entries: Partial<Record<number, string>>): (string | null)[] {
  return Array.from({ length: 16 }, (_, index) => entries[index] ?? null)
}

function report(overrides: Partial<TerminalThemeReport>): TerminalThemeReport {
  return { ...NO_REPORT, ...overrides }
}

/** A gruvbox-dark-shaped scheme: dim base accents, readable bright
 *  variants, slot 8 readable, slot 0 lost in the background. */
const DARK_SLOTS = slots({
  0: "#282828",
  1: "#cc241d",
  2: "#98971a",
  3: "#d79921",
  4: "#458588",
  5: "#b16286",
  6: "#689d6a",
  7: "#a89984",
  8: "#928374",
  9: "#fb4934",
  10: "#b8bb26",
  11: "#fabd2f",
  12: "#83a598",
  13: "#d3869b",
  14: "#8ec07c",
  15: "#ebdbb2",
})

const darkReport: TerminalThemeReport = report({
  slots: DARK_SLOTS,
  defaultForeground: "#ebdbb2",
  defaultBackground: "#282828",
  highlightBackground: "#3c3836",
  highlightForeground: "#ebdbb2",
  cursorColor: "#ebdbb2",
})

/** A light scheme: slot 8 washed out against the background, so only
 *  slot 0 reads; the base blue outranks its bright variant. */
const LIGHT_SLOTS = slots({
  0: "#212121",
  1: "#b71c1c",
  2: "#1b5e20",
  3: "#f57f17",
  4: "#1976d2",
  5: "#8e24aa",
  6: "#00838f",
  7: "#e0e0e0",
  8: "#bdbdbd",
  9: "#ff5252",
  10: "#aeea00",
  11: "#ffd600",
  12: "#64b5f6",
  13: "#ba68c8",
  14: "#26c6da",
  15: "#ffffff",
})

const lightReport: TerminalThemeReport = report({
  themeMode: "light",
  slots: LIGHT_SLOTS,
  defaultForeground: "#212121",
  defaultBackground: "#eeeeee",
  highlightBackground: "#bdbdbd",
  highlightForeground: "#212121",
  cursorColor: "#212121",
})

describe("resolveTheme", () => {
  test("no terminal answers: conventional slots and terminal defaults", () => {
    const theme = resolveTheme(NO_REPORT)
    expect(theme.themeMode).toBeNull()
    expect(theme.tokens.fg).toEqual({ intent: "default-fg" })
    expect(theme.tokens.bg).toEqual({ intent: "default-bg" })
    expect(theme.tokens.muted).toEqual({ intent: "indexed", slot: 8 })
    expect(theme.tokens.border).toEqual({ intent: "indexed", slot: 8 })
    expect(theme.tokens.surface).toEqual({ intent: "indexed", slot: 8 })
    expect(theme.tokens.primary).toEqual({ intent: "indexed", slot: 4 })
    expect(theme.tokens.link).toEqual({ intent: "indexed", slot: 4 })
    expect(theme.tokens.secondary).toEqual({ intent: "indexed", slot: 6 })
    expect(theme.tokens.accent).toEqual({ intent: "indexed", slot: 5 })
    expect(theme.tokens.danger).toEqual({ intent: "indexed", slot: 1 })
    expect(theme.tokens.warning).toEqual({ intent: "indexed", slot: 3 })
    expect(theme.tokens.success).toEqual({ intent: "indexed", slot: 2 })
    expect(theme.tokens.cursor).toEqual({ intent: "default-fg" })
    expect(theme.tokens.selectionBg).toBeUndefined()
    expect(theme.tokens.selectionFg).toBeUndefined()
  })

  test("dark palette: bright accents win and mode is inferred", () => {
    const { themeMode, tokens } = resolveTheme(darkReport)
    expect(themeMode).toBe("dark")
    expect(tokens.primary).toEqual({ intent: "indexed", slot: 12 })
    expect(tokens.link).toEqual({ intent: "indexed", slot: 12 })
    expect(tokens.secondary).toEqual({ intent: "indexed", slot: 14 })
    expect(tokens.accent).toEqual({ intent: "indexed", slot: 13 })
    expect(tokens.danger).toEqual({ intent: "indexed", slot: 9 })
    expect(tokens.warning).toEqual({ intent: "indexed", slot: 11 })
    expect(tokens.success).toEqual({ intent: "indexed", slot: 10 })
    // Slot 8 reads against the background; slot 0 is lost in it.
    expect(tokens.muted).toEqual({ intent: "indexed", slot: 8 })
    expect(tokens.border).toEqual({ intent: "indexed", slot: 8 })
    // Surface: the background (#282828) tinted 15% toward slot 8
    // (#928374) — (40,40,40)→(56,54,51), hand-checked.
    expect(tokens.surface).toEqual({ intent: "rgb", hex: "#383633" })
    // Colors the terminal reported for itself pass through as-is.
    expect(tokens.cursor).toEqual({ intent: "rgb", hex: "#ebdbb2" })
    expect(tokens.selectionBg).toEqual({ intent: "rgb", hex: "#3c3836" })
    expect(tokens.selectionFg).toEqual({ intent: "rgb", hex: "#ebdbb2" })
  })

  test("light palette: base accents win and slot 0 becomes the muted", () => {
    const { themeMode, tokens } = resolveTheme(lightReport)
    expect(themeMode).toBe("light")
    expect(tokens.primary).toEqual({ intent: "indexed", slot: 4 })
    expect(tokens.secondary).toEqual({ intent: "indexed", slot: 6 })
    expect(tokens.accent).toEqual({ intent: "indexed", slot: 5 })
    // Slot 8 is washed out; only slot 0 clears the contrast floor.
    expect(tokens.muted).toEqual({ intent: "indexed", slot: 0 })
    // Surface: the light background (#eeeeee) tinted 15% toward the
    // muted slot 0 (#212121) — each channel 238→207, hand-checked.
    expect(tokens.surface).toEqual({ intent: "rgb", hex: "#cfcfcf" })
  })

  test("measured slots outrank the mode label", () => {
    const theme = resolveTheme({ ...darkReport, themeMode: "light" })
    expect(theme.themeMode).toBe("light")
    expect(theme.tokens.primary).toEqual({ intent: "indexed", slot: 12 })
  })

  test("mode alone decides without slot answers", () => {
    const dark = resolveTheme(report({ themeMode: "dark" }))
    expect(dark.tokens.primary).toEqual({ intent: "indexed", slot: 12 })
    const light = resolveTheme(report({ themeMode: "light" }))
    expect(light.tokens.primary).toEqual({ intent: "indexed", slot: 4 })
  })

  test("mode alone decides when the background answered but slots did not", () => {
    const dark = resolveTheme(report({ defaultBackground: "#282828" }))
    expect(dark.themeMode).toBe("dark")
    expect(dark.tokens.primary).toEqual({ intent: "indexed", slot: 12 })
    expect(dark.tokens.muted).toEqual({ intent: "indexed", slot: 8 })
  })

  test("keeps the conventional muted when nothing reads", () => {
    const theme = resolveTheme(
      report({
        defaultBackground: "#808080",
        slots: slots({ 0: "#808080", 8: "#808080" }),
      }),
    )
    expect(theme.tokens.muted).toEqual({ intent: "indexed", slot: 8 })
  })

  test("unparsable values count as no answer", () => {
    const theme = resolveTheme(
      report({
        defaultBackground: "not-a-hex",
        slots: slots({ 0: "nope", 4: "also nope", 8: "still nope" }),
      }),
    )
    expect(theme.themeMode).toBeNull()
    expect(theme.tokens.primary).toEqual({ intent: "indexed", slot: 4 })
    expect(theme.tokens.muted).toEqual({ intent: "indexed", slot: 8 })
    expect(theme.tokens.surface).toEqual({ intent: "indexed", slot: 8 })
  })

  test("unparsable special colors count as no answer", () => {
    const theme = resolveTheme(
      report({
        cursorColor: "not-a-hex",
        highlightBackground: "zzz",
        highlightForeground: "also not",
      }),
    )
    expect(theme.tokens.cursor).toEqual({ intent: "default-fg" })
    expect(theme.tokens.selectionBg).toBeUndefined()
    expect(theme.tokens.selectionFg).toBeUndefined()
  })

  test("surface tints only when background and muted slot both answered", () => {
    // Slots answered but the background silent: nothing to tint.
    const slotsOnly = resolveTheme(report({ slots: DARK_SLOTS }))
    expect(slotsOnly.tokens.surface).toEqual({ intent: "indexed", slot: 8 })
    // Background answered but slots silent: no muted hex to lean to.
    const backgroundOnly = resolveTheme(
      report({ defaultBackground: "#282828" }),
    )
    expect(backgroundOnly.tokens.surface).toEqual({
      intent: "indexed",
      slot: 8,
    })
  })

  test("every core token resolves in every scenario", () => {
    const scenarios: readonly ResolvedTheme[] = [
      resolveTheme(NO_REPORT),
      resolveTheme(darkReport),
      resolveTheme(lightReport),
    ]
    const coreNames = [
      "fg",
      "bg",
      "muted",
      "surface",
      "primary",
      "secondary",
      "accent",
      "border",
      "danger",
      "warning",
      "success",
      "link",
      "cursor",
    ] as const
    for (const theme of scenarios) {
      for (const name of coreNames) {
        expect(theme.tokens[name]).toBeDefined()
      }
    }
  })
})

describe("gradientStops", () => {
  test("dark palette: blends the reported hexes of the picked slots", () => {
    const stops = gradientStops(darkReport, 6)
    // Dark resolves primary to slot 12 (#83a598), secondary to slot
    // 14 (#8ec07c), muted to slot 8 (#928374).
    expect(stops?.length).toBe(6)
    expect(stops?.[0]).toBe("#83a598")
    expect(stops?.[5]).toBe("#928374")
    // One blended stop, hand-checked: row 1 sits 40% of the way from
    // primary toward secondary — (131,165,152)→(142,192,124) rounds
    // to (135,176,141).
    expect(stops?.[1]).toBe("#87b08d")
    // Every stop stays a six-digit hex.
    for (const stop of stops ?? []) {
      expect(stop).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  test("light palette: same shape from its own slot picks", () => {
    const stops = gradientStops(lightReport, 6)
    // Light resolves primary to slot 4 (#1976d2), secondary to slot 6
    // (#00838f), muted to slot 0 (#212121).
    expect(stops?.length).toBe(6)
    expect(stops?.[0]).toBe("#1976d2")
    expect(stops?.[5]).toBe("#212121")
  })

  test("two steps are exactly the endpoints", () => {
    expect(gradientStops(darkReport, 2)).toEqual(["#83a598", "#928374"])
  })

  test("missing slot answers mean no gradient", () => {
    expect(gradientStops(NO_REPORT, 6)).toBeNull()
    // A dark background with only slots 4 and 8 answered: the dark
    // mode picks bright slot 12 for primary, which stayed silent.
    expect(
      gradientStops(
        report({
          defaultBackground: "#282828",
          slots: slots({ 4: "#458588", 8: "#928374" }),
        }),
        6,
      ),
    ).toBeNull()
  })

  test("unparsable slot hexes count as no answer", () => {
    expect(
      gradientStops(
        report({
          defaultBackground: "#282828",
          slots: slots({ 12: "not-a-hex", 14: "#8ec07c", 8: "#928374" }),
        }),
        6,
      ),
    ).toBeNull()
  })

  test("fewer than two steps cannot fade", () => {
    expect(gradientStops(darkReport, 0)).toBeNull()
    expect(gradientStops(darkReport, 1)).toBeNull()
  })
})
