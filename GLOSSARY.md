# Math Exercise Generator

Printable, self-checking math worksheets for teachers and parents. A worksheet is generated on
the reader's device and is fully described by its link.

## Language

**Topic tree**:
All of grade 1–12 math arranged by subject, four depths deep: Strand → Sub-strand → Topic →
Level. Every branch has all four depths, and every topic has exactly one place in it.

**Strand**:
A top-level branch of the topic tree: Number; Algebra and functions; Geometry and measures;
Statistics and probability; Calculus; Mechanics.
_Avoid_: Group, domain, area

**Sub-strand**:
A branch inside a strand that holds topics, such as Fractions under Number. Every strand has at
least one.
_Avoid_: Section, cluster, subtopic

**Topic**:
One kind of exercise, such as Adding fractions or Division. It sits under exactly one sub-strand.
_Avoid_: Exercise type, category

**Planned topic**:
A topic in the topic tree that has no levels yet. The library lists it as coming soon, and it
can't be opened. It stops being planned once it is built.
_Avoid_: Stub, placeholder topic

**Level**:
A graded step of difficulty within a topic, numbered from 1. A topic has 1 to 6 levels, and each
level adds exactly one new demand over the one before it, such as bigger numbers, one more step, a
harder answer form or a new case. All of a level's questions share one answer layout. Once
published, a level's number and meaning never change; new levels only go after the last one.
_Avoid_: Difficulty, stage

**Answer layout**:
The fixed arrangement of boxes, symbols and choices a question's answer is entered in, such as
`( x + ☐ )( x + ☐ )` or `☐ : ☐`. An answer is never typed as free text.
_Avoid_: Template, answer format, input

**Check rule**:
How an answer layout's boxes are matched to the model answer: each box in its own place, as in a
time, or groups of boxes in any order, as in a list of factors, where each group must match a
different part of the answer.
_Avoid_: Marking mode, validator

**Diagram**:
A picture inside a question, such as a number line, clock face or bar chart, drawn from the
question's own numbers.
_Avoid_: Image, figure (for the general idea)

**Grade**:
The school year a topic or level is usually taught in. It's a tag on the tree, never a branch of
it.
_Avoid_: Year, stage (as a branch)

**Worksheet**:
An ordered list of one or more parts, plus a seed, that always produces the same questions.
_Avoid_: Sheet, test, exercise set

**Part**:
One piece of a worksheet: a topic at a level with a number of questions, shown under its own
lettered heading (Part A, Part B, …).
_Avoid_: Section, block, segment

**Seed**:
The short code that, together with the parts, fixes which questions a worksheet gets.
_Avoid_: Code, key

**Answer key**:
The printed list of model answers for a worksheet, laid out by part.
