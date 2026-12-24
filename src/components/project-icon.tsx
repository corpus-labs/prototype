// What kind of project something is, at the size of a line of text. The same icon marks a
// project in the sidebar and in search, so it can be learned once.
import { BookOpenIcon, LifeBuoyIcon, ShapesIcon, type LucideIcon } from "lucide-react";

import type { ProjectKind } from "@/data/workspace";
import { cn } from "@/lib/utils";

const ICONS: Record<ProjectKind, LucideIcon> = {
  "design-system": ShapesIcon,
  docs: BookOpenIcon,
  "help-center": LifeBuoyIcon,
};

export function ProjectIcon({ kind, className }: { kind: ProjectKind; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon className={cn("size-4 shrink-0", className)} aria-hidden />;
}
