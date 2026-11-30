import { Array, Effect, String, pipe } from 'effect'

import { type Generator, int, skipWhen } from '../generator'
import { type Token, num, op, timeAnswer } from '../problem'
import type { Topic } from '../topic'

const MINUTES_IN_AN_HOUR = 60
const MINUTES_IN_A_DAY = 24 * MINUTES_IN_AN_HOUR

type Duration = Readonly<{ hours: number; minutes: number }>

const twoDigitText = (value: number): string => `${value}`.padStart(2, '0')

/** A time of day, given in minutes after midnight, on the 24-hour clock. */
const clock = (minutesAfterMidnight: number): Token =>
  num(
    `${twoDigitText(Math.floor(minutesAfterMidnight / MINUTES_IN_AN_HOUR))}:${twoDigitText(minutesAfterMidnight % MINUTES_IN_AN_HOUR)}`,
  )

/** A duration written the way it is said, such as `2 h 15 min` or `95 min`. */
const duration = ({ hours, minutes }: Duration): Token =>
  num(
    pipe(
      [hours > 0 ? `${hours} h` : '', minutes > 0 ? `${minutes} min` : ''],
      Array.filter(String.isNonEmpty),
      Array.join(' '),
    ),
  )

/** A whole number of minutes on the five-minute marks, both bounds
 *  inclusive. */
const fiveMinuteMark = (min: number, max: number): Effect.Effect<number> =>
  Effect.map(int(min / 5, max / 5), steps => steps * 5)

/** A start time on the five-minute marks plus a duration, where the start's
 *  minutes and the duration fit the level. The end time never passes
 *  midnight. */
const addDuration = (
  drawDuration: Generator<Duration>,
  fits: (startMinutes: number, added: Duration) => boolean,
): Generator =>
  Effect.gen(function* () {
    const startMinutes = yield* fiveMinuteMark(0, 55)
    const start = (yield* int(0, 23)) * MINUTES_IN_AN_HOUR + startMinutes
    const added = yield* drawDuration
    const end = start + added.hours * MINUTES_IN_AN_HOUR + added.minutes
    yield* skipWhen(end >= MINUTES_IN_A_DAY || !fits(startMinutes, added))
    return {
      tokens: [clock(start), op('+'), duration(added)],
      answer: timeAnswer(
        Math.floor(end / MINUTES_IN_AN_HOUR),
        end % MINUTES_IN_AN_HOUR,
      ),
    }
  })

const wholeHours: Generator<Duration> = Effect.map(int(1, 9), hours => ({
  hours,
  minutes: 0,
}))

const minutesOnly: Generator<Duration> = Effect.map(
  fiveMinuteMark(5, 55),
  minutes => ({ hours: 0, minutes }),
)

const hoursAndMinutes: Generator<Duration> = Effect.gen(function* () {
  return { hours: yield* int(1, 5), minutes: yield* fiveMinuteMark(5, 55) }
})

/** More than an hour, written in minutes alone, never a whole number of
 *  hours. */
const longMinutes: Generator<Duration> = Effect.gen(function* () {
  const minutes = yield* fiveMinuteMark(65, 175)
  yield* skipWhen(minutes % MINUTES_IN_AN_HOUR === 0)
  return { hours: 0, minutes }
})

const always = (): boolean => true

export const addDurationToTime: Topic = {
  id: 'time-add-duration',
  strand: 'Geometry and measures',
  subStrand: 'Measurement',
  title: 'Add a duration to a time',
  sample: [clock(9 * 60 + 45), op('+'), duration({ hours: 2, minutes: 30 })],
  levels: [
    {
      description: 'Add whole hours (e.g., 09:05 + 3 h)',
      generate: addDuration(wholeHours, always),
    },
    {
      description: 'Add minutes within the same hour (e.g., 09:05 + 25 min)',
      generate: addDuration(
        minutesOnly,
        (startMinutes, { minutes }) =>
          startMinutes + minutes < MINUTES_IN_AN_HOUR,
      ),
    },
    {
      description: 'Add minutes past the next hour (e.g., 09:45 + 30 min)',
      generate: addDuration(
        minutesOnly,
        (startMinutes, { minutes }) =>
          startMinutes + minutes >= MINUTES_IN_AN_HOUR,
      ),
    },
    {
      description: 'Add hours and minutes (e.g., 09:45 + 2 h 30 min)',
      generate: addDuration(hoursAndMinutes, always),
    },
    {
      description: 'Add more than 60 minutes (e.g., 09:45 + 95 min)',
      generate: addDuration(longMinutes, always),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [addDurationToTime]
