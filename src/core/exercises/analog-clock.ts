import { Effect } from 'effect'

import { int, pick } from '../generator'
import { analogClock, prose, timeAnswer } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Measurement'

const pad2 = (n: number): string => `${n}`.padStart(2, '0')

const oClockQuarterLevel: Generator = Effect.gen(function* () {
  const hour = yield* int(1, 12)
  const minute = yield* pick([0, 15, 30, 45] as const)
  const label =
    minute === 0
      ? `${hour} o'clock`
      : minute === 15
        ? `quarter past ${hour}`
        : minute === 30
          ? `half past ${hour}`
          : `quarter to ${hour === 12 ? 1 : hour + 1}`

  return {
    tokens: prose`What time does the clock show? ${analogClock({ hour, minute, showMinuteMarks: false })}`,
    answer: timeAnswer(hour, minute),
    hint: 'Read the short hand for the hour first, then check whether the long minute hand points to 12 (:00), 3 (:15), 6 (:30), or 9 (:45).',
    steps: [
      `The long minute hand points to ${minute === 0 ? 12 : minute / 5}, which means :${pad2(minute)} (${label}).`,
      `The short hour hand shows hour ${hour}, so the time is ${hour}:${pad2(minute)}.`,
    ],
  }
})

const fiveMinutesLevel: Generator = Effect.gen(function* () {
  const hour = yield* int(1, 12)
  const minute = (yield* int(0, 11)) * 5
  const pointer = minute === 0 ? 12 : minute / 5

  return {
    tokens: prose`Read the time shown on the clock. ${analogClock({ hour, minute, showMinuteMarks: false })}`,
    answer: timeAnswer(hour, minute),
    hint: 'Count by 5s around the clock from 12 to read the minute hand.',
    steps: [
      `The short hour hand is at or just past ${hour}.`,
      `The long minute hand points to ${pointer}: ${pointer === 12 ? 0 : pointer} × 5 = ${minute} minutes.`,
      `So the time is ${hour}:${pad2(minute)}.`,
    ],
  }
})

const nearestMinuteLevel: Generator = Effect.gen(function* () {
  const hour = yield* int(1, 12)
  const minute = yield* int(0, 59)
  const baseMark = Math.floor(minute / 5)
  const extra = minute % 5

  return {
    tokens: prose`Write the exact time shown on the clock. ${analogClock({ hour, minute, showMinuteMarks: true })}`,
    answer: timeAnswer(hour, minute),
    hint: 'Start at the nearest 5-minute number just before the minute hand, then count the small tick marks forward by 1.',
    steps: [
      `The short hour hand is at or just past ${hour}.`,
      `The minute hand is ${extra} ${extra === 1 ? 'tick' : 'ticks'} past ${baseMark === 0 ? 12 : baseMark} (${baseMark * 5} + ${extra} = ${minute} minutes).`,
      `So the exact time is ${hour}:${pad2(minute)}.`,
    ],
  }
})

const clockElapsedLevel: Generator = Effect.gen(function* () {
  const hour = yield* int(1, 12)
  const minute = (yield* int(0, 11)) * 5
  const addMin = yield* pick([10, 15, 20, 25, 30, 40, 45, 50] as const)
  const totalMin = hour * 60 + minute + addMin
  const rawEndHour = Math.floor(totalMin / 60) % 12
  const endHour = rawEndHour === 0 ? 12 : rawEndHour
  const endMinute = totalMin % 60

  return {
    tokens: prose`What time will it be ${addMin} minutes after the time shown? ${analogClock({ hour, minute, showMinuteMarks: true })}`,
    answer: timeAnswer(endHour, endMinute),
    hint: 'First read the starting time on the clock, then add the minutes (every 60 minutes moves the hour forward by 1).',
    steps: [
      `Starting time on the clock: ${hour}:${pad2(minute)}.`,
      `Add ${addMin} minutes: ${minute} + ${addMin} = ${minute + addMin} minutes.`,
      `New time: ${endHour}:${pad2(endMinute)}.`,
    ],
  }
})

export const analogClockTopic: Topic = {
  id: 'analog-clock',
  strand: 'Geometry and measures',
  subStrand: SUB_STRAND,
  title: 'Telling time (analog clock)',
  sample: prose`What time does the clock show? ${analogClock({ hour: 3, minute: 30, showMinuteMarks: false })}`,
  levels: [
    {
      description: "O'clock, half past, quarter past, and quarter to",
      generate: oClockQuarterLevel,
    },
    {
      description: 'Telling time to the nearest 5 minutes',
      generate: fiveMinutesLevel,
    },
    {
      description: 'Telling time to the nearest minute with tick marks',
      generate: nearestMinuteLevel,
    },
    {
      description: 'Reading a clock face and finding the time later',
      generate: clockElapsedLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [analogClockTopic]
