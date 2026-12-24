# Proposed: edits kept in the browser, and one place to see them

Date: December 24, 2026. Status: exploration on the `reimagine` branch, for the owner to accept. It ends when Phase 5 writes files.

The prototype kept edits in the tab, so a reload lost them, and each page had its own Discard. An editor can't be judged that way. Nobody writes more than a sentence into something that forgets.

## 1. Edits are kept in this browser

**Decision.** Every edit, new page, move, deletion, answer, and simulated commit is kept in the browser's local storage, on top of the sample files. The sample files never change. What comes back is checked with zod, and anything that doesn't read as ours is left out. Tabs follow each other. If the browser refuses to keep an edit, which happens when embedded pictures fill it, the Changes panel says so.

**Why.** It's the closest thing to a working copy without a server, and it lets the writing be tried for real.

## 2. One panel lists what changed

**Decision.** Changes, in the sidebar, lists everything that differs from the files across every project, with the words that changed inside each page. A page, its row in the tree, and the panel all read the same list, so they agree. Each change can be discarded, and discarding can be undone. Component and guideline files are committed here, with a message, through the simulated commit. Docs pages can't be, and the panel says they stay in this browser for now.

**Why.** Writers want to see their own changes before anybody else does, and git's own words for that (status, diff, commit) shouldn't be a price for writing. There is still no Save button, because one that saves nothing would mislead people.

## 3. Moving a page fixes its links

**Decision.** Moving a page to another folder rewrites the links on it and the links to it, as edits of their own. An address in the app that no longer has a page says what happened, and offers to bring back one that was deleted here.

**Why.** Links are relative file paths, so a move breaks them unless something rewrites them.

## 4. Starting over

**Decision.** Settings has "Start over", which puts everything back the way it came. It can be undone too.

**Why.** It's a demo. Whoever shows it next needs it clean.

## What Phase 5 takes from this

- `src/lib/pages.ts` and `src/lib/store.tsx` are the only two places that keep edits, and `src/lib/changes.ts` is the only place that compares them. The server replaces those three.
- A change already holds what a commit needs: the repository, the path, the old path if it moved, and the text before and after.
- Local storage holds about 5 MB. That's enough for words, and not for many pictures.

## Open questions

- When Phase 5 lands, does an edit reach the working tree as it's typed, or when somebody commits? This prototype suggests the first, with Changes standing in for `git status`.
- Two people editing one page isn't covered here or in `PLAN.md`. Logins are under "Later" there.
