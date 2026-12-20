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
const TrigUnknown = Schema.Literals([
  'Ratio',
  'Opposite',
  'Adjacent',
  'Hypotenuse',
])
const CircleGiven = Schema.Literals(['Radius', 'Diameter'])
const CircleShape = Schema.Literals(['Full', 'Semicircle'])
const FractionShapeKind = Schema.Literals(['Bar', 'Circle'])
const BarChartKind = Schema.Literals(['Bar', 'Pictogram'])
const ShapeFigureKind = Schema.Literals([
  'Triangle',
  'RightTriangle',
  'IsoscelesTriangle',
  'EquilateralTriangle',
  'Square',
  'Rectangle',
  'Parallelogram',
  'Rhombus',
  'Trapezium',
  'Pentagon',
  'Hexagon',
  'Octagon',
])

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
 *  `Rectangle`, `RightTriangle`, `AngleFigure`, `TrigTriangle`, and `Circle`
 *  are geometric figures drawn in `currentColor` with crisp dimension or
 *  angle labels. */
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
  TrigTriangle: {
    opposite: Schema.Number,
    adjacent: Schema.Number,
    hypotenuse: Schema.Number,
    unknown: TrigUnknown,
    angleLabel: Schema.String,
    unit: Schema.String,
  },
  Circle: {
    radius: Schema.Number,
    given: CircleGiven,
    shape: CircleShape,
    unit: Schema.String,
  },
  FractionShape: {
    kind: FractionShapeKind,
    parts: Schema.Number,
    shaded: Schema.Number,
  },
  AnalogClock: {
    hour: Schema.Number,
    minute: Schema.Number,
    showMinuteMarks: Schema.Boolean,
  },
  BarChart: {
    kind: BarChartKind,
    title: Schema.String,
    unitLabel: Schema.String,
    scale: Schema.Number,
    bars: Schema.Array(
      Schema.Struct({
        label: Schema.String,
        value: Schema.Number,
      }),
    ),
  },
  ShapeFigure: {
    shape: ShapeFigureKind,
    markRightAngles: Schema.Boolean,
    markEqualSides: Schema.Boolean,
  },
})
export type Diagram = typeof Diagram.Type
export type NumberLine = typeof Diagram.NumberLine.Type
export type RectangleDiagram = typeof Diagram.Rectangle.Type
export type RightTriangleDiagram = typeof Diagram.RightTriangle.Type
export type AngleFigureDiagram = typeof Diagram.AngleFigure.Type
export type TrigTriangleDiagram = typeof Diagram.TrigTriangle.Type
export type CircleDiagram = typeof Diagram.Circle.Type
export type FractionShapeDiagram = typeof Diagram.FractionShape.Type
export type AnalogClockDiagram = typeof Diagram.AnalogClock.Type
export type BarChartDiagram = typeof Diagram.BarChart.Type
export type ShapeFigureDiagram = typeof Diagram.ShapeFigure.Type
export type ShapeFigureKind = typeof ShapeFigureKind.Type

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

const trigTriangleText = (tri: TrigTriangleDiagram): string => {
  const unitSuffix = tri.unit === '' ? '' : ` ${tri.unit}`
  const sides: Array<string> = []
  if (tri.unknown === 'Opposite') {
    sides.push('unknown opposite side x')
  } else if (tri.opposite > 0) {
    sides.push(`opposite side ${tri.opposite}${unitSuffix}`)
  }
  if (tri.unknown === 'Adjacent') {
    sides.push('unknown adjacent side x')
  } else if (tri.adjacent > 0) {
    sides.push(`adjacent side ${tri.adjacent}${unitSuffix}`)
  }
  if (tri.unknown === 'Hypotenuse') {
    sides.push('unknown hypotenuse x')
  } else if (tri.hypotenuse > 0) {
    sides.push(`hypotenuse ${tri.hypotenuse}${unitSuffix}`)
  }
  return `Right-angled triangle with marked angle ${tri.angleLabel}, ${listed(sides)}`
}

const circleDiagramText = (circle: CircleDiagram): string => {
  const shapeWord = circle.shape === 'Semicircle' ? 'Semicircle' : 'Circle'
  const measure =
    circle.given === 'Radius'
      ? `radius ${circle.radius} ${circle.unit}`
      : `diameter ${circle.radius * 2} ${circle.unit}`
  return `${shapeWord} with ${measure}`
}

const fractionShapeText = (shape: FractionShapeDiagram): string =>
  shape.kind === 'Bar'
    ? `Fraction bar divided into ${shape.parts} equal parts with ${shape.shaded} shaded`
    : `Fraction circle divided into ${shape.parts} equal slices with ${shape.shaded} shaded`

const analogClockText = (clock: AnalogClockDiagram): string => {
  const hour12 = ((clock.hour % 12) + 12) % 12 || 12
  const minuteDeg = clock.minute * 6
  const hourDeg = ((hour12 % 12) + clock.minute / 60) * 30
  return `Analog clock face with 12 numbered hours${clock.showMinuteMarks ? ' and minute tick marks' : ''}, short hour hand turned ${Math.round(hourDeg)} degrees clockwise from 12 and long minute hand turned ${Math.round(minuteDeg)} degrees clockwise from 12`
}

const barChartText = (chart: BarChartDiagram): string => {
  const entries = Array.map(
    chart.bars,
    bar =>
      `${bar.label}: ${bar.value}${chart.unitLabel === '' ? '' : ` ${chart.unitLabel}`}`,
  )
  const kindWord = chart.kind === 'Pictogram' ? 'Pictogram' : 'Bar chart'
  const keyNote =
    chart.kind === 'Pictogram' ? ` (each symbol = ${chart.scale})` : ''
  return `${kindWord} titled "${chart.title}"${keyNote} showing ${listed(entries)}`
}

const SHAPE_DESCRIPTIONS: Readonly<Record<ShapeFigureKind, string>> = {
  Triangle: '3-sided polygon with unequal sides',
  RightTriangle: '3-sided polygon with one 90-degree corner',
  IsoscelesTriangle: '3-sided polygon with two equal sides',
  EquilateralTriangle: '3-sided polygon with three equal sides',
  Square: '4-sided polygon with four equal sides and four 90-degree corners',
  Rectangle:
    '4-sided polygon with opposite equal sides and four 90-degree corners',
  Parallelogram: '4-sided slanted polygon with opposite equal sides',
  Rhombus: '4-sided slanted diamond polygon with four equal sides',
  Trapezium: '4-sided polygon with one pair of parallel horizontal sides',
  Pentagon: 'closed polygon with 5 straight sides',
  Hexagon: 'closed polygon with 6 straight sides',
  Octagon: 'closed polygon with 8 straight sides',
}

const RIGHT_ANGLE_SHAPES: ReadonlySet<ShapeFigureKind> = new Set([
  'RightTriangle',
  'Square',
  'Rectangle',
])

const EQUAL_MARK_SHAPES: ReadonlySet<ShapeFigureKind> = new Set([
  'EquilateralTriangle',
  'IsoscelesTriangle',
  'Square',
  'Rhombus',
  'Rectangle',
  'Parallelogram',
])

const shapeFigureText = (fig: ShapeFigureDiagram): string => {
  const notes: Array<string> = []
  if (fig.markEqualSides && EQUAL_MARK_SHAPES.has(fig.shape)) {
    notes.push('equal side tick marks shown')
  }
  if (fig.markRightAngles && RIGHT_ANGLE_SHAPES.has(fig.shape)) {
    notes.push('right-angle corner marks shown')
  }
  const suffix = notes.length > 0 ? ` (${notes.join(', ')})` : ''
  return `2-D shape diagram: ${SHAPE_DESCRIPTIONS[fig.shape]}${suffix}`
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
    TrigTriangle: trigTriangleText,
    Circle: circleDiagramText,
    FractionShape: fractionShapeText,
    AnalogClock: analogClockText,
    BarChart: barChartText,
    ShapeFigure: shapeFigureText,
  })
