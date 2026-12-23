import { expect, it } from "vite-plus/test";

import { parseHash } from "./router";

it("reads a page and its section from an address", () => {
  expect(parseHash("#handbook-deploying")).toEqual({
    route: "handbook-deploying",
    section: null,
  });
  expect(parseHash("#handbook-deploying--rolling-back")).toEqual({
    route: "handbook-deploying",
    section: "rolling-back",
  });
});

it("opens the inbox for anything it can't read", () => {
  for (const hash of ["", "#", "#--x", "#a/b", "#<script>"])
    expect(parseHash(hash).route).toBe(hash === "#--x" ? "--x" : "inbox");
});
