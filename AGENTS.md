# Agent Development Notes

This is a Foldkit app. Read [`FOLDKIT.md`](./FOLDKIT.md) before writing any code in this project. It covers the architecture, the APIs, and the conventions the project is built on.

Foldkit owns `FOLDKIT.md` and replaces it whole on upgrade. This file is yours. Anything you want an agent to know about this project goes below, where an upgrade won't touch it.

`FOLDKIT.md` reads the line below to decide whether it has already offered to vendor the Foldkit source. Leave it in place.

subtree_prompted: false

## Project Notes

- `src/core/` is the math domain: question generators, exact fractions, answer checking. It has no views and no Commands, and must stay that way so it can be tested on its own.
- A _topic_ (`src/core/topic.ts`) has _levels_; a level is a description plus an Effect that draws one `Problem` from the `Random` service. Add a topic by exporting it from a file in `src/core/exercises/` and listing it in that file's `topics`. The library page, the worksheet page and the catalog tests pick it up from there.
- A worksheet is fully described by its `WorksheetSpec` (topic, level, count, seed), which lives in the URL. Generation is seeded with `Random.withSeed`, so the same link always gives the same questions. Never generate questions from an unseeded source.
- A question may include prose. Write it with the `prose` tagged template (`` prose`Mia has ${7} marbles.` ``), which keeps numbers and fractions as their own tokens. A question with prose is drawn as a wrapping paragraph with the answer below it.
- A question may include a diagram, such as a number line: a `Diagram` token holding the picture's numbers as data (`src/core/diagram.ts`), drawn as an SVG in `src/view/diagram.ts`. Its description in words (`diagramText`) names it for screen readers and is part of the question's plain text, so questions with different diagrams are never duplicates. To add a kind of diagram, add a variant to `Diagram`, a case to `diagramText` and a case to `diagramView`. Draw in `currentColor` so it follows light and dark mode and prints in black.
- A question may include a table: a grid of `cell`s, with one `blankCell` for the missing value, built with `table`. A table question is drawn as its words, the table, then the answer below it, and the answer key fills the blank cell.
- Answers are entered in separate boxes (`src/core/entry.ts`), never as free text. A fraction is a numerator box over a denominator box. A signed fraction gets one minus toggle in front of the whole fraction; the boxes themselves only hold digits, and the number box takes one leading minus.
- Any answer that is a row of boxes and fixed symbols, such as a time `☐ : ☐`, uses the general Answer layout in `src/core/answers/boxes.ts`. Each box there has a kind with its own masking and its own exact check, a box is known by its position so a kind can repeat, and a question is right only when every box is. Its check rule says how the boxes are matched to their values: `InPlace`, each box against its own, or `AnyOrder`, where groups of boxes may come in any order but each must match a different group of the answer, as with the factors of a number. A new layout of this sort needs only a constructor there, plus any new box kind.
- The site is a client-rendered SPA with path routing, so the host must serve `index.html` for unknown paths.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

