import { Array, Option, String, pipe } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import { type AnswerKind, type Box, type Slot, slotFields } from './answer-kind'
import * as Boxes from './answers/boxes'
import * as Choice from './answers/choice'
import * as Comparison from './answers/comparison'
import * as Decimal from './answers/decimal'
import * as Fraction from './answers/fraction'
import * as Ratio from './answers/ratio'
import * as Remainder from './answers/remainder'
import * as Rounded from './answers/rounded'
import type { Token } from './token'
import type { Verdict } from './verdict'

/** Every type of answer. Each one is defined whole in `answers/`; adding one
 *  means adding a module there and listing it here and in `kindOf`. */
export const Answer = defineTaggedUnion({
  Decimal: Decimal.fields,
  Rounded: Rounded.fields,
  Remainder: Remainder.fields,
  Fraction: Fraction.fields,
  Ratio: Ratio.fields,
  Comparison: Comparison.fields,
  Choice: Choice.fields,
  Boxes: Boxes.fields,
})
export type Answer = typeof Answer.Type

/** Every box of every answer layout, by name. */
export const BOXES = {
  ...Decimal.kind.boxes,
  ...Rounded.kind.boxes,
  ...Remainder.kind.boxes,
  ...Fraction.kind.boxes,
  ...Ratio.kind.boxes,
  ...Comparison.kind.boxes,
  ...Choice.kind.boxes,
  ...Boxes.kind.boxes,
} satisfies Readonly<Record<string, Box>>

/** One box a student fills in. */
export type Field = keyof typeof BOXES

/** An answer together with its kind, so callers never branch on the type. */
export type BoundAnswer = Readonly<{
  layout: (question: ReadonlyArray<Token>) => ReadonlyArray<Slot<Field>>
  /** Joins what was entered in each box, in reading order, into text. */
  compose: (
    question: ReadonlyArray<Token>,
    parts: ReadonlyArray<string>,
  ) => string
  check: (input: string) => Verdict
  modelAnswer: () => ReadonlyArray<Token>
}>

const bind = <P, F extends Field>(
  kind: AnswerKind<P, F>,
  answer: P,
): BoundAnswer => ({
  layout: question => kind.layout(answer, question),
  compose: (question, parts) => {
    const boxes = slotFields(kind.layout(answer, question))
    const inOrder = Array.map(parts, String.trim)
    const part = (field: F): string =>
      pipe(
        Array.findFirstIndex(boxes, candidate => candidate === field),
        Option.flatMap(index => Array.get(inOrder, index)),
        Option.getOrElse(() => ''),
      )
    return kind.compose({ part, inOrder }, answer)
  },
  check: input => kind.check(answer, input),
  modelAnswer: () => kind.modelAnswer(answer),
})

export const kindOf = (answer: Answer): BoundAnswer =>
  Answer.match<BoundAnswer>(answer, {
    Decimal: decimal => bind(Decimal.kind, decimal),
    Rounded: rounded => bind(Rounded.kind, rounded),
    Remainder: remainder => bind(Remainder.kind, remainder),
    Fraction: fraction => bind(Fraction.kind, fraction),
    Ratio: ratio => bind(Ratio.kind, ratio),
    Comparison: comparison => bind(Comparison.kind, comparison),
    Choice: choice => bind(Choice.kind, choice),
    Boxes: boxes => bind(Boxes.kind, boxes),
  })
