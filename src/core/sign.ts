/** The minus sign of a negative number. It is wider than a hyphen, so it
 *  reads clearly on screen and in print. */
export const MINUS = '−'

/** Writes a number with `MINUS` in place of a leading hyphen. */
export const signed = (value: number | string): string =>
  `${value}`.replace(/^-/, MINUS)
