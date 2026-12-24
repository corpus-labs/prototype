import type { Options } from "remark-stringify";

import { writeCallout } from "./callouts";
import { addressesIn } from "./links";

/** The parts of remark-stringify's state that writing text needs. */
type WriteState = {
  stack: string[];
  safe: (text: string, info: WriteInfo) => string;
};
type WriteInfo = { before: string; after: string };

/** Inside these, text is already a link's. */
const IN_LINK = ["autolink", "link", "label"];

/**
 * Writes text with its Markdown characters escaped. An address is written as the link it reads
 * back as, since escaping one leaves `https\://` in the file.
 */
function writeText(
  { value }: { value: string },
  _parent: unknown,
  state: WriteState,
  info: WriteInfo,
) {
  if (IN_LINK.some((part) => state.stack.includes(part))) return state.safe(value, info);
  let written = "";
  let from = 0;
  for (const { text, at } of addressesIn(value)) {
    const before = from ? ">" : info.before;
    written += state.safe(value.slice(from, at), { ...info, before, after: "<" }) + `<${text}>`;
    from = at + text.length;
  }
  return written + state.safe(value.slice(from), { ...info, before: from ? ">" : info.before });
}

/**
 * The one way Corpus writes Markdown. The docs editor and normalizeMarkdown()
 * both use it, so opening and saving a page never rewrites lines nobody touched.
 * See docs/decisions/proposed-docs-editor.md.
 */
export const markdownStyle: Options = {
  bullet: "-",
  emphasis: "_",
  strong: "*",
  fence: "`",
  fences: true,
  rule: "-",
  ruleRepetition: 3,
  ruleSpaces: false,
  listItemIndent: "one",
  incrementListMarker: true,
  setext: false,
  closeAtx: false,
  quote: '"',
  // remark doesn't know callouts, so the handler comes with the style.
  handlers: { callout: writeCallout, text: writeText } as unknown as Options["handlers"],
};
