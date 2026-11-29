import { Effect } from 'effect'
import { describe, expect, test } from 'vitest'

import { Catalog, Problem } from '.'
import pinned from './pinned-worksheets.json'

/** Every published level, as `topic/level`, mapped to the questions and model
 *  answers its worksheet gave for the seed below when the level shipped. A
 *  worksheet link holds the topic, the level and the seed, so these must never
 *  change: a level is never renumbered, redefined or removed, and the way a
 *  worksheet draws from its seed is part of the link format. New levels go
 *  after a topic's last level and are added here once they ship. */
const PINNED: Readonly<Record<string, ReadonlyArray<string>>> = pinned

const PIN_SEED = 'pin'
const PIN_COUNT = 10

const worksheetLines = (topicId: string, level: number) =>
  Effect.runSync(
    Catalog.generateWorksheet({
      topicId,
      level,
      count: PIN_COUNT,
      seed: PIN_SEED,
    }),
  ).map(problem => {
    const answer = Problem.answerTokens(problem.answer)
      .map(Problem.tokenText)
      .join(' ')
    return `${Problem.questionText(problem)} → ${answer}`
  })

describe('Pinned worksheets', () => {
  test.each(Object.keys(PINNED))('%s still gives the same questions', key => {
    const [topicId = '', level = ''] = key.split('/')
    expect(worksheetLines(topicId, Number(level))).toStrictEqual(PINNED[key])
  })
})
