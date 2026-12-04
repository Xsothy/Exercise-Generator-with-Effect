import { Array, Option, String, pipe } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import { Problem } from '../core'
import { diagramView } from './diagram'

/** A numerator stacked over a denominator, typeset with TeX fraction proportions.
 *  Takes ready-made halves so answer boxes can sit in the same layout. */
export const stackedView = <Message>(
  numerator: Html | string,
  denominator: Html | string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [
      h.Class(
        'inline-flex flex-col items-center justify-center align-middle font-math leading-tight',
      ),
    ],
    [
      h.span([h.Class('px-1 pb-[0.12em] leading-none')], [numerator]),
      h.span([h.Class('self-stretch border-t-[1.5px] border-current')]),
      h.span([h.Class('px-1 pt-[0.14em] leading-none')], [denominator]),
    ],
  )

const fractionLabel = (
  isNegative: boolean,
  maybeWhole: Option.Option<number>,
  n: number,
  d: number,
): string =>
  `${isNegative ? 'negative ' : ''}${Option.match(maybeWhole, {
    onNone: () => `${n} over ${d}`,
    onSome: whole => `${whole} and ${n} over ${d}`,
  })}`

/** The minus of a negative number, in ink and set tight against the number,
 *  so it can be told apart from a subtraction sign, which is muted and spaced. */
const minusView = <Message>(h: HtmlBuilder<Message>): Html =>
  h.span([h.Class('font-math font-medium')], [Problem.MINUS])

/** Short notation text with its letters, which are variables, in TeX math italics.
 *  Digits, signs and Greek constants such as π stay upright. */
export const notationView = <Message>(
  text: string,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html | string> =>
  pipe(
    text.split(new RegExp(`([A-Za-z]+|${Problem.MINUS})`)),
    Array.filter(String.isNonEmpty),
    Array.map(part => {
      if (part === Problem.MINUS) {
        return minusView(h)
      }
      return /^[A-Za-z]+$/.test(part)
        ? h.var([h.Class('italic pr-[0.04em]')], [part])
        : part
    }),
  )

const ROOT_NAMES: Readonly<Record<number, string>> = {
  2: 'square root',
  3: 'cube root',
  4: 'fourth root',
}

const rootLabel = (index: number, radicand: string): string =>
  `${ROOT_NAMES[index] ?? `root ${index}`} of ${radicand}`

/** A crisp TeX radical surd drawn in currentColor so its top tip joins the
 *  vinculum bar seamlessly across light mode, dark mode, and print. */
const radicalSurdView = <Message>(h: HtmlBuilder<Message>): Html =>
  h.svg(
    [
      h.Class('h-[1.24em] w-[0.66em] shrink-0 self-stretch overflow-visible'),
      h.ViewBox('0 0 13 24'),
      h.Fill('none'),
      h.Stroke('currentColor'),
      h.StrokeWidth('1.6'),
      h.Attribute('stroke-linecap', 'round'),
      h.Attribute('stroke-linejoin', 'round'),
      h.Attribute('preserveAspectRatio', 'none'),
      h.AriaHidden(true),
    ],
    [h.path([h.D('M 0.6 14 L 3.1 12.2 L 6.3 22.3 L 12.6 1.1')])],
  )

/** A TeX-style radical sign with a vinculum overbar over the radicand and an
 *  optional index nestled in the radical hook when index > 2. */
const rootView = <Message>(
  index: number,
  radicand: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [
      h.Class(
        'inline-flex items-stretch align-baseline whitespace-nowrap font-math',
      ),
      h.Role('img'),
      h.AriaLabel(rootLabel(index, radicand)),
    ],
    [
      index > 2
        ? h.sup(
            [
              h.Class(
                'mr-[-0.34em] self-start pt-[0.22em] text-[0.55em] leading-none font-normal',
              ),
            ],
            [`${index}`],
          )
        : h.empty,
      radicalSurdView(h),
      h.span(
        [
          h.Class(
            'inline-flex items-baseline border-t-[1.5px] border-current pl-0.5 pr-1 pt-[0.04em]',
          ),
        ],
        notationView(radicand, h),
      ),
    ],
  )

const attachedView = <Message>(
  base: string,
  part: Html,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [h.Class('whitespace-nowrap font-math')],
    [...notationView(base, h), part],
  )

const POWER_NAMES: Readonly<Record<string, string>> = {
  '2': 'squared',
  '3': 'cubed',
}

const powerView = <Message>(
  base: string,
  exponent: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [
      h.Role('img'),
      h.AriaLabel(
        `${base} ${POWER_NAMES[exponent] ?? `to the power ${exponent}`}`,
      ),
    ],
    [
      attachedView(
        base,
        h.sup(
          [h.Class('ml-[0.04em] text-[0.64em] leading-none')],
          notationView(exponent, h),
        ),
        h,
      ),
    ],
  )

const subscriptView = <Message>(
  base: string,
  subscript: string,
  h: HtmlBuilder<Message>,
): Html =>
  attachedView(
    base,
    h.sub(
      [h.Class('ml-[0.04em] text-[0.64em] leading-none')],
      notationView(subscript, h),
    ),
    h,
  )

/** A TeX-style definite integral sign with stacked upper and lower limits. */
const integralView = <Message>(
  lower: string,
  upper: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [
      h.Class(
        'inline-flex items-center align-middle font-math leading-none whitespace-nowrap',
      ),
      h.Role('img'),
      h.AriaLabel(`integral from ${lower} to ${upper}`),
    ],
    [
      h.span(
        [h.Class('text-[1.45em] leading-none font-normal')],
        ['∫'],
      ),
      h.span(
        [
          h.Class(
            'ml-0.5 inline-flex flex-col justify-between gap-1 text-[0.52em] leading-none',
          ),
        ],
        [
          h.span([], notationView(upper, h)),
          h.span([], notationView(lower, h)),
        ],
      ),
    ],
  )

/** The empty slot a question's answer goes in, drawn as a ring. */
export const blankView = <Message>(h: HtmlBuilder<Message>): Html =>
  h.span([
    h.Class(
      'inline-block size-7 rounded-full border-2 border-accent bg-surface align-middle print:size-6 print:border-[1.5px] print:border-ink',
    ),
  ])

const cellClass =
  'min-w-11 border border-line px-2.5 py-1.5 text-center font-math tabular-nums print:border-edge print:px-2 print:py-1'

/** One cell of a table. The first cell of a row labels it, such as `y`; a
 *  blank cell is drawn as `blank`. */
const cellView = <Message>(
  value: Problem.Cell,
  column: number,
  blank: Html,
  h: HtmlBuilder<Message>,
): Html =>
  Problem.Cell.match<Html>(value, {
    Value: ({ text }) =>
      column === 0
        ? h.th(
            [
              h.Class(
                'pr-3 text-left font-math font-medium text-muted print:pr-2.5 print:text-ink',
              ),
              h.Scope('row'),
            ],
            notationView(text, h),
          )
        : h.td([h.Class(cellClass)], notationView(text, h)),
    Blank: () => h.td([h.Class(cellClass)], [blank]),
  })

/** A grid of cells, such as a function table. It scrolls sideways rather than
 *  widening the page, and never breaks across a printed page. */
export const tableView = <Message>(
  rows: ReadonlyArray<ReadonlyArray<Problem.Cell>>,
  blank: Html,
  h: HtmlBuilder<Message>,
): Html =>
  h.div(
    [h.Class('max-w-full overflow-x-auto print:overflow-visible')],
    [
      h.table(
        [
          h.Class(
            'border-collapse font-math text-lg font-medium text-ink tabular-nums sm:text-xl print:text-[16px]',
          ),
        ],
        Array.map(rows, row =>
          h.tr(
            [h.Class('break-inside-avoid')],
            Array.map(row, (value, column) =>
              cellView(value, column, blank, h),
            ),
          ),
        ),
      ),
    ],
  )

export const tokenView = <Message>(
  token: Problem.Token,
  h: HtmlBuilder<Message>,
): Html =>
  Problem.Token.match<Html>(token, {
    Text: ({ text }) => h.span([], [text]),
    Var: ({ name }) => h.span([h.Class('font-math')], notationView(name, h)),
    Power: ({ base, exponent }) => powerView(base, exponent, h),
    Subscript: ({ base, subscript }) => subscriptView(base, subscript, h),
    Root: ({ index, radicand }) => rootView(index, radicand, h),
    Integral: ({ lower, upper }) => integralView(lower, upper, h),
    Num: ({ text }) =>
      text.startsWith(Problem.MINUS)
        ? h.span(
            [h.Class('font-math tabular-nums')],
            [minusView(h), text.slice(1)],
          )
        : h.span([h.Class('font-math tabular-nums')], [text]),
    Op: ({ symbol }) =>
      symbol === ';'
        ? h.span([h.Class('mx-1.5 font-math text-muted')], [';'])
        : h.span([h.Class('font-math text-muted')], [symbol]),
    Blank: () => blankView(h),
    Diagram: ({ diagram }) => diagramView(diagram, h),
    Table: ({ rows }) => tableView(rows, blankView(h), h),
    Frac: ({ maybeWhole, n, d }) => {
      // NOTE: a negative fraction carries its sign on the whole part, or on
      // the numerator when there is none; it is drawn once, in front.
      const isNegative = n < 0 || Option.exists(maybeWhole, whole => whole < 0)
      const absWhole = Option.map(maybeWhole, Math.abs)
      return h.span(
        [
          h.Class(
            'inline-flex items-center gap-1 align-middle font-math tabular-nums',
          ),
          h.Role('img'),
          h.AriaLabel(fractionLabel(isNegative, absWhole, Math.abs(n), d)),
        ],
        [
          isNegative ? minusView(h) : h.empty,
          Option.match(absWhole, {
            onNone: () => h.empty,
            onSome: whole => h.span([], [`${whole}`]),
          }),
          stackedView(`${Math.abs(n)}`, `${d}`, h),
        ],
      )
    },
  })

/** Prose tokens set as running text, to go inside a paragraph so they wrap
 *  like a sentence. Words, plain numbers and signs are bare text; only what
 *  needs drawing, such as a fraction, is an element. A diagram breaks the
 *  line and sits below the words before it. */
export const proseView = <Message>(
  tokens: ReadonlyArray<Problem.Token>,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html | string> =>
  tokens.flatMap((token, index) => [
    ...(index > 0 && Problem.isSpacedFromPrevious(token) ? [' '] : []),
    Problem.Token.match<Html | string>(token, {
      Text: ({ text }) => text,
      Num: ({ text }) =>
        text.startsWith(Problem.MINUS) ? tokenView(token, h) : text,
      Op: ({ symbol }) => symbol,
      Var: () => tokenView(token, h),
      Power: () => tokenView(token, h),
      Subscript: () => tokenView(token, h),
      Root: () => tokenView(token, h),
      Integral: () => tokenView(token, h),
      Frac: () => tokenView(token, h),
      Blank: () => tokenView(token, h),
      Diagram: ({ diagram }) =>
        h.span([h.Class('mt-3 block')], [diagramView(diagram, h)]),
      Table: () => tokenView(token, h),
    }),
  ])

/** NOTE: tokens are not keyed. A question's tokens never reorder, and they have
 *  no identity beyond their position. */
export const tokensView = <Message>(
  tokens: ReadonlyArray<Problem.Token>,
  h: HtmlBuilder<Message>,
): ReadonlyArray<Html> => Array.map(tokens, token => tokenView(token, h))

type IconName =
  | 'check'
  | 'cross'
  | 'alert'
  | 'print'
  | 'preview'
  | 'refresh'
  | 'search'
  | 'link'
  | 'chevronLeft'
  | 'chevronRight'
  | 'grid'
  | 'focus'
  | 'code'
  | 'download'
  | 'lightbulb'
  | 'layers'
  | 'plus'
  | 'minus'
  | 'trash'
  | 'steps'
  | 'sliders'

const ICON_PATHS: Readonly<Record<IconName, string>> = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5V13M12 16.5v.01',
  print: 'M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  preview:
    'M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  refresh: 'M20 11a8 8 0 10-2.3 5.7M20 5v6h-6',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5',
  link: 'M10 14a4.5 4.5 0 006.4 0l2.1-2.1a4.5 4.5 0 00-6.4-6.4L10.8 6.8M14 10a4.5 4.5 0 00-6.4 0l-2.1 2.1a4.5 4.5 0 006.4 6.4l1.3-1.3',
  chevronLeft: 'M15 6l-6 6 6 6',
  chevronRight: 'M9 6l6 6-6 6',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  focus: 'M4 7a3 3 0 013-3h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3zM8 12h8',
  code: 'M8 9l-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12',
  download: 'M12 4v11M8 11l4 4 4-4M4 19h16',
  lightbulb:
    'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.7.5 1.1 1.3 1.2 2.1h4.6c.1-.8.5-1.6 1.2-2.1A6 6 0 0012 3z',
  layers: 'M12 3l9 4.5-9 4.5-9-4.5L12 3zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  steps: 'M4 6h16M4 12h11M4 18h7',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
}

export const iconView = <Message>(
  name: IconName,
  h: HtmlBuilder<Message>,
): Html =>
  h.svg(
    [
      h.Class('size-[1.1em] shrink-0'),
      h.ViewBox('0 0 24 24'),
      h.Fill('none'),
      h.Stroke('currentColor'),
      h.StrokeWidth('2'),
      h.Attribute('stroke-linecap', 'round'),
      h.Attribute('stroke-linejoin', 'round'),
      h.AriaHidden(true),
    ],
    [h.path([h.D(ICON_PATHS[name])])],
  )
