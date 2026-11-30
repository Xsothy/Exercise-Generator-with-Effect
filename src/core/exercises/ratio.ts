import { Effect } from 'effect'

import { type Generator, int, skipWhen } from '../generator'
import { num, prose, ratioAnswer } from '../problem'
import * as Rational from '../rational'
import type { Topic } from '../topic'

/** Two different whole numbers from 1 to 9 with no common factor, so that
 *  their ratio is already in simplest form. */
const simplestPair = Effect.gen(function* () {
  const left = yield* int(1, 9)
  const right = yield* int(1, 9)
  yield* skipWhen(left === right || Rational.gcd(left, right) !== 1)
  return { left, right }
})

/** A ratio in simplest form, with both parts multiplied by a common factor
 *  that `drawFactor` gives. */
const scaledRatio = (drawFactor: Generator<number>): Generator =>
  Effect.gen(function* () {
    const { left, right } = yield* simplestPair
    const factor = yield* drawFactor
    return {
      tokens: prose`Simplify the ratio ${num(`${factor * left} : ${factor * right}`)}.`,
      answer: ratioAnswer(left, right),
    }
  })

export const simplifyRatio: Topic = {
  id: 'ratio-simplify',
  strand: 'Number',
  subStrand: 'Ratio, proportion and rates',
  title: 'Simplify a ratio',
  sample: prose`Simplify the ratio ${num('6 : 9')}.`,
  levels: [
    {
      description: 'Simplify a ratio with a common factor (e.g., 4 : 6)',
      generate: scaledRatio(int(2, 4)),
    },
    {
      description:
        'Simplify a ratio with a larger common factor (e.g., 12 : 18)',
      generate: scaledRatio(int(5, 12)),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [simplifyRatio]
