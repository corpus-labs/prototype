// What a `<Preview component="…" …props />` line says, as values that can be set with controls.
// Which props there are, and what each one takes, comes from the component's own schema.
import { components, type ComponentDoc, type PropDef } from "@/data/workspace";

export type Attrs = Record<string, string>;

export type Control =
  | { kind: "choice"; options: string[] }
  /** `on` is what the prop is set to when it's switched on. */
  | { kind: "flag"; on: string }
  | { kind: "number" }
  | { kind: "text" };

/** For props where the sample only shows that something is there. */
const STAND_INS: Record<string, string> = { "icon name": "plus", image: "campus.jpg" };

/** How a prop is set by hand. Lists and trees have no control: they come from the site. */
export function controlFor({ type }: PropDef): Control | null {
  const options = type.split(" | ");
  if (options.length > 1) return { kind: "choice", options };
  if (type === "boolean") return { kind: "flag", on: "true" };
  if (type in STAND_INS) return { kind: "flag", on: STAND_INS[type] };
  if (type === "integer") return { kind: "number" };
  return type === "string" || type === "uri" ? { kind: "text" } : null;
}

export const componentOf = (id: string) => components.find((c) => c.id === id);

/** A component's props, then its slots, which take words too. */
export function settable(c: ComponentDoc): PropDef[] {
  const slots = (c.slots ?? []).map((slot) => ({ ...slot, type: "string" }));
  return [...c.props, ...slots].filter(controlFor);
}

/** What a prop is now: what's written, or its default. */
export const valueOf = (prop: PropDef, attrs: Attrs) => attrs[prop.name] ?? prop.default ?? "";

/** What has to be written for a prop to have this value. Nothing, when it's the default. */
export function toWrite(prop: PropDef, value: string): string | undefined {
  const usual = prop.default ?? (prop.type === "boolean" ? "false" : "");
  return value === usual && !prop.required ? undefined : value;
}

export function withAttr(attrs: Attrs, name: string, value: string | undefined): Attrs {
  if (value !== undefined) return { ...attrs, [name]: value };
  const { [name]: _, ...rest } = attrs;
  return rest;
}

const LINE = /^<Preview\b((?:"[^"]*"|[^">])*)\/>$/;
const PART = /([a-zA-Z_][\w-]*)(?:="([^"]*)")?/g;

/** A line's component and props, or nothing when it isn't one whole line for a known component. */
export function readLine(line: string): { component: ComponentDoc; attrs: Attrs } | null {
  const inside = line.trim().match(LINE)?.[1];
  if (inside === undefined) return null;
  const { component, ...attrs } = Object.fromEntries(
    [...inside.matchAll(PART)].map(([, name, value]) => [name, value ?? "true"]),
  );
  const known = component && componentOf(component);
  return known ? { component: known, attrs } : null;
}

export function writeLine(component: string, attrs: Attrs): string {
  const written = Object.entries(attrs).map(([name, value]) =>
    value === "true" ? name : `${name}="${value}"`,
  );
  return [`<Preview component="${component}"`, ...written, "/>"].join(" ");
}

/** Words for a prop, which sit inside straight quotes in the file, so they get curly ones. */
export const propText = (typed: string) =>
  typed
    .replace(/\s+/g, " ")
    .replace(/(^|[\s([{])"/g, "$1“")
    .replace(/"/g, "”")
    .trim();

/** One argument in Twig, written as its type. */
function argument(name: string, value: string, type?: string) {
  const literal =
    (type === "boolean" && /^(true|false)$/.test(value)) ||
    (type === "integer" && /^\d+$/.test(value));
  return `${name}: ${literal ? value : `'${value.replace(/['\\]/g, "\\$&")}'`}`;
}

const include = (machine: string, args: string[]) =>
  // No arguments means no empty `{  }` either.
  args.length
    ? `{{ include('${machine}', { ${args.join(", ")} }) }}`
    : `{{ include('${machine}') }}`;

/** The Twig that renders a component with these props. */
export const includeSnippet = (machine: string, args: Attrs, props: PropDef[] = []) =>
  include(
    machine,
    Object.entries(args).map(([name, value]) =>
      argument(name, value, props.find((p) => p.name === name)?.type),
    ),
  );

/**
 * The Twig for a component as it's set, in the schema's order. What it can't do without and
 * only the site has, like a list of items, is passed on by name.
 */
export const twigFor = (c: ComponentDoc, attrs: Attrs) =>
  include(c.machine, [
    ...c.props.flatMap(({ name, type, required, ...prop }) =>
      attrs[name] !== undefined
        ? [argument(name, attrs[name], type)]
        : required && !controlFor({ name, type, ...prop })
          ? [`${name}: ${name}`]
          : [],
    ),
    ...(c.slots ?? []).flatMap(({ name }) => (attrs[name] ? [argument(name, attrs[name])] : [])),
  ]);

/** The Twig for Preview lines, one for each. */
export function twigForLines(lines: string): string {
  return lines
    .split("\n")
    .flatMap((line) => {
      const read = readLine(line);
      return read ? [includeSnippet(read.component.machine, read.attrs, read.component.props)] : [];
    })
    .join("\n");
}

/** What each component shows before anybody sets a prop. */
const SAMPLES: Record<string, Attrs> = {
  button: { label: "Save changes", variant: "primary" },
  card: { title: "Industrial design", media: "campus.jpg", body: "Two-year studio program" },
  callout: { tone: "warning", title: "Applications close Friday" },
  "form-field": { label: "Email", type: "email", help: "We’ll send the receipt here." },
  badge: { label: "Open", tone: "success" },
  hero: {
    heading: "Build what’s next at State",
    subheading: "Programs for people who make things.",
    cta_label: "Explore programs",
  },
  pagination: { current: "4", total: "12" },
  pager: { prev_href: "/news?page=3", next_href: "/news?page=5" },
};

export const sampleAttrs = (id: string): Attrs => SAMPLES[id] ?? {};

/** A component as a new example first shows it. */
export const sampleLine = (id: string) => (componentOf(id) ? writeLine(id, sampleAttrs(id)) : "");
