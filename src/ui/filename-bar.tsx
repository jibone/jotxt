import type { InputRenderable, SelectOption } from "@opentui/core"
import type { Component } from "solid-js"
import { Show } from "solid-js"
import type { JotSummary } from "../logic/jot"
import { sanitizeFileName } from "../logic/jot"
import { Button } from "./button"
import { useTheme } from "./theme-provider"

/** How many search results the dropdown shows before it scrolls. */
const MAX_RESULTS = 8

/** The filename bar's two faces: the file search (with the contextual
 *  action button) and the rename form. */
export type FilenameBarMode = "search" | "rename"

export interface FilenameBarProps {
  mode: FilenameBarMode
  /** The open jot's file name: the search placeholder, and the rename
   *  input's draft while renaming. */
  name: string
  /** The search text: it filters the home folder's jots. */
  query: string
  /** The jots matching `query`, best match first. */
  matches: JotSummary[]
  /** Index of the highlighted match. */
  highlighted: number
  /** Label of the search row's right button: Rename (empty query),
   *  Open (the query names an existing jot), or New file. */
  actionLabel: string
  searchFocused: boolean
  actionFocused: boolean
  renameInputFocused: boolean
  renameSaveFocused: boolean
  renameCancelFocused: boolean
  onQueryChange: (value: string) => void
  onOpenMatch: (path: string) => void
  onAction: () => void
  onSearchFocus: () => void
  onRenameInputFocus: () => void
  onRenameDraft: (value: string) => void
  onRenameSave: () => void
  onRenameCancel: () => void
  searchInputRef?: (input: InputRenderable) => void
}

interface SearchRowProps {
  name: string
  query: string
  actionLabel: string
  searchFocused: boolean
  actionFocused: boolean
  onQueryChange: (value: string) => void
  onAction: () => void
  onSearchFocus: () => void
  searchInputRef?: (input: InputRenderable) => void
}

/** The search face's row: the filtering input and the contextual
 *  button. */
const SearchRow: Component<SearchRowProps> = (props) => {
  const t = useTheme()
  return (
    <>
      <box
        flexGrow={1}
        flexBasis={0}
        paddingX={1}
        backgroundColor={t().fg}
        onMouseDown={() => props.onSearchFocus()}
      >
        <input
          ref={(el) => props.searchInputRef?.(el)}
          width="100%"
          value={props.query}
          placeholder={props.name}
          focused={props.searchFocused}
          textColor={t().fg}
          focusedTextColor={t().fg}
          cursorColor={t().cursor}
          onInput={(value) => props.onQueryChange(value)}
        />
      </box>
      <box marginLeft={1}>
        <Button
          label={props.actionLabel}
          focused={props.actionFocused}
          onPress={props.onAction}
        />
      </box>
    </>
  )
}

interface RenameRowProps {
  name: string
  inputFocused: boolean
  saveFocused: boolean
  cancelFocused: boolean
  onInputFocus: () => void
  onDraft: (value: string) => void
  onSave: () => void
  onCancel: () => void
}

/** The rename face's row: the label, the sanitized input, and the
 *  Save/Cancel pair. */
const RenameRow: Component<RenameRowProps> = (props) => {
  const t = useTheme()
  let input: InputRenderable | undefined
  return (
    <>
      <text fg={t().muted}>Rename:</text>
      <box
        flexGrow={1}
        flexBasis={0}
        marginLeft={1}
        paddingX={1}
        backgroundColor={t().fg}
        onMouseDown={() => props.onInputFocus()}
      >
        <input
          ref={(el) => (input = el)}
          width="100%"
          value={props.name}
          focused={props.inputFocused}
          textColor={t().fg}
          focusedTextColor={t().fg}
          cursorColor={t().cursor}
          onInput={(value) => {
            const clean = sanitizeFileName(value)
            // Reset the renderable itself when sanitizing drops a
            // character: the controlled value can't repaint when the
            // clean text equals the previous draft.
            if (clean !== value && input !== undefined) input.value = clean
            props.onDraft(clean)
          }}
          onSubmit={() => props.onSave()}
        />
      </box>
      <box marginLeft={1}>
        <Button
          label="Save"
          focused={props.saveFocused}
          onPress={props.onSave}
        />
      </box>
      <box marginLeft={1}>
        <Button
          label="Cancel"
          focused={props.cancelFocused}
          onPress={props.onCancel}
        />
      </box>
    </>
  )
}

interface SearchDropdownProps {
  matches: JotSummary[]
  highlighted: number
  onOpenMatch: (path: string) => void
}

/** The results dropdown: a display-only `select` (the input keeps focus
 *  and typing) listing the matches, the highlighted one marked. */
const SearchDropdown: Component<SearchDropdownProps> = (props) => {
  const t = useTheme()
  const options = (): SelectOption[] =>
    props.matches.map((jot) => ({
      name: jot.title,
      description: "",
      value: jot.path,
    }))
  return (
    <box
      position="absolute"
      top={3}
      left={0}
      width="100%"
      zIndex={2}
      border
      borderStyle="rounded"
      borderColor={t().surface}
      backgroundColor={t().surface}
      paddingX={1}
    >
      <Show
        when={props.matches.length > 0}
        fallback={
          <text fg={t().muted} wrapMode="none">
            No matches
          </text>
        }
      >
        <select
          width="100%"
          height={Math.min(props.matches.length, MAX_RESULTS)}
          options={options()}
          selectedIndex={props.highlighted}
          focused={false}
          showDescription={false}
          showSelectionIndicator={true}
          showScrollIndicator={props.matches.length > MAX_RESULTS}
          wrapSelection={false}
          backgroundColor={t().surface}
          textColor={t().fg}
          focusedBackgroundColor={t().surface}
          focusedTextColor={t().fg}
          selectedBackgroundColor={t().primary}
          selectedTextColor={t().surface}
          onSelect={(_, option) => {
            if (option !== null && typeof option.value === "string") {
              props.onOpenMatch(option.value)
            }
          }}
        />
      </Show>
    </box>
  )
}

/** The editor's top bar. In search mode it is a fast file switcher: an
 *  input filtering the home folder's jots, a dropdown of the matches,
 *  and a contextual button on the right (Rename while the query is
 *  empty, Open when it names an existing jot, New file otherwise). In
 *  rename mode the row becomes `Rename: <input>` with Save and Cancel at
 *  its right. The rounded border highlights with the `primary` token
 *  while any of the bar's controls owns the keyboard. */
export const FilenameBar: Component<FilenameBarProps> = (props) => {
  const t = useTheme()
  const barFocused = (): boolean =>
    props.searchFocused ||
    props.actionFocused ||
    props.renameInputFocused ||
    props.renameSaveFocused ||
    props.renameCancelFocused

  return (
    <box width="100%" flexDirection="column" zIndex={1}>
      <box
        width="100%"
        flexDirection="row"
        alignItems="center"
        border
        borderStyle="rounded"
        borderColor={barFocused() ? t().primary : t().surface}
      >
        <Show
          when={props.mode === "search"}
          fallback={
            <RenameRow
              name={props.name}
              inputFocused={props.renameInputFocused}
              saveFocused={props.renameSaveFocused}
              cancelFocused={props.renameCancelFocused}
              onInputFocus={props.onRenameInputFocus}
              onDraft={props.onRenameDraft}
              onSave={props.onRenameSave}
              onCancel={props.onRenameCancel}
            />
          }
        >
          <SearchRow
            name={props.name}
            query={props.query}
            actionLabel={props.actionLabel}
            searchFocused={props.searchFocused}
            actionFocused={props.actionFocused}
            onQueryChange={props.onQueryChange}
            onAction={props.onAction}
            onSearchFocus={props.onSearchFocus}
            searchInputRef={props.searchInputRef}
          />
        </Show>
      </box>

      {/* The dropdown overlays the text area instead of pushing it
          down; the bar's zIndex keeps it painted above later siblings. */}
      <Show when={props.mode === "search" && props.searchFocused}>
        <SearchDropdown
          matches={props.matches}
          highlighted={props.highlighted}
          onOpenMatch={props.onOpenMatch}
        />
      </Show>
    </box>
  )
}
