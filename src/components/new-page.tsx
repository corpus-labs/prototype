// Starting a page. A page's file lives in a folder, so this asks which, and can make a new one.
import * as React from "react";
import { FolderPlusIcon, PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { dirOf, folderName } from "@/data/handbook-pages";
import { createPage } from "@/lib/page-actions";
import type { WorkingProject } from "@/lib/pages";
import { slug } from "@core/markdown/slug";

/** The folders of a project, in the order they first appear. */
export const dirsOf = (project: WorkingProject) => [
  ...new Set(project.pages.map((p) => dirOf(p.path))),
];

/** The menu's rows, for the button on a project's home and the plus beside it in the tree. */
export function NewPageItems({
  project,
  onNewFolder,
  onDone,
}: {
  project: WorkingProject;
  onNewFolder: () => void;
  onDone?: () => void;
}) {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>New page in</DropdownMenuLabel>
        {dirsOf(project).map((dir) => (
          <DropdownMenuItem
            key={dir}
            onClick={() => {
              createPage(project.id, dir);
              onDone?.();
            }}
          >
            {folderName(dir)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={onNewFolder}>
        <FolderPlusIcon />
        New folder
      </DropdownMenuItem>
    </>
  );
}

export function NewFolderDialog({
  project,
  open,
  onOpenChange,
  onDone,
}: {
  project: WorkingProject;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const [name, setName] = React.useState("");
  const dir = slug(name);
  const known = dirsOf(project).includes(dir);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!dir) return;
            createPage(project.id, dir);
            onOpenChange(false);
            setName("");
            onDone?.();
          }}
        >
          <DialogHeader>
            <DialogTitle>New folder in {project.name}</DialogTitle>
            <DialogDescription>
              A folder is there as long as it has a page, so this starts its first one.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Folder name"
              aria-label="Folder name"
            />
            <p className="mt-2 min-h-5 truncate font-mono text-xs text-muted-foreground">
              {dir && `docs/${dir}/`}
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!dir}>
              {known ? `Add a page to ${folderName(dir)}` : "Create folder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewPageMenu({ project }: { project: WorkingProject }) {
  const [naming, setNaming] = React.useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          <PlusIcon />
          New page
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <NewPageItems project={project} onNewFolder={() => setNaming(true)} />
        </DropdownMenuContent>
      </DropdownMenu>
      <NewFolderDialog project={project} open={naming} onOpenChange={setNaming} />
    </>
  );
}
