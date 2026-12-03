import { type Array, Effect } from 'effect'

import { type Generator, int, pick } from '../generator'
import { Answer, formatDecimal, num, prose } from '../problem'
import type { Topic } from '../topic'

const PERCENTAGES = 'Percentages'

const FRIENDLY_PERCENTS: Array.NonEmptyReadonlyArray<number> = [
  10, 20, 25, 50, 75,
]

const OVER_HUNDRED_PERCENTS: Array.NonEmptyReadonlyArray<number> = [
  110, 115, 120, 125, 130, 140, 150, 160, 175, 180, 200, 225, 250,
]

const DIRECTIONS: Array.NonEmptyReadonlyArray<'Increase' | 'Decrease'> = [
  'Increase',
  'Decrease',
]

const percentToken = (percent: number) => num(`${percent}%`)

/** Exact percentage of a base: `(percent * base) / 100`. */
const exactPercent = (percent: number, base: number): Answer =>
  Answer.Decimal({ value: formatDecimal(percent * base, 2) })

const percentOfLevel = (
  drawPercent: Generator<number>,
  drawBase: Generator<number>,
): Generator =>
  Effect.gen(function* () {
    const percent = yield* drawPercent
    const base = yield* drawBase
    return {
      tokens: prose`Find ${percentToken(percent)} of ${base}.`,
      answer: exactPercent(percent, base),
    }
  })

const multipleOf = (step: number, minFactor: number, maxFactor: number) =>
  Effect.map(int(minFactor, maxFactor), factor => factor * step)

const percentChangeLevel = (
  directions: Array.NonEmptyReadonlyArray<'Increase' | 'Decrease'>,
  drawPercent: Generator<number>,
  drawBase: Generator<number>,
): Generator =>
  Effect.gen(function* () {
    const direction = yield* pick(directions)
    const percent = yield* drawPercent
    const base = yield* drawBase
    const signedPercent = direction === 'Increase' ? 100 + percent : 100 - percent
    return {
      tokens:
        direction === 'Increase'
          ? prose`Increase ${base} by ${percentToken(percent)}.`
          : prose`Decrease ${base} by ${percentToken(percent)}.`,
      answer: Answer.Decimal({
        value: formatDecimal(signedPercent * base, 2),
      }),
    }
  })

export const percentageOfQuantity: Topic = {
  id: 'percentage-of-quantity',
  strand: 'Number',
  subStrand: PERCENTAGES,
  title: 'Percentage of a quantity',
  sample: prose`Find ${percentToken(25)} of ${80}.`,
  levels: [
    {
      description: 'Find 10%, 20%, 25%, 50% or 75% of a round number',
      generate: percentOfLevel(pick(FRIENDLY_PERCENTS), multipleOf(20, 1, 20)),
    },
    {
      description: 'Find a multiple of 5% of a round number (e.g., 35% of 140)',
      generate: percentOfLevel(multipleOf(5, 1, 19), multipleOf(20, 1, 15)),
    },
    {
      description: 'Find any whole percentage of a multiple of 10 (decimal answers allowed)',
      generate: percentOfLevel(int(1, 99), multipleOf(10, 1, 25)),
    },
    {
      description: 'Find a percentage over 100% (e.g., 125% of 80)',
      generate: percentOfLevel(
        pick(OVER_HUNDRED_PERCENTS),
        multipleOf(20, 1, 16),
      ),
    },
  ],
}

export const percentageIncreaseDecrease: Topic = {
  id: 'percentage-increase-decrease',
  strand: 'Number',
  subStrand: PERCENTAGES,
  title: 'Percentage increase and decrease',
  sample: prose`Increase ${80} by ${percentToken(15)}.`,
  levels: [
    {
      description: 'Increase by 10%, 20%, 25% or 50% (e.g., increase 120 by 25%)',
      generate: percentChangeLevel(
        ['Increase'],
        pick([10, 20, 25, 50]),
        multipleOf(20, 1, 20),
      ),
    },
    {
      description: 'Decrease by 10%, 20%, 25% or 50% (e.g., decrease 160 by 20%)',
      generate: percentChangeLevel(
        ['Decrease'],
        pick([10, 20, 25, 50]),
        multipleOf(20, 1, 20),
      ),
    },
    {
      description: 'Increase or decrease by a multiple of 5% (e.g., decrease 140 by 15%)',
      generate: percentChangeLevel(
        DIRECTIONS,
        multipleOf(5, 1, 19),
        multipleOf(20, 1, 15),
      ),
    },
    {
      description: 'Increase or decrease by any percentage (decimal answers allowed)',
      generate: percentChangeLevel(
        DIRECTIONS,
        int(2, 95),
        multipleOf(10, 2, 25),
      ),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  percentageOfQuantity,
  percentageIncreaseDecrease,
]
