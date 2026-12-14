# Changelog

All notable changes to jotxt are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project adheres to [Semantic Versioning](https://semver.org/). Before
1.0, expect keys and behavior to churn between releases.

## [Unreleased]

### Changed

- Main-screen body: the "Hello world" placeholder is now a block-font
  "jotxt" ASCII wordmark with a "Body note" placeholder beneath; the
  note slot is the future home of version or updates info. The
  wordmark's strokes fade top to bottom through the `primary`,
  `secondary`, and `muted` tokens — smoothly blended between the
  colors the terminal reported for those slots, or stepped two rows
  per token when the terminal stays silent — while the thin outlines
  stay `muted`.

### Added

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
