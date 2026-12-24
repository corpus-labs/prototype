// The pages a page can link to. Links are written as file paths, so each project's pages can
// only link to one another.
import { components, guidelineFiles, type DocFile } from "@/data/workspace";
import type { LinkTarget } from "@/components/docs-editor/docs-editor";
import type { WorkingProject } from "@/lib/pages";
import { foldersOf } from "@/lib/projects";
import { useStore } from "@/lib/store";
import { readField, splitFrontmatter } from "@core/markdown/frontmatter";
import { outline } from "@core/markdown/outline";

/** A project's pages in reading order, folder by folder. */
export const docsTargets = (project: WorkingProject): LinkTarget[] =>
  foldersOf(project.pages).flatMap(([, pages]) =>
    pages.map((p) => ({
      title: p.title || "Untitled",
      path: p.path,
      folder: p.folder,
      description: p.description,
      route: `${project.id}-${p.id}`,
      sections: () => outline(p.body),
      body: p.body,
    })),
  );

export type Guide = DocFile & { text: string };

/** Every guideline as it reads now, with the title and description its file gives it. */
export function useGuides(): Guide[] {
  const { files } = useStore();
  return guidelineFiles.map((g) => {
    const text = files[g.id] ?? g.body;
    const { lines } = splitFrontmatter(text);
    return {
      ...g,
      text,
      title: readField(lines, "title") ?? g.title,
      description: readField(lines, "description") ?? g.description,
    };
  });
}

/** The design system's written pages in the library's order: components, then guidelines. */
export function useDesignTargets(): LinkTarget[] {
  const { files } = useStore();
  const guides = useGuides();
  const page = (text: string) => {
    const { body } = splitFrontmatter(text);
    return { body, sections: () => outline(body) };
  };
  return [
    ...components.map((c) => ({
      title: c.name,
      path: `docs/components/${c.id}.mdx`,
      folder: "Components",
      description: c.summary,
      route: `component-${c.id}`,
      ...page(files[c.id] ?? ""),
    })),
    ...guides.map((g) => ({
      title: g.title,
      path: g.path,
      folder: "Guidelines",
      description: g.description,
      route: `guide-${g.id}`,
      ...page(g.text),
    })),
  ];
}
