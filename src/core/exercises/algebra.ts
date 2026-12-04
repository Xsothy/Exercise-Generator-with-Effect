import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  MINUS,
  equationAnswer,
  num,
  op,
  power,
  prose,
  quadraticRootsAnswer,
  signed,
  simultaneousAnswer,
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

const SIM_L2_KINDS: Array.NonEmptyReadonlyArray<'MatchY' | 'MatchX'> = [
  'MatchY',
  'MatchX',
]

const QUAD_L4_KINDS: Array.NonEmptyReadonlyArray<'DiffSq' | 'Scaled'> = [
  'DiffSq',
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
    hint: `Replace x with ${x}, multiply by ${a}, then ${sign === '+' ? 'add' : 'subtract'} ${b}.`,
    steps: [
      `Substitute x = ${x}: ${a}(${x}) ${sign} ${b}`,
      `Multiply: ${a * x} ${sign} ${b} = ${signed(value)}`,
    ],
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
    hint: `Substitute x = ${x} and y = ${y} separately, then combine.`,
    steps: [
      `${a}(${x}) = ${a * x} and ${b}(${y}) = ${b * y}`,
      `${a * x} ${sign} ${b * y} = ${signed(value)}`,
    ],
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
      hint: `Compute x² = ${x}² first, then ${b}x, then combine.`,
      steps: [
        `x² = ${x * x} and ${b}x = ${b * x}`,
        `${x * x} + ${b * x} ${sign} ${c} = ${signed(value)}`,
      ],
    }
  }
  const a = yield* int(2, 5)
  const b = yield* int(1, 20)
  const sign = yield* pick(SIGN_OPS)
  const value = sign === '+' ? a * x * x + b : a * x * x - b
  return {
    tokens: prose`Evaluate ${num(a)}${power('x', '2')} ${op(sign)} ${b} when ${variable('x')} ${op('=')} ${x}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Square x first before multiplying by ${a}.`,
    steps: [
      `x² = ${x * x}`,
      `${a} × ${x * x} = ${a * x * x}`,
      `${a * x * x} ${sign} ${b} = ${signed(value)}`,
    ],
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
      hint: `Remember a positive times a negative is negative.`,
      steps: [
        `${a}(${signed(x)}) = ${signed(a * x)}`,
        `${signed(a * x)} ${sign} ${b} = ${signed(value)}`,
      ],
    }
  }
  const b = yield* int(2, 7)
  const sign = yield* pick(SIGN_OPS)
  const value = sign === '+' ? x * x + b * x : x * x - b * x
  return {
    tokens: prose`Evaluate ${power('x', '2')} ${op(sign)} ${variable(`${b}x`)} when ${variable('x')} ${op('=')} ${x}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Squaring a negative gives a positive: (${signed(x)})² = ${x * x}.`,
    steps: [
      `(${signed(x)})² = ${x * x} and ${b}(${signed(x)}) = ${signed(b * x)}`,
      `${x * x} ${sign} (${signed(b * x)}) = ${signed(value)}`,
    ],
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
  const inverseOp = sign === '+' ? MINUS : '+'
  return {
    tokens: [variable('x'), op(sign), num(p), op('='), num(q)],
    answer: equationAnswer('x', x),
    hint: `${sign === '+' ? 'Subtract' : 'Add'} ${p} ${sign === '+' ? 'from' : 'to'} both sides.`,
    steps: [`x = ${q} ${inverseOp} ${p} = ${x}`],
  }
})

const oneStepMultiply: Generator = Effect.gen(function* () {
  const p = yield* int(2, 12)
  const x = yield* int(2, 15)
  return {
    tokens: [variable(`${p}x`), op('='), num(p * x)],
    answer: equationAnswer('x', x),
    hint: `Divide both sides by ${p}.`,
    steps: [`x = ${p * x} ÷ ${p} = ${x}`],
  }
})

const oneStepDivide: Generator = Effect.gen(function* () {
  const p = yield* int(2, 12)
  const q = yield* int(2, 15)
  return {
    tokens: [variable('x'), op('÷'), num(p), op('='), num(q)],
    answer: equationAnswer('x', p * q),
    hint: `Multiply both sides by ${p}.`,
    steps: [`x = ${q} × ${p} = ${p * q}`],
  }
})

const oneStepSigned: Generator = Effect.gen(function* () {
  const kind = yield* pick(ONE_STEP_KINDS)
  const x = -(yield* int(1, 14))
  if (kind === 'Add') {
    const p = yield* int(2, 20)
    return {
      tokens: [variable('x'), op('+'), num(p), op('='), num(x + p)],
      answer: equationAnswer('x', x),
      hint: `Subtract ${p} from both sides.`,
      steps: [`x = ${signed(x + p)} ${MINUS} ${p} = ${signed(x)}`],
    }
  }
  if (kind === 'Sub') {
    const p = yield* int(2, 15)
    return {
      tokens: [variable('x'), op('−'), num(p), op('='), num(x - p)],
      answer: equationAnswer('x', x),
      hint: `Add ${p} to both sides.`,
      steps: [`x = ${signed(x - p)} + ${p} = ${signed(x)}`],
    }
  }
  if (kind === 'Mul') {
    const p = yield* int(2, 11)
    return {
      tokens: [variable(`${p}x`), op('='), num(p * x)],
      answer: equationAnswer('x', x),
      hint: `Divide both sides by ${p}.`,
      steps: [`x = ${signed(p * x)} ÷ ${p} = ${signed(x)}`],
    }
  }
  const p = yield* int(2, 10)
  const q = -(yield* int(2, 12))
  return {
    tokens: [variable('x'), op('÷'), num(p), op('='), num(q)],
    answer: equationAnswer('x', p * q),
    hint: `Multiply both sides by ${p}.`,
    steps: [`x = ${signed(q)} × ${p} = ${signed(p * q)}`],
  }
})

export const oneStepEquations: Topic = {
  id: 'one-step-equations',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Solving one-step linear equations',
  sample: [variable('x'), op('+'), num(7), op('='), num(19)],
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
  const rhs = a * x + b
  return {
    tokens: [variable(`${a}x`), op('+'), num(b), op('='), num(rhs)],
    answer: equationAnswer('x', x),
    hint: `First subtract ${b} from both sides, then divide by ${a}.`,
    steps: [
      `Subtract ${b}: ${a}x = ${rhs} ${MINUS} ${b} = ${a * x}`,
      `Divide by ${a}: x = ${a * x} ÷ ${a} = ${x}`,
    ],
  }
})

const twoStepSub: Generator = Effect.gen(function* () {
  const a = yield* int(2, 9)
  const x = yield* int(2, 12)
  const b = yield* int(1, 20)
  const c = a * x - b
  yield* skipWhen(c <= 0)
  return {
    tokens: [variable(`${a}x`), op('−'), num(b), op('='), num(c)],
    answer: equationAnswer('x', x),
    hint: `First add ${b} to both sides, then divide by ${a}.`,
    steps: [
      `Add ${b}: ${a}x = ${c} + ${b} = ${a * x}`,
      `Divide by ${a}: x = ${a * x} ÷ ${a} = ${x}`,
    ],
  }
})

const twoStepBrackets: Generator = Effect.gen(function* () {
  const a = yield* int(2, 8)
  const x = yield* int(2, 12)
  const b = yield* int(1, 9)
  const sign = yield* pick(SIGN_OPS)
  const inner = sign === '+' ? x + b : x - b
  yield* skipWhen(inner <= 0)
  const rhs = a * inner
  const invOp = sign === '+' ? MINUS : '+'
  return {
    tokens: [variable(`${a}(x ${sign} ${b})`), op('='), num(rhs)],
    answer: equationAnswer('x', x),
    hint: `Divide both sides by ${a} first to remove the brackets.`,
    steps: [
      `Divide by ${a}: x ${sign} ${b} = ${rhs} ÷ ${a} = ${inner}`,
      `Solve for x: x = ${inner} ${invOp} ${b} = ${x}`,
    ],
  }
})

const twoStepSigned: Generator = Effect.gen(function* () {
  const kind = yield* pick(TWO_STEP_KINDS)
  const a = yield* int(2, 8)
  const x = -(yield* int(1, 10))
  const b = yield* int(1, 14)

  if (kind === 'Add') {
    const rhs = a * x + b
    return {
      tokens: [variable(`${a}x`), op('+'), num(b), op('='), num(rhs)],
      answer: equationAnswer('x', x),
      hint: `Subtract ${b} from both sides, then divide by ${a}.`,
      steps: [
        `Subtract ${b}: ${a}x = ${signed(rhs)} ${MINUS} ${b} = ${signed(a * x)}`,
        `Divide by ${a}: x = ${signed(a * x)} ÷ ${a} = ${signed(x)}`,
      ],
    }
  }
  if (kind === 'Sub') {
    const rhs = a * x - b
    return {
      tokens: [variable(`${a}x`), op('−'), num(b), op('='), num(rhs)],
      answer: equationAnswer('x', x),
      hint: `Add ${b} to both sides, then divide by ${a}.`,
      steps: [
        `Add ${b}: ${a}x = ${signed(rhs)} + ${b} = ${signed(a * x)}`,
        `Divide by ${a}: x = ${signed(a * x)} ÷ ${a} = ${signed(x)}`,
      ],
    }
  }
  const sign = kind === 'BracketAdd' ? '+' : MINUS
  const inner = kind === 'BracketAdd' ? x + b : x - b
  yield* skipWhen(inner === 0)
  const rhs = a * inner
  const invOp = sign === '+' ? MINUS : '+'
  return {
    tokens: [variable(`${a}(x ${sign} ${b})`), op('='), num(rhs)],
    answer: equationAnswer('x', x),
    hint: `Divide both sides by ${a} first, then isolate x.`,
    steps: [
      `Divide by ${a}: x ${sign} ${b} = ${signed(rhs)} ÷ ${a} = ${signed(inner)}`,
      `Solve for x: x = ${signed(inner)} ${invOp} ${b} = ${signed(x)}`,
    ],
  }
})

export const twoStepEquations: Topic = {
  id: 'two-step-equations',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Solving two-step linear equations',
  sample: [variable('3x'), op('+'), num(5), op('='), num(20)],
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

// SIMULTANEOUS LINEAR EQUATIONS

const simSumDiff: Generator = Effect.gen(function* () {
  const x = yield* int(3, 18)
  const y = yield* int(1, x - 1)
  const sum = x + y
  const diff = x - y
  return {
    tokens: [
      variable('x'),
      op('+'),
      variable('y'),
      op('='),
      num(sum),
      op(';'),
      variable('x'),
      op(MINUS),
      variable('y'),
      op('='),
      num(diff),
    ],
    answer: simultaneousAnswer(x, y),
    hint: 'Add the two equations together to eliminate y.',
    steps: [
      `Add both equations: 2x = ${sum} + ${diff} = ${2 * x}, so x = ${x}`,
      `Substitute x = ${x} into x + y = ${sum}: y = ${sum} ${MINUS} ${x} = ${y}`,
    ],
  }
})

const simOneMatching: Generator = Effect.gen(function* () {
  const kind = yield* pick(SIM_L2_KINDS)
  const x = yield* int(1, 12)
  const y = yield* int(1, 12)
  const k = yield* int(2, 6)

  if (kind === 'MatchY') {
    const c1 = k * x + y
    const c2 = x + y
    return {
      tokens: [
        variable(`${k}x`),
        op('+'),
        variable('y'),
        op('='),
        num(c1),
        op(';'),
        variable('x'),
        op('+'),
        variable('y'),
        op('='),
        num(c2),
      ],
      answer: simultaneousAnswer(x, y),
      hint: 'Subtract the second equation from the first to eliminate y.',
      steps: [
        `Subtract equations: ${k - 1}x = ${c1} ${MINUS} ${c2} = ${(k - 1) * x}, so x = ${x}`,
        `Substitute x = ${x} into x + y = ${c2}: y = ${c2} ${MINUS} ${x} = ${y}`,
      ],
    }
  }

  const c1 = x + k * y
  const c2 = x + y
  return {
    tokens: [
      variable('x'),
      op('+'),
      variable(`${k}y`),
      op('='),
      num(c1),
      op(';'),
      variable('x'),
      op('+'),
      variable('y'),
      op('='),
      num(c2),
    ],
    answer: simultaneousAnswer(x, y),
    hint: 'Subtract the second equation from the first to eliminate x.',
    steps: [
      `Subtract equations: ${k - 1}y = ${c1} ${MINUS} ${c2} = ${(k - 1) * y}, so y = ${y}`,
      `Substitute y = ${y} into x + y = ${c2}: x = ${c2} ${MINUS} ${y} = ${x}`,
    ],
  }
})

const simScaleOne: Generator = Effect.gen(function* () {
  const x = yield* int(1, 10)
  const y = yield* int(1, 10)
  const a = yield* int(2, 5)
  const b = yield* int(2, 5)
  yield* skipWhen(a === b)
  const c1 = a * x + b * y
  const c2 = x + y
  const diffCoeff = a - b
  return {
    tokens: [
      variable(`${a}x`),
      op('+'),
      variable(`${b}y`),
      op('='),
      num(c1),
      op(';'),
      variable('x'),
      op('+'),
      variable('y'),
      op('='),
      num(c2),
    ],
    answer: simultaneousAnswer(x, y),
    hint: `Multiply the second equation by ${b} so the y-terms match, then subtract.`,
    steps: [
      `Multiply equation (2) by ${b}: ${b}x + ${b}y = ${b * c2}`,
      `Subtract from equation (1): ${signed(diffCoeff)}x = ${signed(c1 - b * c2)}, so x = ${x}`,
      `Substitute x = ${x} into x + y = ${c2}: y = ${y}`,
    ],
  }
})

const simSigned: Generator = Effect.gen(function* () {
  const x = yield* int(-8, 8)
  const y = yield* int(-8, 8)
  yield* skipWhen(x === 0 || y === 0 || (x > 0 && y > 0))
  const a = yield* int(2, 5)
  const c1 = a * x + y
  const c2 = x - y
  return {
    tokens: [
      variable(`${a}x`),
      op('+'),
      variable('y'),
      op('='),
      num(c1),
      op(';'),
      variable('x'),
      op(MINUS),
      variable('y'),
      op('='),
      num(c2),
    ],
    answer: simultaneousAnswer(x, y),
    hint: 'Add the two equations together to cancel +y and −y.',
    steps: [
      `Add both equations: ${a + 1}x = ${signed(c1 + c2)}, so x = ${signed(x)}`,
      `Substitute x = ${signed(x)} into x ${MINUS} y = ${signed(c2)}: y = ${signed(y)}`,
    ],
  }
})

export const simultaneousEquations: Topic = {
  id: 'simultaneous-equations',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Simultaneous linear equations',
  sample: [
    variable('2x'),
    op('+'),
    variable('y'),
    op('='),
    num(13),
    op(';'),
    variable('x'),
    op('+'),
    variable('y'),
    op('='),
    num(8),
  ],
  levels: [
    {
      description: 'Add equations directly to eliminate y (e.g., x + y = 11 ; x − y = 3)',
      generate: simSumDiff,
    },
    {
      description: 'Subtract equations with one matching coefficient',
      generate: simOneMatching,
    },
    {
      description: 'Scale one equation before eliminating a variable',
      generate: simScaleOne,
    },
    {
      description: 'Simultaneous equations with negative solutions',
      generate: simSigned,
    },
  ],
}

// QUADRATIC EQUATIONS

const factorStr = (rootValue: number): string =>
  rootValue > 0 ? `(x ${MINUS} ${rootValue})` : `(x + ${Math.abs(rootValue)})`

const quadraticTokens = (
  a: number,
  b: number,
  c: number,
): ReadonlyArray<ReturnType<typeof op>> => {
  const lead = a === 1 ? [power('x', '2')] : [num(a), power('x', '2')]
  const mid =
    b === 0
      ? []
      : [op(b > 0 ? '+' : MINUS), variable(`${Math.abs(b) === 1 ? '' : Math.abs(b)}x`)]
  const tail = c === 0 ? [] : [op(c > 0 ? '+' : MINUS), num(Math.abs(c))]
  return [...lead, ...mid, ...tail, op('='), num(0)]
}

const quadFactored: Generator = Effect.gen(function* () {
  const r1 = yield* int(-9, 9)
  const r2 = yield* int(-9, 9)
  yield* skipWhen(r1 === 0 || r2 === 0 || r1 >= r2)
  return {
    tokens: [
      variable(`${factorStr(r1)}${factorStr(r2)}`),
      op('='),
      num(0),
    ],
    answer: quadraticRootsAnswer(r1, r2),
    hint: 'Set each bracket equal to 0 and solve for x.',
    steps: [
      `${factorStr(r1)} = 0  ⇒  x = ${signed(r1)}`,
      `${factorStr(r2)} = 0  ⇒  x = ${signed(r2)}`,
    ],
  }
})

const quadMonicPositive: Generator = Effect.gen(function* () {
  const r1 = yield* int(1, 13)
  const r2 = yield* int(r1 + 1, 14)
  const b = -(r1 + r2)
  const c = r1 * r2
  return {
    tokens: quadraticTokens(1, b, c),
    answer: quadraticRootsAnswer(r1, r2),
    hint: `Find two numbers that multiply to ${c} and add to ${signed(b)}.`,
    steps: [
      `Factorise: ${factorStr(r1)}${factorStr(r2)} = 0`,
      `Set each factor to 0: x = ${r1} or x = ${r2}`,
    ],
  }
})

const quadMonicMixed: Generator = Effect.gen(function* () {
  const r1 = -(yield* int(1, 11))
  const r2 = yield* int(1, 11)
  yield* skipWhen(r1 + r2 === 0)
  const b = -(r1 + r2)
  const c = r1 * r2
  return {
    tokens: quadraticTokens(1, b, c),
    answer: quadraticRootsAnswer(r1, r2),
    hint: `Find two numbers with opposite signs that multiply to ${signed(c)} and add to ${signed(b)}.`,
    steps: [
      `Factorise: ${factorStr(r1)}${factorStr(r2)} = 0`,
      `Set each factor to 0: x = ${signed(r1)} or x = ${r2}`,
    ],
  }
})

const quadStretch: Generator = Effect.gen(function* () {
  const kind = yield* pick(QUAD_L4_KINDS)
  if (kind === 'DiffSq') {
    const a = yield* int(2, 15)
    return {
      tokens: quadraticTokens(1, 0, -(a * a)),
      answer: quadraticRootsAnswer(-a, a),
      hint: `Use the difference of two squares: x² ${MINUS} a² = (x ${MINUS} a)(x + a).`,
      steps: [
        `Factorise: (x ${MINUS} ${a})(x + ${a}) = 0`,
        `Solutions: x = ${signed(-a)} or x = ${a}`,
      ],
    }
  }
  const k = yield* int(2, 5)
  const r1 = yield* int(-8, 7)
  const r2 = yield* int(r1 + 1, 8)
  yield* skipWhen(r1 === 0 || r2 === 0 || r1 + r2 === 0)
  const b = -(r1 + r2)
  const c = r1 * r2
  return {
    tokens: quadraticTokens(k, k * b, k * c),
    answer: quadraticRootsAnswer(r1, r2),
    hint: `Divide every term by the common factor ${k} first, then factorise.`,
    steps: [
      `Divide through by ${k}: x² ${b > 0 ? '+' : MINUS} ${Math.abs(b)}x ${c > 0 ? '+' : MINUS} ${Math.abs(c)} = 0`,
      `Factorise: ${factorStr(r1)}${factorStr(r2)} = 0`,
      `Solutions: x = ${signed(r1)} or x = ${signed(r2)}`,
    ],
  }
})

export const quadraticEquations: Topic = {
  id: 'quadratic-equations',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Solving quadratic equations',
  sample: quadraticTokens(1, -5, 6),
  levels: [
    {
      description: 'Factored form (x − a)(x − b) = 0',
      generate: quadFactored,
    },
    {
      description: 'Monic quadratics x² + bx + c = 0 with positive roots',
      generate: quadMonicPositive,
    },
    {
      description: 'Monic quadratics with mixed positive and negative roots',
      generate: quadMonicMixed,
    },
    {
      description: 'Difference of two squares and common-factor quadratics',
      generate: quadStretch,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  evaluateExpressions,
  oneStepEquations,
  twoStepEquations,
  simultaneousEquations,
  quadraticEquations,
]
