import { Array, Effect } from 'effect'

import { type Generator, int } from '../generator'
import { type Token, numberSetAnswer, prose } from '../problem'
import type { Topic } from '../topic'

/** Every factor of `n`, smallest first. */
const factorsOf = (n: number): ReadonlyArray<number> =>
  Array.filter(Array.range(1, n), candidate => n % candidate === 0)

const listFactors = (n: number): ReadonlyArray<Token> =>
  prose`List all the factors of ${n}.`

/** A number from `min` to `max`, both inclusive, whose factors are listed in
 *  any order, one box per factor. */
const factorsLevel = (min: number, max: number): Generator =>
  Effect.map(int(min, max), n => ({
    tokens: listFactors(n),
    answer: numberSetAnswer(factorsOf(n)),
  }))

export const factors: Topic = {
  id: 'factors',
  strand: 'Number',
  subStrand: 'Factors, multiples, primes, powers, roots',
  title: 'Factors of a number',
  sample: listFactors(12),
  levels: [
    {
      description:
        'List the factors of a number up to 50 (e.g., factors of 18)',
      generate: factorsLevel(2, 50),
    },
    {
      description:
        'List the factors of a number from 51 to 100 (e.g., factors of 72)',
      generate: factorsLevel(51, 100),
    },
    {
      description:
        'List the factors of a number from 101 to 200 (e.g., factors of 150)',
      generate: factorsLevel(101, 200),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [factors]
