// @vitest-environment jsdom
import { afterEach, expect, it } from "vite-plus/test";

import { answers, handled, markDone, setAnswer } from "./inbox";
import { docsProjectNow, editPage } from "./pages";
import { startOver } from "./start-over";
import { setFile, work } from "./store";

// Saves now, instead of after the last test, when there's no window to save in.
afterEach(() => void window.dispatchEvent(new Event("pagehide")));

it("puts everything back, and can take that back too", () => {
  const edited = () => docsProjectNow("handbook").pages.filter((p) => p.state !== "same").length;
  editPage("handbook", "deploying", { title: "Shipping" });
  setFile("button", "Changed.");
  markDone("c-nonprofit", "closed");
  setAnswer("h-rollback", "Press the button.");

  const undo = startOver();
  expect(edited()).toBe(0);
  expect(work.get().files).toEqual({});
  expect(handled.get()).toEqual({});
  expect(answers.get()).toEqual({});

  undo();
  expect(edited()).toBe(1);
  expect(work.get().files).toHaveProperty("button", "Changed.");
  expect(handled.get()).toEqual({ "c-nonprofit": "closed" });
  expect(answers.get()).toEqual({ "h-rollback": "Press the button." });
});
