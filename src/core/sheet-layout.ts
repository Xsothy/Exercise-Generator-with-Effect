import { Array, Schema } from 'effect'

import { Diagram } from './diagram'
import * as Problem from './problem'
import { Token, isProse, tokensText } from './token'

/** Natural horizontal room a problem needs so prose, tables and diagrams never
 *  feel cramped in narrow worksheet columns. */
export const ProblemWidth = Schema.Literals(['FullRow', 'TwoCol', 'ThreeCol'])
export type ProblemWidth = typeof ProblemWidth.Type

/** Worksheet column mode: `'Auto'` inspects the problems on the sheet and picks
 *  the best column count (while letting wide problems span the full row);
 *  `'One'`, `'Two'` and `'Three'` override the layout manually. */
export const SheetColumns = Schema.Literals(['Auto', 'One', 'Two', 'Three'])
export type SheetColumns = typeof SheetColumns.Type

/** Concrete number of columns rendered on screen, in print preview, and in LaTeX. */
export const ResolvedColumns = Schema.Literals(['One', 'Two', 'Three'])
export type ResolvedColumns = typeof ResolvedColumns.Type

const LONG_PROSE_THRESHOLD = 85
const LONG_DIAGRAM_PROSE_THRESHOLD = 115

const isWideDiagram = (token: Token): boolean =>
  Token.guards.Diagram(token) &&
  (Diagram.guards.NumberLine(token.diagram) ||
    Diagram.guards.BarChart(token.diagram))

const hasDiagram = (tokens: ReadonlyArray<Token>): boolean =>
  Array.some(tokens, Token.guards.Diagram)

const hasTable = (tokens: ReadonlyArray<Token>): boolean =>
  Array.some(tokens, Token.guards.Table)

const hasIntegral = (tokens: ReadonlyArray<Token>): boolean =>
  Array.some(tokens, Token.guards.Integral)

const hasMultiBoxAnswer = (problem: Problem.Problem): boolean =>
  problem.answer._tag === 'Boxes' &&
  Array.filter(problem.answer.pieces, Problem.Piece.guards.Box).length >= 2

/** Classifies a single problem into the tightest grid width where it still
 *  reads comfortably with its answer controls. */
export const classifyProblemWidth = (
  problem: Problem.Problem,
): ProblemWidth => {
  const { tokens } = problem

  if (hasTable(tokens) || Array.some(tokens, isWideDiagram)) {
    return 'FullRow'
  }

  if (isProse(tokens)) {
    const visibleProseTokens = Array.filter(
      tokens,
      token => !Token.guards.Diagram(token),
    )
    const plainLength = tokensText(visibleProseTokens).length
    const threshold = hasDiagram(tokens)
      ? LONG_DIAGRAM_PROSE_THRESHOLD
      : LONG_PROSE_THRESHOLD
    if (plainLength >= threshold) {
      return 'FullRow'
    }
    return 'TwoCol'
  }

  if (
    hasDiagram(tokens) ||
    hasIntegral(tokens) ||
    Problem.isEquation(tokens) ||
    hasMultiBoxAnswer(problem)
  ) {
    return 'TwoCol'
  }

  return 'ThreeCol'
}

/** Resolves `'Auto'` into `'One'`, `'Two'` or `'Three'` columns based on the
 *  problems currently on the worksheet. Manual modes return themselves directly. */
export const resolveSheetColumns = (
  mode: SheetColumns,
  problems: ReadonlyArray<Problem.Problem>,
): ResolvedColumns => {
  if (mode !== 'Auto') {
    return mode
  }
  if (problems.length === 0) {
    return 'Two'
  }

  const widths = Array.map(problems, classifyProblemWidth)
  const fullRowCount = Array.filter(widths, width => width === 'FullRow').length
  const twoColCount = Array.filter(widths, width => width === 'TwoCol').length

  if (fullRowCount === problems.length || fullRowCount * 2 >= problems.length) {
    return 'One'
  }
  if (fullRowCount > 0 || twoColCount > 0) {
    return 'Two'
  }
  return 'Three'
}

/** Whether an individual problem card should span the full row (`col-span-full`)
 *  inside a multi-column worksheet grid when `'Auto'` layout is active. */
export const shouldSpanFullRow = (
  mode: SheetColumns,
  problem: Problem.Problem,
): boolean => mode === 'Auto' && classifyProblemWidth(problem) === 'FullRow'

/** Short human-readable label for a resolved column count. */
export const resolvedColumnLabel = (columns: ResolvedColumns): string => {
  switch (columns) {
    case 'One':
      return '1 col'
    case 'Two':
      return '2 cols'
    case 'Three':
      return '3 cols'
  }
}
