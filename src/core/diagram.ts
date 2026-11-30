import { Array, Schema } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import { signed } from './sign'

/** A picture inside a question, described by the question's own numbers so
 *  the same seed always draws the same picture. Each kind is drawn by
 *  `view/diagram.ts` and described in words by `diagramText`; adding a kind
 *  means adding a variant here and a case in both.
 *
 *  `NumberLine` has `intervals + 1` evenly spaced marks, worth `from`,
 *  `from + step` and so on. The marks worth one of `labels` show their
 *  number, and an arrow points at the value `marked`, which may fall halfway
 *  between two marks. */
export const Diagram = defineTaggedUnion({
  NumberLine: {
    from: Schema.Number,
    step: Schema.Number,
    intervals: Schema.Number,
    labels: Schema.Array(Schema.Number),
    marked: Schema.Number,
  },
})
export type Diagram = typeof Diagram.Type
export type NumberLine = typeof Diagram.NumberLine.Type

/** Joins a list the way it is read: `a`, `a and b`, `a, b and c`. */
const listed = (items: ReadonlyArray<string>): string =>
  Array.match(items, {
    onEmpty: () => '',
    onNonEmpty: all => {
      const rest = Array.initNonEmpty(all)
      const last = Array.lastNonEmpty(all)
      return Array.isArrayEmpty(rest)
        ? last
        : `${Array.join(rest, ', ')} and ${last}`
    },
  })

/** The 1-based mark a value sits at, which may be a half. */
const markOf = (line: NumberLine, value: number): number =>
  (value - line.from) / line.step + 1

const arrowText = (line: NumberLine): string => {
  const mark = markOf(line, line.marked)
  return Number.isInteger(mark)
    ? `with an arrow at mark ${mark}`
    : `with an arrow halfway between marks ${Math.floor(mark)} and ${Math.ceil(mark)}`
}

/** A number line in words: how many marks it has, which are labelled and
 *  where the arrow is. It says what the picture shows, never the value at
 *  the arrow, so it can be read aloud as the question. */
const numberLineText = (line: NumberLine): string =>
  `Number line with ${line.intervals + 1} marks, labelled ${listed(
    Array.map(
      line.labels,
      label => `${signed(label)} at mark ${markOf(line, label)}`,
    ),
  )}, ${arrowText(line)}`

/** A diagram in words. It is read by screen readers in place of the picture,
 *  and is part of a question's plain text, so two questions with different
 *  diagrams are never taken for the same question. */
export const diagramText = (diagram: Diagram): string =>
  Diagram.match<string>(diagram, {
    NumberLine: numberLineText,
  })
