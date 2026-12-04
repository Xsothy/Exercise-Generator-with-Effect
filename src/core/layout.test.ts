import { describe, expect, test } from 'vitest'

import { Entry, Problem, Rational } from '.'
import * as Boxes from './answers/boxes'
import * as Choice from './answers/choice'
import * as Comparison from './answers/comparison'
import * as Decimal from './answers/decimal'
import * as Fraction from './answers/fraction'
import * as Ratio from './answers/ratio'
import * as Remainder from './answers/remainder'

/** Writes a layout the way the glossary does: a box as `[field]`, a fixed
 *  symbol as itself, and a fraction bar as `/`. */
const sketch = (slots: ReadonlyArray<Entry.Slot>): string =>
  slots
    .map(slot =>
      Entry.Slot.match(slot, {
        Box: ({ field }) => `[${field}]`,
        Symbol: ({ text }) => text.trim(),
        Stacked: ({ over, under }) => `${sketch([over])}/${sketch([under])}`,
      }),
    )
    .join(' ')

const layoutOf = (
  tokens: ReadonlyArray<Problem.Token>,
  answer: Problem.Answer,
): string => sketch(Entry.layout({ tokens, answer }))

const sum = [Problem.frac(1, 2), Problem.op('+'), Problem.frac(3, 4)]

describe('Answer layout', () => {
  test('no two answer types share a box name', () => {
    const names = [
      Decimal,
      Remainder,
      Fraction,
      Comparison,
      Choice,
      Ratio,
      Boxes,
    ].flatMap(answer => Object.keys(answer.kind.boxes))
    expect(new Set(names).size).toBe(names.length)
  })

  test('a decimal answer is one wide box', () => {
    expect(
      layoutOf(
        [Problem.num(2), Problem.op('+'), Problem.num(3)],
        Problem.Answer.Decimal({ value: '5' }),
      ),
    ).toBe('[value]')
    expect(Entry.box('value')).toMatchObject({
      _tag: 'Text',
      width: 'Wide',
      inputMode: 'decimal',
    })
  })

  test('a remainder answer is a quotient box, a fixed R and a remainder box', () => {
    expect(
      layoutOf(
        [Problem.num(14), Problem.op('÷'), Problem.num(3)],
        Problem.Answer.Remainder({ quotient: 4, remainder: 2 }),
      ),
    ).toBe('[quotient] R [remainder]')
  })

  test('a fraction answer is a numerator over a denominator, with a whole box where a mixed number may be the answer', () => {
    const fraction = (form: Problem.FractionForm) =>
      Problem.fractionAnswer(Rational.make(5, 4), form)

    expect(layoutOf(sum, fraction('simplest'))).toBe(
      '[whole] [numerator]/[denominator]',
    )
    expect(layoutOf([Problem.frac(5, 4)], fraction('mixed'))).toBe(
      '[whole] [numerator]/[denominator]',
    )
    expect(layoutOf([Problem.frac(10, 8)], fraction('simplest'))).toBe(
      '[numerator]/[denominator]',
    )
    expect(layoutOf(sum, fraction('improper'))).toBe(
      '[numerator]/[denominator]',
    )
  })

  test('a signed fraction answer puts one sign toggle in front of the whole fraction', () => {
    const signed = Problem.fractionAnswer(
      Rational.make(-5, 4),
      'simplest',
      'Signed',
    )

    expect(layoutOf(sum, signed)).toBe(
      '[minus] [whole] [numerator]/[denominator]',
    )
    const minus = Entry.box('minus')
    expect(minus._tag === 'Choice' && minus.options.map(o => o.value)).toEqual([
      '−',
    ])
  })

  test('a comparison answer is a choice of <, = or >', () => {
    expect(
      layoutOf(
        [Problem.frac(1, 2), Problem.blank, Problem.frac(1, 3)],
        Problem.Answer.Comparison({ value: '>' }),
      ),
    ).toBe('[sign]')
    const sign = Entry.box('sign')
    expect(sign._tag === 'Choice' && sign.options.map(o => o.value)).toEqual([
      '<',
      '=',
      '>',
    ])
  })

  test('a choice answer is one row of tick boxes, one for each option of its list', () => {
    expect(
      layoutOf(
        [Problem.text('Is'), Problem.num(37), Problem.text('prime?')],
        Problem.Answer.Choice({ value: 'Yes' }),
      ),
    ).toBe('[yesNo]')
    const yesNo = Entry.box('yesNo')
    expect(yesNo._tag === 'Tick' && yesNo.options.map(o => o.value)).toEqual([
      'Yes',
      'No',
    ])
  })

  test('a time answer is an hours box, a fixed colon and a minutes box', () => {
    expect(
      layoutOf(
        [Problem.num('09:05'), Problem.op('+'), Problem.num('3 h')],
        Problem.timeAnswer(12, 5),
      ),
    ).toBe('[hours] : [minutes]')
    expect(Entry.box('hours')).toMatchObject({
      _tag: 'Text',
      width: 'Narrow',
      inputMode: 'numeric',
      maxLength: 2,
    })
    expect(Entry.box('minutes')).toMatchObject({ _tag: 'Text', maxLength: 2 })
  })

  test('a general layout is its boxes and symbols in the order given', () => {
    const answer = Problem.Answer.Boxes({
      pieces: [
        Problem.Piece.Symbol({ text: '(' }),
        Problem.Piece.Box({ field: 'hours', value: '3' }),
        Problem.Piece.Symbol({ text: ',' }),
        Problem.Piece.Box({ field: 'hours', value: '4' }),
        Problem.Piece.Symbol({ text: ')' }),
      ],
      rule: Problem.CheckRule.InPlace(),
    })

    expect(layoutOf([Problem.blank], answer)).toBe('( [hours] , [hours] )')
  })

  test('a set of numbers is one number box per number, with commas between', () => {
    expect(
      layoutOf([Problem.num(6)], Problem.numberSetAnswer([6, 1, 3, 2])),
    ).toBe('[number] , [number] , [number] , [number]')
    expect(Entry.box('number')).toMatchObject({
      _tag: 'Text',
      width: 'Narrow',
      inputMode: 'numeric',
      label: 'number',
    })
  })

  test('a point is an x box and a y box between brackets, with a comma', () => {
    expect(layoutOf([Problem.blank], Problem.pointAnswer(5, 7))).toBe(
      '( [x] , [y] )',
    )
    expect(Entry.box('x')).toMatchObject({ _tag: 'Text', inputMode: 'decimal' })
  })

  test('a ratio is a left box, a fixed colon and a right box', () => {
    expect(layoutOf([Problem.num('4 : 6')], Problem.ratioAnswer(2, 3))).toBe(
      '[ratioLeft] : [ratioRight]',
    )
  })

  test('an equation answer is a fixed variable, equals sign and a wide solution box', () => {
    expect(
      layoutOf(
        [
          Problem.variable('3x'),
          Problem.op('+'),
          Problem.num(5),
          Problem.op('='),
          Problem.num(20),
        ],
        Problem.equationAnswer('x', 5),
      ),
    ).toBe('x = [solution]')
    expect(Entry.box('solution')).toMatchObject({
      _tag: 'Text',
      width: 'Wide',
      inputMode: 'decimal',
      label: 'value of x',
    })
  })
})
