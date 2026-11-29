import { Option, Schema } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

/** A piece of a question or answer that the view knows how to draw. `Blank` is
 *  the empty slot in a question that the answer is entered into, such as the
 *  gap between the two sides of a comparison. */
export const Token = defineTaggedUnion({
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

export const num = (value: number | string): Token =>
  Token.Num({ text: `${value}` })

export const frac = (n: number, d: number): Token =>
  Token.Frac({ maybeWhole: Option.none(), n, d })

export const mixed = (whole: number, n: number, d: number): Token =>
  Token.Frac({ maybeWhole: Option.some(whole), n, d })

export const op = (symbol: string): Token => Token.Op({ symbol })

export const blank: Token = Token.Blank()

export const tokenText = (token: Token): string =>
  Token.match<string>(token, {
    Num: ({ text }) => text,
    Op: ({ symbol }) => symbol,
    Blank: () => '__',
    Frac: ({ maybeWhole, n, d }) =>
      Option.match(maybeWhole, {
        onNone: () => `${n}/${d}`,
        onSome: whole => `${whole} ${n}/${d}`,
      }),
  })
