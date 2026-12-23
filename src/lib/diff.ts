// What changed between two versions of a file, for people to read. Prose puts a whole
// paragraph on one line, so a changed line shows the words that changed inside it.

export type Part = { kind: "same" | "add" | "del"; text: string };
export type DiffRow =
  | { kind: "same" | "add" | "del"; text: string }
  /** One line that was edited, with its old and new words side by side. */
  | { kind: "change"; parts: Part[] }
  /** Lines left out because nothing in them changed. */
  | { kind: "gap"; count: number };

type Step<T> = { kind: Part["kind"]; item: T };

/** The shortest list of steps from one list to another. */
function steps<T>(a: T[], b: T[]): Step<T>[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  // How many items the two lists still share from each point on.
  const width = midB.length + 1;
  const shared = new Uint32Array((midA.length + 1) * width);
  for (let i = midA.length - 1; i >= 0; i--)
    for (let j = midB.length - 1; j >= 0; j--)
      shared[i * width + j] =
        midA[i] === midB[j]
          ? shared[(i + 1) * width + j + 1] + 1
          : Math.max(shared[(i + 1) * width + j], shared[i * width + j + 1]);
  const same = (item: T): Step<T> => ({ kind: "same", item });
  const out = a.slice(0, start).map(same);
  let i = 0;
  let j = 0;
  while (i < midA.length || j < midB.length) {
    if (i < midA.length && j < midB.length && midA[i] === midB[j]) {
      out.push(same(midA[i]));
      i++;
      j++;
    } else if (
      j >= midB.length ||
      (i < midA.length && shared[(i + 1) * width + j] >= shared[i * width + j + 1])
    )
      out.push({ kind: "del", item: midA[i++] });
    else out.push({ kind: "add", item: midB[j++] });
  }
  return [...out, ...a.slice(endA).map(same)];
}

/** Words, spaces, and punctuation, so a changed comma doesn't count as a changed word. */
const wordsOf = (line: string) => line.match(/[\p{L}\p{N}_’']+|\s+|[^\p{L}\p{N}_’'\s]/gu) ?? [];

/** The words that changed between two lines, or null when the lines have little in common. */
function wordDiff(before: string, after: string): Part[] | null {
  const parts: Part[] = [];
  let old = "";
  let added = "";
  const flush = () => {
    if (old) parts.push({ kind: "del", text: old });
    if (added) parts.push({ kind: "add", text: added });
    old = added = "";
  };
  const list = steps(wordsOf(before), wordsOf(after));
  let kept = 0;
  list.forEach(({ kind, item }, i) => {
    if (kind === "del") old += item;
    else if (kind === "add") added += item;
    // A space between two changed words belongs to the change, so a phrase reads as one.
    else if (!item.trim() && (old || added) && list[i + 1] && list[i + 1].kind !== "same") {
      old += item;
      added += item;
    } else {
      flush();
      kept += item.trim().length;
      const last = parts[parts.length - 1];
      if (last?.kind === "same") last.text += item;
      else parts.push({ kind: "same", text: item });
    }
  });
  flush();
  const longer = Math.max(before.length, after.length);
  return kept / longer > 0.35 ? parts : null;
}

/** Lines to show around each change, so it has some context. */
const AROUND = 1;

export function diffText(before: string, after: string) {
  // A file ends with a line break, which isn't a line of its own.
  const lines = (text: string) => (text ? text.replace(/\n$/, "").split("\n") : []);
  const list = steps(lines(before), lines(after));
  let added = 0;
  let removed = 0;
  const rows: Exclude<DiffRow, { kind: "gap" }>[] = [];
  for (let i = 0; i < list.length;) {
    if (list[i].kind === "same") {
      rows.push({ kind: "same", text: list[i++].item });
      continue;
    }
    const old: string[] = [];
    const now: string[] = [];
    for (; i < list.length && list[i].kind !== "same"; i++)
      (list[i].kind === "del" ? old : now).push(list[i].item);
    added += now.length;
    removed += old.length;
    // Line up edited lines with what they were, in order. The rest came or went whole.
    while (old.length && now.length) {
      const parts = wordDiff(old[0], now[0]);
      if (parts) {
        rows.push({ kind: "change", parts });
        old.shift();
        now.shift();
      } else if (old.length > now.length) rows.push({ kind: "del", text: old.shift()! });
      else if (now.length > old.length) rows.push({ kind: "add", text: now.shift()! });
      else {
        rows.push({ kind: "del", text: old.shift()! }, { kind: "add", text: now.shift()! });
      }
    }
    for (const text of old) rows.push({ kind: "del", text });
    for (const text of now) rows.push({ kind: "add", text });
  }
  return { added, removed, rows: fold(rows) };
}

/** Leaves out the long runs of lines nobody touched. */
function fold(rows: DiffRow[]): DiffRow[] {
  const near = rows.map((_, i) =>
    rows.slice(Math.max(0, i - AROUND), i + AROUND + 1).some((r) => r.kind !== "same"),
  );
  const out: DiffRow[] = [];
  rows.forEach((row, i) => {
    if (near[i]) return out.push(row);
    const last = out[out.length - 1];
    if (last?.kind === "gap") last.count++;
    else out.push({ kind: "gap", count: 1 });
  });
  return out;
}
