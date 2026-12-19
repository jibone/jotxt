import { MouseButton } from "@opentui/core"
import type { ColorInput, ScrollBoxRenderable } from "@opentui/core"
import { For, createEffect } from "solid-js"
import type { Component } from "solid-js"
import type { JotSummary } from "../logic/jot"
import { Divider } from "./divider"
import { useTheme } from "./theme-provider"

export interface JotListProps {
  /** The home folder's jots, newest first. */
  jots: JotSummary[]
  /** Path of the highlighted jot, or null when nothing is selected. */
  selectedPath: string | null
  /** Whether the list owns the keyboard: the selected row is filled
   *  with `primary` while it does, and painted as `primary` text while
   *  it does not. */
  focused: boolean
  /** Highlights a jot: a left click on its row, or the arrow keys the
   *  owning screen routes here. */
  onSelect: (path: string) => void
}

/** The jot list: one name per row, each underlined by a subtle divider,
 *  scrolling instead of letting Yoga shrink name rows away when the
 *  folder holds more jots than the panel has rows. The selected row is
 *  kept in view as the selection moves; it is filled with the `primary`
 *  background while the list has the keyboard and shown as `primary`
 *  text otherwise, so it stays marked without claiming focus. */
export const JotList: Component<JotListProps> = (props) => {
  const t = useTheme()
  let box: ScrollBoxRenderable | undefined

  const selectedIndex = (): number =>
    props.jots.findIndex((jot) => jot.path === props.selectedPath)

  // Scroll the highlighted row into view whenever the selection moves
  // (or the list reorders under it).
  createEffect(() => {
    const index = selectedIndex()
    if (index < 0 || box === undefined) return
    box.scrollChildIntoView(`jot-row-${index}`, { align: "nearest" })
  })

  return (
    <scrollbox
      ref={(el) => (box = el)}
      flexGrow={1}
      flexBasis={0}
      minHeight={0}
    >
      <For each={props.jots}>
        {(jot, index) => {
          const selected = (): boolean => jot.path === props.selectedPath
          const filled = (): boolean => selected() && props.focused
          const labelFg = (): ColorInput => {
            if (filled()) return t().surface
            if (selected()) return t().primary
            return t().fg
          }
          return (
            <>
              <box
                id={`jot-row-${index()}`}
                width="100%"
                flexShrink={0}
                backgroundColor={filled() ? t().primary : undefined}
                onMouseUp={(event) => {
                  if (event.button === MouseButton.LEFT)
                    props.onSelect(jot.path)
                }}
              >
                <text
                  wrapMode="none"
                  width="100%"
                  selectable={false}
                  fg={labelFg()}
                  bg={filled() ? t().primary : undefined}
                >
                  {jot.title}
                </text>
              </box>
              <Divider borderColor={t().muted} />
            </>
          )
        }}
      </For>
    </scrollbox>
  )
}
