// What an example shows, set with each component's own props. The picture changes as you go,
// and the file gets one `<Preview … />` line for each component.
import * as React from "react";

import { PROP_NAME, PROP_ROW, PropControls, PropPanel } from "@/components/prop-controls";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { components } from "@/data/workspace";
import { readLine, sampleLine, writeLine, type Attrs } from "@/lib/preview-props";
import { cn } from "@/lib/utils";

import { PlusIcon, TrashIcon } from "./icons";
import { previewLines } from "./mdx-source";

export const MONO = "min-h-16 font-mono text-[12.5px] leading-5 md:text-[12.5px]";

const NAMES = components.map((c) => ({ value: c.id, label: c.name }));

/** The words a component has on it, to tell two of them apart. */
const wordsOf = (attrs: Attrs) => attrs.label || attrs.title || attrs.heading;

const CHIP =
  "h-7 min-w-0 max-w-40 cursor-pointer truncate rounded-md px-2.5 text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-accent aria-pressed:text-foreground";

export function PreviewEditor({
  previews,
  about = "button",
  single,
  onChange,
}: {
  /** One `<Preview … />` line for each component. */
  previews: string;
  /** The component this page is about, which is what a new one starts as. */
  about?: string;
  /** Always exactly one, for a preview on its own. */
  single?: boolean;
  onChange: (previews: string) => void;
}) {
  const id = React.useId();
  const lines = previews.split("\n").filter(Boolean);
  const read = lines.map(readLine);
  const readable = read.every(Boolean);
  const [byHand, setByHand] = React.useState(false);
  const [at, setAt] = React.useState(0);
  const which = Math.min(at, lines.length - 1);
  const now = read[which];
  const write = (next: string[]) => onChange(next.join("\n"));
  const replace = (line: string) => write(lines.map((old, i) => (i === which ? line : old)));

  const hand = byHand || !readable;
  return (
    <PropPanel className="grid gap-2.5">
      <div className="flex min-h-7 items-center gap-3">
        {single || hand ? (
          <span className="text-[13px] font-medium">What it shows</span>
        ) : (
          <div role="group" aria-label="What it shows" className="-ml-1 flex flex-wrap gap-0.5">
            {lines.length > 1 &&
              read.map((line, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === which}
                  onClick={() => setAt(i)}
                  className={CHIP}
                >
                  {(line && (wordsOf(line.attrs) || line.component.name)) ?? `Component ${i + 1}`}
                </button>
              ))}
            <button
              type="button"
              aria-label="Show another component"
              title="Show another component"
              onClick={() => {
                write([...lines, lines[which] ?? sampleLine(about)]);
                setAt(lines.length);
              }}
              className={cn(
                CHIP,
                "flex max-w-none items-center gap-1.5",
                lines.length > 1 && "px-1.5",
              )}
            >
              <PlusIcon className="size-4 shrink-0" />
              {lines.length < 2 && (lines.length ? "Show another beside it" : "Show a component")}
            </button>
          </div>
        )}
        {readable && (lines.length > 0 || hand) && (
          <button
            type="button"
            onClick={() => setByHand(!hand)}
            className="ml-auto shrink-0 cursor-pointer rounded-sm text-[13px] text-muted-foreground underline-offset-4 outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {hand ? "Use the controls" : "Edit as code"}
          </button>
        )}
      </div>
      {hand ? (
        <ByHand previews={previews} single={single} onChange={onChange} />
      ) : (
        now && (
          <>
            <div className={PROP_ROW}>
              <Label htmlFor={`${id}-component`} className={PROP_NAME}>
                component
              </Label>
              <div className="flex gap-1.5">
                <Select
                  items={NAMES}
                  value={now.component.id}
                  onValueChange={(next) =>
                    next && next !== now.component.id && replace(sampleLine(next))
                  }
                >
                  <SelectTrigger
                    id={`${id}-component`}
                    aria-label="component"
                    className="min-w-0 flex-1"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NAMES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!single && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Take ${wordsOf(now.attrs) || now.component.name} out`}
                    title="Take it out"
                    onClick={() => {
                      write(lines.filter((_, i) => i !== which));
                      setAt(Math.max(0, which - 1));
                    }}
                  >
                    <TrashIcon className="size-4 text-muted-foreground" />
                  </Button>
                )}
              </div>
            </div>
            <PropControls
              key={`${which}-${now.component.id}`}
              component={now.component}
              attrs={now.attrs}
              onChange={(attrs) => replace(writeLine(now.component.id, attrs))}
            />
          </>
        )
      )}
    </PropPanel>
  );
}

/** The lines themselves. They stay as typed, and the picture waits for ones that are whole. */
function ByHand({
  previews,
  single,
  onChange,
}: {
  previews: string;
  single?: boolean;
  onChange: (previews: string) => void;
}) {
  const [draft, setDraft] = React.useState({ typed: previews, previews });
  if (draft.previews !== previews) setDraft({ typed: previews, previews });
  const { unfinished } = previewLines(draft.typed);
  return (
    <div className="grid gap-1.5">
      <Textarea
        aria-label="Preview"
        value={draft.typed}
        onChange={(e) => {
          const typed = e.target.value;
          const next = previewLines(typed);
          const whole = (single ? next.good.slice(0, 1) : next.good).join("\n");
          const wait = next.unfinished.length > 0 || (single && !whole);
          setDraft({ typed, previews: wait ? previews : whole });
          if (!wait && whole !== previews) onChange(whole);
        }}
        spellCheck={false}
        placeholder={sampleLine("button")}
        className={MONO}
      />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {unfinished.length
          ? `Line ${unfinished[0]} isn’t finished, so the picture is waiting for it.`
          : single
            ? "The component it shows, with the component’s own props."
            : "One line for each component it shows, with the component’s own props."}
      </p>
    </div>
  );
}
