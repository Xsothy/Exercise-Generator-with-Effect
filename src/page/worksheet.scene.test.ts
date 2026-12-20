import { Effect } from 'effect'
import {
  Command,
  click,
  expect,
  given,
  keydown,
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
import { FocusAnswer, Message, Model, Sheet, update, view } from './worksheet'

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

  test('print layout controls stay tucked behind More options until opened', () => {
    scene(
      { update, view },
      given(ready),
      expect(
        role('region', { name: 'More worksheet options' }),
      ).toBeAbsent(),
      click(role('button', { name: 'More options' })),
      expect(
        role('region', { name: 'More worksheet options' }),
      ).toExist(),
      click(role('button', { name: '1 column' })),
      expect(role('button', { name: '1 column' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      click(role('button', { name: 'Roomy' })),
      expect(role('button', { name: 'Roomy' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      click(role('button', { name: 'Preview print layout' })),
      expect(text('Print layout preview')).toExist(),
      expect(text('Name')).toExist(),
      click(label('Show name & date header')),
      expect(text('Name')).toBeAbsent(),
      expect(role('button', { name: 'Exit print preview' })).toExist(),
      click(role('button', { name: 'Back to interactive' })),
      expect(text('Print layout preview')).toBeAbsent(),
    )
  })

  test('focus mode steps through questions one at a time', () => {
    scene(
      { update, view },
      given(ready),
      click(role('button', { name: 'Focus' })),
      expect(text('Question 1 of 4')).toExist(),
      click(role('button', { name: 'Next question' })),
      expect(text('Question 2 of 4')).toExist(),
      click(role('button', { name: 'Question 4' })),
      expect(text('Question 4 of 4')).toExist(),
      click(role('button', { name: 'Sheet' })),
      expect(text('Question 4 of 4')).toBeAbsent(),
    )
  })

  test('retry missed keeps correct answers and clears wrong ones', () => {
    scene(
      { update, view },
      given(ready),
      type(label('Question 1: numerator'), `${first.n}`),
      type(label('Question 1: denominator'), `${first.d}`),
      type(label('Question 2: numerator'), '99'),
      type(label('Question 2: denominator'), '100'),
      click(role('button', { name: 'Check answers' })),
      expect(role('button', { name: 'Retry missed' })).toExist(),
      click(role('button', { name: 'Retry missed' })),
      expect(label('Question 1: numerator')).toHaveValue(`${first.n}`),
      expect(label('Question 1: denominator')).toHaveValue(`${first.d}`),
      expect(label('Question 2: numerator')).toHaveValue(''),
      expect(label('Question 2: denominator')).toHaveValue(''),
    )
  })

  test('switches to LaTeX mode to inspect and toggle .tex and snippet output', () => {
    scene(
      { update, view },
      given(ready),
      click(role('button', { name: 'LaTeX' })),
      expect(role('region', { name: 'LaTeX source' })).toExist(),
      expect(text('\\documentclass[11pt]{article}', { exact: false })).toExist(),
      expect(text('\\frac{', { exact: false })).toExist(),
      click(role('button', { name: 'Questions only' })),
      expect(text('\\documentclass[11pt]{article}', { exact: false })).toBeAbsent(),
      expect(text('1. $', { exact: false })).toExist(),
      click(role('button', { name: 'Sheet' })),
      expect(role('region', { name: 'LaTeX source' })).toBeAbsent(),
    )
  })

  test('toggles inline LaTeX syntax from More options beneath interactive questions', () => {
    scene(
      { update, view },
      given(ready),
      expect(text('\\frac{', { exact: false })).toBeAbsent(),
      click(role('button', { name: 'More options' })),
      click(role('button', { name: 'Show LaTeX syntax' })),
      expect(role('button', { name: 'Show LaTeX syntax' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      expect(text('\\frac{', { exact: false })).toExist(),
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

describe('number line worksheet', () => {
  const lineSpec: Catalog.WorksheetSpec = {
    topicId: 'read-number-line',
    level: 1,
    count: 2,
    seed: 'demo01',
  }
  const lineProblems = Effect.runSync(Catalog.generateWorksheet(lineSpec))
  const [firstProblem] = lineProblems
  const diagram = firstProblem?.tokens.find(token => token._tag === 'Diagram')
  if (firstProblem === undefined || diagram === undefined) {
    throw new Error('Expected a question with a diagram')
  }
  const answer = Problem.answerText(firstProblem.answer)
  const lines = Model.make({
    sheet: Sheet.Ready({
      spec: lineSpec,
      problems: lineProblems,
      responses: lineProblems.map(() => ['']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('draws the number line, described for screen readers, with an answer box', () => {
    scene(
      { update, view },
      given(lines),
      expect(text('What number is the arrow pointing to?')).toExist(),
      expect(role('img', { name: Problem.tokenText(diagram) })).toExist(),
      expect(label('Question 1: answer')).toExist(),
    )
  })

  test('marks the number at the arrow', () => {
    scene(
      { update, view },
      given(lines),
      type(label('Question 1: answer'), answer),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
    )
  })

  test('the answer key draws the line again with its answer', () => {
    scene(
      { update, view },
      given(lines),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          role('img', { name: Problem.tokenText(diagram) }),
        ),
      ).toExist(),
      expect(text(`Answer: ${answer}`)).toExist(),
    )
  })
})

describe('time worksheet', () => {
  const timeSpec: Catalog.WorksheetSpec = {
    topicId: 'time-add-duration',
    level: 4,
    count: 2,
    seed: 'demo01',
  }
  const timeProblems = Effect.runSync(Catalog.generateWorksheet(timeSpec))
  const [firstTime] = timeProblems
  if (firstTime === undefined) {
    throw new Error('Expected a time question')
  }
  const answer = Problem.answerText(firstTime.answer)
  const [hours = '', minutes = ''] = answer.split(':')
  const times = Model.make({
    sheet: Sheet.Ready({
      spec: timeSpec,
      problems: timeProblems,
      responses: timeProblems.map(() => ['', '']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('takes a time in an hours box and a minutes box, either side of a colon', () => {
    scene(
      { update, view },
      given(times),
      expect(label('Question 1: hours')).toExist(),
      expect(label('Question 1: minutes')).toExist(),
      expect(text(':')).toExist(),
      type(label('Question 1: hours'), `${Number(hours)}`),
      type(label('Question 1: minutes'), minutes),
      type(label('Question 2: hours'), '12'),
      type(label('Question 2: minutes'), '75'),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      expect(text('Minutes go up to 59')).toExist(),
    )
  })

  test('Enter moves from the hours box to the minutes box, then to the next question', () => {
    scene(
      { update, view },
      given(times),
      keydown(label('Question 1: hours'), 'Enter'),
      Command.expectHas(FocusAnswer({ selector: '#answer-0-1' })),
      Command.resolve(
        FocusAnswer({ selector: '#answer-0-1' }),
        Message.CompletedFocusAnswer(),
      ),
      keydown(label('Question 1: minutes'), 'Enter'),
      Command.expectHas(FocusAnswer({ selector: '#answer-1-0' })),
      Command.resolve(
        FocusAnswer({ selector: '#answer-1-0' }),
        Message.CompletedFocusAnswer(),
      ),
    )
  })

  test('the answer key shows the filled time', () => {
    scene(
      { update, view },
      given(times),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(role('region', { name: 'Answer key' }), text(answer)),
      ).toExist(),
    )
  })
})

describe('factors worksheet', () => {
  const factorSpec: Catalog.WorksheetSpec = {
    topicId: 'factors',
    level: 1,
    count: 2,
    seed: 'demo01',
  }
  const factorProblems = Effect.runSync(Catalog.generateWorksheet(factorSpec))
  const factorsAt = (question: number): ReadonlyArray<string> => {
    const answer = factorProblems[question]?.answer
    if (answer?._tag !== 'Boxes') {
      throw new Error(`Expected question ${question + 1} to list numbers`)
    }
    return answer.pieces.flatMap(piece =>
      piece._tag === 'Box' ? [piece.value] : [],
    )
  }
  const first = factorsAt(0)
  const second = factorsAt(1)
  const sheet = Model.make({
    sheet: Sheet.Ready({
      spec: factorSpec,
      problems: factorProblems,
      responses: [first.map(() => ''), second.map(() => '')],
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  const fillIn = (question: number, values: ReadonlyArray<string>) =>
    values.map((value, index) =>
      type(label(`Question ${question + 1}: number ${index + 1}`), value),
    )

  test('gives one box per factor, each labelled by its place', () => {
    scene(
      { update, view },
      given(sheet),
      expect(label('Question 1: number 1')).toExist(),
      expect(label(`Question 1: number ${first.length}`)).toExist(),
      expect(label(`Question 1: number ${first.length + 1}`)).toBeAbsent(),
      expect(label('Question 1: number')).toBeAbsent(),
    )
  })

  test('marks the factors in any order, but not a repeated one', () => {
    const [smallest = '', ...rest] = second
    scene(
      { update, view },
      given(sheet),
      ...fillIn(0, [...first].reverse()),
      ...fillIn(1, [smallest, smallest, ...rest.slice(1)]),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      expect(text('The answer is', { exact: false })).toExist(),
    )
  })

  test('the answer key lists the factors in ascending order', () => {
    scene(
      { update, view },
      given(sheet),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text(`Answer: ${first.join(', ')}`),
        ),
      ).toExist(),
    )
  })
})

const primeSpec: Catalog.WorksheetSpec = {
  topicId: 'is-it-prime',
  level: 1,
  count: 3,
  seed: 'demo01',
}

const primeProblems = Effect.runSync(Catalog.generateWorksheet(primeSpec))

const primeReady = Model.make({
  sheet: Sheet.Ready({
    spec: primeSpec,
    problems: primeProblems,
    responses: primeProblems.map(() => ['']),
    marking: 'Unmarked',
  }),
  answerKey: 'Hidden',
  printedKey: 'Included',
})

const rightOption = (question: number): string => {
  const answer = primeProblems[question]?.answer
  if (answer?._tag !== 'Choice') {
    throw new Error(`Expected question ${question + 1} to be a choice`)
  }
  return answer.value
}

const wrongOption = (question: number): string =>
  rightOption(question) === 'Yes' ? 'No' : 'Yes'

const tickOf = (question: number, option: string) =>
  within(
    label(`Question ${question + 1}: tick one answer`),
    role('checkbox', { name: option }),
  )

describe('choice worksheet', () => {
  test('ticks one option at a time, and ticking another moves the tick', () => {
    scene(
      { update, view },
      given(primeReady),
      click(tickOf(0, 'Yes')),
      expect(tickOf(0, 'Yes')).toBeChecked(),
      click(tickOf(0, 'No')),
      expect(tickOf(0, 'Yes')).not.toBeChecked(),
      expect(tickOf(0, 'No')).toBeChecked(),
      click(tickOf(0, 'No')),
      expect(tickOf(0, 'No')).not.toBeChecked(),
    )
  })

  test('marks the ticked options, and a question with nothing ticked as not answered', () => {
    scene(
      { update, view },
      given(primeReady),
      click(tickOf(0, rightOption(0))),
      click(tickOf(1, wrongOption(1))),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      expect(text('The answer is', { exact: false })).toExist(),
      expect(text('Not answered.', { exact: false })).toExist(),
    )
  })

  test('the answer key marks the correct option', () => {
    scene(
      { update, view },
      given(primeReady),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text(rightOption(0), { exact: false }),
        ),
      ).toExist(),
    )
  })
})

describe('coordinate and ratio worksheets', () => {
  const pointSpec: Catalog.WorksheetSpec = {
    topicId: 'midpoint-segment',
    level: 2,
    count: 2,
    seed: 'demo01',
  }
  const pointProblems = Effect.runSync(Catalog.generateWorksheet(pointSpec))
  const [firstPoint] = pointProblems
  if (firstPoint === undefined) {
    throw new Error('Expected a midpoint question')
  }
  const [midX = '', midY = ''] = Problem.answerText(firstPoint.answer).match(
    /−?\d+/g,
  ) ?? ['', '']
  const points = Model.make({
    sheet: Sheet.Ready({
      spec: pointSpec,
      problems: pointProblems,
      responses: pointProblems.map(() => ['', '']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('takes a point in an x box and a y box, either side of a comma', () => {
    scene(
      { update, view },
      given(points),
      expect(label('Question 1: x-coordinate')).toExist(),
      expect(label('Question 1: y-coordinate')).toExist(),
      type(label('Question 1: x-coordinate'), midX),
      type(label('Question 1: y-coordinate'), midY),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
    )
  })

  const ratioSpec: Catalog.WorksheetSpec = {
    topicId: 'ratio-simplify',
    level: 1,
    count: 2,
    seed: 'demo01',
  }
  const ratioProblems = Effect.runSync(Catalog.generateWorksheet(ratioSpec))
  const [firstRatio] = ratioProblems
  if (firstRatio === undefined) {
    throw new Error('Expected a ratio question')
  }
  const [simplestLeft = '', simplestRight = ''] = Problem.answerText(
    firstRatio.answer,
  ).split(' : ')
  const ratios = Model.make({
    sheet: Sheet.Ready({
      spec: ratioSpec,
      problems: ratioProblems,
      responses: ratioProblems.map(() => ['', '']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('takes a ratio in two boxes, either side of a colon', () => {
    scene(
      { update, view },
      given(ratios),
      expect(label('Question 1: first part of the ratio')).toExist(),
      expect(label('Question 1: second part of the ratio')).toExist(),
      type(
        label('Question 1: first part of the ratio'),
        `${Number(simplestLeft) * 2}`,
      ),
      type(
        label('Question 1: second part of the ratio'),
        `${Number(simplestRight) * 2}`,
      ),
      click(role('button', { name: 'Check answers' })),
      expect(text('Right ratio. Now simplify it.')).toExist(),
    )
  })
})

describe('equation worksheet', () => {
  const equationSpec: Catalog.WorksheetSpec = {
    topicId: 'two-step-equations',
    level: 1,
    count: 2,
    seed: 'demo01',
  }
  const equationProblems = Effect.runSync(
    Catalog.generateWorksheet(equationSpec),
  )
  const [firstEquation] = equationProblems
  if (firstEquation === undefined) {
    throw new Error('Expected an equation question')
  }
  const answer = Problem.answerText(firstEquation.answer)
  const solution = answer.replace(/^x = /, '')
  const equations = Model.make({
    sheet: Sheet.Ready({
      spec: equationSpec,
      problems: equationProblems,
      responses: equationProblems.map(() => ['']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('shows the equation cleanly with an x = box underneath and marks the solution', () => {
    scene(
      { update, view },
      given(equations),
      expect(text('Solve for x:', { exact: false })).toBeAbsent(),
      expect(label('Question 1: value of x')).toExist(),
      type(label('Question 1: value of x'), solution),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
    )
  })

  test('the answer key shows the equation and its x = solution', () => {
    scene(
      { update, view },
      given(equations),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text('⇒', { exact: false }),
        ),
      ).toExist(),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text(solution, { exact: false }),
        ),
      ).toExist(),
    )
  })

  test('reveals an exercise-level guide & tricks panel (not per-question hints) and worked steps in the answer key', () => {
    scene(
      { update, view },
      given(equations),
      expect(role('button', { name: 'Show hint for question 1' })).toBeAbsent(),
      expect(
        role('region', { name: 'Exercise guide and tricks' }),
      ).toBeAbsent(),
      click(role('button', { name: 'Guide & tricks' })),
      expect(
        role('region', { name: 'Exercise guide and tricks' }),
      ).toExist(),
      expect(
        within(
          role('region', { name: 'Exercise guide and tricks' }),
          text('Hints & tricks'),
        ),
      ).toExist(),
      expect(
        within(
          role('region', { name: 'Exercise guide and tricks' }),
          text('Worked example:', { exact: false }),
        ),
      ).toExist(),
      click(role('button', { name: 'Hide guide' })),
      expect(
        role('region', { name: 'Exercise guide and tricks' }),
      ).toBeAbsent(),
      click(role('button', { name: 'Show answer key' })),
      click(role('button', { name: 'Show worked steps' })),
      expect(role('button', { name: 'Hide worked steps' })).toExist(),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text('Divide by', { exact: false }),
        ),
      ).toExist(),
    )
  })
})

describe('mixed-topic worksheet', () => {
  const mixedSpec: Catalog.MixedWorksheetSpec = {
    items: [
      { topicId: 'order-of-operations', level: 1, count: 2 },
      { topicId: 'derivatives', level: 1, count: 2 },
    ],
    seed: 'mix01',
  }
  const mixedProblems = Effect.runSync(Catalog.generateMixedWorksheet(mixedSpec))
  const mixedModel = Model.make({
    sheet: Sheet.ReadyMixed({
      spec: mixedSpec,
      mixedProblems,
      responses: mixedProblems.map(() => ['']),
      marking: 'Unmarked',
    }),
    answerKey: 'Hidden',
    printedKey: 'Included',
  })

  test('renders questions from multiple topics with source badges, multi-topic guides, and exports LaTeX', () => {
    const firstAnswer = Problem.answerText(
      mixedProblems[0]?.problem.answer ?? Problem.Answer.Decimal({ value: '0' }),
    )
    scene(
      { update, view },
      given(mixedModel),
      expect(role('heading', { name: 'Mixed Practice Worksheet' })).toExist(),
      expect(
        text('Order of operations (brackets and powers) · Level 1', {
          exact: false,
        }),
      ).toExist(),
      expect(
        text('Differentiating polynomials · Level 1', { exact: false }),
      ).toExist(),
      click(role('button', { name: 'Guide & tricks' })),
      expect(
        within(
          role('region', { name: 'Exercise guide and tricks' }),
          text('BIDMAS / PEMDAS', { exact: false }),
        ),
      ).toExist(),
      expect(
        within(
          role('region', { name: 'Exercise guide and tricks' }),
          text('power down, power minus one', { exact: false }),
        ),
      ).toExist(),
      type(label('Question 1: answer'), firstAnswer),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      click(role('button', { name: 'LaTeX' })),
      expect(text('Mixed Practice Worksheet', { exact: false })).toExist(),
    )
  })
})

describe('statistics difficulty toolbar and adaptive layout', () => {
  test('shows Easy/Medium/Hard difficulty controls, Auto 1-col layout, and two-way table answer key', () => {
    const condSpec: Catalog.WorksheetSpec = {
      topicId: 'conditional-probability',
      level: 2,
      count: 2,
      seed: 'cond02',
    }
    const condProblems = Effect.runSync(Catalog.generateWorksheet(condSpec))
    const [firstCond] = condProblems
    if (firstCond === undefined) {
      throw new Error('Expected a conditional probability question')
    }
    const condModel = Model.make({
      sheet: Sheet.Ready({
        spec: condSpec,
        problems: condProblems,
        responses: condProblems.map(() => ['', '']),
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(condModel),
      expect(role('link', { name: 'Easy difficulty' })).toExist(),
      expect(role('link', { name: 'Medium difficulty' })).toHaveAttr(
        'aria-current',
        'true',
      ),
      expect(role('link', { name: 'Hard difficulty' })).toExist(),
      click(role('button', { name: 'More options' })),
      expect(text('Columns · Auto (1 col)')).toExist(),
      expect(role('button', { name: 'Auto' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      click(role('button', { name: '3 columns' })),
      expect(role('button', { name: '3 columns' })).toHaveAttr(
        'aria-pressed',
        'true',
      ),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text('Answer:', { exact: false }),
        ),
      ).toExist(),
    )
  })

  test('marks linear inequality answers using sign choice buttons and number input', () => {
    const ineqSpec: Catalog.WorksheetSpec = {
      topicId: 'linear-inequalities',
      level: 1,
      count: 1,
      seed: 'ineq01',
    }
    const ineqProblems = Effect.runSync(Catalog.generateWorksheet(ineqSpec))
    const [firstIneq] = ineqProblems
    if (firstIneq === undefined) {
      throw new Error('Expected a linear inequality question')
    }
    const match = /^x (<|≤|>|≥) (−?\d+)$/.exec(
      Problem.answerText(firstIneq.answer),
    )
    if (match === null) {
      throw new Error('Expected inequality answer text')
    }
    const signSymbol = match[1] ?? '<'
    const numValue = (match[2] ?? '0').replace('−', '-')
    const signLabelMap: Readonly<Record<string, string>> = {
      '<': 'is less than',
      '≤': 'is less than or equal to',
      '>': 'is greater than',
      '≥': 'is greater than or equal to',
    }
    const ineqModel = Model.make({
      sheet: Sheet.Ready({
        spec: ineqSpec,
        problems: ineqProblems,
        responses: [['', '']],
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(ineqModel),
      click(
        role('button', {
          name: signLabelMap[signSymbol] ?? 'less than',
        }),
      ),
      type(label('Question 1: value of x'), numValue),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
    )
  })
})

describe('Grade 1–6 baseline worksheets', () => {
  test('fractions-of-shapes renders its FractionShape SVG diagram and marks a correct fraction entry', () => {
    const fracSpec: Catalog.WorksheetSpec = {
      topicId: 'fractions-of-shapes',
      level: 1,
      count: 1,
      seed: 'shape01',
    }
    const fracProblems = Effect.runSync(Catalog.generateWorksheet(fracSpec))
    const [firstShape] = fracProblems
    if (firstShape === undefined || firstShape.answer._tag !== 'Fraction') {
      throw new Error('Expected a fractions-of-shapes question')
    }
    const shapeModel = Model.make({
      sheet: Sheet.Ready({
        spec: fracSpec,
        problems: fracProblems,
        responses: [['', '']],
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(shapeModel),
      expect(
        role('img', { name: /divided into \d+ equal (parts|slices)/i }),
      ).toExist(),
      type(label('Question 1: numerator'), `${firstShape.answer.n}`),
      type(label('Question 1: denominator'), `${firstShape.answer.d}`),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
    )
  })

  test('missing-number-equations renders an inline answer box and fills the blank in the answer key', () => {
    const missSpec: Catalog.WorksheetSpec = {
      topicId: 'missing-number-equations',
      level: 1,
      count: 1,
      seed: 'miss01',
    }
    const missProblems = Effect.runSync(Catalog.generateWorksheet(missSpec))
    const [firstMiss] = missProblems
    if (firstMiss === undefined) {
      throw new Error('Expected a missing-number equation')
    }
    const expected = Problem.answerText(firstMiss.answer)
    const missModel = Model.make({
      sheet: Sheet.Ready({
        spec: missSpec,
        problems: missProblems,
        responses: [['']],
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(missModel),
      type(label('Question 1: answer'), expected),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      click(role('button', { name: 'Show answer key' })),
      expect(
        within(
          role('region', { name: 'Answer key' }),
          text(expected, { exact: false }),
        ),
      ).toExist(),
    )
  })

  test('renders analog clock worksheet, checks time entry, and shows completion percentage and Try level 2 nudge', () => {
    const clockSpec: Catalog.WorksheetSpec = {
      topicId: 'analog-clock',
      level: 1,
      count: 1,
      seed: 'clksc1',
    }
    const clockProblems = Effect.runSync(Catalog.generateWorksheet(clockSpec))
    const [firstClock] = clockProblems
    if (!firstClock || firstClock.answer._tag !== 'Boxes') {
      throw new Error('Expected a Boxes time answer for analog clock')
    }
    const boxValues = firstClock.answer.pieces
      .filter(piece => piece._tag === 'Box')
      .map(piece => piece.value)
    const [hourVal = '', minVal = ''] = boxValues
    const clockModel = Model.make({
      sheet: Sheet.Ready({
        spec: clockSpec,
        problems: clockProblems,
        responses: [['', '']],
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(clockModel),
      expect(role('heading', { name: 'Telling time (analog clock)' })).toExist(),
      expect(selector('svg[role="img"]')).toExist(),
      type(label('Question 1: hours'), hourVal),
      type(label('Question 1: minutes'), minVal),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
      expect(text('1 of 1 correct · 100%')).toExist(),
      expect(role('link', { name: 'Try level 2' })).toExist(),
      expect(role('button', { name: 'New set' })).toExist(),
    )
  })

  test('renders bar chart SVG and checks counting-money-change exact dollars and cents', () => {
    const chartSpec: Catalog.WorksheetSpec = {
      topicId: 'bar-charts-pictograms',
      level: 1,
      count: 1,
      seed: 'chtsc1',
    }
    const chartProblems = Effect.runSync(Catalog.generateWorksheet(chartSpec))
    const chartModel = Model.make({
      sheet: Sheet.Ready({
        spec: chartSpec,
        problems: chartProblems,
        responses: [['']],
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(chartModel),
      expect(role('heading', { name: 'Bar charts & pictograms' })).toExist(),
      expect(selector('svg[role="img"]')).toExist(),
    )

    const moneySpec: Catalog.WorksheetSpec = {
      topicId: 'counting-money-change',
      level: 1,
      count: 1,
      seed: 'mnysc1',
    }
    const moneyProblems = Effect.runSync(Catalog.generateWorksheet(moneySpec))
    const [firstMoney] = moneyProblems
    if (!firstMoney) {
      throw new Error('Expected a money problem')
    }
    const moneyExpected = Problem.answerText(firstMoney.answer)
    const moneyModel = Model.make({
      sheet: Sheet.Ready({
        spec: moneySpec,
        problems: moneyProblems,
        responses: [['']],
        marking: 'Unmarked',
      }),
      answerKey: 'Hidden',
      printedKey: 'Included',
    })

    scene(
      { update, view },
      given(moneyModel),
      type(label('Question 1: answer'), moneyExpected),
      click(role('button', { name: 'Check answers' })),
      expect(text('Correct')).toExist(),
    )
  })
})


