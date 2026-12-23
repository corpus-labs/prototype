// Values more than one part of the app reads, outside React's tree. A kept one also survives
// a reload, in this browser only.
import * as React from "react";
import type { z } from "zod";

export type Shared<T> = {
  get: () => T;
  set: (next: T | ((now: T) => T)) => void;
  /** Reads the value in a component, which updates when it changes. */
  use: () => T;
  /** Back to how it started, and forgotten if it was kept. */
  reset: () => void;
};

export function shared<T>(initial: T): Shared<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const get = () => value;
  const set: Shared<T>["set"] = (next) => {
    // A function is an update, since none of these values are functions themselves.
    const to = typeof next === "function" ? (next as (now: T) => T)(value) : next;
    if (Object.is(to, value)) return;
    value = to;
    listeners.forEach((l) => l());
  };
  return {
    get,
    set,
    use: () => React.useSyncExternalStore(subscribe, get),
    reset: () => set(initial),
  };
}

function load<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const text = window.localStorage.getItem(key);
    const read = text === null ? null : schema.safeParse(JSON.parse(text));
    return read?.success ? read.data : fallback;
  } catch {
    // Storage can be blocked, or hold something that isn't ours. Start from the default.
    return fallback;
  }
}

/**
 * A value this browser keeps for the next visit. Other tabs follow along, unless it's about
 * how one window looks, like which branches of the tree are open.
 */
export function kept<T>(
  key: string,
  schema: z.ZodType<T>,
  initial: T,
  { follow = true }: { follow?: boolean } = {},
): Shared<T> {
  const value = shared(load(key, schema, initial));
  if (follow && typeof window !== "undefined")
    window.addEventListener("storage", (event) => {
      if (event.key === key) value.set(load(key, schema, initial));
    });
  return {
    ...value,
    set: (next) => {
      const before = value.get();
      value.set(next);
      if (Object.is(before, value.get())) return;
      try {
        window.localStorage.setItem(key, JSON.stringify(value.get()));
      } catch {
        // The value still holds until the page reloads.
      }
    },
    reset: () => {
      value.reset();
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Nothing was kept in the first place.
      }
    },
  };
}
