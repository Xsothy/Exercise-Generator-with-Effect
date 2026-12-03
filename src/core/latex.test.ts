import { Effect, Option } from 'effect'
import { describe, expect, test } from 'vitest'

import { Diagram } from './diagram'
import { Catalog, Latex, Problem } from './index'

describe('LaTeX math serializer', () => {
  test('formats fractions, mixed numbers, negative fractions, and operators', () => {
    expect(Latex.tokenLatex(Problem.frac(3, 4))).toBe('\\frac{3}{4}')
    expect(Latex.tokenLatex(Problem.frac(-3, 4))).toBe('-\\frac{3}{4}')
    expect(Latex.tokenLatex(Problem.mixed(2, 1, 5))).toBe('2\\frac{1}{5}')
    expect(Latex.tokenLatex(Problem.mixed(-2, 1, 5))).toBe('-2\\frac{1}{5}')
    expect(Latex.tokenLatex(Problem.op('×'))).toBe('\\times')
    expect(Latex.tokenLatex(Problem.op('÷'))).toBe('\\div')
    expect(Latex.tokenLatex(Problem.op('−'))).toBe('-')
    expect(Latex.tokenLatex(Problem.op('≈'))).toBe('\\approx')
  })

  test('formats powers, subscripts, roots, constants, and remainders', () => {
    expect(Latex.tokenLatex(Problem.power('x', '2'))).toBe('x^{2}')
    expect(Latex.tokenLatex(Problem.power('−3', '4'))).toBe(
      '\\left(-3\\right)^{4}',
    )
    expect(Latex.tokenLatex(Problem.subscript('a', 'n'))).toBe('a_{n}')
    expect(Latex.tokenLatex(Problem.root(2, '49'))).toBe('\\sqrt{49}')
    expect(Latex.tokenLatex(Problem.root(3, '27'))).toBe('\\sqrt[3]{27}')
    expect(Latex.tokenLatex(Problem.variable('2πr'))).toBe('2\\pi r')
    expect(Latex.tokenLatex(Problem.num('5 R2'))).toBe('5\\text{ R }2')
    expect(Latex.tokenLatex(Problem.blank)).toBe('\\square')
  })

  test('formats prose, tables, and number lines into valid LaTeX', () => {
    const lineSpec: Catalog.WorksheetSpec = {
      topicId: 'read-number-line',
      level: 1,
      count: 1,
      seed: 'tex001',
    }
    const [lineProblem] = Effect.runSync(Catalog.generateWorksheet(lineSpec))
    if (lineProblem === undefined) {
      throw new Error('Expected a number line problem')
    }
    const lineTex = Latex.questionLatex(lineProblem)
    expect(lineTex).toContain('\\begin{tikzpicture}')
    expect(lineTex).toContain('\\end{tikzpicture}')

    const tableSpec: Catalog.WorksheetSpec = {
      topicId: 'function-table',
      level: 1,
      count: 1,
      seed: 'tex001',
    }
    const [tableProblem] = Effect.runSync(Catalog.generateWorksheet(tableSpec))
    if (tableProblem === undefined) {
      throw new Error('Expected a function table problem')
    }
    expect(Latex.questionLatex(tableProblem)).toContain('\\begin{array}')
    expect(Latex.questionLatex(tableProblem)).toContain('\\square')
    expect(Latex.solvedLatex(tableProblem)).toContain('\\mathbf{')

    const diagramToken = Problem.Token.Diagram({
      diagram: Diagram.NumberLine({
        from: 0,
        step: 1,
        intervals: 4,
        labels: [0, 4],
        marked: 2,
      }),
    })
    expect(Latex.tokenLatex(diagramToken)).toContain('\\draw[->, thick]')
  })

  test('builds a complete compilable .tex worksheet document synced with layout options', () => {
    const spec: Catalog.WorksheetSpec = {
      topicId: 'fraction-add',
      level: 2,
      count: 4,
      seed: 'tex002',
    }
    const topic = Option.getOrThrow(Catalog.findTopic(spec.topicId))
    const level = Option.getOrThrow(Catalog.findLevel(topic, spec.level))
    const problems = Effect.runSync(Catalog.generateWorksheet(spec))

    const docTwoCol = Latex.worksheetDocument({
      topic,
      spec,
      description: level.description,
      problems,
      columns: 'Two',
      spacing: 'Roomy',
      includeStudentHeader: true,
      includeAnswerKey: true,
    })

    expect(docTwoCol).toContain('\\documentclass[11pt]{article}')
    expect(docTwoCol).toContain('\\usepackage{amsmath,amssymb}')
    expect(docTwoCol).toContain('\\usepackage{multicol}')
    expect(docTwoCol).toContain('\\begin{multicols}{2}')
    expect(docTwoCol).toContain('itemsep=2.4em')
    expect(docTwoCol).toContain('\\textbf{Name:}')
    expect(docTwoCol).toContain('\\frac{')
    expect(docTwoCol).toContain('\\newpage')
    expect(docTwoCol).toContain('Answer Key: Adding fractions, Level 2')
    expect(docTwoCol).toContain('\\end{document}')

    const docOneCol = Latex.worksheetDocument({
      topic,
      spec,
      description: level.description,
      problems,
      columns: 'One',
      spacing: 'Compact',
      includeStudentHeader: false,
      includeAnswerKey: false,
    })

    expect(docOneCol).not.toContain('\\usepackage{multicol}')
    expect(docOneCol).toContain('itemsep=0.7em')
    expect(docOneCol).not.toContain('\\textbf{Name:}')
    expect(docOneCol).not.toContain('\\newpage')

    const snippets = Latex.questionsListLatex(problems, false)
    expect(snippets).toContain('1. $')
    expect(snippets).toContain('\\frac{')
  })
})
