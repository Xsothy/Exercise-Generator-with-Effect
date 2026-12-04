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

const viewBoxOf = (diagram: Problem.Diagram): string =>
  Problem.Diagram.match<string>(diagram, {
    NumberLine: () => `0 0 ${LINE_WIDTH} ${LINE_HEIGHT}`,
    Rectangle: () => '0 0 240 132',
    RightTriangle: () => '0 0 240 144',
    AngleFigure: () => '0 0 260 132',
  })

const widthClassOf = (diagram: Problem.Diagram): string =>
  Problem.Diagram.match<string>(diagram, {
    NumberLine: () => 'max-w-sm',
    Rectangle: () => 'max-w-[230px]',
    RightTriangle: () => 'max-w-[230px]',
    AngleFigure: () => 'max-w-[250px]',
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
    }),
  )
