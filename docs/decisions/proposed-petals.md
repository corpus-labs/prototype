# Proposed: petals, and a landing page that is its own demo

Status: proposed, on the `reimagine` branch. An exploration for the owner to accept or reject. Updated December 24, 2026: the owner found small petals odd in the inbox and hard to recognize in the closed sidebar. In the app, petals now draw a project and its pages, and nothing else.

The mark is one circle laid over four that touch. Each petal is what the middle circle shares with one of the others. This takes that shape and gives it one meaning, so the look comes from structure. Geist, the neutral chrome, and the palettes stay as they were.

## One petal is one thing

- Filled means it's there. An outline means not yet.
- A project's map draws each page as a filled petal and each question no page answers as an outline. It heads every project's home, and Projects draws all of them at one scale. Projects loses its grid and rows switch.
- A component page is a whole mark once its props, rules, examples, and accessibility notes are written.
- On the landing page, each of the four jobs is the mark with one petal lit: AI memory, support answers, docs and help center, or design systems.

Three uses were tried and dropped. Asks were counted in petals, in groups of five, and the readers of a page were petals that emptied while an edit wasn't committed. On their own and that small they read as stray crescents, and nobody counts to fourteen in shapes. Asks are now a number, and readers are their own logos with a sentence saying whether they have the latest words.

The third was a project's kind, as the mark with one petal lit beside its name in the sidebar and in search. At that size the petals look alike, and with the sidebar closed there was no name to go by. Each kind now has an ordinary icon: shapes for a design system, an open book for docs, and a lifebuoy for a help center (`src/components/project-icon.tsx`).

## In the app

- Docs, guideline, and component pages get a column beside them when there's room: headings, questions asked, and who reads it. It no longer repeats the project's map, which the page tree already shows.
- What agents receive is set on ink in both themes. People read on paper.
- The inbox shows each draft in place at the end of its page. A question with no draft can be answered there. Either way the words can be changed there before they go on the page.
- An open question beside a page offers its drafted answer, which goes into the text as an edit. One with no draft links to the inbox.
- Settings has a list of its sections beside it.
- The published site takes the company's color, not Corpus's, and opens with the most asked questions already answered.

## On the landing page

One sentence from the sample refunds page can be edited in the hero, and every reader further down repeats it. The support bot, the file download, and the price comparison work on the page. The waitlist form, the price test, and the four job ids are unchanged.

## Open questions

- The price comparison assumes one license covers a team of five and one site. License scope is still open in `PLAN.md`.
- Settings shows an $89 license while the landing page tests $79 and $99.
