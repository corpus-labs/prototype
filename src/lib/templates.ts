// Ways to start an empty docs page. Each is a shape to write into, in the house style, and
// short enough that nobody has to delete much.
import type { Template } from "@/components/written-page";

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
