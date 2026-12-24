import { useEffect, useId, useState } from "react";
import { cn } from "./lib/utils";
import { ToolLogo, type ToolId } from "./tool-logo";
import { H2, Lead, Petal, reducedMotion, useSeen, WRAP } from "./ui";

/* Why the mark looks the way it does. Each AI tool keeps a memory of its own: four
   circles that touch and share nothing. Corpus is the fifth circle, laid over all of
   them, and what it shares with each is a petal. */

type Tool = {
  name: string;
  logo?: ToolId;
  alone: string;
  /** Remembers nothing on its own, so its circle is dashed. */
  blank?: boolean;
  place: string;
};

const TOOLS: Tool[] = [
  {
    name: "Claude",
    logo: "claude",
    alone: "Remembers you",
    place: "left-[5.5%] top-[11%] sm:left-[6.5%] sm:top-[11%]",
  },
  {
    name: "ChatGPT",
    logo: "codex",
    alone: "Remembers you",
    place: "right-[5.5%] top-[11%] sm:right-[6.5%] sm:top-[11%] items-end text-right",
  },
  {
    name: "A teammate’s Codex",
    logo: "codex",
    alone: "Remembers them",
    place: "left-[5.5%] bottom-[14%] sm:left-[6.5%] sm:bottom-[11%]",
  },
  {
    name: "DeepSeek",
    logo: "deepseek",
    alone: "Remembers nothing",
    blank: true,
    place: "right-[5.5%] bottom-[14%] sm:right-[6.5%] sm:bottom-[11%] items-end text-right",
  },
];

const OUTER = [
  [24, 24],
  [72, 24],
  [24, 72],
  [72, 72],
] as const;

function Diagram({ shared }: { shared: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div className="relative aspect-square">
      <svg viewBox="-0.5 -0.5 97 97" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <clipPath id={`tools-${id}`}>
            {OUTER.map(([cx, cy]) => (
              <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r="24" />
            ))}
          </clipPath>
        </defs>
        {/* The fifth circle grows from the middle. Clipped to the other four, it shows only what they share. */}
        <g clipPath={`url(#tools-${id})`}>
          <circle
            cx="48"
            cy="48"
            r="24"
            className={cn(
              "origin-center fill-ink transition-transform duration-1000 ease-out-soft",
              shared ? "scale-100" : "scale-0",
            )}
            style={{ transformBox: "view-box" }}
          />
        </g>
        <g fill="none" className="stroke-mist-400" strokeWidth="1.25">
          {OUTER.map(([cx, cy], i) => (
            <circle
              key={`${cx} ${cy}`}
              cx={cx}
              cy={cy}
              r="24"
              vectorEffect="non-scaling-stroke"
              strokeDasharray={TOOLS[i].blank && !shared ? "3 5" : undefined}
            />
          ))}
          <circle
            cx="48"
            cy="48"
            r="24"
            vectorEffect="non-scaling-stroke"
            className={cn(
              "origin-center stroke-ink transition duration-1000 ease-out-soft",
              shared ? "scale-100 opacity-100" : "scale-0 opacity-0",
            )}
            style={{ transformBox: "view-box" }}
          />
        </g>
      </svg>
      {TOOLS.map((t) => (
        <div key={t.name} className={cn("absolute flex w-[34%] flex-col sm:w-[30%]", t.place)}>
          {t.logo && <ToolLogo id={t.logo} className="size-5 sm:size-6" />}
          <p className="mt-2 text-[14px] leading-tight font-medium sm:text-[17px]">{t.name}</p>
          <p className="mt-1 text-[12.5px] leading-tight text-balance text-muted sm:text-[15px]">
            {shared ? "Knows what your team knows" : t.alone}
          </p>
        </div>
      ))}
      <p
        className={cn(
          "absolute top-1/2 left-1/2 w-[19%] -translate-x-1/2 -translate-y-1/2 text-center text-[13px] leading-tight font-semibold transition-opacity delay-300 duration-500 sm:text-[17px]",
          !shared && "opacity-0 delay-0",
        )}
      >
        Your library
      </p>
    </div>
  );
}

const PAINS: [string, string][] = [
  [
    "Personal",
    "Claude and ChatGPT remember one person. Your teammate’s AI doesn’t know what yours learned.",
  ],
  [
    "Locked in",
    "Switch to another AI, or to next year’s leader, and the memory stays with the old vendor.",
  ],
  [
    "Missing",
    "Open-weight models like DeepSeek and Qwen, and tools that store no user data, start every session blank.",
  ],
];

export function Overlap() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.55);
  const [shared, setShared] = useState(false);
  const [chosen, setChosen] = useState(false);

  // Shows the problem first, then the answer. Picking a side by hand stops that.
  useEffect(() => {
    if (!seen || chosen) return;
    const t = window.setTimeout(() => setShared(true), reducedMotion() ? 0 : 1400);
    return () => window.clearTimeout(t);
  }, [seen, chosen]);

  const pick = (v: boolean) => {
    setChosen(true);
    setShared(v);
  };

  return (
    <section className="py-24 sm:py-36">
      <div className={WRAP}>
        <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
          <div>
            <H2>The best AI tools remember you. That memory is locked inside one vendor.</H2>
            <Lead className="mt-6 max-w-[520px]">
              What you teach one AI mostly stays with you, inside that one product. Your teammates
              and your other AI tools start over.
            </Lead>
          </div>
          <div ref={ref} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Diagram shared={shared} />
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <div
                role="group"
                aria-label="Show the memory of each AI tool"
                className="inline-flex rounded-xl bg-canvas p-1 text-[15px]"
              >
                {[
                  [false, "On their own"],
                  [true, "With Corpus"],
                ].map(([v, label]) => (
                  <button
                    key={String(label)}
                    type="button"
                    aria-pressed={shared === v}
                    onClick={() => pick(v as boolean)}
                    className={cn(
                      "rounded-lg px-3.5 py-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none",
                      shared === v
                        ? "bg-white font-medium shadow-[0_0_0_1px_rgb(9_11_12/0.07),0_1px_2px_rgb(9_11_12/0.08)]"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[14.5px] text-muted" aria-live="polite">
                {shared
                  ? "One memory in the middle. Every tool overlaps with it."
                  : "Four memories, side by side. Nothing is shared."}
              </p>
            </div>
          </div>
          <dl className="divide-y self-end border-y">
            {PAINS.map(([head, body]) => (
              <div key={head} className="grid gap-1 py-4 sm:grid-cols-[120px_1fr] sm:gap-6">
                <dt className="text-[16px] font-medium">{head}</dt>
                <dd className="text-[16px] leading-[1.5] text-pretty text-muted">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
        <MemoryTable />
      </div>
    </section>
  );
}

type Has = "yes" | "part" | "no";
const HAS: Record<Has, { label: string; fill: "full" | "half" | "none" }> = {
  yes: { label: "Yes", fill: "full" },
  part: { label: "Partly", fill: "half" },
  no: { label: "No", fill: "none" },
};

function MemoryTable() {
  const cols = ["Remembers", "Shared with your team", "Any AI can use it"];
  const rows: { name: string; has: Has[]; us?: boolean }[] = [
    { name: "Claude", has: ["yes", "part", "no"] },
    { name: "ChatGPT", has: ["yes", "part", "no"] },
    { name: "Open‑weight models", has: ["no", "no", "no"] },
    { name: "Corpus", has: ["yes", "yes", "yes"], us: true },
  ];
  return (
    <figure className="mt-20 sm:mt-28">
      <table className="w-full table-fixed border-separate border-spacing-0 text-[14px] sm:text-[18px]">
        <thead>
          <tr className="text-left align-bottom text-[13px] text-muted *:border-b sm:text-[15px]">
            <th className="w-[31%] py-3 pr-2 font-normal sm:w-[34%]">Where memory lives</th>
            {cols.map((c) => (
              <th key={c} className="py-3 pr-2 leading-tight font-normal">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.name}
              className={cn(
                r.us
                  ? // The shadow covers the hairlines browsers leave between a dark row's cells.
                    "text-white *:bg-ink *:not-last:shadow-[1px_0_0_var(--color-ink)]"
                  : "*:border-b",
              )}
            >
              <th
                scope="row"
                className={cn(
                  "py-4 pr-2 text-left leading-tight sm:py-5",
                  r.us ? "pl-3 font-semibold sm:pl-5" : "font-medium",
                )}
              >
                {r.name}
              </th>
              {r.has.map((h, n) => (
                <td key={n} className="py-4 pr-2 sm:py-5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-2 sm:gap-3",
                      h === "no" && "text-mist-400",
                    )}
                  >
                    <Petal fill={HAS[h].fill} className="h-4 sm:h-[22px]" />
                    <span className={cn(h === "no" && "text-muted")}>{HAS[h].label}</span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="mt-4 max-w-[760px] text-[13px] leading-[1.5] text-pretty text-faint">
        Partly: shared projects on team plans, with memory kept to that project. Claude can import a
        one-time copy of ChatGPT memory; the two don’t stay in sync. Open-weight models means the
        model itself, through an API or on your own server.
      </figcaption>
    </figure>
  );
}
