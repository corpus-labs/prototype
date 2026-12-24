import { Fragment, type ReactNode } from "react";
import { BEFORE, FACT_PAGE, ORIGINAL, useAnswers, useFact, useLibrary } from "./fact";
import { helpPages, type HelpPage } from "./bot";
import { cn } from "./lib/utils";
import { BUTTON, H2, Icon, Lead, Said, WRAP } from "./ui";

/* The files behind everything above: the folder, the change as git sees it, and a
   button that hands the page over. */

/** The page as it sits on disk, front matter and all. */
function fileOf(page: HelpPage) {
  return `---\ntitle: ${page.title}\ndescription: ${page.description}\n---\n\n${page.body.trim()}\n`;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Folders and files, sorted the way a file browser shows them. */
function rowsOf(paths: string[]) {
  const rows: { name: string; depth: number; path?: string }[] = [];
  const open = new Set<string>();
  for (const path of [...paths].sort()) {
    const parts = path.split("/");
    parts.forEach((name, depth) => {
      const here = parts.slice(0, depth + 1).join("/");
      if (depth === parts.length - 1) rows.push({ name, depth, path });
      else if (!open.has(here)) {
        open.add(here);
        rows.push({ name, depth });
      }
    });
  }
  return rows;
}

function Tree({ changed, added }: { changed: string; added: string[] }) {
  const rows = rowsOf([...helpPages.map((p) => p.path), ...added]);
  return (
    <ul className="grid content-start gap-0.5 font-mono text-[13px] leading-[1.9]">
      {rows.map((r) => {
        const isNew = r.path !== undefined && added.includes(r.path);
        const isChanged = r.path === changed;
        return (
          <li
            key={`${r.depth} ${r.path ?? r.name}`}
            className={cn(
              "flex items-center gap-2 rounded-md px-2",
              isChanged || isNew ? "bg-canvas text-ink" : "text-muted",
            )}
            style={{ paddingLeft: 8 + r.depth * 18 }}
          >
            <Icon name={r.path ? "file" : "folder"} className="size-3.5 text-faint" />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            {(isChanged || isNew) && (
              <span className="font-sans text-[12px] text-muted">{isNew ? "New" : "Changed"}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One line of the file: unchanged, taken out, or put in. */
function Line({ sign, children }: { sign?: "+" | "-"; children?: ReactNode }) {
  return (
    <p
      className={cn(
        "grid min-h-[1.7em] grid-cols-[1.5rem_1fr] px-4 sm:px-6",
        sign === "+" && "bg-good-soft py-1.5",
        sign === "-" && "bg-bad-soft py-1.5",
        !sign && "text-muted",
      )}
    >
      <span className={sign === "+" ? "text-good" : "text-bad"} aria-hidden>
        {sign}
      </span>
      <span className="text-pretty">
        {sign && <span className="sr-only">{sign === "+" ? "Added: " : "Removed: "}</span>}
        {children}
      </span>
    </p>
  );
}

/** The page as a file, with the changed sentence shown the way git shows it. */
function File({ page, from }: { page: HelpPage; from: string }) {
  const { spoken } = useFact();
  const text = fileOf(page).trimEnd().split("\n");
  return text.map((line, i) => {
    const at = line.indexOf(spoken);
    if (at < 0 || line.startsWith("title:") || line.startsWith("description:"))
      return <Line key={i}>{line}</Line>;
    const rest = line.slice(at + spoken.length).trim();
    return (
      <Fragment key={i}>
        <Line sign="-">{from}</Line>
        <Line sign="+">
          <Said />
        </Line>
        {rest && <Line>{rest}</Line>}
      </Fragment>
    );
  });
}

export function Own() {
  const { edited } = useFact();
  const answers = useAnswers();
  const page = useLibrary().find((p) => p.path === FACT_PAGE);
  const latest = answers[answers.length - 1];
  if (!page) return null;
  return (
    <section id="own" className="border-t py-24 sm:py-36">
      <div
        className={cn(
          WRAP,
          "grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-20",
        )}
      >
        <div className="lg:sticky lg:top-28">
          <H2>It’s a folder of Markdown, and it’s yours.</H2>
          <Lead className="mt-6 max-w-[500px]">
            Write in it like a notebook, with a slash menu, to-dos, and links between pages. Every
            page is saved as a plain file in your own git repository, so Corpus never holds the only
            copy.
          </Lead>
          <button
            type="button"
            onClick={() => download("refunds.md", fileOf(page))}
            className={cn(BUTTON, "mt-8 h-12 px-5 text-[15.5px]")}
          >
            <Icon name="download" />
            Download refunds.md
          </button>
          <p className="mt-3 max-w-[420px] text-[14.5px] leading-[1.5] text-pretty text-muted">
            {edited
              ? "That’s the page from the top, with your change in it. Open it in anything."
              : "That’s the page from the top. Open it in anything."}
          </p>
        </div>

        <div className="shot overflow-hidden bg-white">
          <div className="grid sm:grid-cols-[250px_minmax(0,1fr)]">
            <div className="border-b p-4 sm:border-r sm:border-b-0 sm:p-5">
              <p className="mb-3 px-2 text-[14.5px] font-medium">acme-help</p>
              <Tree changed={FACT_PAGE} added={answers.map((a) => a.path)} />
            </div>
            <div className="min-w-0">
              <Commit
                title="Update Refunds"
                by={edited ? "You, just now" : "Mitch, Monday"}
                path={FACT_PAGE}
              >
                <File page={page} from={edited ? ORIGINAL : BEFORE} />
              </Commit>
              {latest && (
                <Commit title="Answer a customer’s question" by="You, just now" path={latest.path}>
                  <Line sign="+"># {latest.question}</Line>
                  <Line sign="+">{latest.text}</Line>
                </Commit>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Commit({
  title,
  by,
  path,
  children,
}: {
  title: string;
  by: string;
  path: string;
  children: ReactNode;
}) {
  return (
    <div className="border-b last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-5 sm:px-6 sm:pt-6">
        <p className="text-[17px] font-medium tracking-[-0.01em]">{title}</p>
        <p className="text-[14px] text-muted">{by}</p>
      </div>
      <p className="px-4 pt-1 font-mono text-[12.5px] text-faint sm:px-6">{path}</p>
      <div className="pt-5 pb-7 font-mono text-[13px] leading-[1.7]">{children}</div>
    </div>
  );
}
