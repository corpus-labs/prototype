// The column beside a page. It says what the page can't say itself: where it sits in the
// project, who reads it and whether they have the latest words, and what links here.
// See docs/decisions/proposed-petals.md.
import * as React from "react";
import { GlobeIcon } from "lucide-react";

import { PetalMap } from "@/components/petals";
import { useProjectMap } from "@/components/project-home";
import { ToolLogo } from "@/components/tool-logo";
import { parseMdx, slug } from "@/lib/mdx-lite";
import type { ProjectId } from "@/lib/projects";
import { readersOf } from "@/lib/readers";
import { cn } from "@/lib/utils";

/** The headings of a written page, as the ids and labels “On this page” lists. */
export function headingsOf(body: string): [string, string][] {
  return parseMdx(body).flatMap((b): [string, string][] =>
    b.t === "h2" ? [[slug(b.text), b.text]] : [],
  );
}

/** A section's element: one of the page's own, or a heading in the written page by its slug. */
export function sectionEl(id: string): HTMLElement | null {
  return (
    document.getElementById(`sec-${id}`) ??
    [...document.querySelectorAll<HTMLElement>(".docs-prose h2")].find(
      (h) => slug(h.textContent ?? "") === id,
    ) ??
    null
  );
}

/** Which section sits under the top bar, for the “On this page” list. */
function useScrollSpy(ids: string[]) {
  const [active, setActive] = React.useState(ids[0]);
  // A clicked section stays selected until the reader scrolls on their own.
  const pinned = React.useRef<string | null>(null);
  const key = ids.join(" ");

  React.useEffect(() => {
    const list = key.split(" ");
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (pinned.current) return;
      let current = list[0];
      for (const id of list) {
        const top = sectionEl(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= 112) current = id;
      }
      // Short sections at the end never reach the top, so the end of the page selects the last one.
      // On desktop the content panel scrolls; on phones the window does.
      const panel = document.querySelector<HTMLElement>("[data-scroll-root]");
      const inPanel = !!panel && panel.scrollHeight > panel.clientHeight;
      const atEnd = inPanel
        ? panel.scrollTop > 0 && panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 4
        : window.scrollY > 0 &&
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActive(atEnd ? list[list.length - 1] : current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const release = () => {
      pinned.current = null;
    };
    measure();
    const panel = document.querySelector<HTMLElement>("[data-scroll-root]");
    panel?.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("keydown", release);
    return () => {
      cancelAnimationFrame(frame);
      panel?.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("keydown", release);
    };
  }, [key]);

  const jump = React.useCallback((id: string) => {
    pinned.current = id;
    setActive(id);
    sectionEl(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return [active, jump] as const;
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

/** A screen's sections, with the one being read marked on the rule. */
export function SectionList({ sections }: { sections: [string, string][] }) {
  const [active, jump] = useScrollSpy(sections.map(([k]) => k));
  return (
    <ul className="grid border-l">
      {sections.map(([k, label]) => (
        <li key={k}>
          <button
            type="button"
            aria-current={active === k ? "location" : undefined}
            className={cn(
              "-ml-px w-full border-l py-1 pr-2 pl-3 text-left text-sm transition-colors outline-none focus-visible:bg-muted focus-visible:text-foreground",
              active === k
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
            onClick={() => jump(k)}
          >
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Who gets this page, and whether they have the words as they are now. */
function ReadBy({
  project,
  changed,
  pending,
}: {
  project: ProjectId;
  changed: boolean;
  pending: string;
}) {
  const readers = readersOf(project);
  return (
    <RailPart title="Read by">
      <ul className="grid gap-2 text-sm">
        {readers.map((r) => (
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
        {changed ? pending : "All of them have these words."}
      </p>
    </RailPart>
  );
}

/** Where the page sits: the project drawn as its pages, with this one dark. */
function Place({ project, current }: { project: ProjectId; current: string }) {
  const items = useProjectMap(project);
  const [lit, setLit] = React.useState<string | null>(null);
  const pages = items.filter((i) => i.state === "full");
  const at = pages.findIndex((i) => i.id === current);
  const shown = items.find((i) => i.id === lit);
  const steps = [
    ["Previous", pages[at - 1]],
    ["Next", pages[at + 1]],
  ] as const;
  return (
    <div>
      <PetalMap
        items={items}
        current={current}
        lit={lit}
        onLit={setLit}
        className="w-[calc(var(--marks)*3.25rem)]"
        style={{ "--marks": Math.min(3, Math.ceil(items.length / 4)) } as React.CSSProperties}
      />
      <p className="mt-3 flex items-baseline justify-between gap-3 text-[13px] text-muted-foreground">
        <span className={cn("min-w-0 truncate", shown && "text-foreground")}>
          {shown ? shown.label : `Page ${at + 1} of ${pages.length}`}
        </span>
        <span className="flex shrink-0 gap-3">
          {steps.map(([label, to]) =>
            to ? (
              <a
                key={label}
                href={`#${to.route}`}
                aria-label={`${label} page: ${to.label}`}
                onMouseEnter={() => setLit(to.id)}
                onMouseLeave={() => setLit(null)}
                className="rounded-sm transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {label}
              </a>
            ) : (
              <span key={label} aria-hidden className="opacity-40">
                {label}
              </span>
            ),
          )}
        </span>
      </p>
    </div>
  );
}

/** The rail itself. It needs 1280px; below that the end of the page carries what matters. */
export function PageRail({
  project,
  current,
  sections,
  changed,
  pending = "They have the last version until you commit.",
  children,
}: {
  project: ProjectId;
  /** The page's id in its project's map. */
  current: string;
  sections: [string, string][];
  /** The page has edits its readers don't have yet. */
  changed: boolean;
  /** What to say about that. */
  pending?: string;
  children?: React.ReactNode;
}) {
  return (
    <aside
      aria-label="About this page"
      className="sticky top-20 hidden max-h-[calc(100svh-6rem)] w-56 shrink-0 content-start gap-10 overflow-y-auto pb-8 [scrollbar-width:none] xl:grid"
    >
      <Place project={project} current={current} />
      {sections.length > 1 && (
        <RailPart title="On this page">
          <SectionList sections={sections} />
        </RailPart>
      )}
      <ReadBy project={project} changed={changed} pending={pending} />
      {children}
    </aside>
  );
}
