import { Array, Option, String, pipe } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import { Problem } from '../core'
import { diagramView } from './diagram'

/** A numerator stacked over a denominator, the way a fraction is handwritten.
 *  Takes ready-made halves so answer boxes can sit in the same layout. */
export const stackedView = <Message>(
  numerator: Html | string,
  denominator: Html | string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [h.Class('inline-flex flex-col items-center gap-0.5 leading-tight')],
    [
      h.span([h.Class('px-1')], [numerator]),
      h.span([h.Class('self-stretch border-t-2 border-current')]),
      h.span([h.Class('px-1')], [denominator]),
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
  h.span([h.Class('font-semibold')], [Problem.MINUS])

/** Short notation text with its letters, which are variables, in italics.
 *  Digits, signs and Greek constants such as π stay upright. */
const notationView = <Message>(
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
      return /^[A-Za-z]+$/.test(part) ? h.var([], [part]) : part
    }),
  )

const ROOT_NAMES: Readonly<Record<number, string>> = {
  2: 'square root',
  3: 'cube root',
  4: 'fourth root',
}

const rootLabel = (index: number, radicand: string): string =>
  `${ROOT_NAMES[index] ?? `root ${index}`} of ${radicand}`

/** A root sign with a bar over everything under it, and its index raised in
 *  front where the sign does not already show it. */
const rootView = <Message>(
  index: number,
  radicand: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.span(
    [
      h.Class('inline-flex items-baseline whitespace-nowrap'),
      h.Role('img'),
      h.AriaLabel(rootLabel(index, radicand)),
    ],
    [
      Problem.ROOT_SIGNS[index] === undefined
        ? h.sup([h.Class('mr-[-0.35em] text-[0.55em]')], [`${index}`])
        : h.empty,
      h.span([], [Problem.ROOT_SIGNS[index] ?? '√']),
      h.span(
        [h.Class('border-t-[1.5px] border-current px-0.5')],
        notationView(radicand, h),
      ),
    ],
  )

const attachedView = <Message>(
  base: string,
  part: Html,
  h: HtmlBuilder<Message>,
): Html =>
  h.span([h.Class('whitespace-nowrap')], [...notationView(base, h), part])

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
        h.sup([h.Class('text-[0.6em]')], notationView(exponent, h)),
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
    h.sub([h.Class('text-[0.6em]')], notationView(subscript, h)),
    h,
  )

/** The empty slot a question's answer goes in, drawn as a ring. */
export const blankView = <Message>(h: HtmlBuilder<Message>): Html =>
  h.span([
    h.Class(
      'inline-block size-8 rounded-full border-2 border-accent bg-surface',
    ),
  ])

const cellClass = 'min-w-11 border border-line px-2.5 py-1 text-center'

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
            [h.Class('pr-3 text-left font-normal text-muted'), h.Scope('row')],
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
            'border-collapse font-display text-base text-ink sm:text-lg print:text-base',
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
    Var: ({ name }) => h.span([], notationView(name, h)),
    Power: ({ base, exponent }) => powerView(base, exponent, h),
    Subscript: ({ base, subscript }) => subscriptView(base, subscript, h),
    Root: ({ index, radicand }) => rootView(index, radicand, h),
    Num: ({ text }) =>
      text.startsWith(Problem.MINUS)
        ? h.span([], [minusView(h), text.slice(1)])
        : h.span([], [text]),
    Op: ({ symbol }) => h.span([h.Class('text-muted')], [symbol]),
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
          h.Class('inline-flex items-center gap-1 align-middle'),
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

type IconName = 'check' | 'cross' | 'alert' | 'print' | 'refresh' | 'search'

const ICON_PATHS: Readonly<Record<IconName, string>> = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5V13M12 16.5v.01',
  print: 'M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  refresh: 'M20 11a8 8 0 10-2.3 5.7M20 5v6h-6',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5',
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
      h.StrokeWidth('2.4'),
      h.Attribute('stroke-linecap', 'round'),
      h.Attribute('stroke-linejoin', 'round'),
      h.AriaHidden(true),
    ],
    [h.path([h.D(ICON_PATHS[name])])],
  )
