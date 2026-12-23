// Putting the prototype back the way it came. A real library has git for this.
import { answers, handled } from "@/lib/inbox";
import { discardAll, type Undo } from "@/lib/pages";
import { work } from "@/lib/store";

/** Drops every edit, new page, commit, and answer kept in this browser. */
export function startOver(): Undo {
  const kept = { work: work.get(), handled: handled.get(), answers: answers.get() };
  const pagesBack = discardAll();
  work.reset();
  handled.reset();
  answers.reset();
  return () => {
    pagesBack();
    work.set(kept.work);
    handled.set(kept.handled);
    answers.set(kept.answers);
  };
}
