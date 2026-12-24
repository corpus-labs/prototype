// A code block's header: its language, which opens a picker, and a button that copies the code.
// The colors are in code-colors.ts.
import * as React from "react";
import type { EditorView } from "@milkdown/prose/view";

import { copyText } from "@/components/common";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LANGUAGES, languageLabel } from "@/lib/highlight";
import { cn } from "@/lib/utils";

import { CheckIcon, ChevronDownIcon, CopyIcon, SearchIcon } from "./icons";
import { partView, type Widget, type Widgets } from "./widgets";

export const codeView = (widgets: Widgets) =>
  partView(widgets, "code", () => {
    const dom = document.createElement("div");
    dom.className = "docs-code";
    const part = document.createElement("div");
    part.className = "docs-code-head";
    const pre = document.createElement("pre");
    // Besides the red lines, this keeps a Mac from making the quotes in it curly.
    pre.spellcheck = false;
    const text = document.createElement("code");
    pre.append(text);
    dom.append(part, pre);
    return { dom, part, text };
  });

function matches(query: string, language: { id: string; label: string }) {
  const q = query.trim().toLowerCase();
  return !q || language.label.toLowerCase().includes(q) || language.id.includes(q);
}

export function CodeHead({ widget, view }: { widget: Widget; view: EditorView }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  const list = React.useRef<HTMLDivElement>(null);
  const language = (widget.node.attrs.language as string) ?? "";
  const options = LANGUAGES.filter((l) => matches(query, l));

  React.useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const toggle = (next: boolean) => {
    setOpen(next);
    setQuery("");
    setActive(
      Math.max(
        0,
        LANGUAGES.findIndex((l) => l.id === language),
      ),
    );
  };

  const pick = (id: string) => {
    const pos = widget.getPos();
    if (pos !== undefined)
      view.dispatch(
        view.state.tr.setNodeMarkup(pos, undefined, { ...widget.node.attrs, language: id }),
      );
    setOpen(false);
    view.focus();
  };

  return (
    <>
      <Popover open={open} onOpenChange={toggle}>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label={`Language: ${languageLabel(language)}`}
              className="-ml-1.5 flex h-6 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors outline-none hover:bg-foreground/6 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground/6 data-popup-open:text-foreground"
            />
          }
        >
          {languageLabel(language)}
          <ChevronDownIcon className="size-3" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-52 gap-1 p-1">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const by = e.key === "ArrowDown" ? 1 : -1;
                  if (options.length) setActive((i) => (i + by + options.length) % options.length);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (options[active]) pick(options[active].id);
                }
              }}
              placeholder="Search languages"
              aria-label="Search languages"
              className="h-8 w-full bg-transparent pr-2 pl-7.5 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div
            ref={list}
            role="listbox"
            aria-label="Languages"
            className="-mx-1 max-h-64 overflow-y-auto border-t px-1 pt-1"
          >
            {options.length === 0 && (
              <p className="px-2 py-1.5 text-sm text-muted-foreground">No language matches.</p>
            )}
            {options.map((l, i) => (
              <button
                key={l.id || "plain"}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(l.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm outline-none",
                  i === active && "bg-accent text-accent-foreground",
                )}
              >
                {l.label}
                {l.id === language && <CheckIcon className="size-4" />}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <button
        type="button"
        aria-label={copied ? "Copied" : "Copy the code"}
        title={copied ? "Copied" : "Copy the code"}
        onClick={() => {
          void copyText(widget.node.textContent).then((ok) => {
            setCopied(ok);
            window.setTimeout(() => setCopied(false), 1400);
          });
        }}
        className="ml-auto -mr-1.5 flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-foreground/6 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
      </button>
    </>
  );
}
