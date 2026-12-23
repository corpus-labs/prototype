// Key names as the reader's own keyboard prints them.
const apple = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export const MOD = apple ? "⌘" : "Ctrl+";
export const ALT = apple ? "⌥" : "Alt+";
export const SHIFT = apple ? "⇧" : "Shift+";

/** ⌘ on Apple keyboards, Ctrl everywhere else. */
export const isMod = (event: { metaKey: boolean; ctrlKey: boolean }) =>
  apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
