import { parseMarkdown, plainText, type MdNode } from "./parse";

// Pages link to each other with standard relative Markdown links, so the files
// read correctly on GitHub and agents can follow them without help. Paths here
// are repository paths with forward slashes, like `docs/team/onboarding.md`.

/** The relative link from one page to another, as it's written in the Markdown. */
export function relativeLink(from: string, to: string): string {
  const fromDir = from.split("/").slice(0, -1);
  const target = to.split("/");
  let shared = 0;
  while (
    shared < fromDir.length &&
    shared < target.length - 1 &&
    fromDir[shared] === target[shared]
  )
    shared++;
  return [...fromDir.slice(shared).map(() => ".."), ...target.slice(shared)].join("/");
}

/**
 * The repository path a link points to. Returns null for links that leave the
 * repository: other sites, email, anchors on the same page, or paths above the root.
 */
export function resolveLink(from: string, href: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//") || href.startsWith("#"))
    return null;
  const path = href.split(/[?#]/)[0];
  if (!path) return null;
  const out = path.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (!out.length) return null;
      out.pop();
      continue;
    }
    try {
      out.push(decodeURIComponent(segment));
    } catch {
      out.push(segment);
    }
  }
  return out.join("/");
}

/** What can end a sentence, or a mark, right after an address. */
const AFTER_ADDRESS = /[!"'),.:;?\]}*_~’”]$/;

/**
 * The addresses written out in a line of text, a site's or an email's. Pages show them as links,
 * the way GitHub does, so the editor and the files treat them as links too.
 */
export function addressesIn(text: string): { text: string; at: number; href: string }[] {
  const found = [];
  const pattern = /https?:\/\/[^\s<>|]+|(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
  for (const { 0: match, index: at } of text.matchAll(pattern)) {
    let address = match;
    // A closing parenthesis stays when the address opened it, like in Wikipedia's.
    const closes = () => address.endsWith(")") && /\([^()]*\)$/.test(address);
    while (AFTER_ADDRESS.test(address) && !closes()) address = address.slice(0, -1);
    const site = /^https?:/i.test(address);
    if (site && !/^https?:\/\/[^/]/i.test(address)) continue;
    found.push({ text: address, at, href: site ? address : `mailto:${address}` });
  }
  return found;
}

/** The section a link goes to, from after its #, or null. */
export function linkSection(href: string): string | null {
  const at = href.indexOf("#");
  const id = at < 0 ? "" : href.slice(at + 1);
  try {
    return decodeURIComponent(id) || null;
  } catch {
    return id;
  }
}

/** Every link target in a page body, in the order they appear. */
export function linksIn(body: string): string[] {
  const out: string[] = [];
  const walk = (node: MdNode) => {
    if ((node.type === "link" || node.type === "definition") && node.url) out.push(node.url);
    node.children?.forEach(walk);
  };
  walk(parseMarkdown(body));
  return out;
}

/** Where a link's address sits in the source, or null for bare addresses like <https://…>. */
function addressRange(body: string, node: MdNode): [start: number, end: number] | null {
  const from = node.position?.start.offset;
  const to = node.position?.end.offset;
  if (from === undefined || to === undefined) return null;
  // The words end where the last child does. An address can't come before that.
  const words = node.children?.[node.children.length - 1]?.position?.end.offset ?? from;
  const pattern =
    node.type === "definition" ? /\]:\s*(<[^>\n]*>|\S+)/ : /\]\(\s*(<[^>\n]*>|[^\s)]*)/;
  const m = body.slice(words, to).match(pattern);
  if (!m) return null;
  const start = words + m.index! + m[0].length - m[1].length;
  return [start, start + m[1].length];
}

/**
 * Keeps links working when pages move. `path` is where this page was, `now` is where it is,
 * and `moved` says where other pages went. Only addresses that have to change are touched.
 */
export function rewriteLinks(
  body: string,
  path: string,
  now: string,
  moved: Record<string, string> = {},
): string {
  const edits: { at: [number, number]; to: string }[] = [];
  const walk = (node: MdNode) => {
    node.children?.forEach(walk);
    if ((node.type !== "link" && node.type !== "definition") || !node.url) return;
    // A link from the root of the repository doesn't depend on where this page is.
    const target = resolveLink(path, node.url);
    if (!target) return;
    const next = target === path ? now : (moved[target] ?? target);
    if (node.url.startsWith("/") ? next === target : path === now && next === target) return;
    const at = addressRange(body, node);
    if (!at) return;
    const rest = node.url.match(/[?#].*$/)?.[0] ?? "";
    const to = (node.url.startsWith("/") ? `/${next}` : relativeLink(now, next)) + rest;
    if (to !== node.url) edits.push({ at, to: /[\s()]/.test(to) ? `<${to}>` : to });
  };
  walk(parseMarkdown(body));
  // From the end, so the earlier positions stay true.
  return edits
    .sort((a, b) => b.at[0] - a.at[0])
    .reduce((text, { at, to }) => text.slice(0, at[0]) + to + text.slice(at[1]), body);
}

/** The sentence a page uses to link somewhere, for showing beside the link back to it. */
export function linkContext(body: string, path: string, target: string): string | null {
  // Every page is asked this, and most of them never mention the file.
  const file = target.split("/").at(-1)!;
  if (!body.includes(file) && !body.includes(encodeURI(file))) return null;
  let found: string | null = null;
  const walk = (node: MdNode, block: MdNode | null) => {
    if (found !== null) return;
    if (node.type === "link" && node.url && resolveLink(path, node.url) === target) {
      const words = plainText(node);
      const text = block ? plainText(block).replace(/\s+/g, " ").trim() : words;
      const sentences = text.match(/[^.!?]+[.!?]*(?:\s|$)/g) ?? [text];
      found = (sentences.find((s) => s.includes(words)) ?? text).trim();
      return;
    }
    const next = node.type === "paragraph" || node.type === "heading" ? node : block;
    node.children?.forEach((child) => walk(child, next));
  };
  walk(parseMarkdown(body), null);
  return found;
}
