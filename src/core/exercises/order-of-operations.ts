import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import { Answer, MINUS, num, op, power, signed } from '../problem'
import type { Topic } from '../topic'

const SUB_STRAND = 'Multiplication and division'

const L1_KINDS: Array.NonEmptyReadonlyArray<'AddMul' | 'SubMul' | 'MulAdd'> = [
  'AddMul',
  'SubMul',
  'MulAdd',
]

const L2_KINDS: Array.NonEmptyReadonlyArray<'BracketMul' | 'MulBracket' | 'BracketDiv'> = [
  'BracketMul',
  'MulBracket',
  'BracketDiv',
]

const L3_KINDS: Array.NonEmptyReadonlyArray<'MulPowAdd' | 'BracketPowSub' | 'PowAddMul'> = [
  'MulPowAdd',
  'BracketPowSub',
  'PowAddMul',
]

const L4_KINDS: Array.NonEmptyReadonlyArray<'NestedPow' | 'NegSquare' | 'ScalePow'> = [
  'NestedPow',
  'NegSquare',
  'ScalePow',
]

const level1: Generator = Effect.gen(function* () {
  const kind = yield* pick(L1_KINDS)
  const b = yield* int(2, 9)
  const c = yield* int(2, 9)
  const product = b * c

  if (kind === 'AddMul') {
    const a = yield* int(3, 30)
    const answer = a + product
    return {
      tokens: [num(a), op('+'), num(b), op('×'), num(c)],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Multiply before adding.',
      steps: [
        `First multiply: ${b} × ${c} = ${product}`,
        `Then add: ${a} + ${product} = ${answer}`,
      ],
    }
  }

  if (kind === 'SubMul') {
    const extra = yield* int(2, 28)
    const a = product + extra
    return {
      tokens: [num(a), op(MINUS), num(b), op('×'), num(c)],
      answer: Answer.Decimal({ value: `${extra}` }),
      hint: 'Multiply before subtracting.',
      steps: [
        `First multiply: ${b} × ${c} = ${product}`,
        `Then subtract: ${a} ${MINUS} ${product} = ${extra}`,
      ],
    }
  }

  const a = yield* int(3, 25)
  const answer = product + a
  return {
    tokens: [num(b), op('×'), num(c), op('+'), num(a)],
    answer: Answer.Decimal({ value: `${answer}` }),
    hint: 'Work out the multiplication first, then add.',
    steps: [
      `First multiply: ${b} × ${c} = ${product}`,
      `Then add: ${product} + ${a} = ${answer}`,
    ],
  }
})

const level2: Generator = Effect.gen(function* () {
  const kind = yield* pick(L2_KINDS)

  if (kind === 'BracketMul') {
    const a = yield* int(2, 12)
    const b = yield* int(2, 12)
    const c = yield* int(2, 9)
    const sum = a + b
    const answer = sum * c
    return {
      tokens: [op('('), num(a), op('+'), num(b), op(')'), op('×'), num(c)],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Work out the expression inside the brackets first.',
      steps: [
        `Inside brackets: ${a} + ${b} = ${sum}`,
        `Then multiply: ${sum} × ${c} = ${answer}`,
      ],
    }
  }

  if (kind === 'MulBracket') {
    const a = yield* int(2, 9)
    const b = yield* int(6, 18)
    const c = yield* int(2, b - 2)
    const diff = b - c
    const answer = a * diff
    return {
      tokens: [num(a), op('×'), op('('), num(b), op(MINUS), num(c), op(')')],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Subtract inside the brackets before multiplying.',
      steps: [
        `Inside brackets: ${b} ${MINUS} ${c} = ${diff}`,
        `Then multiply: ${a} × ${diff} = ${answer}`,
      ],
    }
  }

  const d = yield* int(2, 9)
  const q = yield* int(2, 12)
  const total = d * q
  const a = yield* int(2, total - 2)
  const b = total - a
  return {
    tokens: [op('('), num(a), op('+'), num(b), op(')'), op('÷'), num(d)],
    answer: Answer.Decimal({ value: `${q}` }),
    hint: 'Add inside the brackets first, then divide.',
    steps: [
      `Inside brackets: ${a} + ${b} = ${total}`,
      `Then divide: ${total} ÷ ${d} = ${q}`,
    ],
  }
})

const level3: Generator = Effect.gen(function* () {
  const kind = yield* pick(L3_KINDS)

  if (kind === 'MulPowAdd') {
    const a = yield* int(2, 7)
    const b = yield* int(2, 7)
    const c = yield* int(2, 20)
    const sq = b * b
    const prod = a * sq
    const answer = prod + c
    return {
      tokens: [num(a), op('×'), power(`${b}`, '2'), op('+'), num(c)],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Evaluate the power before multiplying and adding.',
      steps: [
        `Power first: ${b}² = ${sq}`,
        `Multiply: ${a} × ${sq} = ${prod}`,
        `Add: ${prod} + ${c} = ${answer}`,
      ],
    }
  }

  if (kind === 'BracketPowSub') {
    const a = yield* int(2, 6)
    const b = yield* int(1, 5)
    const sum = a + b
    const sq = sum * sum
    const c = yield* int(2, Math.min(25, sq - 2))
    const answer = sq - c
    return {
      tokens: [
        op('('),
        num(a),
        op('+'),
        num(b),
        power(')', '2'),
        op(MINUS),
        num(c),
      ],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Work inside the brackets first, then square, then subtract.',
      steps: [
        `Inside brackets: ${a} + ${b} = ${sum}`,
        `Square: ${sum}² = ${sq}`,
        `Subtract: ${sq} ${MINUS} ${c} = ${answer}`,
      ],
    }
  }

  const a = yield* int(2, 9)
  const b = yield* int(2, 8)
  const c = yield* int(2, 8)
  const sq = a * a
  const prod = b * c
  const answer = sq + prod
  return {
    tokens: [power(`${a}`, '2'), op('+'), num(b), op('×'), num(c)],
    answer: Answer.Decimal({ value: `${answer}` }),
    hint: 'Evaluate the power and the multiplication before adding.',
    steps: [
      `Power: ${a}² = ${sq}`,
      `Multiply: ${b} × ${c} = ${prod}`,
      `Add: ${sq} + ${prod} = ${answer}`,
    ],
  }
})

const level4: Generator = Effect.gen(function* () {
  const kind = yield* pick(L4_KINDS)

  if (kind === 'NestedPow') {
    const a = yield* int(3, 18)
    const b = yield* int(2, 6)
    const c = yield* int(3, 7)
    const d = yield* int(2, c * c - 2)
    const sq = c * c
    const inner = sq - d
    const prod = b * inner
    const answer = a + prod
    return {
      tokens: [
        num(a),
        op('+'),
        num(b),
        op('×'),
        op('('),
        power(`${c}`, '2'),
        op(MINUS),
        num(d),
        op(')'),
      ],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Start inside the brackets by evaluating the power, then subtract, multiply, and add.',
      steps: [
        `Power inside brackets: ${c}² = ${sq}`,
        `Inside brackets: ${sq} ${MINUS} ${d} = ${inner}`,
        `Multiply: ${b} × ${inner} = ${prod}`,
        `Add: ${a} + ${prod} = ${answer}`,
      ],
    }
  }

  if (kind === 'NegSquare') {
    const a = yield* int(2, 7)
    const b = yield* int(a + 2, a + 8)
    const c = yield* int(2, 7)
    const d = yield* int(2, 8)
    const diff = a - b
    const sq = diff * diff
    const prod = c * d
    const answer = sq + prod
    return {
      tokens: [
        power(`(${a} ${MINUS} ${b})`, '2'),
        op('+'),
        num(c),
        op('×'),
        num(d),
      ],
      answer: Answer.Decimal({ value: `${answer}` }),
      hint: 'Subtract inside the brackets first — squaring a negative number gives a positive result.',
      steps: [
        `Inside brackets: ${a} ${MINUS} ${b} = ${signed(diff)}`,
        `Square: (${signed(diff)})² = ${sq}`,
        `Multiply: ${c} × ${d} = ${prod}`,
        `Add: ${sq} + ${prod} = ${answer}`,
      ],
    }
  }

  const a = yield* int(2, 6)
  const b = yield* int(2, 6)
  const c = yield* int(2, 9)
  const sq = b * b
  const inner = sq + c
  const prod = a * inner
  const d = yield* int(3, 25)
  yield* skipWhen(prod - d <= 0)
  const answer = prod - d
  return {
    tokens: [
      num(a),
      op('×'),
      op('('),
      power(`${b}`, '2'),
      op('+'),
      num(c),
      op(')'),
      op(MINUS),
      num(d),
    ],
    answer: Answer.Decimal({ value: `${answer}` }),
    hint: 'Work inside the brackets (power then addition), then multiply, then subtract.',
    steps: [
      `Power inside brackets: ${b}² = ${sq}`,
      `Inside brackets: ${sq} + ${c} = ${inner}`,
      `Multiply: ${a} × ${inner} = ${prod}`,
      `Subtract: ${prod} ${MINUS} ${d} = ${answer}`,
    ],
  }
})

export const orderOfOperations: Topic = {
  id: 'order-of-operations',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Order of operations (brackets and powers)',
  sample: [num(5), op('+'), num(3), op('×'), power('2', '2')],
  levels: [
    {
      description: 'Addition and subtraction with multiplication (e.g., 4 + 3 × 5)',
      generate: level1,
    },
    {
      description: 'Expressions with brackets (e.g., (4 + 3) × 5)',
      generate: level2,
    },
    {
      description: 'Expressions with powers and brackets (e.g., 2 × 3² + 5)',
      generate: level3,
    },
    {
      description: 'Multi-step expressions with nested brackets, powers, and negatives',
      generate: level4,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [orderOfOperations]
