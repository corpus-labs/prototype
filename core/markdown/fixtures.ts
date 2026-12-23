// Test helper: the sample pages, keyed by repository path (docs/<folder>/<page>.md).
// import.meta.glob keeps tests free of Node file APIs, so they read the files the app reads.
type Pages = [path: string, source: string][];

const pagesIn = (files: Record<string, string>, root: string): Pages =>
  Object.entries(files).map(([file, source]) => [file.replace(root, ""), source]);

export const handbookFixtures = pagesIn(
  import.meta.glob<string>("/fixtures/handbook/docs/**/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  "/fixtures/handbook/",
);

export const helpFixtures = pagesIn(
  import.meta.glob<string>("/fixtures/help/docs/**/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  "/fixtures/help/",
);

/** Every sample page, for what has to hold on any page. */
export const pageFixtures: Pages = [...handbookFixtures, ...helpFixtures];
