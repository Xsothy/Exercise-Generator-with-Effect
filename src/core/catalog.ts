import { Array, Effect, Option, Order, Random, Schema, pipe } from 'effect'

import * as Algebra from './exercises/algebra'
import * as Arithmetic from './exercises/arithmetic'
import * as Coordinates from './exercises/coordinates'
import * as Factors from './exercises/factors'
import * as Fraction from './exercises/fraction'
import * as FunctionTables from './exercises/function-tables'
import * as NumberLine from './exercises/number-line'
import * as Percentages from './exercises/percentages'
import * as Powers from './exercises/powers'
import * as Prime from './exercises/prime'
import * as Ratio from './exercises/ratio'
import * as RoundedRoots from './exercises/rounded-roots'
import * as Signed from './exercises/signed'
import * as Statistics from './exercises/statistics'
import * as Time from './exercises/time'
import * as WordProblems from './exercises/word-problems'
import { generateSet } from './generator'
import { type PlannedTopic, planned } from './planned'

export type { PlannedTopic } from './planned'
import type { Problem } from './problem'
import { type Level, type Topic, Strand as TopicStrand } from './topic'

export const topics: ReadonlyArray<Topic> = [
  ...NumberLine.topics,
  ...Arithmetic.topics,
  ...WordProblems.topics,
  ...Fraction.topics,
  ...Percentages.topics,
  ...Signed.topics,
  ...Factors.topics,
  ...Prime.topics,
  ...Powers.topics,
  ...RoundedRoots.topics,
  ...Time.topics,
  ...Algebra.topics,
  ...FunctionTables.topics,
  ...Coordinates.topics,
  ...Ratio.topics,
  ...Statistics.topics,
]

export const findTopic = (id: string): Option.Option<Topic> =>
  Array.findFirst(topics, topic => topic.id === id)

export const findLevel = (topic: Topic, level: number): Option.Option<Level> =>
  Array.get(topic.levels, level - 1)

export const MAX_QUESTIONS = 60
export const DEFAULT_QUESTIONS = 20

/** Everything needed to reproduce a worksheet exactly. `level` is 1-based. */
export const WorksheetSpec = Schema.Struct({
  topicId: Schema.String,
  level: Schema.Number,
  count: Schema.Number,
  seed: Schema.String,
})
export type WorksheetSpec = typeof WorksheetSpec.Type

const clamp = (value: number, max: number): number =>
  Math.min(max, Math.max(1, Number.isFinite(value) ? Math.trunc(value) : 1))

export const clampLevel = (topic: Topic, level: number): number =>
  clamp(level, topic.levels.length)

export const clampCount = (count: number): number => clamp(count, MAX_QUESTIONS)

/** Keeps only the characters a seed may contain, so a hand-edited link cannot
 *  smuggle anything else into the page. */
export const sanitizeSeed = (seed: string): string =>
  seed.replace(/[^a-z0-9]/gi, '').slice(0, 12)

/** The questions for a spec. The same spec always produces the same questions,
 *  which is what lets a link or a printed code reproduce a worksheet. */
export const generateWorksheet = (
  spec: WorksheetSpec,
): Effect.Effect<ReadonlyArray<Problem>> =>
  pipe(
    findTopic(spec.topicId),
    Option.flatMap(topic => findLevel(topic, spec.level)),
    Option.match({
      onNone: () => Effect.succeed([]),
      onSome: level =>
        generateSet(level.generate, clampCount(spec.count)).pipe(
          Random.withSeed(`${spec.topicId}/${spec.level}/${spec.seed}`),
        ),
    }),
  )

// LIBRARY

/** One topic as the library lists it: ready to make worksheets from, or in
 *  the topic tree but coming soon. */
export type LibraryItem =
  | Readonly<{ _tag: 'Ready'; topic: Topic }>
  | Readonly<{ _tag: 'ComingSoon'; topic: PlannedTopic }>

/** Every topic of the topic tree, ready ones first. */
export const library: ReadonlyArray<LibraryItem> = [
  ...Array.map(topics, topic => ({ _tag: 'Ready' as const, topic })),
  ...Array.map(planned, topic => ({ _tag: 'ComingSoon' as const, topic })),
]

export type SubStrand = Readonly<{
  title: string
  items: Array.NonEmptyReadonlyArray<LibraryItem>
}>

export type Strand = Readonly<{
  title: TopicStrand
  subStrands: Array.NonEmptyReadonlyArray<SubStrand>
  readyCount: number
  comingSoonCount: number
}>

/** Sub-strands in topic-tree order: the inventory's order, then any that only
 *  ready topics use. */
const SUB_STRAND_ORDER: ReadonlyArray<string> = Array.dedupe([
  ...Array.map(planned, topic => topic.subStrand),
  ...Array.map(topics, topic => topic.subStrand),
])

const indexIn = <A>(items: ReadonlyArray<A>, item: A): number =>
  Option.getOrElse(
    Array.findFirstIndex(items, candidate => candidate === item),
    () => items.length,
  )

const byTreePosition: Order.Order<LibraryItem> = Order.combineAll([
  Order.mapInput(Order.Number, ({ topic }: LibraryItem) =>
    indexIn(TopicStrand.literals, topic.strand),
  ),
  Order.mapInput(Order.Number, ({ topic }: LibraryItem) =>
    indexIn(SUB_STRAND_ORDER, topic.subStrand),
  ),
  Order.mapInput(Order.Number, ({ _tag }: LibraryItem) =>
    _tag === 'Ready' ? 0 : 1,
  ),
])

const isSameSubStrand = (a: LibraryItem, b: LibraryItem): boolean =>
  a.topic.strand === b.topic.strand && a.topic.subStrand === b.topic.subStrand

const toSubStrand = (
  items: Array.NonEmptyReadonlyArray<LibraryItem>,
): SubStrand => ({ title: Array.headNonEmpty(items).topic.subStrand, items })

const toStrand = (items: Array.NonEmptyReadonlyArray<LibraryItem>): Strand => {
  const readyCount = Array.filter(items, item => item._tag === 'Ready').length
  return {
    title: Array.headNonEmpty(items).topic.strand,
    readyCount,
    comingSoonCount: items.length - readyCount,
    subStrands: pipe(
      items,
      Array.groupWith(isSameSubStrand),
      Array.map(toSubStrand),
    ),
  }
}

/** Topics arranged the way the library shows them: by strand, then by
 *  sub-strand, both in topic-tree order, with ready topics first in each
 *  sub-strand. Within each group the given order is kept. */
export const arrangeLibrary = (
  from: ReadonlyArray<LibraryItem>,
): ReadonlyArray<Strand> =>
  pipe(
    Array.sort(from, byTreePosition),
    Array.match({
      onEmpty: () => [],
      onNonEmpty: sorted =>
        pipe(
          sorted,
          Array.groupWith((a, b) => a.topic.strand === b.topic.strand),
          Array.map(toStrand),
        ),
    }),
  )

const normalize = (text: string): string => text.trim().toLowerCase()

export const searchLibrary = (
  searchText: string,
): ReadonlyArray<LibraryItem> => {
  const query = normalize(searchText)
  if (query === '') {
    return library
  }
  return Array.filter(library, ({ topic }) =>
    normalize(`${topic.title} ${topic.strand} ${topic.subStrand}`).includes(
      query,
    ),
  )
}
