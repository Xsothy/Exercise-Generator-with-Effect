import { Record } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import type { AnswerKind, Box, Slot } from './answer-kind'
import * as Comparison from './answers/comparison'
import * as Decimal from './answers/decimal'
import * as Fraction from './answers/fraction'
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
  Comparison: Comparison.fields,
})
export type Answer = typeof Answer.Type

/** Every box of every answer layout, by name. */
export const BOXES = {
  ...Decimal.kind.boxes,
  ...Rounded.kind.boxes,
  ...Remainder.kind.boxes,
  ...Fraction.kind.boxes,
  ...Comparison.kind.boxes,
} satisfies Readonly<Record<string, Box>>

/** One box a student fills in. */
export type Field = keyof typeof BOXES

type Compose = (part: (field: Field) => string) => string

const composerOf = <P, F extends Field>(
  kind: AnswerKind<P, F>,
): Readonly<Record<F, Compose>> => Record.map(kind.boxes, () => kind.compose)

/** The kind each box belongs to, for joining boxes when only their names are
 *  known. */
export const COMPOSERS: Readonly<Record<Field, Compose>> = {
  ...composerOf(Decimal.kind),
  ...composerOf(Rounded.kind),
  ...composerOf(Remainder.kind),
  ...composerOf(Fraction.kind),
  ...composerOf(Comparison.kind),
}

/** An answer together with its kind, so callers never branch on the type. */
export type BoundAnswer = Readonly<{
  layout: (question: ReadonlyArray<Token>) => ReadonlyArray<Slot<Field>>
  compose: Compose
  check: (input: string) => Verdict
  modelAnswer: () => ReadonlyArray<Token>
}>

const bind = <P, F extends Field>(
  kind: AnswerKind<P, F>,
  answer: P,
): BoundAnswer => ({
  layout: question => kind.layout(answer, question),
  compose: kind.compose,
  check: input => kind.check(answer, input),
  modelAnswer: () => kind.modelAnswer(answer),
})

export const kindOf = (answer: Answer): BoundAnswer =>
  Answer.match<BoundAnswer>(answer, {
    Decimal: decimal => bind(Decimal.kind, decimal),
    Rounded: rounded => bind(Rounded.kind, rounded),
    Remainder: remainder => bind(Remainder.kind, remainder),
    Fraction: fraction => bind(Fraction.kind, fraction),
    Comparison: comparison => bind(Comparison.kind, comparison),
  })
