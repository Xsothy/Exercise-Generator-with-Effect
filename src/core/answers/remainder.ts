import { Schema } from 'effect'

import { type AnswerKind, Slot, digitBox } from '../answer-kind'
import { num } from '../token'
import { Verdict } from '../verdict'

/** A whole-number quotient and what is left over, entered as `☐ R ☐`. */
export const fields = { quotient: Schema.Number, remainder: Schema.Number }
type Remainder = Schema.Struct.Type<typeof fields>

export const kind: AnswerKind<Remainder, 'quotient' | 'remainder'> = {
  boxes: {
    quotient: digitBox('quotient'),
    remainder: digitBox('remainder'),
  },
  layout: () => [Slot.Box('quotient'), Slot.Symbol('R'), Slot.Box('remainder')],
  compose: ({ part }) => {
    const remainder = part('remainder')
    return remainder === ''
      ? part('quotient')
      : `${part('quotient')} R${remainder}`
  },
  check: ({ quotient, remainder }, input) => {
    const match = /^(\d+)(?: ?r(?:em(?:ainder)?)? ?(\d+))?$/i.exec(
      input.replace(/,/g, ''),
    )
    if (match === null) {
      return Verdict.Invalid({ hint: 'Fill in the quotient' })
    }
    return Number(match[1]) === quotient && Number(match[2] ?? 0) === remainder
      ? Verdict.Correct()
      : Verdict.Incorrect()
  },
  modelAnswer: ({ quotient, remainder }) => [
    num(remainder === 0 ? quotient : `${quotient} R${remainder}`),
  ],
}
