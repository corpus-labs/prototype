import * as React from "react";
import { z } from "zod";

import {
  componentFiles,
  components,
  guidelineFiles,
  initialCommits,
  type Commit,
} from "@/data/workspace";
import { kept } from "@/lib/shared";
import { ago } from "@/lib/time";

export type Theme = "system" | "light" | "dark";
export type Base = "mist" | "neutral" | "zinc" | "stone" | "slate" | "gray";
export type Reader = "people" | "split" | "agents";
export type Provider = "anthropic" | "openai" | "zai" | "deepseek" | "openrouter" | "ollama";

type Publishing = {
  buildOnPush: boolean;
  llms: boolean;
  markdown: boolean;
  mcp: boolean;
  mcpToken: boolean;
  badge: boolean;
};

type AI = {
  provider: Provider;
  model: string;
  key: string;
  editor: boolean;
  site: boolean;
  drafts: boolean;
  perHour: number;
};

type Store = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  dark: boolean;
  base: Base;
  setBase: (b: Base) => void;
  reader: Reader;
  setReader: (r: Reader) => void;
  files: Record<string, string>;
  saved: Record<string, string>;
  setFile: (id: string, body: string) => void;
  commit: (input: CommitInput) => Commit;
  commits: Commit[];
  resolved: string[];
  inReview: string[];
  ai: AI;
  setAI: (patch: Partial<AI>) => void;
  publishing: Publishing;
  setPublishing: (patch: Partial<Publishing>) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
};

const StoreContext = React.createContext<Store | null>(null);

function read<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const v = window.localStorage.getItem(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage can be unavailable; the prototype still works without it */
  }
}

/** The frontmatter a component's page starts with, for one nobody has written yet. */
export function newComponentFront(id: string): string[] {
  const c = components.find((x) => x.id === id);
  return c ? [`component: ${c.machine}`, `status: ${c.status}`] : [];
}

/** Component and guideline files as the sample repository has them. */
export const SAMPLE_FILES: Record<string, string> = {
  ...componentFiles,
  ...Object.fromEntries(guidelineFiles.map((g) => [g.id, g.body])),
};

/** What's been written and committed in this browser, on top of the sample repository. */
const workSchema = z.object({
  /** Files as they read now, where that differs from the last commit. */
  files: z.record(z.string(), z.string()),
  /** Files as last committed, where that differs from the sample. */
  saved: z.record(z.string(), z.string()),
  commits: z.array(
    z.object({ sha: z.string(), message: z.string(), author: z.string(), at: z.number() }),
  ),
  resolved: z.array(z.string()),
  inReview: z.array(z.string()),
});
type Work = z.infer<typeof workSchema>;

export const work = kept<Work>("corpus.work", workSchema, {
  files: {},
  saved: {},
  commits: [],
  resolved: [],
  inReview: [],
});

const without = (all: Record<string, string>, key: string) =>
  Object.fromEntries(Object.entries(all).filter(([k]) => k !== key));

/** A file as it was last committed. */
const committed = (now: Work, id: string) => now.saved[id] ?? SAMPLE_FILES[id] ?? "";

/** Writes a file here. Going back to what's committed leaves nothing to commit. */
export function setFile(id: string, body: string) {
  work.set((now) => ({
    ...now,
    files: body === committed(now, id) ? without(now.files, id) : { ...now.files, [id]: body },
  }));
}

export type CommitInput = {
  fileId: string;
  message: string;
  mode: "main" | "pr";
  /** The text to commit, when it isn't in the file yet (the inbox adds it as it commits). */
  body?: string;
};

/** The prototype's simulated commit. Phase 5 replaces it with a real one. */
export function commit({ fileId, message, mode, body: text }: CommitInput): Commit {
  const body = text ?? work.get().files[fileId] ?? committed(work.get(), fileId);
  const done = { sha: nextSha(), message, author: "Mitch Kostelecky", at: Date.now() };
  const answers: string[] = [];
  if (fileId === "button" && /##\s+Loading state/i.test(body)) answers.push("q-loading");
  if (fileId === "card" && /##\s+Nesting/i.test(body)) answers.push("q-nesting");
  work.set((now) =>
    mode === "main"
      ? {
          files: without(now.files, fileId),
          saved: { ...now.saved, [fileId]: body },
          commits: [done, ...now.commits],
          resolved: [...new Set([...now.resolved, ...answers])],
          inReview: now.inReview.filter((x) => !answers.includes(x)),
        }
      : {
          ...now,
          files: { ...now.files, [fileId]: body },
          inReview: [...new Set([...now.inReview, ...answers])],
        },
  );
  return { sha: done.sha, message, author: done.author, when: "Just now" };
}

// The viewer hosting the published page may set data-theme itself; "System"
// hands control back to whatever it set.
const hostTheme =
  typeof document !== "undefined" ? document.documentElement.getAttribute("data-theme") : null;

function useSystemDark() {
  const [dark, setDark] = React.useState(
    () =>
      typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return dark;
}

/**
 * Switches every color in the same frame. Without this, elements with color
 * transitions fade to the new theme while everything else snaps.
 */
function withoutTransitions(apply: () => void) {
  const root = document.documentElement;
  root.setAttribute("data-switching-theme", "");
  apply();
  // The first frame paints the new colors. The second turns transitions back on.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.removeAttribute("data-switching-theme")),
  );
}

function nextSha() {
  return Math.floor(Math.random() * 0x10000000)
    .toString(16)
    .padStart(7, "0");
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>(() =>
    read("corpus.theme", "system", ["system", "light", "dark"] as const),
  );
  const [base, setBaseState] = React.useState<Base>(() =>
    read("corpus.base", "mist", ["mist", "neutral", "zinc", "stone", "slate", "gray"] as const),
  );
  const [reader, setReaderState] = React.useState<Reader>(() =>
    read("corpus.reader", "people", ["people", "split", "agents"] as const),
  );
  const systemDark = useSystemDark();
  const now = work.use();
  const files = React.useMemo(() => {
    const saved = { ...SAMPLE_FILES, ...now.saved };
    return { saved, live: { ...saved, ...now.files } };
  }, [now]);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [ai, setAIState] = React.useState<AI>({
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    key: "sk-ant-api03-••••••••••••••••••••••••7f3Q",
    editor: true,
    site: true,
    drafts: true,
    perHour: 20,
  });
  const [publishing, setPublishingState] = React.useState<Publishing>({
    buildOnPush: true,
    llms: true,
    markdown: true,
    mcp: true,
    mcpToken: false,
    badge: true,
  });

  const dark =
    theme === "dark" || (theme === "system" && (hostTheme ? hostTheme === "dark" : systemDark));

  React.useEffect(() => {
    const root = document.documentElement;
    withoutTransitions(() => {
      if (theme === "system") {
        if (hostTheme) root.setAttribute("data-theme", hostTheme);
        else root.removeAttribute("data-theme");
      } else {
        root.setAttribute("data-theme", theme);
      }
    });
    write("corpus.theme", theme);
  }, [theme]);

  React.useEffect(() => {
    withoutTransitions(() => document.documentElement.setAttribute("data-base", base));
    write("corpus.base", base);
  }, [base]);

  React.useEffect(() => {
    write("corpus.reader", reader);
  }, [reader]);

  const value: Store = {
    theme,
    setTheme: setThemeState,
    dark,
    base,
    setBase: setBaseState,
    reader,
    setReader: setReaderState,
    files: files.live,
    saved: files.saved,
    setFile,
    commit,
    commits: [...now.commits.map((c) => ({ ...c, when: ago(c.at) })), ...initialCommits],
    resolved: now.resolved,
    inReview: now.inReview,
    ai,
    setAI: (patch) => setAIState((a) => ({ ...a, ...patch })),
    publishing,
    setPublishing: (patch) => setPublishingState((p) => ({ ...p, ...patch })),
    commandOpen,
    setCommandOpen,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = React.useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export function fileMeta(id: string) {
  const g = guidelineFiles.find((x) => x.id === id);
  if (g) return { id, title: g.title, path: g.path, kind: "guideline" as const };
  const c = components.find((x) => x.id === id);
  if (c)
    return { id, title: c.name, path: `docs/components/${c.id}.mdx`, kind: "component" as const };
  return null;
}
