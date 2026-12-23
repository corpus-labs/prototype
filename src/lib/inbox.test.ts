// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { asked, handled, markDone, noteUnanswered } from "./inbox";

beforeEach(() => {
  asked.reset();
  handled.reset();
});

describe("a question no page answers", () => {
  it("goes in the inbox under an address made from its words", () => {
    expect(noteUnanswered("help", "do you sell  gift cards?", "invoices")).toBe(
      "asked-do-you-sell-gift-cards",
    );
    expect(asked.get()).toEqual([
      {
        id: "asked-do-you-sell-gift-cards",
        project: "help",
        text: "Do you sell gift cards?",
        count: 1,
        near: "invoices",
      },
    ]);
  });

  it("is counted, not repeated, however it's worded", () => {
    const id = noteUnanswered("help", "Do you sell gift cards?");
    expect(noteUnanswered("help", "do you sell a gift card")).toBe(id);
    expect(asked.get()).toMatchObject([{ id, count: 2 }]);
  });

  it("adds to the count of one the inbox already has", () => {
    expect(noteUnanswered("help", "do you offer discounts for nonprofits")).toBe("c-nonprofit");
  });

  it("comes back when it's asked again after somebody closed it", () => {
    const id = noteUnanswered("help", "Do you sell gift cards?");
    markDone(id, "closed");
    noteUnanswered("help", "Do you sell gift cards?");
    expect(handled.get()).toEqual({});
  });

  it("gets a short address that never ends in half a word", () => {
    const id = noteUnanswered(
      "handbook",
      "Which of the campus sites is allowed to use the experimental calendar feature?",
    );
    expect(id).toBe("asked-which-of-the-campus-sites-is-allowed-to-use-the");
  });

  it("keeps two questions apart when their addresses would match", () => {
    const first = noteUnanswered("help", "¿Dónde?");
    const second = noteUnanswered("help", "どこですか");
    expect(new Set([first, second]).size).toBe(2);
  });
});
