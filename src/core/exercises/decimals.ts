import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import {
  Answer,
  type Comparison,
  MINUS,
  blank,
  formatDecimal,
  num,
  op,
  prose,
  text,
} from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Decimals'

const decimalToken = (scaled: number, scale: number) =>
  num(Number(formatDecimal(scaled, scale)))

// ADDING AND SUBTRACTING DECIMALS

const addTenthsLevel: Generator = Effect.gen(function* () {
  const a = yield* int(11, 99)
  const b = yield* int(11, 99)
  yield* skipWhen(a % 10 === 0 || b % 10 === 0)
  const sum = a + b
  const aText = formatDecimal(a, 1)
  const bText = formatDecimal(b, 1)
  const sumText = formatDecimal(sum, 1)

  return {
    tokens: [decimalToken(a, 1), op('+'), decimalToken(b, 1)],
    answer: Answer.Decimal({ value: sumText }),
    hint: 'Line up the decimal points, add the tenths first, and carry into the ones if needed.',
    steps: [
      `Add tenths: ${a % 10} tenths + ${b % 10} tenths = ${(a % 10) + (b % 10)} tenths`,
      `${aText} + ${bText} = ${sumText}`,
    ],
  }
})

const subTenthsLevel: Generator = Effect.gen(function* () {
  const b = yield* int(11, 79)
  const diff = yield* int(4, 79)
  const a = b + diff
  yield* skipWhen(a % 10 === 0 || b % 10 === 0 || diff % 10 === 0)
  const aText = formatDecimal(a, 1)
  const bText = formatDecimal(b, 1)
  const diffText = formatDecimal(diff, 1)

  return {
    tokens: [decimalToken(a, 1), op(MINUS), decimalToken(b, 1)],
    answer: Answer.Decimal({ value: diffText }),
    hint: 'Line up the decimal points and subtract tenths from tenths, borrowing 1 one (= 10 tenths) if needed.',
    steps: [
      `Line up the decimal points: ${aText} ${MINUS} ${bText}`,
      `${aText} ${MINUS} ${bText} = ${diffText}`,
    ],
  }
})

const addHundredthsLevel: Generator = Effect.gen(function* () {
  const a = yield* int(105, 995)
  const b = yield* int(105, 995)
  yield* skipWhen(a % 10 === 0 || b % 10 === 0)
  const sum = a + b
  const aText = formatDecimal(a, 2)
  const bText = formatDecimal(b, 2)
  const sumText = formatDecimal(sum, 2)

  return {
    tokens: [decimalToken(a, 2), op('+'), decimalToken(b, 2)],
    answer: Answer.Decimal({ value: sumText }),
    hint: 'Line up the decimal points, then add hundredths, tenths, and ones from right to left.',
    steps: [
      `Add hundredths, tenths, and ones: ${aText} + ${bText}`,
      `${aText} + ${bText} = ${sumText}`,
    ],
  }
})

const subMixedDecimalsLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const b = yield* int(105, 695)
    yield* skipWhen(b % 10 === 0)
    const aTenths = yield* int(Math.floor(b / 10) + 4, 99)
    yield* skipWhen(aTenths % 10 === 0)
    const a = aTenths * 10
    const diff = a - b
    const aText = formatDecimal(aTenths, 1)
    const bText = formatDecimal(b, 2)
    const diffText = formatDecimal(diff, 2)

    return {
      tokens: [decimalToken(aTenths, 1), op(MINUS), decimalToken(b, 2)],
      answer: Answer.Decimal({ value: diffText }),
      hint: `Write ${aText} as ${aText}0 so both numbers have two decimal places, then subtract.`,
      steps: [
        `Pad with a trailing zero: ${aText} = ${aText}0`,
        `${aText}0 ${MINUS} ${bText} = ${diffText}`,
      ],
    }
  }

  const b = yield* int(105, 645)
  const diff = yield* int(35, 595)
  const a = b + diff
  yield* skipWhen(a % 10 === 0 || b % 10 === 0 || diff % 10 === 0)
  const aText = formatDecimal(a, 2)
  const bText = formatDecimal(b, 2)
  const diffText = formatDecimal(diff, 2)

  return {
    tokens: [decimalToken(a, 2), op(MINUS), decimalToken(b, 2)],
    answer: Answer.Decimal({ value: diffText }),
    hint: 'Line up the decimal points and subtract hundredths, tenths, then ones.',
    steps: [
      `Line up the decimal points: ${aText} ${MINUS} ${bText}`,
      `${aText} ${MINUS} ${bText} = ${diffText}`,
    ],
  }
})

export const decimalsAddSubtract: Topic = {
  id: 'decimals-add-subtract',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Adding and subtracting decimals',
  sample: [num(2.4), op('+'), num(1.8)],
  levels: [
    {
      description: 'Adding decimals to 1 decimal place (tenths)',
      generate: addTenthsLevel,
    },
    {
      description: 'Subtracting decimals to 1 decimal place (tenths)',
      generate: subTenthsLevel,
    },
    {
      description: 'Adding decimals to 2 decimal places (hundredths)',
      generate: addHundredthsLevel,
    },
    {
      description: 'Subtracting hundredths and mixed decimal places',
      generate: subMixedDecimalsLevel,
    },
  ],
}

// ROUNDING DECIMALS & POWERS OF 10

const roundNearestWholeLevel: Generator = Effect.gen(function* () {
  const scale = yield* pick([1, 2] as const)
  const raw = scale === 1 ? yield* int(11, 499) : yield* int(105, 4995)
  yield* skipWhen(raw % 10 === 0)
  const divisor = scale === 1 ? 10 : 100
  const half = divisor / 2
  const rounded = Math.floor((raw + half) / divisor)
  const tenthsDigit = Math.floor((raw % divisor) / (divisor / 10))
  const direction =
    tenthsDigit >= 5 ? '5 or more, so round up' : 'less than 5, so round down'
  const rawText = formatDecimal(raw, scale)

  return {
    tokens: prose`Round ${text(rawText)} to the nearest whole number.`,
    answer: Answer.Decimal({ value: `${rounded}` }),
    hint: 'Look at the tenths digit (the first digit after the decimal point).',
    steps: [
      `The tenths digit is ${tenthsDigit} (${direction}).`,
      `${rawText} rounded to the nearest whole number is ${rounded}.`,
    ],
  }
})

const roundOneDpLevel: Generator = Effect.gen(function* () {
  const scale = yield* pick([2, 3] as const)
  const raw = scale === 2 ? yield* int(101, 2999) : yield* int(1001, 19999)
  yield* skipWhen(raw % 10 === 0)
  const roundedTenths =
    scale === 2 ? Math.floor((raw + 5) / 10) : Math.floor((raw + 50) / 100)
  const hundredthsDigit =
    scale === 2 ? raw % 10 : Math.floor((raw % 100) / 10)
  const direction =
    hundredthsDigit >= 5
      ? '5 or more, so round up'
      : 'less than 5, so round down'
  const rawText = formatDecimal(raw, scale)
  const answerText = formatDecimal(roundedTenths, 1)

  return {
    tokens: prose`Round ${text(rawText)} to 1 decimal place.`,
    answer: Answer.Decimal({ value: answerText }),
    hint: 'Look at the hundredths digit (the second digit after the decimal point).',
    steps: [
      `The hundredths digit is ${hundredthsDigit} (${direction}).`,
      `${rawText} rounded to 1 decimal place is ${answerText}.`,
    ],
  }
})

const roundTwoDpLevel: Generator = Effect.gen(function* () {
  const raw = yield* int(1001, 29999)
  yield* skipWhen(raw % 10 === 0)
  const roundedHundredths = Math.floor((raw + 5) / 10)
  const thousandthsDigit = raw % 10
  const direction =
    thousandthsDigit >= 5
      ? '5 or more, so round up'
      : 'less than 5, so round down'
  const rawText = formatDecimal(raw, 3)
  const answerText = formatDecimal(roundedHundredths, 2)

  return {
    tokens: prose`Round ${text(rawText)} to 2 decimal places.`,
    answer: Answer.Decimal({ value: answerText }),
    hint: 'Look at the thousandths digit (the third digit after the decimal point).',
    steps: [
      `The thousandths digit is ${thousandthsDigit} (${direction}).`,
      `${rawText} rounded to 2 decimal places is ${answerText}.`,
    ],
  }
})

const decimalPowersOfTenLevel: Generator = Effect.gen(function* () {
  const isMultiply = (yield* int(0, 1)) === 0
  const power = yield* pick([1, 2, 3] as const)
  const factor = 10 ** power

  if (isMultiply) {
    const inScale = yield* pick([1, 2, 3] as const)
    const raw = yield* int(12, 985)
    yield* skipWhen(raw % 10 === 0)
    const outText =
      power >= inScale
        ? `${raw * 10 ** (power - inScale)}`
        : formatDecimal(raw, inScale - power)
    const inText = formatDecimal(raw, inScale)

    return {
      tokens: [decimalToken(raw, inScale), op('×'), num(factor)],
      answer: Answer.Decimal({ value: outText }),
      hint: `Multiplying by ${factor} shifts every digit ${power} ${power === 1 ? 'place' : 'places'} to the left.`,
      steps: [
        `Shift the decimal point ${power} ${power === 1 ? 'place' : 'places'} to the right.`,
        `${inText} × ${factor} = ${outText}`,
      ],
    }
  }

  const inScale =
    power === 3 ? 0 : power === 2 ? yield* pick([0, 1] as const) : yield* pick([0, 1, 2] as const)
  const raw = power === 3 ? yield* int(12, 9850) : yield* int(12, 985)
  yield* skipWhen(raw % 10 === 0)
  const outScale = inScale + power
  const inText = formatDecimal(raw, inScale)
  const outText = formatDecimal(raw, outScale)

  return {
    tokens: [decimalToken(raw, inScale), op('÷'), num(factor)],
    answer: Answer.Decimal({ value: outText }),
    hint: `Dividing by ${factor} shifts every digit ${power} ${power === 1 ? 'place' : 'places'} to the right.`,
    steps: [
      `Shift the decimal point ${power} ${power === 1 ? 'place' : 'places'} to the left.`,
      `${inText} ÷ ${factor} = ${outText}`,
    ],
  }
})

export const decimalsCompareRound: Topic = {
  id: 'decimals-compare-round',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Rounding decimals & powers of 10',
  sample: prose`Round ${text('3.68')} to 1 decimal place.`,
  levels: [
    {
      description: 'Rounding decimals to the nearest whole number',
      generate: roundNearestWholeLevel,
    },
    {
      description: 'Rounding decimals to 1 decimal place (nearest tenth)',
      generate: roundOneDpLevel,
    },
    {
      description: 'Rounding decimals to 2 decimal places (nearest hundredth)',
      generate: roundTwoDpLevel,
    },
    {
      description: 'Multiplying and dividing decimals by 10, 100 and 1,000',
      generate: decimalPowersOfTenLevel,
    },
  ],
}

// COMPARING DECIMALS

const compareScaled = (a: number, b: number): Comparison => {
  if (a < b) return '<'
  return a > b ? '>' : '='
}

const compareTenthsLevel: Generator = Effect.gen(function* () {
  const isEqual = (yield* int(1, 10)) === 1
  const a = yield* int(1, 99)
  const b = isEqual ? a : yield* int(1, 99)
  const symbol = compareScaled(a, b)
  const aText = formatDecimal(a, 1)
  const bText = formatDecimal(b, 1)
  return {
    tokens: [num(aText), blank, num(bText)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Compare the whole-number part first; if those match, compare the tenths digit.',
    steps: [`Comparing ${aText} and ${bText}: ${aText} ${symbol} ${bText}`],
  }
})

const compareHundredthsLevel: Generator = Effect.gen(function* () {
  const isEqual = (yield* int(1, 10)) === 1
  const whole = yield* int(0, 9)
  const a = whole * 100 + (yield* int(1, 99))
  const close = (yield* int(0, 1)) === 0
  const b = isEqual
    ? a
    : close
      ? whole * 100 + (yield* int(1, 99))
      : (yield* int(0, 9)) * 100 + (yield* int(1, 99))
  const symbol = compareScaled(a, b)
  const aText = formatDecimal(a, 2)
  const bText = formatDecimal(b, 2)
  return {
    tokens: [num(aText), blank, num(bText)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Compare ones first, then tenths, then hundredths.',
    steps: [`Comparing place by place: ${aText} ${symbol} ${bText}`],
  }
})

const compareMixedPlacesLevel: Generator = Effect.gen(function* () {
  const whole = yield* int(0, 8)
  const tenths = yield* int(1, 9)
  const aScaled = whole * 100 + tenths * 10
  const offset = yield* pick([-12, -5, -1, 0, 1, 5, 12] as const)
  const bScaled = Math.max(1, aScaled + offset)
  const flip = (yield* int(0, 1)) === 1
  const leftVal = flip ? bScaled : aScaled
  const rightVal = flip ? aScaled : bScaled
  const leftText = formatDecimal(leftVal, 2)
  const rightText = formatDecimal(rightVal, 2)
  const symbol = compareScaled(leftVal, rightVal)
  // Format with a trailing zero on one side occasionally to teach 0.4 = 0.40
  const padZero = (yield* int(0, 3)) === 0 && leftVal % 10 === 0
  const leftDisplay = padZero ? `${leftText}0` : leftText
  const finalRight =
    (yield* int(0, 3)) === 0 && rightVal % 10 === 0 && !padZero
      ? `${rightText}0`
      : rightText

  return {
    tokens: [num(leftDisplay), blank, num(finalRight)],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Give both numbers the same number of decimal places by adding a trailing zero (e.g. 0.4 = 0.40), then compare.',
    steps: [
      `Rewrite with hundredths: ${leftVal / 100} and ${rightVal / 100}`,
      `Therefore ${leftDisplay} ${symbol} ${finalRight}`,
    ],
  }
})

const compareDecimalExpressionsLevel: Generator = Effect.gen(function* () {
  const a = yield* int(5, 45)
  const b = yield* int(5, 45)
  const left = a + b
  const offset = yield* pick([-5, -2, 0, 2, 5] as const)
  const right = Math.max(2, left + offset)
  const d = yield* int(5, 35)
  const c = right + d
  const symbol = compareScaled(left, right)
  return {
    tokens: [
      decimalToken(a, 1),
      op('+'),
      decimalToken(b, 1),
      blank,
      decimalToken(c, 1),
      op(MINUS),
      decimalToken(d, 1),
    ],
    answer: Answer.Comparison({ value: symbol }),
    hint: 'Calculate each decimal side first, then compare the two values.',
    steps: [
      `Left side: ${formatDecimal(a, 1)} + ${formatDecimal(b, 1)} = ${formatDecimal(left, 1)}`,
      `Right side: ${formatDecimal(c, 1)} ${MINUS} ${formatDecimal(d, 1)} = ${formatDecimal(right, 1)}`,
      `So ${formatDecimal(left, 1)} ${symbol} ${formatDecimal(right, 1)}`,
    ],
  }
})

export const comparingDecimals: Topic = {
  id: 'comparing-decimals',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Comparing decimals (<, =, >)',
  sample: [num('0.4'), blank, num('0.38')],
  levels: [
    {
      description: 'Compare decimals to 1 decimal place (tenths)',
      generate: compareTenthsLevel,
    },
    {
      description: 'Compare decimals to 2 decimal places (hundredths)',
      generate: compareHundredthsLevel,
    },
    {
      description: 'Compare mixed decimal places (e.g. 0.4 vs 0.38)',
      generate: compareMixedPlacesLevel,
    },
    {
      description: 'Compare decimal addition and subtraction expressions',
      generate: compareDecimalExpressionsLevel,
    },
  ],
}

// MULTIPLYING AND DIVIDING DECIMALS

const mulTenthsWholeLevel: Generator = Effect.gen(function* () {
  const a = yield* int(11, 89)
  yield* skipWhen(a % 10 === 0)
  const b = yield* int(2, 9)
  const prod = a * b
  const prodText = formatDecimal(prod, 1)
  return {
    tokens: [decimalToken(a, 1), op('×'), num(b)],
    answer: Answer.Decimal({ value: prodText }),
    hint: `Multiply ${a} × ${b} as whole numbers first, then place 1 decimal digit back.`,
    steps: [`${a} × ${b} = ${prod}`, `1 decimal place → ${prodText}`],
  }
})

const mulHundredthsWholeLevel: Generator = Effect.gen(function* () {
  const a = yield* int(105, 495)
  yield* skipWhen(a % 10 === 0)
  const b = yield* int(2, 9)
  const prod = a * b
  const prodText = formatDecimal(prod, 2)
  return {
    tokens: [decimalToken(a, 2), op('×'), num(b)],
    answer: Answer.Decimal({ value: prodText }),
    hint: `Ignore the decimal point, multiply ${a} × ${b}, then put 2 decimal places back.`,
    steps: [`${a} × ${b} = ${prod}`, `2 decimal places → ${prodText}`],
  }
})

const mulDecimalDecimalLevel: Generator = Effect.gen(function* () {
  const a = yield* int(2, 49)
  const b = yield* int(2, 29)
  yield* skipWhen(a % 10 === 0 || b % 10 === 0)
  const prod = a * b
  const aText = formatDecimal(a, 1)
  const bText = formatDecimal(b, 1)
  const prodText = formatDecimal(prod, 2)
  return {
    tokens: [decimalToken(a, 1), op('×'), decimalToken(b, 1)],
    answer: Answer.Decimal({ value: prodText }),
    hint: `Multiply ${a} × ${b}, then put 2 decimal places back (1 + 1 = 2).`,
    steps: [`${a} × ${b} = ${prod}`, `${aText} × ${bText} = ${prodText}`],
  }
})

const divDecimalWholeLevel: Generator = Effect.gen(function* () {
  const divisor = yield* int(2, 9)
  const scale = yield* pick([1, 2] as const)
  const quotientScaled =
    scale === 1 ? yield* int(11, 89) : yield* int(105, 395)
  yield* skipWhen(quotientScaled % 10 === 0)
  const dividendScaled = quotientScaled * divisor
  const dividendText = formatDecimal(dividendScaled, scale)
  const quotientText = formatDecimal(quotientScaled, scale)
  return {
    tokens: [decimalToken(dividendScaled, scale), op('÷'), num(divisor)],
    answer: Answer.Decimal({ value: quotientText }),
    hint: `Divide ${dividendScaled} by ${divisor}, keeping the decimal point lined up directly above.`,
    steps: [
      `${dividendScaled} ÷ ${divisor} = ${quotientScaled}`,
      `${dividendText} ÷ ${divisor} = ${quotientText}`,
    ],
  }
})

export const decimalsMultiplyDivide: Topic = {
  id: 'decimals-multiply-divide',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Multiplying & dividing decimals',
  sample: [num(2.4), op('×'), num(3)],
  levels: [
    {
      description: 'Multiplying tenths by a single-digit whole number',
      generate: mulTenthsWholeLevel,
    },
    {
      description: 'Multiplying hundredths by a single-digit whole number',
      generate: mulHundredthsWholeLevel,
    },
    {
      description: 'Multiplying two tenths decimals (e.g. 1.4 × 0.6)',
      generate: mulDecimalDecimalLevel,
    },
    {
      description: 'Dividing decimals by whole numbers (exact quotients)',
      generate: divDecimalWholeLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  decimalsAddSubtract,
  decimalsCompareRound,
  comparingDecimals,
  decimalsMultiplyDivide,
]
