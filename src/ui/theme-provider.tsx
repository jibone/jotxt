import type { Component, JSX, Accessor } from "solid-js"
import {
  createContext,
  createSignal,
  onCleanup,
  onMount,
  useContext,
} from "solid-js"
import { CliRenderEvents, RGBA } from "@opentui/core"
import type { ColorInput, TerminalColors } from "@opentui/core"
import { useRenderer } from "@opentui/solid"
import {
  NO_REPORT,
  gradientStops,
  resolveTheme,
  type CoreTokenName,
  type OptionalTokenName,
  type ResolvedTheme,
  type ResolvedToken,
  type TerminalThemeReport,
  type ThemeMode,
} from "../logic/theme"

/** The theme as OpenTUI color inputs: every token is ready for an
 *  `fg`/`bg`/`borderColor` prop and still points at the terminal's
 *  own colors — terminal defaults or palette slots — never a scheme
 *  of hardcoded RGB. */
export type Theme = {
  readonly themeMode: ThemeMode | null
  /** Per-row fade colors for the body wordmark: paint-ready colors
   *  blended from the hexes the terminal reported for its own
   *  slots, or `null` when it stayed silent — the wordmark then
   *  steps through tokens instead of blending. */
  readonly gradientStops: readonly ColorInput[] | null
} & { readonly [K in CoreTokenName]: ColorInput } & {
  readonly [K in OptionalTokenName]?: ColorInput
}

export interface ThemeProviderProps {
  children?: JSX.Element
}

/** Turns a resolved token into an OpenTUI color with the same intent:
 *  defaults and slots stay palette-relative, so the terminal paints
 *  them with the user's colorscheme. String color names would lose
 *  that intent (`parseColor` turns them into literal RGB), so only
 *  the RGBA constructors and reported hexes are used here. */
function toColor(token: ResolvedToken): ColorInput {
  switch (token.intent) {
    case "default-fg":
      return RGBA.defaultForeground()
    case "default-bg":
      return RGBA.defaultBackground()
    case "indexed":
      return RGBA.fromIndex(token.slot)
    case "rgb":
      return RGBA.fromHex(token.hex)
  }
}

/** Fade stops per wordmark row — the block font draws six rows, one
 *  stop each. */
const WORDMARK_ROWS = 6

function toTheme(resolved: ResolvedTheme, report: TerminalThemeReport): Theme {
  const tokens = resolved.tokens
  const stops = gradientStops(report, WORDMARK_ROWS)
  const selectionBg = tokens.selectionBg
  const selectionFg = tokens.selectionFg
  return {
    themeMode: resolved.themeMode,
    gradientStops:
      stops === null ? null : stops.map((hex) => RGBA.fromHex(hex)),
    fg: toColor(tokens.fg),
    bg: toColor(tokens.bg),
    muted: toColor(tokens.muted),
    surface: toColor(tokens.surface),
    primary: toColor(tokens.primary),
    secondary: toColor(tokens.secondary),
    accent: toColor(tokens.accent),
    border: toColor(tokens.border),
    danger: toColor(tokens.danger),
    warning: toColor(tokens.warning),
    success: toColor(tokens.success),
    link: toColor(tokens.link),
    cursor: toColor(tokens.cursor),
    ...(selectionBg === undefined ? {} : { selectionBg: toColor(selectionBg) }),
    ...(selectionFg === undefined ? {} : { selectionFg: toColor(selectionFg) }),
  }
}

function toReport(
  colors: TerminalColors | null,
  mode: ThemeMode | null,
): TerminalThemeReport {
  return {
    themeMode: mode,
    slots: colors?.palette ?? [],
    defaultForeground: colors?.defaultForeground ?? null,
    defaultBackground: colors?.defaultBackground ?? null,
    highlightBackground: colors?.highlightBackground ?? null,
    highlightForeground: colors?.highlightForeground ?? null,
    cursorColor: colors?.cursorColor ?? null,
  }
}

/** The theme when the terminal answered nothing: slots and defaults
 *  that read on both dark and light colorschemes. */
const FALLBACK_THEME: Theme = toTheme(resolveTheme(NO_REPORT), NO_REPORT)
const FALLBACK_ACCESSOR: Accessor<Theme> = () => FALLBACK_THEME

const ThemeContext = createContext<Accessor<Theme>>(FALLBACK_ACCESSOR)

/** Theme tokens from the nearest `ThemeProvider`; safe slot-based
 *  defaults when no provider is mounted (tests, isolated pieces). */
export function useTheme(): Accessor<Theme> {
  return useContext(ThemeContext)
}

/** Follows the terminal's colorscheme. Detects the palette (OSC 4 +
 *  OSC 10-19) and dark/light mode once mounted, re-resolves when
 *  the terminal reports changes, and lets every token stay a
 *  reference into the user's own theme. Terminals that answer
 *  nothing (Alacritty, GNU Screen, test renderers) keep the safe
 *  slot defaults — which still follow the user's colorscheme. */
export const ThemeProvider: Component<ThemeProviderProps> = (props) => {
  const renderer = useRenderer()
  const [theme, setTheme] = createSignal<Theme>(FALLBACK_THEME)

  const apply = (
    colors: TerminalColors | null,
    mode: ThemeMode | null,
  ): void => {
    const report = toReport(colors, mode)
    const resolved = resolveTheme(report)
    setTheme(toTheme(resolved, report))
    if (!renderer.isDestroyed) {
      renderer.setSelectionColors(
        resolved.tokens.selectionBg === undefined
          ? undefined
          : toColor(resolved.tokens.selectionBg),
        resolved.tokens.selectionFg === undefined
          ? undefined
          : toColor(resolved.tokens.selectionFg),
      )
    }
  }

  const onPalette = (colors: TerminalColors): void => {
    apply(colors, renderer.themeMode)
  }
  // A theme switch invalidates the renderer's palette cache; if the
  // terminal answers palette queries, a palette event follows with
  // fresh colors. Until then, mode-based picks adapt alone.
  const onThemeMode = (mode: ThemeMode): void => {
    apply(null, mode)
  }

  onMount(() => {
    renderer
      .getPalette()
      .then((colors) => {
        apply(colors, renderer.themeMode)
      })
      .catch(() => {
        apply(null, renderer.themeMode)
      })
    // Subscribing also keeps the renderer consuming palette replies,
    // so live theme switches reach the app as palette events.
    renderer.on(CliRenderEvents.PALETTE, onPalette)
    renderer.on(CliRenderEvents.THEME_MODE, onThemeMode)
  })
  onCleanup(() => {
    renderer.off(CliRenderEvents.PALETTE, onPalette)
    renderer.off(CliRenderEvents.THEME_MODE, onThemeMode)
  })

  return (
    <ThemeContext.Provider value={theme}>
      {props.children}
    </ThemeContext.Provider>
  )
}
