// Links made by typing them: an address, `[words](address)`, or `[[Page name]]`.
import { sanitizeLinkHref } from "@milkdown/preset-commonmark";
import type { Schema } from "@milkdown/prose/model";
import { InputRule } from "@milkdown/prose/inputrules";
import type { EditorState } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";
import { $inputRule } from "@milkdown/utils";

import { addressesIn, relativeLink } from "@core/markdown/links";
import type { Heading } from "@core/markdown/outline";

import type { LinkTarget } from "./menus";

/** The address as the file has it. A link inside one page is only the section. */
export function linkTo(pagePath: string, page: LinkTarget, section?: string | null) {
  const path = page.path === pagePath ? "" : relativeLink(pagePath, page.path);
  return section ? `${path}#${section}` : path || page.path.split("/").at(-1)!;
}

/** A page's name, linked to it. */
export function pageLink(
  schema: Schema,
  pagePath: string,
  page: LinkTarget,
  section?: Heading,
  words = section?.text || page.title || "Untitled",
) {
  return schema.text(words, [
    schema.marks.link.create({ href: linkTo(pagePath, page, section?.id) }),
  ]);
}

/** The address that ends at `end`, not counting what ends its sentence, when it isn't a link yet. */
function addressBefore({ doc, schema }: EditorState, end: number) {
  const $end = doc.resolve(end);
  if (!$end.parent.isTextblock || $end.parent.type.spec.code) return null;
  const start = Math.max($end.start(), end - 500);
  const word = doc.textBetween(start, end, undefined, "\ufffc").match(/\S+$/)?.[0] ?? "";
  const address = addressesIn(word).at(-1);
  if (!address || /[\p{L}\p{N}]/u.test(word.slice(address.at + address.text.length))) return null;
  const from = end - word.length + address.at;
  const to = from + address.text.length;
  const { link, inlineCode } = schema.marks;
  if (doc.rangeHasMark(from, to, link) || doc.rangeHasMark(from, to, inlineCode)) return null;
  return { from, to, mark: link.create({ href: address.href }) };
}

/** Links the address just before the cursor, for when a line ends with one. */
export function linkAddress(view: EditorView) {
  const { state } = view;
  const found = state.selection.empty && addressBefore(state, state.selection.from);
  if (found) view.dispatch(state.tr.addMark(found.from, found.to, found.mark));
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** ⌫ right after one of these takes the link back and leaves what was typed. */
export function typedLinks(library: () => { pagePath: string; pages: LinkTarget[] }) {
  return [
    $inputRule(
      () =>
        new InputRule(/\S $/, (state, _match, start, end) => {
          const found = addressBefore(state, start + 1);
          if (!found) return null;
          return state.tr
            .insertText(" ", start + 1, end)
            .addMark(found.from, found.to, found.mark)
            .removeStoredMark(found.mark);
        }),
    ),
    $inputRule(
      () =>
        new InputRule(/(?<!!)\[([^[\]\n]+)\]\(([^()\s]+)\)$/, (state, match, start, end) => {
          const [, words, address] = match;
          const href = sanitizeLinkHref(address);
          if (!href) return null;
          const link = state.schema.marks.link.create({ href });
          return state.tr
            .delete(start + 1 + words.length, end)
            .delete(start, start + 1)
            .addMark(start, start + words.length, link)
            .removeStoredMark(link);
        }),
    ),
    $inputRule(
      () =>
        new InputRule(/\[\[([^[\]\n]+)\]\]$/, (state, match, start, end) => {
          const { pagePath, pages } = library();
          const [target, words] = match[1].split("|");
          const [name, part] = target.split("#");
          const page = pages.find((p) => (name.trim() ? same(p.title, name) : p.path === pagePath));
          const section =
            part && page?.sections?.().find((h) => same(h.text, part) || h.id === part.trim());
          // A name that isn't a page yet stays as typed. The menu is where pages are made.
          if (!page || (part && !section)) return null;
          const link = pageLink(
            state.schema,
            pagePath,
            page,
            section || undefined,
            words?.trim() || undefined,
          );
          return state.tr.replaceWith(start, end, link).removeStoredMark(state.schema.marks.link);
        }),
    ),
  ].flat();
}
