import { Effect } from 'effect'
import { describe, expect, test } from 'vitest'

import { Catalog, Latex, Problem } from './index'

const draw = (
  topicId: string,
  level: number,
  count = 25,
  seed = 'verify',
): ReadonlyArray<Problem.Problem> =>
  Effect.runSync(Catalog.generateWorksheet({ topicId, level, count, seed }))

const signedNumbers = (text: string): ReadonlyArray<number> =>
  (text.match(/−?\d+/g) ?? []).map(token => Number(token.replace('−', '-')))

const parseAnswer = (answer: Problem.Answer): number =>
  Number(Problem.answerText(answer).replace('−', '-'))

describe('Percentages topics', () => {
  test('percentage-of-quantity answers equal (p / 100) * base and escape % in LaTeX', () => {
    for (const level of [1, 2, 3, 4]) {
      draw('percentage-of-quantity', level).forEach(problem => {
        const text = Problem.questionText(problem)
        const match = /Find (\d+)% of (\d+)\./.exec(text)
        expect(match).not.toBeNull()
        const percent = Number(match?.[1])
        const base = Number(match?.[2])
        expect(parseAnswer(problem.answer)).toBeCloseTo(
          (percent * base) / 100,
          6,
        )
        expect(Latex.questionLatex(problem)).toContain('\\%')
      })
    }
  })

  test('percentage-increase-decrease answers match increase/decrease math', () => {
    for (const level of [1, 2, 3, 4]) {
      draw('percentage-increase-decrease', level).forEach(problem => {
        const text = Problem.questionText(problem)
        const match = /(Increase|Decrease) (\d+) by (\d+)%\./.exec(text)
        expect(match).not.toBeNull()
        const direction = match?.[1]
        const base = Number(match?.[2])
        const percent = Number(match?.[3])
        const expected =
          direction === 'Increase'
            ? (base * (100 + percent)) / 100
            : (base * (100 - percent)) / 100
        expect(parseAnswer(problem.answer)).toBeCloseTo(expected, 6)
      })
    }
  })
})

describe('Algebra topics', () => {
  test('one-step and two-step linear equations include variable x and exact integer answers', () => {
    for (const topicId of ['one-step-equations', 'two-step-equations']) {
      for (const level of [1, 2, 3, 4]) {
        draw(topicId, level).forEach(problem => {
          expect(Problem.questionText(problem)).toContain('Solve for x:')
          const answer = parseAnswer(problem.answer)
          expect(Number.isInteger(answer)).toBe(true)
          if (level === 4) {
            expect(answer).toBeLessThan(0)
          }
        })
      }
    }
  })

  test('evaluate-expressions level 3 includes squared terms and level 4 uses negative values', () => {
    draw('evaluate-expressions', 3).forEach(problem => {
      expect(Problem.questionText(problem)).toContain('x^2')
    })
    draw('evaluate-expressions', 4).forEach(problem => {
      expect(Problem.questionText(problem)).toContain('x = −')
    })
  })
})

describe('Statistics topics', () => {
  test('mean answers equal the arithmetic mean of the listed numbers', () => {
    for (const level of [1, 2, 3, 4]) {
      draw('mean', level).forEach(problem => {
        const values = signedNumbers(Problem.questionText(problem))
        const sum = values.reduce((acc, n) => acc + n, 0)
        expect(parseAnswer(problem.answer)).toBeCloseTo(sum / values.length, 6)
      })
    }
  })

  test('median, mode and range answers match each statistic exactly', () => {
    draw('median-mode-range', 1).forEach(problem => {
      const values = signedNumbers(Problem.questionText(problem))
      const expected = Math.max(...values) - Math.min(...values)
      expect(Number(Problem.answerText(problem.answer))).toBe(expected)
    })

    draw('median-mode-range', 2).forEach(problem => {
      const values = signedNumbers(Problem.questionText(problem))
      const answer = Number(Problem.answerText(problem.answer))
      const countOf = (target: number) =>
        values.filter(v => v === target).length
      expect(countOf(answer)).toBe(3)
      values
        .filter(v => v !== answer)
        .forEach(other => expect(countOf(other)).toBe(1))
    })

    for (const level of [3, 4]) {
      draw('median-mode-range', level).forEach(problem => {
        const ordered = [...signedNumbers(Problem.questionText(problem))].sort(
          (a, b) => a - b,
        )
        const mid = Math.floor(ordered.length / 2)
        const expected =
          ordered.length % 2 === 1
            ? (ordered[mid] ?? 0)
            : ((ordered[mid - 1] ?? 0) + (ordered[mid] ?? 0)) / 2
        expect(Number(Problem.answerText(problem.answer))).toBeCloseTo(
          expected,
          6,
        )
      })
    }
  })
})

describe('New stretch levels on existing topics', () => {
  test('squares-cubes-roots level 7 includes fourth roots or higher powers', () => {
    const questions = draw('squares-cubes-roots', 7, 30, 'stretch').map(
      Problem.questionText,
    )
    expect(questions.some(q => q.includes('∜'))).toBe(true)
    expect(questions.some(q => q.includes('^4') || q.includes('2^'))).toBe(true)
  })

  test('midpoint-segment level 3 spans wider quadrants and keeps exact midpoints', () => {
    draw('midpoint-segment', 3, 25, 'stretch').forEach(problem => {
      const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN] = signedNumbers(
        Problem.questionText(problem),
      )
      expect(signedNumbers(Problem.answerText(problem.answer))).toStrictEqual([
        (x1 + x2) / 2,
        (y1 + y2) / 2,
      ])
    })
  })

  test('integer-add-subtract level 6 chains three signed integers', () => {
    draw('integer-add-subtract', 6, 25, 'stretch').forEach(problem => {
      const nums = signedNumbers(Problem.questionText(problem))
      expect(nums).toHaveLength(3)
    })
  })
})
