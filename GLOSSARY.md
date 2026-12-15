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
  the dividers. The screen's main content: the wordmark plus one of
  two states — the no-home-folder empty state, or the New file button
  once a config exists. It steps aside while the setup modal is open.
- **Wordmark** — the ASCII-font app name centered in the body, drawn
  row by row (each row a clipped copy of the whole wordmark) so its
  strokes can fade from top to bottom.
- **Divider** — the full-width, one-row rule between header and body,
  and between body and footer.
- **Empty state** — the body's unconfigured content: the note "No
  home folder detected" and the focused setup button beneath it.
- **Setup button** — the focused button under the body note, shown
  only while no config exists. Enter (while the modal is closed) or a
  left-button mouse click opens the setup modal.
- **New file button** — the focused `▤ New file` button that replaces
  the empty state once a config exists. Its action is a placeholder
  until the jotting flow lands.
- **Setup modal** — the "Set up home folder" dialog: a centered
  panel on the `surface` token, its header riding the top border
  as the box title, a "Your jotxt notes home folder:" field label above a
  muted input field prefilled with `~/jotxt`, a focused Submit
  button, and an error line. Enter in the input and the Submit
  button save the config (and create the home folder); on success
  the modal closes, on failure it stays open showing the error.
  Esc dismisses it.
- **Placeholder** — obvious stand-in text or markup meant to be
  replaced with real content. Placeholder strings live in named
  `*_PLACEHOLDER` constants or prop defaults next to their component.

## App concepts

- **Config file** — the app's persisted configuration at
  `~/.config/jotxt/config.json`: JSON with `home_dir` today, more
  fields as the app grows. Read once at startup; a missing,
  unreadable, invalid, or incomplete file counts as "not set up" and
  shows the empty state. The setup modal writes it.
- **Home folder** — the folder jotxt keeps its jots in, recorded as
  `home_dir` in the config file (`~/jotxt` by default). Saving the
  setup creates the folder (expanding `~`) and the config file.

## Widgets

- **Button** — a filled chip, no border, one cell of padding left
  and right (`src/ui/button.tsx`). It paints three looks: **idle**
  (`surface` fill, plain text), **hover** (`muted` fill, `primary`
  text — mouse over/out), and **focused** (`primary` fill,
  `surface` text). Focused beats hover. Left-button clicks press it
  and swap the terminal pointer style on hover; Enter activation
  belongs to the owning screen, which routes the key to the focused
  button.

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
- **Surface** — the panel/dialog background token: the terminal's
  reported background tinted 15% toward its muted slot, so a panel
  reads as raised while staying a shade of the user's own scheme.
  The conventional dim panel slot (8, bright black) when the
  terminal stayed silent about either color.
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
