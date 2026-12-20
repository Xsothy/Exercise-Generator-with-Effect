import { Array, Effect, Option, Order, Random, Schema, pipe } from 'effect'

import * as Algebra from './exercises/algebra'
import * as AnalogClock from './exercises/analog-clock'
import * as Arithmetic from './exercises/arithmetic'
import * as Calculus from './exercises/calculus'
import * as Charts from './exercises/charts'
import * as Coordinates from './exercises/coordinates'
import * as Decimals from './exercises/decimals'
import * as Factors from './exercises/factors'
import * as Fdp from './exercises/fdp'
import * as Fraction from './exercises/fraction'
import * as FractionShapes from './exercises/fraction-shapes'
import * as FunctionTables from './exercises/function-tables'
import * as Geometry from './exercises/geometry'
import * as HcfLcm from './exercises/hcf-lcm'
import * as Measurement from './exercises/measurement'
import * as MissingNumbers from './exercises/missing-numbers'
import * as Money from './exercises/money'
import * as NumberLine from './exercises/number-line'
import * as OrderOfOperations from './exercises/order-of-operations'
import * as Percentages from './exercises/percentages'
import * as PlaceValue from './exercises/place-value'
import * as Powers from './exercises/powers'
import * as Prime from './exercises/prime'
import * as Ratio from './exercises/ratio'
import * as RoundedRoots from './exercises/rounded-roots'
import * as Shapes from './exercises/shapes'
import * as Signed from './exercises/signed'
import * as Statistics from './exercises/statistics'
import * as Time from './exercises/time'
import * as WordProblems from './exercises/word-problems'
import * as WordProblemsMulDiv from './exercises/word-problems-mul-div'
import { generateSet } from './generator'
import { type PlannedTopic, planned } from './planned'

export type { PlannedTopic } from './planned'
import { Problem } from './problem'
import { type Level, type Topic, Strand as TopicStrand } from './topic'

export const topics: ReadonlyArray<Topic> = [
  ...NumberLine.topics,
  ...PlaceValue.topics,
  ...Arithmetic.topics,
  ...MissingNumbers.topics,
  ...WordProblems.topics,
  ...WordProblemsMulDiv.topics,
  ...OrderOfOperations.topics,
  ...Fraction.topics,
  ...FractionShapes.topics,
  ...Decimals.topics,
  ...Percentages.topics,
  ...Fdp.topics,
  ...Money.topics,
  ...Signed.topics,
  ...Factors.topics,
  ...HcfLcm.topics,
  ...Prime.topics,
  ...Powers.topics,
  ...RoundedRoots.topics,
  ...Time.topics,
  ...AnalogClock.topics,
  ...Measurement.topics,
  ...Shapes.topics,
  ...Geometry.topics,
  ...Algebra.topics,
  ...FunctionTables.topics,
  ...Coordinates.topics,
  ...Ratio.topics,
  ...Charts.topics,
  ...Statistics.topics,
  ...Calculus.topics,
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

/** One slice of a mixed-topic custom worksheet: a topic, a 1-based level,
 *  and how many questions to draw from it. */
export const MixedItem = Schema.Struct({
  topicId: Schema.String,
  level: Schema.Number,
  count: Schema.Number,
})
export type MixedItem = typeof MixedItem.Type

/** Everything needed to reproduce a mixed-topic worksheet from its URL. */
export const MixedWorksheetSpec = Schema.Struct({
  items: Schema.Array(MixedItem),
  seed: Schema.String,
})
export type MixedWorksheetSpec = typeof MixedWorksheetSpec.Type

/** A question inside a mixed worksheet paired with the topic & level it came from. */
export const MixedProblem = Schema.Struct({
  problem: Problem,
  topicId: Schema.String,
  topicTitle: Schema.String,
  level: Schema.Number,
})
export type MixedProblem = typeof MixedProblem.Type

const clamp = (value: number, max: number): number =>
  Math.min(max, Math.max(1, Number.isFinite(value) ? Math.trunc(value) : 1))

export const clampLevel = (topic: Topic, level: number): number =>
  clamp(level, topic.levels.length)

export const clampCount = (count: number): number => clamp(count, MAX_QUESTIONS)

/** Keeps only the characters a seed may contain, so a hand-edited link cannot
 *  smuggle anything else into the page. */
export const sanitizeSeed = (seed: string): string =>
  seed.replace(/[^a-z0-9]/gi, '').slice(0, 12)

/** Encodes mixed-sheet items into a compact URL query value: `topic:level:count,...`. */
export const encodeMixedItems = (items: ReadonlyArray<MixedItem>): string =>
  items.map(item => `${item.topicId}:${item.level}:${item.count}`).join(',')

/** Normalizes and validates mixed-sheet items: drops unknown topics, clamps
 *  levels, and caps the combined question count at `MAX_QUESTIONS`. */
export const normalizeMixedItems = (
  items: ReadonlyArray<MixedItem>,
): ReadonlyArray<MixedItem> => {
  const [, normalized] = Array.mapAccum(
    items,
    0,
    (used, item): readonly [number, Option.Option<MixedItem>] => {
      if (used >= MAX_QUESTIONS) {
        return [used, Option.none()]
      }
      return Option.match(findTopic(item.topicId), {
        onNone: () => [used, Option.none()],
        onSome: topic => {
          const remaining = MAX_QUESTIONS - used
          const count = Math.min(remaining, clampCount(item.count))
          const level = clampLevel(topic, item.level)
          return [
            used + count,
            Option.some({ topicId: topic.id, level, count }),
          ]
        },
      })
    },
  )
  return Array.getSomes(normalized)
}

/** Parses a URL `items` query value (`topic:level:count,...`) into valid items. */
export const decodeMixedItems = (raw: string): ReadonlyArray<MixedItem> => {
  const parsed = raw
    .split(',')
    .map(part => part.trim())
    .filter(part => part !== '')
    .flatMap((part): ReadonlyArray<MixedItem> => {
      const [topicId = '', rawLevel = '', rawCount = ''] = part.split(':')
      const level = Number(rawLevel)
      const count = Number(rawCount)
      if (
        topicId === '' ||
        !Number.isFinite(level) ||
        !Number.isFinite(count)
      ) {
        return []
      }
      return [{ topicId, level, count }]
    })
  return normalizeMixedItems(parsed)
}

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

/** Deterministically generates a combined mixed-topic worksheet from its spec. */
export const generateMixedWorksheet = (
  spec: MixedWorksheetSpec,
): Effect.Effect<ReadonlyArray<MixedProblem>> => {
  const validItems = normalizeMixedItems(spec.items)
  return Effect.forEach(validItems, (item, index) =>
    pipe(
      findTopic(item.topicId),
      Option.flatMap(topic =>
        Option.map(findLevel(topic, item.level), level => ({ topic, level })),
      ),
      Option.match({
        onNone: () => Effect.succeed<ReadonlyArray<MixedProblem>>([]),
        onSome: ({ topic, level }) =>
          generateSet(level.generate, item.count).pipe(
            Random.withSeed(
              `mix/${index}/${item.topicId}/${item.level}/${spec.seed}`,
            ),
            Effect.map(problems =>
              Array.map(
                problems,
                (problem): MixedProblem => ({
                  problem,
                  topicId: topic.id,
                  topicTitle: topic.title,
                  level: item.level,
                }),
              ),
            ),
          ),
      }),
    ),
  ).pipe(Effect.map(Array.flatten))
}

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
