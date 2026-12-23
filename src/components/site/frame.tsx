// The site around its pages: a header that opens into a panel for asking and browsing, the
// footer, and the prototype's own way back to Corpus.
import * as React from "react";
import { Dialog } from "@base-ui/react/dialog";
import { MenuIcon, MoonIcon, SearchIcon, SunIcon, XIcon } from "lucide-react";

import { CorpusMark } from "@/components/corpus-logo";
import type { DocPage, DocsProject } from "@/data/workspace";
import { MOD } from "@/lib/keys";
import { foldersOf } from "@/lib/projects";
import { shared } from "@/lib/shared";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

import { Ask, lastUnanswered } from "./ask";
import { BRAND, COLUMNS, FOCUS, FRAME, Logo, ON_BRAND, siteHref } from "./look";

/** Getting started first, the way readers expect a help center to open. */
export function topics<P extends DocPage>(pages: P[]) {
  return foldersOf(pages).sort(
    ([a], [b]) => Number(b === "Getting started") - Number(a === "Getting started"),
  );
}

/** Which way the header opens: on the field, or on the list of articles. */
export type Panel = "ask" | "browse" | null;

const ICON_BUTTON =
  "grid size-11 shrink-0 place-items-center rounded-lg transition-colors hover:bg-black/15 md:size-10";

function ThemeButton({ className }: { className?: string }) {
  const { dark, setTheme } = useStore();
  return (
    <button
      type="button"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn(ICON_BUTTON, ON_BRAND, className)}
    >
      {dark ? <SunIcon className="size-4.5" /> : <MoonIcon className="size-4.5" />}
    </button>
  );
}

/**
 * The company's color runs across the top of every page. Asking or browsing pulls it down over
 * the page, as if the header opened, and the home page's big field is in it.
 */
export function SiteHeader({
  project,
  page,
  quiet,
  panel,
  onPanel,
}: {
  project: DocsProject;
  page?: DocPage;
  /** The home page's own field is on screen, so the header doesn't need one. */
  quiet: boolean;
  panel: Panel;
  onPanel: (panel: Panel) => void;
}) {
  const { dark } = useStore();
  const field = React.useRef<HTMLTextAreaElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const shut = () => onPanel(null);
  // Closing keeps what was open until it's out of sight.
  const [last, setLast] = React.useState<Panel>(panel);
  if (panel && panel !== last) setLast(panel);

  return (
    <header className={cn("sticky top-0 z-30 print:hidden", BRAND)}>
      <div className={cn(FRAME, "flex h-16 items-center", page && COLUMNS)}>
        <Logo project={project} />
        <div className="ml-auto flex items-center gap-1 lg:ml-0 lg:w-full">
          <button
            type="button"
            aria-label="Ask or search"
            aria-keyshortcuts="Meta+K Control+K"
            onClick={() => onPanel("ask")}
            className={cn(
              "flex h-11 items-center gap-2.5 rounded-lg text-[15px] transition-[background-color,opacity] max-lg:w-11 max-lg:justify-center max-lg:hover:bg-black/15 lg:h-10 lg:w-full lg:max-w-[420px] lg:bg-black/15 lg:px-3.5 lg:hover:bg-black/25",
              !page && "lg:ml-auto lg:max-w-[260px]",
              quiet && "invisible opacity-0",
              ON_BRAND,
            )}
          >
            <SearchIcon className="size-4.5 shrink-0" />
            <span className="flex flex-1 items-center justify-between max-lg:sr-only">
              Ask or search
              <kbd className="font-sans text-[13px]">{MOD}K</kbd>
            </span>
          </button>
          <button
            type="button"
            aria-label="All articles"
            onClick={() => onPanel("browse")}
            className={cn(ICON_BUTTON, ON_BRAND, "-mr-3 lg:hidden")}
          >
            <MenuIcon className="size-5" />
          </button>
          <ThemeButton className={cn("-mr-3 max-lg:hidden", page && "ml-auto")} />
        </div>
      </div>

      <Dialog.Root open={panel !== null} onOpenChange={(open) => !open && shut()}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup
            data-canvas={dark ? "dark" : "light"}
            initialFocus={last === "browse" ? close : field}
            className={cn(
              // .cui sets its own text color, so the brand's white has to be said here.
              "cui site site-panel fixed inset-x-0 top-0 z-50 max-h-svh overflow-y-auto overscroll-contain text-white! outline-none max-sm:min-h-svh",
              BRAND,
            )}
          >
            <div className={cn(FRAME, "flex h-16 items-center justify-between")}>
              <Logo project={project} onClick={shut} />
              <Dialog.Close
                ref={close}
                aria-label="Close"
                className={cn(ICON_BUTTON, ON_BRAND, "-mr-3")}
              >
                <XIcon className="size-5" />
              </Dialog.Close>
            </div>
            <div className={cn(FRAME, COLUMNS, "pt-2 pb-12 md:pt-6 md:pb-16")}>
              <Dialog.Title className="pt-7 text-[22px] leading-snug font-semibold tracking-[-0.025em] max-lg:sr-only">
                {last === "browse" ? "All articles" : "Ask or search"}
              </Dialog.Title>
              <Ask project={project} fieldRef={field} onLeave={shut}>
                <Browse project={project} page={page} onLeave={shut} />
              </Ask>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </header>
  );
}

/** Every article, by folder, in the header's panel. */
function Browse({
  project,
  page,
  onLeave,
}: {
  project: DocsProject;
  page?: DocPage;
  onLeave: () => void;
}) {
  return (
    <nav
      aria-label="Articles"
      className="mt-9 grid gap-x-8 gap-y-9 sm:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))]"
    >
      {topics(project.pages).map(([folder, pages]) => (
        <div key={folder}>
          <h3 className="text-[15px]">{folder}</h3>
          <ul className="mt-2 -ml-3">
            {pages.map((p) => (
              <li key={p.id}>
                <a
                  href={siteHref(project, p)}
                  onClick={onLeave}
                  aria-current={p.id === page?.id ? "page" : undefined}
                  className="block rounded-lg px-3 py-1.5 text-[19px] leading-snug font-medium tracking-[-0.015em] transition-colors duration-100 outline-none hover:bg-black/12 focus-visible:bg-black/20 aria-[current=page]:bg-black/20"
                >
                  {p.title || "Untitled"}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SiteFooter({ project }: { project: DocsProject }) {
  const { dark, setTheme } = useStore();
  const link = cn("rounded-sm transition-colors hover:text-(--cui-ink)", FOCUS);
  return (
    <footer className="border-t border-(--cui-line) print:hidden">
      <div
        className={cn(
          FRAME,
          "flex flex-col gap-5 pt-8 pb-24 text-[15px] text-(--cui-muted) sm:flex-row sm:items-center sm:justify-between",
        )}
      >
        <span>© 2026 Acme, Inc</span>
        <span className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <button
            type="button"
            className={cn(link, "lg:hidden")}
            onClick={() => setTheme(dark ? "light" : "dark")}
          >
            {dark ? "Use the light theme" : "Use the dark theme"}
          </button>
          <a href={`${siteHref(project)}-llms-txt`} className={link}>
            For AI tools: <code className="font-mono text-[13px]">llms.txt</code>
          </a>
          <a
            href="#projects"
            className={cn(
              "flex items-center gap-1.5 rounded-md border border-(--cui-line) px-2 py-1 text-[13px] text-(--cui-ink) transition-colors hover:bg-(--cui-subtle)",
              FOCUS,
            )}
          >
            <CorpusMark className="size-3.5" />
            Built with Corpus
          </a>
        </span>
      </div>
    </footer>
  );
}

/** Which words the site shows: the ones in this browser, or the ones its readers have. */
export const siteVersion = shared<"edits" | "published">("edits");

/**
 * The prototype's way back to the page in Corpus. Not part of the published site, so it has
 * none of the company's look.
 */
export function BackToCorpus({ route, edits }: { route: string; edits: number }) {
  const version = siteVersion.use();
  const waiting = lastUnanswered.use();
  // Leaving the site is following up on the question, or deciding not to.
  React.useEffect(() => () => lastUnanswered.set(null), []);
  return (
    <div
      data-prototype-only
      className="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-full bg-neutral-950 p-1 text-[13px] font-medium text-white shadow-lg ring-1 ring-white/15 print:hidden"
    >
      {edits > 0 && (
        <div role="group" aria-label="Version of the site" className="flex">
          {(
            [
              ["edits", "Your edits"],
              ["published", "Published"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={version === id}
              onClick={() => siteVersion.set(id)}
              className="rounded-full px-3 py-1.5 text-white/75 transition-colors outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white aria-pressed:bg-white/20 aria-pressed:text-white"
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <a
        href={waiting ? `#inbox-${waiting}` : `#${route}`}
        className="flex items-center gap-2 rounded-full px-3 py-1.5 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"
      >
        {waiting ? (
          <span aria-hidden className="mx-1 size-1.5 rounded-full bg-red-400" />
        ) : (
          <CorpusMark className="size-3.5" />
        )}
        {waiting ? "See the question in the inbox" : "Open in Corpus"}
      </a>
    </div>
  );
}
