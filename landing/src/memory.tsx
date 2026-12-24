import { useEffect, useRef, useState, type ReactNode } from "react";
import { BEFORE, useFact } from "./fact";
import { cn } from "./lib/utils";
import { ToolLogo, type ToolId } from "./tool-logo";
import { H2, Icon, Petal, PETALS, reducedMotion, Said, useSeen, WRAP } from "./ui";

/* The tools, laid out like the mark: each tool is a circle, and the circles only
   overlap where Corpus sits between them. Two marks join six tools. */

const TOOLS: [ToolId, string][] = [
  ["claude", "Claude"],
  ["codex", "Codex"],
  ["cursor", "Cursor"],
  ["zai", "Z.ai"],
  ["deepseek", "DeepSeek"],
  ["grok", "Grok"],
];

function ToolLattice({ className }: { className?: string }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.5);
  const at = (i: number) => [24 + (i % 3) * 48, 24 + Math.floor(i / 3) * 48];
  return (
    <div ref={ref} className={cn("relative aspect-[3/2]", className)}>
      <svg viewBox="-0.3 -0.3 144.6 96.6" className="absolute inset-0 size-full" aria-hidden>
        <g fill="none" className="stroke-mist-600" strokeWidth="1.25">
          {TOOLS.map(([id], i) => (
            <circle key={id} cx={at(i)[0]} cy={at(i)[1]} r="24" vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        {[24, 72].map((x, n) => (
          <g key={x} transform={`translate(${x} 24)`} className="fill-white">
            <g
              className={cn(
                "transition duration-1000 ease-out-soft",
                seen ? "scale-100 rotate-0" : "scale-0 -rotate-45",
              )}
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                transitionDelay: `${n * 160}ms`,
              }}
            >
              {Object.values(PETALS).map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </g>
        ))}
      </svg>
      <ul>
        {TOOLS.map(([id, name], i) => (
          <li
            key={name}
            className={cn(
              "absolute flex w-1/3 -translate-x-1/2 items-center gap-2 text-[13.5px] text-mist-300 sm:gap-2.5 sm:text-[15px]",
              // Names sit on the outside, clear of the petals.
              i < 3 ? "-translate-y-[78%] flex-col-reverse" : "-translate-y-[22%] flex-col",
            )}
            style={{ left: `${(at(i)[0] / 144) * 100}%`, top: `${(at(i)[1] / 96) * 100}%` }}
          >
            <ToolLogo id={id} className="size-6 text-white sm:size-8" />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* One fact, saved from one tool on Monday, approved by a person, and recalled from
   another tool today. The visitor is the person: nothing reaches Codex until the
   draft is approved, by hand or on its own after a few seconds. */

const COMMAND = "claude mcp add --transport http acme-help https://acme-help.corpus.app/mcp";

function Step({
  when,
  where,
  logo,
  lit,
  children,
}: {
  when: string;
  where: string;
  logo: ReactNode;
  lit: boolean;
  children: ReactNode;
}) {
  return (
    <li className="relative border-t border-mist-700 pt-8 pb-12 lg:px-10 lg:pb-14 lg:first:pl-0 lg:last:pr-0 lg:not-first:border-l lg:not-first:border-l-mist-800">
      {/* The step's petal sits on the line, filled once the memory has reached it. */}
      <Petal
        fill={lit ? "full" : "none"}
        className={cn(
          "absolute -top-[14px] left-0 h-7 bg-ink transition-colors duration-500 lg:left-10",
          "lg:[li:first-child>&]:left-0",
          lit ? "text-white" : "text-mist-500",
        )}
      />
      <p className="text-[30px] leading-none font-semibold tracking-[-0.035em] sm:text-[36px]">
        {when}
      </p>
      <p className="mt-3 flex items-center gap-2 text-[15px] text-mist-400">
        {logo}
        {where}
      </p>
      <div className="mt-8 text-[17px] leading-[1.5]">{children}</div>
    </li>
  );
}

function Ask({ children }: { children: ReactNode }) {
  return <p className="border-l-2 border-mist-600 pl-4 text-pretty text-mist-300">{children}</p>;
}

function Timeline() {
  const { spoken } = useFact();
  const [ref, seen] = useSeen<HTMLOListElement>(0.5);
  const [approved, setApproved] = useState(false);
  const touched = useRef(false);

  useEffect(() => {
    if (!seen || touched.current) return;
    const t = window.setTimeout(() => setApproved(true), reducedMotion() ? 0 : 4200);
    return () => window.clearTimeout(t);
  }, [seen]);

  const decide = (yes: boolean) => {
    touched.current = true;
    setApproved(yes);
  };

  return (
    <ol ref={ref} className="grid lg:grid-cols-3">
      <Step
        when="Monday"
        where="Claude Code"
        logo={<ToolLogo id="claude" className="size-4" />}
        lit
      >
        <Ask>Remember this: {spoken}</Ask>
        <p className="mt-5">Saved to Customer help, Refunds.</p>
        <p className="mt-1 text-mist-400">As a draft. Someone on your team approves it.</p>
      </Step>
      <Step when="Also Monday" where="Your inbox" logo={<Icon name="inbox" />} lit={approved}>
        <div className="font-mono text-[13.5px] leading-[1.6]">
          <p className="text-mist-400 line-through decoration-mist-500">{BEFORE}</p>
          <p className="mt-1.5 text-white">
            <Said />
          </p>
        </div>
        <div className="mt-6 flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
          {approved ? (
            <>
              <span className="flex items-center gap-2">
                <Icon name="check" className="text-emerald-400" />
                Approved
              </span>
              <button
                type="button"
                onClick={() => decide(false)}
                className="rounded text-mist-400 underline decoration-mist-600 underline-offset-[3px] transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
              >
                Take it back
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => decide(true)}
              className="h-10 rounded-lg bg-white px-4 font-medium text-ink transition-colors hover:bg-mist-200 focus-visible:ring-4 focus-visible:ring-white/30 focus-visible:outline-none"
            >
              Approve the change
            </button>
          )}
        </div>
      </Step>
      <Step
        when="Today"
        where="Codex"
        logo={<ToolLogo id="codex" className="size-4" />}
        lit={approved}
      >
        <Ask>How long do refunds take?</Ask>
        <div aria-live="polite">
          <p className="mt-5 text-pretty">{approved ? <Said /> : BEFORE}</p>
          <p className="mt-1 text-mist-400">
            {approved
              ? "From Customer help, Refunds."
              : "Still the old answer, until someone approves the new one."}
          </p>
        </div>
      </Step>
    </ol>
  );
}

function CopyCommand() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the command is still there to select.
    }
  };
  return (
    <div className="flex items-start gap-4">
      <code className="min-w-0 flex-1 font-mono text-[13px] leading-[1.7] text-mist-200 [overflow-wrap:anywhere] sm:text-[14px]">
        {COMMAND}
      </code>
      <button
        type="button"
        onClick={copy}
        className="flex shrink-0 items-center gap-1.5 rounded text-[14px] text-mist-400 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
      >
        <Icon name={copied ? "check" : "copy"} />
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

const ROWS: [string, ReactNode][] = [
  ["Recall", "Agents answer from your library and cite the page they used."],
  ["Save", "They save decisions and fixes back as drafts your team approves."],
  ["One click", "No terminal or config file, so it works for everyone, not just engineers."],
  ["Or one line", <CopyCommand key="command" />],
];

export function Memory() {
  return (
    <section id="plugins" data-ink className="overflow-hidden bg-ink py-24 text-white sm:py-36">
      <div className={WRAP}>
        <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:items-center lg:gap-16">
          <div>
            <H2 className="text-[clamp(38px,5.6vw,84px)] leading-[0.97]">
              Plugins give every AI tool the same memory.
            </H2>
            <p className="mt-7 max-w-[540px] text-[17px] leading-[1.55] text-pretty text-mist-400 sm:text-[19px]">
              Install Corpus in Claude, Codex, Cursor, Z.ai, DeepSeek, or Grok. What one tool saves,
              every other tool can recall, so switching models never means starting over.
            </p>
          </div>
          <ToolLattice />
        </div>
        <div className="mt-24 sm:mt-32">
          <Timeline />
          <p className="text-[14px] text-mist-500">
            A walkthrough on sample data. No AI is being called.
          </p>
        </div>
        <dl className="mt-16 grid border-t border-mist-800 sm:mt-20 lg:grid-cols-2 lg:gap-x-16">
          {ROWS.map(([k, v]) => (
            <div
              key={k}
              className="grid content-start gap-1 border-b border-mist-800 py-6 sm:grid-cols-[130px_1fr] sm:gap-6"
            >
              <dt className="text-[16px] font-medium">{k}</dt>
              <dd className="text-[16px] leading-[1.5] text-pretty text-mist-400">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
