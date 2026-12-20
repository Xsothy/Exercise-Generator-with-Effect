import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import {
  Answer,
  type Comparison,
  MINUS,
  blank,
  num,
  op,
  prose,
  text,
} from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Counting, number names, place value'

const roundToNearest = (value: number, place: number): number =>
  Math.round(value / place) * place

const formatThousands = (value: number): string =>
  value.toLocaleString('en-US')

const compareNumbers = (left: number, right: number): Comparison => {
  if (left < right) return '<'
  return left > right ? '>' : '='
}

// PLACE VALUE & ROUNDING

const tensAndOnesLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  const tens = yield* int(1, 9)
  const ones = yield* int(1, 9)
  yield* skipWhen(tens === ones)
  const value = tens * 10 + ones

  if (mode === 0) {
    const askTens = (yield* int(0, 1)) === 0
    const digit = askTens ? tens : ones
    const digitValue = askTens ? tens * 10 : ones
    const placeName = askTens ? 'tens' : 'ones'
    return {
      tokens: prose`What is the value of the digit ${digit} in ${value}?`,
      answer: Answer.Decimal({ value: `${digitValue}` }),
      hint: `Check whether ${digit} is in the tens place or the ones place.`,
      steps: [
        `${value} = ${tens * 10} + ${ones}`,
        `The digit ${digit} is in the ${placeName} place, so its value is ${digitValue}.`,
      ],
    }
  }

  return {
    tokens: prose`Write the number made of ${tens} ${text(tens === 1 ? 'ten' : 'tens')} and ${ones} ${text(ones === 1 ? 'one' : 'ones')}.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: `Multiply the tens by 10, then add the ones.`,
    steps: [
      `${tens} tens = ${tens * 10}`,
      `${tens * 10} + ${ones} = ${value}`,
    ],
  }
})

const hundredsExpandedLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  const hundreds = yield* int(1, 9)
  const tens = yield* int(1, 9)
  const ones = yield* int(1, 9)
  yield* skipWhen(hundreds === tens || tens === ones || hundreds === ones)
  const value = hundreds * 100 + tens * 10 + ones

  if (mode === 0) {
    const pos = yield* int(0, 2)
    const digit = pos === 0 ? hundreds : pos === 1 ? tens : ones
    const digitValue = pos === 0 ? hundreds * 100 : pos === 1 ? tens * 10 : ones
    const placeName = pos === 0 ? 'hundreds' : pos === 1 ? 'tens' : 'ones'
    return {
      tokens: prose`What is the value of the digit ${digit} in ${value}?`,
      answer: Answer.Decimal({ value: `${digitValue}` }),
      hint: `Break ${value} into hundreds, tens, and ones.`,
      steps: [
        `${value} = ${hundreds * 100} + ${tens * 10} + ${ones}`,
        `The digit ${digit} is in the ${placeName} place, so its value is ${digitValue}.`,
      ],
    }
  }

  return {
    tokens: prose`Write ${hundreds * 100} ${op('+')} ${tens * 10} ${op('+')} ${ones} as a single number.`,
    answer: Answer.Decimal({ value: `${value}` }),
    hint: 'Combine the hundreds, tens, and ones digits in order.',
    steps: [
      `${hundreds} hundreds, ${tens} tens, and ${ones} ones`,
      `${hundreds * 100} + ${tens * 10} + ${ones} = ${value}`,
    ],
  }
})

const roundTenHundredLevel: Generator = Effect.gen(function* () {
  const place = yield* pick([10, 100] as const)
  const value = place === 10 ? yield* int(14, 989) : yield* int(115, 989)
  yield* skipWhen(value % place === 0)
  const rounded = roundToNearest(value, place)
  const checkDigit =
    place === 10 ? value % 10 : Math.floor((value % 100) / 10)
  const direction = checkDigit >= 5 ? '5 or more, so round up' : 'less than 5, so round down'

  return {
    tokens: prose`Round ${value} to the nearest ${place}.`,
    answer: Answer.Decimal({ value: `${rounded}` }),
    hint: `Look at the digit immediately to the right of the ${place === 10 ? 'tens' : 'hundreds'} place.`,
    steps: [
      `The deciding digit is ${checkDigit} (${direction}).`,
      `${value} rounded to the nearest ${place} is ${rounded}.`,
    ],
  }
})

const multiDigitRoundLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const place = yield* pick([100, 1000] as const)
    const value = yield* int(1150, 98850)
    yield* skipWhen(value % place === 0)
    const rounded = roundToNearest(value, place)
    const checkDigit =
      place === 100
        ? Math.floor((value % 100) / 10)
        : Math.floor((value % 1000) / 100)
    const direction =
      checkDigit >= 5 ? '5 or more, so round up' : 'less than 5, so round down'
    return {
      tokens: prose`Round ${text(formatThousands(value))} to the nearest ${text(formatThousands(place))}.`,
      answer: Answer.Decimal({ value: `${rounded}` }),
      hint: `Check the digit to the right of the ${place === 100 ? 'hundreds' : 'thousands'} place.`,
      steps: [
        `The deciding digit is ${checkDigit} (${direction}).`,
        `${formatThousands(value)} rounded to the nearest ${formatThousands(place)} is ${formatThousands(rounded)}.`,
      ],
    }
  }

  const th = yield* int(1, 9)
  const h = yield* int(1, 9)
  const t = yield* int(1, 9)
  const o = yield* int(1, 9)
  yield* skipWhen(new Set([th, h, t, o]).size < 4)
  const value = th * 1000 + h * 100 + t * 10 + o
  const pos = yield* int(0, 2)
  const digit = pos === 0 ? th : pos === 1 ? h : t
  const digitValue = pos === 0 ? th * 1000 : pos === 1 ? h * 100 : t * 10
  const placeName =
    pos === 0 ? 'thousands' : pos === 1 ? 'hundreds' : 'tens'
  return {
    tokens: prose`What is the value of the digit ${digit} in ${text(formatThousands(value))}?`,
    answer: Answer.Decimal({ value: `${digitValue}` }),
    hint: `Identify the place column of ${digit}: thousands, hundreds, tens, or ones.`,
    steps: [
      `${formatThousands(value)} = ${th * 1000} + ${h * 100} + ${t * 10} + ${o}`,
      `The digit ${digit} is in the ${placeName} place, worth ${digitValue}.`,
    ],
  }
})

export const placeValueAndRounding: Topic = {
  id: 'place-value-and-rounding',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Place value & rounding',
  sample: prose`Round ${467} to the nearest ${100}.`,
  levels: [
    {
      description: 'Tens and ones: digit values and composing two-digit numbers',
      generate: tensAndOnesLevel,
    },
    {
      description: 'Hundreds, tens and ones: digit values and expanded form',
      generate: hundredsExpandedLevel,
    },
    {
      description: 'Rounding whole numbers to the nearest 10 and 100',
      generate: roundTenHundredLevel,
    },
    {
      description: 'Multi-digit place value and rounding to the nearest 1,000',
      generate: multiDigitRoundLevel,
    },
  ],
}

// COMPARING WHOLE NUMBERS

const compareTwoDigitLevel: Generator = Effect.gen(function* () {
  const isEqual = (yield* int(1, 10)) === 1
  const a = yield* int(10, 99)
  const b = isEqual ? a : yield* int(10, 99)
  const symbol = compareNumbers(a, b)
  return {
    tokens: [num(a), blank, num(b)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Compare the tens digits first; if they match, compare the ones digits.',
    steps: [
      `${a} has ${Math.floor(a / 10)} tens; ${b} has ${Math.floor(b / 10)} tens`,
      `Therefore ${a} ${symbol} ${b}`,
    ],
  }
})

const compareThreeDigitLevel: Generator = Effect.gen(function* () {
  const sameHundreds = (yield* int(0, 1)) === 0
  const h = yield* int(1, 9)
  const a = h * 100 + (yield* int(0, 99))
  const b = sameHundreds
    ? h * 100 + (yield* int(0, 99))
    : (yield* int(1, 9)) * 100 + (yield* int(0, 99))
  const symbol = compareNumbers(a, b)
  return {
    tokens: [num(a), blank, num(b)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Compare from left to right: hundreds first, then tens, then ones.',
    steps: [`Comparing place by place: ${a} ${symbol} ${b}`],
  }
})

const compareMultiDigitLevel: Generator = Effect.gen(function* () {
  const digits = yield* pick([4, 5] as const)
  const min = digits === 4 ? 1000 : 10000
  const max = digits === 4 ? 9999 : 99999
  const a = yield* int(min, max)
  const closePair = (yield* int(0, 1)) === 0
  const delta = yield* pick([-1000, -100, -10, 0, 10, 100, 1000] as const)
  const b = closePair
    ? Math.max(min, Math.min(max, a + delta))
    : yield* int(min, max)
  const symbol = compareNumbers(a, b)
  return {
    tokens: [num(a), blank, num(b)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Line up the place values from the left and find the first digit that differs.',
    steps: [
      `Compare ${formatThousands(a)} and ${formatThousands(b)} from the leftmost digit`,
      `Therefore ${formatThousands(a)} ${symbol} ${formatThousands(b)}`,
    ],
  }
})

const compareExpressionsLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const a = yield* int(12, 65)
    const b = yield* int(8, 35)
    const left = a + b
    const offset = yield* pick([-5, -3, -1, 0, 1, 3, 5] as const)
    const right = left + offset
    const d = yield* int(10, 35)
    const c = right + d
    const symbol = compareNumbers(left, right)
    return {
      tokens: [num(a), op('+'), num(b), blank, num(c), op(MINUS), num(d)],
      answer: Answer.Comparison({ value: symbol }),
      hint: 'Work out the value of each side first, then compare the two results.',
      steps: [
        `Left side: ${a} + ${b} = ${left}`,
        `Right side: ${c} ${MINUS} ${d} = ${right}`,
        `Since ${left} ${symbol} ${right}, the sign is ${symbol}`,
      ],
    }
  }

  const a = yield* int(3, 12)
  const b = yield* int(3, 12)
  const c = yield* int(3, 12)
  const d = yield* int(3, 12)
  yield* skipWhen(a === c && b === d)
  const left = a * b
  const right = c * d
  const symbol = compareNumbers(left, right)
  return {
    tokens: [num(a), op('×'), num(b), blank, num(c), op('×'), num(d)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Calculate both products first, then compare them.',
    steps: [
      `Left side: ${a} × ${b} = ${left}`,
      `Right side: ${c} × ${d} = ${right}`,
      `Since ${left} ${symbol} ${right}, the sign is ${symbol}`,
    ],
  }
})

export const comparingWholeNumbers: Topic = {
  id: 'comparing-whole-numbers',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Comparing whole numbers',
  sample: [num(428), blank, num(482)],
  levels: [
    {
      description: 'Compare two-digit numbers using <, = and >',
      generate: compareTwoDigitLevel,
    },
    {
      description: 'Compare three-digit numbers using <, = and >',
      generate: compareThreeDigitLevel,
    },
    {
      description: 'Compare four- and five-digit numbers using <, = and >',
      generate: compareMultiDigitLevel,
    },
    {
      description: 'Compare addition, subtraction, and multiplication expressions',
      generate: compareExpressionsLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  placeValueAndRounding,
  comparingWholeNumbers,
]
