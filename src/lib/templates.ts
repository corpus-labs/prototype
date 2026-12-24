// Ways to start: whole shapes for an empty docs page, and the parts a component's page can
// still be missing. Each is in the house style, and short enough that nobody deletes much.
import type { Part, Template } from "@/components/written-page";
import { newPair } from "@/components/docs-editor/mdx-source";
import { starterPreview } from "@/lib/component-docs";

export const DOC_TEMPLATES: Template[] = [
  {
    name: "How-to",
    about: "Steps someone can follow the first time",
    body: `Say what this gets done and who it’s for.

## Before you start

- What they need open, installed, or approved

## Steps

1. The first thing to do
2. The next thing, and what they should see

## If it doesn’t work

The one thing that usually goes wrong, and the fix.
`,
  },
  {
    name: "Runbook",
    about: "What to do when something breaks",
    body: `When to use this, in one sentence.

> [!WARNING]
> Say who to tell before anyone touches anything.

## Check

- [ ] Is it really down, or only for you?
- [ ] What changed in the last hour?

## Fix

1. The quickest way back to working

## Afterwards

Write down what happened, and link it here.
`,
  },
  {
    name: "Decision",
    about: "What was decided, and why",
    body: `The decision, in one sentence.

## Why

What was true at the time, and what mattered most.

## What else we considered

| Option | Why not |
| ------ | ------- |
| The runner-up | What it would have cost |

## When to look at it again

What would have to change.
`,
  },
  {
    name: "Answer",
    about: "One question, answered in the first line",
    body: `The answer, in one sentence. People and support bots both read this first.

## Details

What it depends on, with numbers and dates where there are any.

## Still stuck?

Who to ask, and what to send them.
`,
  },
];

/**
 * What a component's page can still need, named the way its marks and facts name them. Rules
 * and accessibility start as an empty item, since agents get every word on the page.
 */
export const componentParts = (id: string): Part[] => [
  {
    name: "Rules",
    about: "When to use it, and what every tool has to follow",
    body: "## When to use\n\n-\n\n## Rules\n\n-\n",
    before: ["do-and-dont", "accessibility"],
  },
  {
    name: "Examples",
    about: "A do and a don’t, side by side",
    body: `## Do and don’t\n\n${newPair(starterPreview(id)).join("\n\n")}\n`,
    before: ["accessibility"],
  },
  {
    name: "Accessibility",
    about: "What it does with a keyboard and a screen reader",
    body: "## Accessibility\n\n-\n",
    before: [],
  },
];
