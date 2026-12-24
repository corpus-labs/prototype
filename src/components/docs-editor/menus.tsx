// The menus that open while typing: `/` for blocks and `[[` for pages. Both are one list with
// one keyboard model, which lives in the editor. Also the link form in the selection bar.
import * as React from "react";
import type { EditorView } from "@milkdown/prose/view";

import { relativeLink } from "@core/markdown/links";
import type { Heading } from "@core/markdown/outline";
import { cn } from "@/lib/utils";

import { FileTextIcon, LinkIcon, type EditorIcon } from "./icons";

/** A page the editor can link to. */
export type LinkTarget = {
  title: string;
  path: string;
  folder: string;
  description?: string;
  /** Where it opens in the app. */
  route?: string;
  /** Its headings, for links to one of them. Read when they're asked for. */
  sections?: () => Heading[];
  /** Its Markdown, for finding what it links to. */
  body?: string;
};

/** One row of a menu. */
export type MenuItem = {
  id: string;
  label: string;
  icon: EditorIcon;
  /** The group it's listed under when nothing has been typed. */
  group?: string;
  /** What to type for the same thing, or where a page is. */
  hint?: string;
  /** The hint is Markdown, so it's set as code. */
  code?: boolean;
  /** Other words that find it. */
  words?: string;
  run: (view: EditorView) => void;
};

/** Lowercase, with apostrophes dropped, so "dont" and "don't" both find "Don’t example". */
function fold(text: string) {
  return text.toLowerCase().replace(/['’]/g, "");
}

/**
 * Best matches first: the name starts with what was typed, then a word in it does, then the
 * name has it anywhere, then one of the other words people use for it starts with it.
 */
export function ranked<T extends { label: string; words?: string }>(items: T[], query: string) {
  const q = fold(query.trim());
  if (!q) return items;
  const score = (item: T) => {
    const name = fold(item.label);
    if (name.startsWith(q)) return 0;
    if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
    if (name.includes(q)) return 2;
    if (
      item.words &&
      fold(item.words)
        .split(/\s+/)
        .some((w) => w.startsWith(q))
    )
      return 3;
    return 4;
  };
  return items
    .map((item, i) => ({ item, i, s: score(item) }))
    .filter((x) => x.s < 4)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.item);
}

export function Menu({
  label,
  items,
  room,
  active,
  empty,
  onActive,
  onChoose,
}: {
  label: string;
  items: MenuItem[];
  /** How tall it can be before it runs into something. */
  room: number;
  active: number;
  empty: string;
  onActive: (index: number) => void;
  onChoose: (item: MenuItem) => void;
}) {
  const list = React.useRef<HTMLDivElement>(null);
  // Arrow keys move the highlight past the menu's edge, so keep it in view.
  React.useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row) return;
    if (active === 0) list.current!.scrollTop = 0;
    else row.scrollIntoView({ block: "nearest" });
  }, [active, items]);

  return (
    <div
      ref={list}
      role="listbox"
      aria-label={label}
      style={{ maxHeight: room }}
      className="w-68 overflow-y-auto overscroll-contain rounded-xl bg-popover p-1 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 [scrollbar-width:thin]"
    >
      {items.length === 0 && <p className="px-2 py-1.5 text-muted-foreground">{empty}</p>}
      {items.map((item, i) => (
        <React.Fragment key={item.id}>
          {item.group && item.group !== items[i - 1]?.group && (
            <p className={cn("px-2 pb-1 text-xs text-muted-foreground", i ? "pt-3" : "pt-1.5")}>
              {item.group}
            </p>
          )}
          <button
            type="button"
            role="option"
            aria-selected={i === active}
            // Keep the cursor where it is while clicking.
            onMouseDown={(e) => e.preventDefault()}
            // Moving, not entering: a list that scrolls under a still pointer keeps its highlight.
            onMouseMove={() => i !== active && onActive(i)}
            onClick={() => onChoose(item)}
            className={cn(
              "flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left outline-none pointer-coarse:h-10",
              i === active && "bg-accent text-accent-foreground",
            )}
          >
            <item.icon className="size-[17px] shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.hint && (
              <span
                className={cn(
                  "max-w-28 shrink-0 truncate text-xs text-muted-foreground",
                  item.code && "font-mono text-[11.5px]",
                )}
              >
                {item.hint}
              </span>
            )}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}

/** Inside the selection bar: link to a page by name, or paste any address. */
export function LinkForm({
  current,
  targets,
  pagePath,
  onApply,
  onRemove,
  onCancel,
}: {
  current: string | null;
  targets: LinkTarget[];
  pagePath: string;
  onApply: (href: string) => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const [text, setText] = React.useState(current ?? "");
  const [active, setActive] = React.useState(0);
  const query = text.trim();
  const pages = targets
    .filter((p) => `${p.title} ${p.folder}`.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 5);
  // Something that looks like an address links as typed. Otherwise the top page wins.
  const literal = /^(https?:\/\/|mailto:|\.{0,2}\/|#)/.test(query);
  const bare = !literal && /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(query);
  const options = [
    ...(literal || bare ? [{ kind: "url" as const }] : []),
    ...pages.map((p) => ({ kind: "page" as const, page: p })),
  ];

  const pick = (i: number) => {
    const option = options[i];
    if (!option) return;
    if (option.kind === "page") onApply(relativeLink(pagePath, option.page.path));
    else onApply(bare ? `https://${query}` : query);
  };

  return (
    <div className="w-76 rounded-xl bg-popover p-1 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10">
      <input
        autoFocus
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const by = e.key === "ArrowDown" ? 1 : -1;
            if (options.length) setActive((i) => (i + by + options.length) % options.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(active);
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
        placeholder="Search pages or paste a link"
        aria-label="Link to"
        className="h-8 w-full bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
      />
      <div role="listbox" aria-label="Link options" className="border-t pt-1">
        {options.map((option, i) => (
          <button
            key={option.kind === "url" ? "url" : option.page.path}
            type="button"
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onMouseMove={() => setActive(i)}
            onClick={() => pick(i)}
            className={cn(
              "flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left outline-none pointer-coarse:h-10",
              i === active && "bg-accent text-accent-foreground",
            )}
          >
            {option.kind === "url" ? (
              <>
                <LinkIcon className="size-[17px] shrink-0 text-muted-foreground" />
                <span className="truncate">Link to {query}</span>
              </>
            ) : (
              <>
                <FileTextIcon className="size-[17px] shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{option.page.title}</span>
                <span className="text-xs text-muted-foreground">{option.page.folder}</span>
              </>
            )}
          </button>
        ))}
        {options.length === 0 && (
          <p className="px-2 py-1.5 text-muted-foreground">No page matches.</p>
        )}
        {current && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRemove}
            className="flex h-8 w-full items-center rounded-lg px-2 text-left text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground"
          >
            Remove link
          </button>
        )}
      </div>
    </div>
  );
}
