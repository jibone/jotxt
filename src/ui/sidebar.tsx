import { useRenderer, useTerminalDimensions } from "@opentui/solid"
import { createSignal } from "solid-js"
import type { Component } from "solid-js"
import type { JotSummary } from "../logic/jot"
import { JotList } from "./jot-list"
import { useTheme } from "./theme-provider"

/** Starting width of the sidebar column, in cells. */
const SIDEBAR_WIDTH = 24

/** Resize bounds: the sidebar never gets narrower than this, and the
 *  content area always keeps at least its own minimum. */
const MIN_SIDEBAR_WIDTH = 20
const MIN_CONTENT_WIDTH = 50

export interface SidebarProps {
  /** The home folder's jots, newest first. */
  jots: JotSummary[]
  /** Path of the highlighted jot, or null when nothing is selected. */
  selectedPath: string | null
  /** Whether the sidebar owns the keyboard; its edge and list brighten
   *  while it does. */
  focused: boolean
  /** Highlights a jot: a left click on its row. */
  onSelect: (path: string) => void
}

/** The main screen body's right column: a full-height panel with a
 *  distinct background that separates it from the content area on its
 *  left. It composes the sidebar's widgets — today just the home
 *  folder's jot list (see `JotList`) — above which more will stack. Its
 *  left edge is a drag handle that resizes the column and lights up
 *  with the `primary` token while the sidebar has the keyboard, is
 *  hovered, or is being dragged. */
export const Sidebar: Component<SidebarProps> = (props) => {
  const t = useTheme()
  const renderer = useRenderer()
  const dimensions = useTerminalDimensions()
  const [requestedWidth, setRequestedWidth] = createSignal(SIDEBAR_WIDTH)
  const [hovered, setHovered] = createSignal(false)
  const [resizing, setResizing] = createSignal(false)

  /** Clamped at read time, so a terminal resize also re-clamps it. */
  const width = (): number => {
    const max = Math.max(
      MIN_SIDEBAR_WIDTH,
      dimensions().width - MIN_CONTENT_WIDTH,
    )
    return Math.min(max, Math.max(MIN_SIDEBAR_WIDTH, requestedWidth()))
  }
  const handleActive = (): boolean => props.focused || hovered() || resizing()
  // Origin of an in-flight handle drag: the pointer column and the
  // width it started from. Dragging left widens the sidebar.
  let dragStartX = 0
  let dragStartWidth = 0

  return (
    <box
      width={width()}
      height="100%"
      flexShrink={0}
      flexDirection="row"
      backgroundColor={t().surface}
    >
      {/* Left edge: drag to resize the column. The width follows the
          pointer's delta from where the drag started, so the handle
          works wherever the sidebar is mounted. */}
      <box
        width={1}
        height="100%"
        flexShrink={0}
        border={["left"]}
        borderStyle="single"
        borderColor={handleActive() ? t().primary : t().surface}
        onMouseDown={(event) => {
          dragStartX = event.x
          dragStartWidth = width()
        }}
        onMouseOver={() => {
          setHovered(true)
          renderer.setMousePointer("col-resize")
          renderer.requestRender()
        }}
        onMouseOut={() => {
          setHovered(false)
          if (!resizing()) renderer.setMousePointer("default")
          renderer.requestRender()
        }}
        onMouseDrag={(event) => {
          setResizing(true)
          setRequestedWidth(dragStartWidth + (dragStartX - event.x))
        }}
        onMouseDragEnd={() => {
          setResizing(false)
          if (!hovered()) renderer.setMousePointer("default")
        }}
      />
      <box
        flexGrow={1}
        flexBasis={0}
        flexDirection="column"
        paddingX={1}
        paddingTop={1}
      >
        <JotList
          jots={props.jots}
          selectedPath={props.selectedPath}
          focused={props.focused}
          onSelect={props.onSelect}
        />
      </box>
    </box>
  )
}
