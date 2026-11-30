import { Effect } from 'effect'
import {
  click,
  expect,
  given,
  label,
  role,
  scene,
  selector,
  text,
  type,
  within,
} from 'foldkit/scene'
import { describe, test } from 'vitest'

import { Catalog, Problem, Rational } from '../core'
import { Model, Sheet, update, view } from './worksheet'

const spec: Catalog.WorksheetSpec = {
  topicId: 'fraction-add',
  level: 2,
  count: 4,
  seed: 'demo01',
}

const problems = Effect.runSync(Catalog.generateWorksheet(spec))

const ready = Model.make({
  sheet: Sheet.Ready({
    spec,
    problems,
    responses: problems.map(() => ['', '', '']),
    marking: 'Unmarked',
  }),
  answerKey: 'Hidden',
  printedKey: 'Included',
})

const answerAt = (question: number): Rational.Rational => {
  const answer = problems[question]?.answer
  if (answer?._tag !== 'Fraction') {
    throw new Error(
      `Expected question ${question + 1} to have a fraction answer`,
    )
  }
  return Rational.reduce(Rational.make(answer.n, answer.d))
}

const first = answerAt(0)
const second = answerAt(1)

describe('worksheet', () => {
  test('shows the topic, its level and one set of boxes per question', () => {
    scene(
      { update, view },
      given(ready),
      expect(role('heading', { name: 'Adding fractions' })).toExist(),
      expect(text('Level 2', { exact: false })).toExist(),
      expect(label('Question 1: numerator')).toExist(),
      expect(label('Question 4: denominator')).toExist(),
      expect(label('Question 5: numerator')).toBeAbsent(),
    )
  })

  test('marks a correct, an unsimplified and a wrong answer', () => {
    scene(
      { update, view },
      given(ready),
      type(label('Question 1: numerator'), `${first.n}`),
      type(label('Question 1: denominator'), `${first.d}`),
      type(label('Question 2: numerator'), `${second.n * 2}`),
      type(label('Question 2: denominator'), `${second.d * 2}`),
      type(label('Question 3: numerator'), '1'),
      type(label('Question 3: denominator'), '99'),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      expect(text('Right value. Now simplify it.')).toExist(),
      expect(text('The answer is', { exact: false })).toExist(),
      expect(text('Not answered.', { exact: false })).toExist(),
      expect(text('Nearly right')).toExist(),
    )
  })

  test('boxes only keep digits', () => {
    scene(
      { update, view },
      given(ready),
      type(label('Question 1: numerator'), '1a9'),
      expect(label('Question 1: numerator')).toHaveValue('19'),
    )
  })

  test('the answer key can be shown and hidden', () => {
    scene(
      { update, view },
      given(ready),
      click(role('button', { name: 'Show answer key' })),
      expect(role('button', { name: 'Hide answer key' })).toExist(),
    )
  })
})

describe('word problem worksheet', () => {
  const wordSpec: Catalog.WorksheetSpec = {
    topicId: 'add-subtract-word-problems',
    level: 1,
    count: 2,
    seed: 'demo01',
  }
  const wordProblems = Effect.runSync(Catalog.generateWorksheet(wordSpec))
  const [firstProblem] = wordProblems
  if (firstProblem === undefined) {
    throw new Error('Expected a word problem')
  }
  const sentence = Problem.questionText(firstProblem)
  const words = Model.make({
    sheet: Sheet.Ready({
      spec: wordSpec,
      problems: wordProblems,
      responses: wordProblems.map(() => ['']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('reads each question as one sentence, with its answer box below', () => {
    scene(
      { update, view },
      given(words),
      expect(text(sentence)).toExist(),
      expect(label('Question 1: answer')).toExist(),
    )
  })

  test('the answer key repeats the sentence with its answer', () => {
    const answer = Problem.answerText(firstProblem.answer)
    scene(
      { update, view },
      given(words),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(role('region', { name: 'Answer key' }), text(sentence)),
      ).toExist(),
      expect(text(`Answer: ${answer}`)).toExist(),
    )
  })
})

/** A sheet with one question from the given topic and level. */
const sheetOf = (topicId: string, level: number) => {
  const singleSpec: Catalog.WorksheetSpec = {
    topicId,
    level,
    count: 1,
    seed: 'demo01',
  }
  const singleProblems = Effect.runSync(Catalog.generateWorksheet(singleSpec))
  const [problem] = singleProblems
  if (problem === undefined) {
    throw new Error('Expected a question')
  }
  return {
    problem,
    model: Model.make({
      sheet: Sheet.Ready({
        spec: singleSpec,
        problems: singleProblems,
        responses: singleProblems.map(() => ['']),
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    }),
  }
}

describe('function tables', () => {
  test('draws the table with its missing cell and the answer box beneath it', () => {
    const { model } = sheetOf('function-table', 1)
    scene(
      { update, view },
      given(model),
      expect(role('table')).toExist(),
      expect(label('Question 1: answer')).toExist(),
    )
  })

  test('the answer key puts the answer into the missing cell', () => {
    const { problem, model } = sheetOf('function-table', 4)
    const answer = Problem.answerText(problem.answer)
    scene(
      { update, view },
      given(model),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(role('region', { name: 'Answer key' }), role('table')),
      ).toExist(),
      expect(
        within(role('region', { name: 'Answer key' }), text(answer)),
      ).toExist(),
    )
  })
})

describe('inline notation', () => {
  test('raises a power above its base', () => {
    const { problem, model } = sheetOf('squares-cubes-roots', 1)
    const [token] = problem.tokens
    if (token?._tag !== 'Power') {
      throw new Error('Expected a power')
    }
    const base = token.base
    scene(
      { update, view },
      given(model),
      expect(role('img', { name: `${base} squared` })).toExist(),
      expect(selector('sup')).toHaveText('2'),
    )
  })

  test('names a root for screen readers', () => {
    const { problem, model } = sheetOf('squares-cubes-roots', 2)
    const [token] = problem.tokens
    if (token?._tag !== 'Root') {
      throw new Error('Expected a root')
    }
    const radicand = token.radicand
    scene(
      { update, view },
      given(model),
      expect(role('img', { name: `square root of ${radicand}` })).toExist(),
    )
  })
})
