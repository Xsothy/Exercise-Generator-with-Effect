import { Array, Option, String, pipe } from 'effect'

import { BOXES, COMPOSERS, type Field, kindOf } from './answer'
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

/** The boxes needed to answer a problem, in reading order. */
export const fields = (problem: Problem): ReadonlyArray<Field> =>
  slotFields(layout(problem))

export const emptyResponse = (problem: Problem): ReadonlyArray<string> =>
  Array.map(fields(problem), () => '')

/** Strips characters that cannot appear in a box, so only valid input stays. */
export const mask = (field: Field, input: string): string => {
  const spec = box(field)
  return spec._tag === 'Text' ? spec.mask(input) : input
}

const partOf =
  (boxes: ReadonlyArray<Field>, parts: ReadonlyArray<string>) =>
  (field: Field): string =>
    pipe(
      Array.findFirstIndex(boxes, candidate => candidate === field),
      Option.flatMap(index => Array.get(parts, index)),
      Option.match({ onNone: () => '', onSome: String.trim }),
    )

/** Joins the boxes into the text form understood by `Check.check`. */
export const compose = (
  boxes: ReadonlyArray<Field>,
  parts: ReadonlyArray<string>,
): string =>
  pipe(
    Array.head(boxes),
    Option.match({
      onNone: () => '',
      onSome: first => COMPOSERS[first](partOf(boxes, parts)),
    }),
  )
