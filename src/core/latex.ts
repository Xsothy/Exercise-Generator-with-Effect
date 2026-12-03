import { Array, Option, pipe } from 'effect'

import type { WorksheetSpec } from './catalog'
import { Diagram, type NumberLine, diagramText } from './diagram'
import * as Problem from './problem'
import type { Topic } from './topic'

const OP_LATEX: Readonly<Record<string, string>> = {
  '+': '+',
  '−': '-',
  '-': '-',
  '×': '\\times',
  '÷': '\\div',
  '·': '\\cdot',
  '±': '\\pm',
  '=': '=',
  '<': '<',
  '>': '>',
  '≤': '\\le',
  '≥': '\\ge',
  '≠': '\\ne',
  '≈': '\\approx',
  ':': ':',
  '(': '(',
  ')': ')',
}

/** Escapes special LaTeX characters in running prose. */
export const escapeLatexText = (text: string): string =>
  text
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')

const normalizeMathPart = (text: string): string =>
  text
    .replace(new RegExp(Problem.MINUS, 'g'), '-')
    .replace(/%/g, '\\%')
    .replace(/π(?=[A-Za-z])/g, '\\pi ')
    .replace(/π/g, '\\pi')

const isAtomicLatex = (part: string): boolean =>
  /^[A-Za-z0-9.]+$/.test(part) || /^\\pi$/.test(part) || /^\([^()]*\)$/.test(part)

const mathBase = (base: string): string => {
  const normalized = normalizeMathPart(base)
  return isAtomicLatex(normalized) ? normalized : `\\left(${normalized}\\right)`
}

const numberLatex = (text: string): string => {
  const normalized = normalizeMathPart(text)
  const remainderMatch = /^(-?\d+)\s+R(\d+)$/.exec(normalized)
  if (remainderMatch !== null) {
    return `${remainderMatch[1]}\\text{ R }${remainderMatch[2]}`
  }
  return normalized
}

const cellLatex = (cell: Problem.Cell): string =>
  Problem.Cell.match<string>(cell, {
    Value: ({ text }) => normalizeMathPart(text),
    Blank: () => '\\square',
  })

const tableLatex = (
  rows: ReadonlyArray<ReadonlyArray<Problem.Cell>>,
  blankReplacement?: string,
): string => {
  const colCount = Option.match(Array.head(rows), {
    onNone: () => 0,
    onSome: row => row.length,
  })
  const colSpec = colCount <= 1 ? 'c' : `c|${'c'.repeat(colCount - 1)}`
  const body = pipe(
    rows,
    Array.map(row =>
      pipe(
        row,
        Array.map(cell =>
          Problem.Cell.match<string>(cell, {
            Value: () => cellLatex(cell),
            Blank: () => blankReplacement ?? '\\square',
          }),
        ),
        Array.join(' & '),
      ),
    ),
    Array.join(' \\\\\n\\hline\n'),
  )
  return `\\begin{array}{${colSpec}}\n${body}\n\\end{array}`
}

const numberLineLatex = (line: NumberLine): string => {
  const scale = 6 / Math.max(1, line.intervals)
  const posOf = (value: number): string =>
    (((value - line.from) / line.step) * scale).toFixed(2)
  const arrowPos = posOf(line.marked)
  const ticks = Array.makeBy(line.intervals + 1, mark => {
    const x = (mark * scale).toFixed(2)
    return `  \\draw (${x}, -0.14) -- (${x}, 0.14);`
  }).join('\n')
  const labels = Array.map(line.labels, label => {
    const x = posOf(label)
    return `  \\node[below] at (${x}, -0.18) {$${label}$};`
  }).join('\n')
  return [
    `% ${diagramText(Diagram.NumberLine(line))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    `  \\draw (-0.3, 0) -- (${(line.intervals * scale + 0.3).toFixed(2)}, 0);`,
    ticks,
    labels,
    `  \\draw[->, thick] (${arrowPos}, 0.7) -- (${arrowPos}, 0.18);`,
    '\\end{tikzpicture}',
  ].join('\n')
}

const diagramLatex = (diagram: Diagram): string =>
  Diagram.match<string>(diagram, {
    NumberLine: numberLineLatex,
  })

/** Converts a single math token into its LaTeX math-mode syntax (without `$`). */
export const tokenLatex = (token: Problem.Token): string =>
  Problem.Token.match<string>(token, {
    Text: ({ text }) => `\\text{${escapeLatexText(text)}}`,
    Var: ({ name }) => normalizeMathPart(name),
    Power: ({ base, exponent }) =>
      `${mathBase(base)}^{${normalizeMathPart(exponent)}}`,
    Subscript: ({ base, subscript }) =>
      `${mathBase(base)}_{${normalizeMathPart(subscript)}}`,
    Root: ({ index, radicand }) =>
      index === 2
        ? `\\sqrt{${normalizeMathPart(radicand)}}`
        : `\\sqrt[${index}]{${normalizeMathPart(radicand)}}`,
    Num: ({ text }) => numberLatex(text),
    Op: ({ symbol }) => OP_LATEX[symbol] ?? escapeLatexText(symbol),
    Blank: () => '\\square',
    Diagram: ({ diagram }) => diagramLatex(diagram),
    Table: ({ rows }) => tableLatex(rows),
    Frac: ({ maybeWhole, n, d }) => {
      const isNegative = n < 0 || Option.exists(maybeWhole, whole => whole < 0)
      const sign = isNegative ? '-' : ''
      const absN = Math.abs(n)
      return Option.match(maybeWhole, {
        onNone: () => `${sign}\\frac{${absN}}{${d}}`,
        onSome: whole => `${sign}${Math.abs(whole)}\\frac{${absN}}{${d}}`,
      })
    },
  })

const joinMathTokens = (tokens: ReadonlyArray<Problem.Token>): string =>
  pipe(tokens, Array.map(tokenLatex), Array.join(' '))

/** Converts prose + inline math tokens into LaTeX text with `$...$` around math tokens. */
const proseLatex = (tokens: ReadonlyArray<Problem.Token>): string => {
  const parts = Array.map(tokens, (token, index) => {
    const lead = index > 0 && Problem.isSpacedFromPrevious(token) ? ' ' : ''
    const content = Problem.Token.match<string>(token, {
      Text: ({ text }) => escapeLatexText(text),
      Diagram: ({ diagram }) => `\n\n${diagramLatex(diagram)}`,
      Table: ({ rows }) => `\n\\[\n${tableLatex(rows)}\n\\]`,
      Var: () => `$${tokenLatex(token)}$`,
      Power: () => `$${tokenLatex(token)}$`,
      Subscript: () => `$${tokenLatex(token)}$`,
      Root: () => `$${tokenLatex(token)}$`,
      Num: () => `$${tokenLatex(token)}$`,
      Frac: () => `$${tokenLatex(token)}$`,
      Op: () => `$${tokenLatex(token)}$`,
      Blank: () => '$\\square$',
    })
    return `${lead}${content}`
  })
  return parts.join('')
}

/** Formats a problem's answer as LaTeX syntax. */
export const answerLatex = (answer: Problem.Answer): string => {
  const tokens = Problem.answerTokens(answer)
  if (Array.some(tokens, Problem.Token.guards.Text)) {
    return proseLatex(tokens)
  }
  return `$${joinMathTokens(tokens)}$`
}

/** Formats a problem's prompt as LaTeX syntax (inline `$...$` math or prose with inline math). */
export const questionLatex = (problem: Problem.Problem): string => {
  if (
    Problem.isProse(problem.tokens) ||
    Array.some(problem.tokens, Problem.Token.guards.Table) ||
    Array.some(problem.tokens, Problem.Token.guards.Diagram)
  ) {
    return proseLatex(problem.tokens)
  }
  if (Array.some(problem.tokens, Problem.Token.guards.Blank)) {
    return `$${joinMathTokens(problem.tokens)}$`
  }
  return `$${joinMathTokens(problem.tokens)} = \\underline{\\hspace{2.2em}}$`
}

/** Formats a single expression's raw LaTeX formula (for compact inline syntax badges). */
export const inlineFormulaLatex = (problem: Problem.Problem): string => {
  if (
    Problem.isProse(problem.tokens) ||
    Array.some(problem.tokens, Problem.Token.guards.Table) ||
    Array.some(problem.tokens, Problem.Token.guards.Diagram)
  ) {
    const mathTokens = Array.filter(
      problem.tokens,
      token =>
        !Problem.Token.guards.Text(token) &&
        !Problem.Token.guards.Diagram(token),
    )
    if (Array.isArrayNonEmpty(mathTokens)) {
      return joinMathTokens(mathTokens)
    }
    return proseLatex(problem.tokens)
  }
  return joinMathTokens(problem.tokens)
}

/** Formats a problem together with its solution for the LaTeX answer key. */
export const solvedLatex = (problem: Problem.Problem): string => {
  const answerTokens = Problem.answerTokens(problem.answer)
  const rawAnswer = Array.some(answerTokens, Problem.Token.guards.Text)
    ? proseLatex(answerTokens)
    : joinMathTokens(answerTokens)

  return Option.match(
    Array.findFirst(problem.tokens, Problem.Token.guards.Table),
    {
      onSome: ({ rows }) => {
        const words = Array.filter(
          problem.tokens,
          token => !Problem.Token.guards.Table(token),
        )
        const tableStr = tableLatex(rows, `\\mathbf{${rawAnswer}}`)
        return `${proseLatex(words)}\n\\[\n${tableStr}\n\\]`
      },
      onNone: () => {
        if (
          Problem.isProse(problem.tokens) ||
          Array.some(problem.tokens, Problem.Token.guards.Diagram)
        ) {
          return `${proseLatex(problem.tokens)} \\quad \\textbf{Answer:} ${answerLatex(problem.answer)}`
        }
        const filled = Problem.withAnswer(
          problem.tokens,
          tokenLatex,
          '=',
          Array.map(answerTokens, tokenLatex),
        )
        return `$${filled.join(' ')}$`
      },
    },
  )
}

/** Numbered LaTeX question list (snippets without full LaTeX preamble). */
export const questionsListLatex = (
  problems: ReadonlyArray<Problem.Problem>,
  includeAnswers: boolean,
): string =>
  problems
    .map((problem, index) => {
      const body = includeAnswers ? solvedLatex(problem) : questionLatex(problem)
      return `${index + 1}. ${body}`
    })
    .join('\n')

export type WorksheetLatexOptions = Readonly<{
  topic: Topic
  spec: WorksheetSpec
  description: string
  problems: ReadonlyArray<Problem.Problem>
  columns: 'One' | 'Two'
  spacing: 'Compact' | 'Standard' | 'Roomy'
  includeStudentHeader: boolean
  includeAnswerKey: boolean
}>

const itemSepFor = (spacing: 'Compact' | 'Standard' | 'Roomy'): string => {
  if (spacing === 'Compact') {
    return '0.7em'
  }
  if (spacing === 'Roomy') {
    return '2.4em'
  }
  return '1.4em'
}

/** Generates a complete, ready-to-compile LaTeX (.tex) document for the worksheet. */
export const worksheetDocument = (options: WorksheetLatexOptions): string => {
  const {
    topic,
    spec,
    description,
    problems,
    columns,
    spacing,
    includeStudentHeader,
    includeAnswerKey,
  } = options

  const hasDiagram = Array.some(problems, problem =>
    Array.some(problem.tokens, Problem.Token.guards.Diagram),
  )
  const code = `Worksheet ${spec.topicId}-${spec.level}-${spec.seed}`
  const itemSep = itemSepFor(spacing)

  const packages = [
    '\\usepackage[margin=18mm]{geometry}',
    '\\usepackage{amsmath,amssymb}',
    '\\usepackage{enumitem}',
    ...(columns === 'Two' ? ['\\usepackage{multicol}'] : []),
    ...(hasDiagram ? ['\\usepackage{tikz}'] : []),
  ]

  const headerLines = [
    `\\noindent{\\Large\\bfseries ${escapeLatexText(topic.title)}} \\hfill \\framebox[2.6cm][r]{\\rule{0pt}{1.1em} / ${problems.length}}`,
    `\\\\[0.3em]`,
    `{\\small Level ${spec.level} --- ${escapeLatexText(description)}}`,
    '\\\\[0.4em]\\rule{\\linewidth}{0.8pt}',
    ...(includeStudentHeader
      ? [
          '\\vspace{0.8em}',
          '\\noindent\\textbf{Name:} \\hrulefill \\hspace{2em} \\textbf{Date:} \\underline{\\hspace{4cm}}',
        ]
      : []),
    '\\vspace{1em}',
  ]

  const items = problems
    .map(problem => `  \\item ${questionLatex(problem)}`)
    .join('\n')

  const questionList = [
    ...(columns === 'Two' ? ['\\begin{multicols}{2}'] : []),
    `\\begin{enumerate}[itemsep=${itemSep}]`,
    items,
    '\\end{enumerate}',
    ...(columns === 'Two' ? ['\\end{multicols}'] : []),
  ]

  const answerKeyLines = includeAnswerKey
    ? [
        '',
        '\\newpage',
        `\\noindent{\\large\\bfseries Answer Key: ${escapeLatexText(topic.title)}, Level ${spec.level}} \\hfill {\\ttfamily\\footnotesize ${escapeLatexText(code)}}`,
        '\\\\[0.4em]\\rule{\\linewidth}{0.8pt}',
        '\\vspace{0.8em}',
        '\\begin{enumerate}[itemsep=0.6em]',
        ...problems.map(problem => `  \\item ${solvedLatex(problem)}`),
        '\\end{enumerate}',
      ]
    : []

  return [
    '\\documentclass[11pt]{article}',
    ...packages,
    '\\pagestyle{empty}',
    '',
    '\\begin{document}',
    ...headerLines,
    '',
    ...questionList,
    '',
    '\\vfill',
    `\\noindent\\rule{\\linewidth}{0.4pt}\\\\[0.3em]`,
    `\\hfill{\\ttfamily\\footnotesize ${escapeLatexText(code)}}`,
    ...answerKeyLines,
    '\\end{document}',
    '',
  ].join('\n')
}
