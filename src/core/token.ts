import { Array, Option, Schema, pipe } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import {
  type AnalogClockDiagram,
  type AngleFigureDiagram,
  type BarChartDiagram,
  type CircleDiagram,
  Diagram,
  type FractionShapeDiagram,
  type NumberLine,
  type RectangleDiagram,
  type RightTriangleDiagram,
  type ShapeFigureDiagram,
  type TrigTriangleDiagram,
  diagramText,
} from './diagram'
import { signed } from './sign'

export { MINUS, signed } from './sign'

/** One cell of a `Table`: a value, such as `7` or `x`, or the empty cell whose
 *  value the question asks for. */
export const Cell = defineTaggedUnion({
  Value: { text: Schema.String },
  Blank: {},
})
export type Cell = typeof Cell.Type

/** A piece of a question or answer that the view knows how to draw. `Blank` is
 *  the empty slot in a question that the answer is entered into, such as the
 *  gap between the two sides of a comparison. `Text` is prose, such as the
 *  words of a word problem around its numbers.
 *
 *  `Power`, `Subscript`, `Root` and `Var` are inline notation. Their parts are
 *  short text, such as `10` or `n`, where letters are variables and are drawn
 *  in italics. `Root` with index 2 is a square root.
 *
 *  `Diagram` is a picture, such as a number line, drawn on a line of its own
 *  below the words before it.
 *
 *  `Table` is a grid of cells, such as a function table, with one row per
 *  line of values. Its first cell in each row is the row's label. */
export const Token = defineTaggedUnion({
  Text: { text: Schema.String },
  Var: { name: Schema.String },
  Power: { base: Schema.String, exponent: Schema.String },
  Subscript: { base: Schema.String, subscript: Schema.String },
  Root: { index: Schema.Number, radicand: Schema.String },
  Integral: { lower: Schema.String, upper: Schema.String },
  Num: { text: Schema.String },
  Frac: {
    maybeWhole: Schema.Option(Schema.Number),
    n: Schema.Number,
    d: Schema.Number,
  },
  Op: { symbol: Schema.String },
  Blank: {},
  Diagram: { diagram: Diagram },
  Table: { rows: Schema.Array(Schema.Array(Cell)) },
})
export type Token = typeof Token.Type

export const num = (value: number | string): Token =>
  Token.Num({ text: signed(value) })

export const frac = (n: number, d: number): Token =>
  Token.Frac({ maybeWhole: Option.none(), n, d })

export const mixed = (whole: number, n: number, d: number): Token =>
  Token.Frac({ maybeWhole: Option.some(whole), n, d })

export const op = (symbol: string): Token => Token.Op({ symbol })

export const text = (words: string): Token => Token.Text({ text: words })

/** A variable, such as `x`, drawn in italics. */
export const variable = (name: string): Token => Token.Var({ name })

export const power = (base: string, exponent: string): Token =>
  Token.Power({ base, exponent })

export const subscript = (base: string, sub: string): Token =>
  Token.Subscript({ base, subscript: sub })

/** The `index`th root of `radicand`: 2 for √, 3 for ∛. */
export const root = (index: number, radicand: string): Token =>
  Token.Root({ index, radicand })

/** A definite integral sign with lower and upper limits. */
export const integral = (
  lower: number | string,
  upper: number | string,
): Token => Token.Integral({ lower: signed(lower), upper: signed(upper) })

/** A number line, with an arrow at `marked`. See `Diagram.NumberLine`. */
export const numberLine = (line: Omit<NumberLine, '_tag'>): Token =>
  Token.Diagram({ diagram: Diagram.NumberLine(line) })

/** A labelled rectangle diagram. */
export const rectangle = (rect: Omit<RectangleDiagram, '_tag'>): Token =>
  Token.Diagram({ diagram: Diagram.Rectangle(rect) })

/** A labelled right-angled triangle diagram. */
export const rightTriangle = (
  tri: Omit<RightTriangleDiagram, '_tag'>,
): Token => Token.Diagram({ diagram: Diagram.RightTriangle(tri) })

/** A labelled angle figure diagram (straight line or triangle). */
export const angleFigure = (
  figure: Omit<AngleFigureDiagram, '_tag'>,
): Token => Token.Diagram({ diagram: Diagram.AngleFigure(figure) })

/** A labelled right-angled triangle diagram with a marked acute angle. */
export const trigTriangle = (
  tri: Omit<TrigTriangleDiagram, '_tag'>,
): Token => Token.Diagram({ diagram: Diagram.TrigTriangle(tri) })

/** A labelled circle or semicircle diagram showing radius or diameter. */
export const circleDiagram = (circle: Omit<CircleDiagram, '_tag'>): Token =>
  Token.Diagram({ diagram: Diagram.Circle(circle) })

/** A shaded fraction bar or pie circle divided into equal parts. */
export const fractionShape = (
  shape: Omit<FractionShapeDiagram, '_tag'>,
): Token => Token.Diagram({ diagram: Diagram.FractionShape(shape) })

/** An analog clock face displaying `hour` and `minute`. */
export const analogClock = (clock: Omit<AnalogClockDiagram, '_tag'>): Token =>
  Token.Diagram({ diagram: Diagram.AnalogClock(clock) })

/** A bar chart or scaled pictogram diagram. */
export const barChart = (chart: Omit<BarChartDiagram, '_tag'>): Token =>
  Token.Diagram({ diagram: Diagram.BarChart(chart) })

/** A 2-D polygon figure with optional right-angle or equal-side marks. */
export const shapeFigure = (fig: Omit<ShapeFigureDiagram, '_tag'>): Token =>
  Token.Diagram({ diagram: Diagram.ShapeFigure(fig) })

/** π is a number, written upright like one. */
export const pi: Token = Token.Num({ text: 'π' })

/** A raised or lowered part longer than one character is bracketed in plain
 *  text, so `2^(12)` cannot be read as `2^1` followed by `2`. */
const attached = (mark: string, part: string): string =>
  part.length === 1 ? `${mark}${part}` : `${mark}(${part})`

/** A single number or name, or something already in brackets, which a raised
 *  part or a root sign can sit on without more brackets. */
const isAtomic = (part: string): boolean =>
  /^[\w.π]+$/.test(part) || /^\([^()]*\)$/.test(part)

const bracketed = (part: string): string =>
  isAtomic(part) ? part : `(${part})`

/** The root signs that carry their own index. Any other root is written
 *  with its index raised in front of `√`. */
export const ROOT_SIGNS: Readonly<Record<number, string>> = {
  2: '√',
  3: '∛',
  4: '∜',
}

const rootText = (index: number, radicand: string): string => {
  const sign = ROOT_SIGNS[index] ?? `${index}√`
  return `${sign}${bracketed(radicand)}`
}

/** A question written as a sentence, with its numbers and fractions dropped
 *  in where they are read: `` prose`Mia has ${7} marbles.` ``. A plain number
 *  becomes a number token. */
export const prose = (
  words: TemplateStringsArray,
  ...values: ReadonlyArray<Token | number>
): ReadonlyArray<Token> =>
  words.flatMap((part, index) => {
    const value = values[index]
    const trimmed = part.trim()
    return [
      ...(trimmed === '' ? [] : [text(trimmed)]),
      ...(value === undefined
        ? []
        : [typeof value === 'number' ? num(value) : value]),
    ]
  })

/** Whether a question is written as prose, which is drawn as a paragraph
 *  with the answer below it rather than as one line. */
export const isProse = (tokens: ReadonlyArray<Token>): boolean =>
  Array.some(tokens, Token.guards.Text)

/** Whether a token is set apart from the one before it by a space. Prose
 *  that starts with punctuation, such as the `.` after a number, is not. */
export const isSpacedFromPrevious = (token: Token): boolean =>
  !(Token.guards.Text(token) && /^[.,;:!?)]/.test(token.text))

/** Tokens as plain text, spaced the way they are read. */
export const tokensText = (tokens: ReadonlyArray<Token>): string =>
  pipe(
    tokens,
    Array.map((token, index) =>
      index > 0 && isSpacedFromPrevious(token)
        ? ` ${tokenText(token)}`
        : tokenText(token),
    ),
    Array.join(''),
  )

export const blank: Token = Token.Blank()

/** A table cell holding a value, such as `7`, `−3` or `x`. */
export const cell = (value: number | string): Cell =>
  Cell.Value({ text: signed(value) })

/** The empty cell of a table, whose value the answer gives. */
export const blankCell: Cell = Cell.Blank()

/** A grid of cells, such as a function table. */
export const table = (rows: ReadonlyArray<ReadonlyArray<Cell>>): Token =>
  Token.Table({ rows })

const cellText = (value: Cell): string =>
  Cell.match<string>(value, {
    Value: ({ text: words }) => words,
    Blank: () => '__',
  })

/** Every cell of a table, row by row, so two tables that differ in any cell
 *  never read the same. */
const tableText = (rows: ReadonlyArray<ReadonlyArray<Cell>>): string =>
  pipe(
    rows,
    Array.map(row => pipe(row, Array.map(cellText), Array.join(' '))),
    Array.join(' / '),
  )

export const tokenText = (token: Token): string =>
  Token.match<string>(token, {
    Table: ({ rows }) => tableText(rows),
    Text: ({ text: words }) => words,
    Var: ({ name }) => name,
    Power: ({ base, exponent }) =>
      `${bracketed(base)}${attached('^', exponent)}`,
    Subscript: ({ base, subscript: sub }) =>
      `${bracketed(base)}${attached('_', sub)}`,
    Root: ({ index, radicand }) => rootText(index, radicand),
    Integral: ({ lower, upper }) => `∫_(${lower})^(${upper})`,
    Num: ({ text }) => text,
    Op: ({ symbol }) => symbol,
    Blank: () => '__',
    Diagram: ({ diagram }) => diagramText(diagram),
    Frac: ({ maybeWhole, n, d }) =>
      Option.match(maybeWhole, {
        onNone: () => `${signed(n)}/${d}`,
        onSome: whole => `${signed(whole)} ${n}/${d}`,
      }),
  })
