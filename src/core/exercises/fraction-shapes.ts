import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import { Answer, frac, fractionAnswer, fractionShape, prose } from '../problem'
import * as Rational from '../rational'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Fractions'
const SHAPE_KINDS = ['Bar', 'Circle'] as const

const basicShadedLevel: Generator = Effect.gen(function* () {
  const kind = yield* pick(SHAPE_KINDS)
  const parts = yield* pick([2, 3, 4, 5, 6, 7, 8, 9, 10] as const)
  const shaded = yield* int(1, parts - 1)
  yield* skipWhen(Rational.gcd(shaded, parts) !== 1)
  return {
    tokens: prose`What fraction of the shape is shaded? ${fractionShape({ kind, parts, shaded })}`,
    answer: fractionAnswer(Rational.make(shaded, parts), 'improper'),
    hint: 'Count the shaded parts for the numerator (top) and all equal parts for the denominator (bottom).',
    steps: [
      `Shaded parts = ${shaded}`,
      `Total equal parts = ${parts}`,
      `Fraction shaded = ${shaded}/${parts}`,
    ],
  }
})

const shadedOrUnshadedLevel: Generator = Effect.gen(function* () {
  const kind = yield* pick(SHAPE_KINDS)
  const parts = yield* pick([5, 6, 7, 8, 9, 10, 12] as const)
  const shaded = yield* int(1, parts - 1)
  const askUnshaded = (yield* int(0, 1)) === 1
  const target = askUnshaded ? parts - shaded : shaded
  yield* skipWhen(Rational.gcd(target, parts) !== 1)
  return {
    tokens: askUnshaded
      ? prose`What fraction of the shape is NOT shaded? ${fractionShape({ kind, parts, shaded })}`
      : prose`What fraction of the shape is shaded? ${fractionShape({ kind, parts, shaded })}`,
    answer: fractionAnswer(Rational.make(target, parts), 'improper'),
    hint: askUnshaded
      ? `Count the unshaded parts (${parts} − ${shaded}) over the ${parts} equal parts.`
      : `Count the shaded parts over all ${parts} equal parts.`,
    steps: askUnshaded
      ? [
          `Total equal parts = ${parts}; shaded = ${shaded}`,
          `Unshaded parts = ${parts} − ${shaded} = ${target}`,
          `Fraction unshaded = ${target}/${parts}`,
        ]
      : [
          `Shaded parts = ${shaded}; total equal parts = ${parts}`,
          `Fraction shaded = ${shaded}/${parts}`,
        ],
  }
})

const simplestShadedLevel: Generator = Effect.gen(function* () {
  const kind = yield* pick(SHAPE_KINDS)
  const parts = yield* pick([4, 6, 8, 9, 10, 12, 14, 15, 16] as const)
  const shaded = yield* int(2, parts - 2)
  const askUnshaded = (yield* int(0, 1)) === 1
  const target = askUnshaded ? parts - shaded : shaded
  const factor = Rational.gcd(target, parts)
  yield* skipWhen(factor <= 1)
  const simplified = Rational.make(target, parts)

  return {
    tokens: askUnshaded
      ? prose`What fraction of the shape is NOT shaded? Give your answer in simplest form. ${fractionShape({ kind, parts, shaded })}`
      : prose`What fraction of the shape is shaded? Give your answer in simplest form. ${fractionShape({ kind, parts, shaded })}`,
    answer: fractionAnswer(simplified, 'improper'),
    hint: `Write ${target}/${parts} first, then divide top and bottom by their common factor ${factor}.`,
    steps: [
      `Count from diagram: ${target} out of ${parts} equal parts (${target}/${parts})`,
      `Divide numerator and denominator by ${factor}: ${simplified.n}/${simplified.d}`,
    ],
  }
})

const fractionOfQuantityLevel: Generator = Effect.gen(function* () {
  const d = yield* int(2, 12)
  const n = yield* int(1, d - 1)
  yield* skipWhen(Rational.gcd(n, d) !== 1)
  const unitValue = yield* int(2, 14)
  const whole = d * unitValue
  const result = n * unitValue

  return {
    tokens: prose`Find ${frac(n, d)} of ${whole}.`,
    answer: Answer.Decimal({ value: `${result}` }),
    hint: `Divide ${whole} by the denominator ${d} first, then multiply by the numerator ${n}.`,
    steps: [
      `Find 1/${d} of ${whole}: ${whole} ÷ ${d} = ${unitValue}`,
      n === 1
        ? `Answer = ${result}`
        : `Multiply by ${n}: ${unitValue} × ${n} = ${result}`,
    ],
  }
})

export const fractionsOfShapes: Topic = {
  id: 'fractions-of-shapes',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Fractions of shapes & quantities',
  sample: prose`What fraction of the shape is shaded? ${fractionShape({ kind: 'Circle', parts: 4, shaded: 3 })}`,
  levels: [
    {
      description: 'Read shaded fractions from bars and circles (halves to eighths)',
      generate: basicShadedLevel,
    },
    {
      description: 'Shaded and unshaded fractions of shapes up to twelfths',
      generate: shadedOrUnshadedLevel,
    },
    {
      description: 'Write the shaded or unshaded fraction in simplest form',
      generate: simplestShadedLevel,
    },
    {
      description: 'Find a fraction of a whole-number quantity (e.g., 3/5 of 35)',
      generate: fractionOfQuantityLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [fractionsOfShapes]
