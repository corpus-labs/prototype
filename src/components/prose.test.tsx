// @vitest-environment jsdom
import * as React from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";

import { Prose } from "./prose";

function draw(body: string, props: Partial<React.ComponentProps<typeof Prose>> = {}) {
  const host = document.createElement("div");
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  React.act(() => createRoot(host).render(<Prose body={body} {...props} />));
  return host;
}

it("only gives a table's first row header cells", () => {
  const table = draw("| Site | For |\n| --- | --- |\n| Staging | Testing |");
  expect([...table.querySelectorAll("th")].map((c) => c.textContent)).toEqual(["Site", "For"]);
  expect([...table.querySelectorAll("td")].map((c) => c.textContent)).toEqual([
    "Staging",
    "Testing",
  ]);
});

it("links headings that share their words to different places", () => {
  const page = draw("## Rules\n\nOne.\n\n## Rules\n\nTwo.", {
    sectionHref: (id) => `#page--${id}`,
  });
  expect([...page.querySelectorAll("h2 a")].map((a) => a.getAttribute("href"))).toEqual([
    "#page--rules",
    "#page--rules-2",
  ]);
});

it("never makes a link to somewhere unsafe, or runs what's in the page", () => {
  const page = draw(
    '[Pay](javascript:alert(1))\n\n<img src=x onerror="alert(1)">\n\n[Gone](gone.md)',
  );
  expect(page.querySelector("a, img")).toBeNull();
  expect(page.textContent).toContain("Pay");
  expect(page.textContent).toContain("Gone");
});
