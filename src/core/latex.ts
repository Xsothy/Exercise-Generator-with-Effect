import { Array, Option, pipe } from 'effect'

import type { WorksheetSpec } from './catalog'
import {
  type AnalogClockDiagram,
  type AngleFigureDiagram,
  type BarChartDiagram,
  type CircleDiagram,
  Diagram,
  type FractionShapeDiagram,
  type NumberLine,
  type RectangleDiagram,
  type RightTriangleDiagram,
  type ShapeFigureDiagram,
  type TrigTriangleDiagram,
  diagramText,
} from './diagram'
import * as Problem from './problem'
import { explainProblem } from './solutions'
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
  ';': ',\\quad',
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
    .replace(/\|/g, '$\\mid$')
    .replace(/°/g, '$^\\circ$')
    .replace(/²/g, '$^2$')
    .replace(/³/g, '$^3$')
    .replace(/′/g, "'")
    .replace(/−/g, '$-$ ')
    .replace(/×/g, '$\\times$')
    .replace(/÷/g, '$\\div$')
    .replace(/⇒/g, '$\\implies$')
    .replace(/≈/g, '$\\approx$')
    .replace(/≤/g, '$\\le$')
    .replace(/≥/g, '$\\ge$')
    .replace(/θ/g, '$\\theta$')
    .replace(/π/g, '$\\pi$')
    .replace(/√/g, '$\\sqrt{}$')

const normalizeMathPart = (text: string): string =>
  text
    .replace(new RegExp(Problem.MINUS, 'g'), '-')
    .replace(/′/g, "'")
    .replace(/%/g, '\\%')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/θ/g, '\\theta')
    .replace(/…/g, '\\dots')
    .replace(/π(?=[A-Za-z])/g, '\\pi ')
    .replace(/π/g, '\\pi')

const isAtomicLatex = (part: string): boolean =>
  /^[A-Za-z0-9.]+$/.test(part) ||
  /^\\pi$/.test(part) ||
  /^\([^()]*\)$/.test(part)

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

const rectangleLatex = (rect: RectangleDiagram): string => {
  const wLabel = Option.contains(rect.unknownSide, 'Width')
    ? '$x$'
    : `$${rect.width}\\text{ ${rect.unit}}$`
  const hLabel = Option.contains(rect.unknownSide, 'Height')
    ? '$x$'
    : `$${rect.height}\\text{ ${rect.unit}}$`
  return [
    `% ${diagramText(Diagram.Rectangle(rect))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    '  \\draw[thick] (0,0) rectangle (3.4,2.0);',
    '  \\draw (0,0.28) -- (0.28,0.28) -- (0.28,0);',
    `  \\node[above] at (1.7,2.05) {${wLabel}};`,
    `  \\node[right] at (3.45,1.0) {${hLabel}};`,
    '\\end{tikzpicture}',
  ].join('\n')
}

const rightTriangleLatex = (tri: RightTriangleDiagram): string => {
  const bLabel =
    tri.unknown === 'Base' ? '$x$' : `$${tri.base}\\text{ ${tri.unit}}$`
  const hLabel =
    tri.unknown === 'Height' ? '$x$' : `$${tri.height}\\text{ ${tri.unit}}$`
  const hypLabel =
    tri.unknown === 'Hypotenuse'
      ? '$x$'
      : Option.match(tri.hypotenuse, {
          onNone: () => '',
          onSome: val => `$${val}\\text{ ${tri.unit}}$`,
        })
  return [
    `% ${diagramText(Diagram.RightTriangle(tri))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    '  \\draw[thick] (0,0) -- (3.2,0) -- (0,2.1) -- cycle;',
    '  \\draw (0,0.28) -- (0.28,0.28) -- (0.28,0);',
    `  \\node[below] at (1.6,-0.05) {${bLabel}};`,
    `  \\node[left] at (-0.05,1.05) {${hLabel}};`,
    ...(hypLabel !== ''
      ? [`  \\node[above right] at (1.6,1.05) {${hypLabel}};`]
      : []),
    '\\end{tikzpicture}',
  ].join('\n')
}

const angleFigureLatex = (fig: AngleFigureDiagram): string => {
  if (fig.kind === 'StraightLine') {
    const deg = Option.getOrElse(Array.head(fig.given), () => 120)
    return [
      `% ${diagramText(Diagram.AngleFigure(fig))}`,
      '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
      '  \\draw[thick] (-2.2,0) -- (2.2,0);',
      '  \\draw[thick] (0,0) -- (55:2.0);',
      `  \\node at (-0.9,0.55) {$${deg}^\\circ$};`,
      '  \\node at (0.85,0.55) {$x^\\circ$};',
      '\\end{tikzpicture}',
    ].join('\n')
  }
  const a1 = Option.getOrElse(Array.get(fig.given, 0), () => 60)
  const a2 = Option.getOrElse(Array.get(fig.given, 1), () => 55)
  return [
    `% ${diagramText(Diagram.AngleFigure(fig))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    '  \\draw[thick] (0,0) -- (3.6,0) -- (1.5,2.2) -- cycle;',
    `  \\node at (0.65,0.32) {$${a1}^\\circ$};`,
    `  \\node at (2.85,0.32) {$${a2}^\\circ$};`,
    '  \\node at (1.55,1.6) {$x^\\circ$};',
    '\\end{tikzpicture}',
  ].join('\n')
}

const trigTriangleLatex = (tri: TrigTriangleDiagram): string => {
  const unitSuffix = tri.unit === '' ? '' : `\\text{ ${tri.unit}}`
  const oppLabel =
    tri.unknown === 'Opposite'
      ? '$x$'
      : tri.opposite > 0
        ? `$${tri.opposite}${unitSuffix}$`
        : ''
  const adjLabel =
    tri.unknown === 'Adjacent'
      ? '$x$'
      : tri.adjacent > 0
        ? `$${tri.adjacent}${unitSuffix}$`
        : ''
  const hypLabel =
    tri.unknown === 'Hypotenuse'
      ? '$x$'
      : tri.hypotenuse > 0
        ? `$${tri.hypotenuse}${unitSuffix}$`
        : ''
  const angleTex = tri.angleLabel.includes('θ')
    ? '$\\theta$'
    : `$${tri.angleLabel.replace(/°/g, '^\\circ')}$`

  return [
    `% ${diagramText(Diagram.TrigTriangle(tri))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    '  \\draw[thick] (0,0) -- (3.4,0) -- (0,2.1) -- cycle;',
    '  \\draw (0,0.28) -- (0.28,0.28) -- (0.28,0);',
    '  \\draw (2.8,0) arc (180:148:0.6);',
    `  \\node at (2.45,0.28) {${angleTex}};`,
    ...(adjLabel !== '' ? [`  \\node[below] at (1.7,-0.06) {${adjLabel}};`] : []),
    ...(oppLabel !== '' ? [`  \\node[left] at (-0.06,1.05) {${oppLabel}};`] : []),
    ...(hypLabel !== '' ? [`  \\node[above right] at (1.7,1.08) {${hypLabel}};`] : []),
    '\\end{tikzpicture}',
  ].join('\n')
}

const circleDiagramLatex = (circle: CircleDiagram): string => {
  const label =
    circle.given === 'Radius'
      ? `$r = ${circle.radius}\\text{ ${circle.unit}}$`
      : `$d = ${circle.radius * 2}\\text{ ${circle.unit}}$`
  if (circle.shape === 'Semicircle') {
    return [
      `% ${diagramText(Diagram.Circle(circle))}`,
      '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
      '  \\draw[thick] (-1.5,0) -- (1.5,0) arc (0:180:1.5) -- cycle;',
      '  \\fill (0,0) circle (1.5pt);',
      `  \\node[below] at (0.75,-0.08) {${label}};`,
      '\\end{tikzpicture}',
    ].join('\n')
  }
  const startX = circle.given === 'Radius' ? '0' : '-1.3'
  const labelX = circle.given === 'Radius' ? '0.65' : '0'
  return [
    `% ${diagramText(Diagram.Circle(circle))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    '  \\draw[thick] (0,0) circle (1.3);',
    '  \\fill (0,0) circle (1.5pt);',
    `  \\draw[dashed] (${startX},0) -- (1.3,0);`,
    `  \\node[above] at (${labelX},0.06) {${label}};`,
    '\\end{tikzpicture}',
  ].join('\n')
}

const fractionShapeLatex = (shape: FractionShapeDiagram): string => {
  const parts = Math.max(2, shape.parts)
  const shaded = Math.max(0, Math.min(parts, shape.shaded))
  if (shape.kind === 'Bar') {
    const totalW = 4.2
    const segW = totalW / parts
    const shadedW = (shaded * segW).toFixed(2)
    const dividers = Array.makeBy(parts - 1, idx => {
      const x = ((idx + 1) * segW).toFixed(2)
      return `  \\draw (${x},0) -- (${x},0.75);`
    })
    return [
      `% ${diagramText(Diagram.FractionShape(shape))}`,
      '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
      `  \\fill[black!22] (0,0) rectangle (${shadedW},0.75);`,
      ...dividers,
      `  \\draw[thick] (0,0) rectangle (${totalW.toFixed(2)},0.75);`,
      '\\end{tikzpicture}',
    ].join('\n')
  }
  const stepDeg = 360 / parts
  const shadedArc = (90 - shaded * stepDeg).toFixed(1)
  const spokes = Array.makeBy(parts, idx => {
    const deg = (90 - idx * stepDeg).toFixed(1)
    return `  \\draw (0,0) -- (${deg}:1.1);`
  })
  return [
    `% ${diagramText(Diagram.FractionShape(shape))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    `  \\fill[black!22] (0,0) -- (90:1.1) arc (90:${shadedArc}:1.1) -- cycle;`,
    ...spokes,
    '  \\draw[thick] (0,0) circle (1.1);',
    '\\end{tikzpicture}',
  ].join('\n')
}

const analogClockLatex = (clock: AnalogClockDiagram): string => {
  const hour12 = ((clock.hour % 12) + 12) % 12 || 12
  const minDeg = (90 - clock.minute * 6).toFixed(1)
  const hourDeg = (90 - ((hour12 % 12) + clock.minute / 60) * 30).toFixed(1)
  const numerals = Array.makeBy(12, i => {
    const n = i === 0 ? 12 : i
    const deg = (90 - i * 30).toFixed(1)
    return `  \\node[font=\\scriptsize] at (${deg}:1.12) {${n}};`
  })
  return [
    `% ${diagramText(Diagram.AnalogClock(clock))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    '  \\draw[thick] (0,0) circle (1.45);',
    ...numerals,
    `  \\draw[line width=1.6pt, line cap=round] (0,0) -- (${hourDeg}:0.7);`,
    `  \\draw[thick, line cap=round] (0,0) -- (${minDeg}:1.02);`,
    '  \\fill (0,0) circle (1.5pt);',
    '\\end{tikzpicture}',
  ].join('\n')
}

const barChartLatex = (chart: BarChartDiagram): string => {
  const maxVal = Math.max(chart.scale, ...Array.map(chart.bars, b => b.value))
  const lines = Array.map(chart.bars, (bar, idx) => {
    const x = (idx * 1.15 + 0.5).toFixed(2)
    const h = ((bar.value / maxVal) * 2.2).toFixed(2)
    return [
      `  \\fill[black!22] (${x},0) rectangle (${(idx * 1.15 + 1.2).toFixed(2)},${h});`,
      `  \\draw (${x},0) rectangle (${(idx * 1.15 + 1.2).toFixed(2)},${h});`,
      `  \\node[below, font=\\scriptsize] at (${(idx * 1.15 + 0.85).toFixed(2)},0) {${escapeLatexText(bar.label)}};`,
    ].join('\n')
  })
  const width = (chart.bars.length * 1.15 + 0.4).toFixed(2)
  return [
    `% ${diagramText(Diagram.BarChart(chart))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    `  \\draw[thick] (0,0) -- (${width},0);`,
    '  \\draw[thick] (0,0) -- (0,2.5);',
    ...lines,
    `  \\node[above, font=\\footnotesize\\bfseries] at (${(chart.bars.length * 0.575 + 0.2).toFixed(2)},2.55) {${escapeLatexText(chart.title)}};`,
    '\\end{tikzpicture}',
  ].join('\n')
}

const shapeFigureLatex = (fig: ShapeFigureDiagram): string => {
  const sides = (() => {
    switch (fig.shape) {
      case 'Pentagon':
        return 5
      case 'Hexagon':
        return 6
      case 'Octagon':
        return 8
      case 'Square':
      case 'Rectangle':
      case 'Parallelogram':
      case 'Rhombus':
      case 'Trapezium':
        return 4
      default:
        return 3
    }
  })()
  const path =
    fig.shape === 'Rectangle'
      ? '(0,0) rectangle (2.6,1.4)'
      : fig.shape === 'Square'
        ? '(0,0) rectangle (1.6,1.6)'
        : fig.shape === 'Parallelogram'
          ? '(0,0) -- (2.2,0) -- (2.8,1.3) -- (0.6,1.3) -- cycle'
          : fig.shape === 'Rhombus'
            ? '(1.1,0) -- (2.2,0.9) -- (1.1,1.8) -- (0,0.9) -- cycle'
            : fig.shape === 'Trapezium'
              ? '(0,0) -- (2.6,0) -- (2.0,1.3) -- (0.6,1.3) -- cycle'
              : fig.shape === 'RightTriangle'
                ? '(0,0) -- (2.2,0) -- (0,1.6) -- cycle'
                : Array.makeBy(sides, i => {
                    const deg = (90 + (i * 360) / sides).toFixed(1)
                    return `(${deg}:1.1)`
                  }).join(' -- ') + ' -- cycle'

  return [
    `% ${diagramText(Diagram.ShapeFigure(fig))}`,
    '\\begin{tikzpicture}[baseline=(current bounding box.center)]',
    `  \\draw[thick, fill=black!8] ${path};`,
    '\\end{tikzpicture}',
  ].join('\n')
}

const diagramLatex = (diagram: Diagram): string =>
  Diagram.match<string>(diagram, {
    NumberLine: numberLineLatex,
    Rectangle: rectangleLatex,
    RightTriangle: rightTriangleLatex,
    AngleFigure: angleFigureLatex,
    TrigTriangle: trigTriangleLatex,
    Circle: circleDiagramLatex,
    FractionShape: fractionShapeLatex,
    AnalogClock: analogClockLatex,
    BarChart: barChartLatex,
    ShapeFigure: shapeFigureLatex,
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
    Integral: ({ lower, upper }) =>
      `\\int_{${normalizeMathPart(lower)}}^{${normalizeMathPart(upper)}}`,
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
      Integral: () => `$${tokenLatex(token)}$`,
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

const equationBlankLatex = (answer: Problem.Answer): string => {
  if (answer._tag === 'Boxes') {
    const fields = Array.getSomes(
      Array.map(answer.pieces, piece =>
        piece._tag === 'Box' ? Option.some(piece.field) : Option.none(),
      ),
    )
    if (Array.contains(fields, 'ineq')) {
      return 'x \\; \\square \\; \\underline{\\hspace{2.0em}}'
    }
    if (Array.contains(fields, 'x') && Array.contains(fields, 'y')) {
      return 'x = \\underline{\\hspace{1.8em}},\\; y = \\underline{\\hspace{1.8em}}'
    }
    if (Array.contains(fields, 'root')) {
      return 'x = \\underline{\\hspace{1.8em}},\\; \\underline{\\hspace{1.8em}}'
    }
  }
  return 'x = \\underline{\\hspace{2.2em}}'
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
  if (Problem.isEquation(problem.tokens)) {
    return `$${joinMathTokens(problem.tokens)}, \\quad ${equationBlankLatex(problem.answer)}$`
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
export const solvedLatex = (
  problem: Problem.Problem,
  includeSteps = false,
): string => {
  const answerTokens = Problem.answerTokens(problem.answer)
  const rawAnswer = Array.some(answerTokens, Problem.Token.guards.Text)
    ? proseLatex(answerTokens)
    : joinMathTokens(answerTokens)

  const base = Option.match(
    Array.findFirst(problem.tokens, Problem.Token.guards.Table),
    {
      onSome: ({ rows }) => {
        const words = Array.filter(
          problem.tokens,
          token => !Problem.Token.guards.Table(token),
        )
        const hasBlank = Array.some(rows, row =>
          Array.some(row, Problem.Cell.guards.Blank),
        )
        const tableStr = tableLatex(rows, `\\mathbf{${rawAnswer}}`)
        return hasBlank
          ? `${proseLatex(words)}\n\\[\n${tableStr}\n\\]`
          : `${proseLatex(words)}\n\\[\n${tableStr}\n\\]\n\\textbf{Answer:} ${answerLatex(problem.answer)}`
      },
      onNone: () => {
        if (
          Problem.isProse(problem.tokens) ||
          Array.some(problem.tokens, Problem.Token.guards.Diagram)
        ) {
          return `${proseLatex(problem.tokens)} \\quad \\textbf{Answer:} ${answerLatex(problem.answer)}`
        }
        if (Problem.isEquation(problem.tokens)) {
          return `$${joinMathTokens(problem.tokens)} \\implies ${rawAnswer}$`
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

  if (!includeSteps) {
    return base
  }
  const { steps } = explainProblem(problem)
  const stepsText = steps
    .map(step => `    \\item ${escapeLatexText(step)}`)
    .join('\n')
  return `${base}\n  \\begin{itemize}[nosep, leftmargin=1.4em]\n${stepsText}\n  \\end{itemize}`
}

/** Numbered LaTeX question list (snippets without full LaTeX preamble). */
export const questionsListLatex = (
  problems: ReadonlyArray<Problem.Problem>,
  includeAnswers: boolean,
  includeWorkedSteps = false,
): string =>
  problems
    .map((problem, index) => {
      const body = includeAnswers
        ? solvedLatex(problem, includeWorkedSteps)
        : questionLatex(problem)
      return `${index + 1}. ${body}`
    })
    .join('\n')

export type WorksheetLatexOptions = Readonly<{
  topic: Topic
  spec: WorksheetSpec
  description: string
  problems: ReadonlyArray<Problem.Problem>
  columns: 'One' | 'Two' | 'Three'
  spacing: 'Compact' | 'Standard' | 'Roomy'
  includeStudentHeader: boolean
  includeAnswerKey: boolean
  includeWorkedSteps?: boolean
}>

export type CustomWorksheetLatexOptions = Readonly<{
  title: string
  subtitle: string
  answerKeyTitle?: string
  code: string
  problems: ReadonlyArray<Problem.Problem>
  columns: 'One' | 'Two' | 'Three'
  spacing: 'Compact' | 'Standard' | 'Roomy'
  includeStudentHeader: boolean
  includeAnswerKey: boolean
  includeWorkedSteps?: boolean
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

/** Generates a complete, ready-to-compile LaTeX (.tex) document from title/subtitle/problems. */
export const customWorksheetDocument = (
  options: CustomWorksheetLatexOptions,
): string => {
  const {
    title,
    subtitle,
    answerKeyTitle = `Answer Key: ${title}`,
    code,
    problems,
    columns,
    spacing,
    includeStudentHeader,
    includeAnswerKey,
    includeWorkedSteps = false,
  } = options

  const hasDiagram = Array.some(problems, problem =>
    Array.some(problem.tokens, Problem.Token.guards.Diagram),
  )
  const itemSep = itemSepFor(spacing)

  const multiColCount = columns === 'Three' ? 3 : columns === 'Two' ? 2 : 1

  const packages = [
    '\\usepackage[margin=18mm]{geometry}',
    '\\usepackage{amsmath,amssymb}',
    '\\usepackage{enumitem}',
    ...(multiColCount > 1 ? ['\\usepackage{multicol}'] : []),
    ...(hasDiagram ? ['\\usepackage{tikz}'] : []),
  ]

  const headerLines = [
    `\\noindent{\\Large\\bfseries ${escapeLatexText(title)}} \\hfill \\framebox[2.6cm][r]{\\rule{0pt}{1.1em} / ${problems.length}}`,
    `\\\\[0.3em]`,
    `{\\small ${escapeLatexText(subtitle)}}`,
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
    ...(multiColCount > 1 ? [`\\begin{multicols}{${multiColCount}}`] : []),
    `\\begin{enumerate}[itemsep=${itemSep}]`,
    items,
    '\\end{enumerate}',
    ...(multiColCount > 1 ? ['\\end{multicols}'] : []),
  ]

  const answerKeyLines = includeAnswerKey
    ? [
        '',
        '\\newpage',
        `\\noindent{\\large\\bfseries ${escapeLatexText(answerKeyTitle)}} \\hfill {\\ttfamily\\footnotesize ${escapeLatexText(code)}}`,
        '\\\\[0.4em]\\rule{\\linewidth}{0.8pt}',
        '\\vspace{0.8em}',
        '\\begin{enumerate}[itemsep=0.6em]',
        ...problems.map(
          problem => `  \\item ${solvedLatex(problem, includeWorkedSteps)}`,
        ),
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

/** Generates a complete, ready-to-compile LaTeX (.tex) document for a single-topic worksheet. */
export const worksheetDocument = (options: WorksheetLatexOptions): string =>
  customWorksheetDocument({
    title: options.topic.title,
    subtitle: `Level ${options.spec.level} --- ${options.description}`,
    answerKeyTitle: `Answer Key: ${options.topic.title}, Level ${options.spec.level}`,
    code: `Worksheet ${options.spec.topicId}-${options.spec.level}-${options.spec.seed}`,
    problems: options.problems,
    columns: options.columns,
    spacing: options.spacing,
    includeStudentHeader: options.includeStudentHeader,
    includeAnswerKey: options.includeAnswerKey,
    ...(options.includeWorkedSteps !== undefined
      ? { includeWorkedSteps: options.includeWorkedSteps }
      : {}),
  })
