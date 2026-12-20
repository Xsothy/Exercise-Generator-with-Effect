import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import { Answer, MINUS, formatDecimal, prose, text } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Sets, money'

const moneyStr = (cents: number): string => {
  const whole = Math.floor(Math.abs(cents) / 100)
  const rem = `${Math.abs(cents) % 100}`.padStart(2, '0')
  return `$${whole}.${rem}`
}

const decimalAnswer = (cents: number) =>
  Answer.Decimal({ value: formatDecimal(cents, 2) })

// COUNTING MONEY & MAKING CHANGE

const countCoinsNotesLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  if (mode === 0) {
    const quarters = yield* int(1, 5)
    const dimes = yield* int(0, 4)
    const nickels = yield* int(0, 3)
    const pennies = yield* int(0, 4)
    yield* skipWhen(dimes + nickels + pennies === 0)
    const totalCents = quarters * 25 + dimes * 10 + nickels * 5 + pennies
    const parts: Array<string> = [
      `${quarters} ${quarters === 1 ? 'quarter' : 'quarters'}`,
    ]
    if (dimes > 0) parts.push(`${dimes} ${dimes === 1 ? 'dime' : 'dimes'}`)
    if (nickels > 0)
      parts.push(`${nickels} ${nickels === 1 ? 'nickel' : 'nickels'}`)
    if (pennies > 0)
      parts.push(`${pennies} ${pennies === 1 ? 'penny' : 'pennies'}`)

    return {
      tokens: prose`How much money in dollars is ${text(parts.join(', '))}?`,
      answer: decimalAnswer(totalCents),
      hint: 'Quarter = 25¢, dime = 10¢, nickel = 5¢, penny = 1¢. Add them up, then convert cents to dollars (÷ 100).',
      steps: [
        `Total cents: ${quarters * 25} + ${dimes * 10} + ${nickels * 5} + ${pennies} = ${totalCents}¢`,
        `In dollars: ${moneyStr(totalCents)}`,
      ],
    }
  }

  const tens = yield* int(0, 2)
  const fives = yield* int(0, 3)
  const ones = yield* int(1, 4)
  const quarters = yield* int(1, 3)
  yield* skipWhen(tens + fives === 0)
  const totalCents = (tens * 10 + fives * 5 + ones) * 100 + quarters * 25
  const parts: Array<string> = []
  if (tens > 0) parts.push(`${tens} × $10`)
  if (fives > 0) parts.push(`${fives} × $5`)
  parts.push(`${ones} × $1`)
  parts.push(`${quarters} ${quarters === 1 ? 'quarter' : 'quarters'}`)

  return {
    tokens: prose`Find the total value in dollars of ${text(parts.join(', '))}.`,
    answer: decimalAnswer(totalCents),
    hint: 'Add the dollar bills first, then add the quarters (each quarter = $0.25).',
    steps: [
      `Bills: $${tens * 10 + fives * 5 + ones}`,
      `Coins: ${moneyStr(quarters * 25)}`,
      `Total: ${moneyStr(totalCents)}`,
    ],
  }
})

const changeFromSmallBillLevel: Generator = Effect.gen(function* () {
  const billDollars = yield* pick([1, 5, 10] as const)
  const billCents = billDollars * 100
  const priceCents =
    billDollars === 1
      ? yield* int(15, 95)
      : yield* int(125, billCents - 25)
  yield* skipWhen(priceCents % 5 !== 0)
  const changeCents = billCents - priceCents

  return {
    tokens: prose`An item costs ${text(moneyStr(priceCents))}. You pay with a ${text(`$${billDollars}`)} bill. How much change (in dollars) should you get?`,
    answer: decimalAnswer(changeCents),
    hint: `Subtract ${moneyStr(priceCents)} from ${moneyStr(billCents)}, or count up from ${moneyStr(priceCents)} to $${billDollars}.`,
    steps: [
      `${moneyStr(billCents)} ${MINUS} ${moneyStr(priceCents)} = ${moneyStr(changeCents)}`,
    ],
  }
})

const changeFromLargeBillLevel: Generator = Effect.gen(function* () {
  const billDollars = yield* pick([20, 50] as const)
  const billCents = billDollars * 100
  const itemA = (yield* int(8, 28)) * 25
  const itemB = (yield* int(6, 26)) * 25
  const totalCents = itemA + itemB
  yield* skipWhen(totalCents >= billCents - 100)
  const changeCents = billCents - totalCents

  return {
    tokens: prose`You buy a notebook for ${text(moneyStr(itemA))} and a pen set for ${text(moneyStr(itemB))}. You pay with a ${text(`$${billDollars}`)} note. What is your change in dollars?`,
    answer: decimalAnswer(changeCents),
    hint: 'Add both item prices first, then subtract the total from the bill amount.',
    steps: [
      `Total cost: ${moneyStr(itemA)} + ${moneyStr(itemB)} = ${moneyStr(totalCents)}`,
      `Change: ${moneyStr(billCents)} ${MINUS} ${moneyStr(totalCents)} = ${moneyStr(changeCents)}`,
    ],
  }
})

const hundredBillChangeLevel: Generator = Effect.gen(function* () {
  const billCents = 10000
  const a = (yield* int(45, 110)) * 25
  const b = (yield* int(35, 95)) * 25
  const c = (yield* int(20, 65)) * 25
  const totalCents = a + b + c
  yield* skipWhen(totalCents >= billCents - 200)
  const changeCents = billCents - totalCents

  return {
    tokens: prose`A shopper buys three items costing ${text(moneyStr(a))}, ${text(moneyStr(b))}, and ${text(moneyStr(c))}, and pays with $100. How much change is returned (in dollars)?`,
    answer: decimalAnswer(changeCents),
    hint: 'Add all three prices carefully in dollars and cents, then subtract from $100.00.',
    steps: [
      `Total = ${moneyStr(a)} + ${moneyStr(b)} + ${moneyStr(c)} = ${moneyStr(totalCents)}`,
      `Change = $100.00 ${MINUS} ${moneyStr(totalCents)} = ${moneyStr(changeCents)}`,
    ],
  }
})

export const countingMoneyChange: Topic = {
  id: 'counting-money-change',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Counting money & making change',
  sample: prose`Pay $${10} for a ${text('$6.45')} item. How much change do you get?`,
  levels: [
    {
      description: 'Totaling mixed coins and dollar bills',
      generate: countCoinsNotesLevel,
    },
    {
      description: 'Making change from $1, $5, and $10 bills',
      generate: changeFromSmallBillLevel,
    },
    {
      description: 'Two-item totals and change from $20 and $50 bills',
      generate: changeFromLargeBillLevel,
    },
    {
      description: 'Three-item shopping totals and change from $100',
      generate: hundredBillChangeLevel,
    },
  ],
}

// MONEY & SHOPPING WORD PROBLEMS

const SHOP_ITEMS: readonly [string, ...ReadonlyArray<string>] = [
  'apples',
  'notebooks',
  'pencils',
  'muffins',
  'toy cars',
  'juice boxes',
  'markers',
  'sandwiches',
]

const oneStepMoneyLevel: Generator = Effect.gen(function* () {
  const isAdd = (yield* int(0, 1)) === 0
  const item = yield* pick(SHOP_ITEMS)
  if (isAdd) {
    const qty = yield* int(2, 9)
    const unitCents = (yield* int(3, 18)) * 25
    const totalCents = qty * unitCents
    return {
      tokens: prose`${qty} ${text(item)} cost ${text(moneyStr(unitCents))} each. What is the total cost in dollars?`,
      answer: decimalAnswer(totalCents),
      hint: `Multiply the quantity (${qty}) by the price of one (${moneyStr(unitCents)}).`,
      steps: [`${qty} × ${moneyStr(unitCents)} = ${moneyStr(totalCents)}`],
    }
  }

  const savedCents = (yield* int(15, 60)) * 25
  const spendCents = (yield* int(4, 14)) * 25
  yield* skipWhen(spendCents >= savedCents)
  const leftCents = savedCents - spendCents
  return {
    tokens: prose`Mia has ${text(moneyStr(savedCents))} and spends ${text(moneyStr(spendCents))} on ${text(item)}. How many dollars does she have left?`,
    answer: decimalAnswer(leftCents),
    hint: `Subtract the money spent from what Mia started with.`,
    steps: [
      `${moneyStr(savedCents)} ${MINUS} ${moneyStr(spendCents)} = ${moneyStr(leftCents)}`,
    ],
  }
})

const unitPriceLevel: Generator = Effect.gen(function* () {
  const item = yield* pick(SHOP_ITEMS)
  const qty = yield* int(2, 8)
  const unitCents = (yield* int(4, 24)) * 25
  const totalCents = qty * unitCents

  return {
    tokens: prose`A pack of ${qty} ${text(item)} costs ${text(moneyStr(totalCents))}. How much does 1 cost in dollars?`,
    answer: decimalAnswer(unitCents),
    hint: `Divide the total price by the number of items (${qty}).`,
    steps: [`${moneyStr(totalCents)} ÷ ${qty} = ${moneyStr(unitCents)}`],
  }
})

const twoStepShoppingLevel: Generator = Effect.gen(function* () {
  const itemA = yield* pick(SHOP_ITEMS)
  const itemB = yield* pick(SHOP_ITEMS)
  yield* skipWhen(itemA === itemB)
  const qtyA = yield* int(2, 5)
  const priceA = (yield* int(3, 12)) * 25
  const priceB = (yield* int(4, 18)) * 25
  const totalCents = qtyA * priceA + priceB

  return {
    tokens: prose`Ben buys ${qtyA} ${text(itemA)} at ${text(moneyStr(priceA))} each and 1 box of ${text(itemB)} for ${text(moneyStr(priceB))}. What is his total bill in dollars?`,
    answer: decimalAnswer(totalCents),
    hint: `Multiply ${qtyA} × ${moneyStr(priceA)} first, then add ${moneyStr(priceB)}.`,
    steps: [
      `${qtyA} × ${moneyStr(priceA)} = ${moneyStr(qtyA * priceA)}`,
      `${moneyStr(qtyA * priceA)} + ${moneyStr(priceB)} = ${moneyStr(totalCents)}`,
    ],
  }
})

const budgetAndSplitLevel: Generator = Effect.gen(function* () {
  const isDiscount = (yield* int(0, 1)) === 0
  if (isDiscount) {
    const pct = yield* pick([10, 20, 25, 50] as const)
    const unitStep = pct === 25 ? 400 : pct === 20 ? 500 : pct === 10 ? 1000 : 200
    const priceCents = (yield* int(1, 8)) * unitStep
    const discountCents = Math.round((priceCents * pct) / 100)
    const saleCents = priceCents - discountCents

    return {
      tokens: prose`A jacket priced at ${text(moneyStr(priceCents))} is on sale for ${pct}% off. What is the sale price in dollars?`,
      answer: decimalAnswer(saleCents),
      hint: `Find ${pct}% of ${moneyStr(priceCents)}, then subtract that discount from the original price.`,
      steps: [
        `Discount = ${pct}% of ${moneyStr(priceCents)} = ${moneyStr(discountCents)}`,
        `Sale price = ${moneyStr(priceCents)} ${MINUS} ${moneyStr(discountCents)} = ${moneyStr(saleCents)}`,
      ],
    }
  }

  const friends = yield* int(2, 6)
  const shareCents = (yield* int(8, 36)) * 25
  const totalBillCents = friends * shareCents
  return {
    tokens: prose`${friends} friends split a lunch bill of ${text(moneyStr(totalBillCents))} equally. How much does each friend pay in dollars?`,
    answer: decimalAnswer(shareCents),
    hint: `Divide the total bill equally by ${friends}.`,
    steps: [`${moneyStr(totalBillCents)} ÷ ${friends} = ${moneyStr(shareCents)}`],
  }
})

export const moneyWordProblems: Topic = {
  id: 'money-word-problems',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Money & shopping word problems',
  sample: prose`${3} notebooks cost ${text('$2.25')} each. What is the total cost?`,
  levels: [
    {
      description: 'One-step buying and spending word problems',
      generate: oneStepMoneyLevel,
    },
    {
      description: 'Unit price: finding the cost of one item',
      generate: unitPriceLevel,
    },
    {
      description: 'Two-step shopping bills with mixed items',
      generate: twoStepShoppingLevel,
    },
    {
      description: 'Sale discounts and splitting bills equally',
      generate: budgetAndSplitLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  countingMoneyChange,
  moneyWordProblems,
]
