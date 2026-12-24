import { useEffect, useRef, useState, type FormEvent } from "react";
import { answerFrom, helpPages, type BotReply } from "./bot";
import { publishAnswer, useAnswers, useFact, useLibrary, useReader } from "./fact";
import { cn } from "./lib/utils";
import { BUTTON, Dot, H2, Icon, Lead, reducedMotion, WRAP } from "./ui";

/*
 * A working support bot and the inbox behind it. It answers from the sample help
 * center, with the visitor's changes in it. A question no page covers lands in the
 * inbox, and the answer written there becomes a page the bot reads from then on.
 */

const FIRST = "How long do refunds take?";
const EXAMPLES = [
  "Can I move my license to a new site?",
  "Does the theme work with Drupal 11?",
  "Do you offer discounts for nonprofits?",
];

type Waiting = { question: string; asked: string; suggestion?: string };

/** The one question the sample team hasn't answered yet, from the prototype's inbox. */
const SAMPLE: Waiting = {
  question: "Do you offer discounts for nonprofits?",
  asked: "Asked 8 times this week",
  suggestion: "Yes. Nonprofits get 30% off any license. Write to us from your work email.",
};

const INPUT =
  "w-full min-w-0 rounded-xl border bg-white px-3.5 text-[16px] transition outline-none placeholder:text-faint focus:border-mist-400 focus:ring-4 focus:ring-mist-200";

export function Support() {
  const pages = useLibrary();
  const answers = useAnswers();
  const { spoken } = useFact();
  useReader();

  const [question, setQuestion] = useState(FIRST);
  const [thinking, setThinking] = useState(false);
  const [draft, setDraft] = useState("");
  const [extra, setExtra] = useState<Waiting[]>([]);
  const [reply, setReply] = useState("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const answer: BotReply = answerFrom(question, pages);

  const ask = (text: string) => {
    const q = text.trim();
    if (!q) return;
    window.clearTimeout(timer.current);
    setDraft("");
    setQuestion(q);
    setThinking(true);
    timer.current = window.setTimeout(
      () => {
        setThinking(false);
        // A question nothing covers joins the inbox, once.
        if (answerFrom(q, pages).kind === "gap" && q !== SAMPLE.question)
          setExtra((list) => [
            { question: q, asked: "Asked once, just now" },
            ...list.filter((w) => w.question !== q),
          ]);
      },
      reducedMotion() ? 0 : 700,
    );
  };

  const waiting = [...extra, SAMPLE].filter((w) => !answers.some((a) => a.question === w.question));
  const current = waiting[0];
  const latest = answers[answers.length - 1];

  const publish = (e: FormEvent) => {
    e.preventDefault();
    const text = reply.trim();
    if (!text || !current) return;
    publishAnswer(current.question, text);
    setReply("");
    setQuestion(current.question);
    setThinking(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setThinking(false), reducedMotion() ? 0 : 900);
  };

  return (
    <section id="support" className="py-24 sm:py-36">
      <div className={WRAP}>
        <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:gap-20">
          <H2>A support bot that cites its source, or says it doesn’t know.</H2>
          <Lead>
            It answers customers only from your help center’s pages. When no page covers a question,
            it hands off to a person, and your team gets something to write.
          </Lead>
        </div>

        <div className="shot mt-14 grid overflow-hidden bg-white sm:mt-20 lg:grid-cols-2">
          {/* What a customer sees. */}
          <div className="flex min-h-[520px] flex-col">
            <div className="flex h-14 items-center justify-between border-b px-5 sm:px-8">
              <span className="flex items-center gap-2.5 text-[15px] font-medium">
                <Icon name="chat" className="text-muted" />
                Your customers
              </span>
              <span className="text-[14px] text-muted tabular-nums">
                Answers from {helpPages.length + answers.length} pages
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-end gap-7 px-5 py-8 sm:px-8 sm:py-10">
              <p className="text-[clamp(24px,2.5vw,34px)] leading-[1.12] font-semibold tracking-[-0.035em] text-balance">
                {question}
              </p>
              <div className="min-h-[148px]" aria-live="polite">
                {thinking ? (
                  <span className="flex items-center gap-2.5 text-[16px] text-muted" role="status">
                    <span className="size-4 animate-spin rounded-full border-2 border-mist-300 border-t-ink" />
                    Looking through the pages
                  </span>
                ) : answer.kind === "answer" ? (
                  <>
                    <Answer text={answer.text} sentence={spoken} />
                    <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[14.5px] text-muted">
                      From
                      <span className="font-medium text-ink">
                        {answer.page.title}
                        {answer.section ? `, ${answer.section}` : ""}
                      </span>
                      <code className="font-mono text-[12.5px]">{answer.page.path}</code>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[17px] leading-[1.55] text-pretty sm:text-[18px]">
                      I don’t know that one. I’ve passed it to a person, and they’ll write back.
                    </p>
                    <Dot tone="bad" className="mt-4 text-[14.5px] text-muted">
                      No page answers this yet. It’s in the inbox now.
                    </Dot>
                  </>
                )}
              </div>
            </div>
            <div className="border-t bg-subtle px-5 py-5 sm:px-8">
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[14.5px]">
                {EXAMPLES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => ask(q)}
                    className="rounded text-muted underline decoration-mist-300 underline-offset-[4px] transition-colors hover:text-ink hover:decoration-ink focus-visible:ring-2 focus-visible:ring-mist-400 focus-visible:outline-none"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(draft);
                }}
                className="mt-4 flex gap-2"
              >
                <label htmlFor="bot-question" className="sr-only">
                  Ask the support bot
                </label>
                <input
                  id="bot-question"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask something else"
                  autoComplete="off"
                  className={cn(INPUT, "h-11 flex-1")}
                />
                <button
                  type="submit"
                  disabled={thinking || !draft.trim()}
                  className={cn(BUTTON, "h-11 shrink-0 px-5 text-[15px]")}
                >
                  Ask
                </button>
              </form>
            </div>
          </div>

          {/* What the team sees. */}
          <div className="flex flex-col border-t bg-canvas lg:border-t-0 lg:border-l">
            <div className="flex h-14 items-center justify-between border-b px-5 sm:px-8">
              <span className="flex items-center gap-2.5 text-[15px] font-medium">
                <Icon name="inbox" className="text-muted" />
                Your inbox
              </span>
              <span className="text-[14px] text-muted tabular-nums">
                {waiting.length === 0
                  ? "Nothing waiting"
                  : `${waiting.length} waiting for an answer`}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-end px-5 py-8 sm:px-8 sm:py-10">
              {latest && (
                <div className="mb-auto border-b pb-6">
                  <p className="flex items-center gap-2 text-[15px] font-medium">
                    <Icon name="check" className="text-good" />
                    Published to your library
                  </p>
                  <p className="mt-1.5 pl-6 text-[15px] leading-[1.5] text-pretty text-muted">
                    <code className="font-mono text-[13px] text-ink">{latest.path}</code> is a page
                    now. The bot reads it, and so does every AI tool you connect.
                  </p>
                </div>
              )}
              {current ? (
                <form key={current.question} onSubmit={publish} className={cn(latest && "mt-8")}>
                  <Dot tone="bad" className="text-[14.5px] text-muted">
                    {current.asked}
                  </Dot>
                  <label
                    htmlFor="inbox-answer"
                    className="mt-2.5 block text-[clamp(20px,1.9vw,26px)] leading-[1.18] font-semibold tracking-[-0.03em] text-balance"
                  >
                    {current.question}
                  </label>
                  <textarea
                    id="inbox-answer"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    maxLength={240}
                    rows={4}
                    placeholder="Write the answer once"
                    className={cn(INPUT, "mt-5 block resize-none py-3 leading-[1.5]")}
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button
                      type="submit"
                      disabled={!reply.trim()}
                      className={cn(BUTTON, "h-11 px-5 text-[15px]")}
                    >
                      Publish the answer
                    </button>
                    {current.suggestion && !reply && (
                      <button
                        type="button"
                        onClick={() => setReply(current.suggestion ?? "")}
                        className="rounded text-[15px] text-muted underline decoration-mist-400 underline-offset-[4px] transition-colors hover:text-ink hover:decoration-ink focus-visible:ring-2 focus-visible:ring-mist-400 focus-visible:outline-none"
                      >
                        Use a sample answer
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <p className="mt-8 text-[17px] leading-[1.55] text-pretty text-muted">
                  Every question has a page. Ask the bot something these pages don’t cover, and it
                  shows up here.
                </p>
              )}
            </div>
          </div>
        </div>
        <p className="mt-4 text-[14px] text-muted">
          This one is real: it runs in your browser on the prototype’s five sample help pages. In
          Corpus, AI drafts the answer from what your library already says, and you review it.
        </p>
      </div>
    </section>
  );
}

function Answer({ text, sentence }: { text: string; sentence: string }) {
  const at = text.indexOf(sentence);
  return (
    <p className="text-[17px] leading-[1.55] text-pretty sm:text-[18px]">
      {at < 0 ? (
        text
      ) : (
        <>
          {text.slice(0, at)}
          <span className="said">{sentence}</span>
          {text.slice(at + sentence.length)}
        </>
      )}
    </p>
  );
}
