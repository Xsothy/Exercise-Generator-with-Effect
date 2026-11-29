import { Schema } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

/** `Almost` is the right value in the wrong shape, such as `2/4` where `1/2` is
 *  wanted. `Invalid` is input that cannot be read as an answer at all. */
export const Verdict = defineTaggedUnion({
  Empty: {},
  Correct: {},
  Incorrect: {},
  Almost: { hint: Schema.String },
  Invalid: { hint: Schema.String },
})
export type Verdict = typeof Verdict.Type
