// Under a page: the sentences elsewhere that link here, then the pages on either side. None of
// it is part of the file, so a rule sets it apart from the words above.
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";

import type { LinkTarget } from "@/components/docs-editor/docs-editor";
import { cn } from "@/lib/utils";
import { linkContext } from "@core/markdown/links";

// A caption is inside its block's tags, which Markdown would read as one piece of HTML.
const TAGS = /^<\/?(?:Do|Dont|Callout|Preview)\b.*$/gm;

/** `pages` are in reading order, with this one among them. */
export function PageFoot({
  path,
  pages,
  className,
}: {
  path: string;
  pages: LinkTarget[];
  className?: string;
}) {
  const from = pages.flatMap((page) => {
    if (page.path === path || !page.body) return [];
    const context = linkContext(page.body.replace(TAGS, ""), page.path, path);
    return context ? [{ page, context }] : [];
  });
  const at = pages.findIndex((page) => page.path === path);
  const steps = [
    [pages[at - 1], "Previous", ArrowLeftIcon],
    [pages[at + 1], "Next", ArrowRightIcon],
  ] as const;
  return (
    <footer className={cn("mt-4 grid gap-10 border-t pt-8", className)}>
      {from.length > 0 && (
        <section aria-label="Linked from">
          <h2 className="text-[13px] text-muted-foreground">
            Linked from {from.length === 1 ? "1 page" : `${from.length} pages`}
          </h2>
          <ul className="mt-2 -ml-3 grid">
            {from.map(({ page, context }) => (
              <li key={page.path}>
                <a
                  href={`#${page.route}`}
                  className="block rounded-lg px-3 py-2 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="block text-sm font-medium">{page.title}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-pretty text-muted-foreground">
                    {context}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <nav aria-label="Nearby pages" className="flex justify-between gap-6">
        {steps.map(([to, label, Icon]) =>
          to ? (
            <a
              key={label}
              href={`#${to.route}`}
              className={cn(
                "group flex min-w-0 items-center gap-3 rounded-lg py-1 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                label === "Next" && "flex-row-reverse text-right",
              )}
            >
              <Icon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
              <span className="min-w-0">
                <span className="block text-[13px] text-muted-foreground">{label}</span>
                <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                  {to.title}
                </span>
              </span>
            </a>
          ) : (
            <span key={label} />
          ),
        )}
      </nav>
    </footer>
  );
}
