import { slug } from "@core/markdown/slug";

export { slug };

export type Block =
  | { t: "front"; data: Record<string, string>; key: string }
  | { t: "h1" | "h2" | "h3"; text: string; key: string }
  | { t: "p"; text: string; key: string }
  | { t: "ul"; items: string[]; key: string }
  | { t: "code"; lang: string; text: string; key: string }
  | {
      t: "do" | "dont";
      title: string;
      /** The caption. */
      text: string;
      /** The component renderings the example shows, one per `<Preview />` line inside it. */
      previews: Record<string, string>[];
      /** The example's code, from a fence inside the block. */
      code?: { lang: string; text: string };
      key: string;
    }
  | { t: "preview"; attrs: Record<string, string>; key: string }
  | { t: "callout"; tone: string; text: string; key: string };

/** Tag attributes. A bare attribute, like `loading`, is a true flag. */
function attrs(s: string) {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([a-zA-Z_][\w-]*)(?:="([^"]*)")?/g)) out[m[1]] = m[2] ?? "true";
  return out;
}

const ITEM = /^(?:[-*]|\d+[.)])(?:\s+|$)/;
const PREVIEW_LINE = /^<Preview\b((?:"[^"]*"|[^">])*)\/>$/;

/** Parses the small MDX dialect Corpus pages use. Unknown syntax falls back to paragraphs. */
export function parseMdx(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let key = "intro";
  let i = 0;

  if (lines[0]?.trim() === "---") {
    const data: Record<string, string> = {};
    i = 1;
    while (i < lines.length && lines[i].trim() !== "---") {
      const m = lines[i].match(/^([\w-]+):\s*(.*)$/);
      if (m) data[m[1]] = m[2];
      i++;
    }
    i++;
    blocks.push({ t: "front", data, key });
  }

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    const h = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const text = h[2].trim();
      if (level > 1) key = slug(text) || key;
      blocks.push({ t: level === 1 ? "h1" : level === 2 ? "h2" : "h3", text, key });
      i++;
      continue;
    }
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) body.push(lines[i++]);
      i++;
      blocks.push({ t: "code", lang, text: body.join("\n"), key });
      continue;
    }
    const tag = trimmed.match(/^<(Do|Dont|Callout)\b((?:"[^"]*"|[^">])*)>(.*)$/);
    if (tag) {
      const name = tag[1];
      const a = attrs(tag[2]);
      const body: string[] = [];
      let rest = tag[3];
      const close = `</${name}>`;
      if (rest.includes(close)) {
        body.push(rest.slice(0, rest.indexOf(close)));
        i++;
      } else {
        if (rest.trim()) body.push(rest);
        i++;
        while (i < lines.length && !lines[i].includes(close)) body.push(lines[i++]);
        if (i < lines.length) {
          rest = lines[i];
          const before = rest.slice(0, rest.indexOf(close)).trim();
          if (before) body.push(before);
          i++;
        }
      }
      // Inside Do and Don't: the caption's lines, then any Preview lines and one code fence.
      const caption: string[] = [];
      const previews: Record<string, string>[] = [];
      let code: { lang: string; text: string } | undefined;
      for (let j = 0; j < body.length; j++) {
        const row = body[j].trim();
        const preview = row.match(PREVIEW_LINE);
        if (preview && name !== "Callout") previews.push(attrs(preview[1]));
        else if (row.startsWith("```") && name !== "Callout") {
          const fence: string[] = [];
          for (j++; j < body.length && !body[j].trim().startsWith("```"); j++) fence.push(body[j]);
          code = { lang: row.slice(3).trim(), text: fence.join("\n") };
        } else if (row) caption.push(row);
      }
      const text = caption.join(" ");
      if (name === "Callout") blocks.push({ t: "callout", tone: a.tone ?? "info", text, key });
      else
        blocks.push({
          t: name === "Do" ? "do" : "dont",
          title: a.title ?? "",
          text,
          previews,
          ...(code && { code }),
          key,
        });
      continue;
    }
    const preview = trimmed.match(PREVIEW_LINE);
    if (preview) {
      blocks.push({ t: "preview", attrs: attrs(preview[1]), key });
      i++;
      continue;
    }
    // A numbered list says the same as a bulleted one: a rule is a rule either way.
    if (ITEM.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && ITEM.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(ITEM, ""));
        i++;
      }
      blocks.push({ t: "ul", items, key });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|```|<(Do|Dont|Callout|Preview)\b|(?:[-*]|\d+[.)])\s)/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i++;
    }
    if (para.length) blocks.push({ t: "p", text: para.join(" "), key });
    else i++;
  }
  return blocks;
}
