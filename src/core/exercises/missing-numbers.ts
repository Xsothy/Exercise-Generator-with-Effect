import { Effect } from 'effect'

import { int, skipWhen } from '../generator'
import { Answer, MINUS, blank, num, op } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Addition and subtraction'

const missingAddWithin20: Generator = Effect.gen(function* () {
  const a = yield* int(1, 15)
  const b = yield* int(1, 15)
  const sum = a + b
  yield* skipWhen(sum > 20 || sum < 5)
  const blankFirst = (yield* int(0, 1)) === 0
  if (blankFirst) {
    return {
      tokens: [blank, op('+'), num(b), op('='), num(sum)],
      answer: Answer.Decimal({ value: `${a}` }),
      hint: `Subtract ${b} from ${sum} to find the missing addend.`,
      steps: [`${sum} ${MINUS} ${b} = ${a}`, `Check: ${a} + ${b} = ${sum}`],
    }
  }
  return {
    tokens: [num(a), op('+'), blank, op('='), num(sum)],
    answer: Answer.Decimal({ value: `${b}` }),
    hint: `Count on from ${a} to ${sum}, or compute ${sum} − ${a}.`,
    steps: [`${sum} ${MINUS} ${a} = ${b}`, `Check: ${a} + ${b} = ${sum}`],
  }
})

const missingAddSubWithin100: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 3)
  if (mode === 0) {
    const a = yield* int(11, 65)
    const b = yield* int(8, 99 - a)
    const sum = a + b
    return {
      tokens: [num(a), op('+'), blank, op('='), num(sum)],
      answer: Answer.Decimal({ value: `${b}` }),
      hint: `Use the inverse operation: subtract ${a} from ${sum}.`,
      steps: [`${sum} ${MINUS} ${a} = ${b}`, `Check: ${a} + ${b} = ${sum}`],
    }
  }
  if (mode === 1) {
    const a = yield* int(8, 65)
    const b = yield* int(11, 99 - a)
    const sum = a + b
    return {
      tokens: [blank, op('+'), num(b), op('='), num(sum)],
      answer: Answer.Decimal({ value: `${a}` }),
      hint: `Use the inverse operation: subtract ${b} from ${sum}.`,
      steps: [`${sum} ${MINUS} ${b} = ${a}`, `Check: ${a} + ${b} = ${sum}`],
    }
  }
  if (mode === 2) {
    const start = yield* int(25, 99)
    const removed = yield* int(7, start - 5)
    const result = start - removed
    return {
      tokens: [num(start), op(MINUS), blank, op('='), num(result)],
      answer: Answer.Decimal({ value: `${removed}` }),
      hint: `Find the difference between ${start} and ${result}.`,
      steps: [
        `${start} ${MINUS} ${result} = ${removed}`,
        `Check: ${start} ${MINUS} ${removed} = ${result}`,
      ],
    }
  }
  const result = yield* int(12, 60)
  const removed = yield* int(8, 99 - result)
  const start = result + removed
  return {
    tokens: [blank, op(MINUS), num(removed), op('='), num(result)],
    answer: Answer.Decimal({ value: `${start}` }),
    hint: `Add ${removed} back to ${result} to find the starting number.`,
    steps: [
      `${result} + ${removed} = ${start}`,
      `Check: ${start} ${MINUS} ${removed} = ${result}`,
    ],
  }
})

const missingFactorLevel: Generator = Effect.gen(function* () {
  const a = yield* int(2, 12)
  const b = yield* int(2, 12)
  const product = a * b
  const blankFirst = (yield* int(0, 1)) === 0
  if (blankFirst) {
    return {
      tokens: [blank, op('×'), num(b), op('='), num(product)],
      answer: Answer.Decimal({ value: `${a}` }),
      hint: `Divide ${product} by ${b} to find the missing factor.`,
      steps: [`${product} ÷ ${b} = ${a}`, `Check: ${a} × ${b} = ${product}`],
    }
  }
  return {
    tokens: [num(a), op('×'), blank, op('='), num(product)],
    answer: Answer.Decimal({ value: `${b}` }),
    hint: `Divide ${product} by ${a} to find the missing factor.`,
    steps: [`${product} ÷ ${a} = ${b}`, `Check: ${a} × ${b} = ${product}`],
  }
})

const missingDivisionAndMixedLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 2)
  if (mode === 0) {
    const divisor = yield* int(2, 12)
    const quotient = yield* int(2, 12)
    const dividend = divisor * quotient
    return {
      tokens: [num(dividend), op('÷'), blank, op('='), num(quotient)],
      answer: Answer.Decimal({ value: `${divisor}` }),
      hint: `Divide ${dividend} by ${quotient} to find the missing divisor.`,
      steps: [
        `${dividend} ÷ ${quotient} = ${divisor}`,
        `Check: ${dividend} ÷ ${divisor} = ${quotient}`,
      ],
    }
  }
  if (mode === 1) {
    const divisor = yield* int(2, 12)
    const quotient = yield* int(2, 12)
    const dividend = divisor * quotient
    return {
      tokens: [blank, op('÷'), num(divisor), op('='), num(quotient)],
      answer: Answer.Decimal({ value: `${dividend}` }),
      hint: `Multiply ${quotient} by ${divisor} to find the missing dividend.`,
      steps: [
        `${quotient} × ${divisor} = ${dividend}`,
        `Check: ${dividend} ÷ ${divisor} = ${quotient}`,
      ],
    }
  }
  const a = yield* int(3, 15)
  const b = yield* int(3, 15)
  const product = a * b
  return {
    tokens: [num(a), op('×'), blank, op('='), num(product)],
    answer: Answer.Decimal({ value: `${b}` }),
    hint: `Use division as the inverse of multiplication: ${product} ÷ ${a}.`,
    steps: [`${product} ÷ ${a} = ${b}`, `Check: ${a} × ${b} = ${product}`],
  }
})

export const missingNumberEquations: Topic = {
  id: 'missing-number-equations',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Missing numbers & fact families',
  sample: [num(8), op('+'), blank, op('='), num(15)],
  levels: [
    {
      description: 'Number bonds and missing addends within 20',
      generate: missingAddWithin20,
    },
    {
      description: 'Missing numbers in addition and subtraction within 100',
      generate: missingAddSubWithin100,
    },
    {
      description: 'Missing factors in multiplication facts up to 12 × 12',
      generate: missingFactorLevel,
    },
    {
      description: 'Missing numbers in division and mixed multiplication facts',
      generate: missingDivisionAndMixedLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [missingNumberEquations]
