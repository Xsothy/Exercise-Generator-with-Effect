import { Array, Option, Schema, pipe } from 'effect'

import { Answer, kindOf } from './answer'
import * as Boxes from './answers/boxes'
import type { FractionForm, FractionSign } from './answers/fraction'
import type { RatioForm } from './answers/ratio'
import type * as Rational from './rational'
import { Token, isProse, tokenText, tokensText } from './token'

export {
  Cell,
  MINUS,
  ROOT_SIGNS,
  Token,
  analogClock,
  angleFigure,
  barChart,
  blank,
  blankCell,
  cell,
  circleDiagram,
  frac,
  fractionShape,
  integral,
  isProse,
  isSpacedFromPrevious,
  mixed,
  num,
  numberLine,
  op,
  pi,
  power,
  prose,
  rectangle,
  rightTriangle,
  root,
  shapeFigure,
  signed,
  subscript,
  table,
  text,
  tokenText,
  tokensText,
  trigTriangle,
  variable,
} from './token'
export { Answer } from './answer'
export { Diagram, diagramText } from './diagram'
export type {
  AnalogClockDiagram,
  AngleFigureDiagram,
  BarChartDiagram,
  CircleDiagram,
  FractionShapeDiagram,
  NumberLine,
  RectangleDiagram,
  RightTriangleDiagram,
  ShapeFigureDiagram,
  ShapeFigureKind,
  TrigTriangleDiagram,
} from './diagram'
export { CheckRule, InequalitySymbol, Piece } from './answers/boxes'
export { Comparison } from './answers/comparison'
export { FractionForm, FractionSign } from './answers/fraction'
export { RatioForm } from './answers/ratio'

// ANSWER

export const fractionAnswer = (
  value: Rational.Rational,
  form: FractionForm,
  sign: FractionSign = 'Unsigned',
): Answer => Answer.Fraction({ n: value.n, d: value.d, form, sign })

/** A time on the 24-hour clock, entered as `☐ : ☐`. */
export const timeAnswer = (hour: number, minute: number): Answer =>
  Answer.Boxes(Boxes.time(hour, minute))

/** A set of whole numbers entered in any order, one box per number, such as
 *  the factors of a number. The answer key lists them in ascending order. */
export const numberSetAnswer = (values: ReadonlyArray<number>): Answer =>
  Answer.Boxes(Boxes.numberSet(values))

/** A point on a grid, entered as `( ☐ , ☐ )`, each coordinate exact. */
export const pointAnswer = (x: number, y: number): Answer =>
  Answer.Boxes(Boxes.point(x, y))

/** The value of an unknown variable, entered as `x = ☐`. */
export const equationAnswer = (variableName: string, value: number): Answer =>
  Answer.Boxes(Boxes.equation(variableName, value))

/** The solution to simultaneous equations in x and y, entered as `x = ☐ , y = ☐`. */
export const simultaneousAnswer = (x: number, y: number): Answer =>
  Answer.Boxes(Boxes.simultaneous(x, y))

/** Two distinct roots of a quadratic equation, entered in any order as `x = ☐ , ☐`. */
export const quadraticRootsAnswer = (first: number, second: number): Answer =>
  Answer.Boxes(Boxes.quadraticRoots(first, second))

/** The solution to a linear inequality, entered as `x [<|≤|>|≥] ☐`. */
export const inequalityAnswer = (
  variableName: string,
  symbol: Boxes.InequalitySymbol,
  value: number,
): Answer => Answer.Boxes(Boxes.inequality(variableName, symbol, value))

/** A ratio `left : right`, entered as `☐ : ☐`. Its form says whether it must
 *  be in simplest form or any equivalent ratio will do. */
export const ratioAnswer = (
  left: number,
  right: number,
  form: RatioForm = 'simplest',
): Answer => Answer.Ratio({ left, right, form })

// PROBLEM

export const Problem = Schema.Struct({
  tokens: Schema.Array(Token),
  answer: Answer,
  hint: Schema.optional(Schema.String),
  steps: Schema.optional(Schema.Array(Schema.String)),
})
export type Problem = typeof Problem.Type

/** Formats `value / 10^scale` exactly, without trailing zeros. */
export const formatDecimal = (value: number, scale: number): string => {
  const sign = value < 0 ? '-' : ''
  const digits = `${Math.abs(value)}`.padStart(scale + 1, '0')
  const whole = digits.slice(0, digits.length - scale)
  const fraction = digits.slice(digits.length - scale).replace(/0+$/, '')
  return `${sign}${whole}${fraction === '' ? '' : `.${fraction}`}`
}

/** Plain-text form of a question, also used to detect duplicates. */
export const questionText = (problem: Problem): string =>
  tokensText(problem.tokens)

const RELATION_OPERATORS: ReadonlySet<string> = new Set([
  '=',
  '<',
  '>',
  '≤',
  '≥',
])

/** Whether a question is a standalone equation or inequality (already contains
 *  `=`, `<`, `>`, `≤` or `≥`) whose answer is written beneath it rather than
 *  after another `=`. */
export const isEquation = (tokens: ReadonlyArray<Token>): boolean =>
  !isProse(tokens) &&
  !Array.some(tokens, Token.guards.Blank) &&
  Array.some(
    tokens,
    token => Token.guards.Op(token) && RELATION_OPERATORS.has(token.symbol),
  )

/** The model answer, drawn the way we would like a student to write it. */
export const answerTokens = (answer: Answer): ReadonlyArray<Token> =>
  kindOf(answer).modelAnswer()

/** The model answer as plain text; always accepted by `Check.check`. */
export const answerText = (answer: Answer): string =>
  pipe(
    answerTokens(answer),
    Array.head,
    Option.match({ onNone: () => '', onSome: tokenText }),
  )

/** The question with its answer in place: the answer fills the question's
 *  blank, or follows an `=` when the question has none. */
export const withAnswer = <A>(
  question: ReadonlyArray<Token>,
  token: (token: Token) => A,
  equals: A,
  answer: ReadonlyArray<A>,
): ReadonlyArray<A> =>
  Array.some(question, Token.guards.Blank)
    ? question.flatMap(part =>
        Token.guards.Blank(part) ? answer : [token(part)],
      )
    : [...question.map(token), equals, ...answer]
