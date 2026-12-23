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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { Dot, linkClass } from "@/components/common";
import { CorpusMark } from "@/components/corpus-logo";
import { Petal, Tally } from "@/components/petals";
import { ToolLogo, type ToolId } from "@/components/tool-logo";
import { docsProjects, helpCenter } from "@/data/workspace";
import { getDraft, setDraft } from "@/lib/docs-drafts";
import { markDone, useInbox, type InboxItem, type InboxTarget } from "@/lib/inbox";
import { useProjects } from "@/lib/projects";
import { readersOf } from "@/lib/readers";
import { navigate } from "@/lib/router";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { splitFrontmatter } from "@core/markdown/frontmatter";
import { modelLabel } from "@/pages/editor";
import { MdxPeople } from "@/pages/guidelines";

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
            "block border-b px-4 py-4 outline-none hover:bg-background/60 focus-visible:bg-background md:px-6 lg:border-r",
            selected && "bg-background hover:bg-background lg:border-r-background",
          )}
        >
          <p className="text-[15px] leading-snug font-medium text-pretty">{item.title}</p>
          {item.asks ? (
            <p className="mt-3 flex items-center justify-between gap-4">
              <Tally
                count={item.asks}
                answered={landed}
                className={selected ? "text-foreground" : "text-foreground/55"}
              />
              <span className="text-[13px] text-muted-foreground tabular">{item.asks} asks</span>
            </p>
          ) : (
            <p className="mt-2.5 flex items-center gap-2 text-[13px] text-muted-foreground">
              {tool && <ToolLogo id={tool} className="size-3.5 text-foreground/70" />}
              {item.from}
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            <span>{item.project}</span>
            {landed ? (
              <Dot tone="good">Added</Dot>
            ) : item.kind === "note" ? (
              <Dot tone="warn">Waiting for review</Dot>
            ) : item.draft ? (
              <Dot tone="good">Draft ready</Dot>
            ) : (
              <Dot tone="off">Needs a person</Dot>
            )}
          </p>
        </a>
      </div>
    </li>
  );
}

/** Adds text to the end of its page: a commit for a component file, an in-tab draft for a docs page. */
function useApply() {
  const store = useStore();
  return (item: InboxItem, target: InboxTarget, text: string, message: string) => {
    if (target.kind === "component") {
      const body = store.files[target.fileId] ?? store.saved[target.fileId] ?? "";
      store.commit({
        fileId: target.fileId,
        message,
        mode: "main",
        body: `${body.replace(/\s*$/, "")}\n\n${text}\n`,
      });
    } else {
      const project = docsProjects.find((p) => p.id === target.projectId)!;
      const page = project.pages.find((p) => p.id === target.pageId)!;
      const current = getDraft(page.id) ?? {
        title: page.title,
        description: page.description,
        body: page.body,
      };
      setDraft(page.id, { ...current, body: `${current.body.replace(/\s*$/, "")}\n\n${text}\n` });
    }
    markDone(item.id);
  };
}

/** Where a page's file is, and its last section as it reads right now. */
function useEndOf(target: InboxTarget) {
  const { files, saved } = useStore();
  const last = (body: string) =>
    body
      .trim()
      .split(/^(?=## )/m)
      .at(-1) ?? "";
  if (target.kind === "component") {
    const mdx = files[target.fileId] ?? saved[target.fileId] ?? "";
    return {
      path: `docs/components/${target.fileId}.mdx`,
      tail: last(splitFrontmatter(mdx).body),
    };
  }
  const page = docsProjects
    .find((p) => p.id === target.projectId)!
    .pages.find((p) => p.id === target.pageId)!;
  return { path: page.path, tail: last(getDraft(page.id)?.body ?? page.body) };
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
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-2 text-[13px] text-muted-foreground md:px-8">
        <code className="font-mono text-xs">{path}</code>
        {aside}
      </div>
      <div
        inert
        className="flex max-h-36 flex-col justify-end overflow-hidden mask-t-from-10% mask-t-to-100% px-5 pb-7 opacity-60 md:px-8"
      >
        <MdxPeople body={tail} />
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
 * Who reads the page, each with a petal that fills once the new words reach it. A component's
 * file is committed right away. A docs page isn't until Phase 5, so its petals stay empty,
 * here and on the page itself.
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
  if (landed && !committed)
    return (
      <p className="animate-in text-[13px] text-muted-foreground duration-300 fade-in">
        Readers get it when the page is committed.
      </p>
    );
  return (
    <ul
      aria-label="Who reads this page"
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px]"
    >
      {readersOf(project.id).map((r, i) => (
        <li
          key={r.id}
          className={cn(
            "flex items-center gap-1.5 transition-colors duration-300",
            landed ? "text-foreground" : "text-muted-foreground",
          )}
          style={{ transitionDelay: landed ? `${450 + i * 150}ms` : "0ms" }}
        >
          <Petal
            state={landed ? "full" : "none"}
            delay={450 + i * 150}
            className="h-3.5 text-foreground"
          />
          {r.name}
        </li>
      ))}
    </ul>
  );
}

/** Answers being written, by question, for the rest of this tab. */
const typed = new Map<string, string>();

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
  const { ai, setPendingDraft } = useStore();
  const apply = useApply();
  const { target, draft } = item;
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus]);

  // Without a draft, a person writes the answer here and picks the page it goes on. What they
  // typed is kept while they look at something else.
  const [answer, setAnswer] = React.useState(() => typed.get(item.id) ?? "");
  const [pageId, setPageId] = React.useState("licenses");
  const pages = helpCenter.pages;
  const place: InboxTarget = target ?? {
    kind: "page",
    projectId: "help",
    pageId,
    title: pages.find((p) => p.id === pageId)!.title,
    route: `help-${pageId}`,
  };
  // Held once the answer lands: from then on the end of the page is the answer itself.
  const end = useEndOf(place);
  const [before, setBefore] = React.useState(end);
  if (!landed && (before.path !== end.path || before.tail !== end.tail)) setBefore(end);

  const add = () => {
    const text = draft ? draft.text : `## ${item.title}\n\n${answer.trim()}`;
    onLand();
    apply(item, place, text, draft?.commit ?? `Answer “${item.title}”`);
    const id = toast.add({
      title: `Added to ${place.title}`,
      description:
        place.kind === "component"
          ? "Committed to main. Agents get the new section on their next request."
          : "Kept in this tab with the page’s other edits, until Phase 5 can write the file.",
      actionProps: {
        children: "Open page",
        onClick: () => {
          toast.close(id);
          navigate(place.route);
        },
      },
    });
  };

  const open = () => {
    if (!target || !draft) return;
    if (target.kind === "component" && item.kind === "question") {
      // The component editor streams the draft in, ready to adjust before committing.
      setPendingDraft(item.id);
      navigate(`edit-${target.fileId}`);
      return;
    }
    if (target.kind === "page") apply(item, target, draft.text, draft.commit);
    navigate(target.route);
  };

  const dismiss = (title: string) => {
    toast.add({ title });
    onDismiss();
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
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Tally count={item.asks} answered={landed} className="h-[18px]" />
          <p className="text-[15px] text-muted-foreground" aria-live="polite">
            {landed
              ? `Asked ${item.asks} times. The next one gets an answer.`
              : `Asked ${item.asks} times this week. No page answered it.`}
          </p>
        </div>
      ) : (
        <p className="mt-3 max-w-[60ch] text-[15px] text-pretty text-muted-foreground">
          {item.from}. Readers and agents see it only after you approve it.
        </p>
      )}

      <section className="mt-8">
        {draft ? (
          <PageEnd
            path={before.path}
            tail={before.tail}
            landed={landed}
            aside={
              <span>
                {item.kind === "question"
                  ? `Drafted by ${modelLabel(ai.provider, ai.model)} from ${draft.source}`
                  : draft.source}
              </span>
            }
          >
            <MdxPeople body={draft.text} />
          </PageEnd>
        ) : (
          <>
            <p className="mb-6 max-w-[60ch] text-[15px] leading-relaxed text-pretty">
              No page or saved note covers this, so Corpus won’t guess at an answer. Somebody who
              knows writes it once, and every reader gets it.
            </p>
            <PageEnd
              path={before.path}
              tail={before.tail}
              landed={landed}
              aside={
                <Select
                  items={pages.map((p) => ({ value: p.id, label: p.title }))}
                  value={pageId}
                  onValueChange={(v) => v && setPageId(v)}
                  disabled={landed}
                >
                  <SelectTrigger size="sm" aria-label="Page the answer goes on">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {pages.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            >
              <h2 className="text-xl leading-snug font-semibold tracking-[-0.02em]">
                {item.title}
              </h2>
              <Textarea
                value={answer}
                onChange={(e) => {
                  typed.set(item.id, e.target.value);
                  setAnswer(e.target.value);
                }}
                readOnly={landed}
                aria-label="Answer"
                placeholder="Write the answer once"
                className="mt-3 field-sizing-content min-h-14 resize-none rounded-none border-0 bg-transparent p-0 text-[15px] leading-relaxed shadow-none placeholder:text-foreground/45 focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
              />
            </PageEnd>
          </>
        )}
      </section>

      {/* Always in reach: the drafts run long, and this is the decision. */}
      <footer className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-10 mt-auto pt-8 md:bottom-0">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t bg-background/92 py-4 backdrop-blur-md">
          <div className="flex gap-2 max-sm:flex-wrap">
            <Button onClick={add} disabled={landed || (!draft && !answer.trim())}>
              {/* Phones fit the three buttons on one line only with the short name. */}
              <span>
                {landed ? "Added to " : "Add to "}
                <span className="max-sm:hidden">{place.title}</span>
                <span className="sm:hidden">page</span>
              </span>
            </Button>
            {draft ? (
              <Button variant="outline" onClick={open} disabled={landed}>
                {item.kind === "question" ? "Edit in the page" : `Open ${place.title}`}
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
      <span className="flex min-w-0 items-center gap-3 text-[15px]">
        <Tally count={items.length} answered={false} className="h-4" />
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

/** The mark whole: every petal filled, nothing left as an outline. */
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
const LAND_MS = 1600;
const LEAVE_MS = 300;

export function Inbox({ id }: { id: string | null }) {
  const live = useInbox();
  const wide = useIsWide();
  // An answer that was just added keeps its place until its petals have filled.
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
  const asks = questions.reduce((n, q) => n + (q.asks ?? 0), 0);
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
              {questions.length
                ? `${questions.length} ${questions.length === 1 ? "question" : "questions"} nobody could answer, asked ${asks} times this week.`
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
              markDone(selected.id);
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
