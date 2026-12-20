import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import { Answer, prose, text } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Factors, multiples, primes, powers, roots'

const gcd = (x: number, y: number): number => {
  let a = Math.abs(x)
  let b = Math.abs(y)
  while (b !== 0) {
    const next = a % b
    a = b
    b = next
  }
  return a
}

const lcm = (x: number, y: number): number => (x / gcd(x, y)) * y

const hcfSmallLevel: Generator = Effect.gen(function* () {
  const g = yield* pick([2, 3, 4, 5, 6, 8, 9, 10, 12] as const)
  const m = yield* int(2, 11)
  const n = yield* int(2, 11)
  yield* skipWhen(m === n || gcd(m, n) !== 1 || g * Math.max(m, n) > 48)
  const a = g * m
  const b = g * n

  return {
    tokens: prose`Find the HCF of ${a} and ${b}.`,
    answer: Answer.Decimal({ value: `${g}` }),
    hint: `List the factors of ${a} and ${b} and find the greatest factor they share.`,
    steps: [
      `${a} = ${g} × ${m} and ${b} = ${g} × ${n}`,
      `${m} and ${n} share no common factor greater than 1, so HCF(${a}, ${b}) = ${g}.`,
    ],
  }
})

const lcmSmallLevel: Generator = Effect.gen(function* () {
  const a = yield* int(3, 15)
  const b = yield* int(3, 15)
  yield* skipWhen(a === b || a % b === 0 || b % a === 0)
  const multiple = lcm(a, b)
  yield* skipWhen(multiple > 120)

  return {
    tokens: prose`Find the LCM of ${a} and ${b}.`,
    answer: Answer.Decimal({ value: `${multiple}` }),
    hint: `List multiples of the larger number (${Math.max(a, b)}) until you reach one divisible by ${Math.min(a, b)}.`,
    steps: [
      `HCF(${a}, ${b}) = ${gcd(a, b)}`,
      `LCM(${a}, ${b}) = (${a} × ${b}) ÷ ${gcd(a, b)} = ${multiple}`,
    ],
  }
})

const mixedHcfLcmLevel: Generator = Effect.gen(function* () {
  const askHcf = (yield* int(0, 1)) === 0
  if (askHcf) {
    const g = yield* pick([3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18] as const)
    const m = yield* int(2, 10)
    const n = yield* int(2, 10)
    yield* skipWhen(m === n || gcd(m, n) !== 1 || g * Math.max(m, n) > 96)
    const a = g * m
    const b = g * n
    return {
      tokens: prose`Find the HCF of ${a} and ${b}.`,
      answer: Answer.Decimal({ value: `${g}` }),
      hint: `Divide ${a} and ${b} by shared factors until no common factor greater than 1 remains.`,
      steps: [
        `${a} = ${g} × ${m} and ${b} = ${g} × ${n}`,
        `HCF(${a}, ${b}) = ${g}`,
      ],
    }
  }

  const a = yield* int(6, 24)
  const b = yield* int(6, 24)
  yield* skipWhen(a === b || a % b === 0 || b % a === 0)
  const multiple = lcm(a, b)
  yield* skipWhen(multiple > 240)
  const factor = gcd(a, b)

  return {
    tokens: prose`Find the LCM of ${a} and ${b}.`,
    answer: Answer.Decimal({ value: `${multiple}` }),
    hint: 'Use the relationship LCM(a, b) = (a × b) ÷ HCF(a, b), or list multiples of the larger number.',
    steps: [
      `HCF(${a}, ${b}) = ${factor}`,
      `LCM(${a}, ${b}) = (${a} × ${b}) ÷ ${factor} = ${multiple}`,
    ],
  }
})

type PackScenario = Readonly<{
  itemA: string
  itemB: string
  container: string
}>

const PACK_SCENARIOS: readonly [PackScenario, ...ReadonlyArray<PackScenario>] =
  [
    { itemA: 'pencils', itemB: 'erasers', container: 'stationery packs' },
    { itemA: 'apples', itemB: 'oranges', container: 'fruit bags' },
    { itemA: 'red beads', itemB: 'blue beads', container: 'bracelets' },
    { itemA: 'stickers', itemB: 'bookmarks', container: 'gift bags' },
  ]

type CycleScenario = Readonly<{
  aName: string
  bName: string
  verb: string
  unit: string
  together: string
}>

const CYCLE_SCENARIOS: readonly [
  CycleScenario,
  ...ReadonlyArray<CycleScenario>,
] = [
  {
    aName: 'Bus A',
    bName: 'Bus B',
    verb: 'departs',
    unit: 'minutes',
    together: 'depart together',
  },
  {
    aName: 'Light A',
    bName: 'Light B',
    verb: 'flashes',
    unit: 'seconds',
    together: 'flash together',
  },
  {
    aName: 'Bell A',
    bName: 'Bell B',
    verb: 'rings',
    unit: 'minutes',
    together: 'ring together',
  },
  {
    aName: 'Train A',
    bName: 'Train B',
    verb: 'arrives',
    unit: 'minutes',
    together: 'arrive together',
  },
]

const hcfLcmWordProblemsLevel: Generator = Effect.gen(function* () {
  const isHcf = (yield* int(0, 1)) === 0
  if (isHcf) {
    const g = yield* pick([3, 4, 5, 6, 8, 9, 10, 12] as const)
    const m = yield* int(2, 8)
    const n = yield* int(2, 8)
    yield* skipWhen(m === n || gcd(m, n) !== 1 || g * Math.max(m, n) > 72)
    const a = g * m
    const b = g * n
    const scenario = yield* pick(PACK_SCENARIOS)

    return {
      tokens: prose`A teacher splits ${a} ${text(scenario.itemA)} and ${b} ${text(scenario.itemB)} into identical ${text(scenario.container)} with none left over. What is the greatest number of ${text(scenario.container)} possible?`,
      answer: Answer.Decimal({ value: `${g}` }),
      hint: 'Splitting two amounts into the greatest number of identical groups uses the HCF.',
      steps: [
        `Find HCF(${a}, ${b}) because each pack must share the same divisor with no remainder.`,
        `${a} = ${g} × ${m} and ${b} = ${g} × ${n}, so at most ${g} ${scenario.container} can be made.`,
      ],
    }
  }

  const a = yield* int(4, 16)
  const b = yield* int(4, 16)
  yield* skipWhen(a === b || a % b === 0 || b % a === 0)
  const multiple = lcm(a, b)
  yield* skipWhen(multiple > 120)
  const scenario = yield* pick(CYCLE_SCENARIOS)

  return {
    tokens: prose`${text(scenario.aName)} ${text(scenario.verb)} every ${a} ${text(scenario.unit)} and ${text(scenario.bName)} ${text(scenario.verb)} every ${b} ${text(scenario.unit)}. If both happen now, after how many ${text(scenario.unit)} will they next ${text(scenario.together)}?`,
    answer: Answer.Decimal({ value: `${multiple}` }),
    hint: 'Finding when two repeating cycles line up again uses the LCM.',
    steps: [
      `Find LCM(${a}, ${b}) to see when both cycles coincide.`,
      `LCM(${a}, ${b}) = (${a} × ${b}) ÷ ${gcd(a, b)} = ${multiple} ${scenario.unit}.`,
    ],
  }
})

export const hcfAndLcm: Topic = {
  id: 'hcf-and-lcm',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'HCF (GCF) & LCM',
  sample: prose`Find the HCF of ${24} and ${36}.`,
  levels: [
    {
      description: 'Highest common factor (HCF) of pairs up to 48',
      generate: hcfSmallLevel,
    },
    {
      description: 'Lowest common multiple (LCM) of small numbers',
      generate: lcmSmallLevel,
    },
    {
      description: 'Mixed HCF and LCM of larger pairs',
      generate: mixedHcfLcmLevel,
    },
    {
      description: 'HCF and LCM word problems (equal packs & repeating cycles)',
      generate: hcfLcmWordProblemsLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [hcfAndLcm]
