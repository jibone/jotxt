# src/logic/

Non-UI app behavior lives here: plain TypeScript, no renderer.

The boundary is architectural and ESLint-enforced: files under `src/logic/`
must not import `src/ui/`, `@opentui/*`, or `solid-js` (see the
`no-restricted-imports` rule in `eslint.config.mjs`). This keeps logic
testable with `bun test` alone, without a terminal renderer.

The folder is a placeholder for now — the first logic lands in a later
session.
