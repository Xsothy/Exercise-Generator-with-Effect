import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  type InequalitySymbol,
  MINUS,
  equationAnswer,
  frac,
  inequalityAnswer,
  num,
  op,
  power,
  prose,
  quadraticRootsAnswer,
  signed,
  simultaneousAnswer,
  subscript,
  variable,
} from '../problem'
import type { Topic } from '../topic'

const EXPRESSIONS = 'Expressions'
const EQUATIONS = 'Equations and inequalities'
const LOGS = 'Indices, surds and logarithms'
const SEQUENCES = 'Sequences'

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

// LINEAR INEQUALITIES

const INEQ_SYMBOLS: Array.NonEmptyReadonlyArray<InequalitySymbol> = [
  '<',
  '≤',
  '>',
  '≥',
]

const flipInequality = (symbol: InequalitySymbol): InequalitySymbol => {
  switch (symbol) {
    case '<':
      return '>'
    case '≤':
      return '≥'
    case '>':
      return '<'
    case '≥':
      return '≤'
  }
}

const ineqOneStep: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 2)
  const sym = yield* pick(INEQ_SYMBOLS)
  const x = yield* int(-8, 16)
  if (mode === 0) {
    const p = yield* int(2, 18)
    const rhs = x + p
    return {
      tokens: [variable('x'), op('+'), num(p), op(sym), num(rhs)],
      answer: inequalityAnswer('x', sym, x),
      hint: `Subtract ${p} from both sides; the inequality sign stays the same.`,
      steps: [`x ${sym} ${signed(rhs)} ${MINUS} ${p}`, `x ${sym} ${signed(x)}`],
    }
  }
  if (mode === 1) {
    const p = yield* int(2, 16)
    const rhs = x - p
    return {
      tokens: [variable('x'), op(MINUS), num(p), op(sym), num(rhs)],
      answer: inequalityAnswer('x', sym, x),
      hint: `Add ${p} to both sides; the inequality sign stays the same.`,
      steps: [`x ${sym} ${signed(rhs)} + ${p}`, `x ${sym} ${signed(x)}`],
    }
  }
  const a = yield* int(2, 10)
  const rhs = a * x
  return {
    tokens: [variable(`${a}x`), op(sym), num(rhs)],
    answer: inequalityAnswer('x', sym, x),
    hint: `Divide both sides by positive ${a}; the inequality sign stays the same.`,
    steps: [`x ${sym} ${signed(rhs)} ÷ ${a}`, `x ${sym} ${signed(x)}`],
  }
})

const ineqTwoStep: Generator = Effect.gen(function* () {
  const a = yield* int(2, 9)
  const b = yield* int(1, 18)
  const x = yield* int(-6, 12)
  const sign = yield* pick(SIGN_OPS)
  const sym = yield* pick(INEQ_SYMBOLS)
  const rhs = sign === '+' ? a * x + b : a * x - b
  const invOp = sign === '+' ? MINUS : '+'
  return {
    tokens: [variable(`${a}x`), op(sign), num(b), op(sym), num(rhs)],
    answer: inequalityAnswer('x', sym, x),
    hint: `${sign === '+' ? 'Subtract' : 'Add'} ${b} first, then divide by positive ${a}.`,
    steps: [
      `${a}x ${sym} ${signed(rhs)} ${invOp} ${b} = ${signed(a * x)}`,
      `Divide by ${a}: x ${sym} ${signed(x)}`,
    ],
  }
})

const ineqNegativeFlip: Generator = Effect.gen(function* () {
  const a = yield* int(2, 8)
  const b = yield* int(1, 18)
  const x = yield* int(-8, 10)
  const sign = yield* pick(SIGN_OPS)
  const sym = yield* pick(INEQ_SYMBOLS)
  const flipped = flipInequality(sym)
  const rhs = sign === '+' ? -a * x + b : -a * x - b
  const invOp = sign === '+' ? MINUS : '+'
  return {
    tokens: [variable(`${MINUS}${a}x`), op(sign), num(b), op(sym), num(rhs)],
    answer: inequalityAnswer('x', flipped, x),
    hint: `Isolate ${MINUS}${a}x, then divide by ${MINUS}${a} and FLIP the inequality sign (${sym} becomes ${flipped}).`,
    steps: [
      `${MINUS}${a}x ${sym} ${signed(rhs)} ${invOp} ${b} = ${signed(-a * x)}`,
      `Divide by ${MINUS}${a} and reverse the sign: x ${flipped} ${signed(x)}`,
    ],
  }
})

const ineqBothSides: Generator = Effect.gen(function* () {
  const a = yield* int(2, 8)
  const c = yield* int(1, 8)
  yield* skipWhen(a === c)
  const x = yield* int(-7, 9)
  const b = yield* int(1, 15)
  const signB = yield* pick(SIGN_OPS)
  const bSigned = signB === '+' ? b : -b
  const d = (a - c) * x + bSigned
  yield* skipWhen(d === 0 || Math.abs(d) > 35)
  const sym = yield* pick(INEQ_SYMBOLS)
  const diff = a - c
  const finalSym = diff < 0 ? flipInequality(sym) : sym
  const cTerm = c === 1 ? 'x' : `${c}x`

  return {
    tokens: [
      variable(`${a}x`),
      op(signB),
      num(b),
      op(sym),
      variable(cTerm),
      op(d > 0 ? '+' : MINUS),
      num(Math.abs(d)),
    ],
    answer: inequalityAnswer('x', finalSym, x),
    hint:
      diff < 0
        ? 'Collect x terms on the left; remember to flip the inequality sign when dividing by a negative coefficient.'
        : 'Collect x terms on the left and constants on the right, then divide.',
    steps: [
      `Subtract ${cTerm} from both sides: ${signed(diff)}x ${signB} ${b} ${sym} ${signed(d)}`,
      `Move constant term: ${signed(diff)}x ${sym} ${signed(diff * x)}`,
      diff < 0
        ? `Divide by ${signed(diff)} and flip sign: x ${finalSym} ${signed(x)}`
        : `Divide by ${diff}: x ${finalSym} ${signed(x)}`,
    ],
  }
})

export const linearInequalitiesTopic: Topic = {
  id: 'linear-inequalities',
  strand: 'Algebra and functions',
  subStrand: EQUATIONS,
  title: 'Linear inequalities',
  sample: [variable('3x'), op('+'), num(4), op('≥'), num(19)],
  levels: [
    {
      description: 'One-step inequalities (e.g., x + 5 < 12 or 4x ≥ 20)',
      generate: ineqOneStep,
    },
    {
      description: 'Two-step inequalities (e.g., 3x − 4 > 11)',
      generate: ineqTwoStep,
    },
    {
      description: 'Negative coefficients requiring sign reversal (e.g., −2x + 5 ≤ 13)',
      generate: ineqNegativeFlip,
    },
    {
      description: 'Variables on both sides (e.g., 5x + 2 < 2x + 14)',
      generate: ineqBothSides,
    },
  ],
}

// LOGARITHMS & EXPONENTS

const LOG_BASES: Array.NonEmptyReadonlyArray<number> = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
]

const logBasicLevel: Generator = Effect.gen(function* () {
  const base = yield* pick(LOG_BASES)
  const maxExp = base === 2 ? 8 : base <= 4 ? 6 : base <= 7 ? 4 : 3
  const exp = yield* int(1, maxExp)
  const arg = base ** exp
  yield* skipWhen(arg > 10000)
  return {
    tokens: [subscript('log', `${base}`), op('('), num(arg), op(')')],
    answer: Answer.Decimal({ value: `${exp}` }),
    hint: `Ask: what power of ${base} equals ${arg}?`,
    steps: [`${base}^${exp} = ${arg}`, `Therefore log_${base}(${arg}) = ${exp}`],
  }
})

const logZeroAndNegativeLevel: Generator = Effect.gen(function* () {
  const base = yield* pick(LOG_BASES)
  const isZero = (yield* int(0, 5)) === 0
  if (isZero) {
    return {
      tokens: [subscript('log', `${base}`), op('('), num(1), op(')')],
      answer: Answer.Decimal({ value: '0' }),
      hint: `Any positive base raised to the power 0 equals 1.`,
      steps: [`${base}^0 = 1`, `Therefore log_${base}(1) = 0`],
    }
  }
  const maxExp = base === 2 ? 6 : base <= 5 ? 4 : 3
  const exp = yield* int(1, maxExp)
  const denom = base ** exp
  yield* skipWhen(denom > 2500)
  return {
    tokens: [subscript('log', `${base}`), op('('), frac(1, denom), op(')')],
    answer: Answer.Decimal({ value: `${-exp}` }),
    hint: `Write 1/${denom} as a negative power of ${base}: 1/${base}^${exp} = ${base}^(−${exp}).`,
    steps: [
      `1/${denom} = ${base}^(${MINUS}${exp})`,
      `Therefore log_${base}(1/${denom}) = ${MINUS}${exp}`,
    ],
  }
})

const logLawsLevel: Generator = Effect.gen(function* () {
  const base = yield* pick([2, 3, 4, 5, 6, 10] as const)
  const isAdd = (yield* int(0, 1)) === 0
  if (isAdd) {
    const exp = yield* int(2, base === 2 ? 6 : base === 3 ? 4 : 3)
    const target = base ** exp
    const m = yield* int(2, Math.min(target - 1, 64))
    yield* skipWhen(target % m !== 0)
    const n = target / m
    yield* skipWhen(n < 2 || m === n)
    return {
      tokens: [
        subscript('log', `${base}`),
        op('('),
        num(m),
        op(')'),
        op('+'),
        subscript('log', `${base}`),
        op('('),
        num(n),
        op(')'),
      ],
      answer: Answer.Decimal({ value: `${exp}` }),
      hint: 'Use the product law: log_b(m) + log_b(n) = log_b(m × n).',
      steps: [
        `Combine into one log: log_${base}(${m} × ${n}) = log_${base}(${target})`,
        `Since ${base}^${exp} = ${target}, the value is ${exp}`,
      ],
    }
  }
  const exp = yield* int(1, base === 2 ? 5 : base === 3 ? 4 : 3)
  const quotient = base ** exp
  const n = yield* int(2, 9)
  const m = quotient * n
  yield* skipWhen(m > 1200)
  return {
    tokens: [
      subscript('log', `${base}`),
      op('('),
      num(m),
      op(')'),
      op(MINUS),
      subscript('log', `${base}`),
      op('('),
      num(n),
      op(')'),
    ],
    answer: Answer.Decimal({ value: `${exp}` }),
    hint: 'Use the quotient law: log_b(m) − log_b(n) = log_b(m ÷ n).',
    steps: [
      `Combine into one log: log_${base}(${m} ÷ ${n}) = log_${base}(${quotient})`,
      `Since ${base}^${exp} = ${quotient}, the value is ${exp}`,
    ],
  }
})

const logEquationsLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const base = yield* pick([2, 3, 4, 5, 6, 7, 8, 9, 10] as const)
    const k = yield* int(1, base === 2 ? 7 : base <= 4 ? 5 : 3)
    const x = base ** k
    yield* skipWhen(x > 2500)
    return {
      tokens: [
        subscript('log', `${base}`),
        op('('),
        variable('x'),
        op(')'),
        op('='),
        num(k),
      ],
      answer: equationAnswer('x', x),
      hint: `Rewrite log_${base}(x) = ${k} in exponential form: x = ${base}^${k}.`,
      steps: [`x = ${base}^${k} = ${x}`],
    }
  }
  const base = yield* pick([2, 3, 4, 5, 6, 7, 8, 9, 10] as const)
  const x = yield* int(1, base === 2 ? 8 : base <= 4 ? 5 : 3)
  const rhs = base ** x
  yield* skipWhen(rhs > 4000)
  return {
    tokens: [power(`${base}`, 'x'), op('='), num(rhs)],
    answer: equationAnswer('x', x),
    hint: `Express ${rhs} as a power of ${base}.`,
    steps: [`${rhs} = ${base}^${x}`, `Therefore x = ${x}`],
  }
})

export const logarithmsTopic: Topic = {
  id: 'logarithms',
  strand: 'Algebra and functions',
  subStrand: LOGS,
  title: 'Logarithms & exponents',
  sample: [subscript('log', '2'), op('('), num(32), op(')')],
  levels: [
    {
      description: 'Evaluate exact integer logarithms (e.g., log₂(32))',
      generate: logBasicLevel,
    },
    {
      description: 'Evaluate zero and negative logarithms (e.g., log₃(1/9))',
      generate: logZeroAndNegativeLevel,
    },
    {
      description: 'Apply log addition and subtraction laws',
      generate: logLawsLevel,
    },
    {
      description: 'Solve simple logarithmic and exponential equations',
      generate: logEquationsLevel,
    },
  ],
}

// ARITHMETIC & GEOMETRIC SEQUENCES

const seqArithmeticNext: Generator = Effect.gen(function* () {
  const first = yield* int(-12, 30)
  const diff = yield* int(-9, 12)
  yield* skipWhen(diff === 0)
  const terms = [first, first + diff, first + 2 * diff, first + 3 * diff]
  const next = first + 4 * diff
  const list = terms.map(t => signed(t)).join(', ')
  return {
    tokens: prose`Find the next term of the arithmetic sequence ${num(`${list}, …`)}.`,
    answer: Answer.Decimal({ value: `${next}` }),
    hint: `Find the common difference d between consecutive terms, then add it to the fourth term.`,
    steps: [
      `Common difference d = ${signed(terms[1] ?? 0)} ${MINUS} (${signed(first)}) = ${signed(diff)}`,
      `Next term = ${signed(terms[3] ?? 0)} + (${signed(diff)}) = ${signed(next)}`,
    ],
  }
})

const seqArithmeticNth: Generator = Effect.gen(function* () {
  const first = yield* int(-8, 22)
  const diff = yield* int(-7, 11)
  yield* skipWhen(diff === 0)
  const n = yield* int(8, 25)
  const terms = [first, first + diff, first + 2 * diff, first + 3 * diff]
  const nth = first + (n - 1) * diff
  const list = terms.map(t => signed(t)).join(', ')
  return {
    tokens: prose`Find term ${subscript('a', `${n}`)} of the arithmetic sequence ${num(`${list}, …`)}.`,
    answer: Answer.Decimal({ value: `${nth}` }),
    hint: 'Use the nth-term formula a_n = a_1 + (n − 1)d.',
    steps: [
      `a_1 = ${signed(first)}, common difference d = ${signed(diff)}, n = ${n}`,
      `a_${n} = ${signed(first)} + (${n} − 1) × (${signed(diff)}) = ${signed(first)} + ${signed((n - 1) * diff)} = ${signed(nth)}`,
    ],
  }
})

const seqArithmeticSum: Generator = Effect.gen(function* () {
  const first = yield* int(1, 15)
  const diff = yield* int(2, 9)
  const n = yield* int(6, 16)
  const last = first + (n - 1) * diff
  const sum = (n * (first + last)) / 2
  const terms = [first, first + diff, first + 2 * diff]
  const list = terms.map(t => signed(t)).join(', ')
  return {
    tokens: prose`Find the sum of the first ${n} terms of the arithmetic sequence ${num(`${list}, …`)}.`,
    answer: Answer.Decimal({ value: `${sum}` }),
    hint: 'Use S_n = (n ÷ 2) × (2a_1 + (n − 1)d), or find the last term first and use S_n = (n ÷ 2)(a_1 + a_n).',
    steps: [
      `a_1 = ${first}, d = ${diff}, so a_${n} = ${first} + ${n - 1} × ${diff} = ${last}`,
      `S_${n} = (${n} ÷ 2) × (${first} + ${last}) = ${sum}`,
    ],
  }
})

const GEOM_RATIOS: Array.NonEmptyReadonlyArray<number> = [2, 3, -2, -3]

const seqGeometricNth: Generator = Effect.gen(function* () {
  const first = yield* int(1, 6)
  const ratio = yield* pick(GEOM_RATIOS)
  const maxN = Math.abs(ratio) === 2 ? 7 : 6
  const n = yield* int(4, maxN)
  const nth = first * ratio ** (n - 1)
  yield* skipWhen(Math.abs(nth) > 4000)
  const terms = [first, first * ratio, first * ratio * ratio]
  const list = terms.map(t => signed(t)).join(', ')
  return {
    tokens: prose`Find term ${subscript('a', `${n}`)} of the geometric sequence ${num(`${list}, …`)}.`,
    answer: Answer.Decimal({ value: `${nth}` }),
    hint: 'Find the common ratio r = a_2 ÷ a_1, then use a_n = a_1 × r^(n − 1).',
    steps: [
      `a_1 = ${first}, common ratio r = ${signed(ratio)}`,
      `a_${n} = ${first} × (${signed(ratio)})^${n - 1} = ${signed(nth)}`,
    ],
  }
})

export const sequencesTopic: Topic = {
  id: 'sequences',
  strand: 'Algebra and functions',
  subStrand: SEQUENCES,
  title: 'Arithmetic & geometric sequences',
  sample: prose`Find term ${subscript('a', '10')} of the arithmetic sequence ${num('3, 7, 11, 15, …')}.`,
  levels: [
    {
      description: 'Find the next term of an arithmetic sequence',
      generate: seqArithmeticNext,
    },
    {
      description: 'Find the nth term a_n of an arithmetic sequence',
      generate: seqArithmeticNth,
    },
    {
      description: 'Find the sum S_n of the first n terms of an arithmetic series',
      generate: seqArithmeticSum,
    },
    {
      description: 'Find the nth term of a geometric sequence',
      generate: seqGeometricNth,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  evaluateExpressions,
  oneStepEquations,
  twoStepEquations,
  linearInequalitiesTopic,
  simultaneousEquations,
  quadraticEquations,
  logarithmsTopic,
  sequencesTopic,
]
