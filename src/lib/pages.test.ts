// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vite-plus/test";

import { linksIn } from "@core/markdown/links";
import {
  addPage,
  deletePage,
  discardAll,
  discardPage,
  docsProjectNow,
  duplicatePage,
  editPage,
  movePage,
  pageNow,
} from "./pages";

/** The browser puts the page away, which saves without waiting for a pause in the typing. */
const leave = () => window.dispatchEvent(new Event("pagehide"));

afterEach(() => {
  discardAll();
  // A save left waiting could come after the last test, when there's no window to save in.
  leave();
});

const paths = () => docsProjectNow("handbook").pages.map((p) => p.path);

describe("the working copy of docs pages", () => {
  it("knows an edited page from one that matches its file again", () => {
    const body = pageNow("handbook", "deploying")!.body;
    editPage("handbook", "deploying", { body: `${body}\nMore.\n` });
    expect(pageNow("handbook", "deploying")!.state).toBe("edited");
    editPage("handbook", "deploying", { body });
    expect(pageNow("handbook", "deploying")!.state).toBe("same");
  });

  it("names a new page's file after its title until it is committed", () => {
    const { id } = addPage("handbook", { dir: "team" });
    expect(pageNow("handbook", id)!.path).toBe("docs/team/untitled.md");
    editPage("handbook", id, { title: "Rolling back a deploy" });
    expect(pageNow("handbook", id)!.path).toBe("docs/team/rolling-back-a-deploy.md");
    // The route stays, so the page doesn't close while its title is typed.
    expect(pageNow("handbook", id)!.id).toBe(id);
  });

  it("keeps an edited page's file where it is when its title changes", () => {
    editPage("handbook", "deploying", { title: "Shipping a site" });
    expect(pageNow("handbook", "deploying")!.path).toBe("docs/engineering/deploying.md");
    expect(pageNow("handbook", "deploying")!.lines[0]).toBe("title: Shipping a site");
  });

  it("fixes links in a page and to it when it moves, and undoes all of it", () => {
    const before = docsProjectNow("handbook").pages.map((p) => p.body);
    const undo = movePage("handbook", "deploying", "team");
    expect(pageNow("handbook", "deploying")!.path).toBe("docs/team/deploying.md");
    expect(linksIn(pageNow("handbook", "onboarding")!.body)).toContain("deploying.md");
    expect(pageNow("handbook", "deploying")!.folder).toBe("Team");
    undo();
    expect(docsProjectNow("handbook").pages.map((p) => p.body)).toEqual(before);
    expect(docsProjectNow("handbook").pages.every((p) => p.state === "same")).toBe(true);
  });

  it("moves a page back without leaving a change behind", () => {
    movePage("handbook", "deploying", "team");
    movePage("handbook", "deploying", "engineering");
    expect(docsProjectNow("handbook").pages.filter((p) => p.state !== "same")).toEqual([]);
  });

  it("points links back when a move is discarded", () => {
    movePage("handbook", "deploying", "team");
    discardPage("handbook", "deploying");
    expect(docsProjectNow("handbook").pages.filter((p) => p.state !== "same")).toEqual([]);
  });

  it("deletes with an undo that keeps edits made since", () => {
    const undo = deletePage("handbook", "deploying");
    expect(pageNow("handbook", "deploying")).toBeUndefined();
    editPage("handbook", "on-call", { title: "On call" });
    undo();
    expect(pageNow("handbook", "deploying")!.state).toBe("same");
    expect(pageNow("handbook", "on-call")!.title).toBe("On call");
  });

  it("never gives two pages the same file or route", () => {
    const a = addPage("handbook", { dir: "team", title: "Notes" }).id;
    const b = addPage("handbook", { dir: "team", title: "Notes" }).id;
    duplicatePage("handbook", "decisions");
    expect(a).not.toBe(b);
    expect(new Set(paths()).size).toBe(paths().length);
    discardPage("handbook", a);
    expect(pageNow("handbook", a)).toBeUndefined();
  });

  it("keeps pages across a reload", async () => {
    editPage("help", "refunds", { title: "Getting a refund" });
    leave();
    const saved = JSON.parse(window.localStorage.getItem("corpus.pages")!) as object;
    expect(Object.keys(saved)).toEqual(["help/refunds"]);
  });
});
