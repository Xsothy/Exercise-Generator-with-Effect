import { Schema } from 'effect'

import { type AnswerKind, Slot } from '../answer-kind'
import { text } from '../token'
import { Verdict } from '../verdict'

/** The options of a fixed list shared by a topic. A student ticks exactly one
 *  of them. */
export const YesNo = Schema.Literals(['Yes', 'No'])
export type YesNo = typeof YesNo.Type

/** The one option that is correct. */
export const fields = { value: YesNo }
type ChoiceAnswer = Schema.Struct.Type<typeof fields>

const isYesNo = Schema.is(YesNo)

export const kind: AnswerKind<ChoiceAnswer, 'yesNo'> = {
  boxes: {
    yesNo: {
      _tag: 'Tick',
      label: 'tick one answer',
      options: YesNo.literals.map(value => ({ value, label: value })),
    },
  },
  layout: () => [Slot.Box('yesNo')],
  compose: ({ part }) => part('yesNo'),
  check: ({ value }, input) => {
    if (!isYesNo(input)) {
      return Verdict.Invalid({ hint: 'Tick Yes or No' })
    }
    return input === value ? Verdict.Correct() : Verdict.Incorrect()
  },
  modelAnswer: ({ value }) => [text(value)],
}
