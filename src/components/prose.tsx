// A page's Markdown as people read it, drawn with the same classes the editor uses, so a page
// looks the same while it's written and once it's published. Nothing in the source runs: raw
// HTML shows as text, and links only go to pages and addresses that are safe to open.
import * as React from "react";
import { LinkIcon } from "lucide-react";

import { CodeFrame } from "@/components/code-frame";
import {
  inline,
  ReadingContext,
  refsOf,
  type Reading,
  type Refs,
} from "@/components/inline-markdown";
import { MDX_BLOCK, MdxBlock } from "@/components/mdx-block";
import { TONES } from "@/components/callout-tones";
import { cn } from "@/lib/utils";
import type { CalloutTone } from "@core/markdown/callouts";
import { headingIds } from "@core/markdown/outline";
import { parseMarkdown, plainText, type MdNode } from "@core/markdown/parse";

function Heading({ node, id, refs }: { node: MdNode; id?: string; refs: Refs }) {
  const { sectionHref } = React.useContext(ReadingContext);
  const Tag = `h${Math.min(6, Math.max(1, node.depth ?? 2))}` as "h2";
  return (
    <Tag className="group/heading scroll-mt-24">
      {inline(node.children, refs)}
      {id && sectionHref && (
        <a
          href={sectionHref(id)}
          aria-label={`Link to ${plainText(node)}`}
          className="ml-2 inline-grid size-[1em] place-items-center align-baseline text-current/45 no-underline opacity-0 outline-none group-hover/heading:opacity-100 hover:text-current focus-visible:opacity-100"
        >
          <LinkIcon className="size-[0.72em]" />
        </a>
      )}
    </Tag>
  );
}

/** The source of a block written in MDX, or null. One on a single line parses as a paragraph. */
function mdxOf(node: MdNode, body: string): string | null {
  if (node.type === "html") return MDX_BLOCK.test(node.value?.trim() ?? "") ? node.value! : null;
  const first = node.type === "paragraph" ? node.children?.[0] : undefined;
  if (first?.type !== "html" || !MDX_BLOCK.test(first.value ?? "")) return null;
  return body.slice(node.position?.start.offset, node.position?.end.offset);
}

function blocks(nodes: MdNode[] = [], refs: Refs, body: string, idFor?: (text: string) => string) {
  const out: React.ReactNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const mdx = mdxOf(node, body);
    if (mdx !== null) {
      // A Do and the Don't after it read side by side when either shows what it means.
      const next = nodes[i + 1] && mdxOf(nodes[i + 1], body);
      const pair =
        next &&
        /^<Do\b/.test(mdx.trim()) &&
        /^<Dont\b/.test(next.trim()) &&
        /<Preview\b/.test(mdx + next);
      if (pair) i++;
      out.push(
        pair ? (
          <div key={i} className="@container">
            <div className="grid gap-6 @lg:grid-cols-2">
              <MdxBlock source={mdx} />
              <MdxBlock source={next} />
            </div>
          </div>
        ) : (
          <MdxBlock key={i} source={mdx} />
        ),
      );
      continue;
    }
    switch (node.type) {
      case "heading":
        out.push(<Heading key={i} node={node} id={idFor?.(plainText(node).trim())} refs={refs} />);
        break;
      case "paragraph":
        out.push(<p key={i}>{inline(node.children, refs)}</p>);
        break;
      case "list": {
        const items = node.children?.map((item, j) => (
          <li
            key={j}
            data-item-type={typeof item.checked === "boolean" ? "task" : undefined}
            data-checked={item.checked ?? undefined}
          >
            {blocks(item.children, refs, body)}
          </li>
        ));
        out.push(
          node.ordered ? (
            <ol key={i} start={node.start ?? 1}>
              {items}
            </ol>
          ) : (
            <ul key={i}>{items}</ul>
          ),
        );
        break;
      }
      case "code":
        out.push(<CodeFrame key={i} code={node.value ?? ""} language={node.lang ?? ""} />);
        break;
      case "blockquote":
        out.push(<blockquote key={i}>{blocks(node.children, refs, body)}</blockquote>);
        break;
      case "callout": {
        const { icon: Icon, color, label } = TONES[node.tone as CalloutTone];
        out.push(
          <aside key={i} className="docs-callout" data-callout={node.tone}>
            <span className={cn("docs-callout-icon", color)} role="img" aria-label={label}>
              <Icon className="size-[1.2em]" />
            </span>
            <div className="docs-callout-body">{blocks(node.children, refs, body)}</div>
          </aside>,
        );
        break;
      }
      case "table": {
        const [head, ...rows] = node.children ?? [];
        const align = (j: number): React.CSSProperties => ({
          textAlign: (node.align?.[j] ?? undefined) as "left" | "center" | "right" | undefined,
        });
        out.push(
          <div key={i} className="docs-table" tabIndex={0} role="region" aria-label="Table">
            <table>
              <thead>
                <tr>
                  {head?.children?.map((cell, j) => (
                    <th key={j} scope="col" style={align(j)}>
                      {inline(cell.children, refs)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, k) => (
                  <tr key={k}>
                    {r.children?.map((cell, j) => (
                      <td key={j} style={align(j)}>
                        {inline(cell.children, refs)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        break;
      }
      case "thematicBreak":
        out.push(<hr key={i} />);
        break;
      case "footnoteDefinition":
        out.push(
          <div key={i} className="flex gap-2 text-sm text-muted-foreground">
            <sup className="mt-2">{node.identifier}</sup>
            <div className="min-w-0">{blocks(node.children, refs, body)}</div>
          </div>,
        );
        break;
      case "definition":
        break;
      case "html":
        out.push(
          <p key={i}>
            <code className="whitespace-pre-wrap">{node.value}</code>
          </p>,
        );
        break;
      default:
        if (node.children) out.push(...blocks(node.children, refs, body));
    }
  }
  return out;
}

export function Prose({
  body,
  resolve,
  sectionHref,
  className,
}: Reading & { body: string; className?: string }) {
  const drawn = React.useMemo(() => {
    const tree = parseMarkdown(body);
    return blocks(tree.children, refsOf(tree), body, headingIds());
  }, [body]);
  const reading = React.useMemo(() => ({ resolve, sectionHref }), [resolve, sectionHref]);
  return (
    <ReadingContext value={reading}>
      <div className={cn("docs-prose", className)}>{drawn}</div>
    </ReadingContext>
  );
}
