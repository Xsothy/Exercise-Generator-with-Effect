import { Schema } from 'effect'

import plannedTopics from './planned-topics.json'
import { Strand } from './topic'

/** A topic in the topic tree that has no levels yet, shown in the library as
 *  coming soon. */
export const PlannedTopic = Schema.Struct({
  strand: Strand,
  subStrand: Schema.String,
  title: Schema.String,
  description: Schema.String,
  /** The grades it is usually taught in, such as `G6–G8`. */
  grades: Schema.String,
})
export type PlannedTopic = typeof PlannedTopic.Type

/** Every topic of the grade 1–12 topic inventory that can be generated and
 *  checked automatically but is not built yet, in inventory order. Taken from
 *  `research/math-topic-inventory.md` on the `wayfinder/math-topic-inventory`
 *  branch, without the rows a topic already covers and without the owner's
 *  to-dos (proofs, constructions and the like), which no worksheet can mark.
 *  When a topic is built, remove its row here. */
export const planned: ReadonlyArray<PlannedTopic> = Schema.decodeUnknownSync(
  Schema.Array(PlannedTopic),
)(plannedTopics)
