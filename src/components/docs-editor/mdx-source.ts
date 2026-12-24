// An MDX block's source, taken apart so one part of it can change while the rest stays
// exactly as it was written. The dialect is in CLAUDE.md: a Do or Don't holds its caption,
// then a Preview line for each rendering, then one code fence, with no blank lines inside.

export type Example = {
  tag: "Do" | "Dont";
  title: string;
  /** The caption's lines, as written. */
  caption: string;
  /** One `<Preview />` line for each rendering. */
  previews: string;
  code: string;
  lang: string;
};

const OPEN = /^<(Do|Dont)\b((?:"[^"]*"|[^">])*)>/;
/** A whole Preview line. One that's still being typed isn't. */
export const PREVIEW = /^<Preview\b(?:"[^"]*"|[^">])*\/>$/;
const FENCE = /^\s*```/;

export function takeApart(source: string): Example | null {
  const open = source.trim().match(OPEN);
  if (!open) return null;
  const tag = open[1] as Example["tag"];
  const lines = source
    .trim()
    .slice(open[0].length)
    .replace(new RegExp(`</${tag}>\\s*$`), "")
    .split("\n");
  const caption: string[] = [];
  const previews: string[] = [];
  const code: string[] = [];
  let lang = "";
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) {
      lang = lines[i].trim().slice(3).trim();
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i]);
    } else if (PREVIEW.test(lines[i].trim())) previews.push(lines[i].trim());
    else if (lines[i].trim()) caption.push(lines[i].trim());
  }
  return {
    tag,
    title: open[2].match(/\btitle="([^"]*)"/)?.[1] ?? "",
    caption: caption.join("\n"),
    previews: previews.join("\n"),
    code: code.join("\n"),
    lang,
  };
}

export function putTogether({ tag, title, caption, previews, code, lang }: Example): string {
  return [
    `<${tag} title="${title}">`,
    caption,
    previews,
    code && [`\`\`\`${lang}`, code, "```"].join("\n"),
    `</${tag}>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Words for a title, which sit inside straight quotes in the file, so they get curly ones. */
export function titleText(typed: string) {
  return typed
    .replace(/\s+/g, " ")
    .replace(/(^|[\s([{])"/g, "$1“")
    .replace(/"/g, "”")
    .trim();
}

/** Words for a caption: one line, and nothing in it that would end the block early. */
export function captionText(typed: string) {
  return typed
    .replace(/<\/?(?:Do|Dont|Callout|Preview)\b[^>]*>?/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^`{3,}/, "``");
}

/** Code as somebody typed or pasted it. A fence around it says the language, and isn't code. */
export function codeText(typed: string, lang: string): { code: string; lang: string } {
  const lines = typed.split("\n");
  const named = lines
    .find((line) => FENCE.test(line))
    ?.trim()
    .slice(3)
    .trim();
  const code = lines
    .filter((line) => line.trim() && !FENCE.test(line))
    .map((line) => line.trimEnd())
    .join("\n");
  const guess = /^\s*\{[{%#]/.test(code) ? "twig" : "html";
  return { code, lang: named || lang || guess };
}

/** The lines that are whole previews, and the numbers of the ones that aren't yet. */
export function previewLines(typed: string) {
  const good: string[] = [];
  const unfinished: number[] = [];
  typed.split("\n").forEach((line, i) => {
    const text = line.trim();
    if (PREVIEW.test(text)) good.push(text);
    else if (text) unfinished.push(i + 1);
  });
  return { good, unfinished };
}

/** What a new pair starts as, with the same thing shown on both sides. */
export const newPair = (preview = "") =>
  (["Do", "Dont"] as const).map((tag) =>
    putTogether({
      tag,
      title: "",
      caption: "",
      previews: preview,
      code: "",
      lang: "",
    }),
  );
