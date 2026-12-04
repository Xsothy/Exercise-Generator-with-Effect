import { Array, Option, Schema } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import { signed } from './sign'

const RectangleUnknown = Schema.Literals(['Width', 'Height'])
const RightTriangleUnknown = Schema.Literals([
  'Hypotenuse',
  'Base',
  'Height',
  'Area',
])
const AngleKind = Schema.Literals(['StraightLine', 'Triangle'])

/** A picture inside a question, described by the question's own numbers so
 *  the same seed always draws the same picture. Each kind is drawn by
 *  `view/diagram.ts` and described in words by `diagramText`; adding a kind
 *  means adding a variant here and a case in both.
 *
 *  `NumberLine` has `intervals + 1` evenly spaced marks, worth `from`,
 *  `from + step` and so on. The marks worth one of `labels` show their
 *  number, and an arrow points at the value `marked`, which may fall halfway
 *  between two marks.
 *
 *  `Rectangle`, `RightTriangle` and `AngleFigure` are geometric figures drawn
 *  in `currentColor` with crisp dimension or angle labels. */
export const Diagram = defineTaggedUnion({
  NumberLine: {
    from: Schema.Number,
    step: Schema.Number,
    intervals: Schema.Number,
    labels: Schema.Array(Schema.Number),
    marked: Schema.Number,
  },
  Rectangle: {
    width: Schema.Number,
    height: Schema.Number,
    unit: Schema.String,
    unknownSide: Schema.Option(RectangleUnknown),
  },
  RightTriangle: {
    base: Schema.Number,
    height: Schema.Number,
    hypotenuse: Schema.Option(Schema.Number),
    unknown: RightTriangleUnknown,
    unit: Schema.String,
  },
  AngleFigure: {
    kind: AngleKind,
    given: Schema.Array(Schema.Number),
  },
})
export type Diagram = typeof Diagram.Type
export type NumberLine = typeof Diagram.NumberLine.Type
export type RectangleDiagram = typeof Diagram.Rectangle.Type
export type RightTriangleDiagram = typeof Diagram.RightTriangle.Type
export type AngleFigureDiagram = typeof Diagram.AngleFigure.Type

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

const rectangleText = (rect: RectangleDiagram): string =>
  Option.match(rect.unknownSide, {
    onNone: () =>
      `Rectangle with width ${rect.width} ${rect.unit} and height ${rect.height} ${rect.unit}`,
    onSome: side =>
      side === 'Width'
        ? `Rectangle with unknown width x and height ${rect.height} ${rect.unit}`
        : `Rectangle with width ${rect.width} ${rect.unit} and unknown height x`,
  })

const rightTriangleText = (tri: RightTriangleDiagram): string => {
  if (tri.unknown === 'Area') {
    return `Right-angled triangle with base ${tri.base} ${tri.unit} and height ${tri.height} ${tri.unit}`
  }
  if (tri.unknown === 'Hypotenuse') {
    return `Right-angled triangle with legs ${tri.base} ${tri.unit} and ${tri.height} ${tri.unit} and unknown hypotenuse x`
  }
  const hyp = Option.getOrElse(tri.hypotenuse, () => 0)
  return tri.unknown === 'Base'
    ? `Right-angled triangle with unknown base x, height ${tri.height} ${tri.unit} and hypotenuse ${hyp} ${tri.unit}`
    : `Right-angled triangle with base ${tri.base} ${tri.unit}, unknown height x and hypotenuse ${hyp} ${tri.unit}`
}

const angleFigureText = (figure: AngleFigureDiagram): string => {
  const angles = Array.map(figure.given, angle => `${angle}°`)
  return figure.kind === 'StraightLine'
    ? `Angles on a straight line showing ${listed(angles)} and unknown angle x`
    : `Triangle showing interior angles ${listed(angles)} and unknown angle x`
}

/** A diagram in words. It is read by screen readers in place of the picture,
 *  and is part of a question's plain text, so two questions with different
 *  diagrams are never taken for the same question. */
export const diagramText = (diagram: Diagram): string =>
  Diagram.match<string>(diagram, {
    NumberLine: numberLineText,
    Rectangle: rectangleText,
    RightTriangle: rightTriangleText,
    AngleFigure: angleFigureText,
  })
