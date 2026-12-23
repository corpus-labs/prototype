// How the prototype reads words, for search and for the support bot. Phase 2 replaces both
// with minisearch in core/, shared with the server.
const STOP = new Set(
  (
    "a an the and or but to of in on for with at by from is are was be do does did can could " +
    "i you we my our your it its how what when where which who why will would should there this " +
    "that these those me us any about into if so as have has get"
  ).split(" "),
);

/** Folds simple plurals, so "refunds" finds "refund". */
export function fold(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

const split = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** The words that carry meaning, folded. */
export function words(text: string): string[] {
  return split(text)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(fold);
}

/** Every word somebody typed. If they're all small ones, the small ones are what they meant. */
export function askedFor(query: string): string[] {
  const all = [...new Set(split(query))];
  const strong = all.filter((w) => !STOP.has(w));
  return strong.length ? strong : all;
}
