// Pictures that are pasted or dropped. Each one gets a line of its own, which opens right away
// and fills once the picture has been read.
import { Selection, TextSelection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";

import { toast } from "@/components/ui/toast";

import { insertBlock } from "./blocks";
import type { Picture } from "./image-picker";

const isPicture = (file: File) => file.type.startsWith("image/");

/**
 * The pictures somebody is pasting. A copied image brings its address along, and the picture
 * itself is the safer one to keep. Copied cells bring a picture of themselves, which nobody wants.
 */
export function pastedPictures(data: DataTransfer | null): { files: File[]; alt: string } | null {
  const files = [...(data?.files ?? [])].filter(isPicture);
  if (!data || !files.length) return null;
  const { body } = new DOMParser().parseFromString(data.getData("text/html"), "text/html");
  const images = body.querySelectorAll("img");
  if (body.textContent?.trim() || images.length > 1) return null;
  return { files, alt: images[0]?.alt.trim() ?? "" };
}

const onEmptyLine = ({ state }: EditorView) => {
  const { parent } = state.selection.$from;
  return state.selection.empty && parent.type.name === "paragraph" && !parent.content.size;
};

/** The edge between blocks nearest to a place on the page, which is where the drop line shows. */
function edgeAt(view: EditorView, x: number, y: number) {
  const { state } = view;
  const { paragraph } = state.schema.nodes;
  let nearest = { pos: state.doc.content.size, off: Infinity };
  state.doc.descendants((node, pos) => {
    const dom = view.nodeDOM(pos);
    if (dom instanceof HTMLElement) {
      const { left, right, top, bottom } = dom.getBoundingClientRect();
      const across = Math.min(Math.abs(x - left), Math.abs(x - right));
      for (const [at, edge] of [
        [pos, top],
        [pos + node.nodeSize, bottom],
      ]) {
        const $at = state.doc.resolve(at);
        const off = across + Math.abs(y - edge);
        if (off < nearest.off && $at.parent.canReplaceWith($at.index(), $at.index(), paragraph))
          nearest = { pos: at, off };
      }
    }
    return !node.isTextblock && node.type.name !== "table";
  });
  return nearest.pos;
}

/** An empty line for a picture, with the cursor on it: where it was dropped, or after this block. */
export function openLine(view: EditorView, drop?: { x: number; y: number }) {
  if (!drop && onEmptyLine(view)) return;
  const { state } = view;
  const { $from } = state.selection;
  const at = drop ? edgeAt(view, drop.x, drop.y) : $from.depth ? $from.after(1) : $from.pos;
  const tr = state.tr.insert(at, state.schema.nodes.paragraph.create());
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView());
}

/** Puts a picture on the empty line with the cursor, or after this block. Returns where it is. */
export function addPicture(view: EditorView, picture: Picture): number | null {
  const { nodes } = view.state.schema;
  const image = nodes.image.create(picture);
  if (onEmptyLine(view)) view.dispatch(view.state.tr.insert(view.state.selection.from, image));
  else insertBlock(view, nodes.paragraph.create(null, image));
  let at: number | null = null;
  view.state.doc.descendants((node, pos) => {
    if (node === image) at = pos;
  });
  return at;
}

/** Leaves the line that opened for a picture that couldn't be added. */
export function closeLine(view: EditorView) {
  const { state } = view;
  const { $from } = state.selection;
  if (!onEmptyLine(view) || state.doc.childCount < 2 || $from.depth !== 1) return;
  const tr = state.tr.delete($from.before(), $from.after());
  view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve($from.before()), -1)));
}

/**
 * Takes files dropped anywhere on the page the text is on. A browser opens a dropped file
 * instead of the app when nothing takes it, so the rest of the window turns files away.
 */
export function catchFiles(
  view: EditorView,
  onDrop: (files: File[], at: { x: number; y: number }) => void,
) {
  const page = view.dom.closest("main");
  const carries = ({ dataTransfer }: DragEvent) => !!dataTransfer?.types.includes("Files");
  const onPage = ({ target }: DragEvent) => target instanceof Node && !!page?.contains(target);
  const inText = ({ target }: DragEvent) => target instanceof Node && view.dom.contains(target);
  /** The line that shows where a drop would land only hears about drags over the text. */
  const showLine = (type: "dragover" | "dragleave", { clientX, clientY }: DragEvent) =>
    view.dom.dispatchEvent(new DragEvent(type, { clientX, clientY }));

  const over = (event: DragEvent) => {
    if (!carries(event) || inText(event) || event.defaultPrevented) return;
    event.preventDefault();
    if (onPage(event)) return showLine("dragover", event);
    event.dataTransfer!.dropEffect = "none";
    showLine("dragleave", event);
  };
  const drop = (event: DragEvent) => {
    // The text marks every drop as handled. Anything else that has is something that took it.
    if (!carries(event) || (event.defaultPrevented && !inText(event))) return;
    event.preventDefault();
    showLine("dragleave", event);
    if (!onPage(event)) return;
    const files = [...event.dataTransfer!.files].filter(isPicture);
    if (files.length) onDrop(files, { x: event.clientX, y: event.clientY });
    else
      toast.add({
        title: "Only pictures can go on a page",
        description: "To add writing from a file, open it and paste its text.",
      });
  };
  const leave = (event: DragEvent) => {
    if (carries(event) && !event.relatedTarget) showLine("dragleave", event);
  };
  window.addEventListener("dragover", over);
  window.addEventListener("drop", drop);
  window.addEventListener("dragleave", leave);
  return () => {
    window.removeEventListener("dragover", over);
    window.removeEventListener("drop", drop);
    window.removeEventListener("dragleave", leave);
  };
}
