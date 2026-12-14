# Glossary

Terms used across the codebase, docs, and conversations about jotxt.
Keep entries current as the app grows.

## Screen layout

- **Screen** — a full-terminal view of the app. Today the app renders
  one screen: the main screen.
- **Main screen** — the app's only screen: a header, a divider, the
  body, a divider, and a footer, stacked top to bottom.
- **Header** — the strip pinned to the top of a screen: a left section
  and a right section of text.
- **Footer** — the strip pinned to the bottom of a screen: the same
  left and right sections as the header.
- **Left section / right section** — the two replaceable text slots
  inside the header and footer. The left section aligns left; the
  right section aligns right.
- **Body** — the area between the header and the footer, bounded by
  the dividers. The screen's main content; today a placeholder.
- **Wordmark** — the ASCII-font app name centered in the body, drawn
  row by row (each row a clipped copy of the whole wordmark) so its
  strokes can fade from top to bottom.
- **Divider** — the full-width, one-row rule between header and body,
  and between body and footer.
- **Placeholder** — obvious stand-in text or markup meant to be
  replaced with real content. Placeholder strings live in named
  `*_PLACEHOLDER` constants or prop defaults next to their component.

## Theme

jotxt has no colorscheme of its own; it follows the terminal's.

- **Theme token** — the named meaning of a color the UI uses
  (`primary`, `muted`, `border`, …). Components consume tokens,
  never literal colors; tokens live in `src/logic/theme.ts` and are
  resolved against a theme report.
- **Slot** — an ANSI palette index (0-15), one of the 16 colors a
  terminal colorscheme defines. Referencing a slot (instead of an RGB
  value) makes the terminal paint it with the user's theme, so the
  app blends in by construction.
- **Terminal default** — the terminal's own foreground/background,
  used through default-intent colors rather than any palette slot.
- **Theme report** — what the terminal told us about its colors:
  palette slot hexes, default foreground/background, highlight and
  cursor colors, dark/light mode. Unknown values are `null`, and
  `null` falls back to a conventional slot choice that reads on both
  dark and light themes.
- **Theme mode** — `"dark"` or `"light"`, reported by the terminal
  (Mode 2031) or inferred from the reported background color. Picked
  slots adapt to it when the terminal reports no slot colors.
- **Gradient stops** — per-row fade colors for the wordmark, blended
  between the reported hexes of the slots the `primary`, `secondary`,
  and `muted` tokens resolved to. Absent when the terminal answered
  nothing; the wordmark then steps through the tokens instead of
  blending.

## Code layout

- **UI (`src/ui/`)** — everything that renders. May import anything,
  including `src/logic/`.
- **Logic (`src/logic/`)** — app behavior with no rendering. Never
  imports `src/ui/`, `@opentui/*`, or `solid-js`; ESLint enforces the
  boundary. Stays testable without a renderer.
