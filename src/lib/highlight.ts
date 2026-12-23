// One highlighter for code everywhere, so a block looks the same while it's being written as
// it does on the published page. Refractor is Prism without its DOM code. Only the languages
// the editor offers are loaded.
import { refractor } from "refractor/core";
import bash from "refractor/bash";
import csharp from "refractor/csharp";
import css from "refractor/css";
import diff from "refractor/diff";
import docker from "refractor/docker";
import go from "refractor/go";
import graphql from "refractor/graphql";
import java from "refractor/java";
import json from "refractor/json";
import kotlin from "refractor/kotlin";
import markdown from "refractor/markdown";
import php from "refractor/php";
import python from "refractor/python";
import ruby from "refractor/ruby";
import rust from "refractor/rust";
import scss from "refractor/scss";
import sql from "refractor/sql";
import swift from "refractor/swift";
import toml from "refractor/toml";
import tsx from "refractor/tsx";
import twig from "refractor/twig";
import yaml from "refractor/yaml";

// TSX brings TypeScript, JavaScript, JSX, and HTML with it.
for (const syntax of [
  tsx,
  bash,
  csharp,
  css,
  diff,
  docker,
  go,
  graphql,
  java,
  json,
  kotlin,
  markdown,
  php,
  python,
  ruby,
  rust,
  scss,
  sql,
  swift,
  toml,
  twig,
  yaml,
])
  refractor.register(syntax);

/** The languages a code block can be set to. The id is what's written after the ``` fence. */
export const LANGUAGES: { id: string; label: string }[] = [
  { id: "", label: "Plain text" },
  { id: "bash", label: "Bash" },
  { id: "csharp", label: "C#" },
  { id: "css", label: "CSS" },
  { id: "diff", label: "Diff" },
  { id: "docker", label: "Dockerfile" },
  { id: "go", label: "Go" },
  { id: "graphql", label: "GraphQL" },
  { id: "html", label: "HTML" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "json", label: "JSON" },
  { id: "jsx", label: "JSX" },
  { id: "kotlin", label: "Kotlin" },
  { id: "markdown", label: "Markdown" },
  { id: "php", label: "PHP" },
  { id: "python", label: "Python" },
  { id: "ruby", label: "Ruby" },
  { id: "rust", label: "Rust" },
  { id: "scss", label: "SCSS" },
  { id: "sql", label: "SQL" },
  { id: "swift", label: "Swift" },
  { id: "toml", label: "TOML" },
  { id: "tsx", label: "TSX" },
  { id: "twig", label: "Twig" },
  { id: "typescript", label: "TypeScript" },
  { id: "xml", label: "XML" },
  { id: "yaml", label: "YAML" },
];

/** Short names people write after a fence, for the label. */
const SHORT: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  shell: "bash",
  py: "python",
  rb: "ruby",
  yml: "yaml",
  md: "markdown",
  dockerfile: "docker",
  cs: "csharp",
};

export function languageLabel(id: string) {
  const known = SHORT[id.toLowerCase()] ?? id.toLowerCase();
  return LANGUAGES.find((l) => l.id === known)?.label ?? id;
}

/** A run of code and the Prism token classes that color it. */
export type Piece = { text: string; className: string };

type Leaf = {
  type: string;
  value?: string;
  children?: Leaf[];
  properties?: { className?: unknown };
};

function flatten(nodes: Leaf[], className: string, out: Piece[]) {
  for (const node of nodes) {
    if (node.type === "text") out.push({ text: node.value ?? "", className });
    else {
      const own = Array.isArray(node.properties?.className) ? node.properties.className : [];
      flatten(node.children ?? [], [className, ...own].filter(Boolean).join(" "), out);
    }
  }
  return out;
}

/** Splits code into colored runs. A language it doesn't know comes back as one plain run. */
export function highlight(code: string, language: string): Piece[] {
  if (!language || !refractor.registered(language)) return [{ text: code, className: "" }];
  return flatten(refractor.highlight(code, language).children as Leaf[], "", []);
}
