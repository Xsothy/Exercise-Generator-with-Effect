import { type Array, Effect, Option } from 'effect'

import { type Generator, int, pick, skipWhen } from '../generator'
import {
  Answer,
  MINUS,
  angleFigure,
  circleDiagram,
  equationAnswer,
  formatDecimal,
  frac,
  fractionAnswer,
  prose,
  rectangle,
  rightTriangle,
  text,
  trigTriangle,
  variable,
} from '../problem'
import * as Rational from '../rational'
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

// RIGHT-TRIANGLE TRIGONOMETRY (SOHCAHTOA)

const TRIG_FUNCTIONS: Array.NonEmptyReadonlyArray<'sin' | 'cos' | 'tan'> = [
  'sin',
  'cos',
  'tan',
]

const SPECIAL_TRIG_MODES: Array.NonEmptyReadonlyArray<
  'Sin30Opp' | 'Sin30Hyp' | 'Cos60Adj' | 'Cos60Hyp' | 'Tan45Opp' | 'Tan45Adj'
> = ['Sin30Opp', 'Sin30Hyp', 'Cos60Adj', 'Cos60Hyp', 'Tan45Opp', 'Tan45Adj']

const trigExactRatioLevel: Generator = Effect.gen(function* () {
  const [rawA, rawB, rawC] = yield* pick(PYTHAGOREAN_TRIPLES)
  const scale = yield* int(1, 5)
  const orientation = yield* pick(ORIENTATION)
  const opposite = (orientation === 'Normal' ? rawA : rawB) * scale
  const adjacent = (orientation === 'Normal' ? rawB : rawA) * scale
  const hypotenuse = rawC * scale
  const fn = yield* pick(TRIG_FUNCTIONS)
  const unit = yield* pick(UNITS)

  const ratio =
    fn === 'sin'
      ? Rational.make(opposite, hypotenuse)
      : fn === 'cos'
        ? Rational.make(adjacent, hypotenuse)
        : Rational.make(opposite, adjacent)

  const ruleText =
    fn === 'sin'
      ? 'sin θ = opposite ÷ hypotenuse'
      : fn === 'cos'
        ? 'cos θ = adjacent ÷ hypotenuse'
        : 'tan θ = opposite ÷ adjacent'

  const rawNum = fn === 'cos' ? adjacent : opposite
  const rawDen = fn === 'tan' ? adjacent : hypotenuse

  return {
    tokens: prose`Find the exact value of ${text(`${fn} θ`)} as a simplified fraction. ${trigTriangle({ opposite, adjacent, hypotenuse, unknown: 'Ratio', angleLabel: 'θ', unit })}`,
    answer: fractionAnswer(ratio, 'simplest'),
    hint: `Use SOHCAHTOA: ${ruleText}.`,
    steps: [
      `Identify sides relative to θ: opposite = ${opposite}, adjacent = ${adjacent}, hypotenuse = ${hypotenuse}`,
      `${fn} θ = ${rawNum}/${rawDen} = ${ratio.n}/${ratio.d}`,
    ],
  }
})

const trigFindSideFromRatioLevel: Generator = Effect.gen(function* () {
  const [rawA, rawB, rawC] = yield* pick(PYTHAGOREAN_TRIPLES)
  const scale = yield* int(2, 9)
  const orientation = yield* pick(ORIENTATION)
  const opposite = (orientation === 'Normal' ? rawA : rawB) * scale
  const adjacent = (orientation === 'Normal' ? rawB : rawA) * scale
  const hypotenuse = rawC * scale
  const fn = yield* pick(TRIG_FUNCTIONS)
  const unit = yield* pick(UNITS)

  if (fn === 'sin') {
    const ratio = Rational.make(opposite, hypotenuse)
    return {
      tokens: prose`Given ${text('sin θ')} = ${frac(ratio.n, ratio.d)}, find the opposite side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite, adjacent: 0, hypotenuse, unknown: 'Opposite', angleLabel: 'θ', unit })}`,
      answer: equationAnswer('x', opposite),
      hint: 'Set up sin θ = opposite ÷ hypotenuse, then multiply both sides by the hypotenuse.',
      steps: [
        `x ÷ ${hypotenuse} = ${ratio.n}/${ratio.d}`,
        `x = ${hypotenuse} × (${ratio.n}/${ratio.d}) = ${opposite} ${unit}`,
      ],
    }
  }

  if (fn === 'cos') {
    const ratio = Rational.make(adjacent, hypotenuse)
    return {
      tokens: prose`Given ${text('cos θ')} = ${frac(ratio.n, ratio.d)}, find the adjacent side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: 0, adjacent, hypotenuse, unknown: 'Adjacent', angleLabel: 'θ', unit })}`,
      answer: equationAnswer('x', adjacent),
      hint: 'Set up cos θ = adjacent ÷ hypotenuse, then multiply both sides by the hypotenuse.',
      steps: [
        `x ÷ ${hypotenuse} = ${ratio.n}/${ratio.d}`,
        `x = ${hypotenuse} × (${ratio.n}/${ratio.d}) = ${adjacent} ${unit}`,
      ],
    }
  }

  const ratio = Rational.make(opposite, adjacent)
  return {
    tokens: prose`Given ${text('tan θ')} = ${frac(ratio.n, ratio.d)}, find the opposite side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite, adjacent, hypotenuse: 0, unknown: 'Opposite', angleLabel: 'θ', unit })}`,
    answer: equationAnswer('x', opposite),
    hint: 'Set up tan θ = opposite ÷ adjacent, then multiply both sides by the adjacent side.',
    steps: [
      `x ÷ ${adjacent} = ${ratio.n}/${ratio.d}`,
      `x = ${adjacent} × (${ratio.n}/${ratio.d}) = ${opposite} ${unit}`,
    ],
  }
})

const trigSpecialAnglesLevel: Generator = Effect.gen(function* () {
  const mode = yield* pick(SPECIAL_TRIG_MODES)
  const unit = yield* pick(UNITS)

  if (mode === 'Sin30Opp') {
    const half = yield* int(3, 28)
    const hyp = half * 2
    return {
      tokens: prose`Use exact values (sin 30° = ${frac(1, 2)}) to find side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: half, adjacent: 0, hypotenuse: hyp, unknown: 'Opposite', angleLabel: '30°', unit })}`,
      answer: equationAnswer('x', half),
      hint: 'Use sin 30° = opposite ÷ hypotenuse = 1/2.',
      steps: [`x ÷ ${hyp} = 1/2`, `x = ${hyp} ÷ 2 = ${half} ${unit}`],
    }
  }

  if (mode === 'Sin30Hyp') {
    const opp = yield* int(3, 26)
    const hyp = opp * 2
    return {
      tokens: prose`Use exact values (sin 30° = ${frac(1, 2)}) to find the hypotenuse ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: opp, adjacent: 0, hypotenuse: hyp, unknown: 'Hypotenuse', angleLabel: '30°', unit })}`,
      answer: equationAnswer('x', hyp),
      hint: 'Use sin 30° = opposite ÷ hypotenuse = 1/2, so hypotenuse = 2 × opposite.',
      steps: [`${opp} ÷ x = 1/2`, `x = 2 × ${opp} = ${hyp} ${unit}`],
    }
  }

  if (mode === 'Cos60Adj') {
    const half = yield* int(3, 28)
    const hyp = half * 2
    return {
      tokens: prose`Use exact values (cos 60° = ${frac(1, 2)}) to find side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: 0, adjacent: half, hypotenuse: hyp, unknown: 'Adjacent', angleLabel: '60°', unit })}`,
      answer: equationAnswer('x', half),
      hint: 'Use cos 60° = adjacent ÷ hypotenuse = 1/2.',
      steps: [`x ÷ ${hyp} = 1/2`, `x = ${hyp} ÷ 2 = ${half} ${unit}`],
    }
  }

  if (mode === 'Cos60Hyp') {
    const adj = yield* int(3, 26)
    const hyp = adj * 2
    return {
      tokens: prose`Use exact values (cos 60° = ${frac(1, 2)}) to find the hypotenuse ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: 0, adjacent: adj, hypotenuse: hyp, unknown: 'Hypotenuse', angleLabel: '60°', unit })}`,
      answer: equationAnswer('x', hyp),
      hint: 'Use cos 60° = adjacent ÷ hypotenuse = 1/2, so hypotenuse = 2 × adjacent.',
      steps: [`${adj} ÷ x = 1/2`, `x = 2 × ${adj} = ${hyp} ${unit}`],
    }
  }

  const side = yield* int(4, 34)
  if (mode === 'Tan45Opp') {
    return {
      tokens: prose`Use exact values (tan 45° = ${1}) to find side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: side, adjacent: side, hypotenuse: 0, unknown: 'Opposite', angleLabel: '45°', unit })}`,
      answer: equationAnswer('x', side),
      hint: 'In a 45°-45°-90° triangle, tan 45° = 1 so opposite = adjacent.',
      steps: [`x ÷ ${side} = 1`, `x = ${side} ${unit}`],
    }
  }

  return {
    tokens: prose`Use exact values (tan 45° = ${1}) to find side ${variable('x')} (in ${text(unit)}). ${trigTriangle({ opposite: side, adjacent: side, hypotenuse: 0, unknown: 'Adjacent', angleLabel: '45°', unit })}`,
    answer: equationAnswer('x', side),
    hint: 'Use tan 45° = opposite ÷ adjacent = 1.',
    steps: [`${side} ÷ x = 1`, `x = ${side} ${unit}`],
  }
})

const trigPythagorasTwoStepLevel: Generator = Effect.gen(function* () {
  const [rawA, rawB, rawC] = yield* pick(PYTHAGOREAN_TRIPLES)
  const scale = yield* int(1, 4)
  const orientation = yield* pick(ORIENTATION)
  const opposite = (orientation === 'Normal' ? rawA : rawB) * scale
  const adjacent = (orientation === 'Normal' ? rawB : rawA) * scale
  const hypotenuse = rawC * scale
  const unit = yield* pick(UNITS)
  const ask = yield* pick(TRIG_FUNCTIONS)

  if (ask === 'sin') {
    const ratio = Rational.make(opposite, hypotenuse)
    return {
      tokens: prose`Find the missing hypotenuse first, then state the exact value of ${text('sin θ')} in simplest form. ${trigTriangle({ opposite, adjacent, hypotenuse: 0, unknown: 'Ratio', angleLabel: 'θ', unit })}`,
      answer: fractionAnswer(ratio, 'simplest'),
      hint: 'Use Pythagoras to find the hypotenuse h = √(opp² + adj²), then compute sin θ = opp ÷ h.',
      steps: [
        `Hypotenuse = √(${opposite}² + ${adjacent}²) = √${hypotenuse * hypotenuse} = ${hypotenuse}`,
        `sin θ = ${opposite}/${hypotenuse} = ${ratio.n}/${ratio.d}`,
      ],
    }
  }

  if (ask === 'cos') {
    const ratio = Rational.make(adjacent, hypotenuse)
    return {
      tokens: prose`Find the missing adjacent side first, then state the exact value of ${text('cos θ')} in simplest form. ${trigTriangle({ opposite, adjacent: 0, hypotenuse, unknown: 'Ratio', angleLabel: 'θ', unit })}`,
      answer: fractionAnswer(ratio, 'simplest'),
      hint: 'Use Pythagoras to find adj = √(hyp² − opp²), then compute cos θ = adj ÷ hyp.',
      steps: [
        `Adjacent = √(${hypotenuse}² ${MINUS} ${opposite}²) = √${adjacent * adjacent} = ${adjacent}`,
        `cos θ = ${adjacent}/${hypotenuse} = ${ratio.n}/${ratio.d}`,
      ],
    }
  }

  const ratio = Rational.make(opposite, adjacent)
  return {
    tokens: prose`Find the missing opposite side first, then state the exact value of ${text('tan θ')} in simplest form. ${trigTriangle({ opposite: 0, adjacent, hypotenuse, unknown: 'Ratio', angleLabel: 'θ', unit })}`,
    answer: fractionAnswer(ratio, 'simplest'),
    hint: 'Use Pythagoras to find opp = √(hyp² − adj²), then compute tan θ = opp ÷ adj.',
    steps: [
      `Opposite = √(${hypotenuse}² ${MINUS} ${adjacent}²) = √${opposite * opposite} = ${opposite}`,
      `tan θ = ${opposite}/${adjacent} = ${ratio.n}/${ratio.d}`,
    ],
  }
})

export const trigonometryTopic: Topic = {
  id: 'trigonometry-right-triangle',
  strand: 'Geometry and measures',
  subStrand: PYTHAGORAS_SUB_STRAND,
  title: 'Right-triangle trigonometry (SOHCAHTOA)',
  sample: prose`Find ${text('sin θ')} in simplest form. ${trigTriangle({ opposite: 3, adjacent: 4, hypotenuse: 5, unknown: 'Ratio', angleLabel: 'θ', unit: 'cm' })}`,
  levels: [
    {
      description: 'Read exact sin θ, cos θ, or tan θ ratios from a right triangle',
      generate: trigExactRatioLevel,
    },
    {
      description: 'Find a missing side length given an exact trig ratio',
      generate: trigFindSideFromRatioLevel,
    },
    {
      description: 'Find a missing side using exact special angles (30°, 45°, 60°)',
      generate: trigSpecialAnglesLevel,
    },
    {
      description: 'Two-step Pythagoras + SOHCAHTOA exact trig ratios',
      generate: trigPythagorasTwoStepLevel,
    },
  ],
}

// CIRCLES (CIRCUMFERENCE & AREA, USING π = 3.14)

const CIRCLE_MEASURE: Array.NonEmptyReadonlyArray<'Circumference' | 'Area'> = [
  'Circumference',
  'Area',
]

const SEMICIRCLE_MEASURE: Array.NonEmptyReadonlyArray<'Area' | 'Perimeter'> = [
  'Area',
  'Perimeter',
]

const circleCircumferenceRadius: Generator = Effect.gen(function* () {
  const radius = yield* int(2, 34)
  const unit = yield* pick(UNITS)
  const hundredths = 2 * 314 * radius
  const value = formatDecimal(hundredths, 2)
  return {
    tokens: prose`Find the circumference of this circle (in ${text(unit)}), using ${text('π = 3.14')}. ${circleDiagram({ radius, given: 'Radius', shape: 'Full', unit })}`,
    answer: Answer.Decimal({ value }),
    hint: 'Use C = 2πr with π = 3.14.',
    steps: [
      `C = 2 × 3.14 × ${radius}`,
      `= 6.28 × ${radius} = ${value} ${unit}`,
    ],
  }
})

const circleAreaRadius: Generator = Effect.gen(function* () {
  const radius = yield* int(2, 24)
  const unit = yield* pick(UNITS)
  const hundredths = 314 * radius * radius
  const value = formatDecimal(hundredths, 2)
  return {
    tokens: prose`Find the area of this circle (in ${text(`${unit}²`)}), using ${text('π = 3.14')}. ${circleDiagram({ radius, given: 'Radius', shape: 'Full', unit })}`,
    answer: Answer.Decimal({ value }),
    hint: 'Square the radius first, then multiply by π = 3.14: A = πr².',
    steps: [
      `r² = ${radius}² = ${radius * radius}`,
      `A = 3.14 × ${radius * radius} = ${value} ${unit}²`,
    ],
  }
})

const circleFromDiameter: Generator = Effect.gen(function* () {
  const radius = yield* int(2, 24)
  const diameter = radius * 2
  const unit = yield* pick(UNITS)
  const measure = yield* pick(CIRCLE_MEASURE)

  if (measure === 'Circumference') {
    const value = formatDecimal(314 * diameter, 2)
    return {
      tokens: prose`Find the circumference of this circle (in ${text(unit)}), using ${text('π = 3.14')}. ${circleDiagram({ radius, given: 'Diameter', shape: 'Full', unit })}`,
      answer: Answer.Decimal({ value }),
      hint: 'When given the diameter d, use C = πd directly.',
      steps: [`C = 3.14 × ${diameter} = ${value} ${unit}`],
    }
  }

  const value = formatDecimal(314 * radius * radius, 2)
  return {
    tokens: prose`Find the area of this circle (in ${text(`${unit}²`)}), using ${text('π = 3.14')}. ${circleDiagram({ radius, given: 'Diameter', shape: 'Full', unit })}`,
    answer: Answer.Decimal({ value }),
    hint: 'Halve the diameter to find the radius r = d ÷ 2, then compute A = πr².',
    steps: [
      `Radius r = ${diameter} ÷ 2 = ${radius} ${unit}`,
      `A = 3.14 × ${radius}² = 3.14 × ${radius * radius} = ${value} ${unit}²`,
    ],
  }
})

const semicircleLevel: Generator = Effect.gen(function* () {
  const radius = yield* int(2, 22)
  const unit = yield* pick(UNITS)
  const measure = yield* pick(SEMICIRCLE_MEASURE)

  if (measure === 'Area') {
    const value = formatDecimal(157 * radius * radius, 2)
    return {
      tokens: prose`Find the area of this semicircle (in ${text(`${unit}²`)}), using ${text('π = 3.14')}. ${circleDiagram({ radius, given: 'Radius', shape: 'Semicircle', unit })}`,
      answer: Answer.Decimal({ value }),
      hint: 'A semicircle has half the area of a full circle: A = ½πr².',
      steps: [
        `Full circle area = 3.14 × ${radius}² = ${formatDecimal(314 * radius * radius, 2)}`,
        `Semicircle area = ½ × ${formatDecimal(314 * radius * radius, 2)} = ${value} ${unit}²`,
      ],
    }
  }

  const value = formatDecimal(514 * radius, 2)
  return {
    tokens: prose`Find the total perimeter of this semicircle (in ${text(unit)}), using ${text('π = 3.14')}. ${circleDiagram({ radius, given: 'Radius', shape: 'Semicircle', unit })}`,
    answer: Answer.Decimal({ value }),
    hint: 'Include both the curved arc (πr) and the straight diameter (2r): P = πr + 2r.',
    steps: [
      `Curved arc = 3.14 × ${radius} = ${formatDecimal(314 * radius, 2)} ${unit}`,
      `Add straight diameter (${2 * radius} ${unit}): ${formatDecimal(314 * radius, 2)} + ${2 * radius} = ${value} ${unit}`,
    ],
  }
})

export const circlesTopic: Topic = {
  id: 'circles',
  strand: 'Geometry and measures',
  subStrand: AREA_SUB_STRAND,
  title: 'Circles (circumference & area)',
  sample: prose`Find the area of this circle (π = 3.14). ${circleDiagram({ radius: 5, given: 'Radius', shape: 'Full', unit: 'cm' })}`,
  levels: [
    {
      description: 'Circumference of a circle given the radius (π = 3.14)',
      generate: circleCircumferenceRadius,
    },
    {
      description: 'Area of a circle given the radius (π = 3.14)',
      generate: circleAreaRadius,
    },
    {
      description: 'Circumference and area of a circle given the diameter',
      generate: circleFromDiameter,
    },
    {
      description: 'Area and total perimeter of a semicircle',
      generate: semicircleLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [
  areaAndPerimeter,
  circlesTopic,
  anglesBasic,
  pythagoras,
  trigonometryTopic,
]
