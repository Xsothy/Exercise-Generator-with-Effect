import { type Array, Effect } from 'effect'

import {
  type Generator,
  int,
  pick,
  properFraction,
  skipWhen,
} from '../generator'
import {
  Answer,
  type Token,
  frac,
  fractionAnswer,
  mixed,
  num,
  op,
} from '../problem'
import * as Rational from '../rational'
import type { Topic } from '../topic'

const NEGATIVE_NUMBERS = 'Integers and negative numbers'

type Range = readonly [min: number, max: number]

type Operation = '+' | '−'
type Operations = Array.NonEmptyReadonlyArray<Operation>

/** A number as it is printed in the question, together with its exact value. */
type Operand = Readonly<{ token: Token; value: Rational.Rational }>

/** A negative number after an operation sign is put in brackets, so its minus
 *  can never be read as a subtraction: `5 − (−9)`. */
const question = (
  a: Operand,
  operation: Operation,
  b: Operand,
): ReadonlyArray<Token> =>
  b.value.n < 0
    ? [a.token, op(operation), op('('), b.token, op(')')]
    : [a.token, op(operation), b.token]

const apply = (
  a: Rational.Rational,
  operation: Operation,
  b: Rational.Rational,
): Rational.Rational =>
  operation === '+' ? Rational.add(a, b) : Rational.subtract(a, b)

/** The token for `-value`, drawn as a fraction, a mixed number or a whole
 *  number, the same way as `value`. */
const negatedToken = (value: Rational.Rational): Token => {
  if (value.d === 1) {
    return num(-value.n)
  }
  const { whole, n, d } = Rational.toMixed(value)
  return whole === 0 ? frac(-n, d) : mixed(-whole, n, d)
}

const negate = (operand: Operand, isNegative: boolean): Operand =>
  isNegative
    ? {
        token: negatedToken(operand.value),
        value: Rational.make(-operand.value.n, operand.value.d),
      }
    : operand

/** Whether an operand is drawn positive, negative, or either at random. */
type Sign = 'Positive' | 'Negative' | 'Either'

const drawSign = (sign: Sign): Effect.Effect<boolean> =>
  sign === 'Either'
    ? Effect.map(int(0, 1), coin => coin === 1)
    : Effect.succeed(sign === 'Negative')

type Denominators = 'Any' | 'Same' | 'Different'

type SignedLevel = Readonly<{
  operand: Generator<Operand>
  /** Which operands are drawn negative. */
  negatives: Readonly<{ a: Sign; b: Sign }>
  operations: Operations
  answer: (value: Rational.Rational) => Answer
  denominators?: Denominators
  /** Keeps only questions whose answer is below zero. */
  isNegativeAnswer?: boolean
}>

const signedLevel = ({
  operand,
  negatives,
  operations,
  answer,
  denominators = 'Any',
  isNegativeAnswer = false,
}: SignedLevel): Generator =>
  Effect.gen(function* () {
    const a = negate(yield* operand, yield* drawSign(negatives.a))
    const b = negate(yield* operand, yield* drawSign(negatives.b))
    const isSame = a.value.d === b.value.d
    yield* skipWhen(
      (denominators === 'Same' && !isSame) ||
        (denominators === 'Different' && isSame),
    )
    const operation = yield* pick(operations)
    const value = apply(a.value, operation, b.value)
    yield* skipWhen(isNegativeAnswer && value.n >= 0)
    return { tokens: question(a, operation, b), answer: answer(value) }
  })

// INTEGERS

const integer = ([min, max]: Range): Generator<Operand> =>
  Effect.map(int(min, max), n => ({ token: num(n), value: Rational.make(n) }))

const integerAnswer = (value: Rational.Rational): Answer =>
  Answer.Decimal({ value: `${value.n}` })

const integerLevel = (
  range: Range,
  level: Omit<SignedLevel, 'operand' | 'answer'>,
): Generator =>
  signedLevel({ ...level, operand: integer(range), answer: integerAnswer })

const SMALL: Range = [1, 20]
const TWO_DIGITS: Range = [10, 99]

const ALL_OPS: Operations = ['+', '−']

const bracketedOperand = (operand: Operand): ReadonlyArray<Token> =>
  operand.value.n < 0 ? [op('('), operand.token, op(')')] : [operand.token]

/** A three-term chain of signed integers, e.g., `−12 + 7 − (−5)`. */
const integerChain: Generator = Effect.gen(function* () {
  const a = negate(yield* integer(SMALL), yield* drawSign('Either'))
  const b = negate(yield* integer(SMALL), yield* drawSign('Either'))
  const c = negate(yield* integer(SMALL), yield* drawSign('Either'))
  yield* skipWhen(a.value.n >= 0 && b.value.n >= 0 && c.value.n >= 0)
  const op1 = yield* pick(ALL_OPS)
  const op2 = yield* pick(ALL_OPS)
  const value = apply(apply(a.value, op1, b.value), op2, c.value)
  return {
    tokens: [
      a.token,
      op(op1),
      ...bracketedOperand(b),
      op(op2),
      ...bracketedOperand(c),
    ],
    answer: integerAnswer(value),
  }
})

export const integers: Topic = {
  id: 'integer-add-subtract',
  strand: 'Number',
  subStrand: NEGATIVE_NUMBERS,
  title: 'Adding and subtracting integers',
  sample: [num(-8), op('+'), num(3)],
  levels: [
    {
      description: 'Subtract to below zero (e.g., 3 − 8)',
      generate: integerLevel(SMALL, {
        negatives: { a: 'Positive', b: 'Positive' },
        operations: ['−'],
        isNegativeAnswer: true,
      }),
    },
    {
      description: 'Add to a negative number (e.g., −8 + 3)',
      generate: integerLevel(SMALL, {
        negatives: { a: 'Negative', b: 'Positive' },
        operations: ['+'],
      }),
    },
    {
      description: 'Add a negative number (e.g., 4 + (−9))',
      generate: integerLevel(SMALL, {
        negatives: { a: 'Either', b: 'Negative' },
        operations: ['+'],
      }),
    },
    {
      description: 'Subtract a negative number (e.g., 5 − (−9))',
      generate: integerLevel(SMALL, {
        negatives: { a: 'Either', b: 'Negative' },
        operations: ['−'],
      }),
    },
    {
      description: 'Add and subtract 2-digit integers (e.g., −27 − (−45))',
      generate: integerLevel(TWO_DIGITS, {
        negatives: { a: 'Either', b: 'Either' },
        operations: ['+', '−'],
      }),
    },
    {
      description: 'Chain three signed integers (e.g., −12 + 7 − (−5))',
      generate: integerChain,
    },
  ],
}

// FRACTIONS

const fraction = ({ n, d }: Rational.Rational): Operand => ({
  token: frac(n, d),
  value: Rational.make(n, d),
})

const mixedNumber = (whole: number, { n, d }: Rational.Rational): Operand => ({
  token: mixed(whole, n, d),
  value: Rational.make(whole * d + n, d),
})

const fractionLevel = (
  operand: Generator<Operand>,
  level: Omit<SignedLevel, 'operand' | 'answer'>,
): Generator =>
  signedLevel({
    ...level,
    operand,
    answer: value => fractionAnswer(value, 'simplest', 'Signed'),
  })

/** A proper fraction, not necessarily in lowest terms, with a denominator
 *  from 3 to 12, so two of them often share a denominator. */
const anyProper: Generator<Operand> = Effect.gen(function* () {
  const d = yield* int(3, 12)
  const n = yield* int(1, d - 1)
  return fraction({ n, d })
})

const proper: Generator<Operand> = Effect.map(properFraction(2, 10), fraction)

const mixedOperand: Generator<Operand> = Effect.gen(function* () {
  const whole = yield* int(1, 3)
  return mixedNumber(whole, yield* properFraction(2, 6))
})

export const fractions: Topic = {
  id: 'signed-fraction-add-subtract',
  strand: 'Number',
  subStrand: NEGATIVE_NUMBERS,
  title: 'Adding and subtracting negative fractions',
  sample: [frac(-3, 4), op('+'), frac(5, 6)],
  levels: [
    {
      description: 'Subtract to below zero, same denominator (e.g., 1/5 − 4/5)',
      generate: fractionLevel(anyProper, {
        negatives: { a: 'Positive', b: 'Positive' },
        operations: ['−'],
        isNegativeAnswer: true,
        denominators: 'Same',
      }),
    },
    {
      description:
        'Subtract to below zero, different denominators (e.g., 1/3 − 3/4)',
      generate: fractionLevel(proper, {
        denominators: 'Different',
        negatives: { a: 'Positive', b: 'Positive' },
        operations: ['−'],
        isNegativeAnswer: true,
      }),
    },
    {
      description: 'Add to a negative fraction (e.g., −3/4 + 5/6)',
      generate: fractionLevel(proper, {
        denominators: 'Different',
        negatives: { a: 'Negative', b: 'Positive' },
        operations: ['+'],
      }),
    },
    {
      description: 'Add a negative fraction (e.g., 1/2 + (−2/3))',
      generate: fractionLevel(proper, {
        denominators: 'Different',
        negatives: { a: 'Either', b: 'Negative' },
        operations: ['+'],
      }),
    },
    {
      description: 'Subtract a negative fraction (e.g., 1/2 − (−2/3))',
      generate: fractionLevel(proper, {
        denominators: 'Different',
        negatives: { a: 'Either', b: 'Negative' },
        operations: ['−'],
      }),
    },
    {
      description:
        'Add and subtract negative mixed numbers (e.g., −2 1/3 − 1 1/2)',
      generate: fractionLevel(mixedOperand, {
        denominators: 'Different',
        negatives: { a: 'Either', b: 'Either' },
        operations: ['+', '−'],
      }),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [integers, fractions]
