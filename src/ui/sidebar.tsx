import { useRenderer, useTerminalDimensions } from "@opentui/solid"
import { createSignal } from "solid-js"
import type { Component } from "solid-js"
import { useTheme } from "./theme-provider"

/** Placeholder text — swap when real sidebar content lands. */
const SIDEBAR_PLACEHOLDER = "sidebar content"

/** Starting width of the sidebar column, in cells. */
const SIDEBAR_WIDTH = 20

/** Resize bounds: the sidebar never gets narrower than this, and the
 *  content area always keeps at least its own minimum. */
const MIN_SIDEBAR_WIDTH = 15
const MIN_CONTENT_WIDTH = 50

/** The main screen body's left column: a full-height panel with a
 *  distinct background that separates it from the content area on its
 *  right. Its right edge is a drag handle that resizes the column.
 *  Placeholder text for now. */
export const Sidebar: Component = () => {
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
  const handleActive = (): boolean => hovered() || resizing()

  return (
    <box
      width={width()}
      height="100%"
      flexShrink={0}
      flexDirection="row"
      backgroundColor={t().surface}
    >
      <box
        flexGrow={1}
        flexBasis={0}
        flexDirection="column"
        paddingX={1}
        paddingTop={1}
      >
        <text wrapMode="none" fg={t().muted}>
          {SIDEBAR_PLACEHOLDER}
        </text>
      </box>
      {/* Right edge: drag to resize the column. The sidebar starts at
          the terminal's left edge, so the pointer's column is the new
          width minus one. */}
      <box
        width={1}
        height="100%"
        flexShrink={0}
        border={["left"]}
        borderStyle="single"
        borderColor={handleActive() ? t().primary : t().surface}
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
          setRequestedWidth(event.x + 1)
        }}
        onMouseDragEnd={() => {
          setResizing(false)
          if (!hovered()) renderer.setMousePointer("default")
        }}
      />
    </box>
  )
}
