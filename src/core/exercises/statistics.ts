import { Array, Effect, Order, pipe } from 'effect'

import { type Rounding, roundingPhrase } from '../answers/rounded'
import { type Generator, int, skipWhen } from '../generator'
import {
  Answer,
  formatDecimal,
  frac,
  fractionAnswer,
  num,
  prose,
  signed,
  text,
} from '../problem'
import * as Rational from '../rational'
import type { Topic } from '../topic'

const SUMMARISING_DATA = 'Summarising and interpreting data'
const PROBABILITY = 'Probability'

const TWO_DECIMAL_PLACES: Rounding = {
  unit: 'DecimalPlaces',
  places: 2,
}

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

const isPerfectSquare = (n: number): boolean => {
  if (n < 0 || !Number.isInteger(n)) {
    return false
  }
  const root = Math.round(Math.sqrt(n))
  return root * root === n
}

const gcd = (a: number, b: number): number => {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y !== 0) {
    const t = x % y
    x = y
    y = t
  }
  return x
}

/** Deterministically shuffles an array using the seeded Effect `Random` service. */
const shuffle = <A>(
  items: ReadonlyArray<A>,
): Generator<ReadonlyArray<A>> =>
  Effect.gen(function* () {
    const result = [...items]
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = yield* int(0, i)
      const current = result[i]
      const swapped = result[j]
      if (current !== undefined && swapped !== undefined) {
        result[i] = swapped
        result[j] = current
      }
    }
    return result
  })

/** Draws `length` positive integers with an exact integer mean and non-zero spread. */
const drawIntegerMeanData = (
  length: number,
  meanMin: number,
  meanMax: number,
  devMax: number,
): Generator<
  Readonly<{
    values: ReadonlyArray<number>
    mean: number
    deviations: ReadonlyArray<number>
    sumSq: number
  }>
> =>
  Effect.gen(function* () {
    const mean = yield* int(meanMin, meanMax)
    const initialDevs = yield* drawList(length - 1, -devMax, devMax)
    const lastDev = -sumOf(initialDevs)
    yield* skipWhen(Math.abs(lastDev) > devMax + 2)
    const deviations = [...initialDevs, lastDev]
    const values = Array.map(deviations, d => mean + d)
    yield* skipWhen(Array.some(values, value => value < 1))
    yield* skipWhen(new Set(values).size < Math.min(length - 1, 4))
    const sumSq = Array.reduce(deviations, 0, (acc, d) => acc + d * d)
    yield* skipWhen(sumSq === 0)
    return { values, mean, deviations, sumSq }
  })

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

// STANDARD DEVIATION & VARIANCE

/** Zero-sum deviation templates whose population variance ∑d²/n is a perfect square σ². */
const EXACT_SIGMA_TEMPLATES: ReadonlyArray<
  Readonly<{ deviations: ReadonlyArray<number>; sigma: number }>
> = [
  { deviations: [-3, -1, -1, 5], sigma: 3 },
  { deviations: [-5, 1, 1, 3], sigma: 3 },
  { deviations: [-7, -1, 1, 7], sigma: 5 },
  { deviations: [-3, -1, 0, 1, 3], sigma: 2 },
  { deviations: [-6, -2, 0, 2, 6], sigma: 4 },
  { deviations: [-7, -1, 1, 2, 5], sigma: 4 },
  { deviations: [-5, -2, -1, 1, 7], sigma: 4 },
  { deviations: [-6, -3, 1, 3, 5], sigma: 4 },
  { deviations: [-5, -3, -1, 3, 6], sigma: 4 },
  { deviations: [-5, -2, 0, 0, 3, 4], sigma: 3 },
  { deviations: [-4, -3, 0, 0, 2, 5], sigma: 3 },
  { deviations: [-5, -2, -1, 2, 2, 4], sigma: 3 },
  { deviations: [-4, -2, -2, 1, 2, 5], sigma: 3 },
  { deviations: [-7, -3, 0, 2, 3, 5], sigma: 4 },
  { deviations: [-5, -3, -2, 0, 3, 7], sigma: 4 },
  { deviations: [-6, -2, -2, 0, 4, 6], sigma: 4 },
]

const wholeVarianceLevel: Generator = Effect.gen(function* () {
  const length = yield* int(4, 5)
  const { values, mean, deviations, sumSq } = yield* drawIntegerMeanData(
    length,
    6,
    24,
    7,
  )
  yield* skipWhen(sumSq % length !== 0)
  const variance = sumSq / length
  yield* skipWhen(variance < 2)
  const squaredList = deviations.map(d => `${d * d}`).join(' + ')
  return {
    tokens: prose`Find the population variance of ${listToken(values)}.`,
    answer: Answer.Decimal({ value: `${variance}` }),
    hint: 'Find the mean μ first, square each distance (x − μ)², then average the squared distances.',
    steps: [
      `Mean μ = (${values.join(' + ')}) ÷ ${length} = ${mean}`,
      `Squared deviations (x − ${mean})²: ${squaredList} = ${sumSq}`,
      `Population variance σ² = ${sumSq} ÷ ${length} = ${variance}`,
    ],
  }
})

const exactPopulationSdLevel: Generator = Effect.gen(function* () {
  const templateIndex = yield* int(0, EXACT_SIGMA_TEMPLATES.length - 1)
  const template = EXACT_SIGMA_TEMPLATES[templateIndex]
  if (template === undefined) {
    return yield* skipWhen(true).pipe(
      Effect.as({
        tokens: prose`Find the population standard deviation of ${listToken([7, 9, 10, 11, 13])}.`,
        answer: Answer.Decimal({ value: '2' }),
      }),
    )
  }
  const minDev = Math.min(...template.deviations)
  const mean = yield* int(Math.max(6, 1 - minDev), 34)
  const shuffledDevs = yield* shuffle(template.deviations)
  const values = Array.map(shuffledDevs, d => mean + d)
  const n = values.length
  const variance = template.sigma * template.sigma
  const sumSq = variance * n
  const squaredList = shuffledDevs.map(d => `${d * d}`).join(' + ')
  return {
    tokens: prose`Find the population standard deviation of ${listToken(values)}.`,
    answer: Answer.Decimal({ value: `${template.sigma}` }),
    hint: 'Find the mean μ, compute the average squared deviation σ² = ∑(x − μ)² ÷ n, then take √σ².',
    steps: [
      `Mean μ = ${mean}`,
      `Squared deviations (x − ${mean})²: ${squaredList} = ${sumSq}`,
      `Population variance σ² = ${sumSq} ÷ ${n} = ${variance}`,
      `Population standard deviation σ = √${variance} = ${template.sigma}`,
    ],
  }
})

const roundedPopulationSdLevel: Generator = Effect.gen(function* () {
  const length = yield* int(4, 5)
  const { values, mean, deviations, sumSq } = yield* drawIntegerMeanData(
    length,
    6,
    28,
    8,
  )
  const exactIntVariance = sumSq % length === 0 ? sumSq / length : -1
  yield* skipWhen(isPerfectSquare(exactIntVariance))
  const varianceDecimal =
    length === 4 ? formatDecimal(sumSq * 25, 2) : formatDecimal(sumSq * 2, 1)
  const squaredList = deviations.map(d => `${d * d}`).join(' + ')
  return {
    tokens: prose`Find the population standard deviation of ${listToken(values)} ${text(roundingPhrase(TWO_DECIMAL_PLACES))}.`,
    answer: Answer.Rounded({
      source: { _tag: 'SquareRoot', radicand: varianceDecimal },
      rounding: TWO_DECIMAL_PLACES,
    }),
    hint: 'Find the mean μ, average the squared deviations (divide by n), take the square root, then round to 2 decimal places.',
    steps: [
      `Mean μ = ${mean}`,
      `Squared deviations (x − ${mean})²: ${squaredList} = ${sumSq}`,
      `Population variance σ² = ${sumSq} ÷ ${length} = ${varianceDecimal}`,
      `Population standard deviation σ = √${varianceDecimal} (rounded to 2 d.p.)`,
    ],
  }
})

const sampleSdLevel: Generator = Effect.gen(function* () {
  const length = 5
  const { values, mean, deviations, sumSq } = yield* drawIntegerMeanData(
    length,
    6,
    30,
    8,
  )
  const exactIntSampleVariance = sumSq % 4 === 0 ? sumSq / 4 : -1
  yield* skipWhen(isPerfectSquare(exactIntSampleVariance))
  const sampleVarianceDecimal = formatDecimal(sumSq * 25, 2)
  const squaredList = deviations.map(d => `${d * d}`).join(' + ')
  return {
    tokens: prose`Find the sample standard deviation of ${listToken(values)} ${text(roundingPhrase(TWO_DECIMAL_PLACES))}.`,
    answer: Answer.Rounded({
      source: { _tag: 'SquareRoot', radicand: sampleVarianceDecimal },
      rounding: TWO_DECIMAL_PLACES,
    }),
    hint: 'For a sample of n values, divide the sum of squared deviations by (n − 1) before taking the square root.',
    steps: [
      `Sample mean x̄ = ${mean}`,
      `Squared deviations (x − ${mean})²: ${squaredList} = ${sumSq}`,
      `Sample variance s² = ${sumSq} ÷ (${length} − 1) = ${sumSq} ÷ 4 = ${sampleVarianceDecimal}`,
      `Sample standard deviation s = √${sampleVarianceDecimal} (rounded to 2 d.p.)`,
    ],
  }
})

export const standardDeviationTopic: Topic = {
  id: 'standard-deviation',
  strand: 'Statistics and probability',
  subStrand: SUMMARISING_DATA,
  title: 'Standard deviation & variance',
  sample: prose`Find the population standard deviation of ${listToken([7, 9, 10, 11, 13])}.`,
  levels: [
    {
      description: 'Find the whole-number population variance (σ²) of 4–5 numbers',
      generate: wholeVarianceLevel,
    },
    {
      description:
        'Find the exact whole-number population standard deviation (σ)',
      generate: exactPopulationSdLevel,
    },
    {
      description:
        'Find the population standard deviation (σ) to 2 decimal places',
      generate: roundedPopulationSdLevel,
    },
    {
      description:
        'Find the sample standard deviation (s, dividing by n − 1) to 2 d.p.',
      generate: sampleSdLevel,
    },
  ],
}

// BASIC PROBABILITY

const PROBABILITY_CONTAINERS: ReadonlyArray<
  Readonly<{ container: string; item: string; colours: readonly [string, string, string] }>
> = [
  { container: 'bag', item: 'marbles', colours: ['red', 'blue', 'green'] },
  { container: 'jar', item: 'counters', colours: ['yellow', 'purple', 'white'] },
  { container: 'box', item: 'tokens', colours: ['orange', 'black', 'silver'] },
  { container: 'pouch', item: 'beads', colours: ['crimson', 'teal', 'gold'] },
]

const singleEventProbabilityLevel: Generator = Effect.gen(function* () {
  const themeIndex = yield* int(0, PROBABILITY_CONTAINERS.length - 1)
  const theme = PROBABILITY_CONTAINERS[themeIndex] ?? PROBABILITY_CONTAINERS[0]
  if (theme === undefined) {
    return yield* skipWhen(true).pipe(
      Effect.as({
        tokens: prose`A bag holds ${4} red and ${6} blue marbles. Find P(red).`,
        answer: fractionAnswer(Rational.make(2, 5), 'simplest'),
      }),
    )
  }
  const c1 = yield* int(2, 12)
  const c2 = yield* int(2, 12)
  const c3 = yield* int(1, 10)
  const total = c1 + c2 + c3
  const pick = yield* int(0, 2)
  const counts = [c1, c2, c3] as const
  const fav = counts[pick] ?? c1
  const target = theme.colours[pick] ?? theme.colours[0]
  const simplified = Rational.make(fav, total)
  return {
    tokens: prose`A ${text(theme.container)} holds ${c1} ${text(theme.colours[0])}, ${c2} ${text(theme.colours[1])} and ${c3} ${text(theme.colours[2])} ${text(theme.item)}. One is picked at random. Find P(${text(target)}) in simplest form.`,
    answer: fractionAnswer(simplified, 'simplest'),
    hint: 'Divide the number of favourable outcomes by the total number of items, then simplify the fraction.',
    steps: [
      `Total ${theme.item} = ${c1} + ${c2} + ${c3} = ${total}`,
      `P(${target}) = ${fav}/${total} = ${simplified.n}/${simplified.d}`,
    ],
  }
})

const complementProbabilityLevel: Generator = Effect.gen(function* () {
  const themeIndex = yield* int(0, PROBABILITY_CONTAINERS.length - 1)
  const theme = PROBABILITY_CONTAINERS[themeIndex] ?? PROBABILITY_CONTAINERS[0]
  if (theme === undefined) {
    return yield* skipWhen(true).pipe(
      Effect.as({
        tokens: prose`A bag holds ${3} red and ${5} blue marbles. Find P(not red).`,
        answer: fractionAnswer(Rational.make(5, 8), 'simplest'),
      }),
    )
  }
  const c1 = yield* int(2, 11)
  const c2 = yield* int(2, 11)
  const c3 = yield* int(2, 10)
  const total = c1 + c2 + c3
  const pick = yield* int(0, 2)
  const counts = [c1, c2, c3] as const
  const fav = counts[pick] ?? c1
  const complement = total - fav
  const target = theme.colours[pick] ?? theme.colours[0]
  const simplified = Rational.make(complement, total)
  return {
    tokens: prose`A ${text(theme.container)} holds ${c1} ${text(theme.colours[0])}, ${c2} ${text(theme.colours[1])} and ${c3} ${text(theme.colours[2])} ${text(theme.item)}. One is picked at random. Find P(not ${text(target)}) in simplest form.`,
    answer: fractionAnswer(simplified, 'simplest'),
    hint: 'Use P(not A) = 1 − P(A), or add the counts of all the other colours and divide by the total.',
    steps: [
      `Total ${theme.item} = ${c1} + ${c2} + ${c3} = ${total}`,
      `Not ${target} = ${total} − ${fav} = ${complement}`,
      `P(not ${target}) = ${complement}/${total} = ${simplified.n}/${simplified.d}`,
    ],
  }
})

const EXPECTED_DENOMINATORS = [4, 5, 6, 8, 10, 12, 15, 20] as const

const expectedFrequencyLevel: Generator = Effect.gen(function* () {
  const denomIndex = yield* int(0, EXPECTED_DENOMINATORS.length - 1)
  const denominator = EXPECTED_DENOMINATORS[denomIndex] ?? 5
  const numerator = yield* int(1, denominator - 1)
  yield* skipWhen(gcd(numerator, denominator) !== 1)
  const multiplier = yield* int(4, 24)
  const trials = denominator * multiplier
  const expected = numerator * multiplier
  const scenarios = [
    ['landing on green on a spinner', 'spins', 'green outcomes'],
    ['winning a prize at a fair', 'plays', 'wins'],
    ['rolling a target outcome on a weighted die', 'rolls', 'target outcomes'],
    ['drawing a winning raffle ticket', 'draws', 'winning tickets'],
  ] as const
  const scenarioIndex = yield* int(0, scenarios.length - 1)
  const scenario = scenarios[scenarioIndex] ?? scenarios[0]
  return {
    tokens: prose`The probability of ${text(scenario[0])} is ${frac(numerator, denominator)}. Out of ${trials} ${text(scenario[1])}, how many ${text(scenario[2])} are expected?`,
    answer: Answer.Decimal({ value: `${expected}` }),
    hint: 'Multiply the probability by the total number of trials: Expected frequency = p × N.',
    steps: [
      `Expected frequency = (${numerator}/${denominator}) × ${trials}`,
      `= ${numerator} × (${trials} ÷ ${denominator}) = ${numerator} × ${multiplier} = ${expected}`,
    ],
  }
})

const independentEventsLevel: Generator = Effect.gen(function* () {
  const pairs = [
    ['red', 'blue'],
    ['green', 'yellow'],
    ['gold', 'silver'],
    ['black', 'white'],
  ] as const
  const pairIndex = yield* int(0, pairs.length - 1)
  const pair = pairs[pairIndex] ?? pairs[0]
  const [firstColour, secondColour] = pair
  const a1 = yield* int(1, 7)
  const b1 = yield* int(2, 8)
  const a2 = yield* int(1, 7)
  const b2 = yield* int(2, 8)
  const total1 = a1 + b1
  const total2 = a2 + b2
  yield* skipWhen(total1 === total2 && a1 === a2)
  const combined = Rational.make(a1 * a2, total1 * total2)
  return {
    tokens: prose`Bag A has ${a1} ${text(firstColour)} and ${b1} ${text(secondColour)} marbles. Bag B has ${a2} ${text(firstColour)} and ${b2} ${text(secondColour)} marbles. One marble is drawn from each bag. Find P(both ${text(firstColour)}) in simplest form.`,
    answer: fractionAnswer(combined, 'simplest'),
    hint: 'Since the two draws are independent, multiply their probabilities: P(A and B) = P(A) × P(B).',
    steps: [
      `P(A is ${firstColour}) = ${a1}/${total1},  P(B is ${firstColour}) = ${a2}/${total2}`,
      `P(both ${firstColour}) = (${a1}/${total1}) × (${a2}/${total2}) = ${a1 * a2}/${total1 * total2} = ${combined.n}/${combined.d}`,
    ],
  }
})

export const basicProbabilityTopic: Topic = {
  id: 'basic-probability',
  strand: 'Statistics and probability',
  subStrand: PROBABILITY,
  title: 'Basic probability',
  sample: prose`A bag holds ${4} red and ${6} blue marbles. Find P(red) in simplest form.`,
  levels: [
    {
      description: 'Single-event probability as a simplified fraction',
      generate: singleEventProbabilityLevel,
    },
    {
      description: 'Complementary probability P(not A) as a simplified fraction',
      generate: complementProbabilityLevel,
    },
    {
      description: 'Expected frequency from a fraction probability and N trials',
      generate: expectedFrequencyLevel,
    },
    {
      description: 'Independent combined events P(A and B) as a fraction',
      generate: independentEventsLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  meanTopic,
  medianModeRangeTopic,
  standardDeviationTopic,
  basicProbabilityTopic,
]

