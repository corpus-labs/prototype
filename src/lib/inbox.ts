// Exploration: one inbox for everything that waits on a person. Questions nobody could
// answer, and notes agents saved, each with the page it belongs on and a draft to add.
// Sample data only; adding an answer uses the prototype's simulated commit for component
// files, and the pages kept in this browser for docs.
// See docs/decisions/proposed-library-and-inbox.md.
import { z } from "zod";

import { docsProjects, drafts as componentDrafts, handbook, helpCenter } from "@/data/workspace";
import { savedNotes } from "@/data/plugins";
import { docsProjectNow, useDocsProjects, type DocsId } from "@/lib/pages";
import { kept } from "@/lib/shared";
import { SAMPLE_FILES, useStore } from "@/lib/store";
import { answerFrom } from "@/lib/support";
import { words } from "@/lib/words";
import { freeSlug, slug } from "@core/markdown/slug";

/** Where an answer lands: a component's MDX file, or a docs page. */
export type InboxTarget =
  | { kind: "component"; fileId: string; title: string; route: string }
  | { kind: "page"; projectId: "handbook" | "help"; pageId: string; title: string; route: string };

export type InboxItem = {
  /** Also the route suffix: `inbox-<id>`. */
  id: string;
  kind: "question" | "note";
  /** The question as asked, or the note as saved. */
  title: string;
  project: string;
  /** Questions: times asked this week. */
  asks?: number;
  /** Notes: the tool and the person that saved it, and when. */
  from?: string;
  target?: InboxTarget;
  /** Without a target, the page an answer most likely goes on, for whoever writes it to check. */
  near?: string;
  /**
   * Markdown to add to the target. For questions, `source` is what the AI drafted it
   * from; for notes, who saved it. `summary` says what the change adds.
   */
  draft?: { text: string; source: string; summary: string; commit: string };
};

/** What somebody did with an item: put its words on a page, or closed it. */
export const handled = kept("corpus.inbox", z.record(z.string(), z.enum(["added", "closed"])), {});

export const markDone = (id: string, how: "added" | "closed") =>
  handled.set((now) => ({ ...now, [id]: how }));

export const markOpen = (id: string) =>
  handled.set((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== id)));

/** Answers as somebody is changing them, by question, until they're added or dismissed. */
export const answers = kept("corpus.answers", z.record(z.string(), z.string()), {});

export const setAnswer = (id: string, text: string | null) =>
  answers.set((now) => {
    const rest = Object.fromEntries(Object.entries(now).filter(([key]) => key !== id));
    return text === null ? rest : { ...rest, [id]: text };
  });

const askedSchema = z.object({
  /** Also the end of its route. A question the sample already has keeps the sample's id. */
  id: z.string(),
  project: z.enum(["handbook", "help"]),
  text: z.string(),
  count: z.number(),
  near: z.string().optional(),
});

/** Questions put to a published site or its bot, in this browser, that no page answered. */
export const asked = kept("corpus.asked", z.array(askedSchema), []);

/** Short enough for an address, and never cut in the middle of a word. */
function shortSlug(text: string, most = 48) {
  const whole = slug(text);
  if (whole.length <= most) return whole;
  const cut = whole.lastIndexOf("-", most);
  return whole.slice(0, cut > 0 ? cut : most);
}

/** The same question, whatever the small words and the punctuation. */
function alike(a: string, b: string) {
  const asked = words(a).join(" ");
  return a === b || (asked !== "" && asked === words(b).join(" "));
}

/**
 * Puts a question nobody could answer in the inbox, or counts it once more if it's there.
 * Returns the inbox item's id.
 */
export function noteUnanswered(project: DocsId, question: string, near?: string): string {
  const clean = question.replace(/\s+/g, " ").trim().slice(0, 240);
  const text = clean.charAt(0).toUpperCase() + clean.slice(1);
  const list = asked.get();
  const known = list.find((q) => q.project === project && alike(q.text, text));
  const sample = docsProjects
    .find((p) => p.id === project)!
    .questions.find((q) => q.status === "gap" && alike(q.text, text));
  const id =
    known?.id ??
    sample?.id ??
    freeSlug(
      `asked-${shortSlug(text) || "question"}`,
      list.map((q) => q.id),
    );
  asked.set(
    known
      ? list.map((q) => (q === known ? { ...q, count: q.count + 1 } : q))
      : [...list, { id, project, text: sample?.text ?? text, count: 1, near }],
  );
  // Asked again after somebody closed it, so it's open again.
  markOpen(id);
  return id;
}

const rollbackNote = savedNotes.find((n) => n.id === "n-rollback")!;
const loadingNote = savedNotes.find((n) => n.id === "n-loading")!;

/** Everything waiting on a person, unanswered questions first, most asked first. */
export function useInbox(): InboxItem[] {
  const { files, resolved } = useStore();
  const projects = useDocsProjects();
  const done = handled.use();
  const more = asked.use();
  const loading = componentDrafts["q-loading"];
  const nesting = componentDrafts["q-nesting"];
  const items: InboxItem[] = [
    {
      id: "q-loading",
      kind: "question",
      title: loading.prompt,
      project: "Charged UI",
      asks: 14,
      target: { kind: "component", fileId: "button", title: "Button", route: "component-button" },
      draft: {
        text: loading.text.trim(),
        source: "Button’s props",
        summary: "a Loading state section",
        commit: loading.commit,
      },
    },
    {
      id: "h-rollback",
      kind: "question",
      title: "How do I roll back a deploy?",
      project: handbook.name,
      asks: 9,
      target: {
        kind: "page",
        projectId: "handbook",
        pageId: "deploying",
        title: "Deploying a site",
        route: "handbook-deploying",
      },
      draft: {
        text: `## Rolling back\n\n${rollbackNote.text} The previous build goes live again in about a minute.`,
        source: `a note ${rollbackNote.by} saved in ${rollbackNote.from}`,
        summary: "a Rolling back section",
        commit: "Document rolling back a deploy",
      },
    },
    {
      id: "c-nonprofit",
      kind: "question",
      title: "Do you offer discounts for nonprofits?",
      project: helpCenter.name,
      asks: 8,
      // It's about price.
      near: "licenses",
    },
    {
      id: "q-nesting",
      kind: "question",
      title: nesting.prompt,
      project: "Charged UI",
      asks: 7,
      target: { kind: "component", fileId: "card", title: "Card", route: "component-card" },
      draft: {
        text: nesting.text.trim(),
        source: "Card’s slots and rules",
        summary: "a Nesting section",
        commit: nesting.commit,
      },
    },
    {
      id: loadingNote.id,
      kind: "note",
      title: loadingNote.text,
      project: loadingNote.page.project,
      from: `${loadingNote.from}, ${loadingNote.by}, ${loadingNote.when.toLowerCase()}`,
      target: { kind: "component", fileId: "button", title: "Button", route: "component-button" },
      draft: {
        text: loadingNote.text,
        source: `Saved by ${loadingNote.by} in ${loadingNote.from}`,
        summary: "the note as a new paragraph",
        commit: `Add ${loadingNote.by}’s note on loading state`,
      },
    },
  ];
  for (const { id, project, text, count, near } of more) {
    const known = items.find((i) => i.id === id);
    if (known) {
      known.asks = (known.asks ?? 0) + count;
      continue;
    }
    // Once a page covers a question, nobody has to answer it. That's worked out, never stored.
    const home = projects.find((p) => p.id === project)!;
    if (answerFrom(text, home.pages).kind === "answer") continue;
    items.push({ id, kind: "question", title: text, project: home.name, asks: count, near });
  }
  items.sort((a, b) => (b.asks ?? 0) - (a.asks ?? 0));
  // The page an item belongs on, as it is now. A question outlives a page that was deleted.
  const live = items.map((item): InboxItem => {
    const { target } = item;
    if (target?.kind !== "page") return item;
    const page = projects
      .find((p) => p.id === target.projectId)
      ?.pages.find((p) => p.id === target.pageId);
    return { ...item, target: page && { ...target, title: page.title || "Untitled" } };
  });
  // Discarding the page an answer was added to takes the answer away, so the question is back.
  const stands = ({ target }: InboxItem) =>
    !target ||
    (target.kind === "component"
      ? files[target.fileId] !== SAMPLE_FILES[target.fileId]
      : docsProjectNow(target.projectId).pages.some(
          (p) => p.id === target.pageId && p.state !== "same",
        ));
  return live.filter((i) => {
    if (resolved.includes(i.id)) return false;
    const how = done[i.id];
    return !how || (how === "added" && !stands(i));
  });
}
