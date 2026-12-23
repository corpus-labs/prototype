// Exploration: a project's home is a page, not a dashboard. What it is, what's waiting on a
// person, and an index of what's in it. The weekly numbers live in Settings, under Agents and
// MCP, and the questions in the inbox. See docs/decisions/proposed-library-and-inbox.md.
import { CopyIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ComponentThumb, CuiScope } from "@/components/charged-ui";
import { Dot, Section, StatusLabel, copyText, linkClass } from "@/components/common";
import { Petal, useLit } from "@/components/petals";
import { HomeHeader, useProjectMap } from "@/components/project-home";
import { components, guidelineFiles, tokens, workspace } from "@/data/workspace";
import { navigate } from "@/lib/router";
import { PAGE_PARTS, partsOf, useComponentDocs } from "@/lib/component-docs";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { InboxNotice } from "@/pages/inbox";

/** Each component's committed page against the four parts it should have. */
function useCoverage() {
  return useComponentDocs().map((c) => ({ c, has: partsOf(c) }));
}

/**
 * Every component against the four parts of its page. A grid shows which page is thin,
 * where four progress bars only said how many were.
 */
function Coverage({ rows }: { rows: ReturnType<typeof useCoverage> }) {
  const thin = rows.filter((r) => r.c.status !== "deprecated" && r.has.includes(false));
  return (
    <>
      <table className="hidden w-full border-collapse text-sm sm:table">
        <thead>
          <tr className="border-b text-left text-[13px] text-muted-foreground">
            <th className="py-2 pr-4 font-normal">Component</th>
            {PAGE_PARTS.map((p) => (
              <th key={p} className="w-28 py-2 font-normal">
                {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ c, has }) => {
            const retired = c.status === "deprecated";
            return (
              <tr key={c.id} className="border-b">
                <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                  <a
                    href={`#component-${c.id}`}
                    className={cn(linkClass, "font-normal", retired && "text-muted-foreground")}
                  >
                    {c.name}
                  </a>
                  {retired && (
                    <span className="ml-2 text-[13px] text-muted-foreground">Deprecated</span>
                  )}
                </th>
                {has.map((ok, i) => (
                  <td key={PAGE_PARTS[i]} className="py-2.5">
                    {/* The same signs as everywhere else: filled is there, an outline isn't yet. */}
                    <span
                      className={cn(
                        "flex items-center gap-2.5",
                        ok
                          ? "text-foreground/80"
                          : retired
                            ? "text-muted-foreground/60"
                            : "text-warn",
                      )}
                    >
                      <Petal state={ok ? "full" : "none"} className="h-[15px]" />
                      <span className={cn(ok && "sr-only")}>
                        {ok ? "Written" : retired ? "None" : "Missing"}
                      </span>
                    </span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {/* Phones have no room for five columns, so they list only the thin pages. */}
      <ul className="divide-y border-y text-sm sm:hidden">
        {thin.length === 0 && <li className="py-3">Every component page is complete.</li>}
        {thin.map(({ c, has }) => (
          <li key={c.id} className="flex items-baseline justify-between gap-4 py-3">
            <a href={`#component-${c.id}`} className={cn(linkClass, "font-normal")}>
              {c.name}
            </a>
            <span className="text-right text-warn">
              Missing{" "}
              {PAGE_PARTS.filter((_, i) => !has[i])
                .join(", ")
                .toLowerCase()}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Charged UI's home: what it is, what's waiting, then its components, guidelines, and tokens. */
export function Overview() {
  const { commits, dark } = useStore();
  const rows = useCoverage();
  const live = rows.filter((r) => r.c.status !== "deprecated");
  const complete = live.filter((r) => !r.has.includes(false)).length;
  const groups = ["type", "space", "radius"].map(
    (g) => [g, tokens.filter((t) => t.group === g).length] as const,
  );
  const colors = tokens.filter((t) => t.group === "color");
  const items = useProjectMap("charged-ui");
  const { lit, setLit, props: point } = useLit();

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 md:px-8 md:py-12">
      <HomeHeader
        title={workspace.name}
        description={workspace.description}
        items={items}
        lit={lit}
        onLit={setLit}
        facts={[
          ["Site", workspace.site],
          [
            "Branch",
            <Dot tone="good">
              <span>
                <code className="font-mono text-[13px]">{workspace.branch}</code>, in sync
              </span>
            </Dot>,
          ],
          ["Built", commits[0].when.toLowerCase()],
        ]}
        actions={
          <>
            <Button onClick={() => navigate("agents")}>Connect an AI tool</Button>
            <Button
              variant="outline"
              onClick={async () => {
                if (await copyText(workspace.mcp))
                  toast.add({ title: "MCP endpoint copied", description: workspace.mcp });
              }}
            >
              <CopyIcon />
              Copy MCP endpoint
            </Button>
          </>
        }
      />

      <InboxNotice project={workspace.name} className="mt-10" />

      <div className="mt-14 grid gap-16">
        <Section
          title="Components"
          aside={
            <a href="#components" className={linkClass}>
              All {components.length}
            </a>
          }
        >
          {/* One sheet of specimens: every component drawn live, on its own system's surface. */}
          <div className="@container overflow-hidden rounded-xl border">
            <ul className="-mr-px -mb-px grid grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-4">
              {components.map((c) => (
                <li key={c.id} className="min-w-0 border-r border-b">
                  <a
                    href={`#component-${c.id}`}
                    className={cn(
                      "group flex h-full flex-col transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted",
                      lit === `component-${c.id}` && "bg-muted/60",
                    )}
                    {...point(`component-${c.id}`)}
                  >
                    <CuiScope
                      dark={dark}
                      className={cn(
                        "pointer-events-none flex h-36 items-center justify-center overflow-hidden bg-(--cui-subtle)",
                        c.status === "deprecated" && "opacity-50 grayscale",
                      )}
                    >
                      <div className="scale-[0.8]">
                        <ComponentThumb id={c.id} />
                      </div>
                    </CuiScope>
                    <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 px-4 py-3">
                      <span className="text-[15px] font-medium">{c.name}</span>
                      {c.status !== "stable" && (
                        <StatusLabel
                          status={c.status}
                          className="text-[13px] text-muted-foreground"
                        />
                      )}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-2 lg:gap-14">
          <Section title="Guidelines">
            <ul className="divide-y border-y">
              {guidelineFiles.map((g) => (
                <li key={g.id}>
                  <a
                    href={`#guide-${g.id}`}
                    className="group block py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    {...point(`guide-${g.id}`)}
                  >
                    <span
                      className={cn(
                        "block text-[15px] font-medium underline-offset-4 group-hover:underline",
                        lit === `guide-${g.id}` && "underline",
                      )}
                    >
                      {g.title}
                    </span>
                    <span className="mt-0.5 block text-sm text-pretty text-muted-foreground">
                      {g.description}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>

          <div className="grid content-start gap-16">
            <Section title="Tokens">
              <a
                href="#tokens"
                className="group block outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                {...point("tokens")}
              >
                <span
                  className="flex h-16 overflow-hidden rounded-lg ring-1 ring-foreground/10"
                  aria-hidden
                >
                  {colors.map((t) => (
                    <span key={t.id} className="flex-1" style={{ background: t.value }} />
                  ))}
                </span>
                <span
                  className={cn(
                    "mt-4 block text-[15px] font-medium underline-offset-4 group-hover:underline",
                    lit === "tokens" && "underline",
                  )}
                >
                  {tokens.length} tokens, synced from Figma
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {colors.length} colors, {groups.map(([g, n]) => `${n} ${g}`).join(", ")}
                </span>
              </a>
            </Section>

            <Section title="Recent changes">
              <ol className="divide-y border-y text-sm">
                {commits.slice(0, 4).map((c) => (
                  <li key={c.sha} className="py-2.5">
                    <p className="text-pretty">{c.message}</p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {c.author}, {c.when.toLowerCase()}{" "}
                      <code className="ml-1 font-mono text-xs">{c.sha}</code>
                    </p>
                  </li>
                ))}
              </ol>
            </Section>
          </div>
        </div>

        <Section
          title="Coverage"
          aside={
            <span className="tabular">
              {complete} of {live.length} pages complete
            </span>
          }
        >
          <Coverage rows={rows} />
        </Section>
      </div>
    </div>
  );
}
