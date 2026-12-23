// The top of a project's home page: what the project is, beside the project drawn as its
// pages. Pointing at a petal picks out its row below, and the other way around.
// See docs/decisions/proposed-petals.md.
import * as React from "react";

import { Facts } from "@/components/common";
import { PetalMap, type MapItem } from "@/components/petals";
import { components, docsProjects, guidelineFiles, workspace } from "@/data/workspace";
import { useDocDrafts, withDraft } from "@/lib/docs-drafts";
import { useInbox } from "@/lib/inbox";
import type { ProjectId } from "@/lib/projects";
import { cn } from "@/lib/utils";

/** Every page in a project, then the questions waiting in the inbox that none of them answers. */
export function useProjectMap(project: ProjectId): MapItem[] {
  const drafts = useDocDrafts();
  const inbox = useInbox();
  const docs = docsProjects.find((d) => d.id === project);
  const page = (id: string, label: string): MapItem => ({ id, label, route: id, state: "full" });
  const pages = docs
    ? docs.pages.map((p) => page(`${docs.id}-${p.id}`, withDraft(p, drafts).title))
    : [
        ...components.map((c) => page(`component-${c.id}`, c.name)),
        ...guidelineFiles.map((g) => page(`guide-${g.id}`, g.title)),
        page("tokens", "Tokens"),
      ];
  const name = docs?.name ?? workspace.name;
  const open = inbox
    .filter((i) => i.kind === "question" && i.project === name)
    .map((i): MapItem => ({
      id: `inbox-${i.id}`,
      label: i.title,
      route: `inbox-${i.id}`,
      state: "none",
    }));
  return [...pages, ...open];
}

/** One mark's width, the same for every project, so a bigger library draws bigger. */
const MARK = 96;

export function HomeHeader({
  title,
  description,
  facts,
  actions,
  items,
  lit,
  onLit,
}: {
  title: string;
  description: string;
  facts: [string, React.ReactNode][];
  actions: React.ReactNode;
  items: MapItem[];
  lit: string | null;
  onLit: (id: string | null) => void;
}) {
  const open = items.filter((i) => i.state === "none").length;
  const pointed = items.find((i) => i.id === lit);
  const cols = Math.min(3, Math.ceil(items.length / 4));
  return (
    <header className="grid gap-x-20 gap-y-10 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-balance md:text-[32px]">
          {title}
        </h1>
        <p className="mt-2 max-w-[52ch] text-base leading-relaxed text-pretty text-foreground/75 md:text-[17px]">
          {description}
        </p>
        <Facts items={facts} className="mt-6" />
        <div className="mt-7 flex flex-wrap gap-2">{actions}</div>
      </div>
      <figure style={{ width: cols * MARK }} className="max-w-full">
        <PetalMap items={items} lit={lit} onLit={onLit} className="w-full" />
        {/* Two lines are kept free, so naming a petal never moves the page. */}
        <figcaption
          className={cn(
            "mt-4 min-h-10 text-[13px] leading-5 text-pretty",
            pointed ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {pointed
            ? pointed.label
            : open
              ? `Each petal is a page. ${open === 1 ? "The outline is a question" : "Outlines are questions"} no page answers.`
              : "Each petal is a page. Every question has an answer."}
        </figcaption>
      </figure>
    </header>
  );
}
