// Exploration: the sidebar as one page tree across the whole library, the way Notion's
// works. Each project is a top-level space, and components and guidelines are pages in it
// like any other. Docs pages can be renamed, moved, and made right here, and dragged into
// the text to link to them. See docs/decisions/proposed-library-and-inbox.md.
import * as React from "react";
import {
  BlocksIcon,
  BotIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  EllipsisIcon,
  LayoutGridIcon,
  PlugIcon,
  PlusIcon,
  Settings2Icon,
} from "lucide-react";
import { z } from "zod";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { CorpusMark } from "@/components/corpus-logo";
import { NewFolderDialog, NewPageItems } from "@/components/new-page";
import { PageItems } from "@/components/page-items";
import { KindMark } from "@/components/petals";
import { dirOf } from "@/data/handbook-pages";
import { components, workspace, type ProjectKind } from "@/data/workspace";
import { useInbox } from "@/lib/inbox";
import { useGuides } from "@/lib/link-targets";
import { createPage, moveTo } from "@/lib/page-actions";
import { dragPage, draggedPage } from "@/lib/page-drag";
import { editPage, useDocsProjects, type WorkingPage, type WorkingProject } from "@/lib/pages";
import { foldersOf } from "@/lib/projects";
import { navigate } from "@/lib/router";
import { kept } from "@/lib/shared";
import { work } from "@/lib/store";
import { cn } from "@/lib/utils";

type TreeNode = {
  key: string;
  label: string;
  /** Rows without a route are folders: clicking them opens or closes them. */
  route?: string;
  /** Projects only. Their sign is the mark with one petal lit; pages and folders have none. */
  kind?: ProjectKind;
  children?: TreeNode[];
  /** Open inbox items in this project. */
  open?: number;
  /** Not what's in the repository. */
  changed?: boolean;
  /** For docs, which can be changed from here: the project, and the page or the folder. */
  docs?: { project: WorkingProject; page?: WorkingPage; dir?: string };
};

function useLibrary(): TreeNode[] {
  const projects = useDocsProjects();
  const guides = useGuides();
  const { files } = work.use();
  const inbox = useInbox();
  const openIn = (name: string) => inbox.filter((i) => i.project === name).length;
  return [
    {
      key: "charged-ui",
      label: workspace.name,
      route: "overview",
      kind: "design-system",
      open: openIn(workspace.name),
      children: [
        {
          key: "components",
          label: "Components",
          route: "components",
          children: components.map((c) => ({
            key: `component-${c.id}`,
            label: c.name,
            route: `component-${c.id}`,
            changed: c.id in files,
          })),
        },
        {
          key: "guidelines",
          label: "Guidelines",
          route: "guidelines",
          children: guides.map((g) => ({
            key: `guide-${g.id}`,
            label: g.title,
            route: `guide-${g.id}`,
            changed: g.id in files,
          })),
        },
        { key: "tokens", label: "Tokens", route: "tokens" },
      ],
    },
    ...projects.map((d): TreeNode => ({
      key: d.id,
      label: d.name,
      route: d.id,
      kind: d.kind,
      open: openIn(d.name),
      docs: { project: d },
      children: foldersOf(d.pages).map(([folder, pages]) => ({
        key: `${d.id}/${folder}`,
        label: folder,
        docs: { project: d, dir: dirOf(pages[0].path) },
        children: pages.map((p) => ({
          key: `${d.id}-${p.id}`,
          label: p.title,
          route: `${d.id}-${p.id}`,
          changed: p.state !== "same",
          docs: { project: d, page: p, dir: dirOf(p.path) },
        })),
      })),
    })),
  ];
}

function pathTo(nodes: TreeNode[], key: string): string[] | null {
  for (const n of nodes) {
    if (n.key === key || n.route === key) return [n.key];
    const below = n.children ? pathTo(n.children, key) : null;
    if (below) return [n.key, ...below];
  }
  return null;
}

/** The rows somebody opened or closed. Projects start open, and folders start closed. */
const branches = kept("corpus.tree", z.record(z.string(), z.boolean()), {}, { follow: false });

type Tree = {
  route: string;
  isOpen: (node: TreeNode) => boolean;
  toggle: (node: TreeNode, open?: boolean) => void;
  leave: () => void;
};

function RenameField({
  page,
  project,
  onDone,
}: {
  page: WorkingPage;
  project: WorkingProject;
  onDone: () => void;
}) {
  const [title, setTitle] = React.useState(page.title);
  const save = () => {
    if (title.trim() && title !== page.title)
      editPage(project.id, page.id, { title: title.trim() });
    onDone();
  };
  return (
    <input
      autoFocus
      value={title}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setTitle(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") save();
        if (e.key === "Escape") onDone();
      }}
      aria-label={`Rename ${page.title || "Untitled"}`}
      className="h-full w-full min-w-0 rounded-md bg-background px-2.5 text-foreground ring-2 ring-sidebar-ring outline-none"
    />
  );
}

const tool =
  "grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-foreground/8 hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-popup-open:bg-foreground/8 data-popup-open:text-foreground pointer-coarse:size-8";

/** What a row lets you do. It shows when the row is pointed at, and stays while its menu is open. */
function RowTools({
  node,
  tree,
  menu,
  onMenu,
  onRename,
}: {
  node: TreeNode;
  tree: Tree;
  menu: boolean;
  onMenu: (open: boolean) => void;
  onRename: () => void;
}) {
  const [naming, setNaming] = React.useState(false);
  const { project, page, dir } = node.docs!;
  const name = node.label || "Untitled";
  // Renaming puts the cursor in the row, so the closing menu mustn't take it back.
  const renaming = React.useRef(false);
  const rename = () => {
    renaming.current = true;
    onRename();
  };
  const inside = !page && !dir;
  return (
    <span
      className={cn(
        "hidden shrink-0 items-center pr-0.5 group-focus-within/row:flex group-hover/row:flex pointer-coarse:flex",
        (menu || naming) && "flex",
      )}
    >
      {page ? (
        <DropdownMenu open={menu} onOpenChange={onMenu}>
          <DropdownMenuTrigger className={tool} aria-label={`More for ${name}`}>
            <EllipsisIcon className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side="bottom"
            className="w-52"
            finalFocus={() => {
              const keep = renaming.current;
              renaming.current = false;
              return !keep;
            }}
          >
            <PageItems project={project} page={page} route={tree.route} onRename={rename} />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : inside ? (
        <DropdownMenu open={menu} onOpenChange={onMenu}>
          <DropdownMenuTrigger className={tool} aria-label={`Add a page to ${name}`}>
            <PlusIcon className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <NewPageItems
              project={project}
              onNewFolder={() => setNaming(true)}
              onDone={tree.leave}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button
          type="button"
          className={tool}
          aria-label={`Add a page to ${name}`}
          onClick={() => {
            tree.toggle(node, true);
            tree.leave();
            createPage(project.id, dir!);
          }}
        >
          <PlusIcon className="size-4" />
        </button>
      )}
      {inside && (
        <NewFolderDialog
          project={project}
          open={naming}
          onOpenChange={setNaming}
          onDone={tree.leave}
        />
      )}
    </span>
  );
}

/** Whether a dragged page can be dropped in this row's folder: another folder of its own project. */
function takes(node: TreeNode, route: string | null) {
  const { project, dir } = node.docs ?? {};
  if (!route || !project || !dir || !route.startsWith(`${project.id}-`)) return null;
  const page = project.pages.find((p) => `${project.id}-${p.id}` === route);
  return page && dirOf(page.path) !== dir ? { project, page, dir } : null;
}

/**
 * One row. Projects carry their mark, and everything inside one hangs off a single rule
 * under it.
 */
function TreeRow({ node, tree }: { node: TreeNode; tree: Tree }) {
  const [menu, setMenu] = React.useState(false);
  const [renaming, setRenaming] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const kids = node.children ?? [];
  const open = tree.isOpen(node);
  const active = node.key === tree.route || node.route === tree.route;
  const project = !!node.kind;
  const page = node.docs?.page;
  const name = node.label || "Untitled";
  const label = (
    <>
      {node.kind && <KindMark kind={node.kind} className="size-4" />}
      <span className={cn("truncate", !node.label && "text-muted-foreground")}>{name}</span>
    </>
  );
  const target = cn(
    "flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
    project ? "pl-2" : "pl-2.5",
  );
  // A folder takes pages anywhere on it, including on the pages already inside.
  const folder = !project && !page && node.docs?.dir;
  const drop = folder
    ? {
        onDragOver: (e: React.DragEvent) => {
          if (!takes(node, draggedPage.get())) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move" as const;
          setOver(true);
        },
        onDragLeave: (e: React.DragEvent) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        },
        onDrop: (e: React.DragEvent) => {
          const hit = takes(node, draggedPage.get());
          setOver(false);
          if (!hit) return;
          e.preventDefault();
          tree.toggle(node, true);
          moveTo(hit.project.id, hit.page.id, hit.dir);
        },
      }
    : {};
  return (
    <li
      className={cn(
        "rounded-md transition-shadow",
        project && "not-first:mt-1.5",
        over && "bg-sidebar-accent ring-2 ring-foreground/25",
      )}
      {...drop}
    >
      <div
        className={cn(
          "group/row relative flex h-7 items-center rounded-md text-sm transition-colors hover:bg-sidebar-accent/70 max-md:h-10",
          project
            ? "h-8 font-medium text-sidebar-foreground"
            : "text-sidebar-foreground/75 hover:text-sidebar-foreground",
          (active || menu) && "bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent",
          active && "font-medium",
        )}
        // The same menu as the button, where a right click is expected to find it.
        onContextMenu={(e) => {
          if (!node.docs || folder) return;
          e.preventDefault();
          setMenu(true);
        }}
      >
        {renaming && page ? (
          <RenameField page={page} project={node.docs!.project} onDone={() => setRenaming(false)} />
        ) : (
          <>
            {node.route ? (
              <a
                href={`#${node.route}`}
                data-row={node.key}
                onClick={tree.leave}
                onDoubleClick={() => page && setRenaming(true)}
                aria-current={active ? "page" : undefined}
                className={target}
                draggable={!!node.docs?.page || !kids.length}
                onDragStart={(e) => dragPage(e, node.route!, name)}
                onDragEnd={() => draggedPage.set(null)}
              >
                {label}
              </a>
            ) : (
              <button
                type="button"
                data-row={node.key}
                onClick={() => tree.toggle(node)}
                aria-expanded={open}
                className={target}
              >
                {label}
              </button>
            )}
            {node.changed && (
              <span
                className={cn(
                  "mr-2.5 size-1.5 shrink-0 rounded-full bg-warn",
                  page && "group-focus-within/row:hidden group-hover/row:hidden",
                  menu && "hidden",
                )}
                title="Edited here, not committed"
              />
            )}
            {!!node.open && (
              <span
                className="shrink-0 pl-2 text-xs font-normal text-muted-foreground tabular"
                title={`${node.open} waiting in the inbox`}
              >
                {node.open}
              </span>
            )}
            {node.docs && (
              <RowTools
                node={node}
                tree={tree}
                menu={menu}
                onMenu={setMenu}
                onRename={() => setRenaming(true)}
              />
            )}
            {kids.length > 0 ? (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => tree.toggle(node)}
                aria-label={`${open ? "Close" : "Open"} ${name}`}
                aria-expanded={open}
                className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground/60 outline-none hover:text-foreground"
              >
                <ChevronRightIcon
                  className={cn("size-3.5 transition-transform duration-150", open && "rotate-90")}
                />
              </button>
            ) : (
              !page && !node.changed && <span className="w-2 shrink-0" />
            )}
          </>
        )}
      </div>
      {kids.length > 0 && open && (
        <ul
          className={cn(project ? "mt-0.5 ml-[15.5px] border-l border-foreground/12 pl-2" : "pl-3")}
        >
          {kids.map((k) => (
            <TreeRow key={k.key} node={k} tree={tree} />
          ))}
        </ul>
      )}
    </li>
  );
}

const find = (nodes: TreeNode[], key: string): TreeNode | null => {
  for (const n of nodes) {
    const hit = n.key === key ? n : find(n.children ?? [], key);
    if (hit) return hit;
  }
  return null;
};

/**
 * Every project's pages in one tree. The projects start open, and the branch holding the
 * page you're on opens with it. Collapsed to icons, the tree is just the projects.
 */
export function LibraryTree({ route }: { route: string }) {
  const nodes = useLibrary();
  const { setOpenMobile } = useSidebar();
  const set = branches.use();
  const here = pathTo(nodes, route) ?? [];
  // Going to a page opens the folders above it, without closing anything you opened.
  const above = here.slice(0, -1).join("\n");
  React.useEffect(() => {
    if (!above) return;
    const keys = above.split("\n");
    branches.set((now) =>
      keys.every((k) => now[k])
        ? now
        : { ...now, ...Object.fromEntries(keys.map((k) => [k, true])) },
    );
  }, [above]);
  const isOpen = (node: TreeNode) => set[node.key] ?? !!node.kind;
  const tree: Tree = {
    route,
    isOpen,
    toggle: (node, open) => branches.set((now) => ({ ...now, [node.key]: open ?? !isOpen(node) })),
    leave: () => setOpenMobile(false),
  };

  // The arrow keys walk the rows, and open and close the branches.
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-row]");
    if (!row || e.metaKey || e.ctrlKey || e.altKey) return;
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")];
    const at = rows.indexOf(row);
    const node = find(nodes, row.dataset.row!);
    const parent = pathTo(nodes, row.dataset.row!)?.at(-2);
    let to: HTMLElement | undefined;
    if (e.key === "ArrowDown") to = rows[at + 1];
    else if (e.key === "ArrowUp") to = rows[at - 1];
    else if (e.key === "Home") to = rows[0];
    else if (e.key === "End") to = rows.at(-1);
    else if (e.key === "ArrowRight" && node?.children?.length) {
      if (isOpen(node)) to = rows[at + 1];
      else tree.toggle(node, true);
    } else if (e.key === "ArrowLeft") {
      if (node?.children?.length && isOpen(node)) tree.toggle(node, false);
      else to = rows.find((r) => r.dataset.row === parent);
    } else return;
    e.preventDefault();
    to?.focus();
  };

  return (
    <>
      <ul
        aria-label="Library"
        className="grid gap-px group-data-[collapsible=icon]:hidden"
        onKeyDown={onKeyDown}
      >
        {nodes.map((n) => (
          <TreeRow key={n.key} node={n} tree={tree} />
        ))}
      </ul>
      <SidebarMenu className="hidden group-data-[collapsible=icon]:flex">
        {nodes.map((n) => (
          <SidebarMenuItem key={n.key}>
            <SidebarMenuButton
              isActive={n.key === here[0]}
              tooltip={n.label}
              render={<a href={`#${n.route}`} />}
            >
              <KindMark kind={n.kind!} />
              <span>{n.label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </>
  );
}

/**
 * The library itself, at the top of the sidebar. Its menu holds the settings screens,
 * so the sidebar below is only pages.
 */
export function WorkspaceMenu() {
  const { setOpenMobile } = useSidebar();
  const go = (route: string) => {
    setOpenMobile(false);
    navigate(route);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton
            size="lg"
            className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground group-data-[collapsible=icon]:h-9! group-data-[collapsible=icon]:p-1.5!"
          />
        }
      >
        <CorpusMark className="size-5!" />
        <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
          <span className="truncate text-sm font-semibold">Acme, Inc</span>
          <span className="truncate text-xs text-muted-foreground">
            {useDocsProjects().length + 1} projects
          </span>
        </span>
        <ChevronsUpDownIcon className="ml-auto text-muted-foreground group-data-[collapsible=icon]:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-60" align="start" sideOffset={6}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Acme, Inc</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => go("projects")}>
            <LayoutGridIcon />
            All projects
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Settings</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => go("agents")}>
            <BotIcon />
            Agents and MCP
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => go("plugins")}>
            <PlugIcon />
            Plugins
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => go("integrations")}>
            <BlocksIcon />
            Integrations
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => go("workspace")}>
            <Settings2Icon />
            Settings
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
