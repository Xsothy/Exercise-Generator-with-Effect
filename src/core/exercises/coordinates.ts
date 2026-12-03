import { Effect, Option } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import { num, pointAnswer, prose, signed } from '../problem'
import type { Topic } from '../topic'

type Point = Readonly<{ x: number; y: number }>

/** A point written the way it is read, such as `(−3, 4)`. */
const pointText = ({ x, y }: Point): string => `(${signed(x)}, ${signed(y)})`

type Range = readonly [min: number, max: number]

/** A segment whose midpoint has coordinates in `middles` and whose endpoints
 *  are up to 6 away from it in x and in y, all whole numbers so the answer can
 *  be entered exactly. `bounds`, when given, keeps every coordinate inside it. */
const segmentLevel = (
  middles: Range,
  bounds: Option.Option<Range> = Option.none(),
): Generator =>
  Effect.gen(function* () {
    const middle = { x: yield* int(...middles), y: yield* int(...middles) }
    const half = { x: yield* int(1, 6), y: yield* int(1, 6) }
    const start = { x: middle.x - half.x, y: middle.y - half.y }
    const end = { x: middle.x + half.x, y: middle.y + half.y }
    yield* skipWhen(
      Option.exists(
        bounds,
        ([min, max]) =>
          start.x < min || start.y < min || end.x > max || end.y > max,
      ),
    )
    // Which endpoint the question names first.
    const order = yield* pick(['StartFirst', 'EndFirst'] as const)
    const [from, to] = order === 'StartFirst' ? [start, end] : [end, start]
    return {
      tokens: prose`Find the midpoint of the segment from ${num(pointText(from))} to ${num(pointText(to))}.`,
      answer: pointAnswer(middle.x, middle.y),
    }
  })

const wideSegmentLevel: Generator = Effect.gen(function* () {
  const middle = { x: yield* int(-15, 15), y: yield* int(-15, 15) }
  const half = { x: yield* int(3, 12), y: yield* int(3, 12) }
  const start = { x: middle.x - half.x, y: middle.y - half.y }
  const end = { x: middle.x + half.x, y: middle.y + half.y }
  yield* skipWhen(
    Math.abs(start.x) < 10 &&
      Math.abs(start.y) < 10 &&
      Math.abs(end.x) < 10 &&
      Math.abs(end.y) < 10,
  )
  const order = yield* pick(['StartFirst', 'EndFirst'] as const)
  const [from, to] = order === 'StartFirst' ? [start, end] : [end, start]
  return {
    tokens: prose`Find the midpoint of the segment from ${num(pointText(from))} to ${num(pointText(to))}.`,
    answer: pointAnswer(middle.x, middle.y),
  }
})

export const midpointOfSegment: Topic = {
  id: 'midpoint-segment',
  strand: 'Algebra and functions',
  subStrand: 'Coordinates and linear graphs',
  title: 'Midpoint of a segment',
  sample: prose`Find the midpoint of the segment from ${num('(2, 4)')} to ${num('(8, 10)')}.`,
  levels: [
    {
      description:
        'Find the midpoint with positive coordinates (e.g., (2, 4) to (8, 10))',
      generate: segmentLevel([2, 11], Option.some([1, 12])),
    },
    {
      description:
        'Find the midpoint with negative coordinates (e.g., (−3, 2) to (5, −6))',
      generate: segmentLevel([-6, 6]),
    },
    {
      description:
        'Find the midpoint across wider quadrants (e.g., (−18, 14) to (10, −22))',
      generate: wideSegmentLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [midpointOfSegment]
