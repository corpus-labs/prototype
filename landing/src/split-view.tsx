import { useState, type ReactNode } from "react";
import type { HelpPage } from "./bot";
import { useFact, useLibrary, useReader } from "./fact";
import { cn } from "./lib/utils";
import { H2, Icon, Lead, WRAP } from "./ui";

/*
 * The prototype's split view, drawn from the real help page instead of a screenshot:
 * the page as people read it beside the Markdown agents get, with the section under
 * the pointer marked on both sides. It reads the same sentence the hero edits.
 */

type Block =
  | { kind: "h2"; text: string; section: string }
  | { kind: "p"; text: string; section: string }
  | { kind: "ul"; items: string[]; section: string };

const INTRO = "intro";

/** The small Markdown the help pages use: headings, paragraphs, and bulleted lists. */
function blocksOf(body: string): Block[] {
  const out: Block[] = [];
  let section = INTRO;
  for (const raw of body.split(/\n\s*\n/)) {
    const block = raw.trim();
    if (!block) continue;
    const h = block.match(/^#{2,3}\s+(.+)$/);
    if (h) {
      section = h[1];
      out.push({ kind: "h2", text: h[1], section });
    } else if (block.split("\n").every((l) => /^[-*]\s/.test(l))) {
      out.push({
        kind: "ul",
        items: block.split("\n").map((l) => l.replace(/^[-*]\s+/, "")),
        section,
      });
    } else {
      out.push({ kind: "p", text: block.replace(/\s*\n\s*/g, " "), section });
    }
  }
  return out;
}

/** The Markdown an agent receives for the page, one entry per line, each tagged with its section. */
function linesOf(page: HelpPage) {
  const lines: { text: string; section: string }[] = [
    { text: `# ${page.title}`, section: INTRO },
    { text: "", section: INTRO },
    { text: page.description, section: INTRO },
  ];
  for (const b of blocksOf(page.body)) {
    lines.push({ text: "", section: b.section });
    if (b.kind === "h2") lines.push({ text: `## ${b.text}`, section: b.section });
    else if (b.kind === "ul")
      b.items.forEach((t) => lines.push({ text: `- ${t}`, section: b.section }));
    else lines.push({ text: b.text, section: b.section });
  }
  return lines;
}

/** Text with the visitor's sentence picked out, where it appears. */
function marked(text: string, sentence: string): ReactNode {
  const at = text.indexOf(sentence);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="said">{sentence}</span>
      {text.slice(at + sentence.length)}
    </>
  );
}

function SplitView() {
  const page = useLibrary().find((p) => p.id === "refunds");
  const { spoken } = useFact();
  const [active, setActive] = useState("How long refunds take");
  // Two readers of the sentence: the page and the Markdown.
  useReader();
  useReader();
  if (!page) return null;
  const lines = linesOf(page);
  const markdown = lines.map((l) => l.text).join("\n");
  // A rough count, the same way the prototype estimates it: about four characters a token.
  const tokens = Math.round(markdown.length / 4);
  const url = `acme-help.corpus.app/${page.path.replace(/^docs\//, "")}`;
  const hover = (section: string) => ({ onMouseEnter: () => setActive(section) });

  // Group the people side by section, so a whole section marks as one.
  const sections: { key: string; blocks: Block[] }[] = [];
  for (const b of blocksOf(page.body)) {
    const last = sections[sections.length - 1];
    if (last?.key === b.section) last.blocks.push(b);
    else sections.push({ key: b.section, blocks: [b] });
  }

  return (
    <figure className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[20px] shadow-[0_40px_80px_-40px_rgb(9_11_12/0.35)] lg:grid-cols-2">
      <figcaption className="sr-only">
        The {page.title} help page as people read it, beside the Markdown agents and the support bot
        get. Point at a section to see it in both.
      </figcaption>

      <div className="bg-white">
        <div className="flex h-14 items-center gap-2.5 border-b px-6 text-[14.5px] sm:px-10">
          <span className="grid size-6 place-items-center rounded-md bg-ink text-[13px] font-semibold text-white">
            A
          </span>
          <span className="font-medium">Acme, Inc</span>
          <span className="text-muted">Help</span>
        </div>
        <div className="px-6 pt-8 pb-9 sm:px-10 sm:pt-12 sm:pb-12">
          <p className="text-[32px] leading-none font-semibold tracking-[-0.035em] sm:text-[44px]">
            {page.title}
          </p>
          <p className="mt-3 text-[16px] text-muted sm:text-[18px]">{page.description}</p>
          <div className="mt-7 grid gap-1">
            {sections.map((s) => (
              <div
                key={s.key}
                {...hover(s.key)}
                className={cn(
                  "-mx-4 grid gap-2.5 rounded-xl px-4 py-3.5 transition-colors",
                  active === s.key && "bg-canvas",
                )}
              >
                {s.blocks.map((b, i) =>
                  b.kind === "h2" ? (
                    <p key={i} className="text-[19px] font-semibold tracking-[-0.02em]">
                      {b.text}
                    </p>
                  ) : b.kind === "ul" ? (
                    <ul key={i} className="grid list-disc gap-1.5 pl-5 leading-[1.6]">
                      {b.items.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  ) : (
                    <p key={i} className="text-[16px] leading-[1.6] text-pretty sm:text-[17px]">
                      {marked(b.text, spoken)}
                    </p>
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-ink text-mist-200">
        <div className="flex h-14 items-center gap-3 border-b border-mist-800 px-6 font-mono text-[12.5px] sm:px-8">
          <span className="min-w-0 flex-1 truncate">
            <span className="text-mist-500">GET</span> {url}
          </span>
          <span className="shrink-0 font-sans text-[13.5px] text-mist-400 tabular-nums">
            About {tokens} tokens
          </span>
        </div>
        <ol className="py-6 font-mono text-[13px] leading-[1.85] sm:py-10 sm:text-[14px]">
          {lines.map((l, i) => (
            <li
              key={i}
              {...hover(l.section)}
              className={cn(
                "grid grid-cols-[2.5rem_1fr] pr-6 transition-colors sm:grid-cols-[3.75rem_1fr] sm:pr-10",
                active === l.section && "bg-white/[0.07]",
              )}
            >
              <span className="pr-3 text-right text-mist-600 select-none sm:pr-5">{i + 1}</span>
              <span
                className={cn(
                  "min-w-0 break-words whitespace-pre-wrap",
                  l.text.startsWith("#") && "font-semibold text-white",
                )}
              >
                {l.text ? marked(l.text, spoken) : " "}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}

const STEPS: [string, string][] = [
  [
    "Write",
    "Plain Markdown files you own, in folders, like a notebook. Edit them as rich text or as Markdown.",
  ],
  [
    "Publish and connect",
    "Publish a docs site or help center. One line connects Claude, Codex, or any MCP client.",
  ],
  [
    "Fill the gaps",
    "Questions nobody could answer show up in a list. AI drafts the page, and you review it.",
  ],
];

export function SameWords() {
  return (
    <section id="how" className="bg-canvas py-24 sm:py-36">
      <div className={WRAP}>
        <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
          <H2>Every reader gets the same words.</H2>
          <Lead>
            Write a page once. People read it on your site. Coding agents and your support bot get
            the same Markdown, word for word, so nobody works from an old copy.
          </Lead>
        </div>
        <div className="mt-14 sm:mt-20">
          <div className="mb-3 hidden grid-cols-2 text-[15px] lg:grid">
            <p className="flex items-center gap-2 pl-10">
              <Icon name="book" className="text-muted" />
              People
            </p>
            <p className="flex items-center gap-2 pl-8">
              <Icon name="chat" className="text-muted" />
              Agents and the support bot
            </p>
          </div>
          <SplitView />
        </div>
        <ol className="mt-16 grid gap-x-12 gap-y-8 sm:grid-cols-3 sm:mt-20">
          {STEPS.map(([head, body]) => (
            <li key={head} className="border-t border-mist-300 pt-5">
              <p className="text-[20px] font-medium tracking-[-0.02em]">{head}</p>
              <p className="mt-2 max-w-[360px] text-[16px] leading-[1.5] text-pretty text-muted">
                {body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
