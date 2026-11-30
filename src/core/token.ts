import { Array, Option, Schema, pipe } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

/** A piece of a question or answer that the view knows how to draw. `Blank` is
 *  the empty slot in a question that the answer is entered into, such as the
 *  gap between the two sides of a comparison. `Text` is prose, such as the
 *  words of a word problem around its numbers. */
export const Token = defineTaggedUnion({
  Text: { text: Schema.String },
  Num: { text: Schema.String },
  Frac: {
    maybeWhole: Schema.Option(Schema.Number),
    n: Schema.Number,
    d: Schema.Number,
  },
  Op: { symbol: Schema.String },
  Blank: {},
})
export type Token = typeof Token.Type

/** The minus sign of a negative number. It is wider than a hyphen, so it
 *  reads clearly on screen and in print. */
export const MINUS = '−'

/** Writes a number with `MINUS` in place of a leading hyphen. */
export const signed = (value: number | string): string =>
  `${value}`.replace(/^-/, MINUS)

export const num = (value: number | string): Token =>
  Token.Num({ text: signed(value) })

export const frac = (n: number, d: number): Token =>
  Token.Frac({ maybeWhole: Option.none(), n, d })

export const mixed = (whole: number, n: number, d: number): Token =>
  Token.Frac({ maybeWhole: Option.some(whole), n, d })

export const op = (symbol: string): Token => Token.Op({ symbol })

export const text = (words: string): Token => Token.Text({ text: words })

/** A question written as a sentence, with its numbers and fractions dropped
 *  in where they are read: `` prose`Mia has ${7} marbles.` ``. A plain number
 *  becomes a number token. */
export const prose = (
  words: TemplateStringsArray,
  ...values: ReadonlyArray<Token | number>
): ReadonlyArray<Token> =>
  words.flatMap((part, index) => {
    const value = values[index]
    const trimmed = part.trim()
    return [
      ...(trimmed === '' ? [] : [text(trimmed)]),
      ...(value === undefined
        ? []
        : [typeof value === 'number' ? num(value) : value]),
    ]
  })

/** Whether a question is written as prose, which is drawn as a paragraph
 *  with the answer below it rather than as one line. */
export const isProse = (tokens: ReadonlyArray<Token>): boolean =>
  Array.some(tokens, Token.guards.Text)

/** Whether a token is set apart from the one before it by a space. Prose
 *  that starts with punctuation, such as the `.` after a number, is not. */
export const isSpacedFromPrevious = (token: Token): boolean =>
  !(Token.guards.Text(token) && /^[.,;:!?)]/.test(token.text))

/** Tokens as plain text, spaced the way they are read. */
export const tokensText = (tokens: ReadonlyArray<Token>): string =>
  pipe(
    tokens,
    Array.map((token, index) =>
      index > 0 && isSpacedFromPrevious(token)
        ? ` ${tokenText(token)}`
        : tokenText(token),
    ),
    Array.join(''),
  )

export const blank: Token = Token.Blank()

export const tokenText = (token: Token): string =>
  Token.match<string>(token, {
    Text: ({ text: words }) => words,
    Num: ({ text }) => text,
    Op: ({ symbol }) => symbol,
    Blank: () => '__',
    Frac: ({ maybeWhole, n, d }) =>
      Option.match(maybeWhole, {
        onNone: () => `${signed(n)}/${d}`,
        onSome: whole => `${signed(whole)} ${n}/${d}`,
      }),
  })
