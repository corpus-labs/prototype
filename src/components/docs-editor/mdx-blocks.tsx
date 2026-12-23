// Exploration: the MDX blocks guidelines use (Do, Don't, Callout, Preview), shown inside the
// editor as they read on the page, each with a small form to change it. The file keeps the
// block's exact source, and the editor never runs it. See proposed-library-and-inbox.md.
import * as React from "react";
import type { EditorView, NodeView, NodeViewConstructor } from "@milkdown/prose/view";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SegmentedControl } from "@/components/common";
import { MDX_BLOCK, MdxBlock } from "@/components/mdx-block";
import { parseMdx } from "@/lib/mdx-lite";

import { deleteBlock, insertBlock } from "./blocks";
import { CheckIcon, NoteIcon, XIcon } from "./icons";
import type { MenuItem } from "./menus";
import type { Widget, Widgets } from "./widgets";

// Set by the slash menu right before it inserts a block, so the new card opens its form.
let openNext = false;

/**
 * A ProseMirror node view for the html node. MDX blocks get a container React fills in;
 * anything else falls back to the node's own rendering, which shows it as text.
 */
export function mdxView(widgets: Widgets): NodeViewConstructor {
  return (node, _view, getPos) => {
    const isCard = (value: unknown) => MDX_BLOCK.test(String(value ?? "").trim());
    // Returning nothing makes ProseMirror render the node the usual way.
    if (!isCard(node.attrs.value)) return undefined as unknown as NodeView;
    const dom = document.createElement("div");
    dom.className = "docs-mdx-card";
    dom.contentEditable = "false";
    const id = widgets.add({ kind: "mdx", dom, node, getPos, fresh: openNext });
    openNext = false;
    return {
      dom,
      update: (next) => {
        if (next.type !== node.type || !isCard(next.attrs.value)) return false;
        widgets.update(id, next);
        return true;
      },
      // The card handles its own clicks and typing.
      stopEvent: () => true,
      ignoreMutation: () => true,
      destroy: () => widgets.remove(id),
    };
  };
}

/** Puts a card on a line of its own, open and ready to fill in. */
const insert = (value: string) => (view: EditorView) => {
  const { nodes } = view.state.schema;
  openNext = true;
  insertBlock(view, nodes.paragraph.create(null, nodes.html.create({ value })));
};

/** The slash menu's page blocks, offered on MDX pages only. */
export const MDX_ITEMS: MenuItem[] = [
  {
    id: "mdx-do",
    label: "Do example",
    group: "Guidance",
    icon: CheckIcon,
    words: "good right yes",
    run: insert(`<Do title="">\n</Do>`),
  },
  {
    id: "mdx-dont",
    label: "Don’t example",
    group: "Guidance",
    icon: XIcon,
    words: "bad wrong avoid no",
    run: insert(`<Dont title="">\n</Dont>`),
  },
  {
    id: "mdx-callout",
    label: "Callout",
    group: "Guidance",
    icon: NoteIcon,
    words: "note tip warning info",
    run: insert(`<Callout tone="info">\n</Callout>`),
  },
];

/** A block's fields as text, written back without blank lines, which would end the block. */
function oneParagraph(text: string) {
  return text.trim().replace(/\n\s*\n+/g, "\n");
}

function attr(text: string) {
  return text.replace(/"/g, "”").trim();
}

function MdxForm({
  value,
  onSave,
  onCancel,
  onDelete,
}: {
  value: string;
  onSave: (value: string) => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const block = parseMdx(value).find((b) => b.t !== "front");
  const [kind, setKind] = React.useState<"do" | "dont">(block?.t === "dont" ? "dont" : "do");
  const [title, setTitle] = React.useState(block && "title" in block ? block.title : "");
  const [text, setText] = React.useState(block && "text" in block ? block.text : "");
  const [source, setSource] = React.useState(value);
  // An example's previews, as their Preview lines, and its code.
  const [previews, setPreviews] = React.useState(
    value
      .split("\n")
      .filter((l) => /^<Preview\b/.test(l.trim()))
      .map((l) => l.trim())
      .join("\n"),
  );
  const [code, setCode] = React.useState(block && "code" in block ? (block.code?.text ?? "") : "");
  const lang = block && "code" in block ? (block.code?.lang ?? "") : "";
  const example = block?.t === "do" || block?.t === "dont";
  const callout = block?.t === "callout";

  const save = () => {
    if (example) {
      const tag = kind === "do" ? "Do" : "Dont";
      const lines = [`<${tag} title="${attr(title)}">`, oneParagraph(text)];
      lines.push(
        ...previews
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => /^<Preview\b.*\/>$/.test(l)),
      );
      if (code.trim())
        lines.push(
          "```" + (lang || (code.trim().startsWith("{{") ? "twig" : "html")),
          code.replace(/\n\s*\n+/g, "\n").trimEnd(),
          "```",
        );
      onSave([...lines, `</${tag}>`].join("\n"));
    } else if (callout) {
      const tone = block.t === "callout" ? block.tone : "info";
      onSave(`<Callout tone="${tone}">\n${oneParagraph(text)}\n</Callout>`);
    } else onSave(source.trim());
  };

  return (
    <div
      className="grid gap-3 rounded-lg border bg-background p-4 text-sm shadow-xs"
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
      }}
    >
      {example && (
        <>
          <SegmentedControl
            value={kind}
            onChange={(v) => setKind(v as "do" | "dont")}
            aria-label="Example kind"
            className="justify-self-start"
            options={[
              { value: "do", label: "Do" },
              { value: "dont", label: "Don’t" },
            ]}
          />
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === "do" ? "One clear next step" : "Two primaries"}
            aria-label="Title"
          />
        </>
      )}
      {example || callout ? (
        <>
          <Textarea
            autoFocus={callout}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              callout ? "What readers shouldn’t miss" : "One or two sentences on what happens"
            }
            aria-label="Text"
            className="min-h-20"
          />
          {example && (
            <>
              <label className="grid gap-1.5">
                <span className="text-xs text-muted-foreground">
                  Preview, one line per rendering, like{" "}
                  <code className="font-mono">{'<Preview component="button" label="Save" />'}</code>
                </span>
                <Textarea
                  value={previews}
                  onChange={(e) => setPreviews(e.target.value)}
                  spellCheck={false}
                  aria-label="Previews"
                  className="min-h-14 font-mono text-[12.5px]"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs text-muted-foreground">Code</span>
                <Textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  spellCheck={false}
                  aria-label="Code"
                  className="min-h-14 font-mono text-[12.5px]"
                />
              </label>
            </>
          )}
        </>
      ) : (
        <Input
          autoFocus
          value={source}
          onChange={(e) => setSource(e.target.value)}
          spellCheck={false}
          aria-label="Block source"
          className="font-mono text-[13px]"
        />
      )}
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={save}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" variant="ghost" className="ml-auto text-bad" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </div>
  );
}

/** A block as it reads on the page, with an Edit button on hover that opens its form. */
export function MdxCard({ widget, view }: { widget: Widget; view: EditorView }) {
  const [editing, setEditing] = React.useState(!!widget.fresh);
  const value = String(widget.node.attrs.value);
  const save = (next: string) => {
    const pos = widget.getPos();
    if (pos !== undefined)
      view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, { value: next }));
    setEditing(false);
  };
  const remove = () => {
    const pos = widget.getPos();
    if (pos === undefined) return;
    // The card is alone in its paragraph, so the paragraph goes with it.
    const $pos = view.state.doc.resolve(pos);
    deleteBlock(view, { pos: $pos.before(), node: $pos.parent });
    view.focus();
  };
  if (editing)
    return (
      <MdxForm value={value} onSave={save} onCancel={() => setEditing(false)} onDelete={remove} />
    );
  return (
    <div className="group/mdx relative -mx-3 rounded-lg px-3 py-1 transition-colors hover:bg-muted/40">
      <MdxBlock source={value} />
      <Button
        size="xs"
        variant="outline"
        // Touchscreens have no hover, so the button stays visible there.
        className="absolute top-1.5 right-1.5 bg-background opacity-0 group-hover/mdx:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
        onClick={() => setEditing(true)}
      >
        Edit
      </Button>
    </div>
  );
}
