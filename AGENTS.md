# AGENTS.md

## Project
`jotxt` is a TUI-based jotting pad — a keyboard-first place to jot
plain text in the terminal. Bun + TypeScript, ESM-only.

The app is a scaffold: the main screen is a layout skeleton (header,
divider, body, divider, footer). The body splits into a content area
on the left and a sidebar on the right, listing the home folder's jot
files (name without `.txt`, most recently modified first). At
startup it reads `~/.config/jotxt/config.json`; without a valid one
the body shows the inline config setup form under the wordmark (a
"No config detected"
note, a `home_dir` input prefilled with `~/jotxt`, a "Create config
file" button, and the config path hint), whose submit writes the
config and creates the home folder. With a config loaded, the most
recently edited jot opens in the editor; an empty home folder shows
the wordmark with a focused "New file" button instead. The editor is a
filename bar, a text area, and a Save/Delete action bar (Delete asks
for confirmation, then opens the next jot). The filename bar is a fast
file search over the home folder: typing filters a dropdown of
matches, Up/Down move the highlight, Enter opens one, Escape clears,
and its right button follows the query — Rename (empty query), Open
(an exact existing name), or New file (creates and opens the typed
name). Rename turns the bar into a `Rename: <input>` form with
Save/Cancel. The sidebar is linked to the editor: Shift+Tab focuses the
list, Up/Down highlight an entry, and Enter or a left click opens it,
saving the previous jot first; Tab or Escape returns to the editor. The
list is re-read after saves that changed a jot and after creates,
renames, and deletes, so it stays current. Shared vocabulary lives in
`GLOSSARY.md`. Rewrite this section as the app grows.

Code layout: `index.tsx` is a thin entry. `src/ui/` renders the
screens. Non-UI behavior belongs in `src/logic/` (the theme token
resolver lives there) — `src/logic/` must not import `src/ui/`,
`@opentui/*`, or `solid-js` (ESLint enforces it), so logic stays
testable without a renderer.

### Conventions
- A UI file is the kebab-case of its main export: `MainScreen` lives in
  `main-screen.tsx`. No PascalCase file names in `src/ui/`.

### Libraries
One library carries the weight; prefer its APIs over hand-rolled code:

- **OpenTUI, Solid bindings** (`@opentui/solid` + `solid-js`) — the
  terminal UI. Solid JSX intrinsics map to Core renderables; multi-word
  tags are snake_case (`<tab_select>`, `<ascii_font>`). `render(() =>
  <App />)` mounts the app; hooks include `useKeyboard`, `useRenderer`,
  `onResize`, `useTerminalDimensions`; `Portal`/`Dynamic` handle
  overlays and dynamic tags. When unsure how the renderer, a component,
  or layout behaves, consult the docs at <https://opentui.com/docs/>
  (Solid guide: <https://opentui.com/docs/bindings/solid>) and the repo
  <https://github.com/anomalyco/opentui>. The docs site header names
  the release matching the installed `@opentui/*` packages.

## Commands
- Install deps: `bun install`
- Run the app: `bun index.tsx`
- Typecheck: `bunx tsc` (`noEmit` is set in `tsconfig.json`)
- Test: `bun test` (Bun's built-in runner; discovers `*.test.ts`)
- Lint: `bun run lint` (ESLint, type-aware + SonarJS + Solid; rules in `eslint.config.mjs`)
- Format: `bun run format` (Prettier; options in `.prettierrc`)
- Dead code: `bun run deadcode` (Knip; config in `knip.json`)
- Whole gate: `bun run check` (all five, in CI order)

## Gotchas
- The UI libraries are installed: `@opentui/solid`, `solid-js`. Do not
  hand-roll raw core-renderer code instead of using them. Keep
  `solid-js` on the latest 1.9.x. `@opentui/core` is pulled in
  transitively by `@opentui/solid`; add it back as a direct dependency
  the first time code imports from it (Knip flags it as unused
  otherwise).
- Solid setup (in place; keep it): `tsconfig.json` has `"jsx": "preserve"` +
  `"jsxImportSource": "@opentui/solid"`, and `bunfig.toml` has
  `preload = ["@opentui/solid/preload"]` plus the same under `[test]`.
  Without the `[test]` preload, `bun test` silently loads Solid's SSR
  build (`dist/server.js`): frames render once but `onMount`/
  `createEffect` are no-op stubs, so `useKeyboard` never subscribes and
  signal updates never re-render. JSX must live in `.tsx` files.
- Renderer ownership: `render()` does not return a disposer. Destroying
  the renderer disposes the Solid root and runs `onCleanup`. Get it
  with `useRenderer()` and call `renderer.destroy()` on every shutdown
  path (`exitOnCtrlC: true` covers Ctrl+C).
- UI tests: `testRender(() => <App />, { width, height })` from
  `@opentui/solid` mounts on an in-memory renderer; always destroy it
  in cleanup (`setup.renderer.destroy()`). Wait for a content needle —
  `setup.waitForFrame((frame) => frame.includes("…"))` — never a bare
  predicate-true wait, which can capture the zeroth, never-rendered
  frame of placeholder cells.
- `verbatimModuleSyntax` is enabled: use `import type` for type-only
  imports.
- `strict` and `noUncheckedIndexedAccess` are enabled: indexed access
  returns `T | undefined` — handle it explicitly.
- `CHANGELOG.md` follows Keep a Changelog. Keep `## [Unreleased]`
  current with user-facing changes in the same PR; the release entry
  and date are set at release time.
