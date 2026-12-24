// The card on a link the pointer rests on: the page it goes to, by its name and what it's
// about, or the address of another site. Clicking the link opens it, as it does in Notion.
import * as React from "react";
import { createPortal } from "react-dom";
import { getMarkRange } from "@milkdown/prose";
import { TextSelection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";

import { copyText } from "@/components/common";
import { linkSection, resolveLink } from "@core/markdown/links";
import { cn } from "@/lib/utils";

import { CheckIcon, CopyIcon, OpenIcon, UnlinkIcon } from "./icons";
import type { LinkTarget } from "./menus";

export type LinkInfo =
  | { kind: "page"; page: LinkTarget; section: string | null }
  | { kind: "missing"; path: string }
  | { kind: "site"; url: URL }
  | { kind: "other" };

/** What a link in a page points at. */
export function readLink(href: string, pagePath: string, pages: LinkTarget[]): LinkInfo {
  if (/^https?:\/\//i.test(href)) {
    try {
      return { kind: "site", url: new URL(href) };
    } catch {
      return { kind: "other" };
    }
  }
  // A link that's only a section is to this page.
  const path = href.startsWith("#") ? pagePath : resolveLink(pagePath, href);
  if (!path) return { kind: "other" };
  const page = pages.find((p) => p.path === path);
  return page ? { kind: "page", page, section: linkSection(href) } : { kind: "missing", path };
}

/** Selects the whole link at a place in the text. False when there isn't one. */
export function selectLink(view: EditorView, pos: number): boolean {
  const { doc, schema, tr } = view.state;
  const found = getMarkRange(doc.resolve(pos), schema.marks.link);
  if (!found) return false;
  view.dispatch(tr.setSelection(TextSelection.create(doc, found.from, found.to)));
  return true;
}

export function LinkCard({
  view,
  host,
  pagePath,
  pages,
  quiet,
  onOpen,
  onEdit,
}: {
  view: EditorView;
  host: HTMLElement;
  pagePath: string;
  pages: LinkTarget[];
  /** Another menu is open, so stay out of its way. */
  quiet: boolean;
  onOpen: (info: LinkInfo) => void;
  /** The link's text is selected now, so the form can open on it. */
  onEdit: () => void;
}) {
  const [at, setAt] = React.useState<{
    anchor: HTMLAnchorElement;
    href: string;
    top: number;
    left: number;
    above: boolean;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);
  const card = React.useRef<HTMLDivElement>(null);
  const still = React.useRef(quiet);
  still.current = quiet;

  React.useEffect(() => {
    let show = 0;
    let hide = 0;
    let over: Element | null = null;
    const enter = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target && card.current?.contains(target)) return window.clearTimeout(hide);
      const anchor = target?.closest<HTMLAnchorElement>("a[href]") ?? null;
      if (anchor === over) return;
      over = anchor;
      window.clearTimeout(show);
      window.clearTimeout(hide);
      if (!anchor || !view.dom.contains(anchor)) {
        hide = window.setTimeout(() => setAt(null), 160);
        return;
      }
      show = window.setTimeout(() => {
        if (still.current || !anchor.isConnected) return;
        const box = host.getBoundingClientRect();
        // A link can wrap over two lines, and the card belongs under the first.
        const rect = anchor.getClientRects()[0];
        const above = rect.bottom + 190 > window.innerHeight;
        setCopied(false);
        setAt({
          anchor,
          href: anchor.getAttribute("href") ?? "",
          top: (above ? rect.top : rect.bottom) - box.top,
          left: Math.max(0, Math.min(rect.left - box.left, box.width - 320)),
          above,
        });
      }, 280);
    };
    const close = () => {
      window.clearTimeout(show);
      over = null;
      setAt(null);
    };
    document.addEventListener("mouseover", enter);
    view.dom.addEventListener("keydown", close);
    view.dom.addEventListener("mousedown", close);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
      document.removeEventListener("mouseover", enter);
      view.dom.removeEventListener("keydown", close);
      view.dom.removeEventListener("mousedown", close);
    };
  }, [view, host]);

  if (!at) return null;
  const info = readLink(at.href, pagePath, pages);
  const named = info.kind === "page" && info.section ? info.page.sections?.() : undefined;
  const heading = named?.find((h) => info.kind === "page" && h.id === info.section);

  /** The link's range in the document, from the element under the pointer. */
  const range = () => {
    const { link } = view.state.schema.marks;
    const $pos = view.state.doc.resolve(view.posAtDOM(at.anchor, 0));
    const found = getMarkRange($pos, link);
    return found ? { ...found, link } : null;
  };
  const edit = () => {
    setAt(null);
    if (selectLink(view, view.posAtDOM(at.anchor, 0))) onEdit();
  };
  const remove = () => {
    const found = range();
    setAt(null);
    if (found) view.dispatch(view.state.tr.removeMark(found.from, found.to, found.link));
    view.focus();
  };

  const button =
    "flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4";

  return createPortal(
    <div
      ref={card}
      contentEditable={false}
      role="group"
      aria-label="Link"
      className={cn("absolute z-40 w-80", at.above ? "-translate-y-full pb-1.5" : "pt-1.5")}
      style={{ top: at.top, left: at.left }}
      onMouseLeave={() => setAt(null)}
    >
      <div className="overflow-hidden rounded-xl bg-popover text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10">
        <button
          type="button"
          disabled={info.kind === "missing"}
          onClick={() => {
            setAt(null);
            onOpen(info);
          }}
          className="block w-full px-3 pt-2.5 pb-3 text-left transition-colors outline-none enabled:hover:bg-accent/60 focus-visible:bg-accent/60 disabled:cursor-default"
        >
          {info.kind === "page" ? (
            <>
              <span className="block text-xs text-muted-foreground">
                {info.page.folder}
                {heading && `, ${info.page.title}`}
              </span>
              <span className="mt-0.5 block font-medium">
                {heading?.text || info.page.title || "Untitled"}
              </span>
              {named && !heading ? (
                <span className="mt-0.5 block text-pretty text-warn">
                  Its section was renamed or removed, so this opens at the top.
                </span>
              ) : (
                !heading &&
                info.page.description && (
                  <span className="mt-0.5 line-clamp-2 text-pretty text-muted-foreground">
                    {info.page.description}
                  </span>
                )
              )}
            </>
          ) : info.kind === "missing" ? (
            <>
              <span className="block font-medium text-bad">This page doesn’t exist</span>
              <code className="mt-1 block truncate font-mono text-xs text-muted-foreground">
                {info.path}
              </code>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="truncate">
                  {info.kind === "site" ? info.url.hostname.replace(/^www\./, "") : at.href}
                </span>
                {info.kind === "site" && (
                  <OpenIcon className="size-3.5 shrink-0 text-muted-foreground" />
                )}
              </span>
              {info.kind === "site" && (
                <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">
                  {at.href}
                </span>
              )}
            </>
          )}
        </button>
        <div className="flex items-center border-t p-1">
          <button type="button" className={button} onClick={edit}>
            Edit
          </button>
          <button
            type="button"
            className={button}
            onClick={() => void copyText(at.href).then(setCopied)}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className={cn(button, "ml-auto")} onClick={remove}>
            <UnlinkIcon />
            Remove
          </button>
        </div>
      </div>
    </div>,
    host,
  );
}
