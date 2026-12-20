import type { KeyEvent } from "@opentui/core"
import { useKeyboard } from "@opentui/solid"
import { createEffect, createSignal } from "solid-js"
import type { Accessor, Component } from "solid-js"
import type { JotxtConfig } from "../logic/config"
import {
  createJot,
  createNamedJot,
  deleteJot,
  listJots,
  readJot,
  saveJot,
} from "../logic/jot"
import type { JotFile, JotSummary, RenamedJot } from "../logic/jot"
import { ContentArea } from "./content-area"
import { Divider } from "./divider"
import { Footer } from "./footer"
import { Header } from "./header"
import { Sidebar } from "./sidebar"

/** Which column owns the keyboard: the sidebar list or the content area. */
type Pane = "sidebar" | "content"

/** The home folder's jots plus the highlighted entry. */
interface JotListState {
  jots: Accessor<JotSummary[]>
  selectedPath: Accessor<string | null>
  /** Highlights a jot; null clears the highlight (e.g. after a delete). */
  select: (path: string | null) => void
  refresh: () => void
  moveSelection: (delta: 1 | -1) => void
}

/** The sidebar's list state: the home folder's jots, re-read on config
 *  changes and on demand, and the highlighted path. */
function createJotList(config: Accessor<JotxtConfig | null>): JotListState {
  const [jots, setJots] = createSignal<JotSummary[]>([])
  const [selectedPath, setSelectedPath] = createSignal<string | null>(null)

  const refresh = (): void => {
    const value = config()
    setJots(value === null ? [] : listJots(value.home_dir))
  }

  // Re-read whenever the config changes (e.g. setup just created it);
  // file changes made while the app runs are refreshed by their owners.
  createEffect(() => refresh())

  const selectedIndex = (): number =>
    jots().findIndex((jot) => jot.path === selectedPath())

  /** Moves the highlight by one jot, clamped to the list; with nothing
   *  selected, the first move lands on the near end. */
  const moveSelection = (delta: 1 | -1): void => {
    const list = jots()
    if (list.length === 0) return
    const index = selectedIndex()
    let next: number
    if (index === -1) {
      next = delta === 1 ? 0 : list.length - 1
    } else {
      next = Math.min(list.length - 1, Math.max(0, index + delta))
    }
    setSelectedPath(list[next]?.path ?? null)
  }

  return {
    jots,
    selectedPath,
    select: setSelectedPath,
    refresh,
    moveSelection,
  }
}

/** The open jot and the draft tracking behind switching files without
 *  losing text: the open file, the editor's latest text, and what is
 *  already on disk. */
interface OpenJotState {
  openJot: Accessor<JotFile | null>
  error: Accessor<string | null>
  setError: (message: string | null) => void
  /** Saves the editor's latest text when it changed; true when nothing
   *  can be lost or the write succeeded. */
  flush: () => boolean
  /** Makes `file` the open jot and highlights it in the list. */
  show: (file: JotFile) => void
  /** Opens `path`; true when it is now the open jot. */
  openAt: (path: string) => boolean
  /** Forgets the open jot (its file is gone) and clears the highlight. */
  close: () => void
  onContentChange: (content: string) => void
}

/** The open jot's identity and draft buffers, shared by the session's
 *  file operations. Every switch saves the editor's latest text first,
 *  so browsing files never loses a draft. */
function createOpenJot(list: JotListState): OpenJotState {
  const [openJot, setOpenJot] = createSignal<JotFile | null>(null)
  const [error, setError] = createSignal<string | null>(null)
  // The editor's latest text, kept off the reactive graph: only a file
  // switch reads it, to save the open jot before replacing it.
  let latestContent: string | null = null
  // What is already on disk for the open jot. A switch writes only when
  // the text differs, so merely opening another file leaves this file's
  // modified time (and the sidebar order) untouched.
  let savedContent: string | null = null

  /** A successful write re-reads the list so the saved jot moves to the
   *  top of the modified-time order. */
  const flush = (): boolean => {
    const current = openJot()
    if (current === null || latestContent === null) return true
    if (latestContent === savedContent) return true
    if (!saveJot(current.path, latestContent)) return false
    savedContent = latestContent
    list.refresh()
    return true
  }

  const show = (file: JotFile): void => {
    latestContent = file.content
    savedContent = file.content
    setOpenJot(file)
    list.select(file.path)
  }

  /** Records a workspace error and reports failure, for the file
   *  operations that return a boolean. */
  const fail = (message: string): false => {
    setError(message)
    return false
  }

  /** A failed save keeps the editor on the old jot so nothing is lost.
   *  Re-opening the jot that is already open is a no-op, keeping its
   *  cursor and draft. */
  const openAt = (path: string): boolean => {
    if (openJot()?.path === path) return true
    if (!flush()) return fail("Could not save file")
    const file = readJot(path)
    if (file === null) return fail("Could not open file")
    setError(null)
    show(file)
    return true
  }

  const close = (): void => {
    latestContent = null
    savedContent = null
    setOpenJot(null)
    list.select(null)
  }

  return {
    openJot,
    error,
    setError,
    flush,
    show,
    openAt,
    close,
    // A fresh edit supersedes the last failed save/open.
    onContentChange: (content) => {
      latestContent = content
      setError(null)
    },
  }
}

/** The jot open in the editor and the file operations that move it. */
interface JotSession {
  openJot: Accessor<JotFile | null>
  error: Accessor<string | null>
  /** Opens `path`; true when the editor now shows it. */
  openAt: (path: string) => boolean
  createAndOpen: () => boolean
  /** Creates a jot named after `name` and opens it; false when the name
   *  is unusable or taken. */
  createNamedAndOpen: (name: string) => boolean
  adoptRenamed: (renamed: RenamedJot, savedContent: string) => void
  /** Removes the open jot's file, closes it, and re-reads the list. */
  deleteOpen: () => void
  onContentChange: (content: string) => void
}

/** The session's file operations on top of the open jot. */
function createJotSession(
  config: Accessor<JotxtConfig | null>,
  list: JotListState,
): JotSession {
  const open = createOpenJot(list)

  /** Creates a jot (untitled, or named after `name`), refreshes the
   *  list, and opens it. */
  const createAndOpen = (name?: string): boolean => {
    const value = config()
    if (value === null) return false
    if (!open.flush()) {
      open.setError("Could not save file")
      return false
    }
    const created =
      name === undefined
        ? createJot(value.home_dir)
        : createNamedJot(value.home_dir, name)
    if (created === null) {
      open.setError("Could not create file")
      return false
    }
    open.setError(null)
    list.refresh()
    open.show(created)
    return true
  }

  /** Adopts a just-renamed jot: reloads it from disk, moves the
   *  highlight to its new path, and refreshes the list. */
  const adoptRenamed = (renamed: RenamedJot, savedContentArg: string): void => {
    const content = readJot(renamed.path)?.content ?? savedContentArg
    open.setError(null)
    open.show({ path: renamed.path, name: renamed.name, content })
    list.refresh()
  }

  /** Deletes the open jot after the editor's confirmation: the file is
   *  removed, the sidebar re-reads the folder, and the next most recent
   *  jot opens (or the editor closes when none remain). A failed delete
   *  keeps the editor open with the error line. */
  const deleteOpen = (): void => {
    const current = open.openJot()
    if (current === null) return
    if (!deleteJot(current.path)) {
      open.setError("Could not delete file")
      return
    }
    open.setError(null)
    open.close()
    list.refresh()
    const next = list.jots()[0]
    if (next !== undefined) open.openAt(next.path)
  }

  return {
    openJot: open.openJot,
    error: open.error,
    openAt: open.openAt,
    createAndOpen,
    createNamedAndOpen: (name) => createAndOpen(name),
    adoptRenamed,
    deleteOpen,
    onContentChange: open.onContentChange,
  }
}

/** What the pane router reads and triggers. */
interface PaneKeyContext {
  activePane: () => Pane
  hasConfig: () => boolean
  setActivePane: (pane: Pane) => void
  moveSelection: (delta: 1 | -1) => void
  openSelected: () => void
}

/** Routes a key to the active pane: Shift+Tab leaves the editor for the
 *  sidebar, the sidebar's arrows move its highlight, Enter opens the
 *  highlighted jot, and Tab or Escape gives the keyboard back to the
 *  editor without opening anything. */
function routePaneKey(key: KeyEvent, ctx: PaneKeyContext): void {
  if (
    key.name === "tab" &&
    key.shift &&
    ctx.activePane() === "content" &&
    ctx.hasConfig()
  ) {
    key.stopPropagation()
    ctx.setActivePane("sidebar")
    return
  }
  if (ctx.activePane() !== "sidebar") return
  if (key.name === "up" || key.name === "down") {
    key.stopPropagation()
    ctx.moveSelection(key.name === "down" ? 1 : -1)
    return
  }
  if (key.name === "return") {
    key.stopPropagation()
    ctx.openSelected()
    return
  }
  if (key.name === "tab" || key.name === "escape") {
    key.stopPropagation()
    ctx.setActivePane("content")
  }
}

export interface MainScreenProps {
  /** The loaded config, or null when no config is set up yet. */
  config: JotxtConfig | null
  /** Creates the config for a home folder; true when it was written. */
  onCreateConfig: (homeDir: string) => boolean
}

/** Main screen skeleton: header, divider, body, divider, footer. It also
 *  owns the workspace shared by the body's two columns: the home folder's
 *  jot list, the highlighted jot, the jot open in the editor, and which
 *  column has the keyboard. */
export const MainScreen: Component<MainScreenProps> = (props) => {
  const config = (): JotxtConfig | null => props.config
  const list = createJotList(config)
  const session = createJotSession(config, list)
  const [activePane, setActivePane] = createSignal<Pane>("content")

  // Startup: open the most recently edited jot once the config and the
  // list are ready. Afterwards the user drives which jot is open.
  let autoOpened = false
  createEffect(() => {
    if (autoOpened || config() === null) return
    const first = list.jots()[0]
    if (first === undefined) return
    autoOpened = true
    session.openAt(first.path)
  })

  const openJot = (path: string): boolean => {
    const opened = session.openAt(path)
    if (opened) setActivePane("content")
    return opened
  }

  const openSelected = (): void => {
    const path = list.selectedPath()
    if (path !== null) openJot(path)
  }

  const openNewJot = (): boolean => {
    const created = session.createAndOpen()
    if (created) setActivePane("content")
    return created
  }

  const createNamedAndOpen = (name: string): boolean => {
    const created = session.createNamedAndOpen(name)
    if (created) setActivePane("content")
    return created
  }

  useKeyboard((key) =>
    routePaneKey(key, {
      activePane,
      hasConfig: () => props.config !== null,
      setActivePane,
      moveSelection: list.moveSelection,
      openSelected,
    }),
  )

  return (
    <box width="100%" height="100%" flexDirection="column">
      <Header />

      <Divider />
      {/* Body: the area between the dividers, split into the content
          column and the sidebar column. */}
      <box flexGrow={1} flexBasis={0} flexDirection="row">
        <ContentArea
          config={props.config}
          onCreateConfig={props.onCreateConfig}
          active={activePane() === "content"}
          jot={session.openJot()}
          error={session.error()}
          jots={list.jots()}
          onCreateJot={openNewJot}
          onOpenJot={openJot}
          onCreateNamedJot={createNamedAndOpen}
          onRenamed={session.adoptRenamed}
          onContentChange={session.onContentChange}
          onSaved={() => list.refresh()}
          onDeleted={session.deleteOpen}
          onFocusContent={() => setActivePane("content")}
        />

        <Sidebar
          jots={list.jots()}
          selectedPath={list.selectedPath()}
          focused={activePane() === "sidebar"}
          onSelect={openJot}
        />
      </box>

      <Divider />

      <Footer />
    </box>
  )
}
