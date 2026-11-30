import { Array } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import { Problem } from '../core'

const WIDTH = 320
const HEIGHT = 72
const MARGIN = 24
const LINE_Y = 38
const TICK = 8
const LABEL_Y = LINE_Y + TICK + 18
const ARROW_TOP = 4
const ARROW_TIP = LINE_Y - TICK - 2

/** NOTE: diagrams draw in `currentColor`, so they follow the ink colour in
 *  light and dark mode and print in black. */
const numberLineView = <Message>(
  line: Problem.NumberLine,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => {
  const spacing = (WIDTH - 2 * MARGIN) / line.intervals
  const xOf = (value: number): number =>
    MARGIN + ((value - line.from) / line.step) * spacing
  const arrowX = xOf(line.marked)

  return [
    h.line([
      h.X1(`${MARGIN - TICK}`),
      h.X2(`${WIDTH - MARGIN + TICK}`),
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
      h.ViewBox(`0 0 ${WIDTH} ${HEIGHT}`),
      h.Fill('none'),
      h.Stroke('currentColor'),
      h.StrokeWidth('2'),
      h.Attribute('stroke-linecap', 'round'),
      h.Class('block w-full max-w-sm text-ink print:text-black'),
    ],
    Problem.Diagram.match<ReadonlyArray<Html>>(diagram, {
      NumberLine: line => numberLineView(line, h),
    }),
  )
