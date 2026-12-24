// Every page people write: docs, guidelines, and components. The page itself is a title, a
// line about it, and its text, all editable where they are. What you can do to it is in the
// top bar, and what's worth knowing about it is in the column beside it.
// See docs/decisions/proposed-docs-editor.md.
import * as React from "react";
import {
  CheckIcon,
  CopyIcon,
  EllipsisIcon,
  FileCodeIcon,
  KeyboardIcon,
  LinkIcon,
  PanelRightIcon,
} from "lucide-react";
import { z } from "zod";

import { AutoText, SourceText } from "@/components/auto-text";
import {
  AgentPane,
  CopyButton,
  Dot,
  ReaderSwitch,
  copyText,
  useEffectiveReader,
} from "@/components/common";
import type { EditorApi, LinkTarget } from "@/components/docs-editor/docs-editor";
import { PageFoot } from "@/components/page-foot";
import { Asked, OutlineTicks, RailPart, ReadBy, SectionList } from "@/components/page-rail";
import { showShortcuts } from "@/components/shortcuts";
import { InTopbar } from "@/components/topbar-slot";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Line } from "@/lib/agent-format";
import { changeKey, showChanges } from "@/lib/changes";
import { markDone, type InboxItem } from "@/lib/inbox";
import { MOD } from "@/lib/keys";
import type { ProjectId } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { kept } from "@/lib/shared";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { countWords, outline, type Heading } from "@core/markdown/outline";

// ProseMirror and Milkdown are the heaviest part of the app, so the editor loads with the first page.
const DocsEditor = React.lazy(() =>
  import("@/components/docs-editor/docs-editor").then((m) => ({ default: m.DocsEditor })),
);

/** Whether the column beside the page is open. It's one choice for every page. */
const railOpen = kept("corpus.rail", z.boolean(), true, { follow: false });

/** What an agent gets for the same page. */
export type AgentView = {
  request: React.ReactNode;
  lines: Line[];
  /** One line on how the agent comes to have it. */
  note: React.ReactNode;
  formats?: string[];
  format?: string;
  onFormat?: (format: string) => void;
};

export type Template = { name: string; about: string; body: string };
/** A section a page is still missing, and the sections it goes before, by their ids. */
export type Part = Template & { before: string[] };

type Props = {
  project: ProjectId;
  /** This page's own route. */
  route: string;
  /** Where its file is in the repository. */
  path: string;
  updated: string;
  title: string;
  /** Left out where the name comes from somewhere else, like a component's schema. */
  onTitle?: (title: string) => void;
  description: string;
  onDescription: (description: string) => void;
  /** What keeps the page from being saved as it is. */
  problem?: string | null;
  /** The frontmatter lines, which the source shows and the fields above edit. */
  front: string[];
  body: string;
  onBody: (body: string) => void;
  /** The whole file, for copying. */
  markdown: string;
  /** What can be linked to, in reading order. This page is one of them. */
  pages: LinkTarget[];
  onCreatePage?: (title: string) => LinkTarget;
  mdx?: boolean;
  /** Not what's in the repository, or not there at all yet. */
  changed: boolean;
  isNew?: boolean;
  agent: AgentView;
  /** Ways to start a page with nothing on it. */
  templates?: Template[];
  /** What a page like this one has, and this one doesn't yet. */
  parts?: Part[];
  /** More rows for the page's menu. */
  menu?: React.ReactNode;
  /** What's on the page around the written part, like a component's preview and props. */
  frame?: (written: React.ReactNode) => React.ReactNode;
  /** The page's sections, where the written headings aren't all of them. */
  sections?: Heading[];
  /** Under the title, like a warning that a component is deprecated. */
  notice?: React.ReactNode;
};

/** A field reads as the page's own words until you point at it. */
const field =
  "-mx-2 w-[calc(100%+1rem)] rounded-lg px-2 transition-colors hover:bg-muted/60 focus:bg-transparent bg-transparent outline-none";

/** One line of text on its last line, so ↓ has nowhere to go inside it. */
function onLastLine(el: HTMLTextAreaElement) {
  const line = parseFloat(getComputedStyle(el).lineHeight);
  return el.selectionEnd === el.value.length || el.clientHeight < line * 1.9;
}

function PageMenu({
  title,
  source,
  onSource,
  markdown,
  path,
  words,
  children,
}: {
  title: string;
  source: boolean;
  onSource: () => void;
  markdown: string;
  path: string;
  words: number;
  children?: React.ReactNode;
}) {
  const copy = async (text: string, done: string) => {
    if (await copyText(text)) toast.add({ title: done });
  };
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground"
                  aria-label={`More for ${title || "this page"}`}
                />
              }
            />
          }
        >
          <EllipsisIcon />
        </TooltipTrigger>
        <TooltipContent>More</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onClick={() => void copy(markdown, "Page copied as Markdown")}>
          <CopyIcon />
          Copy page as Markdown
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void copy(window.location.href, "Link copied")}>
          <LinkIcon />
          Copy link
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onSource}>
          <FileCodeIcon />
          Edit as Markdown
          {source && <CheckIcon className="ml-auto" />}
        </DropdownMenuItem>
        {children && (
          <>
            <DropdownMenuSeparator />
            {children}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={showShortcuts}>
          <KeyboardIcon />
          Keyboard shortcuts
          <DropdownMenuShortcut>{MOD}/</DropdownMenuShortcut>
        </DropdownMenuItem>
        <p className="border-t px-2 pt-2 pb-1 text-xs leading-5 text-muted-foreground mt-1">
          {words === 1 ? "1 word" : `${words.toLocaleString("en-US")} words`}
          <span className="block truncate font-mono text-[11.5px]">{path}</span>
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function StartFrom<T extends Template>({
  title,
  templates,
  onPick,
}: {
  title: string;
  templates: T[];
  onPick: (template: T) => void;
}) {
  return (
    <section aria-label={title} className="max-w-[72ch]">
      <h2 className="text-[13px] text-muted-foreground">{title}</h2>
      <ul className="mt-2 -ml-2.5 grid gap-x-3 @md/page:grid-cols-2">
        {templates.map((t) => (
          <li key={t.name}>
            <button
              type="button"
              onClick={() => onPick(t)}
              className="w-full rounded-lg px-2.5 py-2 text-left transition-colors outline-none hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="block text-sm font-medium">{t.name}</span>
              <span className="block text-[13px] text-pretty text-muted-foreground">{t.about}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WrittenPage({
  project,
  route,
  path,
  updated,
  title,
  onTitle,
  description,
  onDescription,
  problem,
  front,
  body,
  onBody,
  markdown,
  pages,
  onCreatePage,
  mdx = false,
  changed,
  isNew = false,
  agent,
  templates,
  parts = [],
  menu,
  frame,
  sections: given,
  notice,
}: Props) {
  const { reader, setReader } = useStore();
  const mode = useEffectiveReader(reader);
  const rail = railOpen.use();
  const [source, setSource] = React.useState(false);
  const editor = React.useRef<EditorApi>(null);
  const titleField = React.useRef<HTMLTextAreaElement>(null);
  const descriptionField = React.useRef<HTMLTextAreaElement>(null);

  // The editor loads its text once. When the text changes from anywhere else, like a discard,
  // an undo, or another tab, it has to load again.
  const [loaded, setLoaded] = React.useState({ text: body, times: 0 });
  const [sent, setSent] = React.useState<{ text: string }>(() => ({ text: body }));
  if (body.trim() !== sent.text.trim()) {
    setSent({ text: body });
    setLoaded((now) => ({ text: body, times: now.times + 1 }));
  }
  const write = (next: string) => {
    // The page can read this before React renders again, so it's written in place.
    sent.text = next;
    onBody(next);
  };

  const sections = given ?? outline(body).filter((h) => h.depth < 4);
  const words = React.useMemo(() => countWords(body), [body]);

  const addAnswer = (item: InboxItem) => {
    const text = item.draft!.text;
    if (editor.current && mode !== "agents" && !source) editor.current.append(text);
    else onBody(`${body.trimEnd()}\n\n${text}\n`.trimStart());
    markDone(item.id, "added");
    toast.add({
      title: "Answer added at the end",
      description: "Read it over. If you take it out again, the question goes back to the inbox.",
    });
  };

  // A page with nothing on it offers ways to start, right under its first line.
  const blank = !!templates && !body.trim();
  const written = source ? (
    <>
      {/* The fields above write these lines, so here they're only shown. */}
      {front.length > 0 && (
        <pre className="mb-6 font-mono text-[13px] leading-6 whitespace-pre-wrap text-muted-foreground/70">
          {["---", ...front, "---"].join("\n")}
        </pre>
      )}
      <SourceText value={body} onChange={write} label={`${path} source`} />
    </>
  ) : (
    <React.Suspense fallback={<PageLoading />}>
      <DocsEditor
        key={`${route}-${loaded.times}`}
        api={editor}
        value={loaded.text}
        onChange={write}
        onLeaveTop={() => {
          const el = descriptionField.current;
          el?.focus();
          el?.setSelectionRange(el.value.length, el.value.length);
        }}
        pagePath={path}
        pages={pages}
        onCreatePage={onCreatePage}
        mdx={mdx}
        label={`${title || "Untitled"}, page text`}
        className={cn(blank && "is-starting", frame && "has-more-below")}
      />
      {blank && (
        <StartFrom
          title="Or start from"
          templates={templates}
          onPick={({ body: start }) => onBody(start)}
        />
      )}
      {parts.length > 0 && (
        <StartFrom
          title="This page still needs"
          templates={parts}
          onPick={(part) => editor.current?.add(part.body, part.before)}
        />
      )}
    </React.Suspense>
  );

  const pane = (className?: string) => (
    <AgentPane
      className={className}
      request={agent.request}
      lines={agent.lines}
      formats={agent.formats}
      format={agent.format}
      onFormat={agent.onFormat}
    />
  );

  const onlyLine = (text: string) => text.replace(/\s*\n\s*/g, " ");
  const head = (
    <header className="max-w-[72ch]">
      <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] text-pretty md:text-[32px]">
        {onTitle ? (
          <AutoText
            ref={titleField}
            value={title}
            onChange={(e) => onTitle(onlyLine(e.target.value))}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              const down = e.key === "ArrowDown" && onLastLine(e.currentTarget);
              if (e.key !== "Enter" && !down) return;
              e.preventDefault();
              descriptionField.current?.focus();
            }}
            autoFocus={!title}
            aria-label="Title"
            aria-invalid={!!problem || undefined}
            placeholder="Untitled"
            className={cn(field, "py-1 placeholder:text-muted-foreground/45")}
          />
        ) : (
          <span className="block py-1">{title}</span>
        )}
      </h1>
      <AutoText
        ref={descriptionField}
        value={description}
        onChange={(e) => onDescription(onlyLine(e.target.value))}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          const el = e.currentTarget;
          if (e.key === "Enter" || (e.key === "ArrowDown" && onLastLine(el))) {
            e.preventDefault();
            editor.current?.focus("start");
          } else if (
            (e.key === "ArrowUp" && el.selectionStart === 0) ||
            (e.key === "Backspace" && !el.value)
          ) {
            e.preventDefault();
            titleField.current?.focus();
          }
        }}
        aria-label="Description"
        placeholder="Add a line about this page"
        className={cn(
          field,
          "mt-0.5 py-1 text-base leading-relaxed text-pretty text-foreground/70 placeholder:text-muted-foreground/60 md:text-[17px]",
        )}
      />
      {problem && <p className="mt-2 text-sm text-bad">{problem}</p>}
    </header>
  );

  const beside = rail && mode === "people";
  return (
    <div className="@container/page">
      <InTopbar>
        {changed && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  className="font-normal"
                  onClick={() => showChanges(changeKey(route))}
                />
              }
            >
              <Dot tone="warn">{isNew ? "New" : "Edited"}</Dot>
            </TooltipTrigger>
            <TooltipContent>See what changed</TooltipContent>
          </Tooltip>
        )}
        <ReaderSwitch value={reader} onChange={setReader} compact className="mx-1" />
        <PageMenu
          title={title}
          source={source}
          onSource={() => setSource((s) => !s)}
          markdown={markdown}
          path={path}
          words={words}
        >
          {menu}
        </PageMenu>
        {mode === "people" && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={rail ? "Hide page details" : "Show page details"}
                  aria-pressed={rail}
                  className="hidden text-muted-foreground @min-[62rem]/topbar:inline-flex"
                  onClick={() => railOpen.set((now) => !now)}
                />
              }
            >
              <PanelRightIcon />
            </TooltipTrigger>
            <TooltipContent>{rail ? "Hide page details" : "Show page details"}</TooltipContent>
          </Tooltip>
        )}
      </InTopbar>

      {mode === "split" ? (
        // Type on the left, and the agent's copy updates on the right, word for word.
        <div className="mx-auto grid w-full max-w-[1520px] grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] gap-12 pt-10 pr-6 pb-16 pl-21">
          <article className="min-w-0 text-[15px]">
            {head}
            {notice}
            <div className="mt-8">{frame ? frame(written) : written}</div>
          </article>
          <div className="min-w-0">{pane("sticky top-16 max-h-[calc(100svh-5.5rem)]")}</div>
        </div>
      ) : (
        <div
          className={cn(
            // The space on the left is where the handles beside each block go.
            "mx-auto flex w-full justify-center gap-14 px-4 pt-6 pb-16 md:px-21 md:pt-10",
            beside && "@min-[62rem]/page:max-w-[1120px] @min-[62rem]/page:pr-8",
          )}
        >
          <article className="w-full max-w-[72ch] min-w-0 text-[15px]">
            {head}
            {notice}
            {mode === "agents" ? (
              <div className="mt-8 grid gap-4">
                <p className="text-sm text-pretty text-muted-foreground">{agent.note}</p>
                {pane()}
              </div>
            ) : (
              <>
                <div className="mt-8">{frame ? frame(written) : written}</div>
                {/* The editor leaves room under itself, and a component's own sections don't. */}
                {!blank && <PageFoot path={path} pages={pages} className={cn(frame && "mt-16")} />}
              </>
            )}
          </article>
          {beside && (
            <aside
              aria-label="About this page"
              className="sticky top-20 hidden max-h-[calc(100svh-6rem)] w-56 shrink-0 content-start gap-10 self-start overflow-y-auto pt-1 pb-8 [scrollbar-width:none] @min-[62rem]/page:grid"
            >
              {sections.length > 1 && (
                <RailPart title="On this page">
                  <SectionList sections={sections} />
                </RailPart>
              )}
              <Asked route={route} onAdd={addAnswer} />
              <ReadBy project={project} changed={changed} />
              <RailPart title="File">
                <div className="flex items-start gap-1">
                  <code className="min-w-0 flex-1 pt-1 font-mono text-xs leading-5 wrap-anywhere">
                    {/* A long path breaks after a folder, not inside a name. */}
                    {path.split(/(?<=\/)/).map((part, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && <wbr />}
                        {part}
                      </React.Fragment>
                    ))}
                  </code>
                  <CopyButton text={path} label="Copy the path" className="-mr-1" />
                </div>
                <p className="mt-1 text-[13px] text-muted-foreground tabular">
                  {changed ? "Edited" : "Updated"} {updated.toLowerCase()}
                </p>
              </RailPart>
            </aside>
          )}
        </div>
      )}

      {mode === "people" && (
        <OutlineTicks
          sections={sections}
          className={cn("max-md:hidden", beside && "@min-[62rem]/page:hidden")}
        />
      )}
    </div>
  );
}

/** An address with nothing at it. */
export function Missing({
  title,
  about,
  to,
  action,
  children,
}: {
  title: string;
  about: string;
  /** Somewhere to go instead. */
  to: string;
  action: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md px-4 pt-[22svh] text-center">
      <h1 className="text-xl font-semibold tracking-[-0.02em] text-balance">{title}</h1>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">{about}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {children}
        <Button variant="outline" onClick={() => navigate(to)}>
          {action}
        </Button>
      </div>
    </div>
  );
}

/** Where the text is about to be, so the page doesn't jump when the editor arrives. */
function PageLoading() {
  return (
    <div aria-label="Loading the page" className="grid max-w-[72ch] gap-3.5 pt-1.5" role="status">
      {["w-full", "w-11/12", "w-2/3"].map((w) => (
        <span key={w} className={cn("h-3.5 animate-pulse rounded bg-muted", w)} />
      ))}
    </div>
  );
}
