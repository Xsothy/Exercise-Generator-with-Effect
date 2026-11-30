import { Array, Option, Schema, String, pipe } from 'effect'

import { type AnswerKind, Slot, digitBox } from '../answer-kind'
import * as Rational from '../rational'
import { MINUS, type Token, frac, mixed, num, op } from '../token'
import { Verdict } from '../verdict'

/** How strictly the shape of a fraction answer is judged, on top of its value.
 *  `simplest` accepts a mixed number or an improper fraction in lowest terms;
 *  `mixed` and `improper` also insist on that form. */
export const FractionForm = Schema.Literals(['simplest', 'mixed', 'improper'])
export type FractionForm = typeof FractionForm.Type

/** Whether a fraction answer can be negative. A `Signed` answer gets one sign
 *  toggle in front of the whole fraction, so its value has only one signed
 *  form; the boxes themselves only ever hold digits. */
export const FractionSign = Schema.Literals(['Unsigned', 'Signed'])
export type FractionSign = typeof FractionSign.Type

/** A numerator box over a denominator box, with a whole-number box in front
 *  where a mixed number may be the answer. */
export const fields = {
  n: Schema.Number,
  d: Schema.Number,
  form: FractionForm,
  sign: FractionSign,
}
type Fraction = Schema.Struct.Type<typeof fields>

/** A fraction as entered: one sign for the whole thing, then digits only. */
type ParsedFraction = Readonly<{
  isNegative: boolean
  maybeWhole: Option.Option<number>
  n: number
  d: number
}>

const parseUnsigned = (
  text: string,
): Option.Option<Omit<ParsedFraction, 'isNegative'>> => {
  const mixedMatch = /^(\d+) (\d+) ?\/ ?(\d+)$/.exec(text)
  if (mixedMatch !== null) {
    return Option.some({
      maybeWhole: Option.some(Number(mixedMatch[1])),
      n: Number(mixedMatch[2]),
      d: Number(mixedMatch[3]),
    })
  }

  const fractionMatch = /^(\d+) ?\/ ?(\d+)$/.exec(text)
  if (fractionMatch !== null) {
    return Option.some({
      maybeWhole: Option.none(),
      n: Number(fractionMatch[1]),
      d: Number(fractionMatch[2]),
    })
  }

  return /^\d+$/.test(text)
    ? Option.some({ maybeWhole: Option.none(), n: Number(text), d: 1 })
    : Option.none()
}

export const parseFraction = (text: string): Option.Option<ParsedFraction> => {
  const isNegative = text.startsWith('-')
  return Option.map(
    parseUnsigned(isNegative ? text.slice(1).trimStart() : text),
    parsed => ({ ...parsed, isNegative }),
  )
}

const INCOMPLETE_FRACTION = 'Fill in both the numerator and the denominator'

const checkParsed = (
  expected: Rational.Rational,
  form: FractionForm,
  { isNegative, maybeWhole, n, d }: ParsedFraction,
): Verdict => {
  if (d === 0) {
    return Verdict.Invalid({ hint: INCOMPLETE_FRACTION })
  }

  const whole = Option.getOrElse(maybeWhole, () => 0)
  const value = Rational.make((isNegative ? -1 : 1) * (whole * d + n), d)
  if (!Rational.equals(value, expected)) {
    return Verdict.Incorrect()
  }

  const hasWhole = Option.isSome(maybeWhole)
  // NOTE: a whole-number answer has only one sensible way to be written.
  if (d === 1 || n === 0) {
    return Verdict.Correct()
  }
  if (Rational.gcd(n, d) !== 1) {
    return Verdict.Almost({ hint: 'Right value. Now simplify it.' })
  }
  if (hasWhole && n >= d) {
    return Verdict.Almost({
      hint: 'The fraction part of a mixed number must be less than 1',
    })
  }
  if (form === 'mixed' && !hasWhole && n > d) {
    return Verdict.Almost({ hint: 'Right value. Write it as a mixed number.' })
  }
  if (form === 'improper' && hasWhole) {
    return Verdict.Almost({
      hint: 'Right value. Write it as a single fraction.',
    })
  }
  return Verdict.Correct()
}

const modelAnswer = ({ n, d, form }: Fraction): ReadonlyArray<Token> => {
  const value = Rational.reduce(Rational.make(n, d))
  if (Rational.isInteger(value)) {
    return [num(value.n / value.d)]
  }

  const asMixed = Rational.toMixed(value)
  const isProper = asMixed.whole === 0
  const mixedToken = isProper
    ? frac(asMixed.n, asMixed.d)
    : mixed(asMixed.whole, asMixed.n, asMixed.d)

  if (form === 'mixed') {
    return [mixedToken]
  }
  if (form === 'improper' || isProper) {
    return [frac(value.n, value.d)]
  }
  return [frac(value.n, value.d), op('='), mixedToken]
}

export const kind: AnswerKind<
  Fraction,
  'minus' | 'whole' | 'numerator' | 'denominator'
> = {
  boxes: {
    minus: {
      _tag: 'Choice',
      label: 'sign of the fraction',
      options: [{ value: MINUS, label: 'negative' }],
    },
    whole: digitBox('whole number'),
    numerator: digitBox('numerator'),
    denominator: digitBox('denominator'),
  },
  // NOTE: converting to an improper fraction, or simplifying a single
  // fraction, never calls for a whole part; the result of a calculation may.
  layout: ({ form, sign }, question) => {
    const fraction =
      form === 'mixed' || (form === 'simplest' && question.length > 1)
        ? [Slot.Box('whole'), Slot.Stacked('numerator', 'denominator')]
        : [Slot.Stacked('numerator', 'denominator')]
    return sign === 'Signed' ? [Slot.Box('minus'), ...fraction] : fraction
  },
  compose: ({ part }) => {
    const n = part('numerator')
    const d = part('denominator')
    // NOTE: a whole number on its own is a complete answer; half a fraction is
    // not, so it is kept as `3/` and reported as incomplete.
    const fraction = n === '' && d === '' ? '' : `${n}/${d}`
    const unsigned = pipe(
      [part('whole'), fraction],
      Array.filter(String.isNonEmpty),
      Array.join(' '),
    )
    return part('minus') === '' ? unsigned : `-${unsigned}`
  },
  check: ({ n, d, form }, input) =>
    Option.match(parseFraction(input), {
      onNone: () => Verdict.Invalid({ hint: INCOMPLETE_FRACTION }),
      onSome: parsed => checkParsed(Rational.make(n, d), form, parsed),
    }),
  modelAnswer,
}
