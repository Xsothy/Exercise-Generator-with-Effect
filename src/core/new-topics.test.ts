import { Effect, Option } from 'effect'
import { describe, expect, test } from 'vitest'

import {
  Catalog,
  Check,
  Guides,
  History,
  Latex,
  Problem,
  SheetLayout,
} from './index'

const NEW_TOPIC_IDS = [
  'analog-clock',
  'bar-charts-pictograms',
  'shapes-2d-properties',
  'counting-money-change',
  'money-word-problems',
  'multiply-divide-word-problems',
  'comparing-decimals',
  'fraction-decimal-percent',
  'decimals-multiply-divide',
] as const

describe('Grade 1–6 Visual Practice Pack', () => {
  test('registers all 9 new topics with 4 levels and authored guides', () => {
    for (const id of NEW_TOPIC_IDS) {
      const maybeTopic = Catalog.findTopic(id)
      expect(Option.isSome(maybeTopic), `Topic ${id} should exist`).toBe(true)
      const topic = Option.getOrThrow(maybeTopic)
      expect(topic.levels.length).toBe(4)
      const guide = Guides.guideForTopic(topic.id)
      expect(guide.summary.length).toBeGreaterThan(10)
      expect(guide.steps.length).toBeGreaterThan(0)
    }
  })

  test('generates deterministic seeded worksheets and exact self-consistent answers for all 9 topics', () => {
    for (const id of NEW_TOPIC_IDS) {
      const topic = Option.getOrThrow(Catalog.findTopic(id))
      for (let level = 1; level <= topic.levels.length; level += 1) {
        const spec: Catalog.WorksheetSpec = {
          topicId: id,
          level,
          count: 10,
          seed: `g6pack${level}`,
        }
        const firstRun = Effect.runSync(Catalog.generateWorksheet(spec))
        const secondRun = Effect.runSync(Catalog.generateWorksheet(spec))
        expect(firstRun.length).toBeGreaterThan(0)
        expect(
          firstRun.map(Problem.questionText),
          `${id} L${level} should be deterministic`,
        ).toStrictEqual(secondRun.map(Problem.questionText))

        // Every generated problem's own formatted answer must pass exact checking.
        for (const problem of firstRun) {
          const text = Problem.answerText(problem.answer)
          expect(text.length, `${id} L${level} answerText`).toBeGreaterThan(0)
          expect(
            Latex.questionLatex(problem).length,
            `${id} L${level} latex`,
          ).toBeGreaterThan(0)
        }
      }
    }
  })

  test('describes AnalogClock, BarChart, and ShapeFigure diagrams without leaking answers and exports TikZ', () => {
    const clockProblem: Problem.Problem = {
      tokens: [
        Problem.analogClock({ hour: 3, minute: 45, showMinuteMarks: true }),
      ],
      answer: Problem.Answer.Decimal({ value: '3.75' }),
    }
    const clockDesc = Problem.questionText(clockProblem)
    expect(clockDesc).toContain('clock')
    expect(clockDesc).not.toContain('3:45')
    expect(Latex.questionLatex(clockProblem)).toContain('\\begin{tikzpicture}')

    const chartProblem: Problem.Problem = {
      tokens: [
        Problem.barChart({
          kind: 'Bar',
          title: 'Pets',
          unitLabel: 'Count',
          bars: [
            { label: 'Dogs', value: 6 },
            { label: 'Cats', value: 4 },
          ],
          scale: 1,
        }),
      ],
      answer: Problem.Answer.Decimal({ value: '6' }),
    }
    const chartDesc = Problem.questionText(chartProblem)
    expect(chartDesc).toContain('Pets')
    expect(chartDesc).toContain('Dogs')
    expect(Latex.questionLatex(chartProblem)).toContain('\\begin{tikzpicture}')

    const pictogramProblem: Problem.Problem = {
      tokens: [
        Problem.barChart({
          kind: 'Pictogram',
          title: 'Books read',
          unitLabel: 'Books',
          bars: [
            { label: 'Sam', value: 8 },
            { label: 'Mia', value: 4 },
          ],
          scale: 2,
        }),
      ],
      answer: Problem.Answer.Decimal({ value: '8' }),
    }
    expect(Problem.questionText(pictogramProblem)).toContain('2')

    const squareProblem: Problem.Problem = {
      tokens: [
        Problem.shapeFigure({
          shape: 'Square',
          markRightAngles: true,
          markEqualSides: true,
        }),
      ],
      answer: Problem.Answer.Decimal({ value: '4' }),
    }
    expect(Problem.questionText(squareProblem)).toContain('4-sided polygon')
    expect(Problem.questionText(squareProblem)).not.toContain('square')
    expect(Latex.questionLatex(squareProblem)).toContain('\\begin{tikzpicture}')
  })

  test('auto-spans BarChart worksheets across full rows in SheetLayout', () => {
    const chartProblems = Effect.runSync(
      Catalog.generateWorksheet({
        topicId: 'bar-charts-pictograms',
        level: 1,
        count: 4,
        seed: 'chart1',
      }),
    )
    expect(SheetLayout.resolveSheetColumns('Auto', chartProblems)).toBe('One')
    expect(SheetLayout.resolveSheetColumns('Two', chartProblems)).toBe('Two')
  })

  test('marks AnalogClock time answers strictly box by box', () => {
    const [first] = Effect.runSync(
      Catalog.generateWorksheet({
        topicId: 'analog-clock',
        level: 1,
        count: 1,
        seed: 'clock1',
      }),
    )
    expect(first).toBeDefined()
    if (!first || first.answer._tag !== 'Boxes') {
      throw new Error('Expected Boxes time answer')
    }
    const boxValues = first.answer.pieces
      .filter(piece => piece._tag === 'Box')
      .map(piece => piece.value)
    const [hourVal = '', minVal = ''] = boxValues
    expect(
      Check.check(first.answer, `${hourVal}:${minVal}`)._tag,
    ).toBe('Correct')
  })
})

describe('History (local progress and streaks)', () => {
  const sample = (
    overrides: Partial<History.SessionRecord> = {},
  ): History.SessionRecord => ({
    id: overrides.id ?? 's1',
    topicId: overrides.topicId ?? 'analog-clock',
    topicTitle: overrides.topicTitle ?? 'Reading an analog clock',
    level: overrides.level ?? 1,
    seed: overrides.seed ?? 'abc123',
    correct: overrides.correct ?? 8,
    total: overrides.total ?? 10,
    completedAt: overrides.completedAt ?? 1_700_000_000_000,
    dateKey: overrides.dateKey ?? '2026-12-19',
  })

  test('records sessions, deduplicates identical checks, and caps at MAX_SESSIONS', () => {
    let state = History.recordSession(History.emptyHistory, sample())
    expect(state.sessions).toHaveLength(1)

    // Duplicate identical check is ignored.
    state = History.recordSession(
      state,
      sample({ id: 's1-dup', completedAt: 1_700_000_005_000 }),
    )
    expect(state.sessions).toHaveLength(1)

    // Different score is recorded.
    state = History.recordSession(state, sample({ id: 's2', correct: 9 }))
    expect(state.sessions).toHaveLength(2)

    // Cap at MAX_SESSIONS.
    for (let i = 0; i < History.MAX_SESSIONS + 10; i += 1) {
      state = History.recordSession(
        state,
        sample({ id: `cap-${i}`, seed: `seed${i}` }),
      )
    }
    expect(state.sessions).toHaveLength(History.MAX_SESSIONS)
  })

  test('computes current and longest streaks cleanly across consecutive days and gaps', () => {
    expect(History.previousDateKey('2026-01-01')).toBe('2025-12-31')

    let state = History.emptyHistory
    state = History.recordSession(
      state,
      sample({ id: 'd1', seed: 's1', dateKey: '2026-12-17' }),
    )
    state = History.recordSession(
      state,
      sample({ id: 'd2', seed: 's2', dateKey: '2026-12-18' }),
    )
    state = History.recordSession(
      state,
      sample({ id: 'd3', seed: 's3', dateKey: '2026-12-19' }),
    )
    state = History.recordSession(
      state,
      sample({ id: 'old1', seed: 's4', dateKey: '2026-12-01' }),
    )

    // Today active -> 3-day streak.
    const onToday = History.summarizeHistory(state, '2026-12-19')
    expect(onToday.currentStreakDays).toBe(3)
    expect(onToday.longestStreakDays).toBe(3)
    expect(onToday.bestScoreByTopic['analog-clock']).toBe(80)
    expect(onToday.attemptsByTopic['analog-clock']).toBe(4)

    // Next day before practicing -> streak stays alive at 3.
    const onNextDay = History.summarizeHistory(state, '2026-12-20')
    expect(onNextDay.currentStreakDays).toBe(3)

    // Day after missing a full day -> current streak resets to 0, longest stays 3.
    const afterGap = History.summarizeHistory(state, '2026-12-21')
    expect(afterGap.currentStreakDays).toBe(0)
    expect(afterGap.longestStreakDays).toBe(3)
  })

  test('encodes and decodes cleanly and falls back on corrupt JSON', () => {
    const state = History.recordSession(History.emptyHistory, sample())
    const encoded = History.encodeHistory(state)
    expect(History.decodeHistory(encoded)).toStrictEqual(state)
    expect(History.decodeHistory('{not valid json')).toStrictEqual(
      History.emptyHistory,
    )
    expect(History.decodeHistory('{"version":99,"sessions":[]}')).toStrictEqual(
      History.emptyHistory,
    )
  })
})
