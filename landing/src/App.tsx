import { useEffect, useState } from "react";
import { CONFIG } from "./config";
import { useFact, useReaderCount } from "./fact";
import { Hero } from "./hero";
import { Jobs } from "./jobs";
import { Lattice } from "./lattice";
import { cn } from "./lib/utils";
import { Memory } from "./memory";
import { Overlap } from "./overlap";
import { Own } from "./own";
import { Pricing } from "./pricing";
import { SameWords } from "./split-view";
import { Support } from "./support";
import { BUTTON, CorpusLogo, H2, Icon, WRAP } from "./ui";
import { PreviewNotice, WaitlistForm } from "./waitlist";

/** Header links and the CTA jump to a section; the CTA also focuses the first email field. */
function joinNow() {
  const input = document.getElementById("email-hero") ?? document.getElementById("email-final");
  input?.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => (input as HTMLInputElement | null)?.focus({ preventScroll: true }), 400);
}

const LINKS = [
  ["#how", "How it works"],
  ["#plugins", "Plugins"],
  ["#pricing", "Pricing"],
  ["#faq", "FAQ"],
] as const;

/** Clear over the hero, then a bar that turns dark while a dark section is under it. */
function useHeaderTone() {
  const [tone, setTone] = useState<"clear" | "light" | "ink">("clear");
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const ink = [...document.querySelectorAll("[data-ink]")].some((el) => {
        const box = el.getBoundingClientRect();
        return box.top <= 32 && box.bottom > 32;
      });
      setTone(ink ? "ink" : window.scrollY > 8 ? "light" : "clear");
    };
    const on = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  return tone;
}

function Header() {
  const tone = useHeaderTone();
  const ink = tone === "ink";
  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b transition-colors duration-300",
        tone === "clear" && "border-transparent",
        tone === "light" && "border-line bg-white/85 backdrop-blur-md",
        ink && "border-mist-800 bg-ink/85 text-white backdrop-blur-md",
      )}
    >
      <div className={cn(WRAP, "flex h-16 items-center justify-between")}>
        <a href="#top" aria-label="Corpus, back to top" className="rounded-md">
          <CorpusLogo className="h-[22px]" />
        </a>
        <nav aria-label="Sections" className="flex items-center gap-1 text-[14.5px]">
          {LINKS.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className={cn(
                "hidden rounded-md px-3 py-2 transition-colors md:block",
                ink ? "text-mist-400 hover:text-white" : "text-muted hover:text-ink",
              )}
            >
              {label}
            </a>
          ))}
          <button
            type="button"
            onClick={joinNow}
            className={cn(
              BUTTON,
              "ml-2 rounded-lg px-3.5 py-2",
              ink && "bg-white text-ink hover:bg-mist-200 focus-visible:ring-white/30",
            )}
          >
            Join the waitlist
          </button>
        </nav>
      </div>
    </header>
  );
}

const QUESTIONS: [string, string][] = [
  [
    "When can I use it?",
    `The private beta opens in ${CONFIG.betaOpens} for teams on the waitlist, and Corpus launches in ${CONFIG.launches}. The waitlist hears first, by email.`,
  ],
  [
    "How is this different from ChatGPT or Claude memory?",
    "Their memory belongs to one person, inside one product. Corpus memory belongs to your team, works in every AI tool you connect, and stays as Markdown files you can read and edit. Claude and ChatGPT keep their own memory alongside it.",
  ],
  [
    "Where does my content live?",
    "In Markdown files you own: in your own git repository on your server, or in Corpus cloud. Moving between the two means copying a folder.",
  ],
  [
    "Which AI tools does it work with?",
    "Plugins for Claude, Codex, Cursor, Z.ai, DeepSeek, and Grok install in one click. ChatGPT and any other tool that speaks MCP or reads llms.txt work too. Drafting and the support bot run on your own key with Anthropic, OpenAI, Z.ai, DeepSeek, OpenRouter, or a local model.",
  ],
  [
    "Why a one-time price?",
    "When you self-host, you bring the server and the AI key, so there’s nothing for Corpus to bill you for each month. Pay once, and the version you bought keeps working. If we host it for you, that’s $7 a month, since we run the server.",
  ],
  [
    "Do I need Drupal, WordPress, Notion, or Figma?",
    "No. Corpus stands on its own. Plugins for WordPress and Drupal, imports from Notion, and syncing design tokens from Figma are planned after launch.",
  ],
];

function Faq() {
  return (
    <section id="faq" className="py-24 sm:py-36">
      <div
        className={cn(
          WRAP,
          "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-20",
        )}
      >
        <H2 className="lg:sticky lg:top-28">Questions</H2>
        <div className="divide-y border-y">
          {QUESTIONS.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-6 text-[19px] leading-snug font-medium tracking-[-0.015em] outline-none focus-visible:ring-4 focus-visible:ring-mist-200 sm:text-[22px] [&::-webkit-details-marker]:hidden">
                {q}
                <Icon
                  name="plus"
                  className="size-5 text-muted transition-transform duration-300 group-open:rotate-45"
                />
              </summary>
              <p className="max-w-[640px] pb-8 text-[17px] leading-[1.6] text-pretty text-muted">
                {a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Join() {
  const { spoken, edited } = useFact();
  const readers = useReaderCount();
  return (
    <section id="join" className="relative isolate overflow-hidden py-24 sm:py-40">
      <Lattice className="absolute inset-0 -z-10 size-full mask-[linear-gradient(to_bottom,rgb(0_0_0/0.35),black)] lg:mask-[linear-gradient(to_right,rgb(0_0_0/0.12)_15%,black_70%)]" />
      <div className={WRAP}>
        <H2 className="max-w-[1000px] text-[clamp(44px,7vw,108px)] leading-[0.94]">
          <span className="block">Write it once.</span>
          <span className="block">Own it for life.</span>
          <span className="block">Use it with any AI.</span>
        </H2>
        <p className="mt-8 max-w-[560px] text-[17px] leading-[1.55] text-pretty text-mist-300 sm:text-[20px]">
          {edited ? (
            <>
              You wrote “{spoken}” once, at the top of this page. {readers} other places on it are
              saying it now.
            </>
          ) : (
            <>
              One sentence at the top of this page feeds {readers} other places on it.{" "}
              <a
                href="#top"
                className="rounded text-white underline decoration-mist-600 underline-offset-[4px] transition-colors hover:decoration-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
              >
                Change it
              </a>
              , and they all follow.
            </>
          )}
        </p>
        <WaitlistForm id="final" onInk className="mt-10 max-w-[540px]" />
      </div>
    </section>
  );
}

function Footer() {
  const link =
    "w-fit rounded-sm text-left text-mist-400 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none";
  return (
    <footer className="border-t border-mist-800 bg-ink">
      <div className={cn(WRAP, "grid gap-10 py-14 sm:grid-cols-[1fr_auto_auto] sm:gap-24")}>
        <div>
          <a href="#top" aria-label="Corpus, back to top" className="inline-block rounded-md">
            <CorpusLogo className="h-[24px]" />
          </a>
          <p className="mt-4 max-w-[280px] text-[15px] leading-[1.5] text-pretty text-mist-400">
            Shared memory for any AI, owned by your team.
          </p>
        </div>
        <nav aria-label="Product" className="grid content-start gap-2.5 text-[15px]">
          <p className="mb-1 font-medium">Product</p>
          {LINKS.map(([href, label]) => (
            <a key={href} className={link} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="grid content-start gap-2.5 text-[15px]">
          <p className="mb-1 font-medium">Early access</p>
          <button type="button" onClick={joinNow} className={link}>
            Join the waitlist
          </button>
          {CONFIG.contactEmail && (
            <a className={link} href={`mailto:${CONFIG.contactEmail}`}>
              Email us
            </a>
          )}
        </div>
      </div>
      <div className={WRAP}>
        <div className="flex flex-col gap-2 border-t border-mist-800 py-6 pb-14 text-[13.5px] text-mist-500 sm:flex-row sm:justify-between">
          <span>© 2026 Corpus</span>
          <span>Private beta opens {CONFIG.betaOpens}</span>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Overlap />
        <Jobs />
        <SameWords />
        <Memory />
        <Support />
        <Own />
        <Pricing onJoin={joinNow} />
        <Faq />
      </main>
      {/* One dark block to the end of the page. */}
      <div data-ink className="bg-ink text-white">
        <Join />
        <Footer />
      </div>
      <PreviewNotice />
    </>
  );
}
