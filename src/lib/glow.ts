/**
 * Tints an element for a moment, so the eye finds it. It's an animation and not a class, since
 * the editor reads its own elements and would take a new class for an edit.
 */
export function glow(
  el: Element,
  color = "var(--glow, color-mix(in oklch, var(--foreground) 9%, transparent))",
) {
  const on = { backgroundColor: color, boxShadow: `0 0 0 6px ${color}`, borderRadius: "3px" };
  const off = { ...on, backgroundColor: "transparent", boxShadow: "0 0 0 6px transparent" };
  el.animate?.([on, { ...on, offset: 0.3 }, off], { duration: 2200, easing: "ease-out" });
}
