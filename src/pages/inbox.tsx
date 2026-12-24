// Exploration: the inbox. Everything waiting on a person, in one list beside the item
// you're working on, the way Linear's inbox works. A question opens on the page it belongs
// on, with the answer already set into it. See docs/decisions/proposed-library-and-inbox.md
// and proposed-petals.md.
import * as React from "react";
import { ChevronLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { Dot, linkClass } from "@/components/common";
import { CorpusMark } from "@/components/corpus-logo";
import { Prose } from "@/components/prose";
import { ToolLogo, type ToolId } from "@/components/tool-logo";
import { modelLabel } from "@/lib/ai-models";
import {
  answers,
  type InboxItem,
  type InboxTarget,
  markDone,
  markOpen,
  setAnswer,
  useInbox,
} from "@/lib/inbox";
import { docsTargets, useDesignTargets } from "@/lib/link-targets";
import { editPage, pageNow, useDocsProjects } from "@/lib/pages";
import { useProjects } from "@/lib/projects";
import { nameReaders, readersOf } from "@/lib/readers";
import { navigate } from "@/lib/router";
import { useStore } from "@/lib/store";
import { times } from "@/lib/time";
import { cn } from "@/lib/utils";
import { splitFrontmatter } from "@core/markdown/frontmatter";

const DocsEditor = React.lazy(() =>
  import("@/components/docs-editor/docs-editor").then((m) => ({ default: m.DocsEditor })),
);

/** The list and the item sit side by side from here up. Below it, one shows at a time. */
const WIDE = "(min-width: 1024px)";

function useIsWide() {
  const [wide, setWide] = React.useState(() => window.matchMedia(WIDE).matches);
  React.useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

const TOOL: Record<string, ToolId> = { "Claude Code": "claude", Codex: "codex", Cursor: "cursor" };

function Row({
  item,
  selected,
  landed,
  leaving,
}: {
  item: InboxItem;
  selected: boolean;
  landed: boolean;
  leaving: boolean;
}) {
  const tool = TOOL[item.from?.split(",")[0] ?? ""];
  return (
    <li
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
        leaving ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <a
          href={`#inbox-${item.id}`}
          aria-current={selected ? "true" : undefined}
          className={cn(
            // The open row leaves out the rule on its right, so it runs into the item beside it.
            "flex gap-3 border-b px-4 py-4 outline-none hover:bg-background/60 focus-visible:bg-background md:px-6 lg:border-r",
            selected && "bg-background hover:bg-background lg:border-r-background",
          )}
        >
          {/* How often it was asked leads the row, so the list reads in order of need. */}
          <span className="w-8 shrink-0">
            {item.asks ? (
              <>
                <span className="block text-[17px] leading-5 font-semibold tracking-[-0.02em] tabular">
                  {item.asks}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {item.asks === 1 ? "ask" : "asks"}
                </span>
              </>
            ) : (
              tool && <ToolLogo id={tool} className="mt-px size-[18px]" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] leading-5 font-medium text-pretty">
              {item.title}
            </span>
            <span className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-[13px] text-muted-foreground">
              <span>{item.asks ? item.project : item.from}</span>
              {landed ? (
                <Dot tone="good">Added</Dot>
              ) : item.kind === "note" ? (
                <Dot tone="warn">To review</Dot>
              ) : item.draft ? (
                <Dot tone="good">Draft ready</Dot>
              ) : (
                <Dot tone="off">Needs a person</Dot>
              )}
            </span>
          </span>
        </a>
      </div>
    </li>
  );
}

/** Adds text to the end of its page: a commit for a component file, an edit for a docs page. */
function useApply() {
  const { files, commit } = useStore();
  return (item: InboxItem, target: InboxTarget, text: string, message: string) => {
    const onto = (body: string) => `${body.trimEnd()}\n\n${text.trim()}\n`.trimStart();
    if (target.kind === "component")
      commit({
        fileId: target.fileId,
        message,
        mode: "main",
        body: onto(files[target.fileId] ?? ""),
      });
    else {
      const page = pageNow(target.projectId, target.pageId);
      if (page) editPage(target.projectId, target.pageId, { body: onto(page.body) });
    }
    markDone(item.id, "added");
  };
}

/** Where a page's file is, and its last section as it reads right now. */
function useEndOf(target: InboxTarget) {
  const { files } = useStore();
  const projects = useDocsProjects();
  const last = (body: string) =>
    body
      .trim()
      .split(/^(?=## )/m)
      .at(-1) ?? "";
  if (target.kind === "component")
    return {
      path: `docs/components/${target.fileId}.mdx`,
      tail: last(splitFrontmatter(files[target.fileId] ?? "").body),
    };
  const page = projects
    .find((p) => p.id === target.projectId)
    ?.pages.find((p) => p.id === target.pageId);
  return { path: page?.path ?? "", tail: last(page?.body ?? "") };
}

/** Everything the answer can link to: the pages of the project it goes in. */
function usePagesNear(target: InboxTarget) {
  const projects = useDocsProjects();
  const design = useDesignTargets();
  if (target.kind === "component") return design;
  const project = projects.find((p) => p.id === target.projectId);
  return project ? docsTargets(project) : [];
}

/**
 * The page an answer belongs on, open at its end, with the new words set in place. What's
 * already there is quiet, and runs off the top because the page goes on above it.
 */
function PageEnd({
  path,
  tail,
  aside,
  landed,
  children,
}: {
  path: string;
  tail: string;
  aside?: React.ReactNode;
  landed: boolean;
  children: React.ReactNode;
}) {
  return (
    // Nothing here cuts off what's inside, since the editor's menus open past the edge.
    <div className="rounded-xl border bg-card">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-2 text-[13px] text-muted-foreground md:px-8">
        <code className="font-mono text-xs">{path}</code>
        {aside}
      </div>
      <div
        inert
        className="flex max-h-36 flex-col justify-end overflow-hidden mask-t-from-10% mask-t-to-100% px-5 pb-7 opacity-60 md:px-8"
      >
        <Prose body={tail} />
      </div>
      <div
        className={cn(
          "border-l-[3px] px-[17px] py-7 transition-colors duration-700 md:px-[29px]",
          landed ? "border-transparent" : "border-good bg-good-soft/55",
        )}
      >
        {children}
      </div>
      <div className="h-8" />
    </div>
  );
}

/**
 * Who gets the page, and whether they have the new words yet. A component's file is committed
 * right away. A docs page isn't until Phase 5, so its readers still have the last version.
 */
function Readers({
  item,
  landed,
  committed,
}: {
  item: InboxItem;
  landed: boolean;
  committed: boolean;
}) {
  const project = useProjects().find((p) => p.name === item.project);
  if (!project) return null;
  const readers = readersOf(project.id);
  const names = nameReaders(readers);
  return (
    <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground" aria-live="polite">
      {landed ? (
        committed ? (
          <Dot tone="good" className="text-foreground">
            {names} have it now
          </Dot>
        ) : (
          "Readers get it when the page is committed."
        )
      ) : (
        <>
          <span className="flex shrink-0 items-center gap-1.5 text-foreground/70">
            {readers.map((r) => r.tool && <ToolLogo key={r.id} id={r.tool} className="size-3.5" />)}
          </span>
          Read by {names}
        </>
      )}
    </p>
  );
}

function Detail({
  item,
  landed,
  onLand,
  onDismiss,
  focus,
}: {
  item: InboxItem;
  landed: boolean;
  onLand: () => void;
  onDismiss: () => void;
  /** Move the reader here: the last item was handled, rather than another one picked. */
  focus: boolean;
}) {
  const { ai } = useStore();
  const apply = useApply();
  const { target, draft } = item;
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus]);

  // Without a page, whoever answers picks one, starting from the likeliest.
  const projects = useDocsProjects();
  const home = projects.find((p) => p.name === item.project) ?? projects.at(-1)!;
  const [picked, setPicked] = React.useState(item.near);
  const page = home.pages.find((p) => p.id === picked) ?? home.pages[0];
  const place: InboxTarget = target ?? {
    kind: "page",
    projectId: home.id,
    pageId: page.id,
    title: page.title || "Untitled",
    route: `${home.id}-${page.id}`,
  };
  const pages = usePagesNear(place);

  // The words are the reader's to change right here, before they go on the page. The editor
  // loads its text once, so it keeps what it was given and only the store sees each change.
  const suggested = draft?.text ?? `## ${item.title}\n\n`;
  const [first] = React.useState(() => answers.get()[item.id] ?? suggested);
  const written = answers.use()[item.id] ?? suggested;
  // The words that went on the page, which stay up for a moment after they land.
  const [added, setAdded] = React.useState<string | null>(null);
  const text = added ?? written;
  const empty = !text.replace(/^#+ .*$/m, "").trim();

  // Held once the answer lands: from then on the end of the page is the answer itself.
  const end = useEndOf(place);
  const [before, setBefore] = React.useState(end);
  if (!landed && (before.path !== end.path || before.tail !== end.tail)) setBefore(end);

  const add = () => {
    onLand();
    setAdded(text);
    apply(item, place, text, draft?.commit ?? `Answer “${item.title}”`);
    setAnswer(item.id, null);
    const id = toast.add({
      title: `Added to ${place.title}`,
      description:
        place.kind === "component"
          ? "Committed to main. Agents get it on their next request."
          : "Kept in this browser with your other changes.",
      actionProps: {
        children: "Open page",
        onClick: () => {
          toast.close(id);
          navigate(place.route);
        },
      },
    });
  };

  const dismiss = (title: string) => {
    onDismiss();
    const id = toast.add({
      title,
      actionProps: {
        children: "Undo",
        onClick: () => {
          markOpen(item.id);
          toast.close(id);
          navigate(`inbox-${item.id}`);
        },
      },
    });
  };

  return (
    <article className="mx-auto flex min-h-full w-full max-w-[880px] flex-col px-4 pt-6 md:px-10 lg:pt-16">
      <a
        href="#inbox"
        className="mb-5 -ml-1.5 inline-flex items-center gap-1 self-start rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
      >
        <ChevronLeftIcon className="size-4" />
        Inbox
      </a>
      <p className="text-sm text-muted-foreground">
        {item.project}
        {target && (
          <>
            {", "}
            {item.kind === "question" ? "belongs on " : "for "}
            <a href={`#${target.route}`} className={cn(linkClass, "font-normal text-foreground")}>
              {target.title}
            </a>
          </>
        )}
      </p>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-2 max-w-[26ch] text-[28px] leading-[1.12] font-semibold tracking-[-0.03em] text-balance outline-none md:text-[32px]"
      >
        {item.title}
      </h1>
      {item.asks ? (
        <p
          className="mt-3 max-w-[60ch] text-[15px] text-pretty text-muted-foreground"
          aria-live="polite"
        >
          {landed
            ? `Asked ${times(item.asks)}. The next one gets an answer.`
            : draft
              ? `Asked ${times(item.asks)} this week. No page answered it.`
              : `Asked ${times(item.asks)} this week. No page or saved note covers it, so Corpus won’t guess. Somebody who knows writes it once.`}
        </p>
      ) : (
        <p className="mt-3 max-w-[60ch] text-[15px] text-pretty text-muted-foreground">
          {item.from}. Readers and agents see it only after you approve it.
        </p>
      )}

      <section className="mt-8" aria-label="The answer, on its page">
        <PageEnd
          path={before.path}
          tail={before.tail}
          landed={landed}
          aside={
            target ? (
              draft && (
                <span>
                  {item.kind === "question"
                    ? `Drafted by ${modelLabel(ai.provider, ai.model)} from ${draft.source}`
                    : draft.source}
                </span>
              )
            ) : (
              <Select
                items={home.pages.map((p) => ({ value: p.id, label: p.title || "Untitled" }))}
                value={page.id}
                onValueChange={(v) => v && setPicked(v)}
                disabled={landed}
              >
                <SelectTrigger size="sm" aria-label="Page the answer goes on">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {home.pages.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title || "Untitled"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          }
        >
          {landed ? (
            <Prose body={text} />
          ) : (
            <React.Suspense fallback={<Prose body={first} />}>
              <DocsEditor
                value={first}
                onChange={(next) => setAnswer(item.id, next)}
                pagePath={before.path}
                pages={pages}
                gutter={false}
                mdx={place.kind === "component"}
                placeholder="Write the answer once"
                label={`Answer to “${item.title}”`}
              />
            </React.Suspense>
          )}
        </PageEnd>
      </section>

      {/* Always in reach: the drafts run long, and this is the decision. */}
      <footer className="@container/foot sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-10 mt-auto pt-8 md:bottom-0">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t bg-background/92 py-4 backdrop-blur-md">
          <div className="flex flex-wrap gap-2">
            <Button onClick={add} disabled={landed || empty}>
              {/* A narrow column fits the three buttons on one line only with the short name. */}
              <span>
                {landed ? "Added to " : "Add to "}
                <span className="@max-[26rem]/foot:hidden">{place.title}</span>
                <span className="@[26rem]/foot:hidden">page</span>
              </span>
            </Button>
            {draft ? (
              <Button variant="outline" onClick={() => navigate(place.route)} disabled={landed}>
                Open the page
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => dismiss("Asked Priya to answer it")}
                disabled={landed}
              >
                Ask a teammate
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={landed}
              onClick={() =>
                dismiss(item.kind === "note" ? "Note dismissed" : "Question dismissed")
              }
            >
              Dismiss
            </Button>
          </div>
          <Readers item={item} landed={landed} committed={place.kind === "component"} />
        </div>
      </footer>
    </article>
  );
}

/**
 * On a project's home page: what of this project is waiting in the inbox, one click from
 * the first item. Nothing shows when nothing is waiting.
 */
export function InboxNotice({ project, className }: { project: string; className?: string }) {
  const items = useInbox().filter((i) => i.project === project);
  if (!items.length) return null;
  const questions = items.filter((i) => i.kind === "question").length;
  const notes = items.length - questions;
  const parts = [
    questions && `${questions} ${questions === 1 ? "question" : "questions"} nobody could answer`,
    notes && `${notes} ${notes === 1 ? "note" : "notes"} to review`,
  ].filter(Boolean);
  return (
    <a
      href={`#inbox-${items[0].id}`}
      className={cn(
        "group flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="flex min-w-0 items-baseline gap-2.5 text-[15px]">
        <span className="size-1.5 shrink-0 self-center rounded-full bg-bad" />
        <span className="text-pretty">
          <span className="font-medium">{parts.join(" and ")}</span>, waiting in the inbox
        </span>
      </span>
      <span className="text-sm text-muted-foreground underline decoration-border underline-offset-4 transition-colors group-hover:text-foreground group-hover:decoration-foreground">
        Open the inbox
      </span>
    </a>
  );
}

function NothingWaiting() {
  return (
    <div className="text-center">
      <CorpusMark className="mx-auto size-16" />
      <p className="mt-7 text-xl font-semibold tracking-[-0.02em]">Nothing waiting</p>
      <p className="mt-1.5 text-[15px] text-pretty text-muted-foreground">
        New questions and notes from AI tools show up here.
      </p>
    </div>
  );
}

/** How long an added answer stays up before the next item: long enough to see it arrive. */
const LAND_MS = 1100;
const LEAVE_MS = 300;

export function Inbox({ id }: { id: string | null }) {
  const live = useInbox();
  const wide = useIsWide();
  // An answer that was just added keeps its place until the reader has seen it land.
  const [landing, setLanding] = React.useState<{
    item: InboxItem;
    at: number;
    leaving: boolean;
  } | null>(null);
  // Handling an item opens the next one right away, before the address catches up.
  const [jump, setJump] = React.useState<string | null>(null);
  const [handled, setHandled] = React.useState(0);
  React.useEffect(() => setJump(null), [id]);
  // Messages sit above the bar of buttons instead of over it (the Toaster in main.tsx).
  React.useEffect(() => {
    document.documentElement.setAttribute("data-bottom-bar", "");
    return () => document.documentElement.removeAttribute("data-bottom-bar");
  }, []);

  const items = landing
    ? [...live.slice(0, landing.at), landing.item, ...live.slice(landing.at)]
    : live;
  const opened = items.find((i) => i.id === (jump ?? id));
  // On wide screens something is always open; below that the list shows until you pick one.
  const selected = opened ?? (wide ? items[0] : undefined);
  const questions = items.filter((i) => i.kind === "question");
  const notes = items.filter((i) => i.kind === "note");
  // What's still waiting, so the count drops as soon as an answer lands.
  const waiting = live.filter((i) => i.kind === "question");
  const asks = waiting.reduce((n, q) => n + (q.asks ?? 0), 0);
  const showList = wide || !selected;

  const after = (item: InboxItem) => {
    const at = items.findIndex((i) => i.id === item.id);
    const rest = items.filter((i) => i.id !== item.id);
    return (rest[at] ?? rest[0])?.id ?? null;
  };
  const moveOn = React.useCallback((next: string | null) => {
    setJump(next);
    setHandled((n) => n + 1);
    navigate(next ? `inbox-${next}` : "inbox");
  }, []);

  // Let the answer land, take its row away, then open the next. Picking another row skips ahead.
  const landingId = landing?.item.id;
  const nextId = landing ? after(landing.item) : null;
  const openId = selected?.id;
  React.useEffect(() => {
    if (!landingId) return;
    if (openId !== landingId) {
      setLanding(null);
      return;
    }
    const leave = window.setTimeout(() => setLanding((l) => l && { ...l, leaving: true }), LAND_MS);
    const done = window.setTimeout(() => {
      setLanding(null);
      moveOn(nextId);
    }, LAND_MS + LEAVE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, [landingId, openId, nextId, moveOn]);

  const row = (i: InboxItem) => (
    <Row
      key={i.id}
      item={i}
      selected={i.id === openId}
      landed={i.id === landingId}
      leaving={i.id === landingId && !!landing?.leaving}
    />
  );

  return (
    // On wide screens both sides run up under the clear top bar and scroll on their own.
    <div className="flex min-h-[calc(100svh-7rem)] lg:-mt-12 lg:-mb-12 lg:h-[calc(100svh-0.5rem)] lg:min-h-0">
      {showList && (
        <section
          aria-label="Inbox"
          className="flex w-full shrink-0 flex-col bg-sidebar/45 lg:w-[320px] lg:overflow-y-auto xl:w-[372px]"
        >
          {/* Each part draws its own piece of the rule on the right, so the open row can leave it out. */}
          <header className="border-b px-4 pt-6 pb-5 md:px-6 lg:border-r lg:pt-16">
            <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em]">Inbox</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
              {waiting.length
                ? `${waiting.length} ${waiting.length === 1 ? "question" : "questions"} nobody could answer, asked ${times(asks)} this week.`
                : notes.length
                  ? `${notes.length} ${notes.length === 1 ? "note" : "notes"} from AI tools to review.`
                  : "Every question this week is handled."}
            </p>
          </header>
          {questions.length > 0 && <ul>{questions.map(row)}</ul>}
          {notes.length > 0 && (
            <>
              <h2 className="border-b px-4 pt-7 pb-2.5 text-sm font-medium md:px-6 lg:border-r">
                Saved by AI tools
              </h2>
              <ul>{notes.map(row)}</ul>
            </>
          )}
          {items.length || wide ? (
            <div className="flex-1 lg:border-r" />
          ) : (
            <div className="grid flex-1 place-items-center px-6 pt-10 pb-24">
              <NothingWaiting />
            </div>
          )}
        </section>
      )}
      {selected ? (
        <section aria-label="Selected item" className="min-w-0 flex-1 lg:overflow-y-auto">
          <Detail
            key={selected.id}
            item={selected}
            landed={selected.id === landingId}
            focus={handled > 0}
            onLand={() =>
              setLanding({ item: selected, at: items.indexOf(selected), leaving: false })
            }
            onDismiss={() => {
              const next = after(selected);
              markDone(selected.id, "closed");
              moveOn(next);
            }}
          />
        </section>
      ) : (
        wide && (
          <section className="grid flex-1 place-items-center p-10 text-center">
            <NothingWaiting />
          </section>
        )
      )}
    </div>
  );
}
