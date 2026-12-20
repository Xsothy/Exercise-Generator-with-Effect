import { Effect } from 'effect'

import { int, pick, skipWhen } from '../generator'
import {
  Answer,
  type ShapeFigureKind,
  prose,
  shapeFigure,
  text,
} from '../problem'
import type { Level, Topic } from '../topic'

type Generator = Level['generate']

const SUB_STRAND = '2-D and 3-D shapes and their properties'

type ShapeMeta = Readonly<{
  shape: ShapeFigureKind
  name: string
  sides: number
  rightAngles: number
  equalSides: number
  isQuad: boolean
  hasParallel: boolean
  allEqual: boolean
}>

const SHAPE_META: readonly [ShapeMeta, ...ReadonlyArray<ShapeMeta>] = [
  {
    shape: 'Triangle',
    name: 'scalene triangle',
    sides: 3,
    rightAngles: 0,
    equalSides: 0,
    isQuad: false,
    hasParallel: false,
    allEqual: false,
  },
  {
    shape: 'RightTriangle',
    name: 'right-angled triangle',
    sides: 3,
    rightAngles: 1,
    equalSides: 0,
    isQuad: false,
    hasParallel: false,
    allEqual: false,
  },
  {
    shape: 'IsoscelesTriangle',
    name: 'isosceles triangle',
    sides: 3,
    rightAngles: 0,
    equalSides: 2,
    isQuad: false,
    hasParallel: false,
    allEqual: false,
  },
  {
    shape: 'EquilateralTriangle',
    name: 'equilateral triangle',
    sides: 3,
    rightAngles: 0,
    equalSides: 3,
    isQuad: false,
    hasParallel: false,
    allEqual: true,
  },
  {
    shape: 'Square',
    name: 'square',
    sides: 4,
    rightAngles: 4,
    equalSides: 4,
    isQuad: true,
    hasParallel: true,
    allEqual: true,
  },
  {
    shape: 'Rectangle',
    name: 'rectangle',
    sides: 4,
    rightAngles: 4,
    equalSides: 2,
    isQuad: true,
    hasParallel: true,
    allEqual: false,
  },
  {
    shape: 'Parallelogram',
    name: 'parallelogram',
    sides: 4,
    rightAngles: 0,
    equalSides: 2,
    isQuad: true,
    hasParallel: true,
    allEqual: false,
  },
  {
    shape: 'Rhombus',
    name: 'rhombus',
    sides: 4,
    rightAngles: 0,
    equalSides: 4,
    isQuad: true,
    hasParallel: true,
    allEqual: true,
  },
  {
    shape: 'Trapezium',
    name: 'trapezium',
    sides: 4,
    rightAngles: 0,
    equalSides: 0,
    isQuad: true,
    hasParallel: true,
    allEqual: false,
  },
  {
    shape: 'Pentagon',
    name: 'regular pentagon',
    sides: 5,
    rightAngles: 0,
    equalSides: 5,
    isQuad: false,
    hasParallel: false,
    allEqual: true,
  },
  {
    shape: 'Hexagon',
    name: 'regular hexagon',
    sides: 6,
    rightAngles: 0,
    equalSides: 6,
    isQuad: false,
    hasParallel: true,
    allEqual: true,
  },
  {
    shape: 'Octagon',
    name: 'regular octagon',
    sides: 8,
    rightAngles: 0,
    equalSides: 8,
    isQuad: false,
    hasParallel: true,
    allEqual: true,
  },
]

const REGULAR_META: readonly [ShapeMeta, ...ReadonlyArray<ShapeMeta>] = [
  {
    shape: 'EquilateralTriangle',
    name: 'equilateral triangle',
    sides: 3,
    rightAngles: 0,
    equalSides: 3,
    isQuad: false,
    hasParallel: false,
    allEqual: true,
  },
  {
    shape: 'Square',
    name: 'square',
    sides: 4,
    rightAngles: 4,
    equalSides: 4,
    isQuad: true,
    hasParallel: true,
    allEqual: true,
  },
  {
    shape: 'Pentagon',
    name: 'regular pentagon',
    sides: 5,
    rightAngles: 0,
    equalSides: 5,
    isQuad: false,
    hasParallel: false,
    allEqual: true,
  },
  {
    shape: 'Hexagon',
    name: 'regular hexagon',
    sides: 6,
    rightAngles: 0,
    equalSides: 6,
    isQuad: false,
    hasParallel: true,
    allEqual: true,
  },
  {
    shape: 'Octagon',
    name: 'regular octagon',
    sides: 8,
    rightAngles: 0,
    equalSides: 8,
    isQuad: false,
    hasParallel: true,
    allEqual: true,
  },
]

const sidesCornersLevel: Generator = Effect.gen(function* () {
  const meta = yield* pick(SHAPE_META)
  const mode = yield* int(0, 3)

  if (mode === 0) {
    return {
      tokens: prose`How many straight sides does this shape have? ${shapeFigure({ shape: meta.shape, markRightAngles: true, markEqualSides: true })}`,
      answer: Answer.Decimal({ value: `${meta.sides}` }),
      hint: 'Trace around the outside edge and count each straight segment once.',
      steps: [
        `This shape is a ${meta.name}.`,
        `Counting each straight edge gives ${meta.sides} sides.`,
      ],
    }
  }

  if (mode === 1) {
    return {
      tokens: prose`How many corners (vertices) does this shape have? ${shapeFigure({ shape: meta.shape, markRightAngles: true, markEqualSides: true })}`,
      answer: Answer.Decimal({ value: `${meta.sides}` }),
      hint: 'A closed polygon always has the same number of vertices as sides.',
      steps: [
        `This shape is a ${meta.name}.`,
        `It has ${meta.sides} corners where two edges meet.`,
      ],
    }
  }

  if (mode === 2) {
    return {
      tokens: prose`How many right angles (90° corners) does this shape have? ${shapeFigure({ shape: meta.shape, markRightAngles: true, markEqualSides: false })}`,
      answer: Answer.Decimal({ value: `${meta.rightAngles}` }),
      hint: 'Look for square corner symbols marking 90° right angles.',
      steps: [
        `This shape is a ${meta.name}.`,
        `Number of right angles = ${meta.rightAngles}.`,
      ],
    }
  }

  const linesOfAngles = meta.sides
  return {
    tokens: prose`Count the total number of sides plus vertices on this shape. ${shapeFigure({ shape: meta.shape, markRightAngles: false, markEqualSides: true })}`,
    answer: Answer.Decimal({ value: `${linesOfAngles * 2}` }),
    hint: 'Count the sides, count the vertices, and add them together.',
    steps: [
      `This ${meta.name} has ${linesOfAngles} sides and ${linesOfAngles} vertices.`,
      `${linesOfAngles} + ${linesOfAngles} = ${linesOfAngles * 2}.`,
    ],
  }
})

const classifyYesNoLevel: Generator = Effect.gen(function* () {
  const meta = yield* pick(SHAPE_META)
  const mode = yield* int(0, 3)

  if (mode === 0) {
    return {
      tokens: prose`Is this shape a quadrilateral? ${shapeFigure({ shape: meta.shape, markRightAngles: true, markEqualSides: true })}`,
      answer: Answer.Choice({ value: meta.isQuad ? 'Yes' : 'No' }),
      hint: 'A quadrilateral is any closed flat shape with exactly 4 straight sides.',
      steps: [
        `This ${meta.name} has ${meta.sides} sides.`,
        meta.isQuad
          ? '4 sides means Yes, it is a quadrilateral.'
          : `${meta.sides} sides is not 4, so No.`,
      ],
    }
  }

  if (mode === 1) {
    return {
      tokens: prose`Are ALL sides of this shape equal in length? ${shapeFigure({ shape: meta.shape, markRightAngles: true, markEqualSides: true })}`,
      answer: Answer.Choice({ value: meta.allEqual ? 'Yes' : 'No' }),
      hint: 'Check whether every side shares a single matching tick mark (or is a regular polygon).',
      steps: [
        `This shape is a ${meta.name}.`,
        meta.allEqual
          ? 'Every side is equal in length, so Yes.'
          : 'Not all sides are equal in length, so No.',
      ],
    }
  }

  if (mode === 2) {
    return {
      tokens: prose`Does this shape have at least one right angle? ${shapeFigure({ shape: meta.shape, markRightAngles: true, markEqualSides: false })}`,
      answer: Answer.Choice({ value: meta.rightAngles > 0 ? 'Yes' : 'No' }),
      hint: 'Look for a square corner marker (90°).',
      steps: [
        `This ${meta.name} has ${meta.rightAngles} right ${meta.rightAngles === 1 ? 'angle' : 'angles'}.`,
        meta.rightAngles > 0 ? 'Answer: Yes.' : 'Answer: No.',
      ],
    }
  }

  return {
    tokens: prose`Does this shape have at least one pair of parallel sides? ${shapeFigure({ shape: meta.shape, markRightAngles: false, markEqualSides: true })}`,
    answer: Answer.Choice({ value: meta.hasParallel ? 'Yes' : 'No' }),
    hint: 'Parallel sides stay the same distance apart and never meet (like opposite sides of a rectangle or trapezium).',
    steps: [
      `This shape is a ${meta.name}.`,
      meta.hasParallel
        ? 'Yes, opposite sides run parallel to each other.'
        : 'No two sides are parallel.',
    ],
  }
})

const regularPerimeterLevel: Generator = Effect.gen(function* () {
  const meta = yield* pick(REGULAR_META)
  const side = yield* int(2, 24)
  const perimeter = meta.sides * side

  return {
    tokens: prose`This ${text(meta.name)} has equal sides of ${side} cm. What is its perimeter in cm? ${shapeFigure({ shape: meta.shape, markRightAngles: meta.shape === 'Square', markEqualSides: true })}`,
    answer: Answer.Decimal({ value: `${perimeter}` }),
    hint: `Multiply the number of sides (${meta.sides}) by the length of one side (${side} cm).`,
    steps: [
      `A ${meta.name} has ${meta.sides} equal sides.`,
      `Perimeter = ${meta.sides} × ${side} = ${perimeter} cm.`,
    ],
  }
})

const missingSidePerimeterLevel: Generator = Effect.gen(function* () {
  const meta = yield* pick(REGULAR_META)
  const side = yield* int(3, 25)
  const perimeter = meta.sides * side
  yield* skipWhen(perimeter > 160)

  return {
    tokens: prose`The perimeter of this ${text(meta.name)} is ${perimeter} cm. What is the length of one side in cm? ${shapeFigure({ shape: meta.shape, markRightAngles: meta.shape === 'Square', markEqualSides: true })}`,
    answer: Answer.Decimal({ value: `${side}` }),
    hint: `Since all ${meta.sides} sides are equal, divide the perimeter by ${meta.sides}.`,
    steps: [
      `A ${meta.name} has ${meta.sides} equal sides.`,
      `One side = ${perimeter} ÷ ${meta.sides} = ${side} cm.`,
    ],
  }
})

export const shapes2dProperties: Topic = {
  id: 'shapes-2d-properties',
  strand: 'Geometry and measures',
  subStrand: SUB_STRAND,
  title: '2-D shapes & properties',
  sample: prose`How many sides does this shape have? ${shapeFigure({ shape: 'Hexagon', markRightAngles: false, markEqualSides: false })}`,
  levels: [
    {
      description: 'Counting sides, vertices, and right angles on 2-D polygons',
      generate: sidesCornersLevel,
    },
    {
      description: 'Classifying quadrilaterals, triangles, and parallel sides (Yes / No)',
      generate: classifyYesNoLevel,
    },
    {
      description: 'Perimeter of regular polygons with equal sides',
      generate: regularPerimeterLevel,
    },
    {
      description: 'Finding the side length of a regular polygon from its perimeter',
      generate: missingSidePerimeterLevel,
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [shapes2dProperties]
