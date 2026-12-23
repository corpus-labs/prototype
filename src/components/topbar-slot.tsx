// The place in the app's top bar where a page puts its own controls, so the page itself is
// only its words. Desktops and phones have a bar each, and only one of them is on screen.
import * as React from "react";
import { createPortal } from "react-dom";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

type Bar = "desktop" | "mobile";
type Slots = Record<Bar, HTMLElement | null>;

const SlotsContext = React.createContext<{
  slots: Slots;
  place: (bar: Bar, el: HTMLElement | null) => void;
}>({ slots: { desktop: null, mobile: null }, place: () => {} });

export function TopbarSlots({ children }: { children: React.ReactNode }) {
  const [slots, setSlots] = React.useState<Slots>({ desktop: null, mobile: null });
  const place = React.useCallback(
    (bar: Bar, el: HTMLElement | null) =>
      setSlots((now) => (now[bar] === el ? now : { ...now, [bar]: el })),
    [],
  );
  const value = React.useMemo(() => ({ slots, place }), [slots, place]);
  return <SlotsContext value={value}>{children}</SlotsContext>;
}

/** Goes in a bar, where the controls should appear. */
export function TopbarSlot({ bar, className }: { bar: Bar; className?: string }) {
  const { place } = React.useContext(SlotsContext);
  const ref = React.useCallback((el: HTMLElement | null) => place(bar, el), [bar, place]);
  return <div ref={ref} className={cn("flex items-center gap-1 empty:hidden", className)} />;
}

/** Draws a page's controls in whichever bar is showing. */
export function InTopbar({ children }: { children: React.ReactNode }) {
  const { slots } = React.useContext(SlotsContext);
  const bar = useIsMobile() ? slots.mobile : slots.desktop;
  return bar && createPortal(children, bar);
}
