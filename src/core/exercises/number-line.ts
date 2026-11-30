import { type Array, Effect } from 'effect'

import type { NumberLine } from '../diagram'
import { type Generator, int, pick, skipWhen } from '../generator'
import { Answer, type Problem, numberLine, prose } from '../problem'
import type { Topic } from '../topic'

/** Every line has this many intervals, so eleven marks. */
const INTERVALS = 10

/** Which marks show their number: the two ends, or the first and the middle,
 *  which leaves the step to be worked out. */
type Labels = 'Ends' | 'FirstAndMiddle'

/** Where the arrow points: at a mark with no number, or halfway between two
 *  marks. */
type Arrow = 'OnMark' | 'Halfway'

type LineLevel = Readonly<{
  steps: Array.NonEmptyReadonlyArray<number>
  /** The line starts at a multiple of its step, from 0 up to this many
   *  steps. */
  maxStartSteps: number
  labels: Labels
  arrow: Arrow
}>

const LABEL_MARKS: Readonly<Record<Labels, ReadonlyArray<number>>> = {
  Ends: [0, INTERVALS],
  FirstAndMiddle: [0, INTERVALS / 2],
}

/** How many steps along the line the arrow is, counting the first mark as
 *  0. */
const arrowSteps = (arrow: Arrow): Effect.Effect<number> =>
  arrow === 'OnMark'
    ? int(1, INTERVALS)
    : Effect.map(int(0, INTERVALS - 1), steps => steps + 0.5)

const question = (line: Omit<NumberLine, '_tag'>): Problem => ({
  tokens: prose`What number is the arrow pointing to? ${numberLine(line)}`,
  answer: Answer.Decimal({ value: `${line.marked}` }),
})

/** A line of ten intervals with an arrow at a point that has no number. */
const readLine = ({
  steps,
  maxStartSteps,
  labels,
  arrow,
}: LineLevel): Generator =>
  Effect.gen(function* () {
    const step = yield* pick(steps)
    const from = step * (yield* int(0, maxStartSteps))
    const along = yield* arrowSteps(arrow)
    const labelMarks = LABEL_MARKS[labels]
    yield* skipWhen(labelMarks.includes(along))
    return question({
      from,
      step,
      intervals: INTERVALS,
      labels: labelMarks.map(mark => from + mark * step),
      marked: from + along * step,
    })
  })

export const readNumberLine: Topic = {
  id: 'read-number-line',
  strand: 'Number',
  subStrand: 'Counting, number names, place value',
  title: 'Read a number line',
  sample: question({
    from: 10,
    step: 1,
    intervals: INTERVALS,
    labels: [10, 20],
    marked: 13,
  }).tokens,
  levels: [
    {
      description:
        'Read a line marked in 1s (e.g., 13 on a line from 10 to 20)',
      generate: readLine({
        steps: [1],
        maxStartSteps: 20,
        labels: 'Ends',
        arrow: 'OnMark',
      }),
    },
    {
      description:
        'Read a line marked in 10s (e.g., 70 on a line from 40 to 140)',
      generate: readLine({
        steps: [10],
        maxStartSteps: 90,
        labels: 'Ends',
        arrow: 'OnMark',
      }),
    },
    {
      description:
        'Read a line marked in 100s (e.g., 600 on a line from 0 to 1000)',
      generate: readLine({
        steps: [100],
        maxStartSteps: 9,
        labels: 'Ends',
        arrow: 'OnMark',
      }),
    },
    {
      description:
        'Read a line marked in 2s or 5s (e.g., 26 on a line from 20 to 40)',
      generate: readLine({
        steps: [2, 5],
        maxStartSteps: 10,
        labels: 'Ends',
        arrow: 'OnMark',
      }),
    },
    {
      description:
        'Read a point halfway between two marks (e.g., 45, halfway between 40 and 50)',
      generate: readLine({
        steps: [2, 10, 100],
        maxStartSteps: 10,
        labels: 'Ends',
        arrow: 'Halfway',
      }),
    },
    {
      description:
        'Work out the step from labels five marks apart (e.g., 16 on a line labelled 0 and 10)',
      generate: readLine({
        steps: [2, 5, 10, 100],
        maxStartSteps: 10,
        labels: 'FirstAndMiddle',
        arrow: 'OnMark',
      }),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [readNumberLine]
