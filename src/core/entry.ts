import { Array } from 'effect'

import { BOXES, type Field, kindOf } from './answer'
import { type Box, type Slot, slotFields } from './answer-kind'
import type { Problem } from './problem'

export type { Field } from './answer'
export type { Box } from './answer-kind'
export { Slot } from './answer-kind'

/** The Answer layout a problem is answered in: its boxes and fixed symbols, in
 *  reading order. Answers are entered in boxes, never as free text. */
export const layout = (problem: Problem): ReadonlyArray<Slot<Field>> =>
  kindOf(problem.answer).layout(problem.tokens)

/** How a box takes input. */
export const box = (field: Field): Box => BOXES[field]

/** The boxes needed to answer a problem, in reading order. The same kind of
 *  box can appear more than once, so a box is known by its position. */
export const fields = (problem: Problem): ReadonlyArray<Field> =>
  slotFields(layout(problem))

/** What each box is called for screen readers, in reading order. A kind of
 *  box that appears more than once is numbered by its place among its kind,
 *  such as `number 1` and `number 2`, so no two boxes share a name. */
export const labels = (problem: Problem): ReadonlyArray<string> => {
  const boxes = fields(problem)
  const countOf = (field: Field, within: ReadonlyArray<Field>): number =>
    Array.filter(within, other => other === field).length
  return Array.map(boxes, (field, index) =>
    countOf(field, boxes) > 1
      ? `${box(field).label} ${countOf(field, Array.take(boxes, index + 1))}`
      : box(field).label,
  )
}

export const emptyResponse = (problem: Problem): ReadonlyArray<string> =>
  Array.map(fields(problem), () => '')

/** Strips characters that cannot appear in a box, so only valid input stays. */
export const mask = (field: Field, input: string): string => {
  const spec = box(field)
  return spec._tag === 'Text' ? spec.mask(input) : input
}

/** Joins what was entered in a problem's boxes, in reading order, into the
 *  text form understood by `Check.check`. */
export const compose = (
  problem: Problem,
  parts: ReadonlyArray<string>,
): string => kindOf(problem.answer).compose(problem.tokens, parts)
