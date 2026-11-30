/// <reference types="vite/client" />
import { Array, Effect, pipe } from 'effect'
import { describe, expect, test } from 'vitest'

import { Catalog, Problem } from '.'
import pinnedLevels from './pinned-levels.json'

type PinnedLevel = Readonly<{
  topicId: string
  level: number
  questions: ReadonlyArray<string>
}>

/** Every published level, with the questions and model answers a part at
 *  that level drew from `PIN_SEED` when the level shipped. A worksheet link
 *  holds each part's topic, level and count plus the seed, so these must
 *  never change: a level is never renumbered, redefined or removed, and the
 *  way a part draws from the seed is part of the link format. New levels go
 *  after a topic's last level, and `pnpm pin:record` pins them once they
 *  ship. It only ever adds levels that have no pin yet. */
const PINNED: ReadonlyArray<PinnedLevel> = pinnedLevels

const PIN_SEED = 'pin'

const answerForm = (answer: Problem.Answer): string =>
  Problem.Answer.match<string>(answer, {
    Decimal: () => 'decimal',
    Rounded: () => 'rounded',
    Remainder: () => 'remainder',
    Comparison: () => 'comparison',
    Choice: () => 'choice',
    Ratio: ({ form }) => `ratio, ${form}`,
    // NOTE: times were pinned before any other check rule existed, so only
    // an any-order layout says how it is marked.
    Boxes: ({ pieces, rule }) =>
      `boxes ${pieces
        .map(piece => (piece._tag === 'Box' ? `[${piece.field}]` : piece.text))
        .join(' ')}${rule._tag === 'AnyOrder' ? ', any order' : ''}`,
    // NOTE: unsigned fractions were pinned before signs existed, so only a
    // signed one says so.
    Fraction: ({ form, sign }) =>
      `fraction, ${form}${sign === 'Signed' ? ', signed' : ''}`,
  })

/** A question and its model answer, including how strictly the answer's form
 *  is judged, which changes the boxes and the marking but not the text. */
const pinLine = (problem: Problem.Problem): string =>
  pipe(
    Problem.answerTokens(problem.answer),
    Array.map(Problem.tokenText),
    Array.join(' '),
    answer =>
      `${Problem.questionText(problem)} → ${answer} (${answerForm(problem.answer)})`,
  )

/** All the questions a part at this level can hold, so a change that only
 *  shows after the first few draws is still caught. */
const partQuestions = (topicId: string, level: number) =>
  pipe(
    Catalog.generateWorksheet({
      topicId,
      level,
      count: Catalog.MAX_QUESTIONS,
      seed: PIN_SEED,
    }),
    Effect.runSync,
    Array.map(pinLine),
  )

describe('Pinned levels', () => {
  test.each(PINNED)(
    '$topicId level $level still draws the same questions from its seed',
    ({ topicId, level, questions }) => {
      expect(partQuestions(topicId, level)).toStrictEqual(questions)
    },
  )
})

const unpinnedLevels = (): ReadonlyArray<PinnedLevel> =>
  Catalog.topics.flatMap(topic =>
    topic.levels.flatMap((_, index) =>
      PINNED.some(pin => pin.topicId === topic.id && pin.level === index + 1)
        ? []
        : [
            {
              topicId: topic.id,
              level: index + 1,
              questions: partQuestions(topic.id, index + 1),
            },
          ],
    ),
  )

test.runIf(import.meta.env.MODE === 'pin-record')(
  'pins every level that has no pin yet',
  async () => {
    const added = unpinnedLevels()
    console.log(
      `Pinned ${added.length} new level(s)${added
        .map(
          ({ topicId, level }) => `
  ${topicId} level ${level}`,
        )
        .join('')}`,
    )
    await expect(
      `${JSON.stringify([...PINNED, ...added], null, 2)}
`,
    ).toMatchFileSnapshot('./pinned-levels.json')
  },
)
