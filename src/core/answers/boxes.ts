import { Array, Option, Record, Schema, String, pipe } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import { type AnswerKind, type Box, Slot, digitsOnly } from '../answer-kind'
import { num } from '../token'
import { Verdict } from '../verdict'

// BOX TYPES

/** The kinds of box a general layout can hold. Each one names a box, so the
 *  same kind can appear more than once in a layout. */
export const BoxField = Schema.Literals(['hours', 'minutes'])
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

const BOX_TYPES: Readonly<Record<BoxField, BoxType>> = { hours, minutes }

// LAYOUT

/** One piece of a general layout: a box holding its own value, or a fixed
 *  symbol such as the `:` of a time. */
export const Piece = defineTaggedUnion({
  Box: { field: BoxField, value: Schema.String },
  Symbol: { text: Schema.String },
})
export type Piece = typeof Piece.Type

/** The general Answer layout: any sequence of boxes and fixed symbols, such
 *  as `☐ : ☐` for a time or `( ☐ , ☐ )` for a point. Each box is marked on
 *  its own, exactly, and the answer is right only when every box is. */
export const fields = { pieces: Schema.Array(Piece) }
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
        Box: () => '(.*?)',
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

const checkBoxes = (
  pieces: ReadonlyArray<Piece>,
  entered: ReadonlyArray<string>,
): Verdict => {
  if (Array.some(entered, String.isEmpty)) {
    return Verdict.Invalid({ hint: FILL_EVERY_BOX })
  }
  return worstOf(
    Array.zipWith(boxesOf(pieces), entered, ({ field, value }, text) =>
      BOX_TYPES[field].check(value, text),
    ),
  )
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
  check: ({ pieces }, input) =>
    Option.match(readBoxes(pieces, input), {
      onNone: () => Verdict.Invalid({ hint: FILL_EVERY_BOX }),
      onSome: entered => checkBoxes(pieces, entered),
    }),
  modelAnswer: ({ pieces }) => [
    num(
      writeOut(
        pieces,
        Array.map(boxesOf(pieces), box => box.value),
      ),
    ),
  ],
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
})
