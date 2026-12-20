import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import { Answer, MINUS, barChart, prose, text } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Collecting and representing data'

type ChartTheme = Readonly<{
  title: string
  unitLabel: string
  labels: readonly [string, string, string, string]
}>

const CHART_THEMES: readonly [ChartTheme, ...ReadonlyArray<ChartTheme>] = [
  {
    title: 'Books read this week',
    unitLabel: 'books',
    labels: ['Maya', 'Leo', 'Sam', 'Nora'],
  },
  {
    title: 'Fruit sold at lunch',
    unitLabel: 'pieces',
    labels: ['Apples', 'Pears', 'Plums', 'Mangoes'],
  },
  {
    title: 'Favourite pets in class',
    unitLabel: 'votes',
    labels: ['Dogs', 'Cats', 'Fish', 'Birds'],
  },
  {
    title: 'Goals scored in April',
    unitLabel: 'goals',
    labels: ['Red', 'Blue', 'Green', 'Gold'],
  },
  {
    title: 'Trees planted by grade',
    unitLabel: 'trees',
    labels: ['G3', 'G4', 'G5', 'G6'],
  },
  {
    title: 'Stickers collected',
    unitLabel: 'stickers',
    labels: ['Ana', 'Ben', 'Dara', 'Soka'],
  },
]

const drawBars = (
  labels: readonly [string, string, string, string],
  scale: number,
  minMult: number,
  maxMult: number,
) =>
  Effect.gen(function* () {
    const m0 = yield* int(minMult, maxMult)
    const m1 = yield* int(minMult, maxMult)
    const m2 = yield* int(minMult, maxMult)
    const m3 = yield* int(minMult, maxMult)
    return [
      { label: labels[0], value: m0 * scale },
      { label: labels[1], value: m1 * scale },
      { label: labels[2], value: m2 * scale },
      { label: labels[3], value: m3 * scale },
    ] as const
  })

const pictogramSimpleLevel: Generator = Effect.gen(function* () {
  const theme = yield* pick(CHART_THEMES)
  const scale = yield* pick([1, 2] as const)
  const bars = yield* drawBars(theme.labels, scale, 1, 6)
  const idx = yield* int(0, 3)
  const target = bars[idx]
  yield* skipWhen(target === undefined)
  if (target === undefined) {
    return yield* Effect.die('Invalid bar index')
  }
  const symbolCount = target.value / scale

  return {
    tokens: prose`How many ${text(theme.unitLabel)} are shown for ${text(target.label)}? ${barChart({ kind: 'Pictogram', title: theme.title, unitLabel: theme.unitLabel, scale, bars })}`,
    answer: Answer.Decimal({ value: `${target.value}` }),
    hint: `Count the circles in the row for ${target.label}, then multiply by the key (1 circle = ${scale}).`,
    steps: [
      `${target.label} has ${symbolCount} ${symbolCount === 1 ? 'circle' : 'circles'}.`,
      `${symbolCount} × ${scale} = ${target.value} ${theme.unitLabel}.`,
    ],
  }
})

const barReadLevel: Generator = Effect.gen(function* () {
  const theme = yield* pick(CHART_THEMES)
  const scale = yield* pick([2, 5, 10] as const)
  const bars = yield* drawBars(theme.labels, scale, 1, 6)
  const idx = yield* int(0, 3)
  const target = bars[idx]
  if (target === undefined) {
    return yield* Effect.die('Invalid bar index')
  }

  return {
    tokens: prose`Use the bar chart to find the number of ${text(theme.unitLabel)} for ${text(target.label)}. ${barChart({ kind: 'Bar', title: theme.title, unitLabel: theme.unitLabel, scale, bars })}`,
    answer: Answer.Decimal({ value: `${target.value}` }),
    hint: `Follow the top of the ${target.label} bar straight across to the numbered scale on the left.`,
    steps: [
      `Locate the bar labelled ${target.label}.`,
      `Its top lines up with ${target.value} on the vertical axis.`,
    ],
  }
})

const barCompareLevel: Generator = Effect.gen(function* () {
  const theme = yield* pick(CHART_THEMES)
  const scale = yield* pick([2, 5, 10] as const)
  const bars = yield* drawBars(theme.labels, scale, 1, 7)
  const iA = yield* int(0, 3)
  const iB = yield* int(0, 3)
  const a = bars[iA]
  const b = bars[iB]
  yield* skipWhen(iA === iB || a === undefined || b === undefined || a.value === b.value)
  if (a === undefined || b === undefined) {
    return yield* Effect.die('Invalid bar pair')
  }
  const high = a.value > b.value ? a : b
  const low = a.value > b.value ? b : a
  const diff = high.value - low.value

  return {
    tokens: prose`How many more ${text(theme.unitLabel)} does ${text(high.label)} have than ${text(low.label)}? ${barChart({ kind: 'Bar', title: theme.title, unitLabel: theme.unitLabel, scale, bars })}`,
    answer: Answer.Decimal({ value: `${diff}` }),
    hint: `Read the values for ${high.label} and ${low.label}, then subtract the smaller from the larger.`,
    steps: [
      `${high.label} = ${high.value}; ${low.label} = ${low.value}.`,
      `${high.value} ${MINUS} ${low.value} = ${diff} ${theme.unitLabel}.`,
    ],
  }
})

const chartTotalScaledLevel: Generator = Effect.gen(function* () {
  const theme = yield* pick(CHART_THEMES)
  const kind = yield* pick(['Bar', 'Pictogram'] as const)
  const scale = yield* pick([5, 10] as const)
  const bars = yield* drawBars(theme.labels, scale, 1, 6)
  const total = bars.reduce((sum, bar) => sum + bar.value, 0)
  const valuesText = bars.map(b => `${b.value}`).join(' + ')

  return {
    tokens: prose`What is the total number of ${text(theme.unitLabel)} across all four categories? ${barChart({ kind, title: theme.title, unitLabel: theme.unitLabel, scale, bars })}`,
    answer: Answer.Decimal({ value: `${total}` }),
    hint:
      kind === 'Pictogram'
        ? `Count the circles in every row first, then multiply by the key (1 circle = ${scale})—or find each row and add them.`
        : 'Read the value of all four bars from the scale, then add them together.',
    steps: [
      `Category values: ${bars.map(b => `${b.label} = ${b.value}`).join(', ')}.`,
      `Total = ${valuesText} = ${total} ${theme.unitLabel}.`,
    ],
  }
})

export const barChartsPictograms: Topic = {
  id: 'bar-charts-pictograms',
  strand: 'Statistics and probability',
  subStrand: SUB_STRAND,
  title: 'Bar charts & pictograms',
  sample: prose`How many books are shown for Leo? ${barChart({
    kind: 'Bar',
    title: 'Books read',
    unitLabel: 'books',
    scale: 2,
    bars: [
      { label: 'Maya', value: 4 },
      { label: 'Leo', value: 8 },
      { label: 'Sam', value: 6 },
      { label: 'Nora', value: 2 },
    ],
  })}`,
  levels: [
    {
      description: 'Reading simple pictograms (key = 1 or 2)',
      generate: pictogramSimpleLevel,
    },
    {
      description: 'Reading exact values from bar charts (scales of 2, 5, 10)',
      generate: barReadLevel,
    },
    {
      description: 'Finding differences between bars on a bar chart',
      generate: barCompareLevel,
    },
    {
      description: 'Totaling all categories on scaled bar charts & pictograms',
      generate: chartTotalScaledLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [barChartsPictograms]
