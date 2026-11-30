import { Array, Effect, Option } from 'effect'

import { type Generator, int, skipWhen } from '../generator'
import {
  Answer,
  type Cell,
  MINUS,
  type Problem,
  blankCell,
  cell,
  prose,
  table,
  variable,
} from '../problem'
import type { Topic } from '../topic'

type Range = readonly [min: number, max: number]

/** A rule `y = slope × x + intercept`, which a slope of 1 writes as `x`. */
type Rule = Readonly<{ slope: number; intercept: number }>

/** The row a question leaves one value out of: the outputs `y`, or the inputs
 *  `x` when the question asks which input gives a known output. */
type Missing = 'Output' | 'Input'

const COLUMNS = 5

const outputOf = (rule: Rule, x: number): number =>
  rule.slope * x + rule.intercept

const numberText = (value: number): string =>
  value < 0 ? `${MINUS}${-value}` : `${value}`

const addendText = (intercept: number): string =>
  intercept < 0 ? ` ${MINUS} ${-intercept}` : ` + ${intercept}`

const ruleText = ({ slope, intercept }: Rule): string => {
  const term = slope === 1 ? 'x' : `${numberText(slope)}x`
  return `y = ${term}${intercept === 0 ? '' : addendText(intercept)}`
}

/** One row of the table: its label, then its values, with the value at
 *  `blankAt` left out for the answer. */
const rowOf = (
  label: string,
  values: ReadonlyArray<number>,
  blankAt: Option.Option<number>,
): ReadonlyArray<Cell> => [
  cell(label),
  ...Array.map(values, (value, index) =>
    Option.exists(blankAt, column => column === index)
      ? blankCell
      : cell(value),
  ),
]

/** A function table of consecutive inputs starting at `first`, with the value
 *  in `column` of the `missing` row left out. Its answer is that value. */
const functionTable = (
  rule: Rule,
  first: number,
  missing: Missing,
  column: number,
): Problem => {
  const inputs = Array.makeBy(COLUMNS, index => first + index)
  const outputs = Array.map(inputs, x => outputOf(rule, x))
  const blankInput = missing === 'Input' ? Option.some(column) : Option.none()
  const blankOutput = missing === 'Output' ? Option.some(column) : Option.none()
  const answer =
    missing === 'Input' ? first + column : outputOf(rule, first + column)

  return {
    tokens: [
      ...prose`Complete the table for ${variable(ruleText(rule))}.`,
      table([rowOf('x', inputs, blankInput), rowOf('y', outputs, blankOutput)]),
    ],
    answer: Answer.Decimal({ value: `${answer}` }),
  }
}

/** A table question whose rule and table are drawn from `rule`, `starts` and
 *  `column` in the seeded random source. */
const tableLevel = (
  rule: Generator<Rule>,
  [min, max]: Range,
  missing: Missing,
): Generator =>
  Effect.gen(function* () {
    const chosen = yield* rule
    const first = yield* int(min, max)
    const column = yield* int(0, COLUMNS - 1)
    return functionTable(chosen, first, missing, column)
  })

/** Adding a number to x: `y = x + 4`. */
const addRule: Generator<Rule> = Effect.map(int(1, 9), intercept => ({
  slope: 1,
  intercept,
}))

/** Multiplying x by a number: `y = 4x`. */
const scaleRule: Generator<Rule> = Effect.map(int(2, 9), slope => ({
  slope,
  intercept: 0,
}))

/** Multiplying x and then adding a number: `y = 3x + 2`. */
const twoStepRule: Generator<Rule> = Effect.gen(function* () {
  const slope = yield* int(2, 9)
  const intercept = yield* int(1, 9)
  return { slope, intercept }
})

/** A rule whose added number may be negative, so its outputs can be too. */
const signedRule: Generator<Rule> = Effect.gen(function* () {
  const slope = yield* int(2, 9)
  const intercept = yield* int(-9, 9)
  yield* skipWhen(intercept === 0)
  return { slope, intercept }
})

export const completeFunctionTable: Topic = {
  id: 'function-table',
  strand: 'Algebra and functions',
  subStrand: 'Coordinates and linear graphs',
  title: 'Complete the function table',
  sample: functionTable({ slope: 3, intercept: 2 }, 1, 'Output', 2).tokens,
  levels: [
    {
      description: 'Complete a table for y = x + a number (e.g., y = x + 4)',
      generate: tableLevel(addRule, [1, 10], 'Output'),
    },
    {
      description: 'Complete a table for y = a number times x (e.g., y = 4x)',
      generate: tableLevel(scaleRule, [1, 10], 'Output'),
    },
    {
      description: 'Complete a table for a two-step rule (e.g., y = 3x + 2)',
      generate: tableLevel(twoStepRule, [1, 10], 'Output'),
    },
    {
      description:
        'Find a missing input from its output (e.g., y = 3x + 2 when y = 17)',
      generate: tableLevel(twoStepRule, [1, 10], 'Input'),
    },
    {
      description:
        'Complete a table with negative numbers (e.g., y = 2x − 5 with x = −3)',
      generate: tableLevel(signedRule, [-6, 2], 'Output'),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [completeFunctionTable]
