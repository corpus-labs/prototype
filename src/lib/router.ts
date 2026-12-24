import * as React from "react";

// Views are plain #names (letters, digits, hyphens) so links into the page
// survive being shared. A page's own section comes after two hyphens, which no
// id has: #handbook-deploying--rolling-back.
// Corpus opens on the inbox: what is waiting on a person, beside the library it belongs in.
const DEFAULT = "inbox";

/** Back to the top of the page: the window on phones, the content panel on desktop. */
export function toTop() {
  window.scrollTo({ top: 0 });
  document.querySelector<HTMLElement>("[data-scroll-root]")?.scrollTo({ top: 0 });
}

export function parseHash(hash: string): { route: string; section: string | null } {
  const name = hash.replace(/^#/, "");
  if (!/^[a-z0-9-]+$/i.test(name)) return { route: DEFAULT, section: null };
  const at = name.indexOf("--");
  if (at < 1) return { route: name, section: null };
  return { route: name.slice(0, at), section: name.slice(at + 2) || null };
}

const now = () => parseHash(window.location.hash);
const same = (a: ReturnType<typeof now>, b: ReturnType<typeof now>) =>
  a.route === b.route && a.section === b.section;

/** The page on screen, and the section its address names. */
export function useAddress() {
  const [address, setAddress] = React.useState(now);
  React.useEffect(() => {
    const on = () => {
      const next = now();
      setAddress((was) => (same(was, next) ? was : next));
      // A section is scrolled to by the page once it's drawn.
      if (!next.section) toTop();
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return address;
}

export function navigate(route: string, section?: string | null) {
  const to = href(route, section);
  if (window.location.hash === to || (now().route === route && !now().section && !section)) {
    if (!section) toTop();
    // The address already says so, but the reader has moved since. Say it again.
    else window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  window.location.hash = to;
}

export function href(route: string, section?: string | null) {
  return `#${route}${section ? `--${section}` : ""}`;
}

/** The whole address of a page, or of one section on it, for sending to somebody. */
export function addressOf(route: string, section?: string | null) {
  return window.location.href.split("#")[0] + href(route, section);
}
