// What's been changed and not committed, across every project, with what changed inside each
// page. Component and guideline files go through the prototype's simulated commit. Docs pages
// stay in this browser until Phase 5 can write them, and the panel says so.
import * as React from "react";
import { ChevronRightIcon, Undo2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { CorpusMark } from "@/components/corpus-logo";
import { changesPanel, discardChange, useChanges, type Change } from "@/lib/changes";
import { diffText, type DiffRow } from "@/lib/diff";
import { usePagesKept } from "@/lib/pages";
import { useProjects } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { commit } from "@/lib/store";
import { cn } from "@/lib/utils";

const KIND: Record<Change["kind"], string> = {
  edited: "Edited",
  new: "New",
  moved: "Moved",
  deleted: "Deleted",
};

const row = "border-l-[3px] py-0.5 pr-4 pl-3 whitespace-pre-wrap wrap-anywhere";

function Row({ row: r }: { row: DiffRow }) {
  if (r.kind === "gap")
    return (
      <p className="border-l-[3px] border-transparent py-1 pl-3 text-xs text-muted-foreground/80 select-none">
        {r.count === 1 ? "1 line" : `${r.count} lines`} unchanged
      </p>
    );
  if (r.kind === "change")
    return (
      <p className={cn(row, "border-warn/60 bg-muted/50")}>
        {r.parts.map((p, i) =>
          p.kind === "same" ? (
            <React.Fragment key={i}>{p.text}</React.Fragment>
          ) : p.kind === "add" ? (
            <ins key={i} className="rounded-[3px] bg-good/18 text-foreground no-underline">
              {p.text}
            </ins>
          ) : (
            <del
              key={i}
              className="rounded-[3px] bg-bad/12 text-muted-foreground decoration-bad/70"
            >
              {p.text}
            </del>
          ),
        )}
      </p>
    );
  const Line = r.kind === "add" ? "ins" : r.kind === "del" ? "del" : "p";
  return (
    <Line
      className={cn(
        row,
        "block no-underline",
        r.kind === "add"
          ? "border-good/70 bg-good/10"
          : r.kind === "del"
            ? "border-bad/60 bg-bad/8 text-muted-foreground"
            : "border-transparent text-muted-foreground",
      )}
    >
      {/* An empty line still takes a line. */}
      {r.text || " "}
    </Line>
  );
}

const unfenced = (text: string) => text.replace(/^---\n([\s\S]*?)\n---\n/, "$1\n");

function ChangeItem({
  change,
  open,
  onToggle,
}: {
  change: Change;
  open: boolean;
  onToggle: () => void;
}) {
  const { added, removed, rows } = React.useMemo(
    // The fences around the title and description aren't words anybody wrote.
    () => diffText(unfenced(change.before), unfenced(change.after)),
    [change.before, change.after],
  );
  const item = React.useRef<HTMLLIElement>(null);
  const discard = () => {
    const undo = discardChange(change);
    const id = toast.add({
      title: change.kind === "new" ? "New page removed" : "Changes discarded",
      description:
        change.kind === "new"
          ? `${change.title} is gone.`
          : `${change.title} matches its file again.`,
      actionProps: {
        children: "Undo",
        onClick: () => {
          undo();
          toast.close(id);
        },
      },
    });
  };
  return (
    <li ref={item} className="py-1">
      <div className="group/change flex items-center gap-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-2 pr-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ChevronRightIcon
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-150",
              open && "rotate-90",
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="truncate text-[15px] font-medium">{change.title}</span>
              <span className="shrink-0 text-[13px] text-muted-foreground">
                {KIND[change.kind]}
              </span>
            </span>
            <span className="mt-0.5 block truncate font-mono text-xs text-muted-foreground">
              {change.was ? `${change.was} to ${change.path}` : change.path}
            </span>
          </span>
          <span className="shrink-0 text-[13px] tabular">
            {added > 0 && <span className="text-good">+{added}</span>}
            {added > 0 && removed > 0 && " "}
            {removed > 0 && <span className="text-bad">−{removed}</span>}
          </span>
        </button>
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={discard}>
          <Undo2Icon />
          {change.kind === "deleted" ? "Restore" : "Discard"}
        </Button>
      </div>
      {open && (
        <div className="mt-1 mb-3 overflow-hidden rounded-xl border py-2 text-[13.5px] leading-6">
          {rows.map((r, i) => (
            <Row key={i} row={r} />
          ))}
          {change.route && (
            <p className="mt-2 border-t px-4 pt-2 text-[13px]">
              <button
                type="button"
                className="rounded-sm text-muted-foreground underline decoration-border underline-offset-4 outline-none hover:text-foreground hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                onClick={() => {
                  changesPanel.set({ open: false, key: null });
                  navigate(change.route!);
                }}
              >
                Open the page
              </button>
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/** Commits every changed file of the design system, through the prototype's simulated commit. */
function CommitForm({ changes }: { changes: Change[] }) {
  const [message, setMessage] = React.useState("");
  const names = changes.map((c) => c.title);
  const suggested =
    names.length === 1
      ? `${changes[0].kind === "new" ? "Add" : "Update"} ${names[0]}`
      : `Update ${names.length} pages`;
  const send = (mode: "main" | "pr") => {
    const text = message.trim() || suggested;
    const done = changes.map((c) => commit({ fileId: c.fileId!, message: text, mode }));
    setMessage("");
    toast.add(
      mode === "main"
        ? {
            type: "success",
            title: "Committed to main",
            description: `${done[0].sha}: ${text}. Agents get it on their next request.`,
          }
        : {
            title: "Pull request opened",
            description: `“${text}” is waiting for review. Readers keep the current version until it merges.`,
          },
    );
  };
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        send("main");
      }}
    >
      <Input
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={suggested}
        aria-label="Commit message"
        className="min-w-48 flex-1"
      />
      <Button type="submit">Commit to main</Button>
      <Button type="button" variant="outline" onClick={() => send("pr")}>
        Open a pull request
      </Button>
    </form>
  );
}

function PanelBody({ changes, first }: { changes: Change[]; first: string | null }) {
  const projects = useProjects();
  const kept = usePagesKept();
  // One change opens by itself. With several, the one the reader came from does.
  const [open, setOpen] = React.useState<Set<string>>(
    () => new Set([first ?? (changes.length === 1 ? changes[0].key : "")]),
  );
  const toggle = (key: string) =>
    setOpen((now) => {
      const next = new Set(now);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  if (!changes.length)
    return (
      <div className="grid flex-1 place-items-center px-8 pb-24 text-center">
        <div>
          <CorpusMark className="mx-auto size-12" />
          <p className="mt-6 text-lg font-semibold tracking-[-0.015em]">Nothing to commit</p>
          <p className="mt-1.5 text-[15px] text-pretty text-muted-foreground">
            Every page matches its repository. Edits show up here as you make them.
          </p>
        </div>
      </div>
    );
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-10 md:px-7">
      {!kept && (
        <p role="alert" className="mb-6 rounded-lg bg-warn-soft px-4 py-3 text-sm text-pretty">
          This browser is out of room, so the last edits will be lost when the tab closes. Images
          take the most space. Link to one instead, or copy the page’s Markdown somewhere safe.
        </p>
      )}
      {projects.map((project) => {
        const list = changes.filter((c) => c.project === project.id);
        if (!list.length) return null;
        const files = list.filter((c) => c.fileId);
        return (
          <section key={project.id} className="mt-8 first:mt-0">
            <h3 className="flex items-baseline justify-between gap-4 border-b pb-2 text-sm font-medium">
              {project.name}
              <span className="truncate font-mono text-xs font-normal text-muted-foreground">
                {list[0].repo}
              </span>
            </h3>
            <ul className="divide-y">
              {list.map((c) => (
                <ChangeItem
                  key={c.key}
                  change={c}
                  open={open.has(c.key)}
                  onToggle={() => toggle(c.key)}
                />
              ))}
            </ul>
            {files.length > 0 && <CommitForm changes={files} />}
          </section>
        );
      })}
      {changes.some((c) => !c.fileId) && (
        <p className="mt-6 border-t pt-4 text-[13px] text-pretty text-muted-foreground">
          Docs pages stay in this browser for now. Corpus commits them once it runs with your
          repository.
        </p>
      )}
    </div>
  );
}

export function ChangesPanel() {
  const { open, key } = changesPanel.use();
  const changes = useChanges();
  return (
    <Sheet open={open} onOpenChange={(next) => changesPanel.set((now) => ({ ...now, open: next }))}>
      <SheetContent className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="px-5 pt-6 pb-6 md:px-7">
          <SheetTitle className="text-xl font-semibold tracking-[-0.02em]">Changes</SheetTitle>
          <SheetDescription>
            {changes.length
              ? `${changes.length} ${changes.length === 1 ? "page differs" : "pages differ"} from the repository.`
              : "Nothing differs from the repository."}
          </SheetDescription>
        </SheetHeader>
        <PanelBody key={`${open}-${key}`} changes={changes} first={key} />
      </SheetContent>
    </Sheet>
  );
}
