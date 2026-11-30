import { Option, Schema } from 'effect'

import { type AnswerKind, Slot, digitBox } from '../answer-kind'
import * as Rational from '../rational'
import { num } from '../token'
import { Verdict } from '../verdict'

/** Whether a ratio answer must be in simplest form, or any equivalent ratio
 *  will do. */
export const RatioForm = Schema.Literals(['simplest', 'equivalent'])
export type RatioForm = typeof RatioForm.Type

/** A ratio `left : right` of two whole numbers, entered as two boxes with a
 *  fixed colon between them. The ratio is judged as a whole, since `4 : 6` is
 *  the same ratio as `2 : 3` but no single box can tell that. */
export const fields = {
  left: Schema.Number,
  right: Schema.Number,
  form: RatioForm,
}
type Ratio = Schema.Struct.Type<typeof fields>

const parseRatio = (
  text: string,
): Option.Option<Readonly<{ left: number; right: number }>> => {
  const match = /^(\d+)\s*:\s*(\d+)$/.exec(text)
  return match === null
    ? Option.none()
    : Option.some({ left: Number(match[1]), right: Number(match[2]) })
}

const NOT_A_RATIO =
  'Enter both parts of the ratio as whole numbers, such as 2 : 3'

const checkRatio = ({ left, right, form }: Ratio, input: string): Verdict =>
  Option.match(parseRatio(input), {
    onNone: () => Verdict.Invalid({ hint: NOT_A_RATIO }),
    onSome: entered => {
      if (entered.left === 0 || entered.right === 0) {
        return Verdict.Invalid({ hint: 'Each part of a ratio is more than 0' })
      }
      if (
        !Rational.equals(
          Rational.make(entered.left, entered.right),
          Rational.make(left, right),
        )
      ) {
        return Verdict.Incorrect()
      }
      return form === 'simplest' &&
        Rational.gcd(entered.left, entered.right) !== 1
        ? Verdict.Almost({ hint: 'Right ratio. Now simplify it.' })
        : Verdict.Correct()
    },
  })

export const kind: AnswerKind<Ratio, 'ratioLeft' | 'ratioRight'> = {
  boxes: {
    ratioLeft: digitBox('first part of the ratio'),
    ratioRight: digitBox('second part of the ratio'),
  },
  layout: () => [
    Slot.Box('ratioLeft'),
    Slot.Symbol(':'),
    Slot.Box('ratioRight'),
  ],
  compose: ({ part }) => {
    const left = part('ratioLeft')
    const right = part('ratioRight')
    return left === '' && right === '' ? '' : `${left}:${right}`
  },
  check: checkRatio,
  modelAnswer: ({ left, right }) => {
    const simplest = Rational.reduce(Rational.make(left, right))
    return [num(`${simplest.n} : ${simplest.d}`)]
  },
}
