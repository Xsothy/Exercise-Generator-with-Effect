# The link is the whole worksheet; single-topic links were dropped

A worksheet is an ordered list of parts plus one seed, and all of it lives in one link
(`/worksheet?parts=<topic>.<level>.<count>,…&seed=…`). There is no backend to store worksheets,
so the link is the only way to share or reproduce one, and the full link is printed at the foot
of the sheet. When mixed-topic worksheets arrived, the older `/topic/<id>/<level>?count=&seed=`
links and the printed codes that went with them ("Worksheet fraction-add-2-k7m2qd") were dropped
on purpose rather than kept as an alias: keeping them working was judged not a concern, and one
link format is simpler than two.

## Consequences

- An old `/topic/...` link or printed code no longer reproduces its questions.
- Each part's questions depend only on the seed and that part's own settings, so editing one
  part never changes another part's questions. Changing how a part draws from the seed changes
  every existing link, so treat that derivation as part of the link format.
