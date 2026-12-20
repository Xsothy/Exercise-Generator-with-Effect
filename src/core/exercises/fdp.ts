import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import { Answer, formatDecimal, frac, fractionAnswer, prose, text } from '../problem'
import * as Rational from '../rational'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Percentages'

type Benchmark = Readonly<{
  n: number
  d: number
  pct: number
  dec: string
}>

const BENCHMARKS: readonly [Benchmark, ...ReadonlyArray<Benchmark>] = [
  { n: 1, d: 2, pct: 50, dec: '0.5' },
  { n: 1, d: 4, pct: 25, dec: '0.25' },
  { n: 3, d: 4, pct: 75, dec: '0.75' },
  { n: 1, d: 5, pct: 20, dec: '0.2' },
  { n: 2, d: 5, pct: 40, dec: '0.4' },
  { n: 3, d: 5, pct: 60, dec: '0.6' },
  { n: 4, d: 5, pct: 80, dec: '0.8' },
  { n: 1, d: 10, pct: 10, dec: '0.1' },
  { n: 3, d: 10, pct: 30, dec: '0.3' },
  { n: 7, d: 10, pct: 70, dec: '0.7' },
  { n: 9, d: 10, pct: 90, dec: '0.9' },
  { n: 1, d: 20, pct: 5, dec: '0.05' },
  { n: 3, d: 20, pct: 15, dec: '0.15' },
  { n: 7, d: 20, pct: 35, dec: '0.35' },
  { n: 9, d: 20, pct: 45, dec: '0.45' },
  { n: 11, d: 20, pct: 55, dec: '0.55' },
  { n: 13, d: 20, pct: 65, dec: '0.65' },
  { n: 17, d: 20, pct: 85, dec: '0.85' },
  { n: 19, d: 20, pct: 95, dec: '0.95' },
  { n: 1, d: 25, pct: 4, dec: '0.04' },
  { n: 3, d: 25, pct: 12, dec: '0.12' },
]

const benchmarkPercentLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const b = yield* pick(BENCHMARKS)
    return {
      tokens: prose`Write ${frac(b.n, b.d)} as a percentage (%).`,
      answer: Answer.Decimal({ value: `${b.pct}` }),
      hint: `Scale the fraction so the denominator is 100 (or divide ${b.n} ÷ ${b.d} and multiply by 100).`,
      steps: [
        `${b.n}/${b.d} = ${b.pct}/100`,
        `As a percentage: ${b.pct}%`,
      ],
    }
  }

  const b = yield* pick(BENCHMARKS)
  return {
    tokens: prose`Write ${b.pct}% as a decimal.`,
    answer: Answer.Decimal({ value: b.dec }),
    hint: 'Divide the percentage by 100 (shift the decimal point two places left).',
    steps: [`${b.pct}% = ${b.pct} ÷ 100 = ${b.dec}`],
  }
})

const fracToDecimalLevel: Generator = Effect.gen(function* () {
  const d = yield* pick([2, 4, 5, 8, 10, 20, 25, 50] as const)
  const n = yield* int(1, d - 1)
  yield* skipWhen(Rational.gcd(n, d) !== 1)
  const scale = d === 8 ? 3 : 2
  const scaled = Math.round((n * 10 ** scale) / d)
  const decText = formatDecimal(scaled, scale)

  return {
    tokens: prose`Convert ${frac(n, d)} to a decimal.`,
    answer: Answer.Decimal({ value: decText }),
    hint: `Divide the numerator (${n}) by the denominator (${d}), or scale to tenths, hundredths, or thousandths.`,
    steps: [`${n} ÷ ${d} = ${decText}`],
  }
})

const decimalToFractionLevel: Generator = Effect.gen(function* () {
  const isTenths = (yield* int(0, 1)) === 0
  if (isTenths) {
    const t = yield* int(1, 9)
    yield* skipWhen(t === 5)
    const dec = formatDecimal(t, 1)
    const simplified = Rational.make(t, 10)
    return {
      tokens: prose`Write ${text(dec)} as a fraction in simplest form.`,
      answer: fractionAnswer(simplified, 'improper'),
      hint: `Write ${dec} as ${t}/10, then divide top and bottom by their highest common factor.`,
      steps: [
        `${dec} = ${t}/10`,
        simplified.d === 10
          ? `Already in simplest form: ${simplified.n}/${simplified.d}`
          : `Simplify: ${simplified.n}/${simplified.d}`,
      ],
    }
  }

  const h = yield* int(2, 98)
  yield* skipWhen(h % 10 === 0)
  const dec = formatDecimal(h, 2)
  const simplified = Rational.make(h, 100)
  const factor = Rational.gcd(h, 100)
  return {
    tokens: prose`Write ${text(dec)} as a fraction in simplest form.`,
    answer: fractionAnswer(simplified, 'improper'),
    hint: `Put the digits over 100 (${h}/100), then divide top and bottom by ${factor}.`,
    steps: [
      `${dec} = ${h}/100`,
      factor === 1
        ? `Already in simplest form: ${simplified.n}/${simplified.d}`
        : `Divide by ${factor}: ${simplified.n}/${simplified.d}`,
    ],
  }
})

const mixedFdpLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 2)
  if (mode === 0) {
    const pct = yield* int(2, 98)
    yield* skipWhen(pct % 10 === 0)
    const simplified = Rational.make(pct, 100)
    return {
      tokens: prose`Write ${pct}% as a fraction in simplest form.`,
      answer: fractionAnswer(simplified, 'improper'),
      hint: `Percent means "out of 100", so start with ${pct}/100 and simplify.`,
      steps: [
        `${pct}% = ${pct}/100`,
        `Simplest form: ${simplified.n}/${simplified.d}`,
      ],
    }
  }

  if (mode === 1) {
    const h = yield* int(3, 97)
    yield* skipWhen(h % 10 === 0)
    const dec = formatDecimal(h, 2)
    return {
      tokens: prose`Convert the decimal ${text(dec)} to a percentage (%).`,
      answer: Answer.Decimal({ value: `${h}` }),
      hint: 'Multiply by 100 (shift the decimal point two places right).',
      steps: [`${dec} × 100 = ${h}%`],
    }
  }

  const d = yield* pick([4, 5, 8, 20, 25, 50] as const)
  const n = yield* int(1, d - 1)
  yield* skipWhen(Rational.gcd(n, d) !== 1)
  const pctScaled = Math.round((n * 1000) / d)
  const pctText = formatDecimal(pctScaled, 1)
  return {
    tokens: prose`Convert ${frac(n, d)} to a percentage (%).`,
    answer: Answer.Decimal({ value: pctText }),
    hint: `Divide ${n} by ${d} to get a decimal, then multiply by 100.`,
    steps: [
      `${n} ÷ ${d} × 100 = ${pctText}%`,
    ],
  }
})

export const fractionDecimalPercent: Topic = {
  id: 'fraction-decimal-percent',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Fractions, decimals & percents',
  sample: prose`Write ${frac(3, 4)} as a percentage (%).`,
  levels: [
    {
      description: 'Common fraction and percent benchmarks (halves, quarters, fifths, tenths)',
      generate: benchmarkPercentLevel,
    },
    {
      description: 'Converting terminating fractions to decimals',
      generate: fracToDecimalLevel,
    },
    {
      description: 'Converting tenths and hundredths decimals to simplest fractions',
      generate: decimalToFractionLevel,
    },
    {
      description: 'Mixed percent, decimal, and fraction conversions',
      generate: mixedFdpLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [fractionDecimalPercent]
