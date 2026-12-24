// Exploration: the published site a docs project builds, as its readers see it.
// Rendered without Corpus's own chrome, in the documented company's tokens (--cui-*).
// See docs/decisions/0001-knowledge-notebook.md.
import * as React from "react";

import { SectionLanding } from "@/components/page-rail";
import { Article } from "@/components/site/article";
import { Ask } from "@/components/site/ask";
import {
  BackToCorpus,
  SiteFooter,
  SiteHeader,
  siteVersion,
  topics,
  type Panel,
} from "@/components/site/frame";
import { BRAND, FOCUS, FRAME, siteHref, siteName, Source } from "@/components/site/look";
import "@/components/site/site.css";
import { docsProjects, type DocsProject } from "@/data/workspace";
import { docsLlmsTxt, pageMarkdown } from "@/lib/agent-format";
import { isMod } from "@/lib/keys";
import { useDocsProjects, usePageChanges } from "@/lib/pages";
import { useStore } from "@/lib/store";
import { answerFrom } from "@/lib/support";
import { useTitle } from "@/lib/title";
import { cn } from "@/lib/utils";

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
                  href={siteHref(project, p)}
                  className={cn(
                    "group grid gap-x-14 gap-y-1 rounded-sm py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:items-baseline",
                    FOCUS,
                  )}
                >
                  <span className="text-[17px] font-medium tracking-[-0.01em] transition-colors group-hover:text-(--cui-charge)">
                    {p.title || "Untitled"}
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

function SiteHome({
  project,
  fieldRef,
  onField,
}: {
  project: DocsProject;
  fieldRef: React.RefObject<HTMLTextAreaElement | null>;
  /** The big field came into view, or went out of it. */
  onField: (shown: boolean) => void;
}) {
  const hero = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = hero.current;
    if (!el) return;
    const watch = new IntersectionObserver(([e]) => onField(e.isIntersecting), {
      rootMargin: "-64px 0px 0px",
    });
    watch.observe(el);
    return () => {
      watch.disconnect();
      onField(false);
    };
  }, [onField]);
  return (
    <main id="site-main" tabIndex={-1} className="outline-none">
      <section className={BRAND}>
        <div className={cn(FRAME, "pt-12 pb-16 md:pt-20 md:pb-24")}>
          {/* Pulled left by its own side bearing, so the title and the line under it share an edge. */}
          <h1 className="-ml-[0.055em] text-[clamp(44px,8vw,104px)] leading-[0.95] font-semibold tracking-[-0.055em] text-balance">
            {/* A help center speaks to customers. A handbook says whose it is. */}
            {project.kind === "help-center" ? "How can we help?" : project.name}
          </h1>
          <div ref={hero} className="mt-8 md:mt-12">
            <Ask project={project} fieldRef={fieldRef} />
          </div>
        </div>
      </section>
      <div className={cn(FRAME, "grid gap-16 py-14 md:gap-24 md:py-20")}>
        <AskedMost project={project} />
        <Contents project={project} />
      </div>
    </main>
  );
}

/* Pages that aren't articles ----------------------------------------------- */

/** An address with no article: deleted, renamed, or only in this browser so far. */
function NoArticle({ project, unpublished }: { project: DocsProject; unpublished: boolean }) {
  return (
    <main id="site-main" tabIndex={-1} className={cn(FRAME, "py-16 outline-none md:py-24")}>
      <h1 className="-ml-[0.04em] text-[42px] leading-[1] font-semibold tracking-[-0.05em] text-balance md:text-[60px]">
        {unpublished ? "Not published yet" : "There’s no article here"}
      </h1>
      <p className="mt-5 max-w-[46ch] text-[19px] leading-snug text-pretty text-(--cui-muted) md:text-[21px]">
        {unpublished
          ? "This article is only in your edits. Readers get it once it’s committed."
          : "It may have been moved or renamed. Everything there is to read is below."}
      </p>
      <div className="mt-14">
        <Contents project={project} />
      </div>
    </main>
  );
}

/** What an AI tool gets from an address that ends in .md or .txt: only the words. */
function PlainText({ text }: { text: string }) {
  return (
    <main id="site-main" tabIndex={-1} className="outline-none">
      <pre className="px-5 pt-6 pb-24 font-mono text-[14px] leading-relaxed whitespace-pre-wrap wrap-anywhere md:px-8">
        {text}
      </pre>
    </main>
  );
}

/* The site ----------------------------------------------------------------- */

/**
 * `site-help` is a docs project's published home page and `site-help-refunds` one of its pages.
 * An address here can't hold a dot, so `-md` and `-llms-txt` stand in for `.md` and `llms.txt`.
 */
export function useSite(route: string) {
  const live = useDocsProjects();
  const version = siteVersion.use();
  if (!route.startsWith("site-")) return null;
  const rest = route.slice("site-".length);
  const id = live.find((p) => rest === p.id || rest.startsWith(`${p.id}-`))?.id;
  if (!id) return null;
  const all: DocsProject[] = version === "published" ? docsProjects : live;
  return {
    project: all.find((p) => p.id === id)!,
    pageId: rest === id ? null : rest.slice(id.length + 1),
  };
}

/** A docs project's published site: its home page, or one page with the article list beside it. */
export function PublishedSite({
  project,
  pageId,
  section,
}: {
  project: DocsProject;
  pageId: string | null;
  section: string | null;
}) {
  const { dark } = useStore();
  const live = useDocsProjects().find((p) => p.id === project.id)!;
  const edits = usePageChanges().filter((c) => c.project === project.id).length;
  const [panel, setPanel] = React.useState<Panel>(null);
  const [fieldShown, setFieldShown] = React.useState(false);
  const field = React.useRef<HTMLTextAreaElement>(null);

  const page = project.pages.find((p) => p.id === pageId);
  const source = page ? undefined : project.pages.find((p) => `${p.id}-md` === pageId);
  const plain = source
    ? pageMarkdown(source)
    : pageId === "llms-txt" && !page
      ? docsLlmsTxt(project)
      : null;
  const name = `Acme ${siteName(project)}`;
  const title = page
    ? page.title || "Untitled"
    : source
      ? `${source.title}, Markdown`
      : plain !== null
        ? "llms.txt"
        : pageId
          ? "No article"
          : "";
  useTitle(title ? `${title}, ${name}` : name);

  // ⌘K anywhere, or a slash when nothing is being typed.
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as Element | null)?.closest?.("input, textarea, [contenteditable]");
      const wanted = isMod(e) ? e.key.toLowerCase() === "k" : e.key === "/" && !typing;
      if (!wanted) return;
      e.preventDefault();
      if (fieldShown) field.current?.focus();
      else setPanel("ask");
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [fieldShown]);

  const corpusPage = live.pages.find((p) => p.id === (page ?? source)?.id);
  return (
    <div className="cui site min-h-svh bg-(--cui-surface)" data-canvas={dark ? "dark" : "light"}>
      {plain !== null ? (
        <PlainText text={plain} />
      ) : (
        <>
          <a
            href="#site-main"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("site-main")?.focus();
            }}
            className="fixed top-3 left-3 z-60 -translate-y-20 rounded-lg bg-white px-4 py-2.5 text-[15px] font-medium text-(--cui-charge-deep) shadow-lg outline-none focus:translate-y-0"
          >
            Skip to the article
          </a>
          <SiteHeader
            project={project}
            page={page}
            quiet={fieldShown}
            panel={panel}
            onPanel={setPanel}
          />
          {page ? (
            <Article project={project} page={page} />
          ) : pageId ? (
            <NoArticle project={project} unpublished={live.pages.some((p) => p.id === pageId)} />
          ) : (
            <SiteHome project={project} fieldRef={field} onField={setFieldShown} />
          )}
          <SiteFooter project={project} />
        </>
      )}
      <BackToCorpus
        route={corpusPage ? `${project.id}-${corpusPage.id}` : project.id}
        edits={edits}
      />
      <SectionLanding key={`${pageId}--${section}`} section={section} />
    </div>
  );
}
