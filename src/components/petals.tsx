// The Corpus mark's geometry, used to draw a project. The mark is one circle laid over four
// that touch, and each petal is what the middle circle shares with one of them. A petal is a
// page: filled means it's there, and an outline is a question no page answers yet. Counts and
// states are plain numbers and dots elsewhere. See docs/decisions/proposed-petals.md.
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
