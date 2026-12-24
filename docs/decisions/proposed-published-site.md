# Proposed: the published site

Date: December 24, 2026. Status: exploration on the `reimagine` branch, for the owner to accept. The site is drawn in the prototype from the same pages the editor changes. Nothing is hosted: building and publishing the real one is under "Later" in `PLAN.md`.

Docs projects and help centers publish as a site. It competes with Mintlify, GitBook, and Zendesk, so it has to stand next to theirs.

## 1. The site belongs to the company

**Decision.** The site has the company's color, tokens, and name, and no Corpus chrome. One color runs across the top of every page, and the home page's big field sits in it. Light and dark both work, and the reader can switch.

**Why.** People publish a site to look like themselves. Most docs tools give everyone the same page with a different logo.

## 2. Asking comes first

**Decision.** The home page opens on one line to type on, as big as a title. Typing lists the articles that say those words. Asking answers from the pages in the same size, and names the page and section it used. When no page covers the question it says so, and the question joins the owner's inbox. Below that are the questions people ask most, already answered. The same field is one key away on every page: ⌘K or a slash.

**Why.** Search, a chat bubble, and an FAQ are three places to look for one thing. The inbox is what makes "I don't know" useful to the owner.

## 3. Reading

**Decision.** An article has the list of articles on the left, its own headings on the right, whether it helped at the end, and the next article after that. Phones get the same parts, folded away. Pages print cleanly.

## 4. For AI tools

**Decision.** Every article can be copied as Markdown, has an address that ends in `.md`, and is listed in `llms.txt`. The words are the file's own, from the function the editor's Agents view uses.

**Why.** Readers paste docs into AI tools all day. They should get the page, not a copy of its HTML.

## Only in the prototype

- The black pill at the bottom right leads back to Corpus. It also switches the site between your edits and what's published, when the two differ.
- Addresses can't hold a dot here, so `-md` and `-llms-txt` stand in for `.md` and `llms.txt`.

## Open questions

- Charged UI, the design system, has an address but no published site yet.
- Search on the site is word matching in the browser. `0000-foundations.md` settles on minisearch, which replaces it in Phase 3.
