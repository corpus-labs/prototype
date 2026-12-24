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
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { languageLabel } from "@/lib/highlight";
import { isMod } from "@/lib/keys";
import { parseMdx } from "@/lib/mdx-lite";
import { sampleLine, twigForLines } from "@/lib/preview-props";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { CALLOUT_TONES } from "@core/markdown/callouts";

import { addAfter, deleteBlock, insertBlock } from "./blocks";
import {
  MARKS,
  isAddress,
  linkWords,
  offsetAt,
  sourceOffset,
  toggleMark,
  type Cut,
} from "./caption";
import { selectBlock, stepFrom } from "./editor-keys";
import { AdjustIcon, CheckIcon, ImageIcon, MoreIcon, NoteIcon } from "./icons";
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
import { MONO, PreviewEditor } from "./preview-editor";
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
    run: insert(newPair(sampleLine(component))),
  },
  {
    id: "mdx-preview",
    label: "Component preview",
    group: "Guidance",
    icon: ImageIcon,
    words: "live rendering example demo",
    run: insert([sampleLine(component) || sampleLine("button")]),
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

/** Changes a field the way typing does, so what listens for typing hears it. */
function writeIn(event: React.SyntheticEvent<HTMLTextAreaElement>, { value, from, to }: Cut) {
  event.preventDefault();
  event.stopPropagation();
  const field = event.currentTarget;
  field.setRangeText(value, 0, field.value.length);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.setSelectionRange(from, to);
}

/** A caption. While nobody is typing in it, its links and code look like links and code. */
function Words({
  value,
  className,
  autoFocus,
  onKeyDown,
  ...props
}: Omit<React.ComponentProps<typeof AutoText>, "value" | "shown"> & { value: string }) {
  const [typing, setTyping] = React.useState(!!autoFocus);
  const shown = !typing && MARKUP.test(value) && <InlineMarkdown text={value} />;
  const cut = ({ selectionStart, selectionEnd }: HTMLTextAreaElement): Cut => ({
    value,
    from: selectionStart,
    to: selectionEnd,
  });
  return (
    <AutoText
      {...props}
      value={value}
      shown={shown}
      autoFocus={autoFocus}
      onFocus={() => setTyping(true)}
      onBlur={() => setTyping(false)}
      // The Markdown is longer than what's shown, so the cursor goes to the word that was clicked.
      onMouseDown={(e) => {
        const field = e.currentTarget;
        const words = field.previousElementSibling as HTMLElement;
        if (!shown || e.button !== 0) return;
        field.style.pointerEvents = "none";
        words.style.pointerEvents = "auto";
        words.inert = false;
        const offset = offsetAt(words, e.clientX, e.clientY);
        const link = document.elementFromPoint(e.clientX, e.clientY)?.closest("a");
        words.inert = true;
        field.style.pointerEvents = words.style.pointerEvents = "";
        if (link && isMod(e.nativeEvent)) {
          e.preventDefault();
          return link.click();
        }
        if (offset === null) return;
        e.preventDefault();
        field.focus({ preventScroll: true });
        const at = sourceOffset(value, offset);
        field.setSelectionRange(at, at);
      }}
      onKeyDown={(e) => {
        const plain = isMod(e.nativeEvent) && !e.altKey && !e.shiftKey;
        const key = plain ? e.key.toLowerCase() : "";
        const now = cut(e.currentTarget);
        if (MARKS[key]) writeIn(e, toggleMark(now, MARKS[key]));
        else if (key === "k" && now.from < now.to) writeIn(e, linkWords(now));
        else onKeyDown?.(e);
      }}
      onPaste={(e) => {
        const address = e.clipboardData.getData("text/plain").trim();
        const now = cut(e.currentTarget);
        if (now.from < now.to && isAddress(address)) writeIn(e, linkWords(now, address));
      }}
      className={cn(FIELD, className)}
    />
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

/** What an example shows, and the code under it. The picture changes as they do. */
function PicturePopover({
  view,
  previews,
  about,
  fresh,
  code,
  onPreviews,
  onCode,
}: {
  view: EditorView;
  previews: string;
  about?: string;
  /** Just added, so it's the first thing to set. */
  fresh?: boolean;
  code?: { text: string; lang: string };
  onPreviews: (lines: string) => void;
  /** Left out for a preview on its own, which has no code. */
  onCode?: (code: string, lang: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null);
  const popup = React.useRef<HTMLDivElement>(null);
  // It opens under the picture it changes, and in line with it.
  const [place, setPlace] = React.useState({ below: 6, shift: 0, align: "end" as "start" | "end" });
  const measure = () => {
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
  };
  React.useEffect(() => {
    if (!fresh) return;
    measure();
    setOpen(true);
    // Only as it's added.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) measure();
        setOpen(next);
      }}
    >
      <Tooltip disabled={open}>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <button
                  ref={button}
                  type="button"
                  aria-label="Change what it shows"
                  className={TOOL}
                />
              }
            />
          }
        >
          <AdjustIcon className="size-4" />
        </TooltipTrigger>
        <TooltipContent>Change what it shows</TooltipContent>
      </Tooltip>
      <PopoverContent
        ref={popup}
        align={place.align}
        alignOffset={place.shift}
        sideOffset={({ side }) => (side === "bottom" ? place.below : 6)}
        initialFocus={() =>
          popup.current?.querySelector<HTMLElement>("[data-slot=input], textarea") ?? true
        }
        onKeyDown={(event) => {
          // One history for the whole page, whatever changed.
          if (!isMod(event.nativeEvent) || event.key.toLowerCase() !== "z") return;
          event.preventDefault();
          (event.shiftKey ? redo : undo)(view.state, view.dispatch);
        }}
        className="max-h-(--available-height) w-[min(26rem,calc(100vw-2rem))] gap-4 overflow-y-auto overscroll-contain p-4"
      >
        <PreviewEditor
          previews={previews}
          about={about}
          single={!onCode}
          onChange={(next) => onPreviews(next)}
        />
        {onCode && <CodeField previews={previews} code={code} onCode={onCode} />}
      </PopoverContent>
    </Popover>
  );
}

/** The code people copy from an example. */
function CodeField({
  previews,
  code = { text: "", lang: "" },
  onCode,
}: {
  previews: string;
  code?: { text: string; lang: string };
  onCode: (code: string, lang: string) => void;
}) {
  const id = React.useId();
  const [draft, setDraft] = React.useState({ typed: code.text, code: code.text });
  if (draft.code !== code.text) setDraft({ typed: code.text, code: code.text });
  const same = twigForLines(previews);
  return (
    <div className="grid gap-1.5 border-t pt-3.5">
      <div className="flex items-baseline justify-between text-[13px]">
        <Label htmlFor={id} className="text-[13px] font-medium">
          Code
        </Label>
        {same && same !== code.text ? (
          <button
            type="button"
            onClick={() => onCode(same, "twig")}
            className="cursor-pointer rounded-sm text-muted-foreground underline-offset-4 outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Write it from the preview
          </button>
        ) : (
          code.text && <span className="text-muted-foreground">{languageLabel(code.lang)}</span>
        )}
      </div>
      <Textarea
        id={id}
        value={draft.typed}
        onChange={(e) => {
          const next = codeText(e.target.value, code.lang);
          setDraft({ typed: e.target.value, code: next.code });
          onCode(next.code, next.lang);
        }}
        spellCheck={false}
        placeholder="{{ include('…') }}"
        className={MONO}
      />
    </div>
  );
}

function ExampleSide({
  view,
  about,
  source,
  fresh,
  alone,
  onChange,
  onRemove,
  onPair,
  onTurn,
  onKeyDown,
}: {
  view: EditorView;
  about?: string;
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
            view={view}
            previews={parts.previews}
            about={about}
            code={code}
            onPreviews={(next) =>
              // Code that says the same as the preview goes on saying the same.
              change({
                previews: next,
                ...(parts.code &&
                  parts.code === twigForLines(parts.previews) && { code: twigForLines(next) }),
              })
            }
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

function PreviewSide({
  view,
  source,
  fresh,
  onChange,
}: {
  view: EditorView;
  source: string;
  fresh?: boolean;
  onChange: (source: string) => void;
}) {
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
        <PicturePopover view={view} previews={source} fresh={fresh} onPreviews={onChange} />
      </Tools>
    </div>
  );
}

export function MdxCard({
  widget,
  view,
  about,
  onLeaveTop,
}: {
  widget: Widget;
  view: EditorView;
  /** The component this page is about. */
  about?: string;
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
    return (
      <PreviewSide
        view={view}
        source={first}
        fresh={widget.fresh}
        onChange={(next) => write([next])}
      />
    );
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
        view={view}
        about={about}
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
