# Changelog

All notable changes to jotxt are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project adheres to [Semantic Versioning](https://semver.org/). Before
1.0, expect keys and behavior to churn between releases.

## [Unreleased]

### Changed

- Sidebar: merely opening a jot no longer reorders the list. The
  autosave before a switch, and the Save button, write only when the
  text changed, so a file's modified time moves only on real edits.
- Editor: Shift+Tab now leaves the editor for the sidebar list; Tab
  still cycles its controls forward.
- Main screen: the sidebar now sits on the right of the body, with its
  resize handle on its left edge (dragging left widens it).
- Sidebar: the jot list now scrolls inside its panel instead of
  collapsing the file names when the folder holds more jots than the
  panel has rows.
- Sidebar: jot entries are now underlined by subtle dividers, and the
  `Divider` component takes an optional `borderColor` (defaulting to
  the `border` token) so panels can tune the rule's color.
- Sidebar: the placeholder text is gone; it now lists the home
  folder's jot files, titled by file name without the `.txt`
  extension, most recently modified first. The list is read at mount
  and on config changes; files changed while the app runs are not
  watched yet.
- Editor: the Save/Delete action bar now sits in a rounded border,
  matching the filename bar and the text area.
- Main-screen body: the content column (wordmark plus the config setup
  form or New file button) now lives in its own `ContentArea`
  component beside the `Sidebar`, leaving `MainScreen` as the screen
  skeleton.
- Onboarding is now inline on the main screen: without a valid
  config the body shows a "No config detected" note, a `home_dir`
  input prefilled with `~/jotxt`, a "Create config file" button, and
  the config path hint. Enter in the input (or on the button, reached
  with Tab or the down arrow) writes `~/.config/jotxt/config.json`,
  creating it and the home folder, then swaps the form for the "New
  file" button; a failed write shows an error line.
- Main-screen body: the "Hello world" placeholder is now a block-font
  "jotxt" ASCII wordmark with a "Body note" placeholder beneath; the
  note slot is the future home of version or updates info. The
  wordmark's strokes fade top to bottom through the `primary`,
  `secondary`, and `muted` tokens — smoothly blended between the
  colors the terminal reported for those slots, or stepped two rows
  per token when the terminal stays silent — while the thin outlines
  stay `muted`.

### Added

- Editor: the Delete button now works. It opens a centered
  confirmation dialog over the content area (Yes/Cancel, with Cancel
  focused first so Enter alone never deletes); left/right or Tab toggle
  the choice, Enter activates it, and Escape cancels. Confirming removes
  the open jot's file, closes the editor, clears the sidebar highlight,
  and re-reads the list; a failed delete shows an error line.
  `deleteJot` in `src/logic/jot.ts` does the removal, renderer-free and
  unit-tested. The destructive Yes button highlights in the `danger`
  token: `Button` gained an optional `variant` (`"default" | "danger"`).
- Sidebar focus cue: while the jot list has the keyboard, the sidebar's
  left rule turns `primary` and the selected row is filled with it;
  without focus the row stays marked as `primary` text, so it is clear
  where the arrow keys will go.
- Sidebar: the list is re-read after every save that changed a jot's
  text — the Save button and the autosave that runs before switching
  jots or creating a new one — so the most recently edited file moves
  to the top of the modified-time order.
- Sidebar: the jot list is now selectable and linked to the editor.
  Shift+Tab moves the keyboard into the list, Up/Down highlight an entry
  with the `primary` background, and Enter opens it in the editor (Tab or
  Escape returns); a left click highlights a row, opens it, and focuses
  the editor. The highlighted row scrolls into view, creating or renaming
  a jot refreshes the list and selects the new file, and switching jots
  saves the open one's text first.
- Editor: the New file button now creates `untitled-<unixtimestamp>.txt`
  in the home folder (bumping the timestamp past any existing name, so
  no jot is overwritten) and opens it in an editor that fills the
  content area: an editable filename bar with a Rename button on its
  right (the bar's border highlights while either is focused, and typed
  text is sanitized into a safe file name), a multiline text area, and
  an action bar with Save on the left and Delete on the right. Rename
  commits the edited name to disk (edges trimmed, `.txt` added when
  missing, never overwriting another file) after saving the text area,
  then reloads the renamed file so the editor rebinds to it; Save
  writes the text back atomically.
  Tab/Shift+Tab walk the controls, the arrow keys bridge the filename
  bar and the text area (down commits a pending name first), and Enter
  activates the focused button; a successful rename hands the keyboard
  to the text area.
- Sidebar resize handle: the sidebar's right edge can be dragged with
  the mouse to resize the column, clamped so the sidebar keeps a minimum
  width and the content area stays usable. The handle shows a
  column-resize pointer and highlights with the `primary` token while
  hovered or dragged.
- Main-screen sidebar — the body now splits into two columns: a
  fixed-width sidebar on the left and the content area (wordmark plus
  the config setup form or New file button) on the right. The sidebar
  paints the `surface` background, so it reads as a separate panel from
  the terminal-background content area, and shows "sidebar content" as
  placeholder text for now.
- Config file — `~/.config/jotxt/config.json`, read once at startup,
  with `home_dir` as its only field (`~/jotxt` by default). Missing,
  unreadable, invalid, or incomplete files count as "not set up".
  Reading and writing live in `src/logic/config.ts`, renderer-free and
  unit-tested.
- Onboarding state: without a config the body shows the inline
  config setup form; with one it swaps it for a focused "▤ New file"
  button that opens the editor.
- `surface` theme token — the raised-surface background: the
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
