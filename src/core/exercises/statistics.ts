import { Array, Effect, Order, pipe } from 'effect'

import { type Rounding, roundingPhrase } from '../answers/rounded'
import { type Generator, int, skipWhen } from '../generator'
import {
  Answer,
  cell,
  formatDecimal,
  frac,
  fractionAnswer,
  num,
  prose,
  signed,
  table,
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

// COMBINATORICS (nPr & nCr)

const factorial = (n: number): number => {
  let result = 1
  for (let i = 2; i <= n; i += 1) {
    result *= i
  }
  return result
}

const nPr = (n: number, r: number): number => {
  let result = 1
  for (let i = 0; i < r; i += 1) {
    result *= n - i
  }
  return result
}

const nCr = (n: number, r: number): number => nPr(n, r) / factorial(r)

const COUNTING_SCENARIOS: ReadonlyArray<
  Readonly<{ first: string; second: string; third: string; result: string }>
> = [
  {
    first: 'starters',
    second: 'mains',
    third: 'desserts',
    result: 'three-course meals',
  },
  {
    first: 'shirts',
    second: 'trousers',
    third: 'jackets',
    result: 'outfits',
  },
  {
    first: 'frames',
    second: 'colours',
    third: 'sizes',
    result: 'bike builds',
  },
  {
    first: 'breads',
    second: 'fillings',
    third: 'sauces',
    result: 'sandwiches',
  },
  {
    first: 'covers',
    second: 'paper styles',
    third: 'bindings',
    result: 'notebooks',
  },
]

const countingPrincipleLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 2)
  if (mode === 0) {
    const scenarioIndex = yield* int(0, COUNTING_SCENARIOS.length - 1)
    const scenario = COUNTING_SCENARIOS[scenarioIndex] ?? COUNTING_SCENARIOS[0]
    if (scenario === undefined) {
      return yield* skipWhen(true).pipe(
        Effect.as({
          tokens: prose`Evaluate ${num('5!')}.`,
          answer: Answer.Decimal({ value: '120' }),
        }),
      )
    }
    const a = yield* int(2, 7)
    const b = yield* int(2, 8)
    const c = yield* int(2, 6)
    const answer = a * b * c
    return {
      tokens: prose`A shop offers ${a} ${text(scenario.first)}, ${b} ${text(scenario.second)} and ${c} ${text(scenario.third)}. How many different ${text(scenario.result)} can be chosen?`,
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Use the fundamental counting principle: multiply the number of choices at each stage.',
      steps: [
        `Multiply the independent choices: ${a} × ${b} × ${c}`,
        `= ${a * b} × ${c} = ${answer}`,
      ],
    }
  }

  if (mode === 1) {
    const n = yield* int(4, 9)
    const k = yield* int(2, n - 1)
    const answer = factorial(n) / factorial(k)
    return {
      tokens: prose`Evaluate ${num(`${n}!`)} ÷ ${num(`${k}!`)}.`,
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: `Cancel ${k}! from the numerator and denominator before multiplying.`,
      steps: [
        `Expand ${n}! ÷ ${k}! by cancelling ${k}!`,
        `Multiply the remaining factors from ${n} down to ${k + 1} to get ${answer}`,
      ],
    }
  }

  const n = yield* int(3, 7)
  const answer = factorial(n)
  const items = ['books', 'posters', 'trophies', 'medals', 'paintings'] as const
  const item = items[(yield* int(0, items.length - 1))] ?? 'books'
  return {
    tokens: prose`In how many different orders can ${n} distinct ${text(item)} be arranged in a row?`,
    answer: Answer.Decimal({ value: `${answer}` }),
    hint: `Arranging n distinct items in a line gives n! = n × (n − 1) × … × 1.`,
    steps: [`${n}! = ${Array.makeBy(n, i => n - i).join(' × ')} = ${answer}`],
  }
})

const PERMUTATION_SCENARIOS: ReadonlyArray<
  Readonly<{ pool: string; task: string }>
> = [
  { pool: 'runners', task: 'awarding gold, silver and bronze medals (order matters)' },
  { pool: 'books', task: 'arranging them from left to right on a shelf' },
  { pool: 'letters', task: 'forming a code with no repeated letters' },
  { pool: 'members', task: 'filling distinct committee roles' },
  { pool: 'songs', task: 'building an ordered playlist' },
]

const permutationsLevel: Generator = Effect.gen(function* () {
  const n = yield* int(5, 11)
  const r = yield* int(2, Math.min(4, n - 1))
  const answer = nPr(n, r)
  yield* skipWhen(answer > 12000)
  const scenarioIndex = yield* int(0, PERMUTATION_SCENARIOS.length - 1)
  const scenario =
    PERMUTATION_SCENARIOS[scenarioIndex] ?? PERMUTATION_SCENARIOS[0]
  if (scenario === undefined) {
    return yield* skipWhen(true).pipe(
      Effect.as({
        tokens: prose`Find the number of permutations of ${3} items from ${6}.`,
        answer: Answer.Decimal({ value: '120' }),
      }),
    )
  }
  const factors = Array.makeBy(r, i => n - i).join(' × ')
  return {
    tokens: prose`From ${n} distinct ${text(scenario.pool)}, ${r} are chosen for ${text(scenario.task)}. How many ordered arrangements (P(${n}, ${r})) are possible?`,
    answer: Answer.Decimal({ value: `${answer}` }),
    hint: `Order matters, so use permutations: nPr = n! ÷ (n − r)!.`,
    steps: [
      `P(${n}, ${r}) = ${n}! ÷ (${n} − ${r})! = ${n}! ÷ ${n - r}!`,
      `= ${factors} = ${answer}`,
    ],
  }
})

const COMBINATION_SCENARIOS: ReadonlyArray<
  Readonly<{ pool: string; group: string }>
> = [
  { pool: 'students', group: 'a project team' },
  { pool: 'players', group: 'a starting squad' },
  { pool: 'books', group: 'a holiday reading pack' },
  { pool: 'toppings', group: 'a pizza' },
  { pool: 'candidates', group: 'a short-list' },
]

const combinationsLevel: Generator = Effect.gen(function* () {
  const n = yield* int(5, 13)
  const r = yield* int(2, Math.min(4, n - 2))
  const answer = nCr(n, r)
  yield* skipWhen(answer > 1500)
  const scenarioIndex = yield* int(0, COMBINATION_SCENARIOS.length - 1)
  const scenario =
    COMBINATION_SCENARIOS[scenarioIndex] ?? COMBINATION_SCENARIOS[0]
  if (scenario === undefined) {
    return yield* skipWhen(true).pipe(
      Effect.as({
        tokens: prose`Find C(${6}, ${2}).`,
        answer: Answer.Decimal({ value: '15' }),
      }),
    )
  }
  const numerator = nPr(n, r)
  const denom = factorial(r)
  return {
    tokens: prose`From ${n} ${text(scenario.pool)}, ${r} are chosen for ${text(scenario.group)} where order does not matter. How many combinations (C(${n}, ${r})) are possible?`,
    answer: Answer.Decimal({ value: `${answer}` }),
    hint: `Order does not matter, so use combinations: nCr = n! ÷ (r! × (n − r)!).`,
    steps: [
      `C(${n}, ${r}) = P(${n}, ${r}) ÷ ${r}! = ${numerator} ÷ ${denom}`,
      `= ${answer}`,
    ],
  }
})

export const combinatoricsTopic: Topic = {
  id: 'combinatorics',
  strand: 'Statistics and probability',
  subStrand: PROBABILITY,
  title: 'Combinatorics (nPr & nCr)',
  sample: prose`From ${7} students, ${3} are chosen for a team where order does not matter. Find C(${7}, ${3}).`,
  levels: [
    {
      description: 'Easy: counting principle and factorials (n!)',
      generate: countingPrincipleLevel,
    },
    {
      description: 'Medium: ordered arrangements and permutations (nPr)',
      generate: permutationsLevel,
    },
    {
      description: 'Hard: unordered selections and combinations (nCr)',
      generate: combinationsLevel,
    },
  ],
}

// TWO-WAY TABLES & CONDITIONAL PROBABILITY

const TWO_WAY_THEMES: ReadonlyArray<
  Readonly<{
    subject: string
    rows: readonly [string, string]
    cols: readonly [string, string]
  }>
> = [
  { subject: 'students', rows: ['Year 9', 'Year 10'], cols: ['Bus', 'Walk'] },
  { subject: 'customers', rows: ['Morning', 'Afternoon'], cols: ['Coffee', 'Tea'] },
  { subject: 'members', rows: ['Junior', 'Senior'], cols: ['Music', 'Sport'] },
  { subject: 'readers', rows: ['Fiction', 'Non-fiction'], cols: ['Print', 'Digital'] },
  { subject: 'commuters', rows: ['Weekday', 'Weekend'], cols: ['Train', 'Cycle'] },
]

const DEFAULT_TWO_WAY_THEME: Readonly<{
  subject: string
  rows: readonly [string, string]
  cols: readonly [string, string]
}> = { subject: 'students', rows: ['Year 9', 'Year 10'], cols: ['Bus', 'Walk'] }

const drawTwoWayTable = Effect.gen(function* () {
  const themeIndex = yield* int(0, TWO_WAY_THEMES.length - 1)
  const theme = TWO_WAY_THEMES[themeIndex] ?? DEFAULT_TWO_WAY_THEME
  const a = yield* int(3, 16)
  const b = yield* int(3, 16)
  const c = yield* int(3, 16)
  const d = yield* int(3, 16)
  yield* skipWhen(a === b && c === d)
  const row1 = a + b
  const row2 = c + d
  const col1 = a + c
  const col2 = b + d
  const total = row1 + row2
  const tableToken = table([
    [cell(''), cell(theme.cols[0]), cell(theme.cols[1]), cell('Total')],
    [cell(theme.rows[0]), cell(a), cell(b), cell(row1)],
    [cell(theme.rows[1]), cell(c), cell(d), cell(row2)],
    [cell('Total'), cell(col1), cell(col2), cell(total)],
  ])
  return { theme, a, b, c, d, row1, row2, col1, col2, total, tableToken }
})

const twoWayEasyLevel: Generator = Effect.gen(function* () {
  const { theme, a, b, d, row1, col2, total, tableToken } =
    yield* drawTwoWayTable
  const mode = yield* int(0, 3)
  if (mode === 0) {
    const simplified = Rational.make(a, total)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. One person is chosen at random. Find P(${text(theme.rows[0])} and ${text(theme.cols[0])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: 'Read the single cell where the row and column intersect, then divide by the grand total.',
      steps: [
        `Cell (${theme.rows[0]}, ${theme.cols[0]}) = ${a}; grand total = ${total}`,
        `P = ${a}/${total} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  if (mode === 1) {
    const simplified = Rational.make(d, total)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. One person is chosen at random. Find P(${text(theme.rows[1])} and ${text(theme.cols[1])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: 'Find the intersection cell for both categories and divide by the grand total.',
      steps: [
        `Cell (${theme.rows[1]}, ${theme.cols[1]}) = ${d}; grand total = ${total}`,
        `P = ${d}/${total} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  if (mode === 2) {
    const simplified = Rational.make(row1, total)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. One person is chosen at random. Find P(${text(theme.rows[0])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: `Divide the ${theme.rows[0]} row total by the grand total.`,
      steps: [
        `${theme.rows[0]} total = ${a} + ${b} = ${row1}; grand total = ${total}`,
        `P(${theme.rows[0]}) = ${row1}/${total} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  const simplified = Rational.make(col2, total)
  return {
    tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. One person is chosen at random. Find P(${text(theme.cols[1])}) in simplest form. ${tableToken}`,
    answer: fractionAnswer(simplified, 'simplest'),
    hint: `Divide the ${theme.cols[1]} column total by the grand total.`,
    steps: [
      `${theme.cols[1]} total = ${b} + ${d} = ${col2}; grand total = ${total}`,
      `P(${theme.cols[1]}) = ${col2}/${total} = ${simplified.n}/${simplified.d}`,
    ],
  }
})

const twoWayMediumLevel: Generator = Effect.gen(function* () {
  const { theme, a, b, c, d, row1, col1, total, tableToken } =
    yield* drawTwoWayTable
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const fav = a + b + c
    const simplified = Rational.make(fav, total)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. One person is chosen at random. Find P(${text(theme.rows[0])} or ${text(theme.cols[0])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: 'Use P(A or B) = P(A) + P(B) − P(A and B) so the overlap cell is not counted twice.',
      steps: [
        `Count in ${theme.rows[0]} or ${theme.cols[0]} = ${row1} + ${col1} − ${a} = ${fav}`,
        `P = ${fav}/${total} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  const fav = total - a
  const simplified = Rational.make(fav, total)
  return {
    tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. One person is chosen at random. Find P(not both ${text(theme.rows[0])} and ${text(theme.cols[0])}) in simplest form. ${tableToken}`,
    answer: fractionAnswer(simplified, 'simplest'),
    hint: 'Subtract the overlap cell from the grand total, then simplify the fraction.',
    steps: [
      `Favourable outcomes = ${total} − ${a} = ${fav} (or ${b} + ${c} + ${d})`,
      `P = ${fav}/${total} = ${simplified.n}/${simplified.d}`,
    ],
  }
})

const twoWayHardLevel: Generator = Effect.gen(function* () {
  const { theme, a, c, d, row1, row2, col1, col2, total, tableToken } =
    yield* drawTwoWayTable
  const mode = yield* int(0, 3)
  if (mode === 0) {
    const simplified = Rational.make(a, row1)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. Given that a person is in ${text(theme.rows[0])}, find the conditional probability P(${text(theme.cols[0])} | ${text(theme.rows[0])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: `Restrict the sample space to the ${theme.rows[0]} row only: divide the cell by the ${theme.rows[0]} row total.`,
      steps: [
        `Conditioned on ${theme.rows[0]}: new denominator is row total ${row1}`,
        `P(${theme.cols[0]} | ${theme.rows[0]}) = ${a}/${row1} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  if (mode === 1) {
    const simplified = Rational.make(c, row2)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. Given that a person is in ${text(theme.rows[1])}, find P(${text(theme.cols[0])} | ${text(theme.rows[1])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: `Use the ${theme.rows[1]} row total as the denominator.`,
      steps: [
        `Conditioned on ${theme.rows[1]}: new denominator is row total ${row2}`,
        `P(${theme.cols[0]} | ${theme.rows[1]}) = ${c}/${row2} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  if (mode === 2) {
    const simplified = Rational.make(a, col1)
    return {
      tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. Given that a person chose ${text(theme.cols[0])}, find P(${text(theme.rows[0])} | ${text(theme.cols[0])}) in simplest form. ${tableToken}`,
      answer: fractionAnswer(simplified, 'simplest'),
      hint: `Restrict the sample space to the ${theme.cols[0]} column total.`,
      steps: [
        `Conditioned on ${theme.cols[0]}: new denominator is column total ${col1}`,
        `P(${theme.rows[0]} | ${theme.cols[0]}) = ${a}/${col1} = ${simplified.n}/${simplified.d}`,
      ],
    }
  }
  const simplified = Rational.make(d, col2)
  return {
    tokens: prose`The two-way table surveys ${total} ${text(theme.subject)}. Given that a person chose ${text(theme.cols[1])}, find P(${text(theme.rows[1])} | ${text(theme.cols[1])}) in simplest form. ${tableToken}`,
    answer: fractionAnswer(simplified, 'simplest'),
    hint: `Restrict the sample space to the ${theme.cols[1]} column total.`,
    steps: [
      `Conditioned on ${theme.cols[1]}: new denominator is column total ${col2}`,
      `P(${theme.rows[1]} | ${theme.cols[1]}) = ${d}/${col2} = ${simplified.n}/${simplified.d}`,
    ],
  }
})

export const conditionalProbabilityTopic: Topic = {
  id: 'conditional-probability',
  strand: 'Statistics and probability',
  subStrand: PROBABILITY,
  title: 'Two-way tables & conditional probability',
  sample: prose`Using the two-way table, find P(Bus | Year 9) in simplest form. ${table([
    [cell(''), cell('Bus'), cell('Walk'), cell('Total')],
    [cell('Year 9'), cell(12), cell(8), cell(20)],
    [cell('Year 10'), cell(9), cell(11), cell(20)],
    [cell('Total'), cell(21), cell(19), cell(40)],
  ])}`,
  levels: [
    {
      description: 'Easy: read marginal and joint probabilities from a two-way table',
      generate: twoWayEasyLevel,
    },
    {
      description: 'Medium: union P(A or B) and complement probabilities from a table',
      generate: twoWayMediumLevel,
    },
    {
      description: 'Hard: conditional probability P(A | B) from a two-way table',
      generate: twoWayHardLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  meanTopic,
  medianModeRangeTopic,
  standardDeviationTopic,
  basicProbabilityTopic,
  combinatoricsTopic,
  conditionalProbabilityTopic,
]

