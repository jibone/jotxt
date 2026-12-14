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
- **Divider** — the full-width, one-row rule between header and body,
  and between body and footer.
- **Placeholder** — obvious stand-in text or markup meant to be
  replaced with real content. Placeholder strings live in named
  `*_PLACEHOLDER` constants or prop defaults next to their component.

## Code layout

- **UI (`src/ui/`)** — everything that renders. May import anything,
  including `src/logic/`.
- **Logic (`src/logic/`)** — app behavior with no rendering. Never
  imports `src/ui/`, `@opentui/*`, or `solid-js`; ESLint enforces the
  boundary. Stays testable without a renderer.
