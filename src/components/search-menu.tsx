// ⌘K: every page by its name or its words, the questions nobody has answered, and the things
// Corpus can do. Before anything is typed it's the pages you were last on.
import * as React from "react";
import {
  BookOpenIcon,
  ComponentIcon,
  CopyIcon,
  FileTextIcon,
  GitCompareIcon,
  HashIcon,
  InboxIcon,
  KeyboardIcon,
  LayoutGridIcon,
  MoonIcon,
  PlugIcon,
  PlusIcon,
  Settings2Icon,
  SunIcon,
  SwatchBookIcon,
} from "lucide-react";
import { z } from "zod";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { toast } from "@/components/ui/toast";
import { copyText } from "@/components/common";
import { KindMark } from "@/components/petals";
import { showShortcuts } from "@/components/shortcuts";
import { dirOf } from "@/data/handbook-pages";
import { components, tokens, workspace } from "@/data/workspace";
import { showChanges, useChanges } from "@/lib/changes";
import { useInbox } from "@/lib/inbox";
import { MOD, isMod } from "@/lib/keys";
import { useGuides } from "@/lib/link-targets";
import { createPage } from "@/lib/page-actions";
import { useDocsProjects } from "@/lib/pages";
import { useProjects } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { marked, search, type Searchable } from "@/lib/search";
import { kept } from "@/lib/shared";
import { useStore } from "@/lib/store";
import { times } from "@/lib/time";
import { splitFrontmatter } from "@core/markdown/frontmatter";

type Icon = React.ComponentType<{ className?: string }>;
type Findable = Searchable & { icon: Icon };

/** Every written page in the library, with its words as they are now. */
function useFindable(): Findable[] {
  const projects = useDocsProjects();
  const guides = useGuides();
  const { files } = useStore();
  return React.useMemo(
    () => [
      ...projects.flatMap((d) =>
        d.pages.map((p) => ({
          route: `${d.id}-${p.id}`,
          title: p.title || "Untitled",
          place: `${d.name}, ${p.folder}`,
          description: p.description,
          body: p.body,
          icon: FileTextIcon,
        })),
      ),
      ...guides.map((g) => ({
        route: `guide-${g.id}`,
        title: g.title,
        place: `${workspace.name}, Guidelines`,
        description: g.description,
        body: splitFrontmatter(g.text).body,
        icon: BookOpenIcon,
      })),
      ...components.map((c) => ({
        route: `component-${c.id}`,
        title: c.name,
        place: `${workspace.name}, Components`,
        description: c.summary,
        body: splitFrontmatter(files[c.id] ?? "").body,
        also: `${c.machine} ${c.category}`,
        icon: ComponentIcon,
      })),
    ],
    // Guidelines come out of the files, so they change together.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, files],
  );
}

/** The pages last opened, newest first. */
const recent = kept("corpus.recent", z.array(z.string()), []);
const RECENT = 6;

/** Remembers each page as it's opened. */
export function useRecent(route: string) {
  React.useEffect(() => {
    if (!/^(?:component|guide|handbook|help)-/.test(route)) return;
    recent.set((now) => [route, ...now.filter((r) => r !== route)].slice(0, RECENT + 1));
  }, [route]);
}

function Marked({ text, query }: { text: string; query: string }) {
  return marked(text, query).map((p, i) =>
    p.hit ? (
      <mark key={i} className="bg-transparent font-semibold text-foreground">
        {p.text}
      </mark>
    ) : (
      <React.Fragment key={i}>{p.text}</React.Fragment>
    ),
  );
}

type Action = { id: string; label: string; icon: Icon; words: string; run: () => void };

function Results({ query, route, close }: { query: string; route: string; close: () => void }) {
  const { dark, setTheme } = useStore();
  const pages = useFindable();
  const projects = useProjects();
  const docs = useDocsProjects();
  const inbox = useInbox();
  const changes = useChanges();
  const last = recent.use();
  const typed = query.trim();
  const go = (to: string, section?: string) => {
    close();
    navigate(to, section);
  };

  const actions: Action[] = [
    ...projects.map((p) => ({
      id: p.id,
      label: p.name,
      icon: (props: { className?: string }) => <KindMark kind={p.kind} {...props} />,
      words: `project open ${p.description}`,
      run: () => go(p.home),
    })),
    {
      id: "inbox",
      label: "Inbox",
      icon: InboxIcon,
      words: "questions notes review",
      run: () => go("inbox"),
    },
    ...(changes.length
      ? [
          {
            id: "changes",
            label: "See what changed",
            icon: GitCompareIcon,
            words: "changes diff commit edited discard",
            run: () => {
              close();
              showChanges();
            },
          },
        ]
      : []),
    {
      id: "components",
      label: "Components",
      icon: ComponentIcon,
      words: "design system gallery",
      run: () => go("components"),
    },
    {
      id: "tokens",
      label: "Tokens",
      icon: SwatchBookIcon,
      words: "colors spacing type radius figma",
      run: () => go("tokens"),
    },
    {
      id: "projects",
      label: "All projects",
      icon: LayoutGridIcon,
      words: "dashboard library",
      run: () => go("projects"),
    },
    {
      id: "plugins",
      label: "Plugins",
      icon: PlugIcon,
      words: "claude codex cursor ai tools connect",
      run: () => go("plugins"),
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings2Icon,
      words: "license publishing appearance palette ai key",
      run: () => go("workspace"),
    },
    {
      id: "mcp",
      label: "Copy MCP endpoint",
      icon: CopyIcon,
      words: "url connect agent",
      run: async () => {
        close();
        if (await copyText(workspace.mcp))
          toast.add({ title: "MCP endpoint copied", description: workspace.mcp });
      },
    },
    {
      id: "theme",
      label: `Switch to ${dark ? "light" : "dark"} theme`,
      icon: dark ? SunIcon : MoonIcon,
      words: "toggle dark light mode appearance",
      run: () => {
        setTheme(dark ? "light" : "dark");
        close();
      },
    },
    {
      id: "keys",
      label: "Keyboard shortcuts",
      icon: KeyboardIcon,
      words: "help keys",
      run: () => {
        close();
        showShortcuts();
      },
    },
  ];
  const starts = (text: string) =>
    typed
      .toLowerCase()
      .split(/\s+/)
      .every((w) => ` ${text.toLowerCase()}`.includes(` ${w}`));

  const row = (a: Action) => (
    <CommandItem key={a.id} value={`action ${a.id}`} onSelect={a.run} className="h-9">
      <a.icon className="size-4" />
      <span className="truncate">{a.label}</span>
      <CommandShortcut />
    </CommandItem>
  );
  const page = (
    p: Findable,
    hit?: { section: { id: string; text: string } | null; snippet: string | null },
  ) => (
    <CommandItem
      key={p.route}
      value={`page ${p.route}`}
      onSelect={() => go(p.route, hit?.section?.id)}
      className="items-start py-2"
    >
      <p.icon className="mt-0.5 size-4 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-3">
          <span className="truncate font-medium">
            {hit ? <Marked text={p.title} query={typed} /> : p.title}
          </span>
          <CommandShortcut className="max-w-[60%] shrink-0 truncate tracking-normal max-sm:hidden">
            {p.place}
          </CommandShortcut>
        </span>
        {hit?.snippet && (
          <span className="mt-0.5 line-clamp-2 text-[13px] leading-5 text-muted-foreground">
            {hit.section && (
              <span className="mr-1.5 inline-flex items-center gap-0.5 font-medium text-foreground/80">
                <HashIcon className="size-3" />
                <Marked text={hit.section.text} query={typed} />
              </span>
            )}
            <Marked text={hit.snippet} query={typed} />
          </span>
        )}
      </span>
    </CommandItem>
  );
  const question = (i: (typeof inbox)[number]) => (
    <CommandItem
      key={i.id}
      value={`inbox ${i.id}`}
      onSelect={() => go(`inbox-${i.id}`)}
      className="h-9"
    >
      <span className="grid size-4 place-items-center">
        <span className="size-1.5 rounded-full bg-bad" />
      </span>
      <span className="truncate">{typed ? <Marked text={i.title} query={typed} /> : i.title}</span>
      <CommandShortcut className="shrink-0 tracking-normal">
        {i.asks ? `Asked ${times(i.asks)}` : "To review"}
      </CommandShortcut>
    </CommandItem>
  );

  if (!typed) {
    const open = last
      .filter((r) => r !== route)
      .map((r) => pages.find((p) => p.route === r))
      .filter((p) => !!p)
      .slice(0, RECENT);
    return (
      <>
        {open.length > 0 && (
          <CommandGroup heading="Recent">{open.map((p) => page(p))}</CommandGroup>
        )}
        {inbox.length > 0 && (
          <CommandGroup heading="Waiting in the inbox">
            {inbox.slice(0, 3).map(question)}
          </CommandGroup>
        )}
        <CommandGroup heading="Go to">
          {actions.filter((a) => a.id !== "inbox" && a.id !== "theme" && a.id !== "keys").map(row)}
        </CommandGroup>
      </>
    );
  }

  const hits = search(typed, pages, 8);
  const asks = inbox.filter((i) => starts(i.title)).slice(0, 4);
  const doing = actions.filter((a) => starts(`${a.label} ${a.words}`)).slice(0, 5);
  const values = tokens
    .filter((t) => starts(t.id.replace(/[.-]/g, " ")) || t.id.includes(typed))
    .slice(0, 5);
  // A new page goes where you are, or in the first docs project from anywhere else.
  const at = docs.find((d) => route === d.id || route.startsWith(`${d.id}-`)) ?? docs[0];
  const here = at.pages.find((p) => `${at.id}-${p.id}` === route) ?? at.pages[0];
  const none = !hits.length && !asks.length && !doing.length && !values.length;
  return (
    <>
      {none && (
        <p className="px-3 pt-5 pb-4 text-sm text-pretty text-muted-foreground">
          Nothing says “{typed}” yet. An AI tool asking the same thing would come up empty too.
        </p>
      )}
      {hits.length > 0 && (
        <CommandGroup heading="Pages">{hits.map((h) => page(h.page, h))}</CommandGroup>
      )}
      {asks.length > 0 && (
        <CommandGroup heading="Waiting in the inbox">{asks.map(question)}</CommandGroup>
      )}
      {values.length > 0 && (
        <CommandGroup heading="Tokens">
          {values.map((t) => (
            <CommandItem
              key={t.id}
              value={`token ${t.id}`}
              onSelect={() => go("tokens")}
              className="h-9"
            >
              {t.group === "color" ? (
                <span
                  className="size-4 rounded-[5px] ring-1 ring-foreground/10 ring-inset"
                  style={{ background: t.value }}
                />
              ) : (
                <SwatchBookIcon />
              )}
              <span className="font-mono text-[13px]">{t.id}</span>
              <CommandShortcut className="font-mono tracking-normal">{t.value}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      )}
      {doing.length > 0 && <CommandGroup heading="Go to">{doing.map(row)}</CommandGroup>}
      <CommandGroup heading="Write it">
        <CommandItem
          value="create page"
          className="h-9"
          onSelect={() => {
            close();
            createPage(at.id, dirOf(here.path), typed[0].toUpperCase() + typed.slice(1));
          }}
        >
          <PlusIcon />
          <span className="truncate">New page called “{typed}”</span>
          <CommandShortcut className="shrink-0 tracking-normal max-sm:hidden">
            {at.name}, {here.folder}
          </CommandShortcut>
        </CommandItem>
      </CommandGroup>
    </>
  );
}

export function SearchMenu({ route }: { route: string }) {
  const { commandOpen, setCommandOpen } = useStore();
  const [query, setQuery] = React.useState("");
  const list = React.useRef<HTMLDivElement>(null);
  useRecent(route);

  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // Only ⌘ on a Mac, where Ctrl+K deletes to the end of the line.
      if (e.key.toLowerCase() !== "k" || !isMod(e) || e.shiftKey) return;
      // Inside the editor, ⌘K makes a link instead.
      if (e.target instanceof Element && e.target.closest("[data-docs-editor]")) return;
      e.preventDefault();
      setCommandOpen(true);
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [setCommandOpen]);

  const close = () => setCommandOpen(false);
  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={setCommandOpen}
      onOpenChangeComplete={(open: boolean) => !open && setQuery("")}
      title="Search"
      description="Search every page, question, and action"
      // The top stays put while results come and go. Phones keep it clear of the keyboard.
      className="top-[calc(env(safe-area-inset-top,0px)+0.75rem)] sm:top-[14svh] sm:max-w-[640px]"
    >
      {/* Results arrive ranked, so the menu only has to show them. */}
      <Command shouldFilter={false} className="p-0">
        <CommandInput
          placeholder="Search pages, questions, and actions"
          value={query}
          onValueChange={(next) => {
            setQuery(next);
            list.current?.scrollTo({ top: 0 });
          }}
          className="text-[15px]!"
        />
        <CommandList ref={list} className="max-h-[min(58svh,460px)] pb-1">
          {commandOpen && <Results query={query} route={route} close={close} />}
        </CommandList>
        <p className="flex items-center gap-4 border-t px-3.5 py-2 text-xs text-muted-foreground max-sm:hidden">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> Move
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>Enter</Kbd> Open
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <Kbd>{MOD}K</Kbd> From anywhere
          </span>
        </p>
      </Command>
    </CommandDialog>
  );
}
