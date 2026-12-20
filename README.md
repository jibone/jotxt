# jotxt

A keyboard-first plain-text jotting pad for the terminal. Bun +
TypeScript, ESM-only, built on [OpenTUI](https://opentui.com) with the
Solid bindings.

> **Early in development.** The app reads
> `~/.config/jotxt/config.json` on the main screen, showing either an
> inline setup form (a `home_dir` input and a "Create config file"
> button) or, once configured, the most recently edited jot in an editor
> (a filename bar that searches and creates jots, a text area, and
> Save/Delete), beside a sidebar listing the home folder's jots
> (Shift+Tab focuses it, Up/Down highlight, Enter or a click opens). An
> empty home folder shows a "New file" button instead. Deleting a jot
> asks for confirmation first and opens the next one.

## Commands

- Install deps: `bun install`
- Run the app: `bun index.tsx`
- Typecheck: `bun run typecheck`
- Test: `bun test`
- Lint: `bun run lint`
- Format: `bun run format` (check only: `bun run format:check`)
- Dead code: `bun run deadcode`
- Whole gate: `bun run check`

## License

[MIT](LICENSE)
