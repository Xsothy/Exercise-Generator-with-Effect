import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import { Answer, prose, text } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Multiplication and division'

const GROUP_ITEMS: readonly [string, ...ReadonlyArray<string>] = [
  'boxes',
  'bags',
  'baskets',
  'trays',
  'crates',
  'packs',
]

const OBJECT_ITEMS: readonly [string, ...ReadonlyArray<string>] = [
  'pencils',
  'apples',
  'stickers',
  'muffins',
  'marbles',
  'crayons',
  'books',
  'cookies',
]

const NAMES: readonly [string, ...ReadonlyArray<string>] = [
  'Dara',
  'Maya',
  'Sok',
  'Lina',
  'Ben',
  'Nora',
  'Toby',
  'Ana',
]

const equalGroupsLevel: Generator = Effect.gen(function* () {
  const groups = yield* int(2, 9)
  const perGroup = yield* int(3, 12)
  const container = yield* pick(GROUP_ITEMS)
  const object = yield* pick(OBJECT_ITEMS)
  const total = groups * perGroup

  return {
    tokens: prose`There are ${groups} ${text(container)} with ${perGroup} ${text(object)} in each. How many ${text(object)} are there in total?`,
    answer: Answer.Decimal({ value: `${total}` }),
    hint: 'Equal groups mean multiplication: multiply the number of groups by how many are in each group.',
    steps: [
      `${groups} groups of ${perGroup}`,
      `${groups} × ${perGroup} = ${total} ${object}`,
    ],
  }
})

const arraysRowsLevel: Generator = Effect.gen(function* () {
  const rows = yield* int(3, 12)
  const cols = yield* int(4, 15)
  const isSeats = (yield* int(0, 1)) === 0
  const total = rows * cols

  return isSeats
    ? {
        tokens: prose`A hall has ${rows} rows of chairs with ${cols} chairs in each row. How many chairs are there altogether?`,
        answer: Answer.Decimal({ value: `${total}` }),
        hint: 'Multiply the number of rows by the number of chairs in each row.',
        steps: [`${rows} rows × ${cols} chairs = ${total} chairs`],
      }
    : {
        tokens: prose`A gardener plants ${rows} rows of seedlings with ${cols} seedlings in each row. How many seedlings are planted in all?`,
        answer: Answer.Decimal({ value: `${total}` }),
        hint: 'To count a rectangular array, multiply rows by seedlings per row.',
        steps: [`${rows} × ${cols} = ${total} seedlings`],
      }
})

const fairSharingLevel: Generator = Effect.gen(function* () {
  const isRemainder = (yield* int(0, 1)) === 1
  const name = yield* pick(NAMES)
  const object = yield* pick(OBJECT_ITEMS)
  const container = yield* pick(GROUP_ITEMS)

  if (isRemainder) {
    const divisor = yield* int(3, 9)
    const quotient = yield* int(3, 12)
    const remainder = yield* int(1, divisor - 1)
    const total = divisor * quotient + remainder
    return {
      tokens: prose`${text(name)} packs ${total} ${text(object)} into ${text(container)} of ${divisor}. How many full ${text(container)} can be filled?`,
      answer: Answer.Decimal({ value: `${quotient}` }),
      hint: `Divide ${total} by ${divisor}. The whole-number quotient gives the full ${container}.`,
      steps: [
        `${divisor} × ${quotient} = ${divisor * quotient}`,
        `${total} ÷ ${divisor} = ${quotient} remainder ${remainder}, so ${quotient} full ${container} can be filled.`,
      ],
    }
  }

  const divisor = yield* int(2, 12)
  const each = yield* int(3, 15)
  const total = divisor * each
  return {
    tokens: prose`${text(name)} shares ${total} ${text(object)} equally among ${divisor} friends. How many ${text(object)} does each friend get?`,
    answer: Answer.Decimal({ value: `${each}` }),
    hint: `Fair sharing means division: divide ${total} by ${divisor}.`,
    steps: [
      `${total} ÷ ${divisor} = ${each}`,
      `Check: ${each} × ${divisor} = ${total}`,
    ],
  }
})

const multiStepMulDivLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 1)
  const object = yield* pick(OBJECT_ITEMS)
  const container = yield* pick(GROUP_ITEMS)

  if (mode === 0) {
    const boxes = yield* int(3, 9)
    const perBox = yield* int(6, 14)
    const total = boxes * perBox
    const extra = yield* int(4, 24)
    const finalTotal = total + extra
    return {
      tokens: prose`A shop receives ${boxes} ${text(container)} of ${perBox} ${text(object)} and already had ${extra} on the shelf. How many ${text(object)} does the shop have now?`,
      answer: Answer.Decimal({ value: `${finalTotal}` }),
      hint: 'Multiply to find the new items first, then add the ones already on the shelf.',
      steps: [
        `New items: ${boxes} × ${perBox} = ${total}`,
        `Total now: ${total} + ${extra} = ${finalTotal} ${object}`,
      ],
    }
  }

  const boxes = yield* int(3, 8)
  const perBox = yield* int(8, 16)
  const friends = yield* int(2, 6)
  const total = boxes * perBox
  yield* skipWhen(total % friends !== 0)
  const each = total / friends
  return {
    tokens: prose`A teacher buys ${boxes} ${text(container)} of ${perBox} ${text(object)} and divides them equally among ${friends} tables. How many ${text(object)} does each table receive?`,
    answer: Answer.Decimal({ value: `${each}` }),
    hint: 'Find the total first by multiplying, then divide equally among the tables.',
    steps: [
      `Total ${object}: ${boxes} × ${perBox} = ${total}`,
      `Per table: ${total} ÷ ${friends} = ${each}`,
    ],
  }
})

export const multiplyDivideWordProblems: Topic = {
  id: 'multiply-divide-word-problems',
  strand: 'Number',
  subStrand: SUB_STRAND,
  title: 'Multiplication & division word problems',
  sample: prose`There are ${4} boxes with ${7} pencils in each. How many pencils in total?`,
  levels: [
    {
      description: 'Equal groups multiplication stories',
      generate: equalGroupsLevel,
    },
    {
      description: 'Rectangular arrays and rows word problems',
      generate: arraysRowsLevel,
    },
    {
      description: 'Fair sharing and division with full-group remainders',
      generate: fairSharingLevel,
    },
    {
      description: 'Two-step multiplication, addition, and sharing stories',
      generate: multiStepMulDivLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [multiplyDivideWordProblems]
