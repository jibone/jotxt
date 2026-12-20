# jotxt

A keyboard-first plain-text jotting pad for the terminal. Bun +
TypeScript, ESM-only, built on [OpenTUI](https://opentui.com) with the
Solid bindings.

> **Early in development.** The app reads
> `~/.config/jotxt/config.json` on the main screen, showing either an
> inline setup form (a `home_dir` input and a "Create config file"
> button) or a "New file" button that creates an untitled jot and opens
> it in an editor (filename bar, text area, Save/Delete), beside a
> sidebar listing the home folder's jots (Shift+Tab focuses it, Up/Down
> highlight, Enter or a click opens). Deleting a jot asks for
> confirmation first.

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
