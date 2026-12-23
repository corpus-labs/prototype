import { expect, it } from "vite-plus/test";

import { ago } from "./time";

it("says how long ago something happened", () => {
  const now = Date.UTC(2026, 11, 20, 12);
  const minute = 60_000;
  expect(ago(now - 20_000, now)).toBe("Just now");
  expect(ago(now - minute, now)).toBe("1 minute ago");
  expect(ago(now - 59 * minute, now)).toBe("59 minutes ago");
  expect(ago(now - 60 * minute, now)).toBe("1 hour ago");
  expect(ago(now - 26 * 60 * minute, now)).toBe("Yesterday");
  expect(ago(now - 5 * 24 * 60 * minute, now)).toBe("5 days ago");
  expect(ago(now - 40 * 24 * 60 * minute, now)).toBe("Nov 10, 2026");
});
