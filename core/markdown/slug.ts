/** A heading or a title as an id: "Before you merge" is `before-you-merge`. */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`’'"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The first of `base`, `base-2`, `base-3` that isn't taken. */
export function freeSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
