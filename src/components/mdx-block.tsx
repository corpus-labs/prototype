// The MDX blocks design system pages use, as readers see them: a Do or Don't, a preview, or a
// callout. The editor's cards and the published page both draw them here. The source is read,
// never run.
import { CheckIcon, XIcon } from "lucide-react";

import { CodeFrame } from "@/components/code-frame";
import { Previews } from "@/components/charged-ui";
import { TONES } from "@/components/callout-tones";
import { InlineMarkdown } from "@/components/inline-markdown";
import { parseMdx, type Block } from "@/lib/mdx-lite";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { CalloutTone } from "@core/markdown/callouts";

/** The blocks Corpus knows. Anything else in angle brackets is shown as the text it is. */
export const MDX_BLOCK = /^<(Do|Dont|Callout|Preview)\b/;

/**
 * A Do or Don't. With previews it's a figure: the rendering on the system's canvas, a green
 * or red bar, the caption, and the code behind a toggle. Without, it's a ruled note.
 */
function Example({ b }: { b: Extract<Block, { t: "do" | "dont" }> }) {
  const { dark } = useStore();
  const good = b.t === "do";
  const Icon = good ? CheckIcon : XIcon;
  const label = (
    <span
      className={cn(
        "mr-1.5 inline-flex items-baseline gap-1 font-medium",
        good ? "text-good" : "text-bad",
      )}
    >
      <Icon className="size-4 self-center" />
      {good ? "Do" : "Don’t"}
    </span>
  );
  const caption = (
    <>
      {label}
      {b.title && <span className="font-medium">{b.title}</span>}
      {b.text && (
        <span className="mt-0.5 block text-muted-foreground">
          <InlineMarkdown text={b.text} />
        </span>
      )}
      {b.code && (
        <details className="group/code mt-2">
          <summary className="cursor-pointer list-none text-[13px] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <span className="group-open/code:hidden">Show code</span>
            <span className="hidden group-open/code:inline">Hide code</span>
          </summary>
          <CodeFrame code={b.code.text} language={b.code.lang} className="mt-2" />
        </details>
      )}
    </>
  );
  if (!b.previews.length)
    return (
      <div className={cn("border-l-2 py-0.5 pl-4", good ? "border-good" : "border-bad")}>
        {caption}
      </div>
    );
  return (
    <figure className="grid min-w-0 content-start gap-3">
      <div className="overflow-hidden rounded-lg">
        <Previews list={b.previews} dark={dark} />
        <div className={cn("h-0.5", good ? "bg-good" : "bg-bad")} />
      </div>
      <figcaption className="text-sm leading-relaxed">{caption}</figcaption>
    </figure>
  );
}

/** What each tone the MDX dialect allows is called in Markdown. */
const TONE: Record<string, CalloutTone> = {
  info: "note",
  good: "tip",
  success: "tip",
  warn: "warning",
  danger: "caution",
  bad: "caution",
};
const toneOf = (tone: string): CalloutTone =>
  TONE[tone] ?? (tone in TONES ? (tone as CalloutTone) : "note");

/** One block from its source. */
export function MdxBlock({ source }: { source: string }) {
  const { dark } = useStore();
  const b = parseMdx(source).find((x) => x.t !== "front");
  switch (b?.t) {
    case "do":
    case "dont":
      return <Example b={b} />;
    case "preview":
      return <Previews list={[b.attrs]} dark={dark} className="min-h-40 rounded-xl p-8" />;
    case "callout": {
      const tone = toneOf(b.tone);
      const { icon: Icon, color, label } = TONES[tone];
      return (
        <aside className="docs-callout" data-callout={tone}>
          <span className={cn("docs-callout-icon", color)} role="img" aria-label={label}>
            <Icon className="size-[1.2em]" />
          </span>
          <div className="docs-callout-body">
            <p>
              <InlineMarkdown text={b.text} />
            </p>
          </div>
        </aside>
      );
    }
    default:
      return <code className="whitespace-pre-wrap">{source}</code>;
  }
}
