import { Array, Option } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import { Problem } from '../core'

const LINE_WIDTH = 320
const LINE_HEIGHT = 72
const MARGIN = 24
const LINE_Y = 38
const TICK = 8
const LABEL_Y = LINE_Y + TICK + 18
const ARROW_TOP = 4
const ARROW_TIP = LINE_Y - TICK - 2

const labelEl = <Message>(
  x: number,
  y: number,
  content: string,
  extraClass: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.text(
    [
      h.X(`${x}`),
      h.Y(`${y}`),
      h.TextAnchor('middle'),
      h.Fill('currentColor'),
      h.Stroke('none'),
      h.Class(`font-math text-[14px] font-medium ${extraClass}`),
    ],
    [content],
  )

/** NOTE: diagrams draw in `currentColor`, so they follow the ink colour in
 *  light and dark mode and print in black. */
const numberLineView = <Message>(
  line: Problem.NumberLine,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const spacing = (LINE_WIDTH - 2 * MARGIN) / line.intervals
  const xOf = (value: number): number =>
    MARGIN + ((value - line.from) / line.step) * spacing
  const arrowX = xOf(line.marked)

  return [
    h.line([
      h.X1(`${MARGIN - TICK}`),
      h.X2(`${LINE_WIDTH - MARGIN + TICK}`),
      h.Y1(`${LINE_Y}`),
      h.Y2(`${LINE_Y}`),
    ]),
    ...Array.makeBy(line.intervals + 1, mark =>
      h.line([
        h.X1(`${MARGIN + mark * spacing}`),
        h.X2(`${MARGIN + mark * spacing}`),
        h.Y1(`${LINE_Y - TICK}`),
        h.Y2(`${LINE_Y + TICK}`),
      ]),
    ),
    ...Array.map(line.labels, label =>
      h.text(
        [
          h.X(`${xOf(label)}`),
          h.Y(`${LABEL_Y}`),
          h.TextAnchor('middle'),
          h.Fill('currentColor'),
          h.Stroke('none'),
          h.Class('font-sans text-[14px] font-medium'),
        ],
        [Problem.signed(label)],
      ),
    ),
    h.g(
      [h.Class('text-accent print:text-black')],
      [
        h.line([
          h.X1(`${arrowX}`),
          h.X2(`${arrowX}`),
          h.Y1(`${ARROW_TOP}`),
          h.Y2(`${ARROW_TIP - 6}`),
        ]),
        h.polygon([
          h.Points(
            `${arrowX - 5},${ARROW_TIP - 8} ${arrowX + 5},${ARROW_TIP - 8} ${arrowX},${ARROW_TIP}`,
          ),
          h.Fill('currentColor'),
        ]),
      ],
    ),
  ]
}

const rectangleView = <Message>(
  rect: Problem.RectangleDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const ratio = Math.min(2.1, Math.max(0.55, rect.width / Math.max(1, rect.height)))
  const boxH = ratio >= 1 ? Math.round(78 / Math.sqrt(ratio)) : 82
  const boxW = Math.min(156, Math.max(76, Math.round(boxH * ratio)))
  const x = Math.round((240 - boxW) / 2) - 10
  const y = Math.round((132 - boxH) / 2) + 8
  const rightAngle = 10

  const isUnknownWidth = Option.contains(rect.unknownSide, 'Width')
  const isUnknownHeight = Option.contains(rect.unknownSide, 'Height')
  const widthLabel = isUnknownWidth ? 'x' : `${rect.width} ${rect.unit}`
  const heightLabel = isUnknownHeight ? 'x' : `${rect.height} ${rect.unit}`

  return [
    h.rect([
      h.X(`${x}`),
      h.Y(`${y}`),
      h.Width(`${boxW}`),
      h.Height(`${boxH}`),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.06'),
    ]),
    // Right-angle marker at bottom-left corner
    h.polyline([
      h.Points(
        `${x},${y + boxH - rightAngle} ${x + rightAngle},${y + boxH - rightAngle} ${x + rightAngle},${y + boxH}`,
      ),
      h.StrokeWidth('1.4'),
    ]),
    labelEl(
      x + boxW / 2,
      y - 10,
      widthLabel,
      isUnknownWidth ? 'italic text-accent print:text-black' : '',
      h,
    ),
    h.text(
      [
        h.X(`${x + boxW + 12}`),
        h.Y(`${y + boxH / 2 + 5}`),
        h.TextAnchor('start'),
        h.Fill('currentColor'),
        h.Stroke('none'),
        h.Class(
          `font-math text-[14px] font-medium ${isUnknownHeight ? 'italic text-accent print:text-black' : ''}`,
        ),
      ],
      [heightLabel],
    ),
  ]
}

const rightTriangleView = <Message>(
  tri: Problem.RightTriangleDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const x0 = 56
  const y0 = 116
  const legW = 128
  const legH = 82
  const x1 = x0 + legW
  const y1 = y0 - legH
  const sq = 12

  const baseLabel =
    tri.unknown === 'Base' ? 'x' : `${tri.base} ${tri.unit}`
  const heightLabel =
    tri.unknown === 'Height' ? 'x' : `${tri.height} ${tri.unit}`
  const hypLabel =
    tri.unknown === 'Hypotenuse'
      ? 'x'
      : Option.match(tri.hypotenuse, {
          onNone: () => '',
          onSome: value => `${value} ${tri.unit}`,
        })

  return [
    h.polygon([
      h.Points(`${x0},${y0} ${x1},${y0} ${x0},${y1}`),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.06'),
    ]),
    // Right-angle corner square at (x0, y0)
    h.polyline([
      h.Points(`${x0},${y0 - sq} ${x0 + sq},${y0 - sq} ${x0 + sq},${y0}`),
      h.StrokeWidth('1.4'),
    ]),
    labelEl(
      (x0 + x1) / 2,
      y0 + 22,
      baseLabel,
      tri.unknown === 'Base' ? 'italic text-accent print:text-black' : '',
      h,
    ),
    h.text(
      [
        h.X(`${x0 - 10}`),
        h.Y(`${(y0 + y1) / 2 + 5}`),
        h.TextAnchor('end'),
        h.Fill('currentColor'),
        h.Stroke('none'),
        h.Class(
          `font-math text-[14px] font-medium ${tri.unknown === 'Height' ? 'italic text-accent print:text-black' : ''}`,
        ),
      ],
      [heightLabel],
    ),
    hypLabel !== ''
      ? h.text(
          [
            h.X(`${(x0 + x1) / 2 + 16}`),
            h.Y(`${(y0 + y1) / 2 - 8}`),
            h.TextAnchor('start'),
            h.Fill('currentColor'),
            h.Stroke('none'),
            h.Class(
              `font-math text-[14px] font-medium ${tri.unknown === 'Hypotenuse' ? 'italic text-accent print:text-black' : ''}`,
            ),
          ],
          [hypLabel],
        )
      : h.empty,
  ]
}

const angleFigureView = <Message>(
  figure: Problem.AngleFigureDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  if (figure.kind === 'StraightLine') {
    const cx = 130
    const cy = 104
    const len = 98
    const givenDeg = Option.getOrElse(Array.head(figure.given), () => 120)
    const clampedDeg = Math.min(148, Math.max(32, givenDeg))
    const rad = ((180 - clampedDeg) * Math.PI) / 180
    const rx = cx + Math.cos(rad) * 84
    const ry = cy - Math.sin(rad) * 84
    const arcR = 28
    const ax = cx + Math.cos(rad) * arcR
    const ay = cy - Math.sin(rad) * arcR

    return [
      // Straight base line
      h.line([
        h.X1(`${cx - len}`),
        h.X2(`${cx + len}`),
        h.Y1(`${cy}`),
        h.Y2(`${cy}`),
      ]),
      // Splitting ray
      h.line([
        h.X1(`${cx}`),
        h.X2(`${rx.toFixed(1)}`),
        h.Y1(`${cy}`),
        h.Y2(`${ry.toFixed(1)}`),
      ]),
      // Left angle arc (given)
      h.path([
        h.D(
          `M ${(cx - arcR).toFixed(1)} ${cy} A ${arcR} ${arcR} 0 0 1 ${ax.toFixed(1)} ${ay.toFixed(1)}`,
        ),
        h.StrokeWidth('1.5'),
      ]),
      // Right angle arc (unknown x)
      h.path([
        h.D(
          `M ${ax.toFixed(1)} ${ay.toFixed(1)} A ${arcR} ${arcR} 0 0 1 ${(cx + arcR).toFixed(1)} ${cy}`,
        ),
        h.StrokeWidth('1.6'),
        h.Class('text-accent print:text-black'),
      ]),
      labelEl(cx - 50, cy - 22, `${givenDeg}°`, '', h),
      labelEl(cx + 46, cy - 22, 'x°', 'italic text-accent print:text-black', h),
    ]
  }

  // Triangle interior angles
  const a1 = Option.getOrElse(Array.get(figure.given, 0), () => 60)
  const a2 = Option.getOrElse(Array.get(figure.given, 1), () => 55)
  const bx = 46
  const by = 114
  const cx = 216
  const cy = 114
  const tx = 118
  const ty = 22

  return [
    h.polygon([
      h.Points(`${bx},${by} ${cx},${cy} ${tx},${ty}`),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.06'),
    ]),
    labelEl(bx + 30, by - 10, `${a1}°`, '', h),
    labelEl(cx - 34, cy - 10, `${a2}°`, '', h),
    labelEl(tx + 2, ty + 28, 'x°', 'italic text-accent print:text-black', h),
  ]
}

const trigTriangleView = <Message>(
  tri: Problem.TrigTriangleDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const x0 = 58
  const y0 = 118
  const legW = 136
  const legH = 84
  const x1 = x0 + legW
  const y1 = y0 - legH
  const sq = 12
  const unitSuffix = tri.unit === '' ? '' : ` ${tri.unit}`

  const oppLabel =
    tri.unknown === 'Opposite'
      ? 'x'
      : tri.opposite > 0
        ? `${tri.opposite}${unitSuffix}`
        : ''
  const adjLabel =
    tri.unknown === 'Adjacent'
      ? 'x'
      : tri.adjacent > 0
        ? `${tri.adjacent}${unitSuffix}`
        : ''
  const hypLabel =
    tri.unknown === 'Hypotenuse'
      ? 'x'
      : tri.hypotenuse > 0
        ? `${tri.hypotenuse}${unitSuffix}`
        : ''

  // Angle arc at bottom-right vertex (x1, y0)
  const arcR = 26
  const theta = Math.atan2(legH, legW)
  const ax = x1 - Math.cos(theta) * arcR
  const ay = y0 - Math.sin(theta) * arcR

  return [
    h.polygon([
      h.Points(`${x0},${y0} ${x1},${y0} ${x0},${y1}`),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.06'),
    ]),
    // Right-angle marker at bottom-left corner (x0, y0)
    h.polyline([
      h.Points(`${x0},${y0 - sq} ${x0 + sq},${y0 - sq} ${x0 + sq},${y0}`),
      h.StrokeWidth('1.4'),
    ]),
    // Marked acute angle arc at (x1, y0)
    h.path([
      h.D(
        `M ${(x1 - arcR).toFixed(1)} ${y0} A ${arcR} ${arcR} 0 0 1 ${ax.toFixed(1)} ${ay.toFixed(1)}`,
      ),
      h.StrokeWidth('1.6'),
      h.Class('text-accent print:text-black'),
    ]),
    labelEl(
      x1 - 40,
      y0 - 9,
      tri.angleLabel,
      'italic text-accent print:text-black',
      h,
    ),
    adjLabel !== ''
      ? labelEl(
          (x0 + x1) / 2,
          y0 + 22,
          adjLabel,
          tri.unknown === 'Adjacent' ? 'italic text-accent print:text-black' : '',
          h,
        )
      : h.empty,
    oppLabel !== ''
      ? h.text(
          [
            h.X(`${x0 - 10}`),
            h.Y(`${(y0 + y1) / 2 + 5}`),
            h.TextAnchor('end'),
            h.Fill('currentColor'),
            h.Stroke('none'),
            h.Class(
              `font-math text-[14px] font-medium ${tri.unknown === 'Opposite' ? 'italic text-accent print:text-black' : ''}`,
            ),
          ],
          [oppLabel],
        )
      : h.empty,
    hypLabel !== ''
      ? h.text(
          [
            h.X(`${(x0 + x1) / 2 + 14}`),
            h.Y(`${(y0 + y1) / 2 - 8}`),
            h.TextAnchor('start'),
            h.Fill('currentColor'),
            h.Stroke('none'),
            h.Class(
              `font-math text-[14px] font-medium ${tri.unknown === 'Hypotenuse' ? 'italic text-accent print:text-black' : ''}`,
            ),
          ],
          [hypLabel],
        )
      : h.empty,
  ]
}

const circleDiagramView = <Message>(
  circle: Problem.CircleDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const cx = 110
  const measureLabel =
    circle.given === 'Radius'
      ? `r = ${circle.radius} ${circle.unit}`
      : `d = ${circle.radius * 2} ${circle.unit}`

  if (circle.shape === 'Semicircle') {
    const cy = 92
    const r = 62
    return [
      h.path([
        h.D(`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy} Z`),
        h.Fill('currentColor'),
        h.Attribute('fill-opacity', '0.06'),
      ]),
      h.circle([
        h.Cx(`${cx}`),
        h.Cy(`${cy}`),
        h.R('2.8'),
        h.Fill('currentColor'),
        h.Stroke('none'),
      ]),
      h.line([
        h.X1(`${cx}`),
        h.X2(`${cx + r}`),
        h.Y1(`${cy}`),
        h.Y2(`${cy}`),
        h.StrokeWidth('1.8'),
        h.Class('text-accent print:text-black'),
      ]),
      labelEl(
        cx + r / 2,
        cy + 20,
        measureLabel,
        'text-accent print:text-black',
        h,
      ),
    ]
  }

  const cy = 72
  const r = 52
  const lineStart = circle.given === 'Radius' ? cx : cx - r
  const labelX = circle.given === 'Radius' ? cx + r / 2 : cx
  return [
    h.circle([
      h.Cx(`${cx}`),
      h.Cy(`${cy}`),
      h.R(`${r}`),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.06'),
    ]),
    h.circle([
      h.Cx(`${cx}`),
      h.Cy(`${cy}`),
      h.R('2.8'),
      h.Fill('currentColor'),
      h.Stroke('none'),
    ]),
    h.line([
      h.X1(`${lineStart}`),
      h.X2(`${cx + r}`),
      h.Y1(`${cy}`),
      h.Y2(`${cy}`),
      h.StrokeWidth('1.7'),
      h.Attribute('stroke-dasharray', '4 3'),
      h.Class('text-accent print:text-black'),
    ]),
    labelEl(labelX, cy - 10, measureLabel, 'text-accent print:text-black', h),
  ]
}

const fractionShapeView = <Message>(
  shape: Problem.FractionShapeDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const parts = Math.max(2, shape.parts)
  const shaded = Math.max(0, Math.min(parts, shape.shaded))

  if (shape.kind === 'Bar') {
    const x0 = 16
    const y0 = 15
    const totalW = 208
    const boxH = 36
    const segW = totalW / parts
    return [
      ...Array.makeBy(parts, index =>
        h.rect([
          h.X(`${(x0 + index * segW).toFixed(2)}`),
          h.Y(`${y0}`),
          h.Width(`${segW.toFixed(2)}`),
          h.Height(`${boxH}`),
          h.Fill(index < shaded ? 'currentColor' : 'none'),
          h.Attribute('fill-opacity', index < shaded ? '0.32' : '0'),
          h.StrokeWidth('1.6'),
          h.Class(index < shaded ? 'text-accent print:text-black' : ''),
        ]),
      ),
      h.rect([
        h.X(`${x0}`),
        h.Y(`${y0}`),
        h.Width(`${totalW}`),
        h.Height(`${boxH}`),
        h.Fill('none'),
        h.StrokeWidth('2'),
      ]),
    ]
  }

  const cx = 80
  const cy = 72
  const r = 56
  const wedge = (index: number): string => {
    const startAngle = -Math.PI / 2 + (index * 2 * Math.PI) / parts
    const endAngle = -Math.PI / 2 + ((index + 1) * 2 * Math.PI) / parts
    const x1 = cx + r * Math.cos(startAngle)
    const y1 = cy + r * Math.sin(startAngle)
    const x2 = cx + r * Math.cos(endAngle)
    const y2 = cy + r * Math.sin(endAngle)
    return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
  }

  return [
    ...Array.makeBy(parts, index =>
      h.path([
        h.D(wedge(index)),
        h.Fill(index < shaded ? 'currentColor' : 'none'),
        h.Attribute('fill-opacity', index < shaded ? '0.32' : '0'),
        h.Stroke('none'),
        h.Class(index < shaded ? 'text-accent print:text-black' : ''),
      ]),
    ),
    ...Array.makeBy(parts, index => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / parts
      const x = cx + r * Math.cos(angle)
      const y = cy + r * Math.sin(angle)
      return h.line([
        h.X1(`${cx}`),
        h.Y1(`${cy}`),
        h.X2(`${x.toFixed(2)}`),
        h.Y2(`${y.toFixed(2)}`),
        h.StrokeWidth('1.6'),
      ])
    }),
    h.circle([
      h.Cx(`${cx}`),
      h.Cy(`${cy}`),
      h.R(`${r}`),
      h.Fill('none'),
      h.StrokeWidth('2'),
    ]),
  ]
}

const analogClockView = <Message>(
  clock: Problem.AnalogClockDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const cx = 80
  const cy = 80
  const r = 64
  const hour12 = ((clock.hour % 12) + 12) % 12 || 12
  const minuteAngle = -Math.PI / 2 + (clock.minute / 60) * 2 * Math.PI
  const hourAngle =
    -Math.PI / 2 + (((hour12 % 12) + clock.minute / 60) / 12) * 2 * Math.PI

  const minuteTicks = clock.showMinuteMarks
    ? Array.makeBy(60, index => {
        if (index % 5 === 0) return h.empty
        const a = -Math.PI / 2 + (index / 60) * 2 * Math.PI
        return h.line([
          h.X1(`${(cx + (r - 4) * Math.cos(a)).toFixed(2)}`),
          h.Y1(`${(cy + (r - 4) * Math.sin(a)).toFixed(2)}`),
          h.X2(`${(cx + r * Math.cos(a)).toFixed(2)}`),
          h.Y2(`${(cy + r * Math.sin(a)).toFixed(2)}`),
          h.StrokeWidth('0.9'),
          h.Attribute('stroke-opacity', '0.55'),
        ])
      })
    : []

  const hourTicks = Array.makeBy(12, index => {
    const a = -Math.PI / 2 + (index / 12) * 2 * Math.PI
    return h.line([
      h.X1(`${(cx + (r - 8) * Math.cos(a)).toFixed(2)}`),
      h.Y1(`${(cy + (r - 8) * Math.sin(a)).toFixed(2)}`),
      h.X2(`${(cx + r * Math.cos(a)).toFixed(2)}`),
      h.Y2(`${(cy + r * Math.sin(a)).toFixed(2)}`),
      h.StrokeWidth(index % 3 === 0 ? '2.2' : '1.4'),
    ])
  })

  const numerals = Array.makeBy(12, index => {
    const num = index === 0 ? 12 : index
    const a = -Math.PI / 2 + (index / 12) * 2 * Math.PI
    const nr = r - 18
    return h.text(
      [
        h.X(`${(cx + nr * Math.cos(a)).toFixed(2)}`),
        h.Y(`${(cy + nr * Math.sin(a) + 4).toFixed(2)}`),
        h.TextAnchor('middle'),
        h.Fill('currentColor'),
        h.Stroke('none'),
        h.Class('font-sans text-[11px] font-semibold tabular-nums'),
      ],
      [`${num}`],
    )
  })

  const hourLen = 30
  const minLen = 46

  return [
    h.circle([
      h.Cx(`${cx}`),
      h.Cy(`${cy}`),
      h.R(`${r}`),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.03'),
      h.StrokeWidth('2.2'),
    ]),
    ...minuteTicks,
    ...hourTicks,
    ...numerals,
    h.line([
      h.X1(`${cx}`),
      h.Y1(`${cy}`),
      h.X2(`${(cx + hourLen * Math.cos(hourAngle)).toFixed(2)}`),
      h.Y2(`${(cy + hourLen * Math.sin(hourAngle)).toFixed(2)}`),
      h.StrokeWidth('3.6'),
      h.Class('text-ink print:text-black'),
    ]),
    h.line([
      h.X1(`${cx}`),
      h.Y1(`${cy}`),
      h.X2(`${(cx + minLen * Math.cos(minuteAngle)).toFixed(2)}`),
      h.Y2(`${(cy + minLen * Math.sin(minuteAngle)).toFixed(2)}`),
      h.StrokeWidth('2.2'),
      h.Class('text-accent print:text-black'),
    ]),
    h.circle([
      h.Cx(`${cx}`),
      h.Cy(`${cy}`),
      h.R('3.5'),
      h.Fill('currentColor'),
      h.Stroke('none'),
    ]),
  ]
}

const barChartView = <Message>(
  chart: Problem.BarChartDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const safeScale = Math.max(1, chart.scale)
  const maxVal = Math.max(
    safeScale,
    ...Array.map(chart.bars, bar => bar.value),
  )

  if (chart.kind === 'Pictogram') {
    const startX = 96
    const rowH = 26
    const topY = 30
    const maxSymbols = Math.ceil(maxVal / safeScale)
    const symbolStep = Math.min(24, Math.floor(240 / Math.max(1, maxSymbols)))
    const bottomY = topY + chart.bars.length * rowH + 14

    return [
      h.text(
        [
          h.X('180'),
          h.Y('16'),
          h.TextAnchor('middle'),
          h.Fill('currentColor'),
          h.Stroke('none'),
          h.Class('font-sans text-[12px] font-semibold'),
        ],
        [chart.title],
      ),
      ...Array.map(chart.bars, (bar, rowIdx) => {
        const y = topY + rowIdx * rowH + 14
        const fullCount = Math.floor(bar.value / safeScale)
        const hasHalf = bar.value % safeScale !== 0
        const symbols = Array.makeBy(fullCount, sIdx =>
          h.circle([
            h.Cx(`${startX + sIdx * symbolStep + 8}`),
            h.Cy(`${y - 4}`),
            h.R('6.5'),
            h.Fill('currentColor'),
            h.Attribute('fill-opacity', '0.35'),
            h.StrokeWidth('1.4'),
            h.Class('text-accent print:text-black'),
          ]),
        )
        const halfSymbol = hasHalf
          ? h.path([
              h.D(
                `M ${startX + fullCount * symbolStep + 8} ${y - 10.5} A 6.5 6.5 0 0 0 ${startX + fullCount * symbolStep + 8} ${y + 2.5} Z`,
              ),
              h.Fill('currentColor'),
              h.Attribute('fill-opacity', '0.35'),
              h.StrokeWidth('1.4'),
              h.Class('text-accent print:text-black'),
            ])
          : h.empty

        return h.g(
          [],
          [
            h.text(
              [
                h.X(`${startX - 10}`),
                h.Y(`${y}`),
                h.TextAnchor('end'),
                h.Fill('currentColor'),
                h.Stroke('none'),
                h.Class('font-sans text-[11px] font-medium'),
              ],
              [bar.label],
            ),
            h.line([
              h.X1(`${startX}`),
              h.Y1(`${y + 8}`),
              h.X2('344'),
              h.Y2(`${y + 8}`),
              h.StrokeWidth('0.8'),
              h.Attribute('stroke-opacity', '0.2'),
            ]),
            ...symbols,
            halfSymbol,
          ],
        )
      }),
      h.line([
        h.X1(`${startX - 2}`),
        h.Y1(`${topY}`),
        h.X2(`${startX - 2}`),
        h.Y2(`${topY + chart.bars.length * rowH - 2}`),
        h.StrokeWidth('1.4'),
      ]),
      h.circle([
        h.Cx('116'),
        h.Cy(`${bottomY + 4}`),
        h.R('5.5'),
        h.Fill('currentColor'),
        h.Attribute('fill-opacity', '0.35'),
        h.StrokeWidth('1.3'),
        h.Class('text-accent print:text-black'),
      ]),
      h.text(
        [
          h.X('128'),
          h.Y(`${bottomY + 8}`),
          h.TextAnchor('start'),
          h.Fill('currentColor'),
          h.Stroke('none'),
          h.Class('font-sans text-[11px] font-medium'),
        ],
        [
          `Key: 1 circle = ${safeScale}${chart.unitLabel === '' ? '' : ` ${chart.unitLabel}`}`,
        ],
      ),
    ]
  }

  // Vertical bar chart
  const plotLeft = 48
  const plotRight = 340
  const plotTop = 30
  const plotBottom = 148
  const plotW = plotRight - plotLeft
  const plotH = plotBottom - plotTop
  const topTick = Math.ceil(maxVal / safeScale) * safeScale
  const tickCount = Math.max(1, Math.round(topTick / safeScale))

  const gridLines = Array.makeBy(tickCount + 1, idx => {
    const val = idx * safeScale
    const y = plotBottom - (val / topTick) * plotH
    return h.g(
      [],
      [
        h.line([
          h.X1(`${plotLeft}`),
          h.Y1(`${y.toFixed(1)}`),
          h.X2(`${plotRight}`),
          h.Y2(`${y.toFixed(1)}`),
          h.StrokeWidth(idx === 0 ? '1.6' : '0.8'),
          h.Attribute('stroke-opacity', idx === 0 ? '1' : '0.22'),
        ]),
        h.text(
          [
            h.X(`${plotLeft - 8}`),
            h.Y(`${(y + 4).toFixed(1)}`),
            h.TextAnchor('end'),
            h.Fill('currentColor'),
            h.Stroke('none'),
            h.Class('font-sans text-[10px] font-medium tabular-nums'),
          ],
          [`${val}`],
        ),
      ],
    )
  })

  const slotW = plotW / Math.max(1, chart.bars.length)
  const barW = Math.min(38, slotW * 0.62)

  const bars = Array.map(chart.bars, (bar, idx) => {
    const barH = (bar.value / topTick) * plotH
    const bx = plotLeft + idx * slotW + (slotW - barW) / 2
    const by = plotBottom - barH
    return h.g(
      [],
      [
        h.rect([
          h.X(`${bx.toFixed(1)}`),
          h.Y(`${by.toFixed(1)}`),
          h.Width(`${barW.toFixed(1)}`),
          h.Height(`${barH.toFixed(1)}`),
          h.Fill('currentColor'),
          h.Attribute('fill-opacity', '0.28'),
          h.StrokeWidth('1.6'),
          h.Class('text-accent print:text-black'),
        ]),
        h.text(
          [
            h.X(`${(bx + barW / 2).toFixed(1)}`),
            h.Y(`${plotBottom + 15}`),
            h.TextAnchor('middle'),
            h.Fill('currentColor'),
            h.Stroke('none'),
            h.Class('font-sans text-[11px] font-medium'),
          ],
          [bar.label],
        ),
      ],
    )
  })

  return [
    h.text(
      [
        h.X(`${(plotLeft + plotRight) / 2}`),
        h.Y('16'),
        h.TextAnchor('middle'),
        h.Fill('currentColor'),
        h.Stroke('none'),
        h.Class('font-sans text-[12px] font-semibold'),
      ],
      [chart.title],
    ),
    ...gridLines,
    h.line([
      h.X1(`${plotLeft}`),
      h.Y1(`${plotTop}`),
      h.X2(`${plotLeft}`),
      h.Y2(`${plotBottom}`),
      h.StrokeWidth('1.6'),
    ]),
    ...bars,
  ]
}

const regularPolygonPoints = (
  cx: number,
  cy: number,
  r: number,
  sides: number,
  startAngle = -Math.PI / 2,
): ReadonlyArray<readonly [number, number]> =>
  Array.makeBy(sides, i => {
    const a = startAngle + (i * 2 * Math.PI) / sides
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const
  })

const tickMarkEl = <Message>(
  p1: readonly [number, number],
  p2: readonly [number, number],
  count: number,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const mx = (p1[0] + p2[0]) / 2
  const my = (p1[1] + p2[1]) / 2
  const dx = p2[0] - p1[0]
  const dy = p2[1] - p1[1]
  const len = Math.max(1, Math.hypot(dx, dy))
  const nx = (-dy / len) * 5
  const ny = (dx / len) * 5
  const tx = (dx / len) * 3
  const ty = (dy / len) * 3

  return Array.makeBy(count, i => {
    const offset = i - (count - 1) / 2
    const cx = mx + tx * offset
    const cy = my + ty * offset
    return h.line([
      h.X1(`${(cx - nx).toFixed(1)}`),
      h.Y1(`${(cy - ny).toFixed(1)}`),
      h.X2(`${(cx + nx).toFixed(1)}`),
      h.Y2(`${(cy + ny).toFixed(1)}`),
      h.StrokeWidth('1.6'),
      h.Class('text-accent print:text-black'),
    ])
  })
}

const shapeVertices = (
  shape: Problem.ShapeFigureKind,
): ReadonlyArray<readonly [number, number]> => {
  switch (shape) {
    case 'Triangle':
      return [
        [36, 108],
        [168, 108],
        [124, 24],
      ]
    case 'RightTriangle':
      return [
        [44, 108],
        [156, 108],
        [44, 26],
      ]
    case 'IsoscelesTriangle':
      return [
        [52, 108],
        [148, 108],
        [100, 22],
      ]
    case 'EquilateralTriangle':
      return [
        [50, 106],
        [150, 106],
        [100, 19],
      ]
    case 'Square':
      return [
        [58, 22],
        [142, 22],
        [142, 106],
        [58, 106],
      ]
    case 'Rectangle':
      return [
        [34, 30],
        [166, 30],
        [166, 100],
        [34, 100],
      ]
    case 'Parallelogram':
      return [
        [54, 32],
        [168, 32],
        [146, 98],
        [32, 98],
      ]
    case 'Rhombus':
      return [
        [100, 18],
        [158, 65],
        [100, 112],
        [42, 65],
      ]
    case 'Trapezium':
      return [
        [64, 30],
        [136, 30],
        [166, 100],
        [34, 100],
      ]
    case 'Pentagon':
      return regularPolygonPoints(100, 66, 46, 5)
    case 'Hexagon':
      return regularPolygonPoints(100, 65, 46, 6, 0)
    case 'Octagon':
      return regularPolygonPoints(100, 65, 46, 8, Math.PI / 8)
  }
}

const shapeFigureView = <Message>(
  fig: Problem.ShapeFigureDiagram,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const pts = shapeVertices(fig.shape)
  const pointsAttr = Array.map(
    pts,
    ([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`,
  ).join(' ')

  const marks: Array<Html> = []

  if (fig.markRightAngles) {
    if (fig.shape === 'RightTriangle') {
      marks.push(
        h.polyline([
          h.Points('44,96 56,96 56,108'),
          h.StrokeWidth('1.5'),
          h.Class('text-accent print:text-black'),
        ]),
      )
    } else if (fig.shape === 'Square' || fig.shape === 'Rectangle') {
      const [tl = [0, 0], tr = [0, 0], br = [0, 0], bl = [0, 0]] = pts
      marks.push(
        h.polyline([
          h.Points(`${tl[0]},${tl[1] + 10} ${tl[0] + 10},${tl[1] + 10} ${tl[0] + 10},${tl[1]}`),
          h.StrokeWidth('1.3'),
        ]),
        h.polyline([
          h.Points(`${tr[0] - 10},${tr[1]} ${tr[0] - 10},${tr[1] + 10} ${tr[0]},${tr[1] + 10}`),
          h.StrokeWidth('1.3'),
        ]),
        h.polyline([
          h.Points(`${br[0] - 10},${br[1]} ${br[0] - 10},${br[1] - 10} ${br[0]},${br[1] - 10}`),
          h.StrokeWidth('1.3'),
        ]),
        h.polyline([
          h.Points(`${bl[0]},${bl[1] - 10} ${bl[0] + 10},${bl[1] - 10} ${bl[0] + 10},${bl[1]}`),
          h.StrokeWidth('1.3'),
        ]),
      )
    }
  }

  if (fig.markEqualSides) {
    const [p0, p1, p2, p3] = pts
    if (
      fig.shape === 'EquilateralTriangle' &&
      p0 !== undefined &&
      p1 !== undefined &&
      p2 !== undefined
    ) {
      marks.push(
        ...tickMarkEl(p0, p1, 1, h),
        ...tickMarkEl(p1, p2, 1, h),
        ...tickMarkEl(p2, p0, 1, h),
      )
    } else if (
      fig.shape === 'IsoscelesTriangle' &&
      p0 !== undefined &&
      p1 !== undefined &&
      p2 !== undefined
    ) {
      marks.push(...tickMarkEl(p1, p2, 1, h), ...tickMarkEl(p2, p0, 1, h))
    } else if (
      (fig.shape === 'Square' || fig.shape === 'Rhombus') &&
      p0 !== undefined &&
      p1 !== undefined &&
      p2 !== undefined &&
      p3 !== undefined
    ) {
      marks.push(
        ...tickMarkEl(p0, p1, 1, h),
        ...tickMarkEl(p1, p2, 1, h),
        ...tickMarkEl(p2, p3, 1, h),
        ...tickMarkEl(p3, p0, 1, h),
      )
    } else if (
      (fig.shape === 'Rectangle' || fig.shape === 'Parallelogram') &&
      p0 !== undefined &&
      p1 !== undefined &&
      p2 !== undefined &&
      p3 !== undefined
    ) {
      marks.push(
        ...tickMarkEl(p0, p1, 1, h),
        ...tickMarkEl(p2, p3, 1, h),
        ...tickMarkEl(p1, p2, 2, h),
        ...tickMarkEl(p3, p0, 2, h),
      )
    }
  }

  return [
    h.polygon([
      h.Points(pointsAttr),
      h.Fill('currentColor'),
      h.Attribute('fill-opacity', '0.09'),
      h.StrokeWidth('2'),
    ]),
    ...marks,
  ]
}

const viewBoxOf = (diagram: Problem.Diagram): string =>
  Problem.Diagram.match<string>(diagram, {
    NumberLine: () => `0 0 ${LINE_WIDTH} ${LINE_HEIGHT}`,
    Rectangle: () => '0 0 240 132',
    RightTriangle: () => '0 0 240 144',
    AngleFigure: () => '0 0 260 132',
    TrigTriangle: () => '0 0 250 146',
    Circle: circle => (circle.shape === 'Semicircle' ? '0 0 220 124' : '0 0 220 144'),
    FractionShape: shape =>
      shape.kind === 'Bar' ? '0 0 240 66' : '0 0 160 144',
    AnalogClock: () => '0 0 160 160',
    BarChart: chart =>
      chart.kind === 'Pictogram'
        ? `0 0 360 ${30 + chart.bars.length * 26 + 32}`
        : '0 0 360 176',
    ShapeFigure: () => '0 0 200 130',
  })

const widthClassOf = (diagram: Problem.Diagram): string =>
  Problem.Diagram.match<string>(diagram, {
    NumberLine: () => 'max-w-sm',
    Rectangle: () => 'max-w-[230px]',
    RightTriangle: () => 'max-w-[230px]',
    AngleFigure: () => 'max-w-[250px]',
    TrigTriangle: () => 'max-w-[240px]',
    Circle: () => 'max-w-[205px]',
    FractionShape: shape =>
      shape.kind === 'Bar' ? 'max-w-[230px]' : 'max-w-[148px]',
    AnalogClock: () => 'max-w-[164px]',
    BarChart: () => 'max-w-[420px]',
    ShapeFigure: () => 'max-w-[196px]',
  })

/** A diagram drawn as an SVG that scales to the width it is given, named for
 *  screen readers by its description in words. */
export const diagramView = <Message>(
  diagram: Problem.Diagram,
  h: HtmlBuilder<Message>,
): Html =>
  h.svg(
    [
      h.Role('img'),
      h.AriaLabel(Problem.diagramText(diagram)),
      h.ViewBox(viewBoxOf(diagram)),
      h.Fill('none'),
      h.Stroke('currentColor'),
      h.StrokeWidth('2'),
      h.Attribute('stroke-linecap', 'round'),
      h.Attribute('stroke-linejoin', 'round'),
      h.Class(
        `block w-full ${widthClassOf(diagram)} text-ink print:text-black`,
      ),
    ],
    Problem.Diagram.match<ReadonlyArray<Html>>(diagram, {
      NumberLine: line => numberLineView(line, h),
      Rectangle: rect => rectangleView(rect, h),
      RightTriangle: tri => rightTriangleView(tri, h),
      AngleFigure: fig => angleFigureView(fig, h),
      TrigTriangle: tri => trigTriangleView(tri, h),
      Circle: circle => circleDiagramView(circle, h),
      FractionShape: shape => fractionShapeView(shape, h),
      AnalogClock: clock => analogClockView(clock, h),
      BarChart: chart => barChartView(chart, h),
      ShapeFigure: fig => shapeFigureView(fig, h),
    }),
  )
