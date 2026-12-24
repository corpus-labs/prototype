import { useEffect, useMemo, useSyncExternalStore } from "react";
import { helpPages, type HelpPage } from "./bot";

/*
 * The page is its own demo. One sentence of the sample help center can be edited
 * in the hero, and every reader further down (the AI tools, the support bot, the
 * help site, the Markdown, the file) repeats it, because they all read it from here.
 * Questions answered in the support section become pages of the same library.
 */

const PAGE = "refunds";
const HEADING = "How long refunds take";
export const FACT_PAGE = "docs/billing/refunds.md";
/** Long enough for a real sentence, short enough to fit a petal. */
export const MAX_LENGTH = 72;

const source = helpPages.find((p) => p.id === PAGE);

/** The first sentence under the heading, as fixtures/help has it. */
export const ORIGINAL =
  source?.body.split(`## ${HEADING}`)[1]?.match(/[^\n]+?[.](?=\s)/)?.[0] ??
  "Refunds take 3 business days once we approve them.";

/** What the page said before the sample team changed it. */
export const BEFORE = "Refunds take 5 to 7 days once we approve them.";

export type Answer = { question: string; text: string; path: string };

type State = {
  sentence: string;
  /** While the hero types its opening change, the edit isn't the visitor's. */
  opening: boolean;
  answers: Answer[];
};

let state: State = { sentence: ORIGINAL, opening: false, answers: [] };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function useLibraryState() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function setSentence(text: string) {
  set({ sentence: text.replace(/\s*\n\s*/g, " ").slice(0, MAX_LENGTH) });
}

export const resetSentence = () => set({ sentence: ORIGINAL, opening: false });

/** One step of the opening the hero plays: the sample team's own change being typed. */
export const playOpening = (sentence: string) => set({ sentence, opening: true });

/** The sentence as typed, and as readers say it: an empty field reads as the saved page. */
export function useFact() {
  const { sentence, opening } = useLibraryState();
  const spoken = sentence.trim() || ORIGINAL;
  return { sentence, spoken, edited: !opening && spoken !== ORIGINAL };
}

/** A file name from a question: its first few words that carry meaning. */
function slugOf(question: string) {
  const small = new Set(
    "a an the do does did you i we my our is are can to for of in on".split(" "),
  );
  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !small.has(w));
  return words.slice(0, 3).join("-") || "answer";
}

/** Adds the answer to a question as a page of its own. */
export function publishAnswer(question: string, text: string): Answer {
  const answer = { question, text, path: `docs/answers/${slugOf(question)}.md` };
  set({ answers: [...state.answers.filter((a) => a.question !== question), answer] });
  return answer;
}

export function useAnswers() {
  return useLibraryState().answers;
}

/** Every page of the sample help center, with the visitor's changes in it. */
export function useLibrary(): HelpPage[] {
  const { answers } = useLibraryState();
  const { spoken } = useFact();
  return useMemo(
    () => [
      ...helpPages.map((p) =>
        p.id === PAGE ? { ...p, body: p.body.replace(ORIGINAL, () => spoken) } : p,
      ),
      ...answers.map((a) => ({
        id: a.path,
        title: a.question,
        description: "",
        path: a.path,
        body: a.text,
      })),
    ],
    [answers, spoken],
  );
}

/* How many places on this page read the sentence, counted as they mount. ------ */

let readers = 0;
const readerListeners = new Set<() => void>();

/** Marks a component as one more place that repeats the sentence. */
export function useReader() {
  useEffect(() => {
    readers += 1;
    readerListeners.forEach((l) => l());
    return () => {
      readers -= 1;
      readerListeners.forEach((l) => l());
    };
  }, []);
}

export function useReaderCount() {
  return useSyncExternalStore(
    (l) => {
      readerListeners.add(l);
      return () => readerListeners.delete(l);
    },
    () => readers,
  );
}
