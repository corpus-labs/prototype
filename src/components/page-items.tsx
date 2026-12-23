// What you can do to a docs page, the same in its own menu and beside it in the tree.
import {
  CopyPlusIcon,
  FolderInputIcon,
  GlobeIcon,
  LinkIcon,
  PencilIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";

import { copyText } from "@/components/common";
import { dirsOf } from "@/components/new-page";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { dirOf, folderName } from "@/data/handbook-pages";
import { discard, duplicate, moveTo, remove } from "@/lib/page-actions";
import type { WorkingPage, WorkingProject } from "@/lib/pages";
import { navigate } from "@/lib/router";

export function PageItems({
  project,
  page,
  route,
  onRename,
}: {
  project: WorkingProject;
  page: WorkingPage;
  /** The route on screen, so deleting that page goes somewhere else. */
  route: string;
  /** In the tree, where the page's own title isn't on screen to edit. */
  onRename?: () => void;
}) {
  const own = `${project.id}-${page.id}`;
  return (
    <>
      {onRename && (
        <DropdownMenuItem onClick={onRename}>
          <PencilIcon />
          Rename
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={() => duplicate(project.id, page.id)}>
        <CopyPlusIcon />
        Duplicate
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <FolderInputIcon />
          Move to
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="w-48">
          {dirsOf(project).map((dir) => (
            <DropdownMenuItem
              key={dir}
              disabled={dir === dirOf(page.path)}
              onClick={() => moveTo(project.id, page.id, dir)}
            >
              {folderName(dir)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      {onRename && (
        <DropdownMenuItem
          onClick={async () => {
            const url = `${window.location.href.split("#")[0]}#${own}`;
            if (await copyText(url)) toast.add({ title: "Link copied" });
          }}
        >
          <LinkIcon />
          Copy link
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={() => navigate(`site-${own}`)}>
        <GlobeIcon />
        View on the site
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {page.state === "edited" && (
        <DropdownMenuItem onClick={() => discard(project.id, page.id)}>
          <Undo2Icon />
          Discard changes
        </DropdownMenuItem>
      )}
      <DropdownMenuItem variant="destructive" onClick={() => remove(project.id, page.id, route)}>
        <Trash2Icon />
        Delete
      </DropdownMenuItem>
    </>
  );
}
