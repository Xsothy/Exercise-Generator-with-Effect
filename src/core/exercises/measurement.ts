import { Effect } from 'effect'

import { int, skipWhen } from '../generator'
import { Answer, MINUS, formatDecimal, prose, text } from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = 'Measurement'

const lengthSmallLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 3)

  if (mode === 0) {
    const cm = yield* int(2, 95)
    const mm = cm * 10
    return {
      tokens: prose`Convert ${cm} cm to mm.`,
      answer: Answer.Decimal({ value: `${mm}` }),
      hint: 'There are 10 mm in 1 cm, so multiply by 10.',
      steps: [`1 cm = 10 mm`, `${cm} × 10 = ${mm} mm`],
    }
  }

  if (mode === 1) {
    const cm = yield* int(2, 95)
    const mm = cm * 10
    return {
      tokens: prose`Convert ${mm} mm to cm.`,
      answer: Answer.Decimal({ value: `${cm}` }),
      hint: 'There are 10 mm in 1 cm, so divide by 10.',
      steps: [`10 mm = 1 cm`, `${mm} ÷ 10 = ${cm} cm`],
    }
  }

  if (mode === 2) {
    const m = yield* int(2, 45)
    const cm = m * 100
    return {
      tokens: prose`Convert ${m} m to cm.`,
      answer: Answer.Decimal({ value: `${cm}` }),
      hint: 'There are 100 cm in 1 m, so multiply by 100.',
      steps: [`1 m = 100 cm`, `${m} × 100 = ${cm} cm`],
    }
  }

  const m = yield* int(2, 45)
  const cm = m * 100
  return {
    tokens: prose`Convert ${cm} cm to m.`,
    answer: Answer.Decimal({ value: `${m}` }),
    hint: 'There are 100 cm in 1 m, so divide by 100.',
    steps: [`100 cm = 1 m`, `${cm} ÷ 100 = ${m} m`],
  }
})

const kilometresLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 2)

  if (mode === 0) {
    const tenths = yield* int(11, 98)
    yield* skipWhen(tenths % 10 === 0)
    const kmText = formatDecimal(tenths, 1)
    const metres = tenths * 100
    return {
      tokens: prose`Convert ${text(kmText)} km to m.`,
      answer: Answer.Decimal({ value: `${metres}` }),
      hint: 'There are 1,000 m in 1 km, so multiply by 1,000.',
      steps: [`1 km = 1,000 m`, `${kmText} × 1,000 = ${metres} m`],
    }
  }

  if (mode === 1) {
    const hundreds = yield* int(12, 98)
    yield* skipWhen(hundreds % 10 === 0)
    const metres = hundreds * 100
    const kmText = formatDecimal(hundreds, 1)
    return {
      tokens: prose`Convert ${metres} m to km.`,
      answer: Answer.Decimal({ value: kmText }),
      hint: 'There are 1,000 m in 1 km, so divide by 1,000.',
      steps: [`1,000 m = 1 km`, `${metres} ÷ 1,000 = ${kmText} km`],
    }
  }

  const km = yield* int(1, 9)
  const extraM = (yield* int(1, 19)) * 50
  const totalM = km * 1000 + extraM
  return {
    tokens: prose`Convert ${km} km ${extraM} m to m.`,
    answer: Answer.Decimal({ value: `${totalM}` }),
    hint: 'Convert the kilometres to metres first (× 1,000), then add the remaining metres.',
    steps: [
      `${km} km = ${km * 1000} m`,
      `${km * 1000} + ${extraM} = ${totalM} m`,
    ],
  }
})

const massCapacityLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 3)

  if (mode === 0) {
    const tenths = yield* int(11, 89)
    yield* skipWhen(tenths % 10 === 0)
    const kgText = formatDecimal(tenths, 1)
    const grams = tenths * 100
    return {
      tokens: prose`Convert ${text(kgText)} kg to g.`,
      answer: Answer.Decimal({ value: `${grams}` }),
      hint: 'There are 1,000 g in 1 kg, so multiply by 1,000.',
      steps: [`1 kg = 1,000 g`, `${kgText} × 1,000 = ${grams} g`],
    }
  }

  if (mode === 1) {
    const hundreds = yield* int(12, 95)
    yield* skipWhen(hundreds % 10 === 0)
    const grams = hundreds * 100
    const kgText = formatDecimal(hundreds, 1)
    return {
      tokens: prose`Convert ${grams} g to kg.`,
      answer: Answer.Decimal({ value: kgText }),
      hint: 'There are 1,000 g in 1 kg, so divide by 1,000.',
      steps: [`1,000 g = 1 kg`, `${grams} ÷ 1,000 = ${kgText} kg`],
    }
  }

  if (mode === 2) {
    const tenths = yield* int(11, 89)
    yield* skipWhen(tenths % 10 === 0)
    const lText = formatDecimal(tenths, 1)
    const ml = tenths * 100
    return {
      tokens: prose`Convert ${text(lText)} L to mL.`,
      answer: Answer.Decimal({ value: `${ml}` }),
      hint: 'There are 1,000 mL in 1 L, so multiply by 1,000.',
      steps: [`1 L = 1,000 mL`, `${lText} × 1,000 = ${ml} mL`],
    }
  }

  const hundreds = yield* int(12, 95)
  yield* skipWhen(hundreds % 10 === 0)
  const ml = hundreds * 100
  const lText = formatDecimal(hundreds, 1)
  return {
    tokens: prose`Convert ${ml} mL to L.`,
    answer: Answer.Decimal({ value: lText }),
    hint: 'There are 1,000 mL in 1 L, so divide by 1,000.',
    steps: [`1,000 mL = 1 L`, `${ml} ÷ 1,000 = ${lText} L`],
  }
})

const metricWordProblemsLevel: Generator = Effect.gen(function* () {
  const mode = yield* int(0, 3)

  if (mode === 0) {
    const ribbonM = yield* int(2, 6)
    const cutCm = (yield* int(7, 37)) * 5
    const totalCm = ribbonM * 100
    const remaining = totalCm - cutCm
    return {
      tokens: prose`A ribbon is ${ribbonM} m long. ${cutCm} cm is cut off. How many cm of ribbon are left?`,
      answer: Answer.Decimal({ value: `${remaining}` }),
      hint: 'Convert the metres into centimetres first, then subtract the cut length.',
      steps: [
        `${ribbonM} m = ${totalCm} cm`,
        `${totalCm} ${MINUS} ${cutCm} = ${remaining} cm`,
      ],
    }
  }

  if (mode === 1) {
    const jugTenths = yield* int(12, 35)
    yield* skipWhen(jugTenths % 10 === 0)
    const pourMl = (yield* int(5, 19)) * 50
    const jugMl = jugTenths * 100
    const remaining = jugMl - pourMl
    const jugText = formatDecimal(jugTenths, 1)
    return {
      tokens: prose`A jug holds ${text(jugText)} L of water. ${pourMl} mL is poured out. How many mL remain?`,
      answer: Answer.Decimal({ value: `${remaining}` }),
      hint: 'Convert litres into millilitres (× 1,000), then subtract.',
      steps: [
        `${jugText} L = ${jugMl} mL`,
        `${jugMl} ${MINUS} ${pourMl} = ${remaining} mL`,
      ],
    }
  }

  if (mode === 2) {
    const boxTenths = yield* int(12, 45)
    yield* skipWhen(boxTenths % 10 === 0)
    const extraG = (yield* int(3, 17)) * 50
    const boxG = boxTenths * 100
    const totalG = boxG + extraG
    const boxText = formatDecimal(boxTenths, 1)
    return {
      tokens: prose`A parcel weighs ${text(boxText)} kg and a book weighs ${extraG} g. What is their total mass in grams?`,
      answer: Answer.Decimal({ value: `${totalG}` }),
      hint: 'Convert kilograms to grams (× 1,000), then add the book’s mass.',
      steps: [
        `${boxText} kg = ${boxG} g`,
        `${boxG} + ${extraG} = ${totalG} g`,
      ],
    }
  }

  const walkTenths = yield* int(11, 48)
  yield* skipWhen(walkTenths % 10 === 0)
  const extraM = (yield* int(3, 19)) * 50
  const walkM = walkTenths * 100
  const totalM = walkM + extraM
  const walkText = formatDecimal(walkTenths, 1)
  return {
    tokens: prose`A hiker walks ${text(walkText)} km in the morning and ${extraM} m in the afternoon. How many metres did they walk in total?`,
    answer: Answer.Decimal({ value: `${totalM}` }),
    hint: 'Convert kilometres to metres (× 1,000), then add the afternoon distance.',
    steps: [
      `${walkText} km = ${walkM} m`,
      `${walkM} + ${extraM} = ${totalM} m`,
    ],
  }
})

export const metricUnitConversions: Topic = {
  id: 'metric-unit-conversions',
  strand: 'Geometry and measures',
  subStrand: SUB_STRAND,
  title: 'Metric unit conversions',
  sample: prose`Convert ${text('2.5')} m to cm.`,
  levels: [
    {
      description: 'Length conversions between mm, cm and m (whole numbers)',
      generate: lengthSmallLevel,
    },
    {
      description: 'Kilometres and metres with decimals and compound units',
      generate: kilometresLevel,
    },
    {
      description: 'Mass (kg ↔ g) and capacity (L ↔ mL) conversions',
      generate: massCapacityLevel,
    },
    {
      description: 'Multi-step metric word problems with mixed units',
      generate: metricWordProblemsLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [metricUnitConversions]
