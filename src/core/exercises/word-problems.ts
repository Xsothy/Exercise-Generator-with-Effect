import { type Array, Effect } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import { Answer, type Token, prose } from '../problem'
import type { Topic } from '../topic'

type Range = readonly [min: number, max: number]

/** The words of a word problem with its numbers left out, filled in when a
 *  question is drawn. Each is written so that both numbers are at least 2,
 *  which keeps every noun plural. */
type Wording = (a: number, b: number) => ReadonlyArray<Token>

type Wordings = Array.NonEmptyReadonlyArray<Wording>

/** Putting two amounts together: the answer is `a + b`. */
const JOIN: Wordings = [
  (a, b) =>
    prose`Mia has ${a} marbles and gets ${b} more. How many marbles does Mia have now?`,
  (a, b) =>
    prose`There are ${a} children on the bus. ${b} more get on. How many children are on the bus now?`,
  (a, b) =>
    prose`A baker makes ${a} loaves in the morning and ${b} in the afternoon. How many loaves is that altogether?`,
  (a, b) =>
    prose`Leo reads ${a} pages on Monday and ${b} pages on Tuesday. How many pages does Leo read in all?`,
  (a, b) =>
    prose`A garden has ${a} red flowers and ${b} yellow flowers. How many flowers are there altogether?`,
]

/** Taking an amount away: the answer is `a − b`. */
const TAKE_AWAY: Wordings = [
  (a, b) =>
    prose`There are ${a} birds on a fence. ${b} fly away. How many birds are left?`,
  (a, b) =>
    prose`Sam has ${a} stickers and gives ${b} to a friend. How many stickers does Sam have left?`,
  (a, b) =>
    prose`A shop has ${a} apples and sells ${b}. How many apples are left?`,
  (a, b) =>
    prose`A bus has ${a} people on it. At the next stop, ${b} get off. How many people are still on the bus?`,
  (a, b) =>
    prose`Nia has ${a} balloons and ${b} of them pop. How many balloons does Nia have left?`,
]

/** Comparing two amounts: the answer is the difference `a − b`. */
const COMPARE: Wordings = [
  (a, b) =>
    prose`Sam has ${a} stickers and Ana has ${b}. How many more stickers does Sam have than Ana?`,
  (a, b) =>
    prose`A red rope is ${a} cm long and a blue rope is ${b} cm long. How much longer is the red rope?`,
  (a, b) =>
    prose`Class A collected ${a} cans and class B collected ${b}. How many fewer cans did class B collect?`,
  (a, b) =>
    prose`One tower is ${a} blocks tall and another is ${b} blocks tall. How many blocks taller is the first tower?`,
]

type Story = 'Join' | 'TakeAway' | 'Compare'

const STORIES: Readonly<
  Record<
    Story,
    Readonly<{ wordings: Wordings; answer: (a: number, b: number) => number }>
  >
> = {
  Join: { wordings: JOIN, answer: (a, b) => a + b },
  TakeAway: { wordings: TAKE_AWAY, answer: (a, b) => a - b },
  Compare: { wordings: COMPARE, answer: (a, b) => a - b },
}

/** The numbers a level uses: both are drawn from `range`, and neither they
 *  nor the answer go above `ceiling`. */
type Numbers = Readonly<{ range: Range; ceiling: number }>

const WITHIN_TWENTY: Numbers = { range: [2, 20], ceiling: 20 }
const TWO_DIGITS: Numbers = { range: [10, 99], ceiling: 99 }

/** A word problem from one of `stories`. A subtraction always leaves at
 *  least 2, so the answer's noun stays plural too. */
const wordProblem = (
  stories: Array.NonEmptyReadonlyArray<Story>,
  { range: [min, max], ceiling }: Numbers,
): Generator =>
  Effect.gen(function* () {
    const { wordings, answer } = STORIES[yield* pick(stories)]
    const wording = yield* pick(wordings)
    const a = yield* int(min, max)
    const b = yield* int(min, max)
    const value = answer(a, b)
    yield* skipWhen(value < 2 || value > ceiling)
    return {
      tokens: wording(a, b),
      answer: Answer.Decimal({ value: `${value}` }),
    }
  })

export const addSubtractWordProblems: Topic = {
  id: 'add-subtract-word-problems',
  strand: 'Number',
  subStrand: 'Addition and subtraction',
  title: 'Addition and subtraction word problems',
  sample: prose`Mia has ${7} marbles and gets ${5} more. How many marbles does Mia have now?`,
  levels: [
    {
      description:
        'Join two amounts within 20 (e.g., Mia has 7 marbles and gets 5 more)',
      generate: wordProblem(['Join'], WITHIN_TWENTY),
    },
    {
      description:
        'Take away within 20 (e.g., 15 birds on a fence and 6 fly away)',
      generate: wordProblem(['TakeAway'], WITHIN_TWENTY),
    },
    {
      description:
        'Choose to add or take away, within 20 (e.g., Sam has 14 stickers and gives 5 to a friend)',
      generate: wordProblem(['Join', 'TakeAway'], WITHIN_TWENTY),
    },
    {
      description:
        'Add or take away 2-digit numbers (e.g., 46 people on a bus and 18 get off)',
      generate: wordProblem(['Join', 'TakeAway'], TWO_DIGITS),
    },
    {
      description:
        'Find how many more (e.g., Sam has 83 stickers and Ana has 47)',
      generate: wordProblem(['Compare'], TWO_DIGITS),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [addSubtractWordProblems]
