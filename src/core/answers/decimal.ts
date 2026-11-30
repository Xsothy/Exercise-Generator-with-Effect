import { Array, Option, Schema } from 'effect'

import { type AnswerKind, Slot } from '../answer-kind'
import { MINUS, num } from '../token'
import { Verdict } from '../verdict'

/** A number, possibly with a decimal point, entered in one wide box. `value`
 *  is written exactly, without trailing zeros. */
export const fields = { value: Schema.String }
type Decimal = Schema.Struct.Type<typeof fields>

/** Keeps one leading minus, typed as a hyphen or a minus sign, and shows it as
 *  `MINUS`. A minus anywhere else is dropped. */
const maskDecimal = (input: string): string => {
  const sign = /^\s*[-−–]/.test(input) ? MINUS : ''
  const [whole = '', ...rest] = input.replace(/[^0-9.,]/g, '').split('.')
  return Array.isArrayEmpty(rest)
    ? `${sign}${whole}`
    : `${sign}${whole}.${rest.join('').replace(/,/g, '')}`
}

export const normalizeDecimal = (input: string): Option.Option<string> => {
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(input.replace(/[,\s]/g, ''))
  if (match === null) {
    return Option.none()
  }

  const wholeDigits = match[2] ?? ''
  const fractionDigits = match[3] ?? ''
  if (wholeDigits === '' && fractionDigits === '') {
    return Option.none()
  }

  const whole = wholeDigits.replace(/^0+(?=\d)/, '') || '0'
  const fraction = fractionDigits.replace(/0+$/, '')
  const isNegative = match[1] === '-' && /[1-9]/.test(`${whole}${fraction}`)
  return Option.some(
    `${isNegative ? '-' : ''}${whole}${fraction === '' ? '' : `.${fraction}`}`,
  )
}

export const kind: AnswerKind<Decimal, 'value'> = {
  boxes: {
    value: {
      _tag: 'Text',
      label: 'answer',
      width: 'Wide',
      inputMode: 'decimal',
      maxLength: 14,
      mask: maskDecimal,
    },
  },
  layout: () => [Slot.Box('value')],
  compose: ({ part }) => part('value'),
  check: ({ value }, input) =>
    Option.match(normalizeDecimal(input), {
      onNone: () => Verdict.Invalid({ hint: 'Enter a number' }),
      onSome: entered =>
        entered === value ? Verdict.Correct() : Verdict.Incorrect(),
    }),
  modelAnswer: ({ value }) => [num(value)],
}
