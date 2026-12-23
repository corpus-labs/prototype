// The editor for every written page: docs, guidelines, components, and answers in the inbox.
// This file wires the pieces together. What a block is and what can be done to one is in
// blocks.ts, and each menu, card, and handle has a file of its own.
// See docs/decisions/proposed-docs-editor.md.
import * as React from "react";
import { createPortal } from "react-dom";
import { editorViewCtx, editorViewOptionsCtx, parserCtx, type Editor } from "@milkdown/core";
import type { Ctx } from "@milkdown/ctx";
import { uploadConfig } from "@milkdown/plugin-upload";
import {
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleLinkCommand,
  toggleStrongCommand,
  updateLinkCommand,
} from "@milkdown/preset-commonmark";
import { toggleStrikethroughCommand } from "@milkdown/preset-gfm";
import {
  NodeSelection,
  Plugin,
  Selection,
  TextSelection,
  type EditorState,
} from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";
import { $prose, callCommand } from "@milkdown/utils";

import "./editor.css";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";

import { editingAids } from "./aids";
import { BlockGutter } from "./block-gutter";
import { addAfter, insertBlock, kindOf, turnInto, type BlockKind, type BlockSpot } from "./blocks";
import { CalloutTonePicker, calloutView } from "./callout-tone";
import { CodeHead, codeView } from "./code-block";
import { handleAddress, handleKeys, handleTyping, insertPageLink } from "./editor-keys";
import { ImageCard } from "./image-card";
import { embedImages, ImageForm } from "./image-form";
import { DividerIcon, FileTextIcon, ImageIcon, NewPageIcon, TableIcon } from "./icons";
import { kindsFor } from "./kinds";
import { LinkCard, readLink, type LinkInfo } from "./link-card";
import { markedBlock } from "./marked-block";
import { LinkForm, Menu, ranked, type LinkTarget, type MenuItem } from "./menus";
import { MDX_ITEMS, MdxCard, mdxView } from "./mdx-blocks";
import { createDocsEditor, readMarkdown } from "./milkdown";
import { cellAround, newTable, type CellSpot } from "./table-ops";
import { TableTools } from "./table-tools";
import { SelectionBar, type Mark, type Marks } from "./toolbar";
import { createWidgets, type Widget } from "./widgets";

export type { LinkTarget };

/** What the page around the editor can ask of it. */
export type EditorApi = {
  focus: (at: "start" | "end") => void;
  /** Adds Markdown to the end of the page and shows the reader where it went. */
  append: (markdown: string) => void;
};

/** A menu opened from the editor is drawn outside it, and gives the focus back when it closes. */
const inMenu = () => !!document.activeElement?.closest("[role=menu]");

type Spot = { top: number; left: number; above: boolean };
type OpenMenu = { kind: "slash" | "page"; query: string; from: number; to: number };

/** A slash command: `/` at the start of a line or after a space, then a few words. */
const SLASH = /(?:^|\s)(\/[\p{L}\p{N}' -]{0,24})$/u;
/** A page link in progress: `[[` and whatever has been typed since. */
const PAGE = /(\[\[[^[\]\n]{0,60})$/;

/** The `/command` or `[[page` text right before the cursor. */
function triggerAt({ selection }: EditorState): OpenMenu | null {
  if (!selection.empty || !(selection instanceof TextSelection)) return null;
  const { $from } = selection;
  // Menus open in lines of text only, not in headings or code.
  if ($from.parent.type.name !== "paragraph") return null;
  const start = Math.max(0, $from.parentOffset - 80);
  const text = $from.parent.textBetween(start, $from.parentOffset, undefined, "\ufffc");
  for (const [kind, pattern] of [["page", PAGE] as const, ["slash", SLASH] as const]) {
    const match = text.match(pattern);
    if (!match) continue;
    const query = match[1].slice(kind === "slash" ? 1 : 2);
    return { kind, query, from: $from.pos - match[1].length, to: $from.pos };
  }
  return null;
}

function marksOf(state: EditorState): Marks {
  const { from, to, $from, empty } = state.selection;
  const { marks } = state.schema;
  const has = (name: string) =>
    empty
      ? !!marks[name].isInSet(state.storedMarks ?? $from.marks())
      : state.doc.rangeHasMark(from, to, marks[name]);
  let link: string | null = null;
  state.doc.nodesBetween(from, to, (node) => {
    const mark = node.marks.find((m) => m.type.name === "link");
    if (mark) link = mark.attrs.href as string;
  });
  return {
    strong: has("strong"),
    emphasis: has("emphasis"),
    strike: has("strike_through"),
    code: has("inlineCode"),
    link,
  };
}

/** Under a position in the text, or over it when there's no room below. */
function under(view: EditorView, host: HTMLElement, pos: number, width: number, height: number) {
  const at = view.coordsAtPos(pos);
  const box = host.getBoundingClientRect();
  const above = at.bottom + height + 12 > window.innerHeight && at.top > height + 60;
  return {
    top: (above ? at.top - 6 : at.bottom + 6) - box.top,
    left: Math.max(0, Math.min(at.left - box.left, box.width - width)),
    above,
  };
}

/** What the page shows about the cursor: rendered by React, read from the editor on every step. */
type Look = {
  menu: (OpenMenu & Spot) | null;
  bar: (Spot & { kind: BlockKind | null; marks: Marks }) | null;
  cell: CellSpot | null;
  image: number | null;
};
const NOTHING: Look = { menu: null, bar: null, cell: null, image: null };

const COMMANDS = {
  strong: toggleStrongCommand,
  emphasis: toggleEmphasisCommand,
  strike: toggleStrikethroughCommand,
  code: toggleInlineCodeCommand,
} satisfies Record<Mark, unknown>;

/**
 * It loads `value` once, so remount it (with a new `key`) to load different content. Edits come
 * back through `onChange` as Markdown in the house style.
 */
export function DocsEditor({
  value,
  onChange,
  pagePath,
  pages,
  onCreatePage,
  onLeaveTop,
  api,
  autoFocus,
  mdx = false,
  gutter = true,
  placeholder = "Write something, or type / for blocks",
  label,
  className,
}: {
  value: string;
  onChange: (markdown: string) => void;
  /** This page's repository path, so links can be written relative to it. */
  pagePath: string;
  /** Pages the `[[` picker, the link form, and the link cards know. */
  pages: LinkTarget[];
  /** Makes a page with this title, so a link can be written before the page is. */
  onCreatePage?: (title: string) => LinkTarget;
  /** ↑ on the first line. */
  onLeaveTop?: () => void;
  api?: React.RefObject<EditorApi | null>;
  autoFocus?: boolean;
  /** An MDX page, like a guideline: its Do, Don't, and Callout blocks show as cards. */
  mdx?: boolean;
  /** Turned off where the text is short, like an answer in the inbox. */
  gutter?: boolean;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  const host = React.useRef<HTMLDivElement>(null);
  const editor = React.useRef<Editor | null>(null);
  const [view, setView] = React.useState<EditorView | null>(null);
  const [look, setLook] = React.useState<Look>(NOTHING);
  const [active, setActiveState] = React.useState(0);
  const [linking, setLinking] = React.useState(false);
  const [inserting, setInserting] = React.useState(false);
  const [parts, setParts] = React.useState<Widget[]>([]);

  const targets = pages.filter((p) => p.path !== pagePath);
  const latest = React.useRef({
    onChange,
    onCreatePage,
    onLeaveTop,
    targets,
    pagePath,
    placeholder,
  });
  latest.current = { onChange, onCreatePage, onLeaveTop, targets, pagePath, placeholder };

  // Keys arrive between renders, so what they act on lives in refs that change with the text.
  const lookNow = React.useRef(NOTHING);
  const activeNow = React.useRef(0);
  const setActive = React.useCallback((index: number) => {
    activeNow.current = index;
    setActiveState(index);
  }, []);
  /** Where Escape closed a menu, so it stays closed until the reader starts over. */
  const dismissed = React.useRef<number | null>(null);
  /** Where the plus button typed a slash, so an abandoned menu can take it back. */
  const autoSlash = React.useRef<number | null>(null);
  /** The mouse is still choosing text, so the bar waits. */
  const selecting = React.useRef(false);
  const sync = React.useRef<(view: EditorView) => void>(() => {});

  const run = React.useCallback((fn: (ctx: Ctx) => unknown) => editor.current?.action(fn), []);

  const itemsFor = (menu: OpenMenu | null): MenuItem[] => {
    if (!menu) return [];
    const query = menu.query.trim();
    const { targets: all, pagePath: path, onCreatePage: create } = latest.current;
    const links = all.map((p): MenuItem => ({
      id: p.path,
      label: p.title || "Untitled",
      words: p.folder,
      hint: p.folder,
      icon: FileTextIcon,
      run: (v) => insertPageLink(v, path, p),
    }));
    if (menu.kind === "page") {
      const hits = ranked(links, query).slice(0, 8);
      const known = all.some((p) => p.title.toLowerCase() === query.toLowerCase());
      if (!query || known || !create) return hits;
      return [
        ...hits,
        {
          id: "new",
          label: `New page “${query}”`,
          icon: NewPageIcon,
          run: (v) => insertPageLink(v, path, create(query)),
        },
      ];
    }
    const blocks: MenuItem[] = [
      ...kindsFor(mdx).map((kind): MenuItem => ({
        id: kind.id,
        label: kind.label,
        icon: kind.icon,
        group: "Basic blocks",
        hint: kind.hint,
        code: true,
        words: kind.words,
        run: (v) => void turnInto(v, kind.id),
      })),
      {
        id: "page",
        label: "Link to a page",
        icon: FileTextIcon,
        group: "Insert",
        hint: "[[",
        code: true,
        words: "mention wiki reference internal",
        run: (v) => v.dispatch(v.state.tr.insertText("[[")),
      },
      {
        id: "table",
        label: "Table",
        icon: TableIcon,
        group: "Insert",
        words: "grid rows columns",
        run: (v) => insertBlock(v, newTable(v.state.schema, 2, 3)),
      },
      {
        id: "image",
        label: "Image",
        icon: ImageIcon,
        group: "Insert",
        words: "picture photo screenshot upload",
        run: () => setInserting(true),
      },
      {
        id: "divider",
        label: "Divider",
        icon: DividerIcon,
        group: "Insert",
        hint: "---",
        code: true,
        words: "rule line separator hr",
        run: (v) => insertBlock(v, v.state.schema.nodes.hr.create()),
      },
      ...(mdx ? MDX_ITEMS : []),
    ];
    if (!query) return blocks;
    // Once something is typed the best match leads, whatever group it's from.
    const hits = ranked(blocks, query).map((item) => ({ ...item, group: undefined }));
    const named =
      query.length > 1
        ? ranked(links, query)
            .filter((l) => l.label.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 4)
            .map((item) => ({ ...item, group: "Pages" }))
        : [];
    return [...hits, ...named];
  };
  const itemsNow = React.useRef(itemsFor);
  itemsNow.current = itemsFor;

  /** Takes back the slash the plus button typed, unless the reader typed on it. */
  const tidy = React.useCallback((v: EditorView) => {
    const at = autoSlash.current;
    autoSlash.current = null;
    if (at === null || at > v.state.doc.content.size) return;
    const $at = v.state.doc.resolve(at);
    if ($at.parent.type.name === "paragraph" && $at.parent.textContent === "/")
      v.dispatch(v.state.tr.delete(at, at + 1));
  }, []);

  const choose = React.useCallback((item: MenuItem) => {
    const v = editor.current?.action((ctx) => ctx.get(editorViewCtx));
    // Read the typed text again now, since the menu can trail the last keystroke.
    const at = v && triggerAt(v.state);
    if (!v || !at) return;
    autoSlash.current = null;
    v.dispatch(v.state.tr.delete(at.from, at.to));
    item.run(v);
    if (item.id !== "image") v.focus();
  }, []);

  React.useEffect(() => {
    const root = host.current;
    if (!root) return;
    let cancelled = false;
    let instance: Editor | null = null;
    let last = value;
    let timer = 0;

    /** Hands the page its Markdown. Once nothing is pending there's nothing to hand over. */
    const report = () => {
      window.clearTimeout(timer);
      timer = 0;
      if (!instance) return;
      const markdown = readMarkdown(instance);
      if (markdown === last) return;
      last = markdown;
      latest.current.onChange(markdown);
    };

    // Everything drawn around the cursor, worked out once per change.
    const read = (v: EditorView): Look => {
      const { state } = v;
      const { selection } = state;
      const inside =
        v.hasFocus() || root.parentElement?.contains(document.activeElement) || inMenu();
      if (!inside) return NOTHING;
      const found = triggerAt(state);
      if (!found) dismissed.current = null;
      const shown = found && dismissed.current !== found.from ? found : null;
      // Words nobody would search a menu for: it was a slash, not a command.
      const over =
        shown?.kind === "slash" && shown.query.length > 6 && !itemsNow.current(shown).length;
      const menu = shown && !over ? { ...shown, ...under(v, root, shown.from, 272, 340) } : null;
      let bar: Look["bar"] = null;
      const words =
        selection instanceof TextSelection &&
        !selection.empty &&
        selection.$from.parent.type.name !== "code_block" &&
        state.doc.textBetween(selection.from, selection.to).trim();
      if (words && !selecting.current) {
        const box = root.getBoundingClientRect();
        const start = v.coordsAtPos(selection.from, 1);
        const end = v.coordsAtPos(selection.to, -1);
        // With the start scrolled out of sight, the bar goes under the end.
        const above = start.top > 104;
        bar = {
          top: (above ? start.top - 8 : end.bottom + 8) - box.top,
          left: Math.max(0, Math.min(start.left - box.left - 6, box.width - 306)),
          above,
          kind: kindOf(state),
          marks: marksOf(state),
        };
      }
      const image =
        selection instanceof NodeSelection && selection.node.type.name === "image"
          ? selection.from
          : null;
      return { menu, bar, cell: cellAround(v), image };
    };

    sync.current = (v) => {
      const next = read(v);
      const before = lookNow.current;
      if (JSON.stringify(next) === JSON.stringify(before)) return;
      if (next.menu?.query !== before.menu?.query || next.menu?.kind !== before.menu?.kind)
        setActive(0);
      if (!next.bar) setLinking(false);
      lookNow.current = next;
      setLook(next);
      // The reader moved on without choosing, so the typed slash goes too.
      if (before.menu?.kind === "slash" && !next.menu) tidy(v);
    };

    const close = (v: EditorView) => {
      dismissed.current = lookNow.current.menu?.from ?? null;
      sync.current(v);
    };

    const widgets = createWidgets((update) => {
      if (!cancelled) setParts(update);
    });

    void createDocsEditor({
      root,
      value,
      label,
      nodeViews: {
        code_block: codeView(widgets),
        callout: calloutView(widgets),
        table: tableView,
        ...(mdx && { html: mdxView(widgets) }),
      },
      plugins: [
        editingAids(() => latest.current.placeholder),
        markedBlock,
        $prose(
          () =>
            new Plugin({
              view: () => ({
                update: (v, prev) => {
                  sync.current(v);
                  if (prev.doc.eq(v.state.doc)) return;
                  window.clearTimeout(timer);
                  timer = window.setTimeout(report, 120);
                },
              }),
            }),
        ),
      ].flat(),
      configure: (ctx) => {
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          // On the view itself, not as a plugin: ProseMirror asks the view's own props first,
          // so Enter picks a menu item before the keymaps split the line.
          handleKeyDown: (v, event) => {
            if (event.isComposing) return false;
            const { menu } = lookNow.current;
            if (menu) {
              const list = itemsNow.current(menu);
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                const by = event.key === "ArrowDown" ? 1 : -1;
                if (list.length) setActive((activeNow.current + by + list.length) % list.length);
                return true;
              }
              if ((event.key === "Enter" || event.key === "Tab") && list.length) {
                choose(list[Math.min(activeNow.current, list.length - 1)]);
                return true;
              }
              if (event.key === "Escape") {
                close(v);
                return true;
              }
            }
            return handleKeys(v, event, {
              leaveTop: latest.current.onLeaveTop && (() => latest.current.onLeaveTop?.()),
              // With words selected, ⌘K links them. Otherwise it links to a page at the cursor.
              link: () => {
                if (v.state.selection.empty) v.dispatch(v.state.tr.insertText("[["));
                else setLinking(true);
              },
            });
          },
          handleTextInput: (v, from, to, text) => handleTyping(v, from, to, text, mdx),
          handlePaste: (v, event) =>
            handleAddress(
              v,
              event.clipboardData?.getData("text/plain") ?? "",
              latest.current.pagePath,
              latest.current.targets,
            ),
          handleClick: (v, _pos, event) => {
            const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
            if (!anchor || event.button || event.shiftKey || event.altKey) return false;
            if (!v.state.selection.empty) return false;
            const { pagePath: path, targets: all } = latest.current;
            return openLink(readLink(anchor.getAttribute("href") ?? "", path, all));
          },
        }));
        // Pasted and dropped images embed as downscaled data URLs until Phase 5
        // writes them to the repository.
        ctx.update(uploadConfig.key, (prev) => ({
          ...prev,
          uploader: async (files, schema) => {
            const embedded = await embedImages([...files]);
            return embedded
              .map((image) => schema.nodes.image.createAndFill(image))
              .filter((node): node is NonNullable<typeof node> => node !== null);
          },
        }));
      },
    }).then((created) => {
      if (cancelled) {
        void created.destroy();
        return;
      }
      instance = created;
      editor.current = created;
      const v = created.action((ctx) => ctx.get(editorViewCtx));
      setView(v);
      if (autoFocus) v.focus();
    });

    const settle = () => {
      if (timer) report();
    };
    // The window can close, or the reader can leave the page, between a keystroke and its report.
    window.addEventListener("pagehide", settle);
    root.addEventListener("focusout", settle);
    return () => {
      settle();
      cancelled = true;
      window.removeEventListener("pagehide", settle);
      root.removeEventListener("focusout", settle);
      editor.current = null;
      setView(null);
      setParts([]);
      void instance?.destroy();
      // destroy() leaves Milkdown's DOM behind, and Strict Mode mounts twice.
      root.replaceChildren();
    };
    // The editor loads `value` once. The parent remounts it to load new content.
  }, []);

  React.useImperativeHandle(
    api,
    () => ({
      focus: (at) => {
        if (!view) return;
        const { tr, doc } = view.state;
        view.dispatch(
          tr.setSelection(at === "start" ? Selection.atStart(doc) : Selection.atEnd(doc)),
        );
        view.focus();
      },
      append: (markdown) =>
        run((ctx) => {
          const v = ctx.get(editorViewCtx);
          const added = ctx.get(parserCtx)(markdown);
          const { doc, tr } = v.state;
          // An empty line at the end was somewhere to type, and the new words take its place.
          const last = doc.lastChild!;
          const blank = last.type.name === "paragraph" && !last.content.size;
          const at = doc.content.size - (blank ? last.nodeSize : 0);
          tr.replaceWith(at, doc.content.size, added.content);
          v.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(at + 1))));
          const el = v.nodeDOM(at);
          if (!(el instanceof HTMLElement)) return;
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          for (let node: Element | null = el; node; node = node.nextElementSibling)
            node.animate?.(
              [{ backgroundColor: "var(--good-soft)" }, { backgroundColor: "transparent" }],
              { duration: 2600, easing: "ease-in" },
            );
        }),
    }),
    [view, run],
  );

  // Choosing text with the mouse shows the bar when the mouse lets go, not on every letter.
  React.useEffect(() => {
    if (!view) return;
    const down = () => {
      selecting.current = true;
    };
    const up = () => {
      if (!selecting.current) return;
      selecting.current = false;
      // The selection itself settles after the event.
      window.setTimeout(() => !view.isDestroyed && sync.current(view));
    };
    view.dom.addEventListener("mousedown", down);
    window.addEventListener("mouseup", up);
    return () => {
      view.dom.removeEventListener("mousedown", down);
      window.removeEventListener("mouseup", up);
    };
  }, [view]);

  const mark = (name: Mark) => {
    run(callCommand(COMMANDS[name].key));
    view?.focus();
  };

  const applyLink = (href: string, now: Marks) => {
    if (href.trim())
      run(
        callCommand(now.link ? updateLinkCommand.key : toggleLinkCommand.key, {
          href: href.trim(),
        }),
      );
    setLinking(false);
    view?.focus();
  };

  const { menu, bar } = look;
  const items = itemsFor(menu);
  const box = host.current;
  /** Where a menu goes, and which way it grows. */
  const float = (at: Spot): React.HTMLAttributes<HTMLDivElement> => ({
    className: cn("absolute z-40", at.above && "-translate-y-full"),
    style: { top: at.top, left: at.left },
  });

  return (
    <div
      data-inline={gutter ? undefined : ""}
      className={cn("relative", className)}
      data-docs-editor
      // Keys the editor used are its own. ⌘B is bold here, and the sidebar's everywhere else.
      onKeyDown={(e) => {
        if (e.isDefaultPrevented() && (e.metaKey || e.ctrlKey)) e.stopPropagation();
      }}
      onFocus={() => view && sync.current(view)}
      // Leaving the editor closes whatever was open, since no typing follows to do it.
      onBlur={(e) => {
        if (!view || e.currentTarget.contains(e.relatedTarget)) return;
        window.setTimeout(() => {
          if (!view.isDestroyed && !inMenu()) sync.current(view);
        });
      }}
    >
      <div ref={host} className="relative" />

      {view && box && (
        <>
          {gutter && (
            <BlockGutter
              view={view}
              host={box}
              mdx={mdx}
              onAdd={(spot: BlockSpot) => {
                const cursor = addAfter(view, spot);
                view.focus();
                // The slash is typed for the reader, so the menu opens on the new line.
                autoSlash.current = cursor;
                view.dispatch(view.state.tr.insertText("/"));
              }}
            />
          )}
          <TableTools view={view} host={box} cursor={look.cell} />
          <LinkCard
            view={view}
            host={box}
            pagePath={pagePath}
            pages={targets}
            quiet={!!menu || !!bar}
            onOpen={openLink}
            onEdit={() => {
              view.focus();
              sync.current(view);
              setLinking(true);
            }}
          />
          {look.image !== null && (
            <ImageCard key={look.image} view={view} host={box} pos={look.image} />
          )}

          {parts.map((part) =>
            createPortal(
              part.kind === "code" ? (
                <CodeHead widget={part} view={view} />
              ) : part.kind === "callout" ? (
                <CalloutTonePicker widget={part} view={view} />
              ) : (
                <MdxCard widget={part} view={view} />
              ),
              part.dom,
              part.id,
            ),
          )}

          <ImageForm
            open={inserting}
            onOpenChange={setInserting}
            onApply={(image) => {
              const { nodes } = view.state.schema;
              insertBlock(view, nodes.paragraph.create(null, nodes.image.create(image)));
              view.focus();
            }}
          />

          {menu && (
            <div {...float(menu)}>
              <Menu
                label={menu.kind === "slash" ? "Add a block" : "Link to a page"}
                items={items}
                active={Math.min(active, items.length - 1)}
                empty={menu.kind === "slash" ? "No block matches." : "No page matches."}
                onActive={setActive}
                onChoose={choose}
              />
            </div>
          )}

          {bar && (
            <div {...float(bar)}>
              {linking ? (
                <LinkForm
                  current={bar.marks.link}
                  targets={targets}
                  pagePath={pagePath}
                  onApply={(href) => applyLink(href, bar.marks)}
                  onRemove={() => {
                    run(callCommand(toggleLinkCommand.key));
                    setLinking(false);
                    view.focus();
                  }}
                  onCancel={() => {
                    setLinking(false);
                    view.focus();
                  }}
                />
              ) : (
                <SelectionBar
                  kind={bar.kind}
                  marks={bar.marks}
                  mdx={mdx}
                  onKind={(kind) => {
                    turnInto(view, kind);
                    view.focus();
                  }}
                  onMark={mark}
                  onLink={() => setLinking(true)}
                  editorElement={() => view.dom}
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Opens what a link points at. A page opens here, and another site in its own tab. */
function openLink(info: LinkInfo): boolean {
  if (info.kind === "page" && info.page.route) navigate(info.page.route);
  else if (info.kind === "site") window.open(info.url, "_blank", "noopener,noreferrer");
  else return false;
  return true;
}

/** A table in a box that scrolls sideways, so a wide one never widens the page. */
const tableView = () => {
  const dom = document.createElement("div");
  dom.className = "docs-table";
  const table = dom.appendChild(document.createElement("table"));
  return { dom, contentDOM: table.appendChild(document.createElement("tbody")) };
};
