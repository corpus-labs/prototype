import { describe, expect, it } from "vite-plus/test";

import { handbookFixtures } from "./fixtures";
import { splitFrontmatter } from "./frontmatter";
import {
  linkContext,
  linkSection,
  linksIn,
  relativeLink,
  resolveLink,
  rewriteLinks,
} from "./links";

describe("relativeLink", () => {
  it("climbs out of the folder for pages elsewhere", () => {
    expect(relativeLink("docs/team/onboarding.md", "docs/engineering/deploying.md")).toBe(
      "../engineering/deploying.md",
    );
  });

  it("uses the bare file name in the same folder", () => {
    expect(relativeLink("docs/engineering/deploying.md", "docs/engineering/on-call.md")).toBe(
      "on-call.md",
    );
  });

  it("goes down into subfolders", () => {
    expect(relativeLink("docs/index.md", "docs/team/onboarding.md")).toBe("team/onboarding.md");
  });
});

describe("resolveLink", () => {
  const from = "docs/team/onboarding.md";

  it("resolves relative and root-relative links to repository paths", () => {
    expect(resolveLink(from, "../engineering/deploying.md")).toBe("docs/engineering/deploying.md");
    expect(resolveLink(from, "decisions.md")).toBe("docs/team/decisions.md");
    expect(resolveLink(from, "./decisions.md#keep-docs-in-git")).toBe("docs/team/decisions.md");
    expect(resolveLink(from, "/docs/content/content-style.md")).toBe(
      "docs/content/content-style.md",
    );
  });

  it("returns null for links that leave the repository", () => {
    expect(resolveLink(from, "https://corpus.app")).toBeNull();
    expect(resolveLink(from, "mailto:web@corpus.app")).toBeNull();
    expect(resolveLink(from, "#accounts")).toBeNull();
    expect(resolveLink(from, "../../../outside.md")).toBeNull();
  });

  it("is the inverse of relativeLink", () => {
    const to = "docs/quality/accessibility-review.md";
    expect(resolveLink(from, relativeLink(from, to))).toBe(to);
  });
});

describe("linkSection", () => {
  it("reads the section a link goes to", () => {
    expect(linkSection("../team/a.md#dates-and-times")).toBe("dates-and-times");
    expect(linkSection("#dates")).toBe("dates");
    expect(linkSection("../team/a.md")).toBeNull();
    expect(linkSection("../team/a.md#")).toBeNull();
    // Half an escape isn't one, so it's taken as written.
    expect(linkSection("#50%-off")).toBe("50%-off");
  });
});

describe("linksIn", () => {
  it("finds every link in a page, in order", () => {
    const onboarding = handbookFixtures.find(([path]) => path === "docs/team/onboarding.md")!;
    expect(linksIn(splitFrontmatter(onboarding[1]).body)).toEqual([
      "../content/content-style.md",
      "../quality/accessibility-review.md",
      "../engineering/deploying.md",
      "../engineering/on-call.md",
    ]);
  });

  it("finds no broken links between handbook pages", () => {
    const paths = new Set(handbookFixtures.map(([path]) => path));
    for (const [path, source] of handbookFixtures) {
      for (const href of linksIn(splitFrontmatter(source).body)) {
        const target = resolveLink(path, href);
        if (target) expect(paths, `${path} links to ${href}`).toContain(target);
      }
    }
  });
});

describe("rewriteLinks", () => {
  const body =
    "Read [the guide](../content/content-style.md#dates) and `[not](a.md)`.\n\n" +
    "- [On call](on-call.md) or [the site](https://acme.com/a.md)\n\n[ref]: ./on-call.md\n";

  it("points a moved page's links at the same pages from its new place", () => {
    expect(rewriteLinks(body, "docs/engineering/deploying.md", "docs/team/deploying.md")).toBe(
      "Read [the guide](../content/content-style.md#dates) and `[not](a.md)`.\n\n" +
        "- [On call](../engineering/on-call.md) or [the site](https://acme.com/a.md)\n\n" +
        "[ref]: ../engineering/on-call.md\n",
    );
  });

  it("follows a page that moved, and leaves every other character alone", () => {
    const at = "docs/engineering/deploying.md";
    const out = rewriteLinks(body, at, at, { "docs/content/content-style.md": "docs/style.md" });
    expect(out).toBe(body.replace("../content/content-style.md#dates", "../style.md#dates"));
  });

  it("changes nothing when nothing moved", () => {
    const at = "docs/engineering/deploying.md";
    expect(rewriteLinks(body, at, at, { "docs/other.md": "docs/else.md" })).toBe(body);
  });

  it("round-trips every handbook page out of its folder and back", () => {
    for (const [path, source] of handbookFixtures) {
      const page = splitFrontmatter(source).body;
      const there = rewriteLinks(page, path, "docs/somewhere/else.md");
      expect(rewriteLinks(there, "docs/somewhere/else.md", path)).toBe(page);
    }
  });
});

describe("linkContext", () => {
  it("finds the sentence that links to a page", () => {
    const body =
      "First things. Then read the [deploy steps](../engineering/deploying.md) twice. Done.\n";
    expect(linkContext(body, "docs/team/a.md", "docs/engineering/deploying.md")).toBe(
      "Then read the deploy steps twice.",
    );
    expect(linkContext(body, "docs/team/a.md", "docs/team/b.md")).toBeNull();
  });

  it("finds a file with a space in its name, however the link writes it", () => {
    for (const address of ["who%20does%20what.md", "<who does what.md>"])
      expect(linkContext(`Ask [them](${address}).\n`, "docs/a.md", "docs/who does what.md")).toBe(
        "Ask them.",
      );
  });
});
