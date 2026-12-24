// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { kept, shared } from "./shared";

beforeEach(() => window.localStorage.clear());

describe("shared values", () => {
  it("updates from a value or a function, and goes back to how it started", () => {
    const n = shared(1);
    n.set(2);
    n.set((x) => x + 1);
    expect(n.get()).toBe(3);
    n.reset();
    expect(n.get()).toBe(1);
  });

  it("keeps a value for the next visit, and forgets it on reset", () => {
    const list = kept("t.list", z.array(z.string()), []);
    list.set(["a"]);
    expect(kept("t.list", z.array(z.string()), []).get()).toEqual(["a"]);
    list.reset();
    expect(window.localStorage.getItem("t.list")).toBeNull();
  });

  it("ignores anything in storage that isn't what it expects", () => {
    window.localStorage.setItem("t.bad", '{"not":"a list"}');
    expect(kept("t.bad", z.array(z.string()), ["ok"]).get()).toEqual(["ok"]);
    window.localStorage.setItem("t.bad", "{broken");
    expect(kept("t.bad", z.array(z.string()), ["ok"]).get()).toEqual(["ok"]);
  });
});
