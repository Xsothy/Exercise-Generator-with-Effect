import { Schema } from 'effect'

import { type AnswerKind, Slot } from '../answer-kind'
import { op } from '../token'
import { Verdict } from '../verdict'

export const Comparison = Schema.Literals(['<', '=', '>'])
export type Comparison = typeof Comparison.Type

/** The sign between two sides, chosen from `<`, `=` and `>`. */
export const fields = { value: Comparison }
type ComparisonAnswer = Schema.Struct.Type<typeof fields>

const SIGN_NAMES: Readonly<Record<Comparison, string>> = {
  '<': 'less than',
  '=': 'equal to',
  '>': 'greater than',
}

const isComparison = Schema.is(Comparison)

export const kind: AnswerKind<ComparisonAnswer, 'sign'> = {
  boxes: {
    sign: {
      _tag: 'Choice',
      label: 'choose a sign',
      options: Comparison.literals.map(value => ({
        value,
        label: SIGN_NAMES[value],
      })),
    },
  },
  layout: () => [Slot.Box('sign')],
  compose: ({ part }) => part('sign'),
  check: ({ value }, input) => {
    if (!isComparison(input)) {
      return Verdict.Invalid({ hint: 'Choose <, = or >' })
    }
    return input === value ? Verdict.Correct() : Verdict.Incorrect()
  },
  modelAnswer: ({ value }) => [op(value)],
}
