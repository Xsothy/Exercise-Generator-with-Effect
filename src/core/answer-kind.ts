import { Match } from 'effect'

import type { Token } from './token'
import type { Verdict } from './verdict'

// BOX

/** How one box of an answer layout takes input. A `Text` box is typed into,
 *  and only keeps what `mask` lets through. A `Choice` is a set of buttons, one
 *  per option, such as `<`, `=` and `>`. A `Tick` is a tick box beside each
 *  option's words, of which exactly one can be ticked. */
export type Box =
  | Readonly<{
      _tag: 'Text'
      label: string
      width: 'Wide' | 'Narrow'
      inputMode: 'decimal' | 'numeric'
      maxLength: number
      mask: (input: string) => string
    }>
  | Readonly<{
      _tag: 'Choice'
      label: string
      options: ReadonlyArray<Readonly<{ value: string; label: string }>>
    }>
  | Readonly<{
      _tag: 'Tick'
      label: string
      options: ReadonlyArray<Readonly<{ value: string; label: string }>>
    }>

export const digitsOnly = (input: string): string => input.replace(/\D/g, '')

/** A narrow box that keeps only digits, as used for whole numbers. */
export const digitBox = (label: string): Box => ({
  _tag: 'Text',
  label,
  width: 'Narrow',
  inputMode: 'numeric',
  maxLength: 4,
  mask: digitsOnly,
})

// SLOT

type BoxSlot<F extends string> = Readonly<{ _tag: 'Box'; field: F }>
type SymbolSlot = Readonly<{ _tag: 'Symbol'; text: string }>
type StackedSlot<F extends string> = Readonly<{
  _tag: 'Stacked'
  over: BoxSlot<F>
  under: BoxSlot<F>
}>

/** One piece of an answer layout, in reading order: a box, a fixed symbol
 *  such as the `R` of a remainder, or one box over another with a fraction bar
 *  between them. */
export type Slot<F extends string = string> =
  | BoxSlot<F>
  | SymbolSlot
  | StackedSlot<F>

type SlotCases<F extends string, A> = Readonly<{
  Box: (slot: BoxSlot<F>) => A
  Symbol: (slot: SymbolSlot) => A
  Stacked: (slot: StackedSlot<F>) => A
}>

export const Slot = {
  Box: <F extends string>(field: F): BoxSlot<F> => ({ _tag: 'Box', field }),
  Symbol: (text: string): SymbolSlot => ({ _tag: 'Symbol', text }),
  Stacked: <F extends string>(over: F, under: F): StackedSlot<F> => ({
    _tag: 'Stacked',
    over: { _tag: 'Box', field: over },
    under: { _tag: 'Box', field: under },
  }),
  match: <F extends string, A>(slot: Slot<F>, cases: SlotCases<F, A>) =>
    Match.valueTags(slot, cases),
}

/** The boxes of a layout in reading order. */
export const slotFields = <F extends string>(
  slots: ReadonlyArray<Slot<F>>,
): ReadonlyArray<F> =>
  slots.flatMap(slot =>
    Slot.match<F, ReadonlyArray<F>>(slot, {
      Box: ({ field }) => [field],
      Symbol: () => [],
      Stacked: ({ over, under }) => [over.field, under.field],
    }),
  )

// ANSWER KIND

/** What a student entered, box by box, trimmed. `part` finds a box by name;
 *  `inOrder` lists every box in reading order, which keeps two boxes of the
 *  same kind apart. */
export type Entered<F extends string> = Readonly<{
  part: (field: F) => string
  inOrder: ReadonlyArray<string>
}>

/** Everything about one type of answer, in one place: the boxes it is entered
 *  in and how they are laid out, how the boxes are joined into text, how that
 *  text is marked, and how the model answer is written.
 *
 *  `P` is the answer's data and `F` names its boxes. */
export type AnswerKind<P, F extends string> = Readonly<{
  boxes: Readonly<Record<F, Box>>
  /** The layout can depend on the question as well as the answer, such as
   *  whether a fraction answer needs a whole-number box. */
  layout: (answer: P, question: ReadonlyArray<Token>) => ReadonlyArray<Slot<F>>
  /** Joins the boxes into the text form `check` reads. */
  compose: (entered: Entered<F>, answer: P) => string
  /** Marks non-empty, `clean`ed input. */
  check: (answer: P, input: string) => Verdict
  /** The model answer, drawn the way we would like a student to write it. */
  modelAnswer: (answer: P) => ReadonlyArray<Token>
}>

/** Unifies dashes and spaces so every kind reads input the same way. */
export const clean = (input: string): string =>
  input
    .replace(/[−–]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
