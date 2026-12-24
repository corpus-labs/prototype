import * as React from "react";
import {
  BlocksIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  GitCompareIcon,
  InboxIcon,
  LayoutGridIcon,
  LibraryIcon,
  PlugIcon,
  SearchIcon,
  Settings2Icon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { ChangesPanel } from "@/components/changes-panel";
import { CorpusMark } from "@/components/corpus-logo";
import { LibraryTree, WorkspaceMenu } from "@/components/library-nav";
import { SearchMenu } from "@/components/search-menu";
import { Shortcuts } from "@/components/shortcuts";
import { TopbarSlot, TopbarSlots } from "@/components/topbar-slot";
import { components } from "@/data/workspace";
import { showChanges, useChanges } from "@/lib/changes";
import { useInbox } from "@/lib/inbox";
import { MOD } from "@/lib/keys";
import { useGuides } from "@/lib/link-targets";
import { useDocsProjects } from "@/lib/pages";
import { KIND_LABEL, useCurrentProject, useProjects, type ProjectSummary } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { useStore, type Base, type Theme } from "@/lib/store";
import { cn } from "@/lib/utils";

type NavKey = "overview" | "components" | "tokens" | "guidelines";

export function sectionOf(route: string): NavKey {
  if (route === "components" || route.startsWith("component-")) return "components";
  if (route === "tokens") return "tokens";
  if (route === "guidelines" || route.startsWith("guide-")) return "guidelines";
  return "overview";
}

const NAV: { key: NavKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "components", label: "Components" },
  { key: "tokens", label: "Tokens" },
  { key: "guidelines", label: "Guidelines" },
];

/** The project menu's contents: switch projects, go to all of them, or to this project's setup. */
function ProjectMenuItems({ current }: { current: ProjectSummary | null }) {
  const projects = useProjects();
  const { setOpenMobile } = useSidebar();
  const go = (route: string) => {
    setOpenMobile(false);
    navigate(route);
  };
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Projects</DropdownMenuLabel>
        {projects.map((p) => (
          <DropdownMenuItem key={p.id} onClick={() => go(p.home)}>
            <span className="grid min-w-0 leading-tight">
              <span className="truncate">{p.name}</span>
              <span className="truncate text-xs text-muted-foreground">{KIND_LABEL[p.kind]}</span>
            </span>
            {p.id === current?.id && <CheckIcon className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => go("projects")}>
        <LayoutGridIcon />
        All projects
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => go("plugins")}>
        <PlugIcon />
        Plugins
      </DropdownMenuItem>
      {current?.kind === "design-system" && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => go("workspace")}>
            <Settings2Icon />
            Project settings
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => go("integrations")}>
            <BlocksIcon />
            Integrations
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}

/** On phones there's no sidebar, so the project's name is the page title and opens the same menu. */
function ProjectMenu({ current }: { current: ProjectSummary }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="group/workspace -ml-1.5 flex h-9 min-w-0 items-center gap-1 rounded-md px-1.5 text-[15px] font-semibold tracking-tight transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground">
        <span className="truncate">{current.name}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-popup-open/workspace:rotate-180" />
      </DropdownMenuTrigger>
      {/* Offsets line the menu’s text up with the name above it. */}
      <DropdownMenuContent className="min-w-56" align="start" alignOffset={-4} sideOffset={4}>
        <ProjectMenuItems current={current} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The way down to a page, by the names the page tree uses. */
function useCrumbs(route: string): { label: string; route?: string }[] {
  const projects = useDocsProjects();
  const guides = useGuides();
  const docs = projects.find((p) => route === p.id || route.startsWith(`${p.id}-`));
  if (docs) {
    const page = docs.pages.find((p) => `${docs.id}-${p.id}` === route);
    return page ? [{ label: page.folder }, { label: page.title || "Untitled" }] : [];
  }
  const section = sectionOf(route);
  const label = NAV.find((n) => n.key === section)?.label ?? "Overview";
  const component = components.find((c) => `component-${c.id}` === route);
  const guide = guides.find((g) => `guide-${g.id}` === route);
  const page = component?.name ?? guide?.title;
  return [{ label, route: section }, ...(page ? [{ label: page }] : [])];
}

function ThemeRadio() {
  const { theme, setTheme, base, setBase } = useStore();
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(v: Theme) => setTheme(v)}>
          <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuLabel>Neutral palette</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={base} onValueChange={(v: Base) => setBase(v)}>
          {(["mist", "neutral", "zinc", "stone", "slate", "gray"] as const).map((b) => (
            <DropdownMenuRadioItem key={b} value={b} className="capitalize">
              <span
                className="size-3 rounded-full border"
                style={{ background: `var(--color-${b}-400)` }}
              />
              {b}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>
    </>
  );
}

function AppSidebar({ route }: { route: string }) {
  const { setOpenMobile } = useSidebar();
  const { setCommandOpen } = useStore();
  const inbox = useInbox();
  const changes = useChanges();
  const inInbox = route === "inbox" || route.startsWith("inbox-");

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <WorkspaceMenu />
          </SidebarMenuItem>
        </SidebarMenu>
        {/* Its own menu, so the header's gap separates it from the workspace, collapsed or not. */}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Search"
              className="text-muted-foreground"
              onClick={() => {
                setOpenMobile(false);
                setCommandOpen(true);
              }}
            >
              <SearchIcon />
              <span>Search</span>
              <Kbd className="ml-auto group-data-[collapsible=icon]:hidden max-md:hidden">
                {MOD}K
              </Kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={inInbox}
              tooltip="Inbox"
              render={<a href="#inbox" onClick={() => setOpenMobile(false)} />}
            >
              <InboxIcon />
              <span>Inbox</span>
            </SidebarMenuButton>
            {inbox.length > 0 && (
              <SidebarMenuBadge className="text-muted-foreground tabular">
                <span className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-bad" />
                  {inbox.length}
                </span>
              </SidebarMenuBadge>
            )}
          </SidebarMenuItem>
          {changes.length > 0 && (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Changes"
                onClick={() => {
                  setOpenMobile(false);
                  showChanges();
                }}
              >
                <GitCompareIcon />
                <span>Changes</span>
              </SidebarMenuButton>
              <SidebarMenuBadge className="text-muted-foreground tabular">
                <span className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-warn" />
                  {changes.length}
                </span>
              </SidebarMenuBadge>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Library</SidebarGroupLabel>
          <SidebarGroupContent>
            <LibraryTree route={route} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                  />
                }
              >
                <Avatar className="size-8 rounded-lg after:rounded-lg">
                  <AvatarFallback className="rounded-lg text-xs">MK</AvatarFallback>
                </Avatar>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-medium">Mitch Kostelecky</span>
                  <span className="truncate text-xs text-muted-foreground">Owner</span>
                </span>
                <ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56" side="top" align="start" sideOffset={6}>
                <ThemeRadio />
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

/** Screens that belong to the whole library, not one project. */
function wholeInstallTitle(route: string) {
  if (["plugins", "agents", "integrations", "workspace"].includes(route)) return "Settings";
  if (route === "inbox" || route.startsWith("inbox-")) return "Inbox";
  return "Projects";
}

/** True once the content panel has scrolled, which is when the bar over it needs an edge. */
function useScrolled() {
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const panel = document.querySelector<HTMLElement>("[data-scroll-root]");
    if (!panel) return;
    const on = () => setScrolled(panel.scrollTop > 4);
    on();
    panel.addEventListener("scroll", on, { passive: true });
    return () => panel.removeEventListener("scroll", on);
  }, []);
  return scrolled;
}

/** Where you are, over the page. It's clear until the page moves under it. */
function DesktopTopbar({ route }: { route: string }) {
  const { setCommandOpen } = useStore();
  const { state } = useSidebar();
  const scrolled = useScrolled();
  const project = useCurrentProject(route);
  const crumbs = useCrumbs(route);
  // A page under a project says where it is. The project's own home, and the screens
  // that belong to the whole library, already say it in their title.
  const trail =
    project && route !== project.home
      ? [{ label: project.name, route: project.home }, ...crumbs]
      : scrolled
        ? [{ label: project ? project.name : wholeInstallTitle(route) }]
        : [];
  return (
    <header
      className={cn(
        "@container/topbar sticky top-0 z-20 hidden h-12 shrink-0 items-center gap-2 border-b px-3 transition-colors duration-200 md:flex",
        scrolled ? "bg-background/85 backdrop-blur-md" : "border-transparent",
      )}
    >
      <SidebarTrigger className="text-muted-foreground" />
      {/* One line at any width: long crumbs truncate instead of wrapping out of the bar. */}
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap gap-2">
          {trail.map((c, i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <BreadcrumbSeparator className="text-muted-foreground/50">/</BreadcrumbSeparator>
              )}
              <BreadcrumbItem className="min-w-0">
                {c.route && i < trail.length - 1 ? (
                  <BreadcrumbLink href={`#${c.route}`} className="truncate">
                    {c.label}
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="truncate">{c.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {/* Search lives in the sidebar. With the sidebar collapsed, it's here. */}
        {state === "collapsed" && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Search everything"
            className="text-muted-foreground"
            onClick={() => setCommandOpen(true)}
          >
            <SearchIcon />
          </Button>
        )}
        <TopbarSlot bar="desktop" />
      </div>
    </header>
  );
}

function MobileTopbar({ route }: { route: string }) {
  const project = useCurrentProject(route);
  return (
    <header className="@container/topbar sticky top-[env(safe-area-inset-top,0px)] z-30 flex h-13 shrink-0 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur-md md:hidden">
      <a
        href="#projects"
        aria-label="All projects"
        className="-ml-1.5 flex size-9 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <CorpusMark className="size-5" />
      </a>
      {project ? (
        <ProjectMenu current={project} />
      ) : (
        <span className="text-[15px] font-semibold tracking-tight">{wholeInstallTitle(route)}</span>
      )}
      <TopbarSlot bar="mobile" className="ml-auto shrink-0" />
    </header>
  );
}

type Tab = {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Tabs without a route run an action instead: open search or the sidebar sheet. */
  action?: "search" | "more";
  active: boolean;
  dot?: boolean;
};

const COLS: Record<number, string> = { 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };

/** Phone tabs are the same everywhere: the inbox, search, and the library tree in a sheet. */
function MobileTabbar({ route }: { route: string }) {
  const { setOpenMobile } = useSidebar();
  const { setCommandOpen } = useStore();
  const inbox = useInbox();
  const inInbox = route === "inbox" || route.startsWith("inbox-");
  const tabs: Tab[] = [
    { key: "inbox", label: "Inbox", icon: InboxIcon, active: inInbox, dot: inbox.length > 0 },
    { key: "search", label: "Search", icon: SearchIcon, action: "search", active: false },
    { key: "more", label: "Library", icon: LibraryIcon, action: "more", active: !inInbox },
  ];
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden"
    >
      <div className={cn("grid h-14", COLS[tabs.length])}>
        {tabs.map((t) => {
          const content = (
            <>
              <span className="relative">
                <t.icon className="size-5" />
                {t.dot && (
                  <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-bad ring-2 ring-background" />
                )}
              </span>
              <span className="text-[11px] leading-none">{t.label}</span>
            </>
          );
          const cls = cn(
            "flex flex-col items-center justify-center gap-1 outline-none focus-visible:bg-muted",
            t.active ? "text-foreground" : "text-muted-foreground",
          );
          return t.action ? (
            <button
              key={t.key}
              type="button"
              className={cls}
              onClick={() => (t.action === "search" ? setCommandOpen(true) : setOpenMobile(true))}
            >
              {content}
            </button>
          ) : (
            <a
              key={t.key}
              href={`#${t.key}`}
              className={cls}
              aria-current={t.active ? "page" : undefined}
            >
              {content}
            </a>
          );
        })}
      </div>
    </nav>
  );
}

/** ⌘B hides the sidebar, but not while somebody is typing. There it's for bold. */
function keepTyping(event: React.KeyboardEvent) {
  const field = (event.target as Element).closest("input, textarea, [contenteditable=true]");
  if (field && event.key.toLowerCase() === "b" && (event.metaKey || event.ctrlKey))
    event.stopPropagation();
}

export function AppShell({ route, children }: { route: string; children: React.ReactNode }) {
  return (
    <TopbarSlots>
      <SidebarProvider onKeyDown={keepTyping}>
        <AppSidebar route={route} />
        {/*
        On desktop the content is a panel on the tinted canvas, like an app window, and scrolls on its own.
        It runs off the bottom of the screen, so only the top corners are rounded and text never meets a curve.
      */}
        <SidebarInset
          data-scroll-root
          className="min-w-0 md:h-[calc(100svh-0.5rem)] md:overflow-y-auto md:ring-1 md:ring-black/[0.06] md:peer-data-[variant=inset]:mb-0 md:peer-data-[variant=inset]:rounded-b-none md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0 dark:md:ring-white/[0.08]"
        >
          <DesktopTopbar route={route} />
          <MobileTopbar route={route} />
          <div className="flex-1 pb-24 md:pb-12">{children}</div>
          <MobileTabbar route={route} />
        </SidebarInset>
        <SearchMenu route={route} />
        <ChangesPanel />
        <Shortcuts />
      </SidebarProvider>
    </TopbarSlots>
  );
}
