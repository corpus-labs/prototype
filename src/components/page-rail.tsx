// The column beside a page. It says what the page can't say itself: what's on it, what people
// asked about it, and who reads it and whether they have the latest words.
import * as React from "react";
import { GlobeIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dot, linkClass } from "@/components/common";
import { ToolLogo } from "@/components/tool-logo";
import { docsProjects, questions } from "@/data/workspace";
import { useInbox, type InboxItem } from "@/lib/inbox";
import { glow } from "@/lib/glow";
import type { ProjectId } from "@/lib/projects";
import { readersOf } from "@/lib/readers";
import { shared } from "@/lib/shared";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { headingIds, type Heading } from "@core/markdown/outline";

/**
 * A section's element: one of the screen's own, or a heading in the written page. Headings
 * are found by counting the same way their ids were made, so two with the same words differ.
 */
export function sectionEl(id: string): HTMLElement | null {
  const own = document.getElementById(`sec-${id}`);
  if (own) return own;
  const idFor = headingIds();
  for (const el of document.querySelectorAll<HTMLElement>(
    ".docs-prose > :is(h1, h2, h3, h4, h5, h6)",
  ))
    if (idFor(el.textContent ?? "") === id) return el;
  return null;
}

/** What scrolls: the content panel on desktops, the window on phones. */
export function scrollRoot() {
  const panel = document.querySelector<HTMLElement>("[data-scroll-root]");
  return panel && getComputedStyle(panel).overflowY !== "visible" ? panel : null;
}

/** The section the reader asked for. It stays selected until they scroll on their own. */
const pinned = shared<string | null>(null);

/** Which section sits under the top bar. */
export function useScrollSpy(ids: string[]) {
  const [measured, setActive] = React.useState(ids[0]);
  const asked = pinned.use();
  const key = ids.join(" ");

  React.useEffect(() => {
    const list = key.split(" ");
    let frame = 0;
    const measure = () => {
      frame = 0;
      let current = list[0];
      for (const id of list) {
        const top = sectionEl(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= 112) current = id;
      }
      // Short sections at the end never reach the top, so the end of the page selects the last one.
      const box = scrollRoot() ?? document.documentElement;
      const atEnd = box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
      setActive(atEnd ? list[list.length - 1] : current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const release = () => pinned.set(null);
    measure();
    // Scrolling doesn't bubble, so listen on the way down for whichever box it is.
    document.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("keydown", release);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("keydown", release);
    };
  }, [key]);

  const jump = React.useCallback((id: string) => {
    pinned.set(id);
    sectionEl(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return [asked && ids.includes(asked) ? asked : measured, jump] as const;
}

/**
 * Goes to the section an address names. The page may still be loading its editor, so this
 * keeps looking for a moment before giving up.
 */
export function SectionLanding({
  section,
  onMissing,
}: {
  section: string | null;
  /** The page is there, and the section isn't. */
  onMissing?: () => void;
}) {
  const missing = React.useRef(onMissing);
  missing.current = onMissing;
  React.useEffect(() => {
    pinned.set(section);
    if (!section) return;
    const until = Date.now() + 2500;
    let timer = 0;
    const look = () => {
      const el = sectionEl(section);
      if (el) {
        el.scrollIntoView({ block: "start" });
        glow(el);
      } else if (Date.now() < until) timer = window.setTimeout(look, 60);
      else missing.current?.();
    };
    look();
    return () => window.clearTimeout(timer);
  }, [section]);
  return null;
}

export function RailPart({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0">
      <h2 className="flex items-baseline justify-between gap-3 text-[13px] text-muted-foreground">
        {title}
        {aside && <span className="tabular">{aside}</span>}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Contents({
  sections,
  active,
  onPick,
}: {
  sections: Heading[];
  active: string;
  onPick: (id: string) => void;
}) {
  const top = Math.min(...sections.map((s) => s.depth));
  return (
    <ul className="grid border-l">
      {sections.map(({ id, text, depth }) => (
        <li key={id}>
          <button
            type="button"
            aria-current={active === id ? "location" : undefined}
            className={cn(
              "-ml-px w-full border-l py-1 pr-2 text-left text-sm leading-5 text-pretty transition-colors outline-none focus-visible:bg-muted focus-visible:text-foreground",
              depth > top ? "pl-6" : "pl-3",
              active === id
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
            onClick={() => onPick(id)}
          >
            {text || "Untitled"}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A screen's sections, with the one being read marked on the rule. */
export function SectionList({ sections }: { sections: Heading[] }) {
  const [active, jump] = useScrollSpy(sections.map((s) => s.id));
  return <Contents sections={sections} active={active} onPick={jump} />;
}

/**
 * The same list for a page with no room beside it, or whose side column is closed: a line
 * for each section at the edge of the window, which open into their names.
 */
export function OutlineTicks({ sections, className }: { sections: Heading[]; className?: string }) {
  const [active, jump] = useScrollSpy(sections.map((s) => s.id));
  const top = Math.min(...sections.map((s) => s.depth));
  if (sections.length < 2) return null;
  return (
    <nav
      aria-label="On this page"
      // Out to the edge of the window, which is easy to hit without aiming.
      className={cn("group/ticks fixed top-1/2 right-0 z-20 -translate-y-1/2 pr-4", className)}
    >
      <ul
        aria-hidden
        className="grid justify-items-end gap-2.5 py-3 pr-1 pl-6 transition-opacity duration-150 group-focus-within/ticks:opacity-0 group-hover/ticks:opacity-0"
      >
        {sections.map(({ id, depth }) => (
          <li
            key={id}
            className={cn(
              "h-0.5 rounded-full transition-colors",
              depth > top ? "w-2.5" : "w-4",
              active === id ? "bg-foreground" : "bg-foreground/20",
            )}
          />
        ))}
      </ul>
      <div className="pointer-events-none absolute top-1/2 right-4 max-h-[70svh] w-60 -translate-y-1/2 translate-x-1 overflow-y-auto rounded-xl bg-popover p-4 opacity-0 shadow-lg ring-1 ring-foreground/10 transition duration-150 group-focus-within/ticks:pointer-events-auto group-focus-within/ticks:translate-x-0 group-focus-within/ticks:opacity-100 group-hover/ticks:pointer-events-auto group-hover/ticks:translate-x-0 group-hover/ticks:opacity-100">
        <Contents sections={sections} active={active} onPick={jump} />
      </div>
    </nav>
  );
}

type Ask = { id: string; text: string; count: number; item?: InboxItem };

/** Questions this page answered this week, and the ones that belong on it and have no answer. */
function useAsks(route: string): Ask[] {
  const { resolved } = useStore();
  const inbox = useInbox();
  const waiting = inbox.filter((i) => i.kind === "question" && i.target?.route === route);
  const fileId = route.match(/^(?:component|guide)-(.+)$/)?.[1];
  const known = fileId ? questions : docsProjects.flatMap((p) => p.questions);
  const answered = known.filter(
    (q) =>
      !waiting.some((i) => i.id === q.id) &&
      (q.status === "answered"
        ? q.source?.route === route
        : fileId !== undefined && resolved.includes(q.id) && "fileId" in q && q.fileId === fileId),
  );
  return [
    ...waiting.map((item) => ({ id: item.id, text: item.title, count: item.asks ?? 0, item })),
    ...answered.map((q) => ({ id: q.id, text: q.text, count: q.count })),
  ];
}

export function Asked({ route, onAdd }: { route: string; onAdd?: (item: InboxItem) => void }) {
  const asks = useAsks(route);
  if (!asks.length) return null;
  return (
    <RailPart title="Asked this week">
      <ul className="grid gap-4">
        {asks.map(({ id, text, count, item }) => (
          <li key={id} className="text-sm leading-snug">
            <span className="block text-pretty">{text}</span>
            <span className="mt-1.5 flex items-baseline text-[13px] text-muted-foreground tabular">
              <Dot tone={item ? "bad" : "good"}>
                {item ? `${count} times, no answer` : `${count} times, answered here`}
              </Dot>
            </span>
            {item?.draft && onAdd ? (
              <Button size="xs" variant="outline" className="mt-2" onClick={() => onAdd(item)}>
                Add the drafted answer
              </Button>
            ) : (
              item && (
                <a
                  href={`#inbox-${id}`}
                  className={cn(linkClass, "mt-1.5 inline-block text-[13px] font-normal")}
                >
                  Answer it
                </a>
              )
            )}
          </li>
        ))}
      </ul>
    </RailPart>
  );
}

/** Who gets this page, and whether they have the words as they are now. */
export function ReadBy({ project, changed }: { project: ProjectId; changed: boolean }) {
  return (
    <RailPart title="Read by">
      <ul className="grid gap-2 text-sm">
        {readersOf(project).map((r) => (
          <li key={r.id} className="flex items-center gap-2.5">
            <span className="grid size-4 shrink-0 place-items-center text-muted-foreground">
              {r.tool ? (
                <ToolLogo id={r.tool} className="size-3.5" />
              ) : (
                <GlobeIcon className="size-3.5" />
              )}
            </span>
            <span className="min-w-0 truncate">{r.name}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] leading-5 text-pretty text-muted-foreground" role="status">
        {changed
          ? "They have the last version until this one is committed."
          : "All of them have these words."}
      </p>
    </RailPart>
  );
}
