// One article on the published site: the list of articles on the left, the words, and what's
// on the page to the right. Below the words, whether they helped, and the next article.
import * as React from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  CopyIcon,
  FileTextIcon,
  LinkIcon,
} from "lucide-react";

import { copyText } from "@/components/common";
import { useScrollSpy } from "@/components/page-rail";
import { Prose } from "@/components/prose";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import type { DocPage, DocsProject } from "@/data/workspace";
import { pageMarkdown } from "@/lib/agent-format";
import { addressOf } from "@/lib/router";
import { useStore } from "@/lib/store";
import type { BotReply } from "@/lib/support";
import { cn } from "@/lib/utils";
import { linkSection, resolveLink } from "@core/markdown/links";
import { outline, type Heading } from "@core/markdown/outline";

import { ask } from "./ask";
import { topics } from "./frame";
import { FOCUS, FRAME, siteHref, siteName, siteRoute, Source } from "./look";

/** Everything on the site, the open article picked out in the company's color. */
function Articles({ project, page }: { project: DocsProject; page: DocPage }) {
  return (
    <nav aria-label="Articles" className="max-lg:hidden print:hidden">
      <div className="sticky top-16 -ml-3 max-h-[calc(100svh-4rem)] overflow-y-auto py-14 pl-3 [scrollbar-width:thin]">
        <div className="grid gap-8">
          {topics(project.pages).map(([folder, pages]) => (
            <div key={folder}>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{folder}</h2>
              <ul className="mt-2 -ml-3 grid gap-px">
                {pages.map((p) => (
                  <li key={p.id}>
                    <a
                      href={siteHref(project, p)}
                      aria-current={p.id === page.id ? "page" : undefined}
                      className={cn(
                        "block rounded-lg px-3 py-1.5 text-[15px] leading-snug text-(--cui-muted) transition-colors hover:text-(--cui-ink) aria-[current=page]:bg-(--cui-charge-soft) aria-[current=page]:font-medium aria-[current=page]:text-(--cui-charge-deep) dark:aria-[current=page]:text-(--cui-ink)",
                        FOCUS,
                      )}
                    >
                      {p.title || "Untitled"}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}

/**
 * The article's sections. A bar slides along the rule to the one being read. They're real
 * links, so each can be opened in a tab or copied, and a plain click glides there.
 */
function Sections({ sections, hrefOf }: { sections: Heading[]; hrefOf: (id: string) => string }) {
  const [active, jump] = useScrollSpy(sections.map((s) => s.id));
  const list = React.useRef<HTMLUListElement>(null);
  const [bar, setBar] = React.useState({ top: 0, height: 0 });
  React.useLayoutEffect(() => {
    const on = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (on) setBar({ top: on.offsetTop, height: on.offsetHeight });
  }, [active, sections]);
  const top = Math.min(...sections.map((s) => s.depth));
  return (
    <ul ref={list} className="relative grid gap-0.5 border-l border-(--cui-line) text-[15px]">
      <li
        aria-hidden
        className="absolute -left-px w-0.5 rounded-full bg-(--cui-charge) transition-[top,height] duration-200 ease-out"
        style={bar}
      />
      {sections.map(({ id, text, depth }) => (
        <li key={id}>
          <a
            href={hrefOf(id)}
            aria-current={active === id ? "location" : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              window.history.replaceState(null, "", hrefOf(id));
              jump(id);
            }}
            className={cn(
              "block rounded-r-md py-1 leading-snug text-(--cui-muted) transition-colors hover:text-(--cui-ink) aria-[current]:text-(--cui-ink)",
              depth > top ? "pl-7" : "pl-4",
              FOCUS,
            )}
          >
            {text}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The article for an AI tool: copied, or as the plain Markdown its address ends in. */
function CopyPage({ project, page }: { project: DocsProject; page: DocPage }) {
  const { dark } = useStore();
  const copy = async () => {
    if (await copyText(pageMarkdown(page)))
      toast.add({ title: "Page copied as Markdown", description: "Paste it into any AI tool." });
  };
  const button =
    "flex h-10 items-center border border-(--cui-line) text-[15px] transition-colors hover:bg-(--cui-subtle) md:h-9 md:text-sm";
  return (
    <div className="flex print:hidden">
      <button
        type="button"
        onClick={copy}
        className={cn(button, FOCUS, "gap-2 rounded-l-lg border-r-0 px-3 focus-visible:z-10")}
      >
        <CopyIcon className="size-3.5" />
        Copy page
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="More ways to use this page"
          className={cn(button, FOCUS, "rounded-r-lg px-2.5 aria-expanded:bg-(--cui-subtle)")}
        >
          <ChevronDownIcon className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          data-canvas={dark ? "dark" : "light"}
          className="cui site w-56"
        >
          <DropdownMenuItem onClick={copy}>
            <CopyIcon />
            Copy as Markdown
          </DropdownMenuItem>
          <DropdownMenuItem render={<a href={`${siteHref(project, page)}-md`} />}>
            <FileTextIcon />
            View as Markdown
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={async () => {
              if (await copyText(addressOf(siteRoute(project, page))))
                toast.add({ title: "Link copied" });
            }}
          >
            <LinkIcon />
            Copy link
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * Whether the article helped. When it didn't, the reader says what they were after, and that's
 * a question like any other: another article answers it, or it goes to the team.
 */
function Helpful({ project, page }: { project: DocsProject; page: DocPage }) {
  const [said, setSaid] = React.useState<"yes" | "no" | null>(null);
  const [text, setText] = React.useState("");
  const [reply, setReply] = React.useState<BotReply | null>(null);
  const field = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (said === "no") field.current?.focus({ preventScroll: true });
  }, [said]);
  const button = cn(
    "h-11 rounded-lg border border-(--cui-line) px-4.5 text-[16px] font-medium transition-colors hover:bg-(--cui-subtle) md:h-10",
    FOCUS,
  );
  return (
    <section
      aria-label="Feedback"
      className="mt-16 border-t border-(--cui-line) pt-8 print:hidden"
      aria-live="polite"
    >
      {reply ? (
        reply.kind === "answer" ? (
          <>
            <p className="max-w-[56ch] text-[17px] leading-relaxed text-pretty">{reply.text}</p>
            <p className="mt-2 text-[15px] text-(--cui-muted)">
              From{" "}
              <Source
                project={project}
                page={reply.page}
                section={reply.section}
                className="text-(--cui-charge)"
              />
            </p>
          </>
        ) : (
          <p className="text-[17px] text-pretty">
            No article answers that yet. Your question is on the team’s list now.
          </p>
        )
      ) : said === "no" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) setReply(ask(text.trim(), project, page.id));
          }}
        >
          <label htmlFor="site-missing" className="text-[17px] font-medium">
            What were you looking for?
          </label>
          <div className="mt-3 flex gap-2">
            <input
              ref={field}
              id="site-missing"
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              className={cn(
                "h-11 min-w-0 flex-1 rounded-lg border border-(--cui-line) bg-transparent px-3.5 text-[16px] focus-visible:border-(--cui-charge) md:h-10",
                FOCUS,
              )}
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className={cn(
                "h-11 shrink-0 rounded-lg bg-(--cui-charge) px-5 text-[16px] font-medium text-white transition-opacity disabled:opacity-45 md:h-10 dark:bg-(--cui-charge-deep)",
                FOCUS,
              )}
            >
              Ask
            </button>
          </div>
        </form>
      ) : said === "yes" ? (
        <p className="text-[17px]">Good to hear.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <p className="text-[17px] font-medium">Did this answer your question?</p>
          <div className="flex gap-2">
            <button type="button" className={button} onClick={() => setSaid("yes")}>
              Yes
            </button>
            <button type="button" className={button} onClick={() => setSaid("no")}>
              No
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** The articles on either side, in the order the list has them. */
function Nearby({
  project,
  previous,
  next,
}: {
  project: DocsProject;
  previous?: DocPage;
  next?: DocPage;
}) {
  const steps = [
    ["Previous", previous, ArrowLeftIcon],
    ["Next", next, ArrowRightIcon],
  ] as const;
  return (
    <nav
      aria-label="Next articles"
      className="mt-10 grid gap-x-10 border-t border-(--cui-line) sm:grid-cols-2 print:hidden"
    >
      {steps.map(([label, to, Icon]) =>
        to ? (
          <a
            key={label}
            href={siteHref(project, to)}
            className={cn(
              "group flex items-start gap-3 rounded-sm py-7 max-sm:py-5 max-sm:not-first:border-t max-sm:not-first:border-(--cui-line)",
              label === "Next" && "sm:flex-row-reverse sm:text-right",
              FOCUS,
            )}
          >
            <Icon className="mt-[27px] size-5 shrink-0 text-(--cui-muted) transition-colors group-hover:text-(--cui-charge)" />
            <span className="min-w-0">
              <span className="block text-[15px] text-(--cui-muted)">{label}</span>
              <span className="mt-0.5 block text-[21px] leading-snug font-semibold tracking-[-0.025em] text-balance transition-colors group-hover:text-(--cui-charge)">
                {to.title || "Untitled"}
              </span>
            </span>
          </a>
        ) : (
          <span key={label} className="max-sm:hidden" />
        ),
      )}
    </nav>
  );
}

export function Article({ project, page }: { project: DocsProject; page: DocPage }) {
  const ordered = topics(project.pages).flatMap(([, pages]) => pages);
  const at = ordered.findIndex((p) => p.id === page.id);
  const sections = React.useMemo(() => outline(page.body), [page.body]);
  const hrefOf = React.useCallback(
    (id: string) => siteHref(project, page, id),
    // The page's address only depends on which page it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id, page.id],
  );
  // Links in the article go to other articles on the site, and to sections in them.
  const resolve = React.useCallback(
    (target: string) => {
      const section = linkSection(target);
      if (target.startsWith("#")) return section ? siteHref(project, page, section) : undefined;
      const path = resolveLink(page.path, target);
      const hit = project.pages.find((p) => p.path === path);
      return hit && siteHref(project, hit, section);
    },
    [project, page],
  );

  return (
    <div
      className={cn(
        FRAME,
        "lg:grid lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-x-14 xl:grid-cols-[224px_minmax(0,1fr)_196px]",
      )}
    >
      <Articles project={project} page={page} />

      <main id="site-main" tabIndex={-1} className="min-w-0 py-10 outline-none md:py-14">
        {/* Comes in with each article, so a change of page is seen without a jump. */}
        <article key={page.id} className="max-w-[700px] animate-in duration-300 fade-in">
          <header>
            <p className="text-[15px] font-medium text-(--cui-charge)">
              <a href={siteHref(project)} className={cn("hover:underline lg:hidden", FOCUS)}>
                {siteName(project)}
              </a>
              <span className="mx-2 text-(--cui-muted) lg:hidden">/</span>
              {page.folder}
            </p>
            <h1 className="mt-3 -ml-[0.04em] text-[42px] leading-[1] font-semibold tracking-[-0.05em] text-balance md:text-[60px]">
              {page.title || "Untitled"}
            </h1>
            {page.description && (
              <p className="mt-5 max-w-[46ch] text-[19px] leading-snug tracking-[-0.012em] text-pretty text-(--cui-muted) md:text-[21px]">
                {page.description}
              </p>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <CopyPage project={project} page={page} />
              <p className="text-[15px] text-(--cui-muted)">Updated {page.updated.toLowerCase()}</p>
            </div>
          </header>

          {/* Without room beside the article, its sections fold up above it. */}
          {sections.length > 2 && (
            <details className="group mt-9 border-y border-(--cui-line) xl:hidden print:hidden">
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-center justify-between rounded-sm py-3.5 text-[16px] font-medium [&::-webkit-details-marker]:hidden",
                  FOCUS,
                )}
              >
                On this page
                <ChevronDownIcon className="size-4 text-(--cui-muted) transition-transform group-open:rotate-180" />
              </summary>
              <ul className="grid pb-3">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={hrefOf(s.id)}
                      className={cn(
                        "block rounded-sm py-1.5 text-[16px] text-(--cui-muted) hover:text-(--cui-ink)",
                        s.depth > 2 && "pl-4",
                        FOCUS,
                      )}
                    >
                      {s.text}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="mt-11 md:mt-13">
            <Prose body={page.body} resolve={resolve} sectionHref={hrefOf} />
          </div>

          <Helpful project={project} page={page} />
          <Nearby project={project} previous={ordered[at - 1]} next={ordered[at + 1]} />
        </article>
      </main>

      <aside className="max-xl:hidden print:hidden">
        {sections.length > 0 && (
          <nav
            aria-label="On this page"
            className="sticky top-16 max-h-[calc(100svh-4rem)] overflow-y-auto py-14 pl-px [scrollbar-width:none]"
          >
            <h2 className="mb-3 text-[15px] font-semibold tracking-[-0.01em]">On this page</h2>
            <Sections key={page.id} sections={sections} hrefOf={hrefOf} />
          </nav>
        )}
      </aside>
    </div>
  );
}
