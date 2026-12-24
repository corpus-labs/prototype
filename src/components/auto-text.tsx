// Text fields as tall as their words, for titles, descriptions, and a page's Markdown source.
import * as React from "react";

import { highlight } from "@/lib/highlight";
import { cn } from "@/lib/utils";

/** The text again, in the same place. It takes the room, and the field fills it. */
function Room({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      inert
      className={cn(
        "pointer-events-none col-start-1 row-start-1 min-w-0 wrap-break-word whitespace-pre-wrap",
        className,
      )}
    >
      {children}{" "}
    </span>
  );
}

export function AutoText({
  value,
  shown,
  placeholder,
  className,
  ...props
}: Omit<React.ComponentProps<"textarea">, "value"> & {
  value: string;
  /** What to see in place of the text, for a field that holds Markdown. */
  shown?: React.ReactNode;
}) {
  return (
    <span className="grid grid-cols-[minmax(0,1fr)]">
      <Room className={cn(className, !shown && "invisible")}>{shown || value || placeholder}</Room>
      <textarea
        rows={1}
        value={value}
        placeholder={placeholder}
        className={cn(
          "col-start-1 row-start-1 min-w-0 resize-none overflow-hidden wrap-break-word",
          className,
          shown && "text-transparent",
        )}
        {...props}
      />
    </span>
  );
}

/**
 * A page's Markdown, as it's written in the file. The colors are a copy under the field, whose
 * own letters are clear, so it stays a plain text field for spelling, search, and undo.
 */
export function SourceText({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const pieces = React.useMemo(() => highlight(value, "markdown"), [value]);
  const type = "font-mono text-[13px] leading-6";
  return (
    <div className="code-colors grid min-h-[50svh] grid-cols-[minmax(0,1fr)]">
      <Room className={type}>
        {pieces.map((p, i) => (
          <span key={i} className={p.className || undefined}>
            {p.text}
          </span>
        ))}
      </Room>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        aria-label={label}
        className={cn(
          type,
          "col-start-1 row-start-1 min-w-0 resize-none overflow-hidden bg-transparent wrap-break-word text-transparent caret-foreground outline-none selection:bg-foreground/15 selection:text-transparent",
        )}
      />
    </div>
  );
}
