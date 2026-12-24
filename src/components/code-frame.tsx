// Code on a page, for reading: its language, a copy button, and the same colors the editor uses.
import * as React from "react";

import { CopyButton } from "@/components/common";
import { highlight, languageLabel } from "@/lib/highlight";
import { cn } from "@/lib/utils";

export function CodeFrame({
  code,
  language,
  className,
}: {
  code: string;
  language: string;
  className?: string;
}) {
  const pieces = React.useMemo(() => highlight(code, language), [code, language]);
  return (
    <div className={cn("docs-code", className)}>
      <div className="docs-code-head justify-between pr-1.5!">
        {languageLabel(language)}
        <CopyButton text={code} label="Copy code" />
      </div>
      <pre className="code-colors" tabIndex={0}>
        <code>
          {pieces.map((p, i) => (
            <span key={i} className={p.className || undefined}>
              {p.text}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
