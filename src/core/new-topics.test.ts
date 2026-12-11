import { Effect } from 'effect'
import { describe, expect, test } from 'vitest'

import { Catalog, Check, Guides, Latex, Problem, Solutions } from './index'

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
  test('one-step and two-step linear equations render as equations with x = solution answers', () => {
    for (const topicId of ['one-step-equations', 'two-step-equations']) {
      for (const level of [1, 2, 3, 4]) {
        draw(topicId, level).forEach(problem => {
          const text = Problem.questionText(problem)
          expect(Problem.isEquation(problem.tokens)).toBe(true)
          expect(text).not.toContain('Solve for')
          expect(text).toContain('x')
          expect(text).toContain('=')
          const answerMatch = /^x = (−?\d+)$/.exec(
            Problem.answerText(problem.answer),
          )
          expect(answerMatch).not.toBeNull()
          const answer = Number((answerMatch?.[1] ?? '').replace('−', '-'))
          expect(Number.isInteger(answer)).toBe(true)
          if (level === 4) {
            expect(answer).toBeLessThan(0)
          }
          expect(Latex.questionLatex(problem)).toContain(
            'x = \\underline{\\hspace{2.2em}}',
          )
          expect(Latex.solvedLatex(problem)).toContain('\\implies x =')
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

  test('standard-deviation computes exact population variance, exact σ, rounded σ, and sample s', () => {
    const computeVariance = (
      values: ReadonlyArray<number>,
      divisor: number,
    ): number => {
      const mean = values.reduce((acc, n) => acc + n, 0) / values.length
      return (
        values.reduce((acc, n) => acc + (n - mean) * (n - mean), 0) / divisor
      )
    }

    draw('standard-deviation', 1, 20, 'sd1').forEach(problem => {
      const values = signedNumbers(Problem.questionText(problem))
      const variance = computeVariance(values, values.length)
      expect(parseAnswer(problem.answer)).toBeCloseTo(variance, 6)
    })

    draw('standard-deviation', 2, 20, 'sd2').forEach(problem => {
      const values = signedNumbers(Problem.questionText(problem))
      const sigma = Math.sqrt(computeVariance(values, values.length))
      expect(Number.isInteger(sigma)).toBe(true)
      expect(parseAnswer(problem.answer)).toBe(sigma)
    })

    draw('standard-deviation', 3, 20, 'sd3').forEach(problem => {
      const prompt = Problem.questionText(problem)
      const dataPart = prompt.split('to 2 decimal places')[0] ?? prompt
      const values = signedNumbers(dataPart)
      const sigma = Math.sqrt(computeVariance(values, values.length))
      expect(parseAnswer(problem.answer)).toBeCloseTo(sigma, 2)
    })

    draw('standard-deviation', 4, 20, 'sd4').forEach(problem => {
      const prompt = Problem.questionText(problem)
      const dataPart = prompt.split('to 2 decimal places')[0] ?? prompt
      const values = signedNumbers(dataPart)
      const sampleSd = Math.sqrt(computeVariance(values, values.length - 1))
      expect(parseAnswer(problem.answer)).toBeCloseTo(sampleSd, 2)
    })
  })

  test('basic-probability generates valid simplified fractions and exact expected frequencies', () => {
    for (const level of [1, 2, 4]) {
      draw('basic-probability', level, 15, 'prob').forEach(problem => {
        expect(problem.answer._tag).toBe('Fraction')
        expect(
          Check.check(problem.answer, Problem.answerText(problem.answer))._tag,
        ).toBe('Correct')
      })
    }

    draw('basic-probability', 3, 15, 'prob3').forEach(problem => {
      expect(problem.answer._tag).toBe('Decimal')
      const expected = parseAnswer(problem.answer)
      expect(Number.isInteger(expected)).toBe(true)
      expect(expected).toBeGreaterThan(0)
    })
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

describe('Order of operations, geometry, advanced algebra, and calculus', () => {
  test('order-of-operations produces exact answers with hints and worked steps', () => {
    for (const level of [1, 2, 3, 4]) {
      draw('order-of-operations', level, 15, 'bidmas').forEach(problem => {
        const solution = Solutions.explainProblem(problem)
        expect(solution.hint.length).toBeGreaterThan(10)
        expect(solution.steps.length).toBeGreaterThanOrEqual(2)
        expect(
          Check.check(problem.answer, Problem.answerText(problem.answer))._tag,
        ).toBe('Correct')
      })
    }
  })

  test('geometry topics include diagrams and export TikZ figures in LaTeX', () => {
    for (const [topicId, level] of [
      ['area-and-perimeter', 1],
      ['area-and-perimeter', 3],
      ['angles-basic', 1],
      ['angles-basic', 2],
      ['pythagoras', 1],
      ['pythagoras', 3],
    ] as const) {
      const problems = draw(topicId, level, 5, 'geom01')
      problems.forEach(problem => {
        expect(problem.tokens.some(Problem.Token.guards.Diagram)).toBe(true)
        const tex = Latex.questionLatex(problem)
        expect(tex).toContain('\\begin{tikzpicture}')
      })
      const doc = Latex.customWorksheetDocument({
        title: topicId,
        subtitle: `Level ${level}`,
        code: `${topicId}-${level}`,
        problems,
        columns: 'Two',
        spacing: 'Standard',
        includeStudentHeader: true,
        includeAnswerKey: true,
        includeWorkedSteps: true,
      })
      expect(doc).toContain('\\usepackage{tikz}')
      expect(doc).toContain('\\begin{itemize}')
    }
  })

  test('simultaneous and quadratic equations accept valid answers (roots in any order)', () => {
    draw('simultaneous-equations', 2, 10, 'alg01').forEach(problem => {
      expect(Problem.isEquation(problem.tokens)).toBe(true)
      const text = Problem.answerText(problem.answer)
      expect(text).toMatch(/^x = −?\d+, y = −?\d+$/)
      expect(Latex.questionLatex(problem)).toContain('y = \\underline')
    })

    draw('quadratic-equations', 1, 10, 'alg02').forEach(problem => {
      expect(Problem.isEquation(problem.tokens)).toBe(true)
      const match = /^x = (−?\d+), (−?\d+)$/.exec(
        Problem.answerText(problem.answer),
      )
      expect(match).not.toBeNull()
      const firstRoot = (match?.[1] ?? '').replace('−', '-')
      const secondRoot = (match?.[2] ?? '').replace('−', '-')
      expect(
        Check.check(problem.answer, `x = ${secondRoot}, ${firstRoot}`)._tag,
      ).toBe('Correct')
    })
  })

  test('calculus derivatives and definite integrals format cleanly with TeX integral signs', () => {
    draw('derivatives', 2, 10, 'calc01').forEach(problem => {
      expect(Problem.questionText(problem)).toContain('f′(')
      expect(Solutions.explainProblem(problem).steps.length).toBeGreaterThan(0)
    })

    draw('definite-integrals', 2, 10, 'calc02').forEach(problem => {
      expect(problem.tokens.some(Problem.Token.guards.Integral)).toBe(true)
      expect(Latex.questionLatex(problem)).toContain('\\int_{')
      expect(Latex.solvedLatex(problem, true)).toContain('\\begin{itemize}')
    })
  })
})

describe('Mixed-topic custom worksheets and worked solutions', () => {
  test('encodes, decodes, clamps, and deterministically generates mixed worksheets', () => {
    const encoded = Catalog.encodeMixedItems([
      { topicId: 'two-step-equations', level: 2, count: 4 },
      { topicId: 'pythagoras', level: 1, count: 3 },
      { topicId: 'definite-integrals', level: 1, count: 3 },
    ])
    const decoded = Catalog.decodeMixedItems(`${encoded},unknown:1:5`)
    expect(decoded).toStrictEqual([
      { topicId: 'two-step-equations', level: 2, count: 4 },
      { topicId: 'pythagoras', level: 1, count: 3 },
      { topicId: 'definite-integrals', level: 1, count: 3 },
    ])

    const spec: Catalog.MixedWorksheetSpec = { items: decoded, seed: 'mix001' }
    const firstRun = Effect.runSync(Catalog.generateMixedWorksheet(spec))
    const secondRun = Effect.runSync(Catalog.generateMixedWorksheet(spec))
    expect(firstRun).toHaveLength(10)
    expect(firstRun.map(item => Problem.questionText(item.problem))).toStrictEqual(
      secondRun.map(item => Problem.questionText(item.problem)),
    )
    expect(firstRun[0]?.topicId).toBe('two-step-equations')
    expect(firstRun[4]?.topicId).toBe('pythagoras')
    expect(firstRun[7]?.topicId).toBe('definite-integrals')
  })

  test('provides hints and worked steps for every ready topic', () => {
    for (const topic of Catalog.topics) {
      const [problem] = draw(topic.id, 1, 1, 'sol001')
      expect(problem).toBeDefined()
      if (problem !== undefined) {
        const explanation = Solutions.explainProblem(problem)
        expect(explanation.hint.trim().length).toBeGreaterThan(0)
        expect(explanation.steps.length).toBeGreaterThan(0)
      }
    }
  })

  test('provides a tailored exercise guide with tricks and example for every ready topic', () => {
    for (const topic of Catalog.topics) {
      expect(Guides.hasTopicGuide(topic.id)).toBe(true)
      const guide = Guides.guideForTopic(topic.id)
      expect(guide.summary.trim().length).toBeGreaterThan(10)
      expect(guide.formula.trim().length).toBeGreaterThan(0)
      expect(guide.steps.length).toBeGreaterThanOrEqual(2)
      expect(guide.tricks.length).toBeGreaterThanOrEqual(2)
      expect(guide.example.prompt.trim().length).toBeGreaterThan(0)
      expect(guide.example.solution.trim().length).toBeGreaterThan(0)
    }
  })
})
