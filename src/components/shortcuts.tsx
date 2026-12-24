// Every key the editor knows, one press away: ⌘/ anywhere, or the page's menu.
import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { ALT, isMod, MOD, SHIFT } from "@/lib/keys";
import { shared } from "@/lib/shared";

const open = shared(false);
export const showShortcuts = () => open.set(true);

const GROUPS: [string, [string, string][]][] = [
  [
    "Write",
    [
      ["Add a block", "/"],
      ["Link to a page", "[["],
      ["Link to a section of it", "[[ then #"],
      ["Bold", `${MOD}B`],
      ["Italic", `${MOD}I`],
      ["Code", `${MOD}E`],
      ["Strikethrough", `${MOD}${ALT}X`],
      ["Link", `${MOD}K`],
      ["Line break", `${SHIFT}Enter`],
    ],
  ],
  [
    "Turn a block into",
    [
      ["Text", `${MOD}${ALT}0`],
      ["Heading, by size", `${MOD}${ALT}1 to 3`],
      ["Numbered list", `${MOD}${ALT}7`],
      ["Bulleted list", `${MOD}${ALT}8`],
      ["To-do list", `${MOD}${ALT}9`],
      ["Code block", `${MOD}${ALT}C`],
    ],
  ],
  [
    "Work with blocks",
    [
      ["Select the block", "Esc"],
      ["Select the next one", "↑ or ↓"],
      ["Move it", `${ALT}${SHIFT}↑ or ↓`],
      ["Duplicate it", `${MOD}D`],
      ["Check off a to-do", `${MOD}Enter`],
      ["Undo", `${MOD}Z`],
    ],
  ],
  [
    "Get around",
    [
      ["Search everything", `${MOD}K`],
      ["Show or hide the sidebar", `${MOD}\\`],
      ["These shortcuts", `${MOD}/`],
    ],
  ],
];

export function Shortcuts() {
  const shown = open.use();
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!isMod(e) || e.altKey || e.key !== "/") return;
      e.preventDefault();
      open.set((now) => !now);
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, []);
  return (
    <Dialog open={shown} onOpenChange={open.set}>
      <DialogContent className="max-h-[calc(100svh-4rem)] overflow-y-auto p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-[-0.02em]">
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Markdown works as you type it: ## for a heading, - for a list, &gt; for a quote.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 grid gap-x-12 gap-y-7 sm:grid-cols-2">
          {GROUPS.map(([title, keys]) => (
            <section key={title}>
              <h3 className="text-sm font-medium">{title}</h3>
              <dl className="mt-2 grid text-sm">
                {keys.map(([what, key]) => (
                  <div key={what} className="flex items-center justify-between gap-4 py-1">
                    <dt className="text-muted-foreground">{what}</dt>
                    <dd className="shrink-0">
                      <Kbd>{key}</Kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
