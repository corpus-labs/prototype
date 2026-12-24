// The MDX blocks design system pages use, as readers see them: a Do or Don't, a preview, or a
// callout. The editor's cards and the published page both draw them here. The source is read,
// never run.
import * as React from "react";
import { CheckIcon, XIcon } from "lucide-react";

import { CodeFrame } from "@/components/code-frame";
import { Previews } from "@/components/charged-ui";
import { TONES } from "@/components/callout-tones";
import { InlineMarkdown } from "@/components/inline-markdown";
import { highlight } from "@/lib/highlight";
import { parseMdx } from "@/lib/mdx-lite";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { CalloutTone } from "@core/markdown/callouts";

/** The blocks Corpus knows. Anything else in angle brackets is shown as the text it is. */
export const MDX_BLOCK = /^<(Do|Dont|Callout|Preview)\b/;

type Code = { lang: string; text: string };

/** What a Do or Don't is, in the color it has everywhere. */
export function SideLabel({ good }: { good: boolean }) {
  const Icon = good ? CheckIcon : XIcon;
  return (
    <span
      className={cn(
        "mr-1.5 inline-flex shrink-0 items-baseline gap-1 font-medium",
        good ? "text-good" : "text-bad",
      )}
    >
      <Icon className="size-4 self-center" />
      {good ? "Do" : "Don’t"}
    </span>
  );
}

/** Code where a rendering would be, for an example whose point is the code itself. */
function CodeCanvas({ code }: { code: Code }) {
  const pieces = React.useMemo(() => highlight(code.text, code.lang), [code]);
  return (
    <pre className="code-colors grid min-h-36 content-center overflow-x-auto bg-muted/60 p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap">
      <code>
        {pieces.map((p, i) => (
          <span key={i} className={p.className || undefined}>
            {p.text}
          </span>
        ))}
      </code>
    </pre>
  );
}

/**
 * A Do or Don't around its words. It's a figure: the rendering on the system's own canvas, or
 * the code when there's nothing to render, over a green or red bar. With neither, it's a
 * ruled note.
 */
export function ExampleFrame({
  good,
  previews,
  code,
  tools,
  children,
}: {
  good: boolean;
  previews: Record<string, string>[];
  code?: Code;
  /** What the editor can do to it, in the corner. */
  tools?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { dark } = useStore();
  const picture = previews.length ? (
    <Previews list={previews} dark={dark} className="flex-1" />
  ) : (
    code && <CodeCanvas code={code} />
  );
  // The same elements either way, so an example can lose its picture while it's being edited.
  return (
    <figure
      data-side={good ? "do" : "dont"}
      data-picture={picture ? "" : undefined}
      className={cn(
        "group/side relative min-w-0",
        picture ? "grid content-start gap-3" : "border-l-2 py-0.5 pl-4",
        !picture && (good ? "border-good" : "border-bad"),
        !picture && tools && "pr-16",
      )}
    >
      {picture && (
        <div className="flex flex-col overflow-hidden rounded-lg">
          {picture}
          <div className={cn("h-0.5 shrink-0", good ? "bg-good" : "bg-bad")} />
        </div>
      )}
      <figcaption className={cn(picture && "text-sm leading-relaxed")}>{children}</figcaption>
      {tools}
    </figure>
  );
}

/** The code of an example that also has a rendering, behind a toggle. */
export function ExampleCode({ code }: { code: Code }) {
  return (
    <details className="group/code mt-2">
      <summary className="w-fit cursor-pointer list-none rounded-sm text-[13px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="group-open/code:hidden">Show code</span>
        <span className="hidden group-open/code:inline">Hide code</span>
      </summary>
      <CodeFrame code={code.text} language={code.lang} className="mt-2" />
    </details>
  );
}

/**
 * A Do and the Don't beside it. Their pictures are as tall as each other, so the words
 * under them start on the same line. Two that are only words stay one under the other.
 */
export function ExamplePair({
  figures,
  children,
}: {
  figures: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="@container">
      <div
        className={cn(
          "grid gap-x-6 gap-y-7",
          figures &&
            "@lg:grid-cols-2 *:row-span-2 *:self-start *:data-picture:grid-rows-subgrid *:data-picture:self-stretch",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Whether an example has a picture: something rendered, or code to look at. */
export const hasFigure = (source: string) => /<Preview\b|^\s*```/m.test(source);

/** What each tone the MDX dialect allows is called in Markdown. */
const TONE: Record<string, CalloutTone> = {
  info: "note",
  good: "tip",
  success: "tip",
  warn: "warning",
  danger: "caution",
  bad: "caution",
};
export const toneOf = (tone: string): CalloutTone =>
  TONE[tone] ?? (tone in TONES ? (tone as CalloutTone) : "note");

/** One block from its source. */
export function MdxBlock({ source }: { source: string }) {
  const { dark } = useStore();
  const b = parseMdx(source).find((x) => x.t !== "front");
  switch (b?.t) {
    case "do":
    case "dont": {
      const good = b.t === "do";
      return (
        <ExampleFrame good={good} previews={b.previews} code={b.code}>
          <SideLabel good={good} />
          {b.title && <span className="font-medium">{b.title}</span>}
          {b.text && (
            <span className="mt-0.5 block text-muted-foreground">
              <InlineMarkdown text={b.text} />
            </span>
          )}
          {b.code && b.previews.length > 0 && <ExampleCode code={b.code} />}
        </ExampleFrame>
      );
    }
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
