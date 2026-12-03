import { Array, Effect, Order, pipe } from 'effect'

import { type Generator, int, skipWhen } from '../generator'
import { Answer, formatDecimal, num, prose, signed } from '../problem'
import type { Topic } from '../topic'

const SUMMARISING_DATA = 'Summarising and interpreting data'

const listToken = (values: ReadonlyArray<number>) =>
  num(values.map(value => signed(value)).join(', '))

const sumOf = (values: ReadonlyArray<number>): number =>
  Array.reduce(values, 0, (acc, n) => acc + n)

const drawList = (
  length: number,
  min: number,
  max: number,
): Generator<ReadonlyArray<number>> =>
  Effect.all(Array.makeBy(length, () => int(min, max)))

const sortedNumbers = (values: ReadonlyArray<number>): ReadonlyArray<number> =>
  Array.sort(values, Order.Number)

// MEAN

/** Draws `length` integers in `[min, max]` whose mean is an exact integer. */
const wholeMeanLevel = (
  length: number,
  min: number,
  max: number,
  requireNegatives: boolean,
): Generator =>
  Effect.gen(function* () {
    const initial = yield* drawList(length - 1, min, max)
    const partialSum = sumOf(initial)
    const candidates = Array.filter(
      Array.range(min, max),
      last => (partialSum + last) % length === 0,
    )
    yield* skipWhen(!Array.isArrayNonEmpty(candidates))
    const index = yield* int(0, candidates.length - 1)
    const last = candidates[index]
    if (last === undefined) {
      return yield* skipWhen(true).pipe(
        Effect.as({
          tokens: prose`Find the mean of ${listToken(initial)}.`,
          answer: Answer.Decimal({ value: '0' }),
        }),
      )
    }
    const values = [...initial, last]
    const distinct = new Set(values).size
    yield* skipWhen(distinct < 3)
    yield* skipWhen(
      requireNegatives && Array.filter(values, n => n < 0).length < 2,
    )
    const mean = (partialSum + last) / length
    return {
      tokens: prose`Find the mean of ${listToken(values)}.`,
      answer: Answer.Decimal({ value: `${mean}` }),
    }
  })

/** Four numbers whose mean is an exact terminating decimal (.25, .5, or .75). */
const decimalMeanLevel: Generator = Effect.gen(function* () {
  const values = yield* drawList(4, 1, 24)
  const total = sumOf(values)
  yield* skipWhen(total % 4 === 0 || new Set(values).size < 3)
  return {
    tokens: prose`Find the mean of ${listToken(values)}.`,
    answer: Answer.Decimal({ value: formatDecimal(total * 25, 2) }),
  }
})

export const meanTopic: Topic = {
  id: 'mean',
  strand: 'Statistics and probability',
  subStrand: SUMMARISING_DATA,
  title: 'Mean',
  sample: prose`Find the mean of ${listToken([4, 7, 9, 12])}.`,
  levels: [
    {
      description: 'Find the whole-number mean of 4 small numbers',
      generate: wholeMeanLevel(4, 1, 18, false),
    },
    {
      description: 'Find the whole-number mean of 5 numbers up to 35',
      generate: wholeMeanLevel(5, 3, 35, false),
    },
    {
      description: 'Find a decimal mean of 4 numbers (e.g., 6.5 or 11.25)',
      generate: decimalMeanLevel,
    },
    {
      description: 'Find the mean of 5 signed integers (including negatives)',
      generate: wholeMeanLevel(5, -15, 15, true),
    },
  ],
}

// MEDIAN, MODE AND RANGE

const rangeLevel: Generator = Effect.gen(function* () {
  const values = yield* drawList(6, 2, 48)
  const ordered = sortedNumbers(values)
  const low = ordered[0] ?? 0
  const high = ordered[ordered.length - 1] ?? 0
  yield* skipWhen(high - low < 5 || new Set(values).size < 4)
  return {
    tokens: prose`Find the range of ${listToken(values)}.`,
    answer: Answer.Decimal({ value: `${high - low}` }),
  }
})

/** Builds a 7-number list with one strict unique mode appearing 3 times and 4 other distinct values. */
const modeLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(1, 25)
  const others = yield* drawList(4, 1, 25)
  const distinctOthers = Array.dedupe(Array.filter(others, n => n !== mode))
  yield* skipWhen(distinctOthers.length < 4)
  const [a = 1, b = 2, c = 3, d = 4] = distinctOthers
  const pattern = yield* int(0, 5)
  const arranged = pipe(
    [
      [a, mode, b, c, mode, d, mode],
      [mode, a, b, mode, c, d, mode],
      [a, b, mode, mode, c, mode, d],
      [b, mode, a, mode, d, c, mode],
      [c, a, mode, d, mode, b, mode],
      [mode, b, c, a, mode, mode, d],
    ],
    arrangements => arrangements[pattern] ?? [a, mode, b, c, mode, d, mode],
  )
  return {
    tokens: prose`Find the mode of ${listToken(arranged)}.`,
    answer: Answer.Decimal({ value: `${mode}` }),
  }
})

const medianOddLevel: Generator = Effect.gen(function* () {
  const values = yield* drawList(5, 1, 45)
  yield* skipWhen(new Set(values).size < 4)
  const ordered = sortedNumbers(values)
  const isAlreadySorted = Array.every(
    values,
    (value, index) => value === ordered[index],
  )
  yield* skipWhen(isAlreadySorted)
  const middle = ordered[2] ?? 0
  return {
    tokens: prose`Find the median of ${listToken(values)}.`,
    answer: Answer.Decimal({ value: `${middle}` }),
  }
})

const medianEvenLevel: Generator = Effect.gen(function* () {
  const values = yield* drawList(6, 1, 40)
  yield* skipWhen(new Set(values).size < 5)
  const ordered = sortedNumbers(values)
  const isAlreadySorted = Array.every(
    values,
    (value, index) => value === ordered[index],
  )
  yield* skipWhen(isAlreadySorted)
  const left = ordered[2] ?? 0
  const right = ordered[3] ?? 0
  return {
    tokens: prose`Find the median of ${listToken(values)}.`,
    answer: Answer.Decimal({ value: formatDecimal((left + right) * 5, 1) }),
  }
})

export const medianModeRangeTopic: Topic = {
  id: 'median-mode-range',
  strand: 'Statistics and probability',
  subStrand: SUMMARISING_DATA,
  title: 'Median, mode and range',
  sample: prose`Find the median of ${listToken([12, 5, 9, 3, 14])}.`,
  levels: [
    {
      description: 'Find the range of a set of 6 numbers',
      generate: rangeLevel,
    },
    {
      description: 'Find the mode of a set of 7 numbers',
      generate: modeLevel,
    },
    {
      description: 'Find the median of 5 unsorted numbers',
      generate: medianOddLevel,
    },
    {
      description: 'Find the median of 6 unsorted numbers (half-values allowed)',
      generate: medianEvenLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [meanTopic, medianModeRangeTopic]
