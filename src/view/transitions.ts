import type { Strand } from '../core'

const STRAND_TRANSITION_KEYS: Readonly<Record<Strand, string>> = {
  Number: 'number',
  'Algebra and functions': 'algebra',
  'Geometry and measures': 'geometry',
  'Statistics and probability': 'statistics',
  Calculus: 'calculus',
  Mechanics: 'mechanics',
}

/** Stable, CSS-safe identifier for a math strand's shared-element View Transitions. */
export const strandTransitionKey = (strand: Strand): string =>
  STRAND_TRANSITION_KEYS[strand]

/** Class applying the unique `view-transition-name` for a strand's hero artwork. */
export const strandArtTransitionClass = (strand: Strand): string =>
  `vt-strand-art-${strandTransitionKey(strand)}`

/** Class applying the unique `view-transition-name` for a strand's title. */
export const strandTitleTransitionClass = (strand: Strand): string =>
  `vt-strand-title-${strandTransitionKey(strand)}`
