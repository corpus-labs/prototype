// Exploration: docs projects (a handbook, a help center). See
// docs/decisions/proposed-projects-and-docs.md, proposed-docs-editor.md,
// and 0001-knowledge-notebook.md.
import * as React from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleHelpIcon,
  FileTextIcon,
  GlobeIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Dot, Section, linkClass } from "@/components/common";
import { NewPageMenu } from "@/components/new-page";
import { PageItems } from "@/components/page-items";
import { useLit } from "@/components/petals";
import { HomeHeader, useProjectMap } from "@/components/project-home";
import { Missing, WrittenPage } from "@/components/written-page";
import { dirOf } from "@/data/handbook-pages";
import { docsProjects, type DocPage } from "@/data/workspace";
import { guideLines, type Line } from "@/lib/agent-format";
import { modelLabel, PROVIDER_LABEL } from "@/lib/ai-models";
import { useInbox } from "@/lib/inbox";
import { docsTargets } from "@/lib/link-targets";
import { restore } from "@/lib/page-actions";
import {
  addPage,
  docsProjectNow,
  editPage,
  type WorkingPage,
  type WorkingProject,
} from "@/lib/pages";
import { foldersOf } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { useStore } from "@/lib/store";
import { answerFrom, type BotReply } from "@/lib/support";
import { DOC_TEMPLATES } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { InboxNotice } from "@/pages/inbox";
import { joinFrontmatter, pageMetaSchema } from "@core/markdown/frontmatter";
import { linkContext } from "@core/markdown/links";

/** What an agent gets for a docs page: the same Markdown, keyed by section like the page. */
function pageLines(page: DocPage): Line[] {
  const intro: Line[] = [{ text: `# ${page.title}`, key: "intro", kind: "h1" }];
  if (page.description)
    intro.push({ text: "", key: "intro" }, { text: page.description, key: "intro" });
  return [...intro, ...guideLines(page.body)];
}

/**
 * A docs project's home is a page: what it is, what's waiting in the inbox, and the index
 * of its pages. A help center has its support bot beside them, and an answer picks out the
 * page it came from. The weekly numbers live in Settings and the questions in the inbox.
 * See docs/decisions/proposed-library-and-inbox.md.
 */
export function DocsOverview({ project }: { project: WorkingProject }) {
  const { pages } = project;
  const help = project.kind === "help-center";
  const items = useProjectMap(project.id);
  const { lit, setLit, props: point } = useLit();
  // What the support bot's answer on screen came from, or the question it couldn't answer.
  const [source, setSource] = React.useState<string | null>(null);
  const picked = lit ?? source;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 md:px-8 md:py-12">
      <HomeHeader
        title={project.name}
        description={project.description}
        items={items}
        lit={picked}
        onLit={setLit}
        facts={[
          ["Repository", <code className="font-mono text-[13px]">{project.repo}</code>],
          ["Site", project.site],
          ["Updated", project.updated.toLowerCase()],
        ]}
        actions={
          <>
            <Button onClick={() => navigate(`site-${project.id}`)}>
              <GlobeIcon />
              View site
            </Button>
            <NewPageMenu project={project} />
          </>
        }
      />

      <InboxNotice project={project.name} className="mt-10" />

      <div
        className={cn(
          "mt-14 grid grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-16",
          help && "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
        )}
      >
        {/* An index: each folder named once, its pages under it, or beside it where there's room. */}
        <Section
          title="Pages"
          aside={
            <span className="tabular">
              {pages.length} in {foldersOf(pages).length} folders
            </span>
          }
        >
          <div className="divide-y border-y">
            {foldersOf(pages).map(([folder, list]) => (
              <div
                key={folder}
                className={cn("grid gap-x-6 py-2", !help && "sm:grid-cols-[12rem_minmax(0,1fr)]")}
              >
                <h3 className={cn("pt-3 text-sm font-medium", !help && "sm:pt-[0.9rem]")}>
                  {folder}
                </h3>
                <ul className="divide-y">
                  {list.map((p) => {
                    const id = `${project.id}-${p.id}`;
                    return (
                      <li key={p.id}>
                        <a
                          href={`#${id}`}
                          className="group -mx-1 flex items-baseline justify-between gap-4 rounded-md px-1 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                          {...point(id)}
                        >
                          <span className="min-w-0">
                            <span
                              className={cn(
                                "block text-[15px] font-medium underline-offset-4 group-hover:underline",
                                lit === id && "underline",
                              )}
                            >
                              {p.title}
                            </span>
                            <span className="mt-0.5 block text-sm text-pretty text-muted-foreground">
                              {p.description}
                            </span>
                          </span>
                          <span className="shrink-0 text-sm text-muted-foreground">
                            {source === id ? (
                              <Dot tone="good" className="text-foreground">
                                Answered from here
                              </Dot>
                            ) : p.state !== "same" ? (
                              <Dot tone="warn">{p.state === "new" ? "New" : "Edited"}</Dot>
                            ) : (
                              p.updated
                            )}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        {help && <SupportBot project={project} pages={pages} onSource={setSource} />}
      </div>
    </div>
  );
}

/**
 * A docs page, always editable, the way a Notion page is. There's no Edit button and no Save:
 * changes are kept in this browser as they're made, until Phase 5 can write the file.
 */
export function DocsPage({ project, id }: { project: WorkingProject; id: string }) {
  const page = project.pages.find((p) => p.id === id);
  if (!page) return <NoPage project={project} id={id} />;

  const route = `${project.id}-${page.id}`;
  const meta = pageMetaSchema.safeParse({ title: page.title, description: page.description });
  // The pages on either side, in the order the tree lists them.
  const ordered = foldersOf(project.pages).flatMap(([, pages]) => pages);
  const at = ordered.indexOf(page);

  return (
    <WrittenPage
      project={project.id}
      route={route}
      path={page.path}
      updated={page.updated}
      title={page.title}
      onTitle={(title) => editPage(project.id, id, { title })}
      description={page.description}
      onDescription={(description) => editPage(project.id, id, { description })}
      problem={
        // A page nobody has named yet doesn't need telling off about it.
        meta.success || page.state === "new" ? null : "A page needs a title. Add one above."
      }
      front={page.lines}
      body={page.body}
      onBody={(body) => editPage(project.id, id, { body })}
      markdown={joinFrontmatter({ lines: page.lines, body: page.body })}
      pages={docsTargets(project)}
      onCreatePage={(title) => {
        const made = addPage(project.id, { dir: dirOf(page.path), title });
        const { path, folder } = docsProjectNow(project.id).pages.find((p) => p.id === made.id)!;
        return { title, path, folder, route: `${project.id}-${made.id}` };
      }}
      changed={page.state !== "same"}
      isNew={page.state === "new"}
      templates={DOC_TEMPLATES}
      agent={{
        lines: pageLines(page),
        note: (
          <>
            The same words, served as Markdown at this page’s URL plus{" "}
            <code className="font-mono text-xs">.md</code>, over MCP, and in llms.txt.
          </>
        ),
        request: (
          <>
            <span className="text-muted-foreground">GET</span> {project.site}/
            {page.path.replace(/^docs\//, "")}
          </>
        ),
      }}
      menu={<PageItems project={project} page={page} route={route} />}
      foot={
        <PageFoot project={project} page={page} previous={ordered[at - 1]} next={ordered[at + 1]} />
      }
    />
  );
}

/** A link to a page that was deleted here, or was never there. */
function NoPage({ project, id }: { project: WorkingProject; id: string }) {
  const file = docsProjects.find((p) => p.id === project.id)!.pages.find((p) => p.id === id);
  return (
    <Missing
      title={file ? `${file.title} was deleted here` : "There’s no page here"}
      about={
        file
          ? "The file is still in the repository, so you can bring it back."
          : `Nothing in ${project.name} has this address. It may have been deleted.`
      }
      to={project.id}
      action={`Open ${project.name}`}
    >
      {file && <Button onClick={() => restore(project.id, id)}>Restore the page</Button>}
    </Missing>
  );
}

/**
 * Under the page: the sentences elsewhere that link here, then the pages on either side.
 * None of it is part of the file, so a rule sets it apart from the words above.
 */
function PageFoot({
  project,
  page,
  previous,
  next,
}: {
  project: WorkingProject;
  page: WorkingPage;
  previous?: WorkingPage;
  next?: WorkingPage;
}) {
  const from = project.pages.flatMap((p) => {
    if (p.id === page.id) return [];
    const context = linkContext(p.body, p.path, page.path);
    return context ? [{ p, context }] : [];
  });
  const steps = [
    [previous, "Previous", ArrowLeftIcon],
    [next, "Next", ArrowRightIcon],
  ] as const;
  return (
    <footer className="mt-4 grid gap-10 border-t pt-8">
      {from.length > 0 && (
        <section aria-label="Linked from">
          <h2 className="text-[13px] text-muted-foreground">
            Linked from {from.length === 1 ? "1 page" : `${from.length} pages`}
          </h2>
          <ul className="mt-2 -ml-3 grid">
            {from.map(({ p, context }) => (
              <li key={p.id}>
                <a
                  href={`#${project.id}-${p.id}`}
                  className="block rounded-lg px-3 py-2 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="block text-sm font-medium">{p.title || "Untitled"}</span>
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
              href={`#${project.id}-${to.id}`}
              className={cn(
                "group flex min-w-0 items-center gap-3 rounded-lg py-1 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                label === "Next" && "flex-row-reverse text-right",
              )}
            >
              <Icon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
              <span className="min-w-0">
                <span className="block text-[13px] text-muted-foreground">{label}</span>
                <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                  {to.title || "Untitled"}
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

const BOT_EXAMPLES = [
  "How long do refunds take?",
  "Can I move my license to a new site?",
  "Do you offer discounts for nonprofits?",
];

/**
 * The support bot, as a customer meets it on the help site. It answers only from
 * these pages, links the page it used, and says so when no page covers the question.
 */
function SupportBot({
  project,
  pages,
  onSource,
}: {
  project: WorkingProject;
  pages: WorkingPage[];
  /** The page an answer came from, or the inbox item for a question with no answer. */
  onSource: (id: string | null) => void;
}) {
  const { ai } = useStore();
  const inbox = useInbox();
  const [question, setQuestion] = React.useState("");
  const [asked, setAsked] = React.useState<{ q: string; reply: BotReply } | null>(() => ({
    // An answer from the start, so the object is never an empty box.
    q: BOT_EXAMPLES[0],
    reply: answerFrom(BOT_EXAMPLES[0], pages),
  }));
  const [thinking, setThinking] = React.useState(false);
  const model = modelLabel(ai.provider, ai.model);
  const via =
    ai.provider === "ollama"
      ? `${model} on your server`
      : `${model} on your ${PROVIDER_LABEL[ai.provider]} key`;

  const waiting = inbox.find((i) => i.kind === "question" && i.title === asked?.q);
  const source =
    asked?.reply.kind === "answer"
      ? `${project.id}-${asked.reply.page.id}`
      : waiting
        ? `inbox-${waiting.id}`
        : null;
  React.useEffect(() => onSource(thinking ? null : source), [source, thinking, onSource]);

  const ask = (q: string) => {
    const text = q.trim();
    if (!text) return;
    setQuestion("");
    setThinking(true);
    window.setTimeout(() => {
      setAsked({ q: text, reply: answerFrom(text, pages) });
      setThinking(false);
    }, 600);
  };

  return (
    <Section
      title="Support bot"
      aside={<span>Answers only from these pages</span>}
      className="xl:sticky xl:top-20"
    >
      <div className="overflow-hidden rounded-xl border">
        <div
          className={cn(
            "min-h-60 px-5 py-6 transition-opacity duration-200 md:px-7 md:py-7",
            thinking && "opacity-40",
          )}
          aria-live="polite"
        >
          {asked && (
            <>
              <p className="text-xl leading-snug font-semibold tracking-[-0.02em] text-balance">
                {asked.q}
              </p>
              {asked.reply.kind === "answer" ? (
                <>
                  <p className="mt-3 text-[15px] leading-relaxed text-pretty">{asked.reply.text}</p>
                  <p className="mt-5 flex items-start gap-2.5 text-sm">
                    <FileTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 text-muted-foreground">
                      From{" "}
                      <a
                        href={`#${project.id}-${asked.reply.page.id}`}
                        className={cn(linkClass, "font-normal text-foreground")}
                      >
                        {asked.reply.page.title}
                        {asked.reply.section ? `, ${asked.reply.section}` : ""}
                      </a>
                      <code className="mt-1 block font-mono text-xs">{asked.reply.page.path}</code>
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-3 text-[15px] leading-relaxed text-pretty">
                    I don’t know. I’ve passed your question to a person, who will write back.
                  </p>
                  <p className="mt-5 flex items-start gap-2.5 text-sm">
                    <CircleHelpIcon className="mt-0.5 size-4 shrink-0 text-bad" />
                    <span className="min-w-0 text-pretty text-muted-foreground">
                      <span className="text-bad">No page answers this.</span>{" "}
                      {waiting ? (
                        <>
                          It’s{" "}
                          <a
                            href={`#inbox-${waiting.id}`}
                            className={cn(linkClass, "font-normal text-foreground")}
                          >
                            in the inbox
                          </a>
                          , so somebody can write it once.
                        </>
                      ) : (
                        "It joins the inbox, so somebody can write it once."
                      )}
                    </span>
                  </p>
                </>
              )}
            </>
          )}
        </div>
        <div className="border-t bg-muted/35 px-5 py-4 md:px-7">
          <ul className="grid justify-items-start gap-1.5 text-sm">
            {BOT_EXAMPLES.filter((q) => q !== asked?.q).map((q) => (
              <li key={q}>
                <button
                  type="button"
                  className={cn(linkClass, "text-left font-normal text-muted-foreground")}
                  onClick={() => ask(q)}
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask what a customer would ask"
              aria-label="Question for the support bot"
              className="flex-1 bg-background"
            />
            <Button type="submit" disabled={thinking || !question.trim()}>
              {thinking && <Spinner />}
              Ask
            </Button>
          </form>
        </div>
      </div>
      <p className="mt-3 text-[13px] text-muted-foreground">Answers with {via}.</p>
    </Section>
  );
}
