import { type Array, Effect, Option } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  MINUS,
  angleFigure,
  equationAnswer,
  prose,
  rectangle,
  rightTriangle,
  text,
  variable,
} from '../problem'
import type { Topic } from '../topic'

const AREA_SUB_STRAND = 'Perimeter, area, volume, surface area'
const ANGLES_SUB_STRAND = 'Lines and angles'
const PYTHAGORAS_SUB_STRAND = 'Pythagoras and trigonometry'

const UNITS: Array.NonEmptyReadonlyArray<'cm' | 'm'> = ['cm', 'm']

const MISSING_KIND: Array.NonEmptyReadonlyArray<'Area' | 'Perimeter'> = [
  'Area',
  'Perimeter',
]

const ANGLE_L3_KINDS: Array.NonEmptyReadonlyArray<'RightAngle' | 'FullTurn'> = [
  'RightAngle',
  'FullTurn',
]

const PYTHAGOREAN_TRIPLES: Array.NonEmptyReadonlyArray<
  readonly [number, number, number]
> = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [9, 40, 41],
  [20, 21, 29],
]

const LEG_UNKNOWN: Array.NonEmptyReadonlyArray<'Base' | 'Height'> = [
  'Base',
  'Height',
]

const ORIENTATION: Array.NonEmptyReadonlyArray<'Normal' | 'Swapped'> = [
  'Normal',
  'Swapped',
]

// AREA AND PERIMETER

const rectanglePerimeter: Generator = Effect.gen(function* () {
  const width = yield* int(4, 24)
  const height = yield* int(2, 18)
  yield* skipWhen(width === height)
  const unit = yield* pick(UNITS)
  const perimeter = 2 * (width + height)
  return {
    tokens: prose`Find the perimeter of this rectangle (in ${text(unit)}). ${rectangle({ width, height, unit, unknownSide: Option.none() })}`,
    answer: Answer.Decimal({ value: `${perimeter}` }),
    hint: 'Add all four sides: Perimeter = 2 × (length + width).',
    steps: [
      `Add length and width: ${width} + ${height} = ${width + height}`,
      `Multiply by 2: 2 × ${width + height} = ${perimeter} ${unit}`,
    ],
  }
})

const rectangleArea: Generator = Effect.gen(function* () {
  const width = yield* int(3, 22)
  const height = yield* int(2, 16)
  yield* skipWhen(width === height)
  const unit = yield* pick(UNITS)
  const area = width * height
  return {
    tokens: prose`Find the area of this rectangle (in ${text(`${unit}²`)}). ${rectangle({ width, height, unit, unknownSide: Option.none() })}`,
    answer: Answer.Decimal({ value: `${area}` }),
    hint: 'Multiply the width by the height: Area = length × width.',
    steps: [`Area = ${width} × ${height} = ${area} ${unit}²`],
  }
})

const triangleArea: Generator = Effect.gen(function* () {
  const base = yield* int(4, 24)
  const height = yield* int(3, 18)
  yield* skipWhen((base * height) % 2 !== 0)
  const unit = yield* pick(UNITS)
  const area = (base * height) / 2
  return {
    tokens: prose`Find the area of this right-angled triangle (in ${text(`${unit}²`)}). ${rightTriangle({ base, height, hypotenuse: Option.none(), unknown: 'Area', unit })}`,
    answer: Answer.Decimal({ value: `${area}` }),
    hint: 'Use Area = ½ × base × height.',
    steps: [
      `Multiply base and height: ${base} × ${height} = ${base * height}`,
      `Divide by 2: ${base * height} ÷ 2 = ${area} ${unit}²`,
    ],
  }
})

const rectangleMissingSide: Generator = Effect.gen(function* () {
  const kind = yield* pick(MISSING_KIND)
  const width = yield* int(4, 20)
  const height = yield* int(3, 16)
  yield* skipWhen(width === height)
  const unit = yield* pick(UNITS)

  if (kind === 'Area') {
    const area = width * height
    return {
      tokens: prose`This rectangle has an area of ${area} ${text(`${unit}²`)}. Find ${variable('x')} (in ${text(unit)}). ${rectangle({ width, height, unit, unknownSide: Option.some('Width') })}`,
      answer: equationAnswer('x', width),
      hint: 'Divide the area by the known side length.',
      steps: [
        `Area = x × ${height} = ${area}`,
        `Divide both sides by ${height}: x = ${area} ÷ ${height} = ${width}`,
      ],
    }
  }

  const perimeter = 2 * (width + height)
  return {
    tokens: prose`This rectangle has a perimeter of ${perimeter} ${text(unit)}. Find ${variable('x')} (in ${text(unit)}). ${rectangle({ width, height, unit, unknownSide: Option.some('Height') })}`,
    answer: equationAnswer('x', height),
    hint: 'Halve the perimeter to get length + width, then subtract the known side.',
    steps: [
      `Half the perimeter: ${perimeter} ÷ 2 = ${width + height}`,
      `Subtract the known side: x = ${width + height} ${MINUS} ${width} = ${height}`,
    ],
  }
})

export const areaAndPerimeter: Topic = {
  id: 'area-and-perimeter',
  strand: 'Geometry and measures',
  subStrand: AREA_SUB_STRAND,
  title: 'Area and perimeter of rectangles and triangles',
  sample: prose`Find the area of this rectangle. ${rectangle({ width: 9, height: 4, unit: 'cm', unknownSide: Option.none() })}`,
  levels: [
    {
      description: 'Find the perimeter of a rectangle from a diagram',
      generate: rectanglePerimeter,
    },
    {
      description: 'Find the area of a rectangle from a diagram',
      generate: rectangleArea,
    },
    {
      description: 'Find the area of a right-angled triangle from a diagram',
      generate: triangleArea,
    },
    {
      description: 'Find a missing side length from a given area or perimeter',
      generate: rectangleMissingSide,
    },
  ],
}

// ANGLES

const anglesOnLine: Generator = Effect.gen(function* () {
  const given = yield* int(22, 158)
  const answer = 180 - given
  return {
    tokens: prose`Find the missing angle ${variable('x')} (in degrees). ${angleFigure({ kind: 'StraightLine', given: [given] })}`,
    answer: equationAnswer('x', answer),
    hint: 'Angles on a straight line add up to 180°.',
    steps: [
      `x + ${given}° = 180°`,
      `x = 180° ${MINUS} ${given}° = ${answer}°`,
    ],
  }
})

const anglesInTriangle: Generator = Effect.gen(function* () {
  const a1 = yield* int(25, 110)
  const a2 = yield* int(25, 110)
  yield* skipWhen(a1 + a2 > 155)
  const answer = 180 - a1 - a2
  return {
    tokens: prose`Find the missing interior angle ${variable('x')} (in degrees). ${angleFigure({ kind: 'Triangle', given: [a1, a2] })}`,
    answer: equationAnswer('x', answer),
    hint: 'The interior angles of a triangle always add up to 180°.',
    steps: [
      `Add the two given angles: ${a1}° + ${a2}° = ${a1 + a2}°`,
      `Subtract from 180°: x = 180° ${MINUS} ${a1 + a2}° = ${answer}°`,
    ],
  }
})

const anglesRightAndPoint: Generator = Effect.gen(function* () {
  const kind = yield* pick(ANGLE_L3_KINDS)
  if (kind === 'RightAngle') {
    const a = yield* int(12, 78)
    const answer = 90 - a
    return {
      tokens: prose`Two angles meet to form a right angle (90°). One angle is ${a}°. Find the other angle ${variable('x')} (in degrees).`,
      answer: equationAnswer('x', answer),
      hint: 'Complementary angles in a right angle add up to 90°.',
      steps: [`x = 90° ${MINUS} ${a}° = ${answer}°`],
    }
  }
  const a = yield* int(60, 150)
  const b = yield* int(60, 145)
  yield* skipWhen(a + b > 315)
  const answer = 360 - a - b
  return {
    tokens: prose`Three angles meet at a point (360°). Two of the angles are ${a}° and ${b}°. Find the third angle ${variable('x')} (in degrees).`,
    answer: equationAnswer('x', answer),
    hint: 'Angles around a full point add up to 360°.',
    steps: [
      `Add the given angles: ${a}° + ${b}° = ${a + b}°`,
      `Subtract from 360°: x = 360° ${MINUS} ${a + b}° = ${answer}°`,
    ],
  }
})

export const anglesBasic: Topic = {
  id: 'angles-basic',
  strand: 'Geometry and measures',
  subStrand: ANGLES_SUB_STRAND,
  title: 'Finding missing angles',
  sample: prose`Find angle ${variable('x')}. ${angleFigure({ kind: 'StraightLine', given: [125] })}`,
  levels: [
    {
      description: 'Angles on a straight line (sum to 180°)',
      generate: anglesOnLine,
    },
    {
      description: 'Interior angles of a triangle (sum to 180°)',
      generate: anglesInTriangle,
    },
    {
      description: 'Right angles (90°) and angles around a point (360°)',
      generate: anglesRightAndPoint,
    },
  ],
}

// PYTHAGORAS' THEOREM

const pythagorasHypotenuseExact: Generator = Effect.gen(function* () {
  const [rawA, rawB, rawC] = yield* pick(PYTHAGOREAN_TRIPLES)
  const scale = yield* int(1, 9)
  const orientation = yield* pick(ORIENTATION)
  const base = (orientation === 'Normal' ? rawA : rawB) * scale
  const height = (orientation === 'Normal' ? rawB : rawA) * scale
  const hyp = rawC * scale
  const unit = yield* pick(UNITS)

  return {
    tokens: prose`Find the length of the hypotenuse ${variable('x')} (in ${text(unit)}). ${rightTriangle({ base, height, hypotenuse: Option.none(), unknown: 'Hypotenuse', unit })}`,
    answer: equationAnswer('x', hyp),
    hint: 'Use Pythagoras’ theorem: x² = a² + b², then take the square root.',
    steps: [
      `x² = ${base}² + ${height}² = ${base * base} + ${height * height} = ${hyp * hyp}`,
      `x = √${hyp * hyp} = ${hyp} ${unit}`,
    ],
  }
})

const pythagorasLegExact: Generator = Effect.gen(function* () {
  const [rawA, rawB, rawC] = yield* pick(PYTHAGOREAN_TRIPLES)
  const scale = yield* int(1, 9)
  const unknown = yield* pick(LEG_UNKNOWN)
  const orientation = yield* pick(ORIENTATION)
  const base = (orientation === 'Normal' ? rawA : rawB) * scale
  const height = (orientation === 'Normal' ? rawB : rawA) * scale
  const hyp = rawC * scale
  const unit = yield* pick(UNITS)
  const answer = unknown === 'Base' ? base : height
  const knownLeg = unknown === 'Base' ? height : base

  return {
    tokens: prose`Find the length of the missing shorter side ${variable('x')} (in ${text(unit)}). ${rightTriangle({ base, height, hypotenuse: Option.some(hyp), unknown, unit })}`,
    answer: equationAnswer('x', answer),
    hint: 'Subtract the square of the known leg from the square of the hypotenuse: x² = c² − a².',
    steps: [
      `x² = ${hyp}² ${MINUS} ${knownLeg}² = ${hyp * hyp} ${MINUS} ${knownLeg * knownLeg} = ${answer * answer}`,
      `x = √${answer * answer} = ${answer} ${unit}`,
    ],
  }
})

const pythagorasHypotenuseRounded: Generator = Effect.gen(function* () {
  const base = yield* int(2, 15)
  const height = yield* int(2, 15)
  const sumSq = base * base + height * height
  const exact = Math.sqrt(sumSq)
  yield* skipWhen(Number.isInteger(exact))
  const unit = yield* pick(UNITS)
  const rounded = exact.toFixed(1)

  return {
    tokens: prose`Find the hypotenuse ${variable('x')} (in ${text(unit)}) of this right-angled triangle. ${rightTriangle({ base, height, hypotenuse: Option.none(), unknown: 'Hypotenuse', unit })} Give your answer to 1 decimal place.`,
    answer: Answer.Rounded({
      source: { _tag: 'SquareRoot', radicand: `${sumSq}` },
      rounding: { unit: 'DecimalPlaces', places: 1 },
    }),
    hint: 'Compute x = √(a² + b²), then round to 1 decimal place.',
    steps: [
      `x² = ${base}² + ${height}² = ${base * base} + ${height * height} = ${sumSq}`,
      `x = √${sumSq} ≈ ${exact.toFixed(3)}`,
      `Rounded to 1 decimal place: ${rounded} ${unit}`,
    ],
  }
})

export const pythagoras: Topic = {
  id: 'pythagoras',
  strand: 'Geometry and measures',
  subStrand: PYTHAGORAS_SUB_STRAND,
  title: "Pythagoras' theorem",
  sample: prose`Find ${variable('x')}. ${rightTriangle({ base: 4, height: 3, hypotenuse: Option.none(), unknown: 'Hypotenuse', unit: 'cm' })}`,
  levels: [
    {
      description: 'Find the hypotenuse using Pythagorean triples (exact integer)',
      generate: pythagorasHypotenuseExact,
    },
    {
      description: 'Find a shorter leg given the hypotenuse and one leg',
      generate: pythagorasLegExact,
    },
    {
      description: 'Find the hypotenuse rounded to 1 decimal place',
      generate: pythagorasHypotenuseRounded,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  areaAndPerimeter,
  anglesBasic,
  pythagoras,
]
