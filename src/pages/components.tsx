import * as React from "react";
import { CircleAlertIcon, DownloadIcon, SearchIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "@/components/ui/toast";
import { CButton, ComponentThumb, CuiScope, type CButtonProps } from "@/components/charged-ui";
import {
  CodeBlock,
  DocSection,
  Facts,
  PageHeader,
  SegmentedControl,
  StatusLabel,
  ViewSwitch,
  linkClass,
  proseClass,
  useViewMode,
} from "@/components/common";
import { PageMark } from "@/components/petals";
import { Missing, WrittenPage, type Part } from "@/components/written-page";
import { components, tokens, type ComponentDoc } from "@/data/workspace";
import { componentJSON, componentLines, includeSnippet } from "@/lib/agent-format";
import { PAGE_PARTS, partsOf, useComponentDocs, withWritten } from "@/lib/component-docs";
import { useDesignTargets } from "@/lib/link-targets";
import { joinFrontmatter, splitFrontmatter } from "@core/markdown/frontmatter";
import { outline, type Heading } from "@core/markdown/outline";
import { navigate } from "@/lib/router";
import { SAMPLE_FILES, newComponentFront, useStore } from "@/lib/store";
import { componentParts } from "@/lib/templates";
import { cn, listed } from "@/lib/utils";

/* ---------------------------------------------------------------- Gallery */

export function ComponentsIndex() {
  const { dark } = useStore();
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [view, setView] = useViewMode("components");
  const docs = useComponentDocs();
  const list = docs.filter(
    (c) =>
      (status === "all" || c.status === status) &&
      (c.name + c.machine + c.category).toLowerCase().includes(query.toLowerCase()),
  );

  // Categories in the order they first appear, each with its most requested component first.
  const groups: [string, ComponentDoc[]][] = [];
  for (const c of list) {
    const g = groups.find(([name]) => name === c.category);
    if (g) g[1].push(c);
    else groups.push([c.category, [c]]);
  }
  for (const [, items] of groups) items.sort((x, y) => y.requests - x.requests);
  const live = docs.filter((c) => c.status !== "deprecated");
  const whole = live.filter((c) => !partsOf(c).includes(false)).length;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 md:px-8 md:py-12">
      <PageHeader
        title="Components"
        description={
          whole < live.length
            ? `${whole} of ${live.length} pages are whole, with props, rules, examples, and accessibility. Each mark shows what a page still needs.`
            : `All ${live.length} pages are whole, with props, rules, examples, and accessibility.`
        }
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <DownloadIcon />
              Import
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-64">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Import components from</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() =>
                    toast.add({
                      title: "Rescanned components",
                      description: "12 components found. Nothing changed since the last import.",
                    })
                  }
                >
                  Drupal SDC
                  <span className="ml-auto text-xs text-muted-foreground">Connected</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("integrations")}>
                  WordPress block.json
                </DropdownMenuItem>
                <DropdownMenuItem disabled>
                  Storybook
                  <span className="ml-auto text-xs">Planned</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <div className="@container mt-8">
        <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
          <InputGroup className="@md:max-w-72">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              placeholder="Filter components"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </InputGroup>
          <div className="flex flex-wrap items-center gap-2 self-start @2xl:self-auto">
            <SegmentedControl
              value={status}
              onChange={setStatus}
              aria-label="Status"
              options={[
                { value: "all", label: "All" },
                { value: "stable", label: "Stable" },
                { value: "beta", label: "Beta" },
                { value: "deprecated", label: "Deprecated" },
              ]}
            />
            <ViewSwitch value={view} onChange={setView} />
          </div>
        </div>
      </div>

      {view === "grid" ? (
        // One sheet of specimens in one frame, ruled like a page, not a card for each.
        <div className="@container mt-6 overflow-hidden rounded-xl border">
          <ul className="-mr-px -mb-px grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-3">
            {list.map((c) => {
              const has = partsOf(c);
              const missing = PAGE_PARTS.filter((_, i) => !has[i]);
              const retired = c.status === "deprecated";
              return (
                <li key={c.id} className="min-w-0 border-r border-b">
                  <a
                    href={`#component-${c.id}`}
                    className="group flex h-full flex-col transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted"
                  >
                    <CuiScope
                      dark={dark}
                      className={cn(
                        "pointer-events-none flex h-44 items-center justify-center overflow-hidden bg-(--cui-subtle) p-5",
                        retired && "opacity-50 grayscale",
                      )}
                    >
                      <ComponentThumb id={c.id} />
                    </CuiScope>
                    <span className="flex flex-1 items-start gap-4 px-4 py-3.5">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-3">
                          <span className="text-[15px] font-medium">{c.name}</span>
                          {c.status !== "stable" && (
                            <StatusLabel
                              status={c.status}
                              className="text-[13px] text-muted-foreground"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground tabular">
                          {retired
                            ? `Replaced by ${components.find((x) => x.id === c.replacedBy)?.name}`
                            : missing.length
                              ? `Needs ${missing.join(", ").toLowerCase()}`
                              : `${c.requests} agent requests this week`}
                        </span>
                      </span>
                      {!retired && <PageMark has={has} className="mt-0.5 size-6" />}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          {list.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No components match “{query}”. Clear the filter to see all {components.length}.
            </p>
          )}
        </div>
      ) : (
        <>
          {/* An index by category: each category named once on the left, its components as rows beside it. */}
          <div className="mt-6 divide-y border-y">
            {groups.map(([category, items]) => (
              <section
                key={category}
                aria-label={category}
                className="grid gap-x-6 sm:grid-cols-[8rem_minmax(0,1fr)]"
              >
                <h2 className="pt-5 text-sm font-medium sm:sticky sm:top-12 sm:self-start sm:py-6">
                  {category}
                  <span className="ml-2 font-normal text-muted-foreground tabular">
                    {items.length}
                  </span>
                </h2>
                <ul className="divide-y">
                  {items.map((c) => {
                    const has = partsOf(c);
                    const missing = PAGE_PARTS.filter((_, i) => !has[i]);
                    const retired = c.status === "deprecated";
                    return (
                      <li key={c.id}>
                        <a
                          href={`#component-${c.id}`}
                          className="group grid grid-cols-[minmax(0,1fr)] items-center gap-x-6 gap-y-3 py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:grid-cols-[13rem_minmax(0,1fr)_8.5rem]"
                        >
                          <CuiScope
                            dark={dark}
                            className={cn(
                              "pointer-events-none flex h-28 items-center justify-center overflow-hidden rounded-lg border bg-(--cui-subtle) transition-colors group-hover:border-foreground/25",
                              retired && "opacity-50 grayscale",
                            )}
                          >
                            <div className="scale-[0.8]">
                              <ComponentThumb id={c.id} />
                            </div>
                          </CuiScope>
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                              <span className="text-[17px] font-semibold tracking-[-0.01em] decoration-foreground/30 underline-offset-4 group-hover:underline">
                                {c.name}
                              </span>
                              <code className="font-mono text-xs text-muted-foreground">
                                {c.machine}
                              </code>
                            </p>
                            <p className="mt-1 line-clamp-2 max-w-[56ch] text-sm leading-relaxed text-pretty text-foreground/75">
                              {c.summary}
                            </p>
                            {retired ? (
                              <p className="mt-2 text-sm text-muted-foreground">
                                Replaced by {components.find((x) => x.id === c.replacedBy)?.name}
                              </p>
                            ) : (
                              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                                <PageMark has={has} className="size-[18px] text-foreground" />
                                {missing.length
                                  ? `Needs ${missing.join(", ").toLowerCase()}`
                                  : "All four parts written"}
                              </p>
                            )}
                          </div>
                          <div className="flex items-baseline gap-x-4 md:block md:self-stretch md:border-l md:pt-1 md:pl-6">
                            <p className="flex items-baseline gap-1.5">
                              <span className="text-xl leading-none font-semibold tracking-[-0.02em] tabular">
                                {c.requests}
                              </span>
                              <span className="text-sm text-muted-foreground">requests</span>
                            </p>
                            <StatusLabel
                              status={c.status}
                              className="text-sm text-muted-foreground md:mt-2"
                            />
                          </div>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {list.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No components match “{query}”. Clear the filter to see all {components.length}.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function twigFor(
  p: Required<Pick<CButtonProps, "variant" | "size" | "label">> & {
    icon: boolean;
    disabled: boolean;
    loading: boolean;
  },
) {
  const args: Record<string, string> = {};
  if (p.variant !== "secondary") args.variant = p.variant;
  if (p.size !== "md") args.size = p.size;
  args.label = p.label;
  if (p.icon) args.icon = "plus";
  let s = includeSnippet("charged_ui:button", args);
  const flags = [p.disabled && "disabled: true", p.loading && "loading: true"].filter(Boolean);
  if (flags.length) s = s.replace(" }) }}", `, ${flags.join(", ")} }) }}`);
  return s;
}

function htmlFor(p: {
  variant: string;
  size: string;
  label: string;
  icon: boolean;
  disabled: boolean;
  loading: boolean;
}) {
  const attrs = [`class="c-button c-button--${p.variant} c-button--${p.size}"`, `type="button"`];
  if (p.loading) attrs.push(`aria-busy="true"`);
  if (p.disabled) attrs.push("disabled");
  const icon = p.loading
    ? `\n  <span class="c-spinner" aria-hidden="true"></span>`
    : p.icon
      ? `\n  <svg class="c-icon" aria-hidden="true"><use href="#plus"></use></svg>`
      : "";
  return `<button ${attrs.join(" ")}>${icon}${icon ? "\n  " : ""}${p.label}${icon ? "\n" : ""}</button>`;
}

/** A preview follows the app theme until someone flips it. */
function useCanvasTheme() {
  const { dark } = useStore();
  const [canvasDark, setCanvasDark] = React.useState(dark);
  React.useEffect(() => setCanvasDark(dark), [dark]);
  return [canvasDark, setCanvasDark] as const;
}

/** Code that sits under a preview, inside the same frame. */
function FramedCode(props: React.ComponentProps<typeof CodeBlock>) {
  return <CodeBlock {...props} className="rounded-none border-x-0 border-b-0" />;
}

/**
 * The live preview, its controls, and its code as one object. The canvas uses
 * the documented system’s own surface color, so Light and Dark show the
 * component the way a site would.
 */
function PreviewFrame({
  dark,
  onDarkChange,
  controls,
  code,
  children,
}: {
  dark: boolean;
  onDarkChange: (dark: boolean) => void;
  controls?: React.ReactNode;
  code: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className={cn("grid", controls && "lg:grid-cols-[minmax(0,1fr)_15rem]")}>
        <CuiScope
          dark={dark}
          className="relative flex min-h-52 items-center justify-center bg-(--cui-subtle) px-6 py-14 transition-colors sm:min-h-64 sm:py-16"
        >
          <SegmentedControl
            value={dark ? "dark" : "light"}
            onChange={(v) => onDarkChange(v === "dark")}
            aria-label="Preview background"
            className="absolute top-3 right-3"
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
          {children}
        </CuiScope>
        {controls && (
          <div className="grid content-start gap-4 border-t p-4 lg:border-t-0 lg:border-l">
            {controls}
          </div>
        )}
      </div>
      {code}
    </div>
  );
}

const VARIANTS = (["primary", "secondary", "ghost", "danger"] as const).map((v) => ({
  value: v,
  label: v,
}));

/** Prop names are literal code, so the controls label them in mono. */
const PROP_LABEL = "font-mono text-xs font-normal text-muted-foreground";

function ButtonPlayground() {
  const [canvasDark, setCanvasDark] = useCanvasTheme();
  const [variant, setVariant] = React.useState<NonNullable<CButtonProps["variant"]>>("primary");
  const [size, setSize] = React.useState<NonNullable<CButtonProps["size"]>>("md");
  const [label, setLabel] = React.useState("Save changes");
  const [icon, setIcon] = React.useState(false);
  const [disabled, setDisabled] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [lang, setLang] = React.useState("Twig");
  const state = { variant, size, label: label || "Button", icon, disabled, loading };
  const labelWords = label.trim().split(/\s+/).filter(Boolean).length;
  const vague = /^(click here|submit|ok|go)$/i.test(label.trim());

  return (
    <PreviewFrame
      dark={canvasDark}
      onDarkChange={setCanvasDark}
      controls={
        <>
          <div className="grid gap-1.5">
            <Label className={PROP_LABEL}>variant</Label>
            <Select
              items={VARIANTS}
              value={variant}
              onValueChange={(v) => v && setVariant(v as typeof variant)}
            >
              <SelectTrigger className="w-full font-mono text-xs" aria-label="variant">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VARIANTS.map((v) => (
                  <SelectItem key={v.value} value={v.value} className="font-mono text-xs">
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className={PROP_LABEL}>size</Label>
            <ToggleGroup
              variant="outline"
              size="sm"
              value={[size]}
              onValueChange={(v: string[]) => v[0] && setSize(v[0] as typeof size)}
              className="w-full"
            >
              {(["sm", "md", "lg"] as const).map((v) => (
                <ToggleGroupItem key={v} value={v} className="flex-1 font-mono text-xs">
                  {v}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pg-label" className={PROP_LABEL}>
              label
            </Label>
            <Input
              id="pg-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              aria-invalid={vague || labelWords > 3 || undefined}
            />
            {(vague || labelWords > 3) && (
              <p className="text-xs text-bad">
                {vague
                  ? "Breaks a rule: say what happens, like “Save changes”."
                  : "Breaks a rule: three words or fewer."}
              </p>
            )}
          </div>
          <div className="grid gap-2.5">
            {(
              [
                ["icon", icon, setIcon],
                ["disabled", disabled, setDisabled],
                ["loading", loading, setLoading],
              ] as const
            ).map(([name, value, set]) => (
              <div key={name} className="flex items-center justify-between">
                <Label htmlFor={`pg-${name}`} className={PROP_LABEL}>
                  {name}
                </Label>
                <Switch
                  id={`pg-${name}`}
                  size="sm"
                  checked={value}
                  onCheckedChange={(v: boolean) => set(v)}
                />
              </div>
            ))}
          </div>
        </>
      }
      code={
        <FramedCode
          code={lang === "Twig" ? twigFor(state) : htmlFor(state)}
          header={
            <SegmentedControl
              value={lang}
              onChange={setLang}
              aria-label="Code language"
              className="-ml-2"
              options={[
                { value: "Twig", label: "Twig" },
                { value: "HTML", label: "HTML" },
              ]}
            />
          }
          wrap
        />
      }
    >
      <CButton {...state} />
    </PreviewFrame>
  );
}

function StaticPreview({ c }: { c: ComponentDoc }) {
  const [canvasDark, setCanvasDark] = useCanvasTheme();
  const variant = c.props.find((p) => p.name === "variant" || p.name === "tone");
  const label = c.props.find(
    (p) => p.name === "label" || p.name === "title" || p.name === "heading",
  );
  const args: Record<string, string> = {};
  if (variant) args[variant.name] = variant.type.split(" | ")[0];
  if (label) args[label.name] = "Example";
  return (
    <PreviewFrame
      dark={canvasDark}
      onDarkChange={setCanvasDark}
      code={<FramedCode code={includeSnippet(c.machine, args)} header={<span>Twig</span>} wrap />}
    >
      <div className={cn(c.status === "deprecated" && "opacity-60")}>
        <ComponentThumb id={c.id} />
      </div>
    </PreviewFrame>
  );
}

/* ---------------------------------------------------------------- People */

/** What the schema says about the component, and what its page still needs. */
function MetaRow({ c }: { c: ComponentDoc }) {
  const has = partsOf(c);
  const missing = PAGE_PARTS.filter((_, i) => !has[i]);
  const facts: [string, React.ReactNode][] = [
    ["Status", <StatusLabel status={c.status} />],
    ["Category", c.category],
    ["Machine name", <code className="font-mono text-[13px]">{c.machine}</code>],
  ];
  if (c.status === "deprecated") return <Facts className="mt-5" items={facts} />;
  facts.push(
    missing.length
      ? ["Still needs", listed([...missing]).toLowerCase()]
      : ["Agent requests", `${c.requests} this week`],
  );
  return <Facts className="mt-5" items={facts} />;
}

function RelatedLinks({ ids }: { ids: string[] }) {
  // Keep the order the doc gives.
  const documented = ids
    .map((id) => components.find((x) => x.id === id))
    .filter((x): x is ComponentDoc => !!x);
  const missing = ids
    .filter((id) => !components.some((x) => x.id === id))
    .map((id) => id[0].toUpperCase() + id.slice(1).replace(/-/g, " "));
  return (
    <p className={proseClass}>
      {documented.map((r, i) => (
        <React.Fragment key={r.id}>
          {i > 0 && ", "}
          <a href={`#component-${r.id}`} className={linkClass}>
            {r.name}
          </a>
        </React.Fragment>
      ))}
      {documented.length > 0 && missing.length > 0 && ". "}
      {missing.length > 0 && (
        <span className="text-muted-foreground">
          {listed(missing)} {missing.length > 1 ? "aren’t" : "isn’t"} documented yet.
        </span>
      )}
    </p>
  );
}

/**
 * A component's page. The preview, props, tokens, and related components come from its
 * schema; between them, the written page is its MDX file in the shared editor, always
 * editable, with its examples as cards.
 */
function ComponentPeople({ c, written }: { c: ComponentDoc; written: React.ReactNode }) {
  return (
    <div className="grid gap-14">
      <section id="sec-preview" className="scroll-mt-20">
        {c.id === "button" ? <ButtonPlayground /> : <StaticPreview c={c} />}
      </section>

      <section aria-label="Written page" className="min-w-0">
        {written}
      </section>

      <DocSection
        k="props"
        id="sec-props"
        title="Props"
        description={
          <>
            From <code className="font-mono text-[13px]">{c.file}</code>
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-9 pl-0 text-xs font-medium text-muted-foreground">
                Prop
              </TableHead>
              <TableHead className="hidden h-9 text-xs font-medium text-muted-foreground md:table-cell">
                Default
              </TableHead>
              <TableHead className="h-9 pr-0 text-xs font-medium text-muted-foreground">
                Description
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {c.props.map((p) => (
              <TableRow key={p.name} className="hover:bg-transparent">
                <TableCell className="py-3.5 pl-0 align-top">
                  <div className="flex items-baseline gap-2">
                    <code className="font-mono text-[13px] font-medium">{p.name}</code>
                    {p.required && <span className="text-xs text-muted-foreground">Required</span>}
                  </div>
                  <div className="mt-1 max-w-48 font-mono text-xs whitespace-normal text-muted-foreground">
                    {p.type}
                  </div>
                  {p.default && (
                    <div className="mt-1 text-xs text-muted-foreground md:hidden">
                      Default <code className="font-mono">{p.default}</code>
                    </div>
                  )}
                </TableCell>
                <TableCell className="hidden py-3.5 align-top font-mono text-xs text-muted-foreground md:table-cell">
                  {p.default ?? ""}
                </TableCell>
                <TableCell className="py-3.5 pr-0 align-top text-sm whitespace-normal">
                  {p.description}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {c.slots && (
          <div className="mt-8">
            <h3 className="text-sm font-semibold">Slots</h3>
            <dl className="mt-3 grid gap-2 text-sm">
              {c.slots.map((s) => (
                <div key={s.name} className="flex gap-3">
                  <dt>
                    <code className="font-mono text-[13px] font-medium">{s.name}</code>
                  </dt>
                  <dd className="text-muted-foreground">{s.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {c.id === "button" && (
          <p className="mt-4 text-xs text-muted-foreground">
            Agents asked “Is there a danger variant for Button?” 6 times. This table answered it.
          </p>
        )}
      </DocSection>

      {c.tokens?.length ? (
        <DocSection k="tokens" id="sec-tokens" title="Tokens">
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {c.tokens.map((id) => {
              const t = tokens.find((x) => x.id === id);
              return (
                <li key={id} className="flex items-center gap-3 border-b py-2.5">
                  {t?.group === "color" ? (
                    <span
                      className="size-4 shrink-0 rounded-[5px] ring-1 ring-foreground/10 ring-inset"
                      style={{ background: t.value }}
                    />
                  ) : (
                    <span className="size-4 shrink-0" aria-hidden />
                  )}
                  <a
                    href="#tokens"
                    className="truncate font-mono text-[13px] underline-offset-4 hover:underline"
                  >
                    {id}
                  </a>
                  <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">
                    {t?.value}
                  </span>
                </li>
              );
            })}
          </ul>
        </DocSection>
      ) : null}

      {c.related?.length ? (
        <DocSection k="related" title="Related">
          <RelatedLinks ids={c.related} />
        </DocSection>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- Detail */

/** The page's opening paragraph is its summary, edited as the description under the title. */
function splitSummary(body: string) {
  // A page can be nothing but its summary, so the end of the file ends the paragraph too.
  const m = body.match(/^(?![#<`>|-])(\S[^\n]*(?:\n(?!\n)[^\n]+)*)(?:\n\n|\s*$)/);
  return m ? { summary: m[1], rest: body.slice(m[0].length) } : { summary: "", rest: body };
}

function joinSummary(summary: string, rest: string) {
  return summary.trim() ? `${summary.trim()}\n\n${rest}` : rest;
}

/** Whether a page has any of the headings this part would add. */
const startedIn = (headings: Heading[], part: Part) =>
  outline(part.body).some((h) => headings.some((own) => own.id === h.id));

export function ComponentDetail({ id }: { id: string }) {
  const { resolved, files, saved, setFile } = useStore();
  const [format, setFormat] = React.useState("Markdown");
  const pages = useDesignTargets();
  const schema = components.find((x) => x.id === id);
  if (!schema)
    return (
      <Missing
        title="There’s no component here"
        about="Nothing in Charged UI has this address."
        to="components"
        action="See every component"
      />
    );

  const original = saved[id] ?? "";
  const text = files[id] ?? original;
  const changed = text !== original;
  const { lines, body } = splitFrontmatter(text);
  // A page nobody has written starts with what the schema already knows.
  const front = text ? lines : newComponentFront(id);
  // With no summary, the first line written on the page would be read back as one, and jump
  // up out of the writer's hands. So words stay in the field they were typed in.
  const [typed, setTyped] = React.useState({ summary: "", rest: "" });
  const { summary, rest } =
    joinSummary(typed.summary, typed.rest).trim() === body.trim() ? typed : splitSummary(body);
  const write = (nextSummary: string, nextRest: string) => {
    setTyped({ summary: nextSummary, rest: nextRest });
    setFile(
      id,
      !original && !nextSummary.trim() && !nextRest.trim()
        ? ""
        : joinFrontmatter({ lines: front, body: joinSummary(nextSummary, nextRest) }),
    );
  };

  // What people see and agents get, read from the text as it is now.
  const c = withWritten(schema, text);
  const has = partsOf(c);
  const headings = outline(rest).filter((h) => h.depth < 4);
  const parts = componentParts(id).filter(
    // One that's been started has its heading, even with nothing under it yet.
    (part) =>
      !has[PAGE_PARTS.findIndex((name) => name === part.name)] && !startedIn(headings, part),
  );
  const sections: Heading[] = [
    { id: "preview", text: "Preview", depth: 2 },
    ...headings,
    { id: "props", text: "Props", depth: 2 },
    ...(c.tokens?.length ? [{ id: "tokens", text: "Tokens", depth: 2 }] : []),
  ];

  return (
    <WrittenPage
      project="charged-ui"
      route={`component-${id}`}
      path={`docs/components/${id}.mdx`}
      updated={text !== (SAMPLE_FILES[id] ?? "") ? "Just now" : c.updated}
      title={schema.name}
      description={summary}
      onDescription={(next) => write(next, rest)}
      front={front}
      body={rest}
      onBody={(next) => write(summary, next)}
      markdown={text}
      pages={pages}
      mdx
      changed={changed}
      sections={sections}
      parts={c.status === "deprecated" ? [] : parts}
      notice={
        <>
          <MetaRow c={c} />
          {c.replacedBy && (
            <Alert className="mt-6">
              <CircleAlertIcon />
              <AlertTitle>Deprecated</AlertTitle>
              <AlertDescription>
                Use{" "}
                <a
                  href={`#component-${c.replacedBy}`}
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  {components.find((x) => x.id === c.replacedBy)?.name}
                </a>{" "}
                instead. Agents are told the same thing.
              </AlertDescription>
            </Alert>
          )}
        </>
      }
      frame={(written) => <ComponentPeople c={c} written={written} />}
      agent={{
        lines: format === "JSON" ? componentJSON(c, { resolved }) : componentLines(c, { resolved }),
        note: `What a coding agent receives when it asks for ${c.name}, built from the same file as this page.`,
        request: (
          <>
            <span className="text-muted-foreground">mcp</span> get_component{" "}
            <span className="text-muted-foreground">{`{ "name": "${c.id}" }`}</span>
          </>
        ),
        formats: ["Markdown", "JSON"],
        format,
        onFormat: setFormat,
      }}
    />
  );
}
