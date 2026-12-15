# Changelog

All notable changes to jotxt are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project adheres to [Semantic Versioning](https://semver.org/). Before
1.0, expect keys and behavior to churn between releases.

## [Unreleased]

### Changed

- Setup modal submit now persists: it saves the home folder and writes
  `~/.config/jotxt/config.json` (creating both directories), closes on
  success, and stays open with an error line when the write fails. The
  modal reserves that line as a tenth row.
- Main-screen body: the "Hello world" placeholder is now a block-font
  "jotxt" ASCII wordmark with a "Body note" placeholder beneath; the
  note slot is the future home of version or updates info. The
  wordmark's strokes fade top to bottom through the `primary`,
  `secondary`, and `muted` tokens — smoothly blended between the
  colors the terminal reported for those slots, or stepped two rows
  per token when the terminal stays silent — while the thin outlines
  stay `muted`.

### Added

- Config file — `~/.config/jotxt/config.json`, read once at startup,
  with `home_dir` as its only field (`~/jotxt` by default). Missing,
  unreadable, invalid, or incomplete files count as "not set up".
  Reading and writing live in `src/logic/config.ts`, renderer-free and
  unit-tested.
- Onboarding state: without a config the body keeps the empty state
  ("No home folder detected" + "Set up home folder"); with one it
  swaps them for a focused "▤ New file" button (a placeholder until
  the jotting flow lands).
- Setup flow for the home folder — the body note now reads the
  empty state ("No home folder detected") with a focused "Set up
  home folder" button beneath. Enter or a mouse click opens the
  "Set up home folder" modal: a centered panel on the new `surface`
  token, its header riding the top border as the box title, a
  "Your jotxt notes home folder:" field label above a muted input field
  prefilled with `~/jotxt` (editable), a focused "Submit" button,
  and an error line. While the modal is open the body content steps
  aside, and the opening Enter is consumed so it cannot submit the
  freshly focused input.
- `surface` theme token — the panel/dialog background: the
  terminal's reported default background tinted 15% toward its
  muted slot (a shade of the user's own scheme, visible by
  construction), falling back to the conventional dim panel slot
  (8) when the terminal stays silent.
- `Button` component — a filled chip, no border, one cell of
  padding left and right, with three looks: idle (`surface` fill,
  plain text), hover (`muted` fill, `primary` text, driven by mouse
  over/out), and focused (`primary` fill, `surface` text, with
  focused beating hover). Left-button clicks press it; Enter
  activation stays with the owning screen, which routes the key to
  the focused button.
- Project scaffold — an OpenTUI (Solid bindings) app shell with a
  placeholder main screen, and the full code-quality gate (Prettier,
  ESLint, strict TypeScript, Knip, bun test) running in CI.
- Main-screen skeleton — header and footer strips with left/right
  text sections (placeholder text, swappable via props or constants),
  dividers between header, body, and footer, and the body area in
  between.
- `GLOSSARY.md` defining the terms for the screen and code layout.
- `src/logic/` placeholder folder for UI-free app logic, with the
  ESLint boundary ready for when code lands there.
- Theme system — semantic color tokens (`primary`, `muted`,
  `border`, …) resolved against the terminal's own colorscheme: ANSI
  palette slots and terminal defaults instead of a hardcoded scheme.
  The app detects the terminal's palette (OSC 4 and OSC 10-19) and
  dark/light mode, re-resolves tokens live when the terminal reports
  theme changes, applies the terminal's selection colors when
  reported, and falls back to conventional slots that still follow
  the user's theme when the terminal answers nothing (Alacritty,
  GNU Screen).
