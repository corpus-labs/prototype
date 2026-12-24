import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFact, useReader } from "./fact";
import { cn } from "./lib/utils";

// The Corpus mark and wordmark, copied from the product (src/components/corpus-logo.tsx).
const MARK =
  "M0 24C0 10.7501 10.7501 0 24 0C24 13.2499 13.2499 24 0 24Z" +
  "M0 24C0 37.2499 10.7501 48 24 48C24 34.7501 13.2499 24 0 24Z" +
  "M48 24C48 10.7501 37.2499 0 24 0C24 13.2499 34.7501 24 48 24Z" +
  "M48 24C48 37.2499 37.2499 48 24 48C24 34.7501 34.7501 24 48 24Z";

const WORDMARK =
  "M75.856 41.768C72.752 41.768 70.016 41.064 67.648 39.656C65.28 38.216 63.424 36.184 62.08 33.56C60.736 30.904 60.064 27.72 60.064 24.008C60.064 20.36 60.72 17.208 62.032 14.552C63.344 11.864 65.184 9.8 67.552 8.36C69.92 6.888 72.704 6.152 75.904 6.152C80.256 6.152 83.632 7.24 86.032 9.416C88.432 11.56 90 14.568 90.736 18.44L84.208 18.776C83.792 16.536 82.896 14.776 81.52 13.496C80.144 12.216 78.272 11.576 75.904 11.576C73.984 11.576 72.32 12.088 70.912 13.112C69.504 14.136 68.416 15.576 67.648 17.432C66.88 19.288 66.496 21.48 66.496 24.008C66.496 26.568 66.88 28.776 67.648 30.632C68.448 32.456 69.552 33.864 70.96 34.856C72.368 35.848 74 36.344 75.856 36.344C78.384 36.344 80.336 35.656 81.712 34.28C83.12 32.872 84.016 30.952 84.4 28.52L90.928 28.856C90.48 31.512 89.616 33.816 88.336 35.768C87.056 37.688 85.36 39.176 83.248 40.232C81.168 41.256 78.704 41.768 75.856 41.768Z" +
  "M104.409 41.576C101.881 41.576 99.6565 41.032 97.7365 39.944C95.8485 38.824 94.3765 37.256 93.3205 35.24C92.2965 33.224 91.7845 30.872 91.7845 28.184C91.7845 25.464 92.2965 23.112 93.3205 21.128C94.3765 19.112 95.8485 17.56 97.7365 16.472C99.6565 15.352 101.881 14.792 104.409 14.792C106.937 14.792 109.145 15.352 111.033 16.472C112.921 17.56 114.377 19.112 115.401 21.128C116.457 23.112 116.985 25.464 116.985 28.184C116.985 30.872 116.457 33.224 115.401 35.24C114.377 37.256 112.921 38.824 111.033 39.944C109.145 41.032 106.937 41.576 104.409 41.576ZM104.409 36.584C106.393 36.584 107.913 35.848 108.969 34.376C110.057 32.904 110.601 30.84 110.601 28.184C110.601 25.56 110.057 23.512 108.969 22.04C107.913 20.536 106.393 19.784 104.409 19.784C102.424 19.784 100.889 20.536 99.8005 22.04C98.7125 23.512 98.1685 25.56 98.1685 28.184C98.1685 30.84 98.7125 32.904 99.8005 34.376C100.889 35.848 102.424 36.584 104.409 36.584Z" +
  "M119.326 41V15.368H125.086L125.326 22.472L124.798 22.376C125.182 19.912 125.902 18.136 126.958 17.048C128.046 15.928 129.518 15.368 131.374 15.368H133.726V20.648H131.326C130.014 20.648 128.926 20.84 128.062 21.224C127.198 21.608 126.542 22.216 126.094 23.048C125.678 23.848 125.47 24.904 125.47 26.216V41H119.326Z" +
  "M135.019 48.2V15.368H140.923L141.067 20.84L140.443 20.552C141.083 18.664 142.123 17.24 143.563 16.28C145.035 15.288 146.747 14.792 148.699 14.792C151.131 14.792 153.147 15.4 154.747 16.616C156.379 17.832 157.595 19.448 158.395 21.464C159.195 23.48 159.595 25.72 159.595 28.184C159.595 30.648 159.179 32.888 158.347 34.904C157.547 36.92 156.331 38.536 154.699 39.752C153.099 40.968 151.083 41.576 148.651 41.576C147.371 41.576 146.171 41.352 145.051 40.904C143.963 40.456 143.019 39.816 142.219 38.984C141.451 38.152 140.907 37.176 140.587 36.056L141.163 35.576V48.2H135.019ZM147.211 36.584C149.067 36.584 150.523 35.848 151.579 34.376C152.667 32.872 153.211 30.808 153.211 28.184C153.211 25.56 152.667 23.512 151.579 22.04C150.523 20.536 149.067 19.784 147.211 19.784C145.963 19.784 144.891 20.104 143.995 20.744C143.099 21.352 142.395 22.28 141.883 23.528C141.403 24.776 141.163 26.328 141.163 28.184C141.163 30.04 141.403 31.592 141.883 32.84C142.363 34.088 143.051 35.032 143.947 35.672C144.875 36.28 145.963 36.584 147.211 36.584Z" +
  "M170.411 41.576C167.819 41.576 165.755 40.728 164.219 39.032C162.715 37.304 161.963 34.92 161.963 31.88V15.368H168.107V30.344C168.107 32.488 168.459 34.072 169.163 35.096C169.899 36.088 171.003 36.584 172.475 36.584C174.139 36.584 175.419 36.04 176.315 34.952C177.243 33.832 177.707 32.216 177.707 30.104V15.368H183.851V41H178.235L178.091 33.944L178.859 34.184C178.475 36.616 177.563 38.456 176.123 39.704C174.683 40.952 172.779 41.576 170.411 41.576Z" +
  "M198.151 41.576C195.623 41.576 193.495 41.208 191.767 40.472C190.071 39.736 188.759 38.712 187.831 37.4C186.903 36.088 186.375 34.6 186.247 32.936L192.535 32.648C192.759 33.992 193.319 35.032 194.215 35.768C195.111 36.504 196.439 36.872 198.199 36.872C199.639 36.872 200.759 36.648 201.559 36.2C202.391 35.72 202.807 34.984 202.807 33.992C202.807 33.416 202.663 32.936 202.375 32.552C202.087 32.168 201.543 31.832 200.743 31.544C199.943 31.256 198.759 30.968 197.191 30.68C194.567 30.232 192.503 29.688 190.999 29.048C189.495 28.376 188.423 27.544 187.783 26.552C187.175 25.56 186.871 24.328 186.871 22.856C186.871 20.456 187.783 18.52 189.607 17.048C191.463 15.544 194.167 14.792 197.719 14.792C200.023 14.792 201.959 15.176 203.527 15.944C205.095 16.68 206.311 17.704 207.175 19.016C208.071 20.296 208.631 21.768 208.855 23.432L202.663 23.72C202.503 22.856 202.215 22.104 201.799 21.464C201.383 20.824 200.823 20.344 200.119 20.024C199.415 19.672 198.583 19.496 197.623 19.496C196.183 19.496 195.095 19.784 194.359 20.36C193.623 20.936 193.255 21.704 193.255 22.664C193.255 23.336 193.415 23.896 193.735 24.344C194.087 24.792 194.647 25.16 195.415 25.448C196.183 25.704 197.207 25.944 198.487 26.168C201.175 26.584 203.287 27.128 204.823 27.8C206.391 28.44 207.495 29.272 208.135 30.296C208.807 31.288 209.143 32.488 209.143 33.896C209.143 35.528 208.679 36.92 207.751 38.072C206.855 39.224 205.575 40.104 203.911 40.712C202.279 41.288 200.359 41.576 198.151 41.576Z";

export function CorpusMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" className={cn("shrink-0", className)} aria-hidden>
      <path fillRule="evenodd" d={MARK} />
    </svg>
  );
}

export function CorpusLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 212 49"
      fill="currentColor"
      className={cn("w-auto shrink-0", className)}
      role="img"
      aria-label="Corpus"
    >
      <path fillRule="evenodd" d={MARK} />
      <path d={WORDMARK} />
    </svg>
  );
}

const DOT = {
  good: "bg-good",
  warn: "bg-warn",
  bad: "bg-bad",
  off: "bg-mist-300",
} as const;

/** The product's status dot: a small circle, then the words. */
export function Dot({
  tone,
  children,
  className,
}: {
  tone: keyof typeof DOT;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      {/* The words set the baseline; the dot centers beside them. */}
      <span className={cn("size-2 shrink-0 self-center rounded-full", DOT[tone])} />
      {children}
    </span>
  );
}

/** The page's column. Wide, so sections can be composed instead of stacked. */
export const WRAP = "mx-auto w-full max-w-[1440px] px-5 sm:px-10";

export const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-ink font-medium text-white transition-colors hover:bg-mist-800 focus-visible:ring-4 focus-visible:ring-mist-300 focus-visible:outline-none disabled:bg-mist-300 disabled:text-mist-600";

export function H2({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2
      className={cn(
        "text-[clamp(36px,4.9vw,68px)] leading-[0.99] font-semibold tracking-[-0.045em] text-balance",
        className,
      )}
    >
      {children}
    </h2>
  );
}

export function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn("text-[17px] leading-[1.55] text-pretty text-muted sm:text-[19px]", className)}
    >
      {children}
    </p>
  );
}

/* The mark's geometry --------------------------------------------------------

   The mark is one circle laid over four others that touch but don't overlap. Each
   petal is what the middle circle shares with one of them, and the star is the part
   that belongs to the middle circle alone. The page draws everything from that. */

export type Corner = "tl" | "tr" | "br" | "bl";

/** One petal each, on the mark's 48-unit grid. */
export const PETALS: Record<Corner, string> = {
  tl: "M0 24A24 24 0 0 1 24 0A24 24 0 0 1 0 24Z",
  tr: "M24 0A24 24 0 0 1 48 24A24 24 0 0 1 24 0Z",
  br: "M48 24A24 24 0 0 1 24 48A24 24 0 0 1 48 24Z",
  bl: "M24 48A24 24 0 0 1 0 24A24 24 0 0 1 24 48Z",
};

const CORNERS: Corner[] = ["tl", "tr", "br", "bl"];

/** The mark with only some petals filled in: which of the four a thing is about. */
export function PartMark({ on, className }: { on: Corner[]; className?: string }) {
  return (
    <svg viewBox="-1 -1 50 50" className={cn("shrink-0", className)} aria-hidden>
      {CORNERS.map((c) => (
        <path
          key={c}
          d={PETALS[c]}
          fill="currentColor"
          className={cn("transition-opacity duration-300", !on.includes(c) && "opacity-[0.16]")}
        />
      ))}
    </svg>
  );
}

/** A single upright petal, the page's yes, partly, and no. */
export function Petal({
  fill = "full",
  className,
}: {
  fill?: "full" | "half" | "none";
  className?: string;
}) {
  // Two arcs of radius 12 meeting at the top and bottom, like the mark's petals.
  const lens = "M5 1A12 12 0 0 1 5 17.97A12 12 0 0 1 5 1Z";
  return (
    <svg viewBox="0 0 10 19" className={cn("h-[18px] w-auto shrink-0", className)} aria-hidden>
      <path d={lens} fill="none" stroke="currentColor" strokeWidth="1.1" />
      {fill === "full" && <path d={lens} fill="currentColor" />}
      {fill === "half" && <path d="M5 1A12 12 0 0 0 5 17.97Z" fill="currentColor" />}
    </svg>
  );
}

/** The visitor's sentence, as one more reader repeats it. */
export function Said({ className }: { className?: string }) {
  const { spoken } = useFact();
  useReader();
  return <span className={cn("said", className)}>{spoken}</span>;
}

/* Icons ---------------------------------------------------------------------- */

const ICONS = {
  chat: ["M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5z"],
  book: [
    "M12 7v14",
    "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
  ],
  inbox: [
    "M22 12h-6l-2 3h-4l-2-3H2",
    "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
  ],
  file: ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z", "M14 2v4a2 2 0 0 0 2 2h4"],
  folder: [
    "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z",
  ],
  download: ["M12 3v12", "m7 10 5 5 5-5", "M4 20h16"],
  copy: [
    "M8 10a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z",
    "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  ],
  check: ["M20 6 9 17l-5-5"],
  plus: ["M12 5v14", "M5 12h14"],
} as const;

export function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-4 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICONS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/* Hooks ----------------------------------------------------------------------- */

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True once `ref` has been on screen, and stays true. */
export function useSeen<T extends Element>(amount = 0.4) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setSeen(true);
      },
      { threshold: amount },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [amount, seen]);
  return [ref, seen] as const;
}
