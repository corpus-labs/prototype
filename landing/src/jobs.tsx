import { useState } from "react";
import { JOBS, type JobId } from "./config";
import { cn } from "./lib/utils";
import { H2, Lead, PartMark, WRAP, type Corner } from "./ui";
import { visit } from "./visit";
import designPhone from "./assets/design-phone.avif";
import designShot from "./assets/design.avif";
import docsPhone from "./assets/docs-phone.avif";
import docsShot from "./assets/docs.avif";
import memoryPhone from "./assets/memory-phone.avif";
import memoryShot from "./assets/memory.avif";
import supportPhone from "./assets/support-phone.avif";
import supportShot from "./assets/support.avif";

type Job = {
  id: JobId;
  petal: Corner;
  body: string;
  instead: string;
  /** The prototype in a desktop window, and the same screen on a phone. */
  shot: string;
  phone: string;
  alt: string;
};

const LIST: Job[] = [
  {
    id: "ai",
    petal: "tl",
    body: "Claude, ChatGPT, and open-weight models recall what your team knows and save what they learn.",
    instead: "memory locked in one AI vendor",
    shot: memoryShot,
    phone: memoryPhone,
    alt: "The Corpus inbox. A note Codex saved is set in place at the end of the Button page, waiting for someone to approve it.",
  },
  {
    id: "support",
    petal: "bl",
    body: "A support bot answers customers from the pages your team already keeps, and links the one it used.",
    instead: "paying per answer for a bot that guesses",
    shot: supportShot,
    phone: supportPhone,
    alt: "A help site in the company’s own blue. It answers “Can I move my license to a new site?” and links the page it used.",
  },
  {
    id: "docs",
    petal: "br",
    body: "Publish public docs, a help center, or an internal handbook from the same pages.",
    instead: "a monthly bill for every docs site",
    shot: docsShot,
    phone: docsPhone,
    alt: "A handbook page about deploying a site, open in the Corpus editor.",
  },
  {
    id: "design",
    petal: "tr",
    body: "Components, tokens, and usage rules, with live previews for people and exact rules for agents.",
    instead: "a design system site agents can’t read",
    shot: designShot,
    phone: designPhone,
    alt: "A sheet of live components. The mark beside each one shows which parts of its page are written.",
  },
];

/** A window onto the product at close to its real size. What doesn't fit is cut off at the right. */
function Shot({ job, className }: { job: Job; className?: string }) {
  return (
    <div className={cn("shot overflow-hidden bg-white", className)}>
      <picture>
        <source media="(min-width: 640px)" srcSet={job.shot} width={2160} height={1600} />
        <img
          src={job.phone}
          alt={job.alt}
          width={750}
          height={1280}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full max-w-none sm:w-[1000px] lg:w-(--shot)"
        />
      </picture>
    </div>
  );
}

export function Jobs() {
  const [open, setOpen] = useState<JobId>(visit.job ?? "ai");
  return (
    <section id="jobs" className="overflow-hidden border-t py-24 sm:py-36">
      <div className={WRAP}>
        <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
          <H2>One library. Every AI remembers.</H2>
          <Lead>
            Any AI recalls from it and saves to it. The same pages publish as docs, a help center, a
            support bot, and a design system, so your team, your customers, and every AI tool read
            the same words.
          </Lead>
        </div>
        <div className="mt-14 grid gap-10 sm:mt-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
          <ul className="border-b">
            {LIST.map((j) => {
              const on = open === j.id;
              return (
                <li key={j.id} className="border-t">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={on}
                      aria-controls={`job-${j.id}`}
                      onClick={() => setOpen(j.id)}
                      className={cn(
                        "flex w-full items-center gap-4 rounded-md py-5 text-left text-[clamp(26px,2.9vw,42px)] leading-none font-semibold tracking-[-0.04em] transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ink sm:gap-5",
                        on ? "text-ink" : "text-mist-400 hover:text-mist-600",
                      )}
                    >
                      <PartMark on={[j.petal]} className="size-[0.95em]" />
                      {JOBS[j.id].label}
                    </button>
                  </h3>
                  <div
                    id={`job-${j.id}`}
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-500 ease-out-soft",
                      on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                    inert={!on}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="pb-8 sm:pl-[calc(clamp(26px,2.9vw,42px)*0.95+1.25rem)]">
                        <p className="max-w-[440px] text-[17px] leading-[1.5] text-pretty">
                          {j.body}
                        </p>
                        <p className="mt-3 text-[15.5px] text-muted">Instead of {j.instead}.</p>
                      </div>
                      <Shot job={j} className="mx-px mt-px mb-8 lg:hidden" />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {/* The product, wide enough to run off the right edge of any window up to 2640px. */}
          <div className="relative hidden min-h-[calc(var(--shot)*0.741)] [--shot:clamp(1000px,calc(50vw+80px),1400px)] lg:block">
            {LIST.map((j) => (
              <div
                key={j.id}
                aria-hidden={open !== j.id}
                className={cn(
                  "absolute inset-0 transition duration-500 ease-out-soft",
                  open === j.id ? "opacity-100" : "pointer-events-none translate-x-8 opacity-0",
                )}
              >
                <Shot job={j} className="w-(--shot)" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
