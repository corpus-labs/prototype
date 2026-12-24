import { PageHeader } from "@/components/common";
import { Missing, WrittenPage } from "@/components/written-page";
import { guidelineFiles, questions, workspace } from "@/data/workspace";
import { guideLines } from "@/lib/agent-format";
import { joinFrontmatter, splitFrontmatter, writeField } from "@core/markdown/frontmatter";
import { useDesignTargets, useGuides } from "@/lib/link-targets";
import { parseMdx } from "@/lib/mdx-lite";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** What a guideline covers, read from its own headings, and how often agents were sent to it. */
function useGuideSummaries() {
  return useGuides().map((g) => {
    const blocks = parseMdx(g.text);
    const headings = blocks.filter((b) => b.t === "h2").map((b) => (b as { text: string }).text);
    const examples = blocks.filter((b) => b.t === "do" || b.t === "dont").length;
    const answered = questions.filter((q) => q.source?.route === `guide-${g.id}`);
    return {
      g,
      headings,
      examples,
      asks: answered.reduce((n, q) => n + q.count, 0),
    };
  });
}

/**
 * Guidelines as one ruled index: what each one covers, read from its headings, then how
 * many agent questions it answered this week. Columns line up like the other indexes.
 */
export function GuidelinesIndex() {
  const rows = useGuideSummaries();
  const used = rows.filter((r) => r.asks > 0);
  const asks = used.reduce((n, r) => n + r.asks, 0);
  const cols = "md:grid-cols-[minmax(0,1fr)_8rem_7rem]";
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 md:px-8 md:py-12">
      <PageHeader
        title="Guidelines"
        description={
          asks
            ? `${guidelineFiles.length} guidelines on how the components work together. ${used.length} of them answered ${asks} agent questions this week.`
            : `${guidelineFiles.length} guidelines on how the components work together.`
        }
      />
      <div className="mt-8">
        <div className={cn("hidden gap-x-6 pb-2 text-[13px] text-muted-foreground md:grid", cols)}>
          <span>Guideline</span>
          <span>Answered</span>
          <span>Updated</span>
        </div>
        <ul className="divide-y border-y">
          {rows.map(({ g, headings, examples, asks }) => (
            <li
              key={g.id}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3 py-5",
                cols,
              )}
            >
              <a
                href={`#guide-${g.id}`}
                className="group col-span-2 -m-1 min-w-0 rounded-md p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:col-span-1"
              >
                <p className="text-[17px] font-semibold tracking-[-0.01em] decoration-foreground/30 underline-offset-4 group-hover:underline">
                  {g.title}
                </p>
                <p className="mt-1 max-w-[60ch] text-[15px] text-pretty text-foreground/75">
                  {g.description}
                </p>
                {headings.length > 0 && (
                  <p className="mt-2 max-w-[60ch] text-sm text-pretty text-muted-foreground">
                    {headings.join(", ")}
                    {examples > 0 &&
                      `. ${examples} do and don’t ${examples === 1 ? "example" : "examples"}`}
                    .
                  </p>
                )}
              </a>
              <p className="flex items-baseline gap-1.5 md:block md:pt-1">
                {asks ? (
                  <>
                    <span className="text-xl leading-none font-semibold tracking-[-0.02em] tabular">
                      {asks}
                    </span>{" "}
                    <span className="text-sm text-muted-foreground">
                      {asks === 1 ? "question" : "questions"}
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">None this week</span>
                )}
              </p>
              <p className="text-sm text-muted-foreground max-md:hidden md:pt-1">{g.updated}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * A guideline, on the same page and in the same editor as docs. Its Do, Don't, and Callout
 * blocks show as cards with their own forms. Edits wait in the Changes panel to be committed.
 */
export function GuideReader({ id }: { id: string }) {
  const { saved, setFile } = useStore();
  const pages = useDesignTargets();
  const g = useGuides().find((x) => x.id === id);
  if (!g)
    return (
      <Missing
        title="There’s no guideline here"
        about="Nothing in Charged UI has this address."
        to="guidelines"
        action="See every guideline"
      />
    );

  const { lines: front, body } = splitFrontmatter(g.text);
  const changed = g.text !== (saved[id] ?? g.body);
  const setMeta = (key: "title" | "description", value: string) =>
    setFile(id, joinFrontmatter({ lines: writeField(front, key, value), body }));

  return (
    <WrittenPage
      project="charged-ui"
      route={`guide-${id}`}
      path={g.path}
      updated={changed || g.text !== g.body ? "Just now" : g.updated}
      title={g.title}
      onTitle={(title) => setMeta("title", title)}
      description={g.description}
      onDescription={(description) => setMeta("description", description)}
      problem={g.title.trim() ? null : "A guideline needs a title. Add one above."}
      front={front}
      body={body}
      onBody={(next) => setFile(id, joinFrontmatter({ lines: front, body: next }))}
      markdown={g.text}
      pages={pages}
      mdx
      changed={changed}
      agent={{
        lines: guideLines(g.text),
        note: (
          <>
            Served as Markdown at this page’s URL plus{" "}
            <code className="font-mono text-xs">.md</code>, and listed in llms.txt.
          </>
        ),
        request: (
          <>
            <span className="text-muted-foreground">GET</span> {workspace.site}/guidelines/{g.id}
            .md
          </>
        ),
      }}
    />
  );
}
