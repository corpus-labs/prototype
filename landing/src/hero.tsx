import { useEffect, useId, useRef, useState } from "react";
import { CONFIG, JOBS } from "./config";
import {
  BEFORE,
  FACT_PAGE,
  MAX_LENGTH,
  ORIGINAL,
  playOpening,
  resetSentence,
  setSentence,
  useFact,
  useReader,
} from "./fact";
import { cn } from "./lib/utils";
import { ToolLogo, type ToolId } from "./tool-logo";
import { Dot, Icon, PETALS, reducedMotion, WRAP, type Corner } from "./ui";
import { visit } from "./visit";
import { WaitlistForm } from "./waitlist";

const DEFAULT_LEAD =
  "Corpus is one memory that Claude, ChatGPT, Codex, and open-weight models all share, owned by your team. Your docs, help center, and support bot come from the same pages.";

/* The mark, alive -------------------------------------------------------------

   The star in the middle holds a page anyone can edit. The four petals are readers
   of that page. Type in the star and the words go out to all of them. */

type Reader = {
  at: Corner;
  name: string;
  tool?: ToolId;
  icon?: "chat" | "book";
  /** The section that shows this reader at work. */
  href: string;
};

const READERS: Reader[] = [
  { at: "tl", name: "Claude", tool: "claude", href: "#plugins" },
  { at: "tr", name: "Codex", tool: "codex", href: "#plugins" },
  { at: "br", name: "Help center", icon: "book", href: "#how" },
  { at: "bl", name: "Support bot", icon: "chat", href: "#support" },
];

/**
 * Where each petal's words sit. Phones crop the mark at both sides, so the words
 * move toward the middle there; from 640px up they sit at each petal's center.
 */
const SPOT: Record<Corner, string> = {
  tl: "left-[32%] top-[18.6%] sm:left-1/4 sm:top-1/4",
  tr: "left-[70.4%] top-[18.6%] sm:left-3/4 sm:top-1/4",
  br: "left-[70.4%] top-[81.4%] sm:left-3/4 sm:top-3/4",
  bl: "left-[32%] top-[81.4%] sm:left-1/4 sm:top-3/4",
};

/** Types the change that made the sample page: 5 to 7 days became 3 business days. */
function useOpening(stopped: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (stopped) done.current = true;
    if (done.current || reducedMotion()) return;
    // The two sentences share their start and end. Only the middle is retyped.
    let a = 0;
    while (BEFORE[a] === ORIGINAL[a]) a++;
    let b = 0;
    while (BEFORE.at(-1 - b) === ORIGINAL.at(-1 - b)) b++;
    const start = BEFORE.slice(0, a);
    const end = BEFORE.slice(BEFORE.length - b);
    const from = BEFORE.slice(a, BEFORE.length - b);
    const to = ORIGINAL.slice(a, ORIGINAL.length - b);
    const frames = [
      ...Array.from(from, (_, i) => start + from.slice(0, from.length - 1 - i) + end),
      ...Array.from(to, (_, i) => start + to.slice(0, i + 1) + end),
    ];
    playOpening(BEFORE);
    let i = 0;
    let timer = window.setTimeout(function type() {
      if (i === frames.length - 1) {
        done.current = true;
        resetSentence();
        return;
      }
      playOpening(frames[i]);
      i += 1;
      timer = window.setTimeout(type, i === from.length ? 260 : 85);
    }, 1500);
    return () => {
      window.clearTimeout(timer);
      // Taken over mid-sentence: leave the page as it was saved.
      if (!done.current) resetSentence();
    };
  }, [stopped]);
}

function PetalText({ reader }: { reader: Reader }) {
  const { spoken } = useFact();
  useReader();
  return (
    <a
      href={reader.href}
      className={cn(
        "absolute w-[25.5%] -translate-x-1/2 -translate-y-1/2 animate-appear rounded-lg text-white outline-none [animation-delay:0.6s] focus-visible:ring-2 focus-visible:ring-white/70 sm:w-[27.5%]",
        SPOT[reader.at],
      )}
    >
      <span className="flex items-center gap-[0.5em] text-[max(11px,1.75cqw)] font-medium text-mist-300">
        {reader.tool ? (
          <ToolLogo id={reader.tool} className="size-[1.15em]" />
        ) : (
          <Icon name={reader.icon ?? "book"} className="size-[1.15em]" />
        )}
        {reader.name}
      </span>
      <span className="mt-[0.35em] block text-[max(12px,2.25cqw)] leading-[1.25] tracking-[-0.01em] text-pretty [overflow-wrap:anywhere]">
        {spoken}
      </span>
    </a>
  );
}

function LiveMark({ className }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { sentence, spoken, edited } = useFact();
  const [touched, setTouched] = useState(false);
  const [rings, setRings] = useState<number[]>([]);
  const last = useRef({ text: spoken, at: 0, n: 0 });
  useOpening(touched);

  // Each change sends one ring out through the petals, at most one every 140ms.
  useEffect(() => {
    if (last.current.text === spoken) return;
    last.current.text = spoken;
    const now = performance.now();
    if (now - last.current.at < 140 || reducedMotion()) return;
    last.current.at = now;
    last.current.n += 1;
    const n = last.current.n;
    setRings((r) => [...r.slice(-6), n]);
  }, [spoken]);

  return (
    <figure className={cn("@container relative aspect-square", className)}>
      <figcaption className="sr-only">
        One page, read by four readers. Edit the sentence in the middle, and Claude, Codex, the
        support bot, and the help center repeat it.
      </figcaption>
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          <clipPath id={`petals-${id}`}>
            {Object.values(PETALS).map((d) => (
              <path key={d} d={d} />
            ))}
          </clipPath>
          <radialGradient id={`ring-${id}`}>
            <stop offset="55%" stopColor="#fff" stopOpacity="0" />
            <stop offset="86%" stopColor="#fff" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* The circles the mark is cut from, running past it as construction lines. */}
        <g fill="none" className="animate-appear stroke-mist-300/80" strokeWidth="1">
          {[
            [0, 0],
            [48, 0],
            [0, 48],
            [48, 48],
            [-24, 24],
            [-48, 0],
            [-48, 48],
          ].map(([cx, cy]) => (
            <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r="24" vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <g className="origin-center animate-bloom fill-ink">
          {Object.values(PETALS).map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g clipPath={`url(#petals-${id})`}>
          {rings.map((n) => (
            <circle
              key={n}
              cx="24"
              cy="24"
              r="24"
              fill={`url(#ring-${id})`}
              className="origin-center animate-ripple"
              onAnimationEnd={() => setRings((r) => r.filter((x) => x !== n))}
            />
          ))}
        </g>
      </svg>

      {READERS.map((r) => (
        <PetalText key={r.at} reader={r} />
      ))}

      <div className="absolute top-1/2 left-1/2 grid w-[42%] -translate-x-1/2 -translate-y-1/2 justify-items-center gap-[1.2cqw] text-center sm:w-[39%]">
        <span className="font-mono text-[max(10.5px,1.5cqw)] text-faint">{FACT_PAGE}</span>
        <div className="grid w-full text-[max(20px,3.7cqw)] leading-[1.08] font-semibold tracking-[-0.03em]">
          {/* Sizes the field to its text, and carries the caret that says it can be typed in. */}
          <span
            aria-hidden
            className="pointer-events-none [grid-area:1/1] whitespace-pre-wrap text-transparent [overflow-wrap:anywhere]"
          >
            {sentence}
            <span
              className={cn(
                "ml-[0.06em] inline-block h-[0.95em] w-[0.07em] translate-y-[0.14em] bg-ink",
                touched ? "invisible" : "animate-caret",
              )}
            />
          </span>
          <textarea
            value={sentence}
            maxLength={MAX_LENGTH}
            rows={1}
            spellCheck={false}
            aria-label="Edit this sentence of the Refunds page"
            onFocus={() => setTouched(true)}
            onBlur={(e) => {
              if (!e.target.value.trim()) resetSentence();
              setTouched(false);
            }}
            onChange={(e) => setSentence(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
            }}
            className="block size-full resize-none overflow-hidden bg-transparent text-center [overflow-wrap:anywhere] outline-none [grid-area:1/1]"
          />
        </div>
        <p className="text-[max(12px,1.75cqw)] leading-snug text-muted">
          {edited ? (
            <button
              type="button"
              onClick={resetSentence}
              className="rounded underline decoration-mist-400 underline-offset-[3px] hover:decoration-ink focus-visible:ring-2 focus-visible:ring-mist-400 focus-visible:outline-none"
            >
              Put it back
            </button>
          ) : (
            "Type here. Every reader changes."
          )}
        </p>
      </div>
    </figure>
  );
}

export function Hero() {
  return (
    // Runs up under the header, which is clear until the page scrolls.
    <section id="top" className="relative isolate -mt-16 overflow-hidden bg-canvas pt-16">
      <div
        className={cn(
          WRAP,
          "relative lg:grid lg:min-h-[clamp(620px,calc(100svh-4rem),900px)] lg:grid-cols-[minmax(0,41%)_1fr] lg:items-center lg:gap-x-7 xl:gap-x-0",
        )}
      >
        <div className="relative z-10 pt-12 sm:pt-16 lg:py-12">
          <Dot tone="good" className="text-[14.5px] text-muted">
            Private beta opens {CONFIG.betaOpens}
          </Dot>
          <h1 className="mt-5 text-[clamp(43px,4.75vw,72px)] leading-[0.98] font-semibold tracking-[-0.05em]">
            <span className="block text-balance">Own what your company knows.</span>
            <span className="block text-balance">Use it with any AI.</span>
          </h1>
          <p className="mt-6 max-w-[500px] text-[17px] leading-[1.55] text-pretty text-muted sm:text-[19px]">
            {visit.job ? JOBS[visit.job].lead : DEFAULT_LEAD}
          </p>
          <WaitlistForm id="hero" className="mt-8 max-w-[480px]" />
        </div>
        <div className="relative mt-14 h-[150vw] sm:h-auto lg:mt-0 lg:h-full">
          {/* Past 1440px the mark moves out into the margin, so the headline keeps clear of it. */}
          <LiveMark className="absolute top-0 left-1/2 w-[150vw] -translate-x-1/2 sm:relative sm:mx-auto sm:mb-16 sm:w-full sm:max-w-[680px] lg:absolute lg:top-1/2 lg:right-[calc(-1*clamp(0px,(100vw-1440px)*0.35,160px))] lg:left-auto lg:m-0 lg:w-[min(100%,calc(100svh-6rem))] lg:max-w-none lg:translate-x-0 lg:-translate-y-1/2 xl:w-[min(56vw,calc(100svh-6rem),840px)]" />
        </div>
      </div>
    </section>
  );
}
