import { Effect } from 'effect'

import { type Rounding, roundingPhrase } from '../answers/rounded'
import { type Generator, int, skipWhen } from '../generator'
import { Answer, type Problem, prose, root, text } from '../problem'
import type { Topic } from '../topic'

type Range = readonly [min: number, max: number]

const decimalPlaces = (places: number): Rounding => ({
  unit: 'DecimalPlaces',
  places,
})

const significantFigures = (places: number): Rounding => ({
  unit: 'SignificantFigures',
  places,
})

/** The square root of a whole number that is not a square, so its exact
 *  value is never a short decimal and the question always states a rounding. */
const squareRootOf = (range: Range, rounding: Rounding): Generator =>
  Effect.gen(function* () {
    const radicand = yield* int(range[0], range[1])
    yield* skipWhen(Number.isInteger(Math.sqrt(radicand)))
    const problem: Problem = {
      tokens: prose`Find ${root(2, `${radicand}`)} ${text(roundingPhrase(rounding))}.`,
      answer: Answer.Rounded({
        source: { _tag: 'SquareRoot', radicand: `${radicand}` },
        rounding,
      }),
    }
    return problem
  })

export const roundedRoots: Topic = {
  id: 'square-roots-rounded',
  strand: 'Number',
  subStrand: 'Factors, multiples, primes, powers, roots',
  title: 'Square roots, rounded',
  sample: [root(2, '50')],
  levels: [
    {
      description: 'Square root to 1 decimal place (e.g., √50)',
      generate: squareRootOf([2, 99], decimalPlaces(1)),
    },
    {
      description:
        'Square root of a 3-digit number to 1 decimal place (e.g., √850)',
      generate: squareRootOf([100, 999], decimalPlaces(1)),
    },
    {
      description: 'Square root to 2 decimal places (e.g., √50)',
      generate: squareRootOf([2, 99], decimalPlaces(2)),
    },
    {
      description: 'Square root to 3 significant figures (e.g., √50)',
      generate: squareRootOf([2, 99], significantFigures(3)),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [roundedRoots]
