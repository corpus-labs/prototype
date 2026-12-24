// What every part of a published site shares: the company's color, its name, and addresses.
import type { DocPage, DocsProject } from "@/data/workspace";
import { cn } from "@/lib/utils";

/** The company's own color, one step deeper in the dark so white text on it stays readable. */
export const BRAND = "bg-(--cui-charge) text-white dark:bg-(--cui-charge-deep)";

/** Focus on the brand color: a white ring, since the usual blue one would vanish. */
export const ON_BRAND = "outline-none focus-visible:ring-3 focus-visible:ring-white/70";

export const FOCUS = "outline-none focus-visible:ring-3 focus-visible:ring-(--cui-focus)";

/** The page's columns: the list of articles, the article, and what's in it. */
export const FRAME = "mx-auto max-w-[1280px] px-5 md:px-8";
export const COLUMNS = "lg:grid lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-x-14";

export const siteRoute = (project: DocsProject, page?: DocPage) =>
  page ? `site-${project.id}-${page.id}` : `site-${project.id}`;

export const siteHref = (project: DocsProject, page?: DocPage, section?: string | null) =>
  `#${siteRoute(project, page)}${section ? `--${section}` : ""}`;

/** What the site calls itself, after the company's name. */
export const siteName = (project: DocsProject) =>
  project.kind === "help-center" ? "Help" : "Handbook";

/** The company's name, set as its logo. */
export function Logo({
  project,
  onClick,
  className,
}: {
  project: DocsProject;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <a
      href={siteHref(project)}
      onClick={onClick}
      className={cn("flex w-fit items-baseline gap-2.5 rounded-sm", ON_BRAND, className)}
    >
      <span className="text-[22px] leading-none font-bold tracking-[-0.06em]">Acme</span>
      <span className="text-[17px] leading-none tracking-[-0.02em]">{siteName(project)}</span>
    </a>
  );
}

/** Where an answer came from: the page, and the section when there is one. */
export function Source({
  project,
  page,
  section,
  className,
  onClick,
}: {
  project: DocsProject;
  page: DocPage;
  section?: { id: string; text: string } | null;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <a
      href={siteHref(project, page, section?.id)}
      onClick={onClick}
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
