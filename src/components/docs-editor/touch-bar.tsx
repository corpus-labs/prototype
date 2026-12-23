// On a phone or a tablet, the tools a mouse finds in the gutter and over selected words. The
// bar sits on top of the keyboard while the text is being edited. Nothing in it takes the
// focus, so the keyboard stays open.
import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import type { BlockKind } from "./blocks";
import {
  ArrowLeftIcon,
  BoldIcon,
  ChevronDownIcon,
  CodeIcon,
  ItalicIcon,
  LinkIcon,
  PlusIcon,
  RedoIcon,
  TextIcon,
  UndoIcon,
  type EditorIcon,
} from "./icons";
import { kindsFor } from "./kinds";
import type { Mark, Marks } from "./toolbar";

/** Fingers, not a mouse. Read once: nobody swaps one for the other in the middle of a line. */
export const byTouch =
  typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

export const TOUCH_BAR_HEIGHT = 56;

/** The bottom of what can be seen, which is the top of the keyboard while it's open. */
export function visibleBottom() {
  const seen = window.visualViewport;
  return seen ? seen.offsetTop + seen.height : window.innerHeight;
}

function useKeyboardHeight() {
  const [height, setHeight] = React.useState(0);
  React.useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const read = () => setHeight(Math.max(0, Math.round(window.innerHeight - visibleBottom())));
    read();
    seen.addEventListener("resize", read);
    seen.addEventListener("scroll", read);
    return () => {
      seen.removeEventListener("resize", read);
      seen.removeEventListener("scroll", read);
    };
  }, []);
  return height;
}

const KEY =
  "flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2.5 text-sm whitespace-nowrap text-foreground/80 outline-none active:bg-accent disabled:opacity-35 aria-pressed:bg-accent aria-pressed:text-foreground";

function Key({
  label,
  icon: Icon,
  on,
  disabled,
  onPress,
  children,
}: {
  label?: string;
  icon: EditorIcon;
  on?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      // Keep the cursor, and the keyboard with it.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
      className={cn(KEY, !children && "w-9 px-0")}
    >
      <Icon className="size-5" />
      {children}
    </button>
  );
}

export function TouchBar({
  kind,
  marks,
  mdx,
  canUndo,
  canRedo,
  onAdd,
  onKind,
  onMark,
  onLink,
  onUndo,
  onRedo,
  onDone,
}: {
  kind: BlockKind | null;
  marks: Marks;
  mdx: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onAdd: () => void;
  onKind: (kind: BlockKind) => void;
  onMark: (mark: Mark) => void;
  onLink: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onDone: () => void;
}) {
  const keyboard = useKeyboardHeight();
  const [turning, setTurning] = React.useState(false);
  const kinds = kindsFor(mdx);
  const current = kinds.find((k) => k.id === kind);
  const Kind = current?.icon ?? TextIcon;
  return createPortal(
    <div
      role="toolbar"
      aria-label={turning ? "Turn into" : "Format"}
      className="fixed inset-x-0 z-40 flex items-center gap-1 border-t bg-background px-2"
      style={{ bottom: keyboard, height: TOUCH_BAR_HEIGHT }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
        {turning ? (
          <>
            <Key label="Back" icon={ArrowLeftIcon} onPress={() => setTurning(false)} />
            {kinds.map((k) => (
              <Key
                key={k.id}
                icon={k.icon}
                on={k.id === kind}
                onPress={() => {
                  onKind(k.id);
                  setTurning(false);
                }}
              >
                {k.label}
              </Key>
            ))}
          </>
        ) : (
          <>
            <Key label="Add a block" icon={PlusIcon} onPress={onAdd} />
            <button
              type="button"
              aria-label={`Turn into another kind of block, now ${current?.label ?? "text"}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setTurning(true)}
              className={cn(KEY, "gap-0.5 px-1.5")}
            >
              <Kind className="size-5" />
              <ChevronDownIcon className="size-3 text-muted-foreground" />
            </button>
            <Key label="Bold" icon={BoldIcon} on={marks.strong} onPress={() => onMark("strong")} />
            <Key
              label="Italic"
              icon={ItalicIcon}
              on={marks.emphasis}
              onPress={() => onMark("emphasis")}
            />
            <Key label="Link" icon={LinkIcon} on={!!marks.link} onPress={onLink} />
            <Key label="Code" icon={CodeIcon} on={marks.code} onPress={() => onMark("code")} />
            <Key label="Undo" icon={UndoIcon} disabled={!canUndo} onPress={onUndo} />
            <Key label="Redo" icon={RedoIcon} disabled={!canRedo} onPress={onRedo} />
          </>
        )}
      </div>
      <span aria-hidden className="h-6 w-px shrink-0 bg-border" />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onDone}
        className={cn(KEY, "font-medium")}
      >
        Done
      </button>
    </div>,
    document.body,
  );
}
