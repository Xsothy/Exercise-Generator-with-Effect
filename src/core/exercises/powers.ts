import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  MINUS,
  type Problem,
  type Token,
  op,
  power,
  root,
} from '../problem'
import type { Topic } from '../topic'

type Range = readonly [min: number, max: number]

/** A term as printed in the question, together with its value. */
type Term = Readonly<{ token: Token; value: number }>

const squared = (n: number): Term => ({
  token: power(`${n}`, '2'),
  value: n * n,
})

const cubed = (n: number): Term => ({
  token: power(`${n}`, '3'),
  value: n * n * n,
})

const squareRoot = (n: number): Term => ({
  token: root(2, `${n * n}`),
  value: n,
})

const cubeRoot = (n: number): Term => ({
  token: root(3, `${n * n * n}`),
  value: n,
})

/** How a term is made from the number it is built on, such as `squared`. */
type TermOf = (n: number) => Term

const single = (term: Term): Problem => ({
  tokens: [term.token],
  answer: Answer.Decimal({ value: `${term.value}` }),
})

/** One term, of one of `kinds`, built on a number from `range`. */
const singleLevel = (
  kinds: Array.NonEmptyReadonlyArray<Readonly<{ of: TermOf; range: Range }>>,
): Generator =>
  Effect.gen(function* () {
    const { of, range } = yield* pick(kinds)
    return single(of(yield* int(range[0], range[1])))
  })

const SQUARE_BASES: Range = [2, 40]
/** Cubes stay small enough to work out by hand. */
const CUBE_BASES: Range = [2, 20]

/** A negative number in brackets, raised to the power 2 or 3. */
const negativePower: Generator = Effect.gen(function* () {
  const n = yield* int(2, 20)
  const exponent = yield* pick([2, 3] as const)
  return {
    tokens: [power(`(${MINUS}${n})`, `${exponent}`)],
    answer: Answer.Decimal({ value: `${(-n) ** exponent}` }),
  }
})

const TERMS: Array.NonEmptyReadonlyArray<TermOf> = [
  squared,
  cubed,
  squareRoot,
  cubeRoot,
]

const OPERATIONS = {
  '+': (a: number, b: number) => a + b,
  '−': (a: number, b: number) => a - b,
} as const

/** Two terms of any kind, added or subtracted, with small numbers so the
 *  work is in reading the notation. */
const combined: Generator = Effect.gen(function* () {
  const a = (yield* pick(TERMS))(yield* int(2, 12))
  const b = (yield* pick(TERMS))(yield* int(2, 12))
  const symbol = yield* pick(['+', '−'] as const)
  const value = OPERATIONS[symbol](a.value, b.value)
  yield* skipWhen(value < 0)
  return {
    tokens: [a.token, op(symbol), b.token],
    answer: Answer.Decimal({ value: `${value}` }),
  }
})

const fourthPower = (n: number): Term => ({
  token: power(`${n}`, '4'),
  value: n ** 4,
})

const fourthRoot = (n: number): Term => ({
  token: root(4, `${n ** 4}`),
  value: n,
})

const powerOfTwo: Generator<Term> = Effect.map(int(4, 10), exponent => ({
  token: power('2', `${exponent}`),
  value: 2 ** exponent,
}))

const HIGHER_KINDS: Array.NonEmptyReadonlyArray<
  'FourthPower' | 'FourthRoot' | 'PowerOfTwo' | 'Combo'
> = ['FourthPower', 'FourthRoot', 'PowerOfTwo', 'Combo']

/** Higher powers (fourth powers and powers of 2) and fourth roots, standalone
 *  or combined in sums and differences. */
const higherPowersAndRoots: Generator = Effect.gen(function* () {
  const kind = yield* pick(HIGHER_KINDS)
  if (kind === 'FourthPower') {
    return single(fourthPower(yield* int(2, 10)))
  }
  if (kind === 'FourthRoot') {
    return single(fourthRoot(yield* int(2, 10)))
  }
  if (kind === 'PowerOfTwo') {
    return single(yield* powerOfTwo)
  }
  const left = yield* pick([
    fourthRoot(yield* int(2, 8)),
    fourthPower(yield* int(2, 5)),
    yield* powerOfTwo,
  ])
  const right = (yield* pick(TERMS))(yield* int(2, 10))
  const symbol = yield* pick(['+', '−'] as const)
  const value = OPERATIONS[symbol](left.value, right.value)
  yield* skipWhen(value < 0)
  return {
    tokens: [left.token, op(symbol), right.token],
    answer: Answer.Decimal({ value: `${value}` }),
  }
})

export const squaresCubesRoots: Topic = {
  id: 'squares-cubes-roots',
  strand: 'Number',
  subStrand: 'Factors, multiples, primes, powers, roots',
  title: 'Squares, cubes and square roots',
  sample: [power('7', '2')],
  levels: [
    {
      description: 'Square a whole number (e.g., 7²)',
      generate: singleLevel([{ of: squared, range: SQUARE_BASES }]),
    },
    {
      description: 'Find the square root of a square number (e.g., √81)',
      generate: singleLevel([{ of: squareRoot, range: SQUARE_BASES }]),
    },
    {
      description: 'Cube a whole number, among squares (e.g., 4³)',
      generate: singleLevel([
        { of: cubed, range: CUBE_BASES },
        { of: squared, range: CUBE_BASES },
      ]),
    },
    {
      description: 'Find a cube root, among square roots (e.g., ∛125)',
      generate: singleLevel([
        { of: cubeRoot, range: CUBE_BASES },
        { of: squareRoot, range: CUBE_BASES },
      ]),
    },
    {
      description: 'Square or cube a negative number (e.g., (−4)³)',
      generate: negativePower,
    },
    {
      description: 'Combine squares, cubes and roots (e.g., √144 + 2³)',
      generate: combined,
    },
    {
      description: 'Evaluate fourth powers, fourth roots and powers of 2 (e.g., ∜81 + 2⁵)',
      generate: higherPowersAndRoots,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [squaresCubesRoots]
