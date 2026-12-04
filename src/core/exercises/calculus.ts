import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  MINUS,
  integral,
  num,
  op,
  power,
  prose,
  signed,
  variable,
} from '../problem'
import type { Topic } from '../topic'

const DIFF_SUB_STRAND = 'Limits and differentiation'
const INT_SUB_STRAND = 'Integration'

type SignOp = '+' | '−'
const SIGN_OPS: Array.NonEmptyReadonlyArray<SignOp> = ['+', MINUS]

const termWithCoeff = (coeff: number, exponent: number): string => {
  const prefix = coeff === 1 ? '' : `${coeff}`
  return exponent === 1 ? `${prefix}x` : `${prefix}x^${exponent}`
}

// DIFFERENTIATING POLYNOMIALS

const derivPowerRule: Generator = Effect.gen(function* () {
  const a = yield* int(2, 9)
  const n = yield* int(2, 4)
  const x = yield* int(1, 5)
  const derivCoeff = a * n
  const derivPower = n - 1
  const value = derivCoeff * x ** derivPower

  return {
    tokens: prose`Given ${variable('f(x)')} ${op('=')} ${num(a)}${power('x', `${n}`)}, find ${variable(`f′(${x})`)}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Apply the power rule: the derivative of axⁿ is n·a·xⁿ⁻¹.`,
    steps: [
      `Differentiate using the power rule: f′(x) = ${n} × ${a}x^${derivPower} = ${termWithCoeff(derivCoeff, derivPower)}`,
      `Substitute x = ${x}: f′(${x}) = ${derivCoeff} × ${x}${derivPower === 1 ? '' : `^${derivPower}`} = ${value}`,
    ],
  }
})

const derivQuadraticClean: Generator = Effect.gen(function* () {
  const a = yield* int(2, 7)
  const b = yield* int(2, 10)
  const c = yield* int(1, 14)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const x = yield* int(1, 6)

  const bSigned = s1 === '+' ? b : -b
  const value = 2 * a * x + bSigned

  return {
    tokens: prose`Given ${variable('f(x)')} ${op('=')} ${num(a)}${power('x', '2')} ${op(s1)} ${variable(`${b}x`)} ${op(s2)} ${c}, find ${variable(`f′(${x})`)}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Differentiate each term using the power rule; the constant term disappears.',
    steps: [
      `Differentiate term by term: f′(x) = ${2 * a}x ${s1} ${b}`,
      `Substitute x = ${x}: f′(${x}) = ${2 * a}(${x}) ${s1} ${b} = ${value}`,
    ],
  }
})

const derivCubic: Generator = Effect.gen(function* () {
  const a = yield* int(1, 4)
  const b = yield* int(2, 7)
  const c = yield* int(1, 9)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const x = yield* int(1, 4)

  const bSigned = s1 === '+' ? b : -b
  const cSigned = s2 === '+' ? c : -c
  const value = 3 * a * x * x + 2 * bSigned * x + cSigned

  const leadTokens =
    a === 1 ? [power('x', '3')] : [num(a), power('x', '3')]

  return {
    tokens: [
      ...prose`Given ${variable('y')} ${op('=')}`,
      ...leadTokens,
      op(s1),
      num(b),
      power('x', '2'),
      op(s2),
      variable(`${c}x`),
      ...prose`, find ${variable('dy/dx')} at ${variable('x')} ${op('=')} ${x}.`,
    ],
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Use d/dx(x³) = 3x², d/dx(x²) = 2x, and d/dx(x) = 1.',
    steps: [
      `dy/dx = ${3 * a}x² ${s1} ${2 * b}x ${s2} ${c}`,
      `At x = ${x}: ${3 * a}(${x}²) ${s1} ${2 * b}(${x}) ${s2} ${c} = ${value}`,
    ],
  }
})

const derivWithNegatives: Generator = Effect.gen(function* () {
  const a = yield* int(1, 3)
  const b = yield* int(2, 6)
  const c = yield* int(1, 9)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const x = -(yield* int(1, 3))

  const bSigned = s1 === '+' ? b : -b
  const cSigned = s2 === '+' ? c : -c
  const value = 4 * a * x * x * x + 2 * bSigned * x + cSigned

  const leadTokens =
    a === 1 ? [power('x', '4')] : [num(a), power('x', '4')]

  return {
    tokens: [
      ...prose`Given ${variable('f(x)')} ${op('=')}`,
      ...leadTokens,
      op(s1),
      num(b),
      power('x', '2'),
      op(s2),
      variable(`${c}x`),
      ...prose`, find ${variable(`f′(${signed(x)})`)}.`,
    ],
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Differentiate first, then substitute the negative value carefully (an odd power of a negative is negative).',
    steps: [
      `f′(x) = ${4 * a}x³ ${s1} ${2 * b}x ${s2} ${c}`,
      `At x = ${signed(x)}: ${4 * a}(${signed(x)}³) ${s1} ${2 * b}(${signed(x)}) ${s2} ${c} = ${signed(value)}`,
    ],
  }
})

export const derivatives: Topic = {
  id: 'derivatives',
  strand: 'Calculus',
  subStrand: DIFF_SUB_STRAND,
  title: 'Differentiating polynomials',
  sample: prose`Given ${variable('f(x)')} ${op('=')} ${num(3)}${power('x', '2')} ${op('+')} ${variable('4x')}, find ${variable('f′(2)')}.`,
  levels: [
    {
      description: 'Power rule on a single term (e.g., f(x) = 3x², find f′(4))',
      generate: derivPowerRule,
    },
    {
      description: 'Derivative of a quadratic polynomial at a point',
      generate: derivQuadraticClean,
    },
    {
      description: 'Derivative of a cubic polynomial using dy/dx notation',
      generate: derivCubic,
    },
    {
      description: 'Higher-degree polynomials evaluated at negative x',
      generate: derivWithNegatives,
    },
  ],
}

// DEFINITE INTEGRALS

const integralLinearZero: Generator = Effect.gen(function* () {
  const a = yield* int(1, 6)
  const c = yield* int(1, 9)
  const upper = yield* int(1, 5)
  const sign = yield* pick(SIGN_OPS)
  const cSigned = sign === '+' ? c : -c
  const value = a * upper * upper + cSigned * upper

  return {
    tokens: [
      integral(0, upper),
      op('('),
      variable(`${2 * a}x`),
      op(sign),
      num(c),
      op(')'),
      variable('dx'),
    ],
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Find an antiderivative F(x), then compute F(${upper}) − F(0).`,
    steps: [
      `Antiderivative: F(x) = ${a === 1 ? '' : a}x² ${sign} ${c}x`,
      `Evaluate at upper limit ${upper}: F(${upper}) = ${a}(${upper}²) ${sign} ${c}(${upper}) = ${signed(value)}`,
      `Subtract F(0) = 0 to get ${signed(value)}`,
    ],
  }
})

const integralLinearBounds: Generator = Effect.gen(function* () {
  const a = yield* int(1, 5)
  const c = yield* int(1, 8)
  const lower = yield* int(1, 4)
  const upper = yield* int(lower + 1, lower + 4)
  const sign = yield* pick(SIGN_OPS)
  const cSigned = sign === '+' ? c : -c

  const F = (t: number) => a * t * t + cSigned * t
  const upperVal = F(upper)
  const lowerVal = F(lower)
  const value = upperVal - lowerVal

  return {
    tokens: [
      integral(lower, upper),
      op('('),
      variable(`${2 * a}x`),
      op(sign),
      num(c),
      op(')'),
      variable('dx'),
    ],
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Use the Fundamental Theorem of Calculus: F(${upper}) − F(${lower}).`,
    steps: [
      `Antiderivative: F(x) = ${a === 1 ? '' : a}x² ${sign} ${c}x`,
      `F(${upper}) = ${signed(upperVal)}, F(${lower}) = ${signed(lowerVal)}`,
      `F(${upper}) ${MINUS} F(${lower}) = ${signed(upperVal)} ${MINUS} (${signed(lowerVal)}) = ${signed(value)}`,
    ],
  }
})

const integralQuadraticZero: Generator = Effect.gen(function* () {
  const a = yield* int(1, 4)
  const b = yield* int(1, 6)
  const c = yield* int(1, 9)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const upper = yield* int(1, 4)

  const bSigned = s1 === '+' ? b : -b
  const cSigned = s2 === '+' ? c : -c
  const value = a * upper ** 3 + bSigned * upper ** 2 + cSigned * upper

  return {
    tokens: [
      integral(0, upper),
      op('('),
      num(3 * a),
      power('x', '2'),
      op(s1),
      variable(`${2 * b}x`),
      op(s2),
      num(c),
      op(')'),
      variable('dx'),
    ],
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Integrate term by term: ∫ 3ax² dx = ax³, ∫ 2bx dx = bx², ∫ c dx = cx.',
    steps: [
      `Antiderivative: F(x) = ${a === 1 ? '' : a}x³ ${s1} ${b === 1 ? '' : b}x² ${s2} ${c}x`,
      `Evaluate F(${upper}) ${MINUS} F(0) = ${signed(value)}`,
    ],
  }
})

const integralSignedBounds: Generator = Effect.gen(function* () {
  const a = yield* int(1, 3)
  const b = yield* int(1, 5)
  const lower = -(yield* int(1, 3))
  const upper = yield* int(1, 3)
  yield* skipWhen(lower === -upper && b === 0)
  const sign = yield* pick(SIGN_OPS)
  const bSigned = sign === '+' ? b : -b

  const F = (t: number) => a * t ** 3 + bSigned * t ** 2
  const upperVal = F(upper)
  const lowerVal = F(lower)
  const value = upperVal - lowerVal

  return {
    tokens: [
      integral(lower, upper),
      op('('),
      num(3 * a),
      power('x', '2'),
      op(sign),
      variable(`${2 * b}x`),
      op(')'),
      variable('dx'),
    ],
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Watch signs carefully when evaluating F(${signed(lower)}).`,
    steps: [
      `Antiderivative: F(x) = ${a === 1 ? '' : a}x³ ${sign} ${b === 1 ? '' : b}x²`,
      `F(${upper}) = ${signed(upperVal)}, F(${signed(lower)}) = ${signed(lowerVal)}`,
      `F(${upper}) ${MINUS} F(${signed(lower)}) = ${signed(value)}`,
    ],
  }
})

export const definiteIntegrals: Topic = {
  id: 'definite-integrals',
  strand: 'Calculus',
  subStrand: INT_SUB_STRAND,
  title: 'Definite integrals of polynomials',
  sample: [
    integral(0, 3),
    op('('),
    variable('2x'),
    op('+'),
    num(1),
    op(')'),
    variable('dx'),
  ],
  levels: [
    {
      description: 'Linear integrands from 0 to b (exact integer answers)',
      generate: integralLinearZero,
    },
    {
      description: 'Linear integrands with non-zero lower bounds',
      generate: integralLinearBounds,
    },
    {
      description: 'Quadratic integrands from 0 to b',
      generate: integralQuadraticZero,
    },
    {
      description: 'Quadratic integrands across negative and positive limits',
      generate: integralSignedBounds,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [derivatives, definiteIntegrals]
