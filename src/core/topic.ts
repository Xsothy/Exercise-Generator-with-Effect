import { Schema } from 'effect'

import type { Generator } from './generator'
import type { Token } from './problem'

/** The top-level branches of the topic tree. */
export const Strand = Schema.Literals([
  'Number',
  'Algebra and functions',
  'Geometry and measures',
  'Statistics and probability',
  'Calculus',
  'Mechanics',
])
export type Strand = typeof Strand.Type

export type Level = Readonly<{
  description: string
  generate: Generator
}>

export type Topic = Readonly<{
  /** Stable identifier, used in worksheet links. */
  id: string
  strand: Strand
  /** The branch inside the strand that holds this topic, such as "Fractions" under Number. */
  subStrand: string
  title: string
  /** A representative question, shown on the topic's card in the library. */
  sample: ReadonlyArray<Token>
  levels: ReadonlyArray<Level>
}>
