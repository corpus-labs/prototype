// A design system page's own blocks, written in place: the title and words of a Do and the
// Don't beside it are fields that look like the page. What a preview shows, and the code under
// it, open from the picture's corner. See mdx-source.ts for how the file is kept.
import * as React from "react";
import { redo, undo } from "@milkdown/prose/history";
import { NodeSelection } from "@milkdown/prose/state";
import type { EditorView, NodeViewConstructor } from "@milkdown/prose/view";

import { AutoText } from "@/components/auto-text";
import { TONES } from "@/components/callout-tones";
import { Previews } from "@/components/charged-ui";
import { InlineMarkdown } from "@/components/inline-markdown";
import {
  ExampleCode,
  ExampleFrame,
  ExamplePair,
  SideLabel,
  hasFigure,
  toneOf,
} from "@/components/mdx-block";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { starterPreview } from "@/lib/component-docs";
import { languageLabel } from "@/lib/highlight";
import { parseMdx } from "@/lib/mdx-lite";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { CALLOUT_TONES } from "@core/markdown/callouts";

import { isMod } from "@/lib/keys";

import { addAfter, deleteBlock, insertBlock } from "./blocks";
import { selectBlock, stepFrom } from "./editor-keys";
import { CheckIcon, CodeIcon, ImageIcon, MoreIcon, NoteIcon } from "./icons";
import { mdxSources } from "./mdx-node";
import {
  captionText,
  codeText,
  newPair,
  previewLines,
  putTogether,
  takeApart,
  titleText,
  type Example,
} from "./mdx-source";
import type { MenuItem } from "./menus";
import type { Widget, Widgets } from "./widgets";

// Set right before a block is added, so its card opens with the cursor in its first field.
let openNext = false;
export const openNextCard = () => {
  openNext = true;
};

const CONTROL = "textarea, input, button, summary, a, pre";

/** An empty element for React to fill in. The card handles its own fields and buttons. */
export function mdxView(widgets: Widgets): NodeViewConstructor {
  return (node, _view, getPos) => {
    const dom = document.createElement("div");
    dom.className = "docs-mdx-card";
    dom.contentEditable = "false";
    const id = widgets.add({ kind: "mdx", dom, node, getPos, fresh: openNext });
    openNext = false;
    return {
      dom,
      update: (next) => {
        if (next.type !== node.type) return false;
        widgets.update(id, next);
        return true;
      },
      // A click on anything else, like a picture, selects the whole block.
      stopEvent: (event) => event.target instanceof Element && !!event.target.closest(CONTROL),
      ignoreMutation: () => true,
      destroy: () => widgets.remove(id),
    };
  };
}

const insert = (sources: string[]) => (view: EditorView) => {
  openNextCard();
  insertBlock(view, view.state.schema.nodes.mdx_block.create({ sources }));
};

/** What the slash menu adds on a design system page. `component` is the one the page is about. */
export const mdxItems = (component = ""): MenuItem[] => [
  {
    id: "mdx-pair",
    label: "Do and don’t",
    group: "Guidance",
    icon: CheckIcon,
    words: "dont example good bad right wrong avoid pair compare",
    run: insert(newPair(starterPreview(component))),
  },
  {
    id: "mdx-preview",
    label: "Component preview",
    group: "Guidance",
    icon: ImageIcon,
    words: "live rendering example demo",
    run: insert([starterPreview(component) || starterPreview("button")]),
  },
  {
    id: "mdx-callout",
    label: "Callout",
    group: "Guidance",
    icon: NoteIcon,
    words: "note tip warning info",
    run: insert([`<Callout tone="info">\n</Callout>`]),
  },
];

/** Whether an arrow key has nowhere left to go inside a field. */
function onEdgeLine(el: HTMLTextAreaElement, which: "first" | "last") {
  if (el.clientHeight < parseFloat(getComputedStyle(el).lineHeight) * 1.9) return true;
  return which === "first" ? el.selectionStart === 0 : el.selectionEnd === el.value.length;
}

/** The keys that move through a card's fields as if they were lines of the page. */
function walkFields(widget: Widget, view: EditorView, leaveTop?: () => void) {
  const spot = () => {
    const pos = widget.getPos();
    const node = pos === undefined ? null : view.state.doc.nodeAt(pos);
    return node ? { pos: pos!, node } : null;
  };
  const leave = (by: -1 | 1) => {
    const now = spot();
    if (now && !stepFrom(view, by > 0 ? now.pos + now.node.nodeSize : now.pos, by)) leaveTop?.();
  };
  return (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    const el = event.currentTarget;
    const fields = [...widget.dom.querySelectorAll("textarea")];
    const at = fields.indexOf(el);
    const go = (by: -1 | 1, column = by > 0 ? 0 : Infinity) => {
      event.preventDefault();
      const next = fields[at + by];
      if (!next) return leave(by);
      next.focus();
      const end = Math.min(column, next.value.length);
      next.setSelectionRange(end, end);
    };
    // The page has one history, and what's typed in here is part of it.
    if (isMod(event.nativeEvent) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      event.stopPropagation();
      (event.shiftKey ? redo : undo)(view.state, view.dispatch);
      // Undone far enough, the field itself is gone.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && !view.isDestroyed) view.focus();
      });
      return;
    }
    if (event.key === "Enter") {
      const now = spot();
      if (at < fields.length - 1 || !now) return go(1);
      // Out of the last field, to a line of its own to carry on with.
      event.preventDefault();
      const after = view.state.doc.nodeAt(now.pos + now.node.nodeSize);
      if (after?.type.name === "paragraph" && !after.content.size) return leave(1);
      addAfter(view, now);
      view.focus();
    } else if (event.key === "Escape") {
      const now = spot();
      if (!now) return;
      event.preventDefault();
      selectBlock(view, now);
      view.focus();
    } else if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    else if (event.key === "ArrowDown" && onEdgeLine(el, "last")) go(1, el.selectionEnd);
    else if (event.key === "ArrowUp" && onEdgeLine(el, "first")) go(-1, el.selectionStart);
    else if (event.key === "Backspace" && !el.value) {
      if (at > 0) return go(-1);
      // Nothing was ever written, so the block goes the way an empty line would.
      const now = spot();
      if (!now || fields.some((f) => f.value)) return;
      event.preventDefault();
      deleteBlock(view, now);
      view.focus();
    }
  };
}

/** A field reads as the page's own words until you point at it, like the page's title does. */
const FIELD =
  "-mx-1.5 w-[calc(100%+0.75rem)] rounded-md bg-transparent px-1.5 outline-none transition-colors placeholder:text-muted-foreground/55 hover:bg-foreground/5 focus:bg-transparent";

const MARKUP = /[`*_[\]<\\]/;

/** A caption. While nobody is typing in it, its links and code look like links and code. */
function Words({
  value,
  className,
  autoFocus,
  ...props
}: Omit<React.ComponentProps<typeof AutoText>, "value"> & { value: string }) {
  const [typing, setTyping] = React.useState(!!autoFocus);
  const plain = !MARKUP.test(value);
  return (
    <div className="relative">
      <AutoText
        {...props}
        value={value}
        autoFocus={autoFocus}
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
        className={cn(FIELD, className, !plain && !typing && "text-transparent")}
      />
      {!plain && !typing && (
        <span aria-hidden className={cn("pointer-events-none absolute inset-0", className)}>
          <InlineMarkdown text={value} />
        </span>
      )}
    </div>
  );
}

const TOOL =
  "grid size-6.5 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-accent data-popup-open:text-foreground";

/** The buttons in a picture's corner. They show while the pointer or the cursor is there. */
function Tools({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute top-2 right-2 flex gap-0.5 rounded-lg bg-background p-0.5 opacity-0 shadow-xs ring-1 ring-foreground/10 transition-opacity group-focus-within/side:opacity-100 group-hover/side:opacity-100 has-data-popup-open:opacity-100 pointer-coarse:opacity-100">
      {children}
    </div>
  );
}

const MONO = "min-h-16 font-mono text-[12.5px] leading-5 md:text-[12.5px]";

/** What an example shows and the code under it. The picture changes as it's typed. */
function PicturePopover({
  previews,
  code,
  onPreviews,
  onCode,
}: {
  previews: string;
  code?: { text: string; lang: string };
  onPreviews: (lines: string) => void;
  onCode?: (code: string, lang: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  // What's typed stays as typed, finished or not. The picture waits for lines that are whole.
  const start = { previews, code: code?.text ?? "", lang: code?.lang ?? "" };
  const [draft, setDraft] = React.useState(start);
  const button = React.useRef<HTMLButtonElement>(null);
  // It opens under the picture it changes, and in line with it.
  const [place, setPlace] = React.useState({ below: 6, shift: 0, align: "end" as "start" | "end" });
  const { unfinished } = previewLines(draft.previews);
  const label = onCode ? "Edit the preview and code" : "Edit the preview";
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(start);
          const frame = button.current?.closest("figure, [data-picture]");
          const card = button.current?.closest(".docs-mdx-card")?.getBoundingClientRect();
          if (!button.current || !frame || !card) return;
          const from = button.current.getBoundingClientRect();
          const box = frame.getBoundingClientRect();
          const picture = frame.matches("[data-picture]") ? frame.firstElementChild : null;
          const right = box.left > card.left + 40 || box.width > 500;
          setPlace({
            below: picture ? picture.getBoundingClientRect().bottom - from.bottom + 8 : 6,
            shift: right ? from.right - box.right : box.left - from.left,
            align: right ? "end" : "start",
          });
        }
        setOpen(next);
      }}
    >
      <Tooltip disabled={open}>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={<button ref={button} type="button" aria-label={label} className={TOOL} />}
            />
          }
        >
          <CodeIcon className="size-4" />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent
        align={place.align}
        alignOffset={place.shift}
        sideOffset={({ side }) => (side === "bottom" ? place.below : 6)}
        className="w-[min(28rem,calc(100vw-2rem))] gap-4 p-4"
      >
        <label className="grid gap-1.5">
          <span className="text-[13px] font-medium">Preview</span>
          <Textarea
            value={draft.previews}
            onChange={(e) => {
              setDraft({ ...draft, previews: e.target.value });
              const next = previewLines(e.target.value);
              if (!next.unfinished.length) onPreviews(next.good.join("\n"));
            }}
            spellCheck={false}
            placeholder={'<Preview component="button" label="Save" />'}
            className={MONO}
          />
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {unfinished.length
              ? `Line ${unfinished[0]} isn’t finished, so the picture is waiting for it.`
              : "One line for each component it shows, with the component’s own props."}
          </span>
        </label>
        {onCode && (
          <label className="grid gap-1.5">
            <span className="flex items-baseline justify-between text-[13px] font-medium">
              Code
              {code && (
                <span className="font-normal text-muted-foreground">
                  {languageLabel(code.lang)}
                </span>
              )}
            </span>
            <Textarea
              value={draft.code}
              onChange={(e) => {
                setDraft({ ...draft, code: e.target.value });
                const next = codeText(e.target.value, draft.lang);
                onCode(next.code, next.lang);
              }}
              spellCheck={false}
              placeholder="{{ include('…') }}"
              className={MONO}
            />
          </label>
        )}
      </PopoverContent>
    </Popover>
  );
}

function ExampleSide({
  source,
  fresh,
  alone,
  onChange,
  onRemove,
  onPair,
  onTurn,
  onKeyDown,
}: {
  source: string;
  fresh?: boolean;
  /** Without the other side of a pair. */
  alone: boolean;
  onChange: (source: string) => void;
  onRemove: () => void;
  onPair: () => void;
  /** Into the other kind. */
  onTurn: () => void;
  onKeyDown: React.KeyboardEventHandler<HTMLTextAreaElement>;
}) {
  const parts = takeApart(source)!;
  const good = parts.tag === "Do";
  const caption = parts.caption.replace(/\n/g, " ");
  // The fields keep what's typed, spaces and all, and the file gets it tidied. When the source
  // changes from anywhere else, like an undo, they start again from that.
  const [draft, setDraft] = React.useState({ source, title: parts.title, caption });
  if (draft.source !== source) setDraft({ source, title: parts.title, caption });
  const change = (next: Partial<Example>, typed: Partial<typeof draft> = {}) => {
    const out = putTogether({ ...parts, ...next });
    setDraft({ ...draft, ...typed, source: out });
    if (out !== source) onChange(out);
  };
  const { good: lines } = previewLines(parts.previews);
  const previews = lines.flatMap((line) =>
    parseMdx(line).flatMap((b) => (b.t === "preview" ? [b.attrs] : [])),
  );
  const code = parts.code ? { text: parts.code, lang: parts.lang } : undefined;
  const name = good ? "Do" : "Don’t";
  const other = good ? "Don’t" : "Do";
  // Something was chosen from the menu, and the cursor goes where that happened.
  const chose = React.useRef(false);
  const choose = (act: () => void) => () => {
    chose.current = true;
    act();
  };
  return (
    <ExampleFrame
      good={good}
      previews={previews}
      code={code}
      tools={
        <Tools>
          <PicturePopover
            previews={parts.previews}
            code={code}
            onPreviews={(next) => change({ previews: next })}
            onCode={(next, lang) => change({ code: next, lang })}
          />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button type="button" aria-label={`More for this ${name}`} className={TOOL} />
              }
            >
              <MoreIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-48"
              finalFocus={() => {
                const back = !chose.current;
                chose.current = false;
                return back;
              }}
            >
              {alone ? (
                <>
                  <DropdownMenuItem onClick={choose(onPair)}>
                    Add a {other} beside it
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={choose(onTurn)}>Make it a {other}</DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onClick={choose(onRemove)}>Remove this {name}</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </Tools>
      }
    >
      <div className="flex items-baseline">
        <SideLabel good={good} />
        <div className="min-w-0 flex-1">
          <AutoText
            autoFocus={fresh}
            value={draft.title}
            onChange={(e) => {
              const title = e.target.value.replace(/\n/g, " ");
              change({ title: titleText(title) }, { title });
            }}
            onKeyDown={onKeyDown}
            placeholder={good ? "Name what to do" : "Name what to avoid"}
            aria-label={`${name}, in a few words`}
            className={cn(FIELD, "font-medium")}
          />
        </div>
      </div>
      <Words
        value={draft.caption}
        onChange={(e) => {
          const words = e.target.value.replace(/\n/g, " ");
          change({ caption: captionText(words) }, { caption: words });
        }}
        onKeyDown={onKeyDown}
        placeholder={good ? "Say what it gets people" : "Say what goes wrong"}
        aria-label={`${name}, what happens`}
        className="mt-0.5 text-muted-foreground"
      />
      {code && previews.length > 0 && <ExampleCode code={code} />}
    </ExampleFrame>
  );
}

function CalloutSide({
  source,
  fresh,
  onChange,
  onKeyDown,
  back,
}: {
  source: string;
  fresh?: boolean;
  onChange: (source: string) => void;
  onKeyDown: React.KeyboardEventHandler<HTMLTextAreaElement>;
  /** Where the cursor goes when the menu closes. */
  back: () => HTMLElement | null;
}) {
  const b = parseMdx(source).find((x) => x.t === "callout");
  const text = b?.t === "callout" ? b.text : "";
  const word = b?.t === "callout" ? b.tone : "info";
  const tone = toneOf(word);
  const { icon: Icon, color, label } = TONES[tone];
  const [draft, setDraft] = React.useState({ source, text });
  if (draft.source !== source) setDraft({ source, text });
  const change = (typed: string, kind: string) => {
    const out = [`<Callout tone="${kind}">`, captionText(typed), "</Callout>"]
      .filter(Boolean)
      .join("\n");
    setDraft({ source: out, text: typed });
    if (out !== source) onChange(out);
  };
  return (
    <aside className="docs-callout" data-callout={tone}>
      <div className="docs-callout-icon">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label={`${label}. Change the kind of callout`}
                title="Change the kind of callout"
                className={cn(TOOL, "-m-1 size-7", color)}
              />
            }
          >
            <Icon className="size-[19px]" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44" finalFocus={back}>
            {CALLOUT_TONES.map((id) => {
              const option = TONES[id];
              return (
                <DropdownMenuItem key={id} onClick={() => change(draft.text, id)}>
                  <option.icon className={option.color} />
                  {option.label}
                  {id === tone && <CheckIcon className="ml-auto" />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="docs-callout-body">
        <Words
          autoFocus={fresh}
          value={draft.text}
          onChange={(e) => change(e.target.value.replace(/\n/g, " "), word)}
          onKeyDown={onKeyDown}
          placeholder="What shouldn’t readers miss?"
          aria-label="Callout"
        />
      </div>
    </aside>
  );
}

function PreviewSide({ source, onChange }: { source: string; onChange: (source: string) => void }) {
  const { dark } = useStore();
  const b = parseMdx(source).find((x) => x.t === "preview");
  return (
    <div className="group/side relative" data-picture="">
      <Previews
        list={b?.t === "preview" ? [b.attrs] : []}
        dark={dark}
        className="min-h-40 rounded-xl p-8"
      />
      <Tools>
        <PicturePopover
          previews={source}
          onPreviews={(next) => next && onChange(next.split("\n")[0])}
        />
      </Tools>
    </div>
  );
}

export function MdxCard({
  widget,
  view,
  onLeaveTop,
}: {
  widget: Widget;
  view: EditorView;
  /** ↑ from the first field, with nothing above it. */
  onLeaveTop?: () => void;
}) {
  const sources = mdxSources(widget.node);
  const walk = walkFields(widget, view, onLeaveTop);
  const write = (next: string[]) => {
    const pos = widget.getPos();
    if (pos === undefined) return;
    const { selection, tr } = view.state;
    const picked = selection instanceof NodeSelection && selection.from === pos;
    tr.setNodeMarkup(pos, undefined, { sources: next });
    if (picked) tr.setSelection(NodeSelection.create(tr.doc, pos));
    view.dispatch(tr);
  };
  const [first] = sources;
  if (/^<Callout\b/.test(first))
    return (
      <CalloutSide
        source={first}
        fresh={widget.fresh}
        onChange={(next) => write([next])}
        onKeyDown={walk}
        back={() => widget.dom.querySelector("textarea")}
      />
    );
  if (/^<Preview\b/.test(first))
    return <PreviewSide source={first} onChange={(next) => write([next])} />;
  const enter = (side: "do" | "dont") =>
    window.setTimeout(() =>
      widget.dom.querySelector<HTMLElement>(`[data-side=${side}] textarea`)?.focus(),
    );
  const sides = sources.map((source, i) => {
    const good = /^<Do\b/.test(source);
    const other = good ? "dont" : "do";
    return (
      <ExampleSide
        key={good ? "do" : "dont"}
        source={source}
        fresh={widget.fresh && i === 0}
        alone={sources.length === 1}
        onChange={(next) => write(sources.map((s, j) => (j === i ? next : s)))}
        onRemove={() => {
          write(sources.filter((_, j) => j !== i));
          enter(other);
        }}
        onPair={() => {
          const both = newPair(takeApart(source)!.previews);
          both[good ? 0 : 1] = source;
          write(both);
          enter(other);
        }}
        onTurn={() => {
          write([putTogether({ ...takeApart(source)!, tag: good ? "Dont" : "Do" })]);
          enter(other);
        }}
        onKeyDown={walk}
      />
    );
  });
  return sources.length > 1 ? (
    <ExamplePair figures={sources.some(hasFigure)}>{sides}</ExamplePair>
  ) : (
    sides
  );
}
