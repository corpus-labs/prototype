// Exploration: docs projects (a handbook, a help center). See
// docs/decisions/proposed-projects-and-docs.md, proposed-docs-editor.md,
// and 0001-knowledge-notebook.md.
import * as React from "react";
import { FileCodeIcon, GlobeIcon, PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  AgentPane,
  Dot,
  Facts,
  ReaderSwitch,
  Section,
  headActionsClass,
  headRowClass,
  linkClass,
  useEffectiveReader,
} from "@/components/common";
import { PageRail, RailPart, headingsOf } from "@/components/page-rail";
import { Petal, useLit } from "@/components/petals";
import { HomeHeader, useProjectMap } from "@/components/project-home";
import type { DocPage, DocsProject } from "@/data/workspace";
import { guideLines, type Line } from "@/lib/agent-format";
import { pageMetaSchema } from "@core/markdown/frontmatter";
import { linksIn, resolveLink } from "@core/markdown/links";
import {
  clearDraft,
  getDraft,
  isChanged,
  setDraft,
  useDocDrafts,
  withDraft,
  type DocDraft,
} from "@/lib/docs-drafts";
import { useInbox } from "@/lib/inbox";
import { LinkResolver } from "@/lib/mdx-lite";
import { foldersOf } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { useStore } from "@/lib/store";
import { answerFrom, type BotReply } from "@/lib/support";
import { cn } from "@/lib/utils";
import { PROVIDER_LABEL, modelLabel } from "@/pages/editor";
import { InboxNotice } from "@/pages/inbox";

// ProseMirror and Milkdown are the heaviest part of the app, so the editor loads only when a docs page opens.
const DocsEditor = React.lazy(() =>
  import("@/components/docs-editor/docs-editor").then((m) => ({ default: m.DocsEditor })),
);

/** Every page in a docs project as it reads right now, with this tab's drafts applied. */
function usePages(project: DocsProject) {
  const drafts = useDocDrafts();
  return { drafts, pages: project.pages.map((p) => withDraft(p, drafts)) };
}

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
export function DocsOverview({ project }: { project: DocsProject }) {
  const { drafts, pages } = usePages(project);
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
            <Button
              variant="outline"
              onClick={() =>
                toast.add({
                  title: "New pages need the server",
                  description:
                    "Creating a file in the repository arrives with Phase 5. Until then, edit the pages that are here.",
                })
              }
            >
              <PlusIcon />
              New page
            </Button>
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
                              <span className="flex items-center gap-1.5 text-foreground">
                                <Petal state="full" className="h-3.5" />
                                Answered from here
                              </span>
                            ) : drafts[p.id] ? (
                              <Dot tone="warn">Edited</Dot>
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
 * A docs page, always editable, the way a Notion page is. There's no Edit button: the
 * title, description, and body are fields, and changes stay in this tab until Phase 5
 * can write the file. People, Split, and Agents switch what's beside the text, and
 * Markdown switches the text itself to its source.
 */
export function DocsPage({ project, id }: { project: DocsProject; id: string }) {
  const { drafts, pages } = usePages(project);
  const { reader, setReader } = useStore();
  const mode = useEffectiveReader(reader);
  const [source, setSource] = React.useState(false);
  // The rich editor loads its text once. Discard and Undo replace the text from outside, so they bump this to remount it.
  const [revision, setRevision] = React.useState(0);
  const file = project.pages.find((p) => p.id === id);
  if (!file) return <p className="p-8 text-sm text-muted-foreground">That page doesn’t exist.</p>;

  const page = withDraft(file, drafts);
  const changed = isChanged(file, drafts[file.id]);
  const update = (patch: Partial<DocDraft>) =>
    setDraft(file.id, {
      title: page.title,
      description: page.description,
      body: page.body,
      ...patch,
    });
  const meta = pageMetaSchema.safeParse({ title: page.title, description: page.description });
  const problem = meta.success
    ? null
    : meta.error.issues[0].message.replace("Add `title:` to its frontmatter.", "Add one above.");

  const discard = () => {
    const kept = getDraft(file.id);
    clearDraft(file.id);
    setRevision((r) => r + 1);
    const toastId = toast.add({
      title: "Changes discarded",
      description: `${file.path} matches the file again.`,
      actionProps: {
        children: "Undo",
        onClick: () => {
          if (kept) setDraft(file.id, kept);
          setRevision((r) => r + 1);
          toast.close(toastId);
        },
      },
    });
  };

  // Relative links in the page open the page they point to.
  const resolve = (href: string) => {
    const target = resolveLink(file.path, href);
    const hit = pages.find((p) => p.path === target);
    return hit ? `#${project.id}-${hit.id}` : undefined;
  };
  const linkedFrom = pages.filter(
    (p) =>
      p.id !== file.id && linksIn(p.body).some((href) => resolveLink(p.path, href) === file.path),
  );
  const nearby = pages.filter((p) => p.folder === file.folder && p.id !== file.id);

  const lines = pageLines(page);
  const request = (
    <>
      <span className="text-muted-foreground">GET</span> {project.site}/
      {file.path.replace(/^docs\//, "")}
    </>
  );

  // The same quiet hover as a sidebar row, so the title and description read as fields you can
  // type in. Negative margins keep their text where it sits.
  const field =
    "-mx-2 w-[calc(100%+1rem)] rounded-md bg-transparent px-2 outline-none transition-colors hover:bg-muted/60 focus:bg-transparent";

  const text = source ? (
    <Textarea
      value={page.body}
      onChange={(e) => update({ body: e.target.value })}
      spellCheck={false}
      aria-label={`${file.path} source`}
      className="min-h-[50svh] w-full max-w-[72ch] resize-y rounded-none border-0 bg-transparent p-0 font-mono text-[13px] leading-6 shadow-none focus-visible:ring-0 dark:bg-transparent"
    />
  ) : (
    <React.Suspense fallback={<p className="text-sm text-muted-foreground">Loading the page…</p>}>
      <DocsEditor
        key={`${file.id}-${revision}`}
        value={page.body}
        onChange={(body) => update({ body })}
        pagePath={file.path}
        pages={pages.map((p) => ({ title: p.title, path: p.path, folder: p.folder }))}
      />
    </React.Suspense>
  );

  return (
    <div
      className={cn(
        "mx-auto w-full px-4 py-8 md:px-8 md:py-12",
        mode === "split" ? "max-w-[1480px]" : "max-w-[1120px]",
      )}
    >
      <header className="@container grid gap-6">
        <div className={headRowClass}>
          <div className="min-w-0 max-w-[72ch] flex-1">
            <input
              value={page.title}
              onChange={(e) => update({ title: e.target.value })}
              aria-label="Title"
              aria-invalid={!!problem || undefined}
              placeholder="Untitled"
              className={cn(
                field,
                "text-[28px] leading-tight font-semibold tracking-[-0.03em] placeholder:text-muted-foreground/50 md:text-[32px]",
              )}
            />
            <input
              value={page.description}
              onChange={(e) => update({ description: e.target.value })}
              aria-label="Description"
              placeholder="Add a one-line description"
              className={cn(
                field,
                "mt-1 py-0.5 text-base leading-relaxed text-foreground/75 placeholder:text-muted-foreground/60 md:text-[17px]",
              )}
            />
            {problem && <p className="mt-2 text-sm text-bad">{problem}</p>}
          </div>
          <div className={headActionsClass}>
            <ReaderSwitch value={reader} onChange={setReader} />
            {mode !== "agents" && (
              <Button
                variant="outline"
                size="sm"
                aria-pressed={source}
                className="aria-pressed:bg-muted"
                onClick={() => setSource((s) => !s)}
              >
                <FileCodeIcon />
                Markdown
              </Button>
            )}
          </div>
        </div>
        <Facts
          items={[
            ["File", <code className="font-mono text-[13px]">{file.path}</code>],
            changed
              ? [
                  "Status",
                  <span
                    className="flex items-baseline gap-3"
                    title="Edits stay in this tab. Committing them to the repository arrives with the server in Phase 5."
                  >
                    <Dot tone="warn" className="text-warn">
                      Edited in this tab
                    </Dot>
                    <button
                      type="button"
                      onClick={discard}
                      className={cn(linkClass, "font-normal")}
                    >
                      Discard
                    </button>
                  </span>,
                ]
              : ["Updated", file.updated.toLowerCase()],
          ]}
        />
      </header>

      <div className="mt-10">
        <LinkResolver.Provider value={resolve}>
          {mode === "people" && (
            <div className="flex items-start justify-between gap-16">
              <div className="min-w-0 max-w-[72ch] flex-1">{text}</div>
              <PageRail
                project={project.id}
                current={`${project.id}-${file.id}`}
                sections={headingsOf(page.body)}
                changed={changed}
                pending="Your edits are only in this tab, so they still have the last version."
              >
                {linkedFrom.length > 0 && (
                  <RailPart title="Linked from">
                    <ul className="grid gap-1.5 text-sm">
                      {linkedFrom.map((p) => (
                        <li key={p.id}>
                          <a
                            href={`#${project.id}-${p.id}`}
                            className={cn(linkClass, "font-normal")}
                          >
                            {p.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </RailPart>
                )}
              </PageRail>
            </div>
          )}
          {mode === "agents" && (
            <div className="grid gap-3">
              <p className="max-w-[68ch] text-sm text-muted-foreground">
                The same words, served as Markdown at this page’s URL plus{" "}
                <code className="font-mono text-xs">.md</code>, over MCP, and in llms.txt.
              </p>
              <AgentPane request={request} lines={lines} />
            </div>
          )}
          {mode === "split" && (
            // Type on the left and the agent's copy updates on the right, word for word.
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] gap-8">
              <div className="min-w-0">{text}</div>
              <div className="min-w-0">
                <AgentPane
                  className="sticky top-16 max-h-[calc(100svh-5.5rem)]"
                  request={request}
                  lines={lines}
                />
              </div>
            </div>
          )}
        </LinkResolver.Provider>
      </div>

      {(linkedFrom.length > 0 || nearby.length > 0) && (
        // Below the rule is about the page, not part of it, so none of it is editable.
        // Where there's room for the rail, the rail says this instead.
        <div className={cn("mt-6 grid gap-12 border-t pt-10", mode === "people" && "xl:hidden")}>
          {linkedFrom.length > 0 && (
            <Section title="Linked from">
              <ul className="grid gap-2">
                {linkedFrom.map((p) => (
                  <li key={p.id}>
                    <a href={`#${project.id}-${p.id}`} className={linkClass}>
                      {p.title}
                    </a>
                    <span className="ml-2 text-sm text-muted-foreground">{p.folder}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {nearby.length > 0 && (
            <Section title={`More in ${file.folder}`}>
              <ul className="grid gap-2">
                {nearby.map((p) => (
                  <li key={p.id}>
                    <a href={`#${project.id}-${p.id}`} className={linkClass}>
                      {p.title}
                    </a>
                    <span className="ml-2 text-sm text-muted-foreground">{p.description}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      )}
    </div>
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
  project: DocsProject;
  pages: DocPage[];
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
                    <Petal state="full" className="mt-0.5 h-4" />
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
                    <Petal state="none" className="mt-0.5 h-4 text-bad" />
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
