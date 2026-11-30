import { Option, Schema } from 'effect'

import { type AnswerKind, Slot } from '../answer-kind'
import { num } from '../token'
import { Verdict } from '../verdict'
import * as Decimal from './decimal'

// THE VALUE TO ROUND

/** The exact value a rounded answer is the rounding of. A quotient is two
 *  whole numbers, such as 2 ÷ 3. A square root is the root of a decimal
 *  written in digits, such as √50. Both are kept as text so nothing is lost
 *  to binary floating point. */
const Source = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('Quotient'),
    n: Schema.String,
    d: Schema.String,
  }),
  Schema.Struct({
    _tag: Schema.Literal('SquareRoot'),
    radicand: Schema.String,
  }),
])
export type Source = typeof Source.Type

/** How many decimal places (or significant figures) the answer keeps. */
export const Rounding = Schema.Struct({
  unit: Schema.Literals(['DecimalPlaces', 'SignificantFigures']),
  places: Schema.Number,
})
export type Rounding = typeof Rounding.Type

/** An answer that is the exact value rounded, such as √50 to 1 decimal place.
 *  The checker rounds the exact value itself, so any correct rounding is
 *  accepted with or without trailing zeros, and no other value is. */
export const fields = { source: Source, rounding: Rounding }
type Rounded = Schema.Struct.Type<typeof fields>

/** The words a question uses to state its rounding, such as "to 1 decimal
 *  place", so every question with a rounded answer says how to round it. */
export const roundingPhrase = ({ unit, places }: Rounding): string =>
  unit === 'DecimalPlaces'
    ? `to ${places} decimal place${places === 1 ? '' : 's'}`
    : `to ${places} significant figure${places === 1 ? '' : 's'}`

// EXACT ARITHMETIC
//
// Every value is a ratio of two whole numbers, or the square root of one, so
// rounding is done in integers and never in floating point.
//
// RULE: a value exactly half-way between two roundings rounds away from zero,
// so 2.675 to 2 decimal places is 2.68 and −2.5 to 0 decimal places is −3.
// Significant figures round the same way, after the value's leading digit.

type Ratio = Readonly<{ n: bigint; d: bigint }>

/** A real number is `±√(of)` when `root`, and `±of` otherwise. `of` is never
 *  negative. */
type Real = Readonly<{ negative: boolean; root: boolean; of: Ratio }>

const ZERO = BigInt(0)
const ONE = BigInt(1)
const TWO = BigInt(2)
const FOUR = BigInt(4)
const TEN = BigInt(10)

const pow10 = (k: number): bigint => TEN ** BigInt(k)

/** A non-negative decimal written in digits, such as `2.675`, as a ratio. */
const decimalRatio = (text: string): Ratio => {
  const [whole = '', fraction = ''] = text.split('.')
  return {
    n: BigInt(`${whole}${fraction}` || '0'),
    d: pow10(fraction.length),
  }
}

const toReal = (source: Source): Real =>
  source._tag === 'Quotient'
    ? {
        negative: source.n.startsWith('-'),
        root: false,
        of: { n: BigInt(source.n.replace('-', '')), d: BigInt(source.d) },
      }
    : { negative: false, root: true, of: decimalRatio(source.radicand) }

/** Whether `r` is at least 10^e. */
const atLeastPow10 = (r: Ratio, e: number): boolean =>
  e >= 0 ? r.n >= r.d * pow10(e) : r.n * pow10(-e) >= r.d

/** The exponent of the power of ten at or below `r`, so that
 *  10^e ≤ r < 10^(e+1). */
const exponentOf = (r: Ratio): number => {
  let e = r.n.toString().length - r.d.toString().length
  while (!atLeastPow10(r, e)) {
    e -= 1
  }
  while (atLeastPow10(r, e + 1)) {
    e += 1
  }
  return e
}

/** The exponent of the power of ten at or below the magnitude of a real. */
const magnitudeExponent = ({ root, of }: Real): number =>
  root ? Math.floor(exponentOf(of) / 2) : exponentOf(of)

/** The largest whole number whose square is at most `n`. */
const isqrt = (n: bigint): bigint => {
  if (n < TWO) {
    return n
  }
  let x = n
  let y = (x + n / x) / TWO
  while (y < x) {
    x = y
    y = (x + n / x) / TWO
  }
  return x
}

/** The magnitude of `value` times 10^dp, rounded half away from zero, as a
 *  whole number. Exact: a square root is compared by squaring. */
const roundMagnitude = ({ root, of }: Real, dp: number): bigint => {
  const up = pow10(Math.max(dp, 0))
  const down = pow10(Math.max(-dp, 0))
  if (!root) {
    // ⌊x + ½⌋ for x = p / q, written as ⌊(2p + q) / 2q⌋.
    const p = of.n * up
    const q = of.d * down
    return (TWO * p + q) / (TWO * q)
  }
  // √(a / b) ≥ r + ½ exactly when a / b ≥ (2r + 1)² / 4.
  const a = of.n * up * up
  const b = of.d * down * down
  const r = isqrt(a / b)
  const half = TWO * r + ONE
  return FOUR * a >= half * half * b ? r + ONE : r
}

/** A whole number `k` written as `k / 10^dp`, without trailing zeros. */
const decimalText = (k: bigint, dp: number): string => {
  if (dp <= 0) {
    return (k * pow10(-dp)).toString()
  }
  const digits = k.toString().padStart(dp + 1, '0')
  const whole = digits.slice(0, digits.length - dp)
  const fraction = digits.slice(digits.length - dp).replace(/0+$/, '')
  return fraction === '' ? whole : `${whole}.${fraction}`
}

/** The correctly rounded value as the text a student should write. */
const roundedText = (source: Source, rounding: Rounding): string => {
  const real = toReal(source)
  if (real.of.n === ZERO) {
    return '0'
  }
  const dp =
    rounding.unit === 'DecimalPlaces'
      ? rounding.places
      : rounding.places - 1 - magnitudeExponent(real)
  const text = decimalText(roundMagnitude(real, dp), dp)
  return real.negative && text !== '0' ? `-${text}` : text
}

export const kind: AnswerKind<Rounded, 'value'> = {
  boxes: { value: Decimal.kind.boxes.value },
  layout: () => [Slot.Box('value')],
  compose: ({ part }) => part('value'),
  check: ({ source, rounding }, input) =>
    Option.match(Decimal.normalizeDecimal(input), {
      onNone: () => Verdict.Invalid({ hint: 'Enter a number' }),
      onSome: entered =>
        entered === roundedText(source, rounding)
          ? Verdict.Correct()
          : Verdict.Incorrect(),
    }),
  modelAnswer: ({ source, rounding }) => [num(roundedText(source, rounding))],
}
