// Callouts, written the way GitHub and Obsidian both read them: a quote whose first line is
// `[!NOTE]`. The file stays plain Markdown, and anything that doesn't know callouts shows a quote.

/** The five GitHub knows, in the order they get more serious. */
export const CALLOUT_TONES = ["note", "tip", "important", "warning", "caution"] as const;
export type CalloutTone = (typeof CALLOUT_TONES)[number];

const MARKER = /^\[!(note|tip|important|warning|caution)\][ \t]*(?:\n|$)/i;

type Node = { type: string; value?: string; tone?: string; children?: Node[] };

/** A remark plugin that reads `> [!NOTE]` quotes as callouts. */
export function remarkCallouts() {
  return (tree: unknown) => {
    const walk = (node: Node) => {
      node.children?.forEach(walk);
      if (node.type !== "blockquote") return;
      const first = node.children?.[0];
      const text = first?.type === "paragraph" ? first.children?.[0] : undefined;
      const marker = text?.type === "text" ? text.value?.match(MARKER) : null;
      if (!first?.children || !text || !marker) return;
      node.type = "callout";
      node.tone = marker[1].toLowerCase();
      text.value = text.value!.slice(marker[0].length);
      if (!text.value) first.children.shift();
      // The editor's parser turns a line break into a node of its own before this runs.
      if (first.children[0]?.type === "break") first.children.shift();
      if (!first.children.length) node.children!.shift();
    };
    walk(tree as Node);
  };
}

/** The parts of remark-stringify's state that writing a callout needs. */
type WriteState = {
  enter: (name: "blockquote") => () => void;
  createTracker: (info: unknown) => {
    move: (text: string) => string;
    shift: (columns: number) => void;
    current: () => unknown;
  };
  containerFlow: (node: unknown, info: unknown) => string;
  indentLines: (value: string, map: (line: string, i: number, blank: boolean) => string) => string;
};

/** Writes a callout back as the quote it came from. */
export function writeCallout(node: Node, _parent: unknown, state: WriteState, info: unknown) {
  const exit = state.enter("blockquote");
  const tracker = state.createTracker(info);
  tracker.move("> ");
  tracker.shift(2);
  const body = state.containerFlow(node, tracker.current());
  // Text carries on under the marker. Anything else needs a line between them to stay itself.
  const gap = node.children?.[0]?.type === "paragraph" ? "\n" : "\n\n";
  const marker = `[!${(node.tone ?? "note").toUpperCase()}]`;
  const value = state.indentLines(
    body ? marker + gap + body : marker,
    (line, _i, blank) => `>${blank ? "" : " "}${line}`,
  );
  exit();
  return value;
}
