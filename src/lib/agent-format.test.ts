import { describe, expect, it } from "vite-plus/test";

import { guidelineFiles, helpCenter } from "@/data/workspace";
import { docsLlmsTxt, guideLines, pageLines, pageMarkdown } from "@/lib/agent-format";

const text = (lines: { text: string }[]) => lines.map((l) => l.text).join("\n");

describe("a docs page for agents", () => {
  const body = `Deploys go out before noon.

## Sites

| Site    | Who sees it  |
| ------- | ------------ |
| Staging | The web team |

> [!NOTE]
> Staging resets every Monday.

1. Check staging.
2. Promote it.
   - Tell the team.

\`\`\`bash
drush status
\`\`\``;

  it("is the file's own Markdown under its title", () => {
    expect(pageMarkdown({ title: "Deploying", description: "To the live site.", body })).toBe(
      `# Deploying\n\nTo the live site.\n\n${body}`,
    );
  });

  it("knows which section each line is in", () => {
    const lines = pageLines({ title: "Deploying", body });
    expect(lines.find((l) => l.text.includes("Staging resets"))?.key).toBe("sites");
    expect(lines.find((l) => l.text === "drush status")).toMatchObject({ kind: "code" });
  });

  it("has nothing after the title of an empty page", () => {
    expect(pageMarkdown({ title: "Untitled", body: "" })).toBe("# Untitled");
  });

  it("serves every sample page as it is in its file", () => {
    for (const page of helpCenter.pages)
      expect(pageMarkdown(page)).toBe(
        `# ${page.title}\n\n${page.description}\n\n${page.body.trim()}`,
      );
  });
});

describe("a guideline for agents", () => {
  it("rewords its MDX blocks and leaves the rest alone", () => {
    const file = guidelineFiles.find((g) => g.id === "layout")!.body;
    expect(text(guideLines(file))).toBe(`# Layout and spacing

The spacing scale and how sections stack.

Spacing uses a 4px base. Reach for tokens, not raw pixel values.

## Stacking

- Form fields stack with \`space.4\`.
- Cards in a grid use a \`space.6\` gap.
- Page sections are separated by \`space.16\`.

Do: Tokens. Stack form fields with space.4.

Don't: Raw values. Hard-code an 18px margin between fields.

## Width

Body copy stays near 60 characters per line. Wide layouts add columns, not longer lines.`);
  });

  it("turns a preview into the code that draws it", () => {
    expect(
      text(
        pageLines({
          title: "Buttons",
          body: `<Preview component="button" variant="primary" label="Save changes" />

<Callout tone="info">
Agents read this too.
</Callout>`,
        }),
      ),
    ).toBe(`# Buttons

{{ include('charged_ui:button', { variant: 'primary', label: 'Save changes' }) }}

> Note: Agents read this too.`);
  });
});

it("lists a docs project's pages by folder in llms.txt", () => {
  expect(docsLlmsTxt(helpCenter)).toBe(`# Customer help

> Answers for customers of Acme, Inc. The help site and the support bot read the same pages. Every page is available as Markdown by adding .md to its URL.

## Billing
- [Invoices and receipts](https://acme-help.corpus.app/billing/invoices.md): Download an invoice, or add your company details to it.
- [Licenses and sites](https://acme-help.corpus.app/billing/licenses.md): What a license covers, and how to move it to another site.
- [Refunds](https://acme-help.corpus.app/billing/refunds.md): How to ask for a refund, and how long it takes.

## Getting started
- [Install a theme](https://acme-help.corpus.app/getting-started/install.md): Get a theme from Acme, Inc running on Drupal or WordPress.
- [Get updates](https://acme-help.corpus.app/getting-started/updates.md): How updates arrive, and what happens when your year of updates ends.`);
});
