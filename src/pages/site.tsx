// Exploration: the published site a docs project builds, as its readers see it.
// Rendered without Corpus's own chrome, in the documented company's tokens (--cui-*).
// See docs/decisions/0001-knowledge-notebook.md.
import * as React from "react";
import { CheckIcon, CopyIcon, MoonIcon, SearchIcon, SunIcon } from "lucide-react";

import { toast } from "@/components/ui/toast";
import { CorpusMark } from "@/components/corpus-logo";
import { copyText } from "@/components/common";
import { Prose } from "@/components/prose";
import type { DocPage, DocsProject } from "@/data/workspace";
import { resolveLink } from "@core/markdown/links";
import { useDocsProjects } from "@/lib/pages";
import { foldersOf } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { useStore } from "@/lib/store";
import { answerFrom, type BotReply } from "@/lib/support";
import { cn } from "@/lib/utils";

/** Getting started first, the way readers expect a help center to open. */
function topics(pages: DocPage[]) {
  return foldersOf(pages).sort(
    ([a], [b]) => Number(b === "Getting started") - Number(a === "Getting started"),
  );
}

const href = (project: DocsProject, page?: DocPage) =>
  page ? `#site-${project.id}-${page.id}` : `#site-${project.id}`;

/** Headings in a page's body, for the "On this page" list. */
function headingsOf(body: string) {
  return [...body.matchAll(/^#{2,3}\s+(.+)$/gm)].map((m) => m[1].trim());
}

/** Plain search across titles, descriptions, and text: every word has to appear. */
function searchPages(pages: DocPage[], query: string) {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (!words.length) return [];
  return pages
    .filter((p) => {
      const text = `${p.title} ${p.description} ${p.body}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .slice(0, 5);
}

/* Header and footer ------------------------------------------------------- */

/** The company's own color, one step deeper in the dark so white text on it stays readable. */
const BRAND = "bg-(--cui-charge) text-white dark:bg-(--cui-charge-deep)";

/** Focus on the brand color: a white ring, since the usual blue one would vanish. */
const FOCUS = "outline-none focus-visible:ring-3 focus-visible:ring-white/60";

/**
 * The company's name, set as its logo. The site takes the company's look, not Corpus's:
 * its color runs across the top of every page.
 */
function SiteHeader({
  project,
  onSearch,
}: {
  project: DocsProject;
  /** Opens the field on the home page. The home page itself doesn't need the button. */
  onSearch?: () => void;
}) {
  const { dark, setTheme } = useStore();
  return (
    <header className={cn("sticky top-0 z-30", BRAND)}>
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-4 px-5 md:px-8">
        <a href={href(project)} className={cn("flex items-baseline gap-2.5 rounded-sm", FOCUS)}>
          <span className="text-[22px] leading-none font-bold tracking-[-0.06em]">Acme</span>
          <span className="text-[17px] leading-none tracking-[-0.02em]">
            {project.kind === "help-center" ? "Help" : "Handbook"}
          </span>
        </a>
        <div className="ml-auto flex items-center gap-1">
          {onSearch && (
            <button
              type="button"
              onClick={onSearch}
              className={cn(
                "flex h-10 items-center gap-2 rounded-lg px-3 text-[15px] transition-colors hover:bg-white/15",
                FOCUS,
              )}
            >
              <SearchIcon className="size-4 shrink-0" />
              Ask or search
            </button>
          )}
          <button
            type="button"
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            onClick={() => setTheme(dark ? "light" : "dark")}
            className={cn(
              "-mr-3 grid size-10 place-items-center rounded-lg transition-colors hover:bg-white/15",
              FOCUS,
            )}
          >
            {dark ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}

function SiteFooter({ project }: { project: DocsProject }) {
  return (
    <footer className="border-t border-(--cui-line)">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-5 py-8 text-sm text-(--cui-muted) sm:flex-row sm:items-center sm:justify-between md:px-8">
        <span>© 2026 Acme, Inc</span>
        <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span>
            For AI tools: <code className="font-mono text-[13px]">{project.site}/llms.txt</code>
          </span>
          <a
            href="#projects"
            className="flex items-center gap-1.5 rounded-md border border-(--cui-line) px-2 py-1 text-[13px] text-(--cui-ink) transition-colors hover:bg-(--cui-subtle)"
          >
            <CorpusMark className="size-3.5" />
            Built with Corpus
          </a>
        </span>
      </div>
    </footer>
  );
}

/** The prototype's way back to the editor. Not part of the published site. */
function BackToCorpus({ project }: { project: DocsProject }) {
  return (
    <a
      href={`#${project.id}`}
      data-prototype-only
      className="fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-foreground px-3.5 py-2 text-[13px] font-medium text-background shadow-lg"
    >
      <CorpusMark className="size-3.5" />
      Back to Corpus
    </a>
  );
}

/* Ask or search ------------------------------------------------------------ */

const FIELD = "site-ask";

/** Open the home page's field from anywhere. Each page is its own screen, so it's found by id. */
function openField(project: DocsProject, onHome: boolean) {
  if (!onHome) navigate(`site-${project.id}`);
  window.setTimeout(() => document.getElementById(FIELD)?.focus(), onHome ? 0 : 80);
}

/** Where an answer came from: the page, and the section when there is one. */
function Source({
  project,
  page,
  section,
  className,
}: {
  project: DocsProject;
  page: DocPage;
  section?: { id: string; text: string } | null;
  className?: string;
}) {
  return (
    <a
      href={href(project, page)}
      className={cn(
        "rounded-sm underline decoration-current/35 underline-offset-4 transition-colors outline-none hover:decoration-current focus-visible:ring-3 focus-visible:ring-current/40",
        className,
      )}
    >
      {page.title}
      {section ? `, ${section.text}` : ""}
    </a>
  );
}

/**
 * One line to type on, as big as the title. Typing lists the articles that match. Asking gets
 * an answer in the same size, written from those pages and naming the one it used; when no
 * page covers the question, it says so and passes it to a person instead of guessing.
 */
function AskOrSearch({ project }: { project: DocsProject }) {
  const [query, setQuery] = React.useState("");
  const [asked, setAsked] = React.useState<{ q: string; reply: BotReply } | null>(null);
  const q = query.trim();
  const answer = asked && asked.q === q ? asked.reply : null;
  const matches = q.length > 1 && !answer ? searchPages(project.pages, q) : [];
  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q) setAsked({ q, reply: answerFrom(q, project.pages) });
        }}
        className="flex items-end gap-4 border-b-2 border-white/45 transition-colors focus-within:border-white hover:border-white/80"
      >
        {/* Grows with the question, so a long one can still be read whole on a phone. */}
        <textarea
          id={FIELD}
          rows={1}
          enterKeyHint="send"
          value={query}
          onChange={(e) => setQuery(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          placeholder="Ask a question"
          aria-label="Ask a question or search the articles"
          className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent py-[17px] text-[24px] leading-[1.25] tracking-[-0.025em] caret-white outline-none placeholder:text-white/75 md:py-[19px] md:text-[34px]"
        />
        <button
          type="submit"
          disabled={!q}
          className={cn(
            "mb-3 h-11 shrink-0 rounded-lg bg-white px-5 text-[16px] font-medium text-(--cui-charge-deep) transition-opacity disabled:opacity-0 md:mb-4.5",
            FOCUS,
          )}
        >
          Ask
        </button>
      </form>
      <div aria-live="polite">
        {answer &&
          (answer.kind === "answer" ? (
            <div className="mt-7 max-w-[46ch] animate-in duration-300 fade-in slide-in-from-bottom-2">
              <p className="text-[21px] leading-snug tracking-[-0.015em] text-pretty md:text-[26px]">
                {answer.text}
              </p>
              <p className="mt-4 text-[16px]">
                From <Source project={project} page={answer.page} section={answer.section} />
              </p>
            </div>
          ) : (
            <div className="mt-7 max-w-[46ch] animate-in duration-300 fade-in slide-in-from-bottom-2">
              <p className="text-[21px] leading-snug tracking-[-0.015em] text-pretty md:text-[26px]">
                No article answers that yet.
              </p>
              <p className="mt-4 text-[16px]">
                It’s on the list of pages to write now.
                {project.id === "help" &&
                  " If it can’t wait, reply to your receipt email and a person will help."}
              </p>
            </div>
          ))}
        {q.length > 1 && !answer && (
          <div className="mt-6">
            {matches.length ? (
              <ul className="grid gap-3">
                {matches.map((p) => (
                  <li key={p.id} className="text-[18px]">
                    <Source project={project} page={p} className="font-medium" />
                    <span className="ml-3 text-[16px] max-sm:hidden">{p.description}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[16px]">
                No article title matches. Press Ask to get an answer from the pages.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* Home --------------------------------------------------------------------- */

/**
 * What people ask most, already answered: each reply is what the support bot would say, with
 * the page it used. Questions no page covers stay off this list.
 */
function AskedMost({ project }: { project: DocsProject }) {
  const list = project.questions
    .filter((q) => q.status === "answered")
    .sort((a, b) => b.count - a.count)
    .flatMap((q) => {
      const reply = answerFrom(q.text, project.pages);
      return reply.kind === "answer" ? [{ q, reply }] : [];
    });
  if (!list.length) return null;
  return (
    <section aria-labelledby="asked-most">
      <h2 id="asked-most" className="sr-only">
        Asked most
      </h2>
      <ul className="grid gap-x-14 gap-y-12 md:grid-cols-2">
        {list.map(({ q, reply }) => (
          <li key={q.id}>
            <h3 className="text-[22px] leading-snug font-semibold tracking-[-0.025em] text-balance">
              {q.text}
            </h3>
            <p className="mt-2.5 max-w-[54ch] text-[16px] leading-relaxed text-pretty">
              {reply.text}
            </p>
            <p className="mt-3 text-[15px] text-(--cui-muted)">
              From{" "}
              <Source
                project={project}
                page={reply.page}
                section={reply.section}
                className="text-(--cui-charge)"
              />
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every article, set like the contents page of a manual. */
function Contents({ project }: { project: DocsProject }) {
  return (
    <section aria-label="All articles" className="border-t border-(--cui-line)">
      {topics(project.pages).map(([folder, pages]) => (
        <div
          key={folder}
          className="grid gap-x-14 border-b border-(--cui-line) py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]"
        >
          <h2 className="pt-4 text-[22px] leading-snug font-semibold tracking-[-0.025em]">
            {folder}
          </h2>
          <ul className="divide-y divide-(--cui-line)">
            {pages.map((p) => (
              <li key={p.id}>
                <a
                  href={href(project, p)}
                  className="group grid gap-x-14 gap-y-1 rounded-sm py-4 outline-none focus-visible:ring-3 focus-visible:ring-(--cui-focus) sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:items-baseline"
                >
                  <span className="text-[17px] font-medium tracking-[-0.01em] transition-colors group-hover:text-(--cui-charge)">
                    {p.title}
                  </span>
                  <span className="text-[15px] leading-relaxed text-pretty text-(--cui-muted)">
                    {p.description}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function SiteHome({ project }: { project: DocsProject }) {
  return (
    <main>
      <section className={BRAND}>
        <div className="mx-auto max-w-[1280px] px-5 pt-12 pb-16 md:px-8 md:pt-20 md:pb-24">
          {/* Pulled left by its own side bearing, so the title and the line under it share an edge. */}
          <h1 className="-ml-[0.055em] text-[clamp(44px,8vw,104px)] leading-[0.95] font-semibold tracking-[-0.055em] text-balance">
            {/* A help center speaks to customers. A handbook says whose it is. */}
            {project.kind === "help-center" ? "How can we help?" : project.name}
          </h1>
          <div className="mt-8 md:mt-12">
            <AskOrSearch project={project} />
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1280px] gap-16 px-5 py-14 md:gap-24 md:px-8 md:py-20">
        <AskedMost project={project} />
        <Contents project={project} />
      </div>
    </main>
  );
}

/* A page ------------------------------------------------------------------- */

/** Scroll to one of the article's headings, clear of the header. */
function jumpTo(heading: string) {
  const el = [...document.querySelectorAll<HTMLElement>("article h2, article h3")].find(
    (h) => h.textContent?.trim() === heading,
  );
  if (el) window.scrollTo({ top: el.offsetTop - 96, behavior: "smooth" });
}

function SitePage({ project, page }: { project: DocsProject; page: DocPage }) {
  const [helpful, setHelpful] = React.useState<"yes" | "no" | null>(null);
  const ordered = topics(project.pages).flatMap(([, pages]) => pages);
  const i = ordered.findIndex((p) => p.id === page.id);
  const prev = ordered[i - 1];
  const next = ordered[i + 1];
  const headings = headingsOf(page.body);
  // Relative links in the page open the page they point to on the site.
  const resolve = (target: string) => {
    const path = resolveLink(page.path, target);
    const hit = project.pages.find((p) => p.path === path);
    return hit ? href(project, hit) : undefined;
  };
  const md = `# ${page.title}\n\n${page.description}\n\n${page.body}`;

  return (
    <main className="mx-auto grid max-w-[1280px] gap-10 px-5 py-10 md:grid-cols-[220px_minmax(0,1fr)] md:px-8 xl:grid-cols-[220px_minmax(0,1fr)_200px]">
      <nav aria-label="Articles" className="hidden md:block">
        <div className="sticky top-26 -ml-2.5 grid gap-6 text-sm">
          {topics(project.pages).map(([folder, pages]) => (
            <div key={folder}>
              <p className="mb-1.5 px-2.5 text-[13px] font-medium text-(--cui-muted)">{folder}</p>
              <ul className="grid gap-0.5">
                {pages.map((p) => (
                  <li key={p.id}>
                    <a
                      href={href(project, p)}
                      aria-current={p.id === page.id ? "page" : undefined}
                      className={cn(
                        "block rounded-md px-2.5 py-1.5 transition-colors hover:bg-(--cui-subtle)",
                        p.id === page.id &&
                          "bg-(--cui-charge-soft) font-medium text-(--cui-charge-deep) dark:text-(--cui-charge)",
                      )}
                    >
                      {p.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <article className="min-w-0">
        <p className="text-sm text-(--cui-muted)">
          <a href={href(project)} className="hover:text-(--cui-ink)">
            {project.kind === "help-center" ? "Help" : "Handbook"}
          </a>
          <span className="mx-2">/</span>
          {page.folder}
        </p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-[36px] leading-[1.05] font-semibold tracking-[-0.04em] text-balance md:text-[48px]">
              {page.title}
            </h1>
            <p className="mt-3 text-[18px] text-(--cui-muted)">{page.description}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (await copyText(md))
                toast.add({
                  title: "Page copied as Markdown",
                  description: "Paste it into any AI tool.",
                });
            }}
            className="flex shrink-0 items-center gap-2 self-start rounded-lg border border-(--cui-line) px-3 py-1.5 text-sm transition-colors hover:bg-(--cui-subtle)"
          >
            <CopyIcon className="size-3.5" />
            Copy page
          </button>
        </div>
        <p className="mt-3 text-[13px] text-(--cui-muted)">Updated {page.updated.toLowerCase()}</p>

        <div className="mt-8 border-t border-(--cui-line) pt-8">
          <Prose body={page.body} resolve={resolve} />
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-(--cui-line) pt-6 text-sm">
          {helpful ? (
            <span className="flex items-center gap-2 text-(--cui-muted)">
              <CheckIcon className="size-4 text-(--cui-success)" />
              Thanks. That helps us improve this page.
            </span>
          ) : (
            <>
              <span className="text-(--cui-muted)">Was this page helpful?</span>
              {(
                [
                  ["yes", "Yes"],
                  ["no", "No"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setHelpful(v)}
                  className="rounded-lg border border-(--cui-line) px-3.5 py-1.5 transition-colors outline-none hover:bg-(--cui-subtle) focus-visible:ring-3 focus-visible:ring-(--cui-focus)"
                >
                  {label}
                </button>
              ))}
            </>
          )}
        </div>

        <nav
          aria-label="Next articles"
          className="mt-8 grid grid-cols-2 border-t border-(--cui-line)"
        >
          {(
            [
              ["Previous", prev],
              ["Next", next],
            ] as const
          ).map(([label, to]) =>
            to ? (
              <a
                key={label}
                href={href(project, to)}
                className={cn(
                  "group rounded-sm py-5 outline-none focus-visible:ring-3 focus-visible:ring-(--cui-focus)",
                  label === "Next" && "text-right",
                )}
              >
                <span className="block text-sm text-(--cui-muted)">{label}</span>
                <span className="mt-0.5 block text-[17px] font-medium transition-colors group-hover:text-(--cui-charge)">
                  {to.title}
                </span>
              </a>
            ) : (
              <span key={label} />
            ),
          )}
        </nav>
      </article>

      {headings.length > 0 && (
        <aside className="hidden xl:block">
          <div className="sticky top-26 text-sm">
            <p className="mb-2 text-[13px] font-medium">On this page</p>
            <ul className="grid gap-1.5 border-l border-(--cui-line)">
              {headings.map((h) => (
                <li key={h}>
                  <button
                    type="button"
                    onClick={() => jumpTo(h)}
                    className="-ml-px border-l border-transparent pl-3 text-left text-(--cui-muted) transition-colors outline-none hover:border-(--cui-ink) hover:text-(--cui-ink) focus-visible:border-(--cui-charge) focus-visible:text-(--cui-ink)"
                  >
                    {h}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
    </main>
  );
}

/* The site ---------------------------------------------------------------- */

/** `site-help` is a docs project's published home page, `site-help-refunds` one of its pages. */
export function useSite(route: string) {
  const projects = useDocsProjects();
  if (!route.startsWith("site-")) return null;
  const rest = route.slice("site-".length);
  const project = projects.find((p) => rest === p.id || rest.startsWith(`${p.id}-`));
  if (!project) return null;
  return { project, pageId: rest === project.id ? null : rest.slice(project.id.length + 1) };
}

/** A docs project's published site: its home page, or one page with the article list beside it. */
export function PublishedSite({
  project,
  pageId,
}: {
  project: DocsProject;
  pageId: string | null;
  section: string | null;
}) {
  const { dark } = useStore();
  const page = pageId ? project.pages.find((p) => p.id === pageId) : undefined;

  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openField(project, !pageId);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [pageId, project]);

  return (
    <div className="cui min-h-svh bg-(--cui-surface)" data-canvas={dark ? "dark" : "light"}>
      <SiteHeader
        project={project}
        onSearch={pageId ? () => openField(project, false) : undefined}
      />
      {page ? <SitePage project={project} page={page} /> : <SiteHome project={project} />}
      <SiteFooter project={project} />
      <BackToCorpus project={project} />
    </div>
  );
}
