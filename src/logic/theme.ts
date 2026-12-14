/** Semantic theme tokens, resolved against the terminal's own colors.
 *
 * jotxt has no colorscheme of its own: it names what each piece of UI
 * means (a token), and every token resolves to something the host
 * terminal provides — a terminal default, an ANSI palette slot (the
 * colors the user themed), or a literal color the terminal reported
 * for itself. Pure data in, pure data out; the UI layer turns results
 * into OpenTUI colors.
 */

/** Dark/light, as reported by the terminal (Mode 2031). */
export type ThemeMode = "dark" | "light"

/** How a resolved token follows the terminal. */
export type ResolvedToken =
  | { readonly intent: "default-fg" }
  | { readonly intent: "default-bg" }
  | { readonly intent: "indexed"; readonly slot: number }
  | { readonly intent: "rgb"; readonly hex: string }

/** Tokens every theme resolves. */
export type CoreTokenName =
  | "fg"
  | "bg"
  | "muted"
  | "surface"
  | "primary"
  | "secondary"
  | "accent"
  | "border"
  | "danger"
  | "warning"
  | "success"
  | "link"
  | "cursor"

/** Tokens left unset unless the terminal reported their colors. */
export type OptionalTokenName = "selectionBg" | "selectionFg"

/** What the terminal told us about its colors. `null` = no answer. */
export interface TerminalThemeReport {
  readonly themeMode: ThemeMode | null
  /** Hex per ANSI slot 0-15 as the terminal reported it. */
  readonly slots: readonly (string | null)[]
  readonly defaultForeground: string | null
  readonly defaultBackground: string | null
  readonly highlightBackground: string | null
  readonly highlightForeground: string | null
  readonly cursorColor: string | null
}

export interface ResolvedTheme {
  readonly themeMode: ThemeMode | null
  readonly tokens: Readonly<Record<CoreTokenName, ResolvedToken>> &
    Readonly<Partial<Record<OptionalTokenName, ResolvedToken>>>
}

/** The report when the terminal answered nothing: every token falls
 *  back to a choice that reads on both dark and light themes. */
export const NO_REPORT: TerminalThemeReport = {
  themeMode: null,
  slots: [],
  defaultForeground: null,
  defaultBackground: null,
  highlightBackground: null,
  highlightForeground: null,
  cursorColor: null,
}

/** ANSI palette slots 0-15 — the 16 colors a terminal colorscheme
 *  defines. 8-15 are the bright variants; slot 8 (bright black) is
 *  the conventional "dim gray". */
const SLOT = {
  black: 0,
  red: 1,
  green: 2,
  yellow: 3,
  blue: 4,
  magenta: 5,
  cyan: 6,
  white: 7,
  brightBlack: 8,
  brightRed: 9,
  brightGreen: 10,
  brightYellow: 11,
  brightBlue: 12,
  brightMagenta: 13,
  brightCyan: 14,
  brightWhite: 15,
} as const

/** Minimum contrast for "muted" to count as readable. */
const MIN_MUTED_CONTRAST = 3

const DEFAULT_FG: ResolvedToken = { intent: "default-fg" }
const DEFAULT_BG: ResolvedToken = { intent: "default-bg" }

function slotToken(slot: number): ResolvedToken {
  return { intent: "indexed", slot }
}

function slotHex(report: TerminalThemeReport, slot: number): string | null {
  return report.slots[slot] ?? null
}

/** A literal color the terminal reported for itself, or `null` when
 *  it is missing or unparsable (unparsable counts as no answer). */
function reportedToken(
  hex: string | null,
): { readonly intent: "rgb"; readonly hex: string } | null {
  if (hex === null || hexToChannels(hex) === null) return null
  return { intent: "rgb", hex }
}

/** Parses `#rgb` / `#rrggbb` (case-insensitive, `#` optional) to
 *  0-255 channels; `null` for anything else. */
function hexToChannels(hex: string): readonly [number, number, number] | null {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())?.[1]
  if (digits === undefined) return null
  const full = digits.length === 6 ? digits : digits.replace(/./g, (c) => c + c)
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

/** WCAG relative luminance of a hex color; `null` when unparsable. */
function relativeLuminance(hex: string): number | null {
  const channels = hexToChannels(hex)
  if (channels === null) return null
  const [r, g, b] = channels
  const linear = (value: number): number => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** WCAG contrast ratio between two hex colors; `null` when either is
 *  unparsable. */
function contrastRatio(a: string, b: string): number | null {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  if (la === null || lb === null) return null
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Mirrors OpenTUI's own dark/light inference: ITU BT.601 weighted
 *  brightness over 128 counts as light. Unparsable = no answer. */
function backgroundMode(hex: string | null): ThemeMode | null {
  const channels = hex === null ? null : hexToChannels(hex)
  if (channels === null) return null
  const [r, g, b] = channels
  return (r * 299 + g * 587 + b * 114) / 1000 > 128 ? "light" : "dark"
}

function effectiveMode(report: TerminalThemeReport): ThemeMode | null {
  if (report.themeMode !== null) return report.themeMode
  return backgroundMode(report.defaultBackground)
}

/** Contrast of a palette slot against the terminal background;
 *  `null` when either color is unknown or unparsable. */
function slotContrast(
  report: TerminalThemeReport,
  slot: number,
): number | null {
  const background = report.defaultBackground
  const hex = slotHex(report, slot)
  if (background === null || hex === null) return null
  return contrastRatio(hex, background)
}

/** Picks the candidate slot that reads better against the terminal
 *  background; without palette answers, the theme mode decides
 *  (bright slots pop on dark backgrounds, base slots on light). */
function pickContrastSlot(
  report: TerminalThemeReport,
  mode: ThemeMode | null,
  base: number,
  bright: number,
): ResolvedToken {
  const baseRatio = slotContrast(report, base)
  const brightRatio = slotContrast(report, bright)
  if (baseRatio !== null && brightRatio !== null) {
    return baseRatio >= brightRatio ? slotToken(base) : slotToken(bright)
  }
  return slotToken(mode === "dark" ? bright : base)
}

/** Muted: the dimmest slot that still reads — slot 8 (bright black)
 *  when it clears the contrast floor, slot 0 when only that reads,
 *  and the conventional slot 8 when the terminal stays silent. */
function pickMuted(report: TerminalThemeReport): ResolvedToken {
  const dimRatio = slotContrast(report, SLOT.brightBlack)
  const plainRatio = slotContrast(report, SLOT.black)
  if (dimRatio !== null && plainRatio !== null) {
    if (dimRatio >= MIN_MUTED_CONTRAST) return slotToken(SLOT.brightBlack)
    if (plainRatio >= MIN_MUTED_CONTRAST) return slotToken(SLOT.black)
  }
  return slotToken(SLOT.brightBlack)
}

/** How far the surface leans from the terminal's background toward
 *  the muted slot — enough to read as a raised panel, not enough to
 *  invent a color of its own. */
const SURFACE_TINT_FRACTION = 0.15

/** Surface: the panel/dialog background — the terminal's reported
 *  background tinted toward the muted slot's reported hex, so it is
 *  visible by construction (it differs from the background behind
 *  it) while staying a shade of the user's own scheme. The
 *  conventional dim panel slot (8) when the terminal stayed silent
 *  about either color. */
function pickSurface(report: TerminalThemeReport): ResolvedToken {
  const background = reportedToken(report.defaultBackground)
  const muted = anchorHex(report, pickMuted(report))
  if (background === null || muted === null) {
    return slotToken(SLOT.brightBlack)
  }
  return {
    intent: "rgb",
    hex: blendHex(background.hex, muted, SURFACE_TINT_FRACTION),
  }
}

/** Resolves every token against what the terminal reported.
 *  Unknown colors never invent a scheme of their own — they fall
 *  back to slots and defaults the terminal paints with its theme. */
export function resolveTheme(report: TerminalThemeReport): ResolvedTheme {
  const mode = effectiveMode(report)
  const muted = pickMuted(report)
  const primary = pickContrastSlot(report, mode, SLOT.blue, SLOT.brightBlue)
  const selectionBg = reportedToken(report.highlightBackground)
  const selectionFg = reportedToken(report.highlightForeground)
  return {
    themeMode: mode,
    tokens: {
      fg: DEFAULT_FG,
      bg: DEFAULT_BG,
      muted,
      surface: pickSurface(report),
      border: muted,
      primary,
      link: primary,
      secondary: pickContrastSlot(report, mode, SLOT.cyan, SLOT.brightCyan),
      accent: pickContrastSlot(report, mode, SLOT.magenta, SLOT.brightMagenta),
      danger: pickContrastSlot(report, mode, SLOT.red, SLOT.brightRed),
      warning: pickContrastSlot(report, mode, SLOT.yellow, SLOT.brightYellow),
      success: pickContrastSlot(report, mode, SLOT.green, SLOT.brightGreen),
      cursor: reportedToken(report.cursorColor) ?? DEFAULT_FG,
      ...(selectionBg === null ? {} : { selectionBg }),
      ...(selectionFg === null ? {} : { selectionFg }),
    },
  }
}

/** `#rrggbb` from 0-255 channels. */
function channelsToHex(channels: readonly [number, number, number]): string {
  const [r, g, b] = channels
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`
}

/** Linear RGB blend of two hexes; `fraction` 0 keeps `from`, 1 is
 *  `to`. Unparsable input collapses to `from` — callers pass
 *  validated hexes, so this only guards the type. */
function blendHex(from: string, to: string, fraction: number): string {
  const a = hexToChannels(from)
  const b = hexToChannels(to)
  if (a === null || b === null) return from
  const mix = (x: number, y: number): number =>
    Math.round(x + (y - x) * fraction)
  return channelsToHex([mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])])
}

/** A token's reported slot hex, or `null` unless the token is an
 *  indexed slot the terminal answered with a parsable hex. */
function anchorHex(
  report: TerminalThemeReport,
  token: ResolvedToken,
): string | null {
  if (token.intent !== "indexed") return null
  const hex = slotHex(report, token.slot)
  return hex !== null && hexToChannels(hex) !== null ? hex : null
}

/** The wordmark fade: `steps` hex colors blending from `primary`
 *  through `secondary` to `muted` — the very slots those tokens
 *  resolved against this report, so the fade runs between colors the
 *  terminal itself reported (the in-between stops are blends of
 *  those). `null` when any of the three slots has no usable reported
 *  hex; the UI then steps through the tokens instead of blending.
 *  Fewer than two steps cannot fade. */
export function gradientStops(
  report: TerminalThemeReport,
  steps: number,
): readonly string[] | null {
  if (steps < 2) return null
  const mode = effectiveMode(report)
  const primary = anchorHex(
    report,
    pickContrastSlot(report, mode, SLOT.blue, SLOT.brightBlue),
  )
  const secondary = anchorHex(
    report,
    pickContrastSlot(report, mode, SLOT.cyan, SLOT.brightCyan),
  )
  const muted = anchorHex(report, pickMuted(report))
  if (primary === null || secondary === null || muted === null) return null
  const stops: string[] = []
  for (let step = 0; step < steps; step++) {
    // 0 at the top row, 1 at the bottom; `secondary` anchors the
    // halfway point, so even step counts pass just beside it.
    const fraction = step / (steps - 1)
    stops.push(
      fraction <= 0.5
        ? blendHex(primary, secondary, fraction * 2)
        : blendHex(secondary, muted, (fraction - 0.5) * 2),
    )
  }
  return stops
}
