// One line to type on, as big as a title. Typing lists the articles that say those words.
// Asking gets an answer in the same size, taken from those pages and naming the one it used.
// When no page covers the question it says so, and the question goes to the owner's inbox.
import * as React from "react";

import type { DocsProject } from "@/data/workspace";
import { noteUnanswered } from "@/lib/inbox";
import { marked, search } from "@/lib/search";
import { shared } from "@/lib/shared";
import { answerFrom, type BotReply } from "@/lib/support";
import { cn } from "@/lib/utils";

import { ON_BRAND, siteHref, siteRoute, Source } from "./look";

/** The inbox item of the last question nobody could answer, for the prototype's way back. */
export const lastUnanswered = shared<string | null>(null);

/** Answers from the site's pages, and passes on what they don't cover. */
export function ask(question: string, project: DocsProject, near?: string): BotReply {
  const reply = answerFrom(question, project.pages);
  if (reply.kind === "gap")
    lastUnanswered.set(noteUnanswered(project.id, question, near ?? reply.nearest?.id));
  return reply;
}

function Marked({ text, query }: { text: string; query: string }) {
  return marked(text, query).map((p, i) =>
    p.hit ? (
      <mark
        key={i}
        className="bg-transparent font-semibold text-inherit underline decoration-white/60 decoration-2 underline-offset-[3px]"
      >
        {p.text}
      </mark>
    ) : (
      <React.Fragment key={i}>{p.text}</React.Fragment>
    ),
  );
}

export function Ask({
  project,
  fieldRef,
  onLeave,
  children,
}: {
  project: DocsProject;
  fieldRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Somebody followed a link, so a panel around this can close. */
  onLeave?: () => void;
  /** What shows until somebody types. */
  children?: React.ReactNode;
}) {
  const own = React.useRef<HTMLTextAreaElement>(null);
  const field = fieldRef ?? own;
  const list = React.useRef<HTMLUListElement>(null);
  const [query, setQuery] = React.useState("");
  const [asked, setAsked] = React.useState<{ q: string; reply: BotReply } | null>(null);
  const q = query.trim();
  const answer = asked && asked.q === q ? asked.reply : null;
  const findable = React.useMemo(
    () =>
      project.pages.map((page) => ({
        route: siteRoute(project, page),
        title: page.title || "Untitled",
        place: page.folder,
        description: page.description,
        body: page.body,
        page,
      })),
    [project],
  );
  const typing = q.length > 1 && !answer;
  const hits = typing ? search(q, findable, 6) : [];

  // The arrow keys go from the field into the list and back, so Enter opens what's marked.
  const move = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = [...(list.current?.querySelectorAll("a") ?? [])];
    if (!links.length) return;
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    // Up and down still move through a question that wraps onto a second line.
    if (at < 0 && event.key === "ArrowUp") return;
    event.preventDefault();
    const to = at + (event.key === "ArrowDown" ? 1 : -1);
    if (to < 0) field.current?.focus();
    else links[Math.min(to, links.length - 1)].focus();
  };

  return (
    // Not a widget of its own: it only passes the arrow keys between the field and its links.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div onKeyDown={move}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (q && !answer) setAsked({ q, reply: ask(q, project) });
        }}
        className="flex items-end gap-4 border-b-2 border-white/45 transition-colors focus-within:border-white hover:border-white/80"
      >
        {/* Grows with the question, so a long one can still be read whole on a phone. */}
        <textarea
          ref={field}
          rows={1}
          enterKeyHint="send"
          value={query}
          onChange={(e) => setQuery(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          placeholder="Ask a question"
          aria-label="Ask a question or search the articles"
          className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent py-[17px] text-[24px] leading-[1.25] tracking-[-0.025em] caret-white outline-none placeholder:text-white/75 md:py-[19px] md:text-[34px]"
        />
        <button
          type="submit"
          disabled={!q}
          className={cn(
            "mb-3 h-11 shrink-0 rounded-lg bg-white px-5 text-[16px] font-medium text-(--cui-charge-deep) transition-opacity disabled:opacity-0 md:mb-4.5",
            ON_BRAND,
          )}
        >
          Ask
        </button>
      </form>
      <div aria-live="polite">
        {answer && (
          <div className="mt-7 max-w-[46ch] animate-in duration-300 fade-in slide-in-from-bottom-2">
            <p className="text-[21px] leading-snug tracking-[-0.015em] text-pretty md:text-[26px]">
              {answer.kind === "answer" ? answer.text : "No article answers that yet."}
            </p>
            <p className="mt-4 text-[16px] text-pretty">
              {answer.kind === "answer" ? (
                <>
                  From{" "}
                  <Source
                    project={project}
                    page={answer.page}
                    section={answer.section}
                    onClick={onLeave}
                  />
                </>
              ) : (
                <>
                  Your question is on the team’s list now.
                  {project.kind === "help-center" &&
                    " If it can’t wait, reply to your receipt email and a person will help."}
                </>
              )}
            </p>
          </div>
        )}
        {typing && (
          <p className="sr-only">
            {hits.length === 1 ? "1 article matches" : `${hits.length} articles match`}
          </p>
        )}
      </div>
      {typing &&
        (hits.length ? (
          <ul ref={list} aria-label="Articles that match" className="-mx-3 mt-5 grid gap-0.5">
            {hits.map(({ page, section, snippet }) => (
              <li key={page.route}>
                <a
                  href={siteHref(project, page.page, section?.id)}
                  onClick={onLeave}
                  className="block rounded-xl px-3 py-3 transition-colors duration-100 outline-none hover:bg-black/12 focus-visible:bg-black/20"
                >
                  <span className="flex items-baseline justify-between gap-6">
                    <span className="min-w-0 text-[19px] leading-snug font-medium tracking-[-0.015em]">
                      <Marked text={page.title} query={q} />
                    </span>
                    <span className="shrink-0 text-[15px] max-sm:hidden">{page.place}</span>
                  </span>
                  {snippet && (
                    <span className="mt-0.5 line-clamp-2 text-[16px] leading-normal text-pretty">
                      {section && `${section.text}: `}
                      <Marked text={snippet} query={q} />
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-[16px]">
            No article has all of those words. Press Ask to look for an answer in all of them.
          </p>
        ))}
      {!q && children}
    </div>
  );
}
