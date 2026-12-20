# src/logic/

Non-UI app behavior lives here: plain TypeScript, no renderer.

The boundary is architectural and ESLint-enforced: files under `src/logic/`
must not import `src/ui/`, `@opentui/*`, or `solid-js` (see the
`no-restricted-imports` rule in `eslint.config.mjs`). This keeps logic
testable with `bun test` alone, without a terminal renderer.

Logic here today: `theme.ts`, the theme token resolver, `config.ts`,
which reads and writes `~/.config/jotxt/config.json`, `jot.ts`,
which creates, renames, saves, deletes, and lists jot files in the home
folder, and `version.ts`, which reads the app version from
`package.json`.
