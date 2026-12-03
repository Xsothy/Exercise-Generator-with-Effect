import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  MINUS,
  num,
  op,
  power,
  prose,
  signed,
  variable,
} from '../problem'
import type { Topic } from '../topic'

const EXPRESSIONS = 'Expressions'
const EQUATIONS = 'Equations and inequalities'

type SignOp = '+' | '−'
const SIGN_OPS: Array.NonEmptyReadonlyArray<SignOp> = ['+', '−']

const ONE_STEP_KINDS: Array.NonEmptyReadonlyArray<
  'Add' | 'Sub' | 'Mul' | 'Div'
> = ['Add', 'Sub', 'Mul', 'Div']

const TWO_STEP_KINDS: Array.NonEmptyReadonlyArray<
  'Add' | 'Sub' | 'BracketAdd' | 'BracketSub'
> = ['Add', 'Sub', 'BracketAdd', 'BracketSub']

const QUADRATIC_KINDS: Array.NonEmptyReadonlyArray<'Poly' | 'Scaled'> = [
  'Poly',
  'Scaled',
]

// EVALUATING EXPRESSIONS

const evalLinear: Generator = Effect.gen(function* () {
  const a = yield* int(2, 9)
  const b = yield* int(1, 18)
  const x = yield* int(2, 12)
  const sign = yield* pick(SIGN_OPS)
  const value = sign === '+' ? a * x + b : a * x - b
  return {
    tokens: prose`Evaluate ${variable(`${a}x`)} ${op(sign)} ${b} when ${variable('x')} ${op('=')} ${x}.`,
    answer: Answer.Decimal({ value: `${value}` }),
  }
})

const evalTwoVariables: Generator = Effect.gen(function* () {
  const a = yield* int(2, 7)
  const b = yield* int(2, 7)
  const x = yield* int(2, 10)
  const y = yield* int(2, 10)
  const sign = yield* pick(SIGN_OPS)
  const value = sign === '+' ? a * x + b * y : a * x - b * y
  return {
    tokens: prose`Evaluate ${variable(`${a}x`)} ${op(sign)} ${variable(`${b}y`)} when ${variable('x')} ${op('=')} ${x} and ${variable('y')} ${op('=')} ${y}.`,
    answer: Answer.Decimal({ value: `${value}` }),
  }
})

const evalWithPowers: Generator = Effect.gen(function* () {
  const kind = yield* pick(QUADRATIC_KINDS)
  const x = yield* int(2, 10)
  if (kind === 'Poly') {
    const b = yield* int(2, 8)
    const c = yield* int(1, 15)
    const sign = yield* pick(SIGN_OPS)
    const value = sign === '+' ? x * x + b * x + c : x * x + b * x - c
    return {
      tokens: prose`Evaluate ${power('x', '2')} ${op('+')} ${variable(`${b}x`)} ${op(sign)} ${c} when ${variable('x')} ${op('=')} ${x}.`,
      answer: Answer.Decimal({ value: `${value}` }),
    }
  }
  const a = yield* int(2, 5)
  const b = yield* int(1, 20)
  const sign = yield* pick(SIGN_OPS)
  const value = sign === '+' ? a * x * x + b : a * x * x - b
  return {
    tokens: prose`Evaluate ${num(a)}${power('x', '2')} ${op(sign)} ${b} when ${variable('x')} ${op('=')} ${x}.`,
    answer: Answer.Decimal({ value: `${value}` }),
  }
})

const evalWithNegatives: Generator = Effect.gen(function* () {
  const kind = yield* pick(QUADRATIC_KINDS)
  const x = -(yield* int(1, 9))
  if (kind === 'Poly') {
    const a = yield* int(2, 8)
    const b = yield* int(1, 16)
    const sign = yield* pick(SIGN_OPS)
    const value = sign === '+' ? a * x + b : a * x - b
    return {
      tokens: prose`Evaluate ${variable(`${a}x`)} ${op(sign)} ${b} when ${variable('x')} ${op('=')} ${x}.`,
      answer: Answer.Decimal({ value: `${value}` }),
    }
  }
  const b = yield* int(2, 7)
  const sign = yield* pick(SIGN_OPS)
  const value = sign === '+' ? x * x + b * x : x * x - b * x
  return {
    tokens: prose`Evaluate ${power('x', '2')} ${op(sign)} ${variable(`${b}x`)} when ${variable('x')} ${op('=')} ${x}.`,
    answer: Answer.Decimal({ value: `${value}` }),
  }
})

export const evaluateExpressions: Topic = {
  id: 'evaluate-expressions',
  strand: 'Algebra and functions',
  subStrand: EXPRESSIONS,
  title: 'Evaluating expressions by substitution',
  sample: prose`Evaluate ${variable('3x')} ${op('+')} ${5} when ${variable('x')} ${op('=')} ${4}.`,
  levels: [
    {
      description: 'Substitute a positive number into a linear expression (e.g., 3x + 5)',
      generate: evalLinear,
    },
    {
      description: 'Substitute two variables (e.g., 4x − 2y)',
      generate: evalTwoVariables,
    },
    {
      description: 'Substitute into expressions with squares (e.g., x² + 3x − 4)',
      generate: evalWithPowers,
    },
    {
      description: 'Substitute negative numbers into linear and quadratic expressions',
      generate: evalWithNegatives,
    },
  ],
}

// ONE-STEP LINEAR EQUATIONS

const oneStepAddSub: Generator = Effect.gen(function* () {
  const x = yield* int(2, 30)
  const p = yield* int(2, 24)
  const sign = yield* pick(SIGN_OPS)
  const q = sign === '+' ? x + p : x - p
  yield* skipWhen(q <= 0)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable('x')} ${op(sign)} ${p} ${op('=')} ${q}`,
    answer: Answer.Decimal({ value: `${x}` }),
  }
})

const oneStepMultiply: Generator = Effect.gen(function* () {
  const p = yield* int(2, 12)
  const x = yield* int(2, 15)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable(`${p}x`)} ${op('=')} ${p * x}`,
    answer: Answer.Decimal({ value: `${x}` }),
  }
})

const oneStepDivide: Generator = Effect.gen(function* () {
  const p = yield* int(2, 12)
  const q = yield* int(2, 15)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable('x')} ${op('÷')} ${p} ${op('=')} ${q}`,
    answer: Answer.Decimal({ value: `${p * q}` }),
  }
})

const oneStepSigned: Generator = Effect.gen(function* () {
  const kind = yield* pick(ONE_STEP_KINDS)
  const x = -(yield* int(1, 14))
  if (kind === 'Add') {
    const p = yield* int(2, 20)
    return {
      tokens: prose`Solve for ${variable('x')}: ${variable('x')} ${op('+')} ${p} ${op('=')} ${x + p}`,
      answer: Answer.Decimal({ value: `${x}` }),
    }
  }
  if (kind === 'Sub') {
    const p = yield* int(2, 15)
    return {
      tokens: prose`Solve for ${variable('x')}: ${variable('x')} ${op('−')} ${p} ${op('=')} ${x - p}`,
      answer: Answer.Decimal({ value: `${x}` }),
    }
  }
  if (kind === 'Mul') {
    const p = yield* int(2, 11)
    return {
      tokens: prose`Solve for ${variable('x')}: ${variable(`${p}x`)} ${op('=')} ${p * x}`,
      answer: Answer.Decimal({ value: `${x}` }),
    }
  }
  const p = yield* int(2, 10)
  const q = -(yield* int(2, 12))
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable('x')} ${op('÷')} ${p} ${op('=')} ${q}`,
    answer: Answer.Decimal({ value: `${p * q}` }),
  }
})

export const oneStepEquations: Topic = {
  id: 'one-step-equations',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Solving one-step linear equations',
  sample: prose`Solve for ${variable('x')}: ${variable('x')} ${op('+')} ${7} ${op('=')} ${19}`,
  levels: [
    {
      description: 'Solve addition and subtraction equations (e.g., x + 7 = 19)',
      generate: oneStepAddSub,
    },
    {
      description: 'Solve multiplication equations (e.g., 6x = 42)',
      generate: oneStepMultiply,
    },
    {
      description: 'Solve division equations (e.g., x ÷ 4 = 9)',
      generate: oneStepDivide,
    },
    {
      description: 'Solve mixed one-step equations with negative solutions',
      generate: oneStepSigned,
    },
  ],
}

// TWO-STEP LINEAR EQUATIONS

const twoStepAdd: Generator = Effect.gen(function* () {
  const a = yield* int(2, 9)
  const x = yield* int(2, 12)
  const b = yield* int(1, 20)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable(`${a}x`)} ${op('+')} ${b} ${op('=')} ${a * x + b}`,
    answer: Answer.Decimal({ value: `${x}` }),
  }
})

const twoStepSub: Generator = Effect.gen(function* () {
  const a = yield* int(2, 9)
  const x = yield* int(2, 12)
  const b = yield* int(1, 20)
  const c = a * x - b
  yield* skipWhen(c <= 0)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable(`${a}x`)} ${op('−')} ${b} ${op('=')} ${c}`,
    answer: Answer.Decimal({ value: `${x}` }),
  }
})

const twoStepBrackets: Generator = Effect.gen(function* () {
  const a = yield* int(2, 8)
  const x = yield* int(2, 12)
  const b = yield* int(1, 9)
  const sign = yield* pick(SIGN_OPS)
  const inner = sign === '+' ? x + b : x - b
  yield* skipWhen(inner <= 0)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable(`${a}(x ${sign} ${b})`)} ${op('=')} ${a * inner}`,
    answer: Answer.Decimal({ value: `${x}` }),
  }
})

const twoStepSigned: Generator = Effect.gen(function* () {
  const kind = yield* pick(TWO_STEP_KINDS)
  const a = yield* int(2, 8)
  const x = -(yield* int(1, 10))
  const b = yield* int(1, 14)

  if (kind === 'Add') {
    return {
      tokens: prose`Solve for ${variable('x')}: ${variable(`${a}x`)} ${op('+')} ${b} ${op('=')} ${a * x + b}`,
      answer: Answer.Decimal({ value: `${x}` }),
    }
  }
  if (kind === 'Sub') {
    return {
      tokens: prose`Solve for ${variable('x')}: ${variable(`${a}x`)} ${op('−')} ${b} ${op('=')} ${a * x - b}`,
      answer: Answer.Decimal({ value: `${x}` }),
    }
  }
  const sign = kind === 'BracketAdd' ? '+' : MINUS
  const inner = kind === 'BracketAdd' ? x + b : x - b
  yield* skipWhen(inner === 0)
  return {
    tokens: prose`Solve for ${variable('x')}: ${variable(`${a}(x ${sign} ${b})`)} ${op('=')} ${a * inner}`,
    answer: Answer.Decimal({ value: `${x}` }),
  }
})

export const twoStepEquations: Topic = {
  id: 'two-step-equations',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Solving two-step linear equations',
  sample: prose`Solve for ${variable('x')}: ${variable('3x')} ${op('+')} ${5} ${op('=')} ${20}`,
  levels: [
    {
      description: `Solve equations of the form ax + b = c (e.g., 3x + 5 = 20)`,
      generate: twoStepAdd,
    },
    {
      description: `Solve equations of the form ax ${MINUS} b = c (e.g., 4x ${MINUS} 7 = 21)`,
      generate: twoStepSub,
    },
    {
      description: 'Solve equations with brackets (e.g., 3(x + 4) = 27)',
      generate: twoStepBrackets,
    },
    {
      description: `Solve two-step equations with negative solutions (e.g., 3x + 7 = ${signed(-8)})`,
      generate: twoStepSigned,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  evaluateExpressions,
  oneStepEquations,
  twoStepEquations,
]
