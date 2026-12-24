# Proposed: the docs editor

Date: November 4, 2026. Status: sections 1 to 6 accepted for the prototype. Sections 7 to 11 were added on December 24, 2026, on the `reimagine` branch, for the owner to accept. Revisit when Phase 5 starts writing files.

This builds on [proposed-projects-and-docs.md](proposed-projects-and-docs.md). Docs projects are Markdown files in git, and this record covers how people write them.

## 1. Milkdown, from its separate packages

**Decision.** Use Milkdown 7.22.3, installed as individual `@milkdown/*` packages, with a small React wrapper of our own. Don't use `@milkdown/crepe`, `@milkdown/react`, or `@milkdown/kit`.

**Why.** Milkdown is ProseMirror with remark as its Markdown layer, which is the same unified toolchain Phase 1 uses. The ready-made pieces carry other baggage. Crepe depends on Vue, CodeMirror with every language, and KaTeX. `@milkdown/react` depends on Crepe. `@milkdown/kit` depends on `@milkdown/components`, which is built with Vue. Our toolbar and menus use shadcn so they match the rest of Corpus.

**Revisit if** keeping our own toolbar, slash menu, and page picker costs more than adopting Crepe's.

## 2. One Markdown style, so saving never reformats

**Decision.** Corpus writes Markdown one way, set in `core/markdown/style.ts`: `-` bullets, `_` emphasis, `**` strong, fenced code, `---` rules, one-space list indent, and ATX headings. The editor writes with it, and `normalizeMarkdown()` in `core/` applies it. Fixtures are stored normalized. A test loads every fixture into the editor and expects the same text back.

**Why.** Files live in git. If opening and saving a page rewrote bullets or emphasis markers, every edit would come with noise that hides the real change.

**Consequence.** A repository written in another style gets one separate "Format" commit the first time, in Phase 5, before any real edit.

## 3. Standard Markdown links between pages

**Decision.** Links between pages are relative Markdown links, such as `[Deploying a site](../engineering/deploying.md)`. Typing `[[` in the editor opens a page picker that inserts one. Pages show which other pages link to them.

**Why.** The files read correctly on GitHub and in any Markdown tool, and agents get them as they are. Obsidian can be set to write the same format. Wikilinks would need resolving before agents or GitHub could follow them.

**Since then.** A link can point at a section, such as `deploying.md#rolling-out`: type `#` after the page in the `[[` menu. Dragging a page from the sidebar into the text links to it too. Every written page, not only docs pages, lists the pages that link to it.

## 4. Frontmatter stays out of the editor, and raw HTML stays inert

**Decision.** `title` and `description` are edited as fields above the page, and every other frontmatter line is kept exactly as it was. Raw HTML in a page shows as text and is never rendered as markup.

**Why.** Rich text editors aren't built for YAML. Showing HTML as text keeps the rule that Corpus never executes what's in a file.

## 5. Docs pages first, and saving waits for the server

**Decision.** The editor started with docs pages only. Component and guideline pages followed once Do, Dont, Preview, and Callout had editor nodes of their own (see [proposed-library-and-inbox.md](proposed-library-and-inbox.md), sections 6 and 7). Until Phase 5 can write files, edits stay in the browser (see [proposed-working-copy.md](proposed-working-copy.md)).

**Why.** Plain Markdown proved the editor and the round-trip before the harder blocks. A save button that saves nothing would mislead people.

## 6. Heroicons, and embedded images

Date: November 17, 2026.

**Decision.** Editor icons come from Heroicons (`@heroicons/react`, outline weight) through one `icons.tsx` module. Headings are drawn as type, because Heroicons has no glyphs for them. Images are shrunk to a 1600px edge, re-encoded, and embedded as data URLs, and refused over 1.5 MB.

**Why.** Data URLs keep the editor fully working in the browser until Phase 5. `embed-image.ts` is the one place to change when pictures can be written to the repository.

**Replaced.** This section also added `plugin-block`, `plugin-upload`, `plugin-prism`, and a floating bar for tables. Section 7 replaces them.

## 7. Our own handles, menus, and keys

**Decision.** Everything a person touches in the editor is ours. ProseMirror and Milkdown keep the document, its history, and its Markdown. Seven Milkdown packages went away (`plugin-block`, `plugin-listener`, `plugin-prism`, `plugin-slash`, `plugin-tooltip`, `plugin-upload`, and `transformer`). `refractor`, which came with one of them, is listed directly at 5.0.0. Nothing new was added.

- **One place says what a block is.** `blocks.ts` turns a block into another kind, moves it, duplicates it, deletes it, and adds one after it. The slash menu, the selection bar, the handle, dragging, and the keyboard all go through it, so they can't disagree.
- **No toolbar over the page.** Formatting shows on selected text, and blocks come from `/` and the handle beside each block. A phone has neither a gutter nor a pointer, so its tools sit in a bar on top of the keyboard.
- **Canceling a menu leaves nothing behind.** Escape takes back the `/` or the `[[` and whatever was typed to search, and ⌘Z brings typed words back. Moving to another line takes back a bare `/` or `[[`. A path in a sentence stays, and a slash with a space after it is only a slash (`triggers.ts`).
- **The keyboard does everything the pointer does.** Esc selects the block, the arrows walk from block to block, and Alt+Shift moves one. ⌘/ lists every key.
- **Tables** have a handle on each column and row, and a strip that adds one.
- **Links** show a card with the page's name and what it's about. Clicking one opens it.
- **Pictures** can be pasted, dropped, or chosen. A selected picture shows a field for its description.

**Why.** The ready-made plugins each measured, positioned, and hid their own piece of UI, and the pieces got in each other's way. The plus vanished before anybody could click it, and dropped picture files did nothing.

**Revisit if** a Milkdown upgrade changes the node types or the input rules, which `milkdown.ts` replaces by name.

## 8. What's typed is what's saved

**Decision.** Four rules keep the file honest:

- Text is always escaped, so words that look like Markdown come back as the same words. Typed web addresses stay bare.
- What Markdown can't keep isn't written: empty lines, empty list items, spaces at the end of a line, and the widths of a table's columns.
- Code is kept as typed. Safari turns quotes curly and hyphens long, and the editor turns them back inside code.
- Callouts on docs pages are GitHub's alerts, a quote that starts with `[!NOTE]`. GitHub and Obsidian both draw them, and anything else shows a quote.

**Why.** Each of these was a way for a file to say something its writer didn't.

**Consequence.** Column resizing is gone. Markdown has nowhere to put a width, so it was lost on the next visit.

## 9. Design system blocks are written in place

**Decision.** A Do and the Don't after it are one block, side by side. Their titles and captions are fields that look like the page, with its keys for bold, italic, code, and links. What an example shows is set with controls read from the component's schema, and the preview changes as they do. The file gets one `<Preview />` line for each component, and the code sample under it is rewritten to match for as long as nobody has edited it by hand. The rest of the block's source is kept exactly.

**Why.** The first version had a form for each block, so writing an example meant typing JSX attributes into a text box.

**Consequence.** Lists and trees, such as a menu's items, have no control. They come from the site, not from a page. "Edit as code" opens the `<Preview />` lines themselves for anything the controls don't cover.

## 10. Pages know what they're missing

**Decision.** An empty docs page offers four starting points: a how-to, a runbook, a decision, and an answer. A component page offers the parts it doesn't have yet (rules, examples, accessibility), and puts each one where it belongs in the page. Rules and accessibility start as an empty item with nothing to delete, because agents get every word on the page.

**Why.** The library already counts what a page is missing. This is the shortest way from that count to the words.

## 11. How it's checked

Tests load every fixture into the editor and expect the same text back, and cover blocks, tables, links, captions, pictures, and the MDX source. The rest was checked by driving the app with real keys and pointer events in Chrome and in Safari's engine, on desktop and phone sizes. Firefox and a real phone are still to do.
