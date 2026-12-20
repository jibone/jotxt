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
  the dividers. Split into two columns: the content area on the left
  and the sidebar on the right.
- **Sidebar** — the body's right column (`src/ui/sidebar.tsx`): a
  full-height panel painted with the `surface` background so it reads
  as separate from the terminal-background content area beside it. It
  composes the sidebar's widgets — today just the home folder's jot
  list (see **Jot list**) — with more to stack above it later. Its left edge is
  a drag handle: dragging it with the mouse resizes the column within
  bounds (both the sidebar and the content area keep a minimum width),
  and it highlights with the `primary` token while the sidebar has the
  keyboard, or is hovered or dragged.
- **Content area** — the body's left column
  (`src/ui/content-area.tsx`): the screen's main content, the wordmark
  plus one of three states — the config setup form while no config
  exists, the New file button once one does, or the editor for an open
  jot.
- **Pane focus** — which body column owns the keyboard: the content
  area or the sidebar. Shift+Tab from the editor moves it to the
  sidebar; Tab, Enter, or Escape in the sidebar gives it back. The
  inactive column keeps its state but takes no keys, and its focused
  controls render unfocused. The sidebar shows focus with a `primary`
  left rule and a filled selected row; without focus the row stays
  marked as `primary` text.
- **Editor** — the content area's jotting state
  (`src/ui/editor.tsx`, wired by `src/ui/editor-controller.ts`): the
  filename bar on top, the text area filling the middle, and the action
  bar at the bottom. The text area is focused on open; Tab walks the
  controls, Shift+Tab leaves the editor for the sidebar list, and the
  arrow keys bridge the filename bar and the text area (up from the
  first line returns to the search, down from the search walks its
  results).
- **Filename bar** — the editor's full-width top row
  (`src/ui/filename-bar.tsx`): the fast file search and the rename form
  in one. Searching, the input filters the home folder's jots as you
  type (case-insensitive on the title, exact matches first, a spaced
  query also matching dashed names); a dropdown under it lists the
  matches with the highlighted one marked. Up/Down move the highlight,
  Enter opens it immediately (the open jot's draft is saved first),
  Escape clears the query, and the input's placeholder is the open
  jot's name. The contextual button at its right end reads Rename while
  the query is empty, Open when the query names an existing jot, and New
  file otherwise. Clicking Rename turns the row into
  `Rename: <input>` with Save and Cancel at the right: Save commits the
  name, Cancel returns to the search. Its rounded border uses the
  `surface` token, turning `primary` while any of its controls owns the
  keyboard. The dropdown is a display-only OpenTUI `select`: the input
  keeps the keyboard, so the select never steals typing (and its rows
  are keyboard-picked, not clicked).
- **Text area** — the editor's multiline plain-text input filling the
  space between the bars: the jot itself.
- **Action bar** — the editor's bottom row: the Save button on the
  left and the Delete button on the right.
- **Rename form** — the filename bar's second face, entered from the
  Rename button: `Rename:` and the editable name, with Save and Cancel.
  Save saves the text area, commits the name (edges trimmed, `.txt`
  added when missing) and renames the file on disk, refusing to
  overwrite another file; a successful rename reloads the renamed file
  so the editor rebinds to it, and an unusable or taken name shows an
  error line and keeps the form. Cancel returns to the search.
- **Save button** — the action bar's left button: writes the text
  area's contents back to the jot's file, atomically. A failed write
  shows an error line.
- **Delete button** — the action bar's right button: opens the
  **confirm dialog** instead of deleting immediately. Confirming
  removes the open jot's file, opens the next most recent jot (the
  content area returns to the New file button when none remain),
  clears the sidebar highlight, and re-reads the list; a failed delete
  keeps the editor open with an error line.
- **Confirm dialog** — the centered Yes/Cancel box the Delete button
  opens, drawn over the content area so clicks can't reach the editor
  behind it. Cancel starts focused, so Enter alone never destroys a
  jot; left/right or Tab toggle the choice, Enter activates it, and
  Escape cancels. The destructive Yes button highlights in the
  `danger` token instead of `primary`. It is presentational (the
  editor routes the keys), like the buttons it holds.
- **Wordmark** — the ASCII-font app name centered in the body, drawn
  row by row (each row a clipped copy of the whole wordmark) so its
  strokes can fade from top to bottom.
- **Divider** — the full-width, one-row rule between header and body,
  and between body and footer; also used to underline entries inside a
  panel (the sidebar list). Takes an optional `borderColor`,
  defaulting to the `border` token.
- **Config setup** — the body's unconfigured content, the inline
  first-run form under the wordmark: the note "No config detected", a
  `home_dir` field row (label plus an input prefilled with `~/jotxt`),
  the Create config file button, and the config path hint. Enter in
  the input, or on the button after Tab or the down arrow moves focus
  to it, creates the config file and the home folder it names; a
  failed write shows an error line.
- **Create config file button** — the button under the field row. Tab
  or the down arrow from the input focuses it; Enter or a left-button
  mouse click submits the form.
- **Config path hint** — the muted line under the button naming where
  the config lives: `~/.config/jotxt/config.json`.
- **New file button** — the focused `▤ New file` button that replaces
  the config setup form once a config exists and no jot is open (an empty
  home folder at startup, or after the last jot is deleted). Pressing it
  (a left-button click, or Enter routed by the content area) creates a
  new untitled jot in the home folder and opens it in the editor,
  refreshing the sidebar list and selecting the new jot. While a jot is
  open, the filename bar's New file action creates named jots instead.
- **Placeholder** — obvious stand-in text or markup meant to be
  replaced with real content. Placeholder strings live in named
  `*_PLACEHOLDER` constants or prop defaults next to their component.

## App concepts

- **Config file** — the app's persisted configuration at
  `~/.config/jotxt/config.json`: JSON with `home_dir` today, more
  fields as the app grows. Read once at startup; a missing,
  unreadable, invalid, or incomplete file counts as "not set up" and
  shows the config setup form. The form writes it.
- **Home folder** — the folder jotxt keeps its jots in, recorded as
  `home_dir` in the config file (`~/jotxt` by default). Creating the
  config creates the folder (expanding `~`) and the config file.
- **Jot file** — a plain-text file in the home folder. A new one is
  named `untitled-<unixtimestamp>.txt` (Unix seconds); when that name
  already exists the timestamp is bumped to the next free one, so no
  jot is ever overwritten. `src/logic/jot.ts` creates, saves, deletes,
  and lists them.
- **Selected jot / open jot** — the selected jot is the sidebar entry
  highlighted with the `primary` background; the open jot is the one the
  editor shows. They can differ while browsing: the arrow keys move the
  highlight and Enter opens it, while a click opens the row directly.
  At startup the most recently edited jot opens automatically (an empty
  folder shows the New file button instead). Creating or renaming a jot
  moves both to the new file, and opening another jot first saves the
  open one's latest text, so switching never loses a draft.

- **Jot list** — the sidebar's list of jots (`JotList` in
  `src/ui/jot-list.tsx`, fed by `listJots` in `src/logic/jot.ts`):
  every regular `.txt` file in the home folder,
  titled by its file name without the `.txt` extension, most recently
  modified first (ties ordered by title). Each entry is a full-width
  row underlined by a divider; the selected jot is filled with the
  `primary` background while the list has focus (and kept scrolled into
  view), and shown as `primary` text otherwise. A left click selects
  a row, opens it in the editor, and moves the keyboard there; with the
  list focused, Up/Down move the selection and Enter opens it. The list
  scrolls when it outgrows the panel,
  and a missing or unreadable folder lists nothing. It is read at mount,
  whenever the config changes, and after a jot is created, renamed,
  deleted, or saved with changed content, so the most recently edited
  jot sits on top; merely opening a jot leaves the order alone, and file
  changes made outside the app are not watched yet.

## Widgets

- **Button** — a filled chip, no border, one cell of padding left
  and right (`src/ui/button.tsx`). It paints three looks: **idle**
  (`surface` fill, plain text), **hover** (`muted` fill, accent
  text — mouse over/out), and **focused** (accent fill,
  `surface` text). The accent is `primary`, or `danger` for the
  destructive `variant`. Focused beats hover. Left-button clicks press
  it and swap the terminal pointer style on hover; Enter activation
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
- **Surface** — the raised-surface background token: the terminal's
  reported background tinted 15% toward its muted slot, so panels and
  buttons read as raised while staying a shade of the user's own
  scheme. The conventional dim panel slot (8, bright black) when the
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
