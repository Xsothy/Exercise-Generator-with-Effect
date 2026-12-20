import { Array, Option, Order, Record, Schema, String, pipe } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import {
  type AnswerKind,
  type Box,
  Slot,
  digitBox,
  digitsOnly,
} from '../answer-kind'
import { MINUS, num, signed, variable } from '../token'
import { Verdict } from '../verdict'
// BOX TYPES

/** The kinds of box a general layout can hold. Each one names a box, so the
 *  same kind can appear more than once in a layout. */
export const BoxField = Schema.Literals([
  'hours',
  'ineq',
  'minutes',
  'number',
  'root',
  'solution',
  'x',
  'y',
])
export type BoxField = typeof BoxField.Type

/** How one kind of box takes input, and how what is entered in it is marked
 *  against that box's own value. `check` gets trimmed, non-empty input. */
type BoxType = Readonly<{
  box: Box
  check: (expected: string, entered: string) => Verdict
}>

const twoDigitBox = (label: string): Box => ({
  _tag: 'Text',
  label,
  width: 'Narrow',
  inputMode: 'numeric',
  maxLength: 2,
  mask: digitsOnly,
})

const twoDigits = (entered: string): Option.Option<number> =>
  /^\d{1,2}$/.test(entered) ? Option.some(Number(entered)) : Option.none()

/** Hours on the 24-hour clock, with or without a leading zero. */
const hours: BoxType = {
  box: twoDigitBox('hours'),
  check: (expected, entered) =>
    Option.match(twoDigits(entered), {
      onNone: () => Verdict.Invalid({ hint: 'Enter the hours as a number' }),
      onSome: value => {
        if (value > 23) {
          return Verdict.Invalid({ hint: 'Hours go up to 23' })
        }
        return value === Number(expected)
          ? Verdict.Correct()
          : Verdict.Incorrect()
      },
    }),
}

/** Minutes past the hour, always written with two digits. */
const minutes: BoxType = {
  box: twoDigitBox('minutes'),
  check: (expected, entered) =>
    Option.match(twoDigits(entered), {
      onNone: () => Verdict.Invalid({ hint: 'Enter the minutes as a number' }),
      onSome: value => {
        if (value > 59) {
          return Verdict.Invalid({ hint: 'Minutes go up to 59' })
        }
        if (value !== Number(expected)) {
          return Verdict.Incorrect()
        }
        return entered.length < 2
          ? Verdict.Almost({
              hint: 'Right time. Write the minutes with two digits, such as 05.',
            })
          : Verdict.Correct()
      },
    }),
}

/** A whole number, such as one of the factors of a number. */
const number: BoxType = {
  box: digitBox('number'),
  check: (expected, entered) => {
    if (!/^\d+$/.test(entered)) {
      return Verdict.Invalid({ hint: 'Enter a whole number' })
    }
    return Number(entered) === Number(expected)
      ? Verdict.Correct()
      : Verdict.Incorrect()
  },
}

/** Keeps one leading minus, typed as a hyphen or a minus sign and shown as
 *  `MINUS`, and the digits after it. */
const maskSignedWhole = (input: string): string =>
  `${/^\s*[-−–]/.test(input) ? MINUS : ''}${digitsOnly(input)}`

const wholeNumber = (entered: string): Option.Option<number> =>
  /^-?\d+$/.test(entered) ? Option.some(Number(entered)) : Option.none()

/** A whole number that may be negative, such as one coordinate of a point or
 *  an equation's solution. The box keeps one leading minus, as a number box does. */
const signedWhole = (
  label: string,
  width: 'Narrow' | 'Wide',
  maxLength: number,
): BoxType => ({
  box: {
    _tag: 'Text',
    label,
    width,
    inputMode: 'decimal',
    maxLength,
    mask: maskSignedWhole,
  },
  check: (expected, entered) =>
    Option.match(wholeNumber(entered), {
      onNone: () =>
        Verdict.Invalid({ hint: `Enter a whole number, such as ${MINUS}3` }),
      onSome: value =>
        value === Number(expected) ? Verdict.Correct() : Verdict.Incorrect(),
    }),
})

export const InequalitySymbol = Schema.Literals(['<', '≤', '>', '≥'])
export type InequalitySymbol = typeof InequalitySymbol.Type

const INEQ_OPTIONS: ReadonlyArray<
  Readonly<{ value: InequalitySymbol; label: string }>
> = [
  { value: '<', label: 'is less than' },
  { value: '≤', label: 'is less than or equal to' },
  { value: '>', label: 'is greater than' },
  { value: '≥', label: 'is greater than or equal to' },
]

const normalizeInequality = (entered: string): string => {
  if (entered === '<=') return '≤'
  if (entered === '>=') return '≥'
  return entered
}

/** An inequality relation button choice (`<`, `≤`, `>`, `≥`). */
const ineq: BoxType = {
  box: {
    _tag: 'Choice',
    label: 'inequality sign',
    options: INEQ_OPTIONS,
  },
  check: (expected, entered) => {
    const normalized = normalizeInequality(entered)
    if (!['<', '≤', '>', '≥'].includes(normalized)) {
      return Verdict.Invalid({ hint: 'Choose <, ≤, > or ≥' })
    }
    return normalized === expected ? Verdict.Correct() : Verdict.Incorrect()
  },
}

const BOX_TYPES: Readonly<Record<BoxField, BoxType>> = {
  hours,
  ineq,
  minutes,
  number,
  root: signedWhole('root', 'Narrow', 5),
  solution: signedWhole('value of x', 'Wide', 6),
  x: signedWhole('x-coordinate', 'Narrow', 5),
  y: signedWhole('y-coordinate', 'Narrow', 5),
}

// LAYOUT

/** One piece of a general layout: a box holding its own value, or a fixed
 *  symbol such as the `:` of a time. */
export const Piece = defineTaggedUnion({
  Box: { field: BoxField, value: Schema.String },
  Symbol: { text: Schema.String },
})
export type Piece = typeof Piece.Type

/** How the boxes of a general layout are marked against their values.
 *
 *  `InPlace`: each box against its own value, so `( 3 , 4 )` is not
 *  `( 4 , 3 )`.
 *
 *  `AnyOrder`: the boxes, taken in reading order in groups of `groupSize`,
 *  may be filled with the groups in any order, while the boxes inside a group
 *  keep theirs. Each group entered must match a different group of the
 *  answer, so nothing counts twice. The factors of a number are groups of
 *  one, as are the brackets of `( x + ☐ )( x + ☐ )`; the brackets of
 *  `( ☐x + ☐ )( ☐x + ☐ )` are groups of two. */
export const CheckRule = defineTaggedUnion({
  InPlace: {},
  AnyOrder: { groupSize: Schema.Number },
})
export type CheckRule = typeof CheckRule.Type

/** The general Answer layout: any sequence of boxes and fixed symbols, such
 *  as `☐ : ☐` for a time or `( ☐ , ☐ )` for a point, marked by its check
 *  rule. Each box is marked exactly by its own kind, and the answer is right
 *  only when every box is. */
export const fields = { pieces: Schema.Array(Piece), rule: CheckRule }
type Boxes = Schema.Struct.Type<typeof fields>

type BoxPiece = typeof Piece.Box.Type

const boxesOf = (pieces: ReadonlyArray<Piece>): ReadonlyArray<BoxPiece> =>
  Array.filter(pieces, Piece.guards.Box)

/** The layout written out, with `values` in its boxes in reading order. */
const writeOut = (
  pieces: ReadonlyArray<Piece>,
  values: ReadonlyArray<string>,
): string =>
  pipe(
    Array.mapAccum(pieces, 0, (index, piece) =>
      Piece.match<readonly [number, string]>(piece, {
        Box: () => [
          index + 1,
          Option.getOrElse(Array.get(values, index), () => ''),
        ],
        Symbol: ({ text }) => [index, text],
      }),
    ),
    ([, parts]) => parts.join(''),
  )

const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Reads written-out input back into what each box holds, in reading order.
 *  Spaces around a symbol do not matter. */
const readBoxes = (
  pieces: ReadonlyArray<Piece>,
  input: string,
): Option.Option<ReadonlyArray<string>> => {
  const pattern = pieces
    .map(piece =>
      Piece.match<string>(piece, {
        Box: ({ field }) =>
          field === 'ineq' ? '(<=|>=|[<>≤≥])' : '(.*?)',
        Symbol: ({ text }) => `\\s*${escapeRegExp(text.trim())}\\s*`,
      }),
    )
    .join('')
  return pipe(
    Option.fromNullishOr(new RegExp(`^${pattern}$`).exec(input)),
    Option.map(match => Array.map(match.slice(1), String.trim)),
  )
}

const FILL_EVERY_BOX = 'Fill in every box'

/** The verdict that outranks the others: anything unreadable first, then
 *  anything wrong, then anything nearly right. */
const SEVERITY: ReadonlyArray<Verdict['_tag']> = [
  'Invalid',
  'Incorrect',
  'Almost',
]

const worstOf = (verdicts: ReadonlyArray<Verdict>): Verdict =>
  pipe(
    SEVERITY,
    Array.findFirst(tag =>
      Array.findFirst(verdicts, verdict => verdict._tag === tag),
    ),
    Option.getOrElse(() => Verdict.Correct()),
  )

/** Marks what was entered box by box, each against the box it is in. */
const checkInPlace = (
  boxes: ReadonlyArray<BoxPiece>,
  entered: ReadonlyArray<string>,
): Verdict =>
  worstOf(
    Array.zipWith(boxes, entered, ({ field, value }, text) =>
      BOX_TYPES[field].check(value, text),
    ),
  )

/** Verdicts from the closest match to the furthest. */
const CLOSENESS: ReadonlyArray<Verdict['_tag']> = [
  'Correct',
  'Almost',
  'Incorrect',
  'Invalid',
]

const byCloseness: Order.Order<Verdict> = Order.mapInput(
  Order.Number,
  verdict => CLOSENESS.indexOf(verdict._tag),
)

const isMatch = (verdict: Verdict): boolean =>
  verdict._tag === 'Correct' || verdict._tag === 'Almost'

type Groups = ReadonlyArray<ReadonlyArray<BoxPiece>>

/** How an entered group compares with the group of the answer at `index`. */
type Candidate = Readonly<{ index: number; verdict: Verdict }>

const closestFirst: Order.Order<Candidate> = Order.mapInput(
  byCloseness,
  ({ verdict }: Candidate) => verdict,
)

/** Marks each entered group against the closest group of the answer that no
 *  earlier group has matched, and takes that group out once it matches. */
const checkAnyOrder = (
  boxes: ReadonlyArray<BoxPiece>,
  entered: ReadonlyArray<string>,
  groupSize: number,
): Verdict => {
  const unmatchedAtFirst: Groups = Array.chunksOf(boxes, groupSize)
  const [, verdicts] = Array.mapAccum(
    Array.chunksOf(entered, groupSize),
    unmatchedAtFirst,
    (unmatched, group): readonly [Groups, Verdict] =>
      pipe(
        unmatched,
        Array.map((expected, index): Candidate => ({
          index,
          verdict: checkInPlace(expected, group),
        })),
        Array.sort(closestFirst),
        Array.head,
        Option.match({
          onNone: () => [unmatched, Verdict.Incorrect()],
          onSome: ({ index, verdict }) => [
            isMatch(verdict) ? Array.remove(unmatched, index) : unmatched,
            verdict,
          ],
        }),
      ),
  )
  return worstOf(verdicts)
}

const checkBoxes = (
  { pieces, rule }: Boxes,
  entered: ReadonlyArray<string>,
): Verdict => {
  if (Array.some(entered, String.isEmpty)) {
    return Verdict.Invalid({ hint: FILL_EVERY_BOX })
  }
  return CheckRule.match(rule, {
    InPlace: () => checkInPlace(boxesOf(pieces), entered),
    AnyOrder: ({ groupSize }) =>
      checkAnyOrder(boxesOf(pieces), entered, groupSize),
  })
}

export const kind: AnswerKind<Boxes, BoxField> = {
  boxes: Record.map(BOX_TYPES, ({ box }) => box),
  layout: ({ pieces }) =>
    Array.map(pieces, piece =>
      Piece.match<Slot<BoxField>>(piece, {
        Box: ({ field }) => Slot.Box(field),
        Symbol: ({ text }) => Slot.Symbol(text),
      }),
    ),
  compose: ({ inOrder }, { pieces }) =>
    Array.every(inOrder, String.isEmpty) ? '' : writeOut(pieces, inOrder),
  check: (boxes, input) =>
    Option.match(readBoxes(boxes.pieces, input), {
      onNone: () => Verdict.Invalid({ hint: FILL_EVERY_BOX }),
      onSome: entered => checkBoxes(boxes, entered),
    }),
  modelAnswer: ({ pieces }) => {
    const formatted = writeOut(
      pieces,
      Array.map(boxesOf(pieces), box => signed(box.value)),
    )
    return [/[A-Za-z]/.test(formatted) ? variable(formatted) : num(formatted)]
  },
}

// TIME

const twoDigitText = (value: number): string => `${value}`.padStart(2, '0')

/** A time on the 24-hour clock, entered as `☐ : ☐`. */
export const time = (hour: number, minute: number): Boxes => ({
  pieces: [
    Piece.Box({ field: 'hours', value: twoDigitText(hour) }),
    Piece.Symbol({ text: ':' }),
    Piece.Box({ field: 'minutes', value: twoDigitText(minute) }),
  ],
  rule: CheckRule.InPlace(),
})

// NUMBER SET

/** A set of whole numbers, such as the factors of a number, entered one per
 *  box in any order as `☐ , ☐ , ☐`. There is one box per number, and the
 *  model answer lists them in ascending order. */
export const numberSet = (values: ReadonlyArray<number>): Boxes => ({
  pieces: pipe(
    Array.sort(values, Order.Number),
    Array.map((value): Piece =>
      Piece.Box({ field: 'number', value: `${value}` }),
    ),
    Array.intersperse<Piece>(Piece.Symbol({ text: ', ' })),
  ),
  rule: CheckRule.AnyOrder({ groupSize: 1 }),
})

/** A point on a grid, entered as `( ☐ , ☐ )`. Each coordinate may be
 *  negative. */
export const point = (x: number, y: number): Boxes => ({
  pieces: [
    Piece.Symbol({ text: '(' }),
    Piece.Box({ field: 'x', value: `${x}` }),
    Piece.Symbol({ text: ', ' }),
    Piece.Box({ field: 'y', value: `${y}` }),
    Piece.Symbol({ text: ')' }),
  ],
  rule: CheckRule.InPlace(),
})

/** The solution to an equation, entered as `x = ☐`. */
export const equation = (variableName: string, value: number): Boxes => ({
  pieces: [
    Piece.Symbol({ text: variableName }),
    Piece.Symbol({ text: ' = ' }),
    Piece.Box({ field: 'solution', value: `${value}` }),
  ],
  rule: CheckRule.InPlace(),
})

/** The solution to a simultaneous system in x and y, entered as `x = ☐ , y = ☐`. */
export const simultaneous = (x: number, y: number): Boxes => ({
  pieces: [
    Piece.Symbol({ text: 'x' }),
    Piece.Symbol({ text: ' = ' }),
    Piece.Box({ field: 'x', value: `${x}` }),
    Piece.Symbol({ text: ', ' }),
    Piece.Symbol({ text: 'y' }),
    Piece.Symbol({ text: ' = ' }),
    Piece.Box({ field: 'y', value: `${y}` }),
  ],
  rule: CheckRule.InPlace(),
})

/** Two distinct integer roots of a quadratic equation, entered in any order as `x = ☐ , ☐`. */
export const quadraticRoots = (first: number, second: number): Boxes => {
  const [low, high] = first <= second ? [first, second] : [second, first]
  return {
    pieces: [
      Piece.Symbol({ text: 'x' }),
      Piece.Symbol({ text: ' = ' }),
      Piece.Box({ field: 'root', value: `${low}` }),
      Piece.Symbol({ text: ', ' }),
      Piece.Box({ field: 'root', value: `${high}` }),
    ],
    rule: CheckRule.AnyOrder({ groupSize: 1 }),
  }
}

/** The solution to a linear inequality, entered as `x [<|≤|>|≥] ☐`. */
export const inequality = (
  variableName: string,
  symbol: InequalitySymbol,
  value: number,
): Boxes => ({
  pieces: [
    Piece.Symbol({ text: `${variableName} ` }),
    Piece.Box({ field: 'ineq', value: symbol }),
    Piece.Symbol({ text: ' ' }),
    Piece.Box({ field: 'solution', value: `${value}` }),
  ],
  rule: CheckRule.InPlace(),
})
