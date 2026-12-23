import * as React from "react";
import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { PageHeader, Section, linkClass } from "@/components/common";
import { PetalMap, Tally } from "@/components/petals";
import { useProjectMap } from "@/components/project-home";
import { useInbox } from "@/lib/inbox";
import { KIND_LABEL, useProjects, type ProjectSummary } from "@/lib/projects";
import { cn } from "@/lib/utils";

/**
 * One project, drawn as its pages. Every project uses the same size of petal, so the drawings
 * compare: a bigger library is a bigger shape. Side by side they stand on one line, and the
 * rows under them line up whatever each description's length. With less room, a project is a
 * row with its drawing on the left.
 */
function ProjectColumn({ p }: { p: ProjectSummary }) {
  const items = useProjectMap(p.id);
  const [lit, setLit] = React.useState<string | null>(null);
  const pages = items.filter((i) => i.state === "full").length;
  const marks = Math.min(3, Math.ceil(items.length / 4));
  const pointed = items.find((i) => i.id === lit);
  const facts: [string, React.ReactNode][] = [
    ["Pages", pages],
    ["Asked this week", p.requests.toLocaleString()],
    [
      "No answer yet",
      p.open ? (
        <span className="flex items-center gap-2.5">
          <Tally count={p.open} answered={false} />
          {p.open}
        </span>
      ) : (
        "None"
      ),
    ],
  ];
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] gap-x-10 border-t py-8 @md:grid-cols-[10.5rem_minmax(0,1fr)] @4xl:row-span-3 @4xl:grid-cols-[minmax(0,1fr)] @4xl:grid-rows-subgrid @4xl:gap-y-0 @4xl:border-l @4xl:px-8">
      <div className="@md:row-span-2 @4xl:row-span-1 @4xl:self-end">
        <PetalMap
          items={items}
          marks={3}
          lit={lit}
          onLit={setLit}
          className="w-[calc(var(--marks)*4.5rem)] max-w-full @md:w-[calc(var(--marks)*3.5rem)] @4xl:w-[calc(var(--marks)*5.25rem)]"
          style={{ "--marks": marks } as React.CSSProperties}
        />
      </div>
      <div className="mt-5 min-w-0 @md:mt-0 @4xl:mt-5">
        {/* The line under the drawing names the petal being pointed at, or the kind of project. */}
        <p
          className={cn(
            "truncate text-[13px]",
            pointed ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {pointed ? pointed.label : KIND_LABEL[p.kind]}
        </p>
        <h2 className="mt-4 text-xl leading-snug font-semibold tracking-[-0.02em]">
          <a
            href={`#${p.home}`}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {p.name}
          </a>
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-pretty text-foreground/75">
          {p.description}
        </p>
      </div>
      <dl className="mt-6 divide-y border-t text-sm @md:col-start-2 @4xl:col-start-1">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2 last:pb-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/**
 * The whole library on one screen: each project drawn as its pages, then the questions none
 * of them answers. The questions are worked through in the inbox, so each one links there.
 */
export function Projects() {
  const projects = useProjects();
  const inbox = useInbox();
  const gaps = inbox.filter((i) => i.kind === "question");
  const requests = projects.reduce((n, p) => n + p.requests, 0).toLocaleString();

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 md:px-8 md:py-12">
      <PageHeader
        title="Projects"
        description={
          gaps.length
            ? `People and agents asked ${requests} questions this week. ${gaps.length === 1 ? "One has" : `${gaps.length} have`} no answer yet.`
            : `People and agents asked ${requests} questions this week, and every one found an answer.`
        }
        actions={
          <Button
            variant="outline"
            onClick={() =>
              toast.add({
                title: "Adding projects isn’t part of this prototype",
                description:
                  "A new project points Corpus at another folder of Markdown: a handbook, a help center, or a design system.",
              })
            }
          >
            <PlusIcon />
            New project
          </Button>
        }
      />

      {/* Rules only between projects: the outer ones, and the padding beside them, are clipped. */}
      <div className="@container mt-10 overflow-hidden border-y">
        <ul className="-mt-px grid grid-cols-[minmax(0,1fr)] @4xl:-mx-8 @4xl:grid-cols-3">
          {projects.map((p) => (
            <ProjectColumn key={p.id} p={p} />
          ))}
        </ul>
      </div>

      {gaps.length > 0 && (
        <Section
          title="Needs an answer"
          className="mt-16"
          aside={
            <a href="#inbox" className={cn(linkClass, "font-normal")}>
              Open the inbox
            </a>
          }
        >
          <ol className="divide-y border-y">
            {gaps.map((q) => (
              <li key={q.id}>
                <a
                  href={`#inbox-${q.id}`}
                  className="group grid items-center gap-x-8 gap-y-2.5 py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_12rem_10rem]"
                >
                  <span className="text-[17px] leading-snug font-medium text-pretty underline-offset-4 group-hover:underline">
                    {q.title}
                  </span>
                  <span className="flex items-center gap-3 text-sm text-muted-foreground tabular lg:justify-between">
                    <Tally count={q.asks ?? 0} answered={false} className="text-foreground" />
                    {q.asks} asks
                  </span>
                  <span className="text-sm text-muted-foreground max-lg:hidden lg:text-right">
                    {q.project}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </Section>
      )}
    </div>
  );
}
