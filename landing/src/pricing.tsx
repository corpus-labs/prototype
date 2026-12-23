import { useState, type CSSProperties } from "react";
import { cn } from "./lib/utils";
import { BUTTON, H2, Lead, Petal, WRAP } from "./ui";
import { visit } from "./visit";

/** The team the comparison adds up for: five people, one site. */
const PEOPLE = 5;
const MAX_YEARS = 5;

/** Entry paid plans, November 2026, billed yearly. `month` is what this team pays each month. */
const TODAY: { name: string; plan: string; price: string; month: number }[] = [
  { name: "Mintlify", plan: "Pro", price: "$450 a month", month: 450 },
  {
    name: "Zendesk",
    plan: "Suite Team",
    price: "$55 an agent a month, plus $1.50 an AI answer",
    month: 55 * PEOPLE,
  },
  { name: "zeroheight", plan: "Starter", price: "$49 an editor a month", month: 49 * PEOPLE },
  {
    name: "GitBook",
    plan: "Essential",
    price: "$65 a site, plus $12 a user, a month",
    month: 65 + 12 * PEOPLE,
  },
  {
    name: "Obsidian",
    plan: "Sync and Publish",
    price: "$4 a person, plus $8 a site, a month",
    month: 4 * PEOPLE + 8,
  },
];
const TOP = Math.max(...TODAY.map((t) => t.month)) * 12 * MAX_YEARS;

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

const INCLUDED = [
  "Shared AI memory, docs, a help center, a support bot, and design systems",
  "Self-host on your server, or let us host it for $7 a month",
  "Any AI on your own key, with no usage fees",
  "Your content stays a folder of Markdown",
];

export function Pricing({ onJoin }: { onJoin: () => void }) {
  const [years, setYears] = useState(3);
  const span =
    years === 1 ? "one year" : `${["", "", "two", "three", "four", "five"][years]} years`;
  return (
    <section id="pricing" className="overflow-hidden bg-canvas py-24 sm:py-36">
      <div className={WRAP}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
          <div>
            <H2>Pay once. Own it for life.</H2>
            <p className="mt-14 flex items-end gap-[0.06em] text-[42vw] leading-[0.74] font-semibold tracking-[-0.085em] tabular-nums sm:mt-24 sm:text-[clamp(168px,25vw,380px)]">
              <span>${visit.price}</span>
              <span className="pb-[0.02em] text-[0.17em] leading-none tracking-[-0.045em]">
                once
              </span>
            </p>
          </div>
          <div className="lg:pt-3">
            <Lead>
              Corpus is a one-time license, not a subscription. Bring your own server and AI key, or
              let us host it for $7 a month.
            </Lead>
            <ul className="mt-8 divide-y divide-mist-300 border-y border-mist-300">
              {INCLUDED.map((it) => (
                <li
                  key={it}
                  className="flex gap-3.5 border-mist-300 py-3.5 text-[16px] leading-[1.45]"
                >
                  <Petal className="mt-[3px] h-4" />
                  {it}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onJoin}
              className={cn(BUTTON, "mt-7 h-12 px-6 text-[15.5px]")}
            >
              Join the waitlist
            </button>
            <p className="mt-3 text-[14px] text-muted">
              The launch price. The waitlist gets the private beta first.
            </p>
          </div>
        </div>

        <figure className="mt-24 sm:mt-36">
          <div className="grid items-end gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)] md:gap-16">
            <p className="text-[clamp(26px,3vw,42px)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">
              What five people pay over{" "}
              <span className="whitespace-nowrap" aria-live="polite">
                {span}
              </span>
            </p>
            <label className="block text-[14.5px] text-muted">
              Drag to change the years
              <input
                type="range"
                min={1}
                max={MAX_YEARS}
                step={1}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                aria-valuetext={span}
                className="range mt-1 block"
                style={{ "--at": `${((years - 1) / (MAX_YEARS - 1)) * 100}%` } as CSSProperties}
              />
            </label>
          </div>
          <ul className="mt-10">
            {TODAY.map((t) => (
              <Bar
                key={t.name}
                name={t.name}
                note={`${t.plan}, ${t.price}`}
                total={t.month * 12 * years}
              />
            ))}
            <Bar
              name="Corpus"
              note={`$${visit.price} once, on your own server`}
              total={visit.price}
              us
            />
          </ul>
          <figcaption className="mt-6 max-w-[820px] text-[13px] leading-[1.5] text-pretty text-faint">
            Five people, one site, on entry paid plans from each vendor’s pricing page, November
            2026, billed yearly. Zendesk’s AI answers cost extra and aren’t counted. Obsidian’s app
            is free; this is Sync and Publish. Hosting with us adds $7 a month to Corpus.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function Bar({
  name,
  note,
  total,
  us,
}: {
  name: string;
  note: string;
  total: number;
  us?: boolean;
}) {
  return (
    <li className="grid gap-x-8 gap-y-2.5 border-t border-mist-300 py-4 md:grid-cols-[280px_minmax(0,1fr)] md:items-center">
      <p>
        <span className={cn("block text-[17px] font-medium", us && "font-semibold")}>{name}</span>
        <span className="block text-[14px] leading-snug text-muted">{note}</span>
      </p>
      <p className="flex items-center gap-3">
        {/* Leaves room for the longest total, so a full bar and its number fit on the line. */}
        <span
          className={cn(
            "h-9 shrink-0 transition-[width] duration-700 ease-out-soft md:h-11",
            us ? "bg-ink" : "bg-mist-300",
          )}
          style={{ width: `max(3px, calc((100% - 6.5rem) * ${total / TOP}))` }}
        />
        <span
          className={cn(
            "text-[20px] tracking-[-0.03em] tabular-nums md:text-[24px]",
            us ? "font-semibold" : "font-medium",
          )}
        >
          {money(total)}
        </span>
      </p>
    </li>
  );
}
