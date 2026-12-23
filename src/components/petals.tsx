// The Corpus mark's geometry, used as the app's own signs. The mark is one circle laid over
// four that touch, and each petal is what the middle circle shares with one of them. Here one
// petal is one thing: a page, a question somebody asked, or a reader. Filled means it's there:
// the page exists, the question got an answer, the reader has the latest words. An outline
// means it isn't yet. See docs/decisions/proposed-petals.md.
import * as React from "react";

import type { ProjectKind } from "@/data/workspace";
import { cn } from "@/lib/utils";

export type Corner = "tl" | "tr" | "br" | "bl";

/** The mark's four petals on its 48-unit grid, clockwise from the top left. */
const PETALS: Record<Corner, string> = {
  tl: "M0 24A24 24 0 0 1 24 0A24 24 0 0 1 0 24Z",
  tr: "M24 0A24 24 0 0 1 48 24A24 24 0 0 1 24 0Z",
  br: "M48 24A24 24 0 0 1 24 48A24 24 0 0 1 48 24Z",
  bl: "M24 48A24 24 0 0 1 0 24A24 24 0 0 1 24 48Z",
};
const CORNERS: Corner[] = ["tl", "tr", "br", "bl"];

/** The mark with only some petals lit: which of its four parts a thing is about. */
export function PartMark({ on, className }: { on: Corner[]; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-4 shrink-0", className)} aria-hidden>
      {CORNERS.map((c) => (
        <path
          key={c}
          d={PETALS[c]}
          fill="currentColor"
          className={cn(!on.includes(c) && "opacity-20")}
        />
      ))}
    </svg>
  );
}

/** Each kind of project is one petal of the mark, the same one the landing page gives it. */
export const KIND_PETAL: Record<ProjectKind, Corner> = {
  "design-system": "tr",
  docs: "br",
  "help-center": "bl",
};

export function KindMark({ kind, className }: { kind: ProjectKind; className?: string }) {
  return <PartMark on={[KIND_PETAL[kind]]} className={className} />;
}

/**
 * A page with four parts, as one mark: a petal for each part, clockwise from the top left.
 * A page that has all four is the whole Corpus mark, and a gap in it is a gap in the page.
 */
export function PageMark({ has, className }: { has: boolean[]; className?: string }) {
  return (
    <svg viewBox="-1 -1 50 50" className={cn("size-5 shrink-0", className)} aria-hidden>
      {CORNERS.map((c, i) => (
        <path
          key={c}
          d={PETALS[c]}
          fill={has[i] ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** An upright petal: two arcs meeting at the top and bottom, in the mark's proportions. */
const LENS = "M5 1A12 12 0 0 1 5 17.97A12 12 0 0 1 5 1Z";

export type PetalState = "full" | "half" | "none";

/** One petal: filled for there, half for partly, an outline for not yet. */
export function Petal({
  state,
  className,
  delay = 0,
}: {
  state: PetalState;
  className?: string;
  /** Milliseconds before it fills, so a row of petals can fill one after another. */
  delay?: number;
}) {
  return (
    <svg viewBox="0 0 10 19" className={cn("h-4 w-auto shrink-0", className)} aria-hidden>
      <path d={LENS} fill="none" stroke="currentColor" strokeWidth="1.2" />
      {state === "half" ? (
        <path d="M5 1A12 12 0 0 0 5 17.97Z" fill="currentColor" />
      ) : (
        <path
          d={LENS}
          fill="currentColor"
          className={cn("petal-fill", state === "none" && "opacity-0")}
          style={{ transitionDelay: `${state === "none" ? 0 : delay}ms` }}
        />
      )}
    </svg>
  );
}

/** Tallies past this many petals stop growing. The number beside them still says how many. */
const MOST = 40;

/**
 * How often something was asked, as a tally: one petal each time, in fives so it can be
 * counted. Outlines are askers who got no answer. They fill one by one when it gets one.
 */
export function Tally({
  count,
  answered,
  className,
}: {
  count: number;
  answered: boolean;
  className?: string;
}) {
  const n = Math.min(count, MOST);
  const x = (i: number) => i * 11 + Math.floor(i / 5) * 7;
  return (
    <svg
      viewBox={`0 0 ${x(n - 1) + 8} 19`}
      className={cn("h-3.5 w-auto shrink-0", className)}
      aria-hidden
    >
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${x(i) - 1} 0)`}>
          <path d={LENS} fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path
            d={LENS}
            fill="currentColor"
            className={cn("petal-fill", !answered && "opacity-0")}
            style={{ transitionDelay: answered ? `${i * 38}ms` : "0ms" }}
          />
        </g>
      ))}
    </svg>
  );
}

export type MapItem = {
  id: string;
  label: string;
  route: string;
  /** Pages are filled. A question no page answers yet is an outline. */
  state: "full" | "none";
};

/**
 * A project drawn as its pages. Every petal is one page, four to a mark, so a project grows
 * a mark at a time and no two look alike. Outlines are questions with no page to answer them.
 *
 * It repeats the links beside it, so it stays out of the tab order and out of screen readers.
 */
export function PetalMap({
  items,
  marks = 3,
  lit,
  onLit,
  current,
  className,
  style,
}: {
  items: MapItem[];
  /** Marks in a row before the next one starts. */
  marks?: number;
  /** The petal picked out right now, usually the one being pointed at. */
  lit?: string | null;
  onLit?: (id: string | null) => void;
  /** The page being read. Its petal stays dark and the rest step back. */
  current?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const total = Math.max(1, Math.ceil(items.length / 4));
  const cols = Math.min(marks, total);
  const rows = Math.ceil(total / cols);
  const focus = lit ?? current ?? null;
  return (
    <svg
      viewBox={`-1 -1 ${cols * 48 + 2} ${rows * 48 + 2}`}
      className={cn("block h-auto", className)}
      style={style}
      aria-hidden
      onMouseLeave={onLit && (() => onLit(null))}
    >
      {Array.from({ length: total * 4 }, (_, i) => {
        const corner = CORNERS[i % 4];
        const mark = Math.floor(i / 4);
        const at = `translate(${(mark % cols) * 48} ${Math.floor(mark / cols) * 48})`;
        const item = items[i];
        // Room left in the last mark, barely there, so the circle still reads.
        if (!item)
          return (
            <g key={i} transform={at}>
              <path d={PETALS[corner]} fill="currentColor" className="opacity-[0.07]" />
            </g>
          );
        const on = focus === item.id;
        return (
          <a
            key={item.id}
            href={`#${item.route}`}
            tabIndex={-1}
            onMouseEnter={onLit && (() => onLit(item.id))}
            className={cn(
              "transition-opacity duration-200",
              focus && !on && (current && !lit ? "opacity-25" : "opacity-30"),
            )}
          >
            <g transform={at}>
              {/* The whole cell takes the pointer, not only the petal in it. */}
              <rect
                x={corner === "tl" || corner === "bl" ? 0 : 24}
                y={corner === "tl" || corner === "tr" ? 0 : 24}
                width="24"
                height="24"
                fill="transparent"
              />
              <path
                d={PETALS[corner]}
                className="petal-bloom"
                style={{ animationDelay: `${i * 22}ms` }}
                {...(item.state === "full"
                  ? { fill: "currentColor" }
                  : {
                      fill: "none",
                      stroke: "currentColor",
                      strokeWidth: 1.25,
                      vectorEffect: "non-scaling-stroke",
                    })}
              />
            </g>
            <title>{item.label}</title>
          </a>
        );
      })}
    </svg>
  );
}

/** Which item of a map and the list beside it is picked out, whichever one is pointed at. */
export function useLit() {
  const [lit, setLit] = React.useState<string | null>(null);
  const props = (id: string) => ({
    onMouseEnter: () => setLit(id),
    onMouseLeave: () => setLit(null),
    onFocus: () => setLit(id),
    onBlur: () => setLit(null),
  });
  return { lit, setLit, props };
}
