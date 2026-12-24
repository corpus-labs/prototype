// Editor behavior that isn't a command: hints on empty lines, checkboxes that check, and the
// space under the page that is still the page.
import { Plugin, type EditorState } from "@milkdown/prose/state";
import { Decoration, DecorationSet } from "@milkdown/prose/view";
import { $prose } from "@milkdown/utils";

import { depthOf, headingsOf } from "./blocks";
import { lineAtEnd } from "./editor-keys";

const HEADINGS = ["", "Title", "Heading", "Subheading", "Small heading"];

/** What the empty line with the cursor says. */
function lineHint({ selection }: EditorState) {
  const { $from } = selection;
  const depth = depthOf($from, "list_item", "blockquote", "callout", "table");
  if (!depth) return "Type / for blocks";
  const node = $from.node(depth);
  if (node.type.name === "list_item") return node.attrs.checked == null ? "List item" : "To-do";
  if (node.type.name === "callout") return "What shouldn’t readers miss?";
  return node.type.name === "blockquote" ? "Quote" : "";
}

/** In a component's rules, how each one starts. Agents go by those words. */
export function ruleHint({ doc, selection }: EditorState) {
  const { $from } = selection;
  if (!depthOf($from, "list_item")) return null;
  const heading = headingsOf(doc)
    .filter((h) => h.depth === 2 && h.pos < $from.pos)
    .at(-1);
  return heading?.id === "rules" ? "MUST or SHOULD, then the rule" : null;
}

/** `blank` is what an empty page says, and `line` what the empty line with the cursor does. */
export function editingAids(blank: () => string, line: (state: EditorState) => string | null) {
  return $prose(
    () =>
      new Plugin({
        props: {
          decorations(state) {
            const { doc, selection } = state;
            const out: Decoration[] = [];
            const hint = (pos: number, size: number, text: string, more = "") => {
              if (text)
                out.push(
                  Decoration.node(pos, pos + size, {
                    class: `is-empty ${more}`,
                    "data-placeholder": text,
                  }),
                );
            };
            const first = doc.firstChild;
            const empty =
              doc.childCount === 1 && first?.type.name === "paragraph" && !first.content.size;
            // A page with nothing on it says so before anyone clicks into it.
            if (empty) hint(0, first.nodeSize, blank(), "is-blank");
            doc.descendants((node, pos) => {
              if (node.type.name === "heading" && !node.content.size)
                hint(
                  pos,
                  node.nodeSize,
                  HEADINGS[node.attrs.level as number] ?? "Heading",
                  "is-blank",
                );
              return !node.isTextblock;
            });
            const { $from } = selection;
            const here = $from.parent;
            if (!empty && selection.empty && here.type.name === "paragraph" && !here.content.size)
              hint($from.before(), here.nodeSize, line(state) ?? lineHint(state));
            return DecorationSet.create(doc, out);
          },
          handleDOMEvents: {
            mousedown(view, event) {
              const target = event.target instanceof HTMLElement ? event.target : null;
              // The space under the last block belongs to the page, so a click there starts a line.
              if (target === view.dom && event.button === 0) {
                const last = view.dom.lastElementChild?.getBoundingClientRect();
                if (last && event.clientY > last.bottom + 4) {
                  event.preventDefault();
                  lineAtEnd(view);
                  view.focus();
                  return true;
                }
              }
              if (target?.dataset.itemType !== "task") return false;
              // The checkbox is drawn just left of the item's own box.
              if (event.clientX > target.getBoundingClientRect().left + 2) return false;
              const $pos = view.state.doc.resolve(view.posAtDOM(target, 0));
              const depth = depthOf($pos, "list_item");
              if (!depth) return false;
              const { attrs } = $pos.node(depth);
              view.dispatch(
                view.state.tr.setNodeMarkup($pos.before(depth), undefined, {
                  ...attrs,
                  checked: !attrs.checked,
                }),
              );
              event.preventDefault();
              return true;
            },
          },
        },
      }),
  );
}
