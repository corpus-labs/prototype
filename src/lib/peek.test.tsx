// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { usePeek } from "./peek";

/** A window with an edge, a sidebar that may be closed, and a page beside it. */
function Window({ closed = true, menu = false }: { closed?: boolean; menu?: boolean }) {
  const panel = React.useRef<HTMLDivElement>(null);
  const { peek, settle } = usePeek(closed, panel);
  return (
    <>
      <div id="edge" data-peek tabIndex={0} />
      <div
        id="sidebar"
        ref={panel}
        data-peek={peek === "away" ? undefined : ""}
        data-state={peek}
        onTransitionEnd={settle}
      >
        <a id="row" tabIndex={0} data-popup-open={menu || undefined} />
      </div>
      <p id="page" tabIndex={0} />
    </>
  );
}

let root: Root;
const $ = (id: string) => document.getElementById(id)!;
const state = () => $("sidebar").dataset.state;
const render = (props: React.ComponentProps<typeof Window> = {}) =>
  act(() => root.render(<Window {...props} />));
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const point = (id: string, init: PointerEventInit = {}, type = "pointermove") =>
  act(() => void $(id).dispatchEvent(new PointerEvent(type, { bubbles: true, ...init })));
const press = (key: string) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true });
  act(() => void $("page").dispatchEvent(event));
};

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot($("root"));
  await render();
});

afterEach(async () => {
  await act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the closed sidebar", () => {
  it("comes out when the edge is pointed at, and goes once the pointer has left it", async () => {
    await point("edge");
    await pass(100);
    expect(state()).toBe("out");
    await point("row");
    await pass(2000);
    expect(state()).toBe("out");
    await point("page");
    await pass(400);
    expect(state()).toBe("leaving");
    await act(() => void $("sidebar").dispatchEvent(new Event("transitionend", { bubbles: true })));
    expect(state()).toBe("away");
  });

  it("ignores a pointer that only crosses the edge", async () => {
    await point("edge");
    await pass(40);
    await point("page");
    await pass(1000);
    expect(state()).toBe("away");
  });

  it("forgives a pointer that slips off and comes back", async () => {
    await point("edge");
    await pass(100);
    await point("page");
    await pass(200);
    await point("row");
    await pass(1000);
    expect(state()).toBe("out");
  });

  it("isn't for a finger, or for selecting text that far", async () => {
    await point("edge", { pointerType: "touch" });
    await pass(1000);
    expect(state()).toBe("away");
    await point("edge", { buttons: 1 });
    await pass(1000);
    expect(state()).toBe("away");
  });

  it("doesn't come out for something dragged in, but stays for a page of its own", async () => {
    await point("edge", {}, "dragover");
    await pass(1000);
    expect(state()).toBe("away");
    await point("edge");
    await pass(100);
    await point("page", {}, "dragover");
    await pass(200);
    await point("row", {}, "dragover");
    await pass(1000);
    expect(state()).toBe("out");
    await point("page", {}, "dragover");
    await pass(400);
    expect(state()).toBe("leaving");
  });

  it("stays while a menu of its own is open", async () => {
    await point("edge");
    await pass(100);
    await render({ menu: true });
    await point("page");
    await pass(3000);
    expect(state()).toBe("out");
    await render({ menu: false });
    await pass(400);
    expect(state()).toBe("leaving");
  });

  it("stays when that menu took the focus and gives it back", async () => {
    await point("edge");
    await pass(100);
    await point("row");
    await render({ menu: true });
    await act(() => $("page").focus());
    await pass(1000);
    await render({ menu: false });
    await act(() => $("row").focus());
    await pass(1000);
    expect(state()).toBe("out");
  });

  it("goes when the focus moves on, even from under a pointer at rest", async () => {
    await point("edge");
    await pass(100);
    await act(() => $("row").focus());
    await act(() => $("edge").focus());
    expect(state()).toBe("out");
    await act(() => $("page").focus());
    expect(state()).toBe("leaving");
  });

  it("goes at once on Escape, which the page never hears", async () => {
    const heard = vi.fn();
    $("page").addEventListener("keydown", heard);
    await press("Escape");
    expect(heard).toHaveBeenCalledTimes(1);
    await point("edge");
    await pass(100);
    await press("Escape");
    expect(state()).toBe("leaving");
    expect(heard).toHaveBeenCalledTimes(1);
    // It waits for the pointer to leave and come back.
    await pass(1000);
    expect(state()).toBe("leaving");
  });

  it("doesn't bounce out from under the pointer as it closes", async () => {
    await render({ closed: false });
    await render({ closed: true });
    await point("row");
    await pass(1000);
    expect(state()).toBe("away");
  });

  it("needs the pointer to move, not the page under it", async () => {
    await point("edge", {}, "pointerover");
    await pass(1000);
    expect(state()).toBe("away");
  });

  it("does nothing while it's open", async () => {
    await render({ closed: false });
    await point("edge");
    await pass(1000);
    expect(state()).toBe("away");
  });
});
