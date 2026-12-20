import { Array, Schema } from 'effect'

import type { Topic } from './topic'

/** Three-tier difficulty selector used for Statistics & Probability exercises
 *  on both the Main Mat and the Worksheet toolbar. */
export const StatsDifficulty = Schema.Literals(['Easy', 'Medium', 'Hard'])
export type StatsDifficulty = typeof StatsDifficulty.Type

export const DIFFICULTY_ORDER: ReadonlyArray<StatsDifficulty> = [
  'Easy',
  'Medium',
  'Hard',
]

/** Concise one-line scope summary shown below the Statistics & Probability
 *  difficulty selector on the Main Mat. */
export const DIFFICULTY_DESCRIPTIONS: Readonly<
  Record<StatsDifficulty, string>
> = {
  Easy: 'Small whole-number datasets, single-step counting, and simple single-event probabilities.',
  Medium:
    'Larger datasets, two-step averages, permutations, unions, and complements.',
  Hard: 'Negative or decimal datasets, combinations, conditional tables, and compound probability.',
}

/** Maps a difficulty tier to the default 1-based level number for a topic.
 *  Works uniformly for 3-level topics (1/2/3) and 4-level topics (1/2/4). */
export const levelForDifficulty = (
  topic: Pick<Topic, 'levels'>,
  difficulty: StatsDifficulty,
): number => {
  const count = topic.levels.length
  if (count <= 1) return 1
  switch (difficulty) {
    case 'Easy':
      return 1
    case 'Medium':
      return Math.min(2, count)
    case 'Hard':
      return count
  }
}

/** Maps a 1-based level number back to its difficulty tier so URLs with
 *  explicit levels stay seamlessly synced with the Easy / Medium / Hard UI. */
export const difficultyOfLevel = (
  topic: Pick<Topic, 'levels'>,
  level: number,
): StatsDifficulty => {
  const count = topic.levels.length
  if (level <= 1) return 'Easy'
  if (level >= count) return 'Hard'
  return 'Medium'
}

/** All 1-based level numbers belonging to a difficulty tier. For 4-level
 *  topics, `'Medium'` spans levels 2 and 3 so students can still reach every
 *  level without breaking existing URLs. */
export const levelsInDifficulty = (
  topic: Pick<Topic, 'levels'>,
  difficulty: StatsDifficulty,
): ReadonlyArray<number> => {
  const count = topic.levels.length
  return Array.filter(
    Array.makeBy(count, index => index + 1),
    level => difficultyOfLevel(topic, level) === difficulty,
  )
}
