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

// CHAIN RULE & PRODUCT RULE

const chainUnitCoeff: Generator = Effect.gen(function* () {
  const b = yield* int(1, 7)
  const sign = yield* pick(SIGN_OPS)
  const bSigned = sign === '+' ? b : -b
  const n = yield* int(2, 4)
  const x = yield* int(1, 5)
  const inner = x + bSigned
  yield* skipWhen(inner === 0 || Math.abs(inner) > 9)
  const value = n * inner ** (n - 1)
  return {
    tokens: prose`Given ${variable('f(x)')} ${op('=')} ${power(`(x ${sign} ${b})`, `${n}`)}, find ${variable(`f′(${x})`)}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Use the chain rule: d/dx[(u)^n] = n·(u)^(n−1)·u′.`,
    steps: [
      `f′(x) = ${n}(x ${sign} ${b})^${n - 1} × 1`,
      `Substitute x = ${x}: inner = ${signed(inner)}, f′(${x}) = ${n} × (${signed(inner)})^${n - 1} = ${signed(value)}`,
    ],
  }
})

const chainLinearInner: Generator = Effect.gen(function* () {
  const a = yield* int(2, 5)
  const b = yield* int(1, 6)
  const sign = yield* pick(SIGN_OPS)
  const bSigned = sign === '+' ? b : -b
  const n = yield* int(2, 3)
  const x = yield* int(1, 4)
  const inner = a * x + bSigned
  yield* skipWhen(inner === 0 || Math.abs(inner) > 12)
  const value = n * a * inner ** (n - 1)
  return {
    tokens: prose`Given ${variable('f(x)')} ${op('=')} ${power(`(${a}x ${sign} ${b})`, `${n}`)}, find ${variable(`f′(${x})`)}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Differentiate the outer power, keep (${a}x ${sign} ${b}) inside, then multiply by the inner derivative ${a}.`,
    steps: [
      `f′(x) = ${n}(${a}x ${sign} ${b})^${n - 1} × ${a} = ${n * a}(${a}x ${sign} ${b})^${n - 1}`,
      `At x = ${x}: inner = ${signed(inner)}, f′(${x}) = ${n * a} × (${signed(inner)})^${n - 1} = ${signed(value)}`,
    ],
  }
})

const productRuleMonic: Generator = Effect.gen(function* () {
  const a = yield* int(1, 7)
  const b = yield* int(1, 8)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const aSigned = s1 === '+' ? a : -a
  const bSigned = s2 === '+' ? b : -b
  const x = yield* int(1, 5)
  const u = x + aSigned
  const du = 1
  const v = x * x + bSigned
  const dv = 2 * x
  const value = du * v + u * dv
  return {
    tokens: prose`Given ${variable('f(x)')} ${op('=')} ${op('(')}${variable('x')} ${op(s1)} ${a}${op(')')}${op('(')}${power('x', '2')} ${op(s2)} ${b}${op(')')}, find ${variable(`f′(${x})`)}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Apply the product rule: (uv)′ = u′v + uv′.',
    steps: [
      `Let u = x ${s1} ${a} (u′ = 1) and v = x² ${s2} ${b} (v′ = 2x)`,
      `At x = ${x}: u = ${signed(u)}, v = ${signed(v)}, v′ = ${dv}`,
      `f′(${x}) = 1(${signed(v)}) + (${signed(u)})(${dv}) = ${signed(value)}`,
    ],
  }
})

const productRuleGeneral: Generator = Effect.gen(function* () {
  const a = yield* int(2, 5)
  const b = yield* int(1, 6)
  const c = yield* int(2, 4)
  const d = yield* int(1, 7)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const bSigned = s1 === '+' ? b : -b
  const dSigned = s2 === '+' ? d : -d
  const x = yield* int(1, 4)
  const u = a * x + bSigned
  const du = a
  const v = c * x * x + dSigned
  const dv = 2 * c * x
  const value = du * v + u * dv
  return {
    tokens: prose`Given ${variable('f(x)')} ${op('=')} ${op('(')}${variable(`${a}x`)} ${op(s1)} ${b}${op(')')}${op('(')}${num(c)}${power('x', '2')} ${op(s2)} ${d}${op(')')}, find ${variable(`f′(${x})`)}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Use the product rule (uv)′ = u′v + uv′; evaluate u, u′, v, and v′ at x first.',
    steps: [
      `u = ${a}x ${s1} ${b} ⇒ u′ = ${a};  v = ${c}x² ${s2} ${d} ⇒ v′ = ${2 * c}x`,
      `At x = ${x}: u = ${signed(u)}, v = ${signed(v)}, v′ = ${dv}`,
      `f′(${x}) = ${a}(${signed(v)}) + (${signed(u)})(${dv}) = ${signed(value)}`,
    ],
  }
})

export const chainProductRuleTopic: Topic = {
  id: 'chain-product-rule',
  strand: 'Calculus',
  subStrand: DIFF_SUB_STRAND,
  title: 'Chain rule & product rule',
  sample: prose`Given ${variable('f(x)')} ${op('=')} ${power('(2x + 1)', '3')}, find ${variable('f′(1)')}.`,
  levels: [
    {
      description: 'Chain rule for (x ± b)ⁿ evaluated at a point',
      generate: chainUnitCoeff,
    },
    {
      description: 'Chain rule for (ax ± b)ⁿ evaluated at a point',
      generate: chainLinearInner,
    },
    {
      description: 'Product rule for (x ± a)(x² ± b) evaluated at a point',
      generate: productRuleMonic,
    },
    {
      description: 'Product rule for (ax ± b)(cx² ± d) evaluated at a point',
      generate: productRuleGeneral,
    },
  ],
}

// TANGENT LINES & AREA BETWEEN CURVES

const tangentGradientLevel: Generator = Effect.gen(function* () {
  const a = yield* int(1, 5)
  const b = yield* int(1, 9)
  const c = yield* int(1, 10)
  const s1 = yield* pick(SIGN_OPS)
  const s2 = yield* pick(SIGN_OPS)
  const bSigned = s1 === '+' ? b : -b
  const x = yield* int(1, 6)
  const gradient = 2 * a * x + bSigned
  const lead = a === 1 ? [power('x', '2')] : [num(a), power('x', '2')]
  return {
    tokens: [
      ...prose`Find the gradient of the tangent line to ${variable('y')} ${op('=')}`,
      ...lead,
      op(s1),
      variable(`${b}x`),
      op(s2),
      num(c),
      ...prose`at ${variable('x')} ${op('=')} ${x}.`,
    ],
    answer: Answer.Decimal({ value: `${gradient}` }),
    hint: 'The gradient of the tangent line equals the derivative dy/dx evaluated at x.',
    steps: [
      `Differentiate: dy/dx = ${2 * a}x ${s1} ${b}`,
      `Evaluate at x = ${x}: m = ${2 * a}(${x}) ${s1} ${b} = ${signed(gradient)}`,
    ],
  }
})

const tangentInterceptLevel: Generator = Effect.gen(function* () {
  const a = yield* int(1, 4)
  const b = yield* int(1, 7)
  const d = yield* int(1, 9)
  const s1 = yield* pick(SIGN_OPS)
  const bSigned = s1 === '+' ? b : -b
  const x = yield* int(1, 5)
  const y0 = a * x * x + bSigned * x + d
  const m = 2 * a * x + bSigned
  const intercept = y0 - m * x
  const lead = a === 1 ? [power('x', '2')] : [num(a), power('x', '2')]
  return {
    tokens: [
      ...prose`Find the y-intercept ${variable('c')} of the tangent line ${variable('y = mx + c')} to ${variable('y')} ${op('=')}`,
      ...lead,
      op(s1),
      variable(`${b}x`),
      op('+'),
      num(d),
      ...prose`at ${variable('x')} ${op('=')} ${x}.`,
    ],
    answer: Answer.Decimal({ value: `${intercept}` }),
    hint: `Find the point (x₀, y₀) and gradient m = dy/dx at x = ${x}, then compute c = y₀ − m·x₀.`,
    steps: [
      `At x = ${x}: y₀ = ${a}(${x}²) ${s1} ${b}(${x}) + ${d} = ${signed(y0)}`,
      `Gradient m = ${2 * a}(${x}) ${s1} ${b} = ${signed(m)}`,
      `y-intercept c = y₀ ${MINUS} m·x₀ = ${signed(y0)} ${MINUS} (${signed(m)})(${x}) = ${signed(intercept)}`,
    ],
  }
})

const areaUnderCurveLevel: Generator = Effect.gen(function* () {
  const a = yield* int(1, 4)
  const b = yield* int(1, 6)
  const c = yield* int(1, 8)
  const upper = yield* int(1, 5)
  const area = a * upper ** 3 + b * upper ** 2 + c * upper
  return {
    tokens: prose`Find the exact area between the curve ${variable('y')} ${op('=')} ${num(3 * a)}${power('x', '2')} ${op('+')} ${variable(`${2 * b}x`)} ${op('+')} ${c} and the x-axis from ${variable('x')} ${op('=')} ${0} to ${variable('x')} ${op('=')} ${upper}.`,
    answer: Answer.Decimal({ value: `${area}` }),
    hint: `Integrate the positive function from 0 to ${upper}: Area = ∫₀^${upper} y dx.`,
    steps: [
      `Antiderivative: F(x) = ${a === 1 ? '' : a}x³ + ${b === 1 ? '' : b}x² + ${c}x`,
      `Area = F(${upper}) ${MINUS} F(0) = ${a}(${upper}³) + ${b}(${upper}²) + ${c}(${upper}) = ${area}`,
    ],
  }
})

const areaBetweenCurvesLevel: Generator = Effect.gen(function* () {
  const a = yield* int(1, 3)
  const b = yield* int(1, 4)
  const upper = yield* int(2, 4)
  const c = yield* int(2 * b * upper + 1, 2 * b * upper + 9)
  const area = a * upper ** 3 - b * upper ** 2 + c * upper
  return {
    tokens: prose`Find the exact area enclosed between ${variable('f(x)')} ${op('=')} ${num(3 * a)}${power('x', '2')} ${op('+')} ${c} and ${variable('g(x)')} ${op('=')} ${variable(`${2 * b}x`)} from ${variable('x')} ${op('=')} ${0} to ${variable('x')} ${op('=')} ${upper}.`,
    answer: Answer.Decimal({ value: `${area}` }),
    hint: `Since f(x) ≥ g(x) on [0, ${upper}], compute Area = ∫₀^${upper} (f(x) − g(x)) dx.`,
    steps: [
      `f(x) ${MINUS} g(x) = ${3 * a}x² ${MINUS} ${2 * b}x + ${c}`,
      `Antiderivative: F(x) = ${a === 1 ? '' : a}x³ ${MINUS} ${b === 1 ? '' : b}x² + ${c}x`,
      `Area = F(${upper}) ${MINUS} F(0) = ${a * upper ** 3} ${MINUS} ${b * upper ** 2} + ${c * upper} = ${area}`,
    ],
  }
})

export const tangentsAndAreasTopic: Topic = {
  id: 'tangents-and-areas',
  strand: 'Calculus',
  subStrand: INT_SUB_STRAND,
  title: 'Tangent lines & area between curves',
  sample: prose`Find the gradient of the tangent line to ${variable('y')} ${op('=')} ${num(2)}${power('x', '2')} ${op('+')} ${variable('3x')} ${op('+')} ${1} at ${variable('x')} ${op('=')} ${2}.`,
  levels: [
    {
      description: 'Find the gradient of the tangent line to a quadratic curve',
      generate: tangentGradientLevel,
    },
    {
      description: 'Find the y-intercept c of the tangent line y = mx + c',
      generate: tangentInterceptLevel,
    },
    {
      description: 'Exact area between a positive curve and the x-axis on [0, b]',
      generate: areaUnderCurveLevel,
    },
    {
      description: 'Exact area enclosed between two curves f(x) and g(x) on [0, b]',
      generate: areaBetweenCurvesLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  derivatives,
  chainProductRuleTopic,
  definiteIntegrals,
  tangentsAndAreasTopic,
]
