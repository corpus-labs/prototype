// The icon in front of a callout. It's a button: it opens the five kinds GitHub knows.
import type { EditorView } from "@milkdown/prose/view";

import { CALLOUT_TONES, type CalloutTone } from "@core/markdown/callouts";
import { TONES } from "@/components/callout-tones";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { deleteBlock, turnInto } from "./blocks";
import { CheckIcon, TextIcon, TrashIcon } from "./icons";
import { partView, type Widget, type Widgets } from "./widgets";

export const calloutView = (widgets: Widgets) =>
  partView(
    widgets,
    "callout",
    () => {
      const dom = document.createElement("div");
      dom.className = "docs-callout";
      const part = document.createElement("div");
      part.className = "docs-callout-icon";
      const text = document.createElement("div");
      text.className = "docs-callout-body";
      dom.append(part, text);
      return { dom, part, text };
    },
    (dom, node) => {
      dom.dataset.callout = node.attrs.tone as string;
    },
  );

export function CalloutTonePicker({ widget, view }: { widget: Widget; view: EditorView }) {
  const tone = widget.node.attrs.tone as CalloutTone;
  const { icon: Icon, color, label } = TONES[tone] ?? TONES.note;
  const spot = () => {
    const pos = widget.getPos();
    const node = pos === undefined ? null : view.state.doc.nodeAt(pos);
    return node ? { pos: pos!, node } : null;
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={`${label}. Change the kind of callout`}
            title="Change the kind of callout"
            className={cn(
              "-m-1 flex size-7 items-center justify-center rounded-md transition-colors outline-none hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground/8",
              color,
            )}
          />
        }
      >
        <Icon className="size-[19px]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44" finalFocus={() => view.dom}>
        {CALLOUT_TONES.map((id) => {
          const option = TONES[id];
          return (
            <DropdownMenuItem
              key={id}
              onClick={() => {
                const now = spot();
                if (now)
                  view.dispatch(view.state.tr.setNodeMarkup(now.pos, undefined, { tone: id }));
              }}
            >
              <option.icon className={option.color} />
              {option.label}
              {id === tone && <CheckIcon className="ml-auto" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            const now = spot();
            if (now) turnInto(view, "text", now);
          }}
        >
          <TextIcon />
          Turn into text
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            const now = spot();
            if (now) deleteBlock(view, now);
          }}
        >
          <TrashIcon />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
