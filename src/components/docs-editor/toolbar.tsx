// The bar over selected text: what the block is, which can be turned into another kind, then
// the text's own formatting. Blocks are added with the slash menu and the gutter, so the page
// needs no fixed toolbar.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ALT, MOD } from "@/lib/keys";
import { cn } from "@/lib/utils";

import type { BlockKind } from "./blocks";
import {
  BoldIcon,
  CheckIcon,
  ChevronDownIcon,
  CodeIcon,
  ItalicIcon,
  LinkIcon,
  StrikeIcon,
  type EditorIcon,
} from "./icons";
import { kindsFor } from "./kinds";

export type Mark = "strong" | "emphasis" | "strike" | "code";

/** What's selected right now, so every control can show its state. */
export type Marks = Record<Mark, boolean> & { link: string | null };

function Tool({
  label,
  keys,
  icon: Icon,
  on,
  onPress,
}: {
  label: string;
  keys: string;
  icon: EditorIcon;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            aria-pressed={on}
            // Keep the editor's selection while clicking.
            onMouseDown={(e) => e.preventDefault()}
            onClick={onPress}
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              on && "bg-accent text-foreground",
            )}
          >
            <Icon className="size-4" />
          </button>
        }
      />
      <TooltipContent>
        {label} {keys}
      </TooltipContent>
    </Tooltip>
  );
}

export function SelectionBar({
  kind,
  marks,
  mdx,
  onKind,
  onMark,
  onLink,
  editorElement,
}: {
  kind: BlockKind | null;
  marks: Marks;
  mdx: boolean;
  onKind: (kind: BlockKind) => void;
  onMark: (mark: Mark) => void;
  onLink: () => void;
  /** The editable text, which gets focus back when the menu closes. */
  editorElement: () => HTMLElement | null;
}) {
  const kinds = kindsFor(mdx);
  const current = kinds.find((k) => k.id === kind);
  return (
    <div
      role="toolbar"
      aria-label="Format"
      className="flex items-center gap-0.5 rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              className="flex h-7 shrink-0 items-center gap-1 rounded-md pr-1.5 pl-2 text-[13px] whitespace-nowrap outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-accent"
              aria-label={`Turn into another kind of block, now ${current?.label ?? "text"}`}
            />
          }
        >
          {current?.label ?? "Text"}
          <ChevronDownIcon className="size-3 text-muted-foreground" />
        </DropdownMenuTrigger>
        {/* Closing hands focus back to the text, so typing carries on in the new block. */}
        <DropdownMenuContent align="start" className="w-60" finalFocus={editorElement}>
          {kinds.map((k) => (
            <DropdownMenuItem key={k.id} onClick={() => onKind(k.id)}>
              <k.icon />
              {k.label}
              {k.id === kind ? (
                <CheckIcon className="ml-auto" />
              ) : (
                k.keys && <DropdownMenuShortcut>{k.keys}</DropdownMenuShortcut>
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-border" />
      <Tool
        label="Bold"
        keys={`${MOD}B`}
        icon={BoldIcon}
        on={marks.strong}
        onPress={() => onMark("strong")}
      />
      <Tool
        label="Italic"
        keys={`${MOD}I`}
        icon={ItalicIcon}
        on={marks.emphasis}
        onPress={() => onMark("emphasis")}
      />
      <Tool
        label="Strikethrough"
        keys={`${MOD}${ALT}X`}
        icon={StrikeIcon}
        on={marks.strike}
        onPress={() => onMark("strike")}
      />
      <Tool
        label="Code"
        keys={`${MOD}E`}
        icon={CodeIcon}
        on={marks.code}
        onPress={() => onMark("code")}
      />
      <Tool label="Link" keys={`${MOD}K`} icon={LinkIcon} on={!!marks.link} onPress={onLink} />
    </div>
  );
}
