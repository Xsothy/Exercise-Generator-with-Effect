import { Array, Effect } from 'effect'
import { describe, expect, test } from 'vitest'

import { Catalog, Check, Entry, Problem, Rational } from '.'

const worksheet = (
  topicId: string,
  level: number,
  count: number,
  seed: string,
): ReadonlyArray<Problem.Problem> =>
  Effect.runSync(Catalog.generateWorksheet({ topicId, level, count, seed }))

const fraction = (
  n: number,
  d: number,
  form: Problem.FractionForm,
): Problem.Answer => Problem.fractionAnswer(Rational.make(n, d), form)

const tag = (answer: Problem.Answer, input: string) =>
  Check.check(answer, input)._tag

describe('Catalog', () => {
  describe.each(
    Catalog.topics.flatMap(topic =>
      topic.levels.map((_, index) => ({ id: topic.id, level: index + 1 })),
    ),
  )('$id level $level', ({ id, level }) => {
    test('makes 30 unique questions whose model answers pass the checker', () => {
      const problems = worksheet(id, level, 30, 'test')

      expect(problems).toHaveLength(30)
      expect(new Set(problems.map(Problem.questionText)).size).toBe(30)
      problems.forEach(problem => {
        const answer = Problem.answerText(problem.answer)
        expect(
          Check.check(problem.answer, answer)._tag,
          `${Problem.questionText(problem)} = ${answer}`,
        ).toBe('Correct')
      })
    })

    test('states the rounding of every rounded answer in its question', () => {
      worksheet(id, level, 30, 'test')
        .filter(problem => problem.answer._tag === 'Rounded')
        .forEach(problem => {
          expect(Problem.questionText(problem)).toMatch(
            /to \d+ (decimal places?|significant figures)\.$/,
          )
        })
    })

    test('is reproducible from its seed', () => {
      expect(worksheet(id, level, 30, 'test')).toStrictEqual(
        worksheet(id, level, 30, 'test'),
      )
      expect(worksheet(id, level, 30, 'other')).not.toStrictEqual(
        worksheet(id, level, 30, 'test'),
      )
    })
  })

  test('keeps arithmetic honest', () => {
    const evaluate: Readonly<Record<string, (a: number, b: number) => number>> =
      {
        '+': (a, b) => a + b,
        '−': (a, b) => a - b,
        '×': (a, b) => a * b,
      }

    const cases = ['add', 'subtract', 'multiply'].flatMap(topicId =>
      Array.makeBy(5, index => worksheet(topicId, index + 1, 20, 'math')),
    )

    cases.flat().forEach(problem => {
      const [a = '', symbol = '', b = ''] = problem.tokens.map(
        Problem.tokenText,
      )
      const operation = evaluate[symbol]
      expect(operation).toBeDefined()
      expect(Number(Problem.answerText(problem.answer))).toBeCloseTo(
        operation?.(Number(a), Number(b)) ?? Number.NaN,
        6,
      )
    })
  })

  test('returns nothing for a topic or level that does not exist', () => {
    expect(worksheet('nope', 1, 10, 'x')).toStrictEqual([])
    expect(worksheet('add', 99, 10, 'x')).toStrictEqual([])
  })

  test('clamps counts and seeds from hand-edited links', () => {
    expect(Catalog.clampCount(1000)).toBe(Catalog.MAX_QUESTIONS)
    expect(Catalog.clampCount(-3)).toBe(1)
    expect(Catalog.clampCount(Number.NaN)).toBe(1)
    expect(Catalog.sanitizeSeed('ab<c>1 2!')).toBe('abc12')
  })

  const readyIds = (items: ReadonlyArray<Catalog.LibraryItem>) =>
    items.flatMap(item => (item._tag === 'Ready' ? [item.topic.id] : []))

  const comingSoonTitles = (items: ReadonlyArray<Catalog.LibraryItem>) =>
    items.flatMap(item =>
      item._tag === 'ComingSoon' ? [item.topic.title] : [],
    )

  const subStrandOf = (strand: string, subStrand: string) =>
    Catalog.arrangeLibrary(Catalog.library)
      .find(candidate => candidate.title === strand)
      ?.subStrands.find(candidate => candidate.title === subStrand)?.items ?? []

  /** How many ready topics a strand has, counted straight from the catalog. */
  const readyIn = (strand: string) =>
    Catalog.topics.filter(topic => topic.strand === strand).length

  test('lays out the whole topic tree, strand by strand', () => {
    const strands = Catalog.arrangeLibrary(Catalog.library)

    expect(strands.map(strand => strand.title)).toStrictEqual([
      'Number',
      'Algebra and functions',
      'Geometry and measures',
      'Statistics and probability',
      'Calculus',
      'Mechanics',
    ])
    expect(
      strands[0]?.subStrands.slice(0, 3).map(subStrand => subStrand.title),
    ).toStrictEqual([
      'Counting, number names, place value',
      'Addition and subtraction',
      'Multiplication and division',
    ])
    expect(
      strands.at(-1)?.subStrands.map(subStrand => subStrand.title),
    ).toStrictEqual(['Mechanics'])
    expect(strands[0]).toMatchObject({ readyCount: readyIn('Number') })
    expect(readyIn('Number')).toBeGreaterThan(0)
    expect(strands[1]).toMatchObject({
      readyCount: readyIn('Algebra and functions'),
    })
    expect(strands[2]).toMatchObject({
      readyCount: readyIn('Geometry and measures'),
    })
  })

  test('lists the function table among the linear graphs, and not as coming soon', () => {
    expect(
      readyIds(
        subStrandOf('Algebra and functions', 'Coordinates and linear graphs'),
      ),
    ).toStrictEqual(['function-table', 'midpoint-segment'])
    expect(comingSoonTitles(Catalog.library)).not.toContain(
      'Tables of values for linear functions',
    )
    expect(readyIds(Catalog.searchLibrary('function table'))).toStrictEqual([
      'function-table',
    ])
  })

  test('puts ready topics first in a sub-strand, then the ones coming soon', () => {
    const fractions = subStrandOf('Number', 'Fractions')

    expect(readyIds(fractions.slice(0, 9))).toStrictEqual([
      'fraction-add',
      'fraction-subtract',
      'fraction-multiply',
      'fraction-divide',
      'fraction-simplify',
      'fraction-to-mixed',
      'fraction-to-improper',
      'fraction-compare',
      'fractions-of-shapes',
    ])
    expect(comingSoonTitles(fractions)).not.toContain(
      'Fractions of shapes (halves, thirds, quarters, tenths)',
    )
    expect(comingSoonTitles(fractions)[0]).toBe(
      'Unit fractions of a quantity or set',
    )
    expect(
      readyIds(subStrandOf('Number', 'Addition and subtraction')),
    ).toStrictEqual([
      'add',
      'subtract',
      'missing-number-equations',
      'add-subtract-word-problems',
    ])
    expect(
      readyIds(subStrandOf('Number', 'Counting, number names, place value')),
    ).toStrictEqual([
      'read-number-line',
      'place-value-and-rounding',
      'comparing-whole-numbers',
    ])
    expect(
      readyIds(subStrandOf('Number', 'Integers and negative numbers')),
    ).toStrictEqual(['integer-add-subtract', 'signed-fraction-add-subtract'])
    expect(
      readyIds(subStrandOf('Geometry and measures', 'Measurement')),
    ).toStrictEqual(['time-add-duration', 'analog-clock', 'metric-unit-conversions'])
    expect(
      readyIds(
        subStrandOf('Number', 'Factors, multiples, primes, powers, roots'),
      ),
    ).toStrictEqual([
      'factors',
      'hcf-and-lcm',
      'is-it-prime',
      'squares-cubes-roots',
      'square-roots-rounded',
    ])
    expect(
      readyIds(subStrandOf('Number', 'Ratio, proportion and rates')),
    ).toStrictEqual(['ratio-simplify'])
  })

  test('does not list a ready topic again as coming soon', () => {
    const soon = comingSoonTitles(Catalog.library)

    Catalog.topics.forEach(topic => expect(soon).not.toContain(topic.title))

    expect(soon).not.toContain('Adding fractions')
    expect(soon).not.toContain('Adding and subtracting integers')
    expect(soon).not.toContain('Long division')
    expect(soon).not.toContain(
      'One-step addition and subtraction word problems',
    )
    expect(soon).not.toContain('Square numbers and cube numbers')
    expect(soon).not.toContain('Whole numbers on a number line')
    expect(soon).not.toContain('Elapsed time and durations')
    expect(soon).not.toContain('Factors and factor pairs')
    expect(soon).toContain('Factor pairs')
    expect(soon).toContain('Projectiles')
  })

  test('searches titles, strands and sub-strands of every topic', () => {
    expect(readyIds(Catalog.searchLibrary('mixed'))).toStrictEqual([
      'fraction-to-mixed',
      'fraction-to-improper',
    ])
    expect(readyIds(Catalog.searchLibrary('multiplication'))).toStrictEqual([
      'multiply',
      'divide',
      'multiply-divide-word-problems',
      'order-of-operations',
    ])
    expect(
      comingSoonTitles(Catalog.searchLibrary('PROJECTILES')),
    ).toStrictEqual(['Projectiles'])
    expect(readyIds(Catalog.searchLibrary('  NUMBER '))).toHaveLength(
      readyIn('Number'),
    )
    expect(readyIds(Catalog.searchLibrary('measures'))).toStrictEqual([
      'time-add-duration',
      'analog-clock',
      'metric-unit-conversions',
      'shapes-2d-properties',
      'area-and-perimeter',
      'circles',
      'angles-basic',
      'pythagoras',
      'trigonometry-right-triangle',
    ])
    expect(Catalog.searchLibrary('zzz')).toHaveLength(0)
  })

  const numbersIn = (text: string): ReadonlyArray<number> =>
    (text.match(/−?\d+/g) ?? []).map(found => Number(found.replace('−', '-')))

  test('a midpoint is halfway between the two points its question names', () => {
    worksheet('midpoint-segment', 1, 30, 'test').forEach(problem => {
      const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN] = numbersIn(
        Problem.questionText(problem),
      )
      expect(numbersIn(Problem.answerText(problem.answer))).toStrictEqual([
        (x1 + x2) / 2,
        (y1 + y2) / 2,
      ])
    })
  })

  test('the midpoint levels go from positive points to negative ones', () => {
    const [positive = [], negative = []] = [1, 2].map(level =>
      worksheet('midpoint-segment', level, 30, 'test').map(
        Problem.questionText,
      ),
    )

    expect(positive.some(text => text.includes('−'))).toBe(false)
    expect(negative.some(text => text.includes('−'))).toBe(true)
  })

  test.each([1, 2])(
    'ratio level %i gives the ratio in its question in simplest form',
    level => {
      worksheet('ratio-simplify', level, 30, 'test').forEach(problem => {
        const [left = NaN, right = NaN] = numbersIn(
          Problem.questionText(problem),
        )
        const simplest = Rational.reduce(Rational.make(left, right))
        expect(numbersIn(Problem.answerText(problem.answer))).toStrictEqual([
          simplest.n,
          simplest.d,
        ])
      })
    },
  )
})

describe('Check', () => {
  test('treats blank input as unanswered', () => {
    expect(tag(Problem.Answer.Decimal({ value: '7' }), '   ')).toBe('Empty')
  })

  test('marks decimals regardless of formatting', () => {
    const answer = Problem.Answer.Decimal({ value: '1234.5' })

    expect(tag(answer, '1234.5')).toBe('Correct')
    expect(tag(answer, ' 1,234.50 ')).toBe('Correct')
    expect(tag(answer, '1234.6')).toBe('Incorrect')
    expect(tag(answer, 'twelve')).toBe('Invalid')
    expect(tag(Problem.Answer.Decimal({ value: '0.5' }), '.5')).toBe('Correct')
  })

  test('marks negative numbers typed with either kind of minus', () => {
    const answer = Problem.Answer.Decimal({ value: '-5' })

    expect(tag(answer, '−5')).toBe('Correct')
    expect(tag(answer, '-5')).toBe('Correct')
    expect(tag(answer, '5')).toBe('Incorrect')
    expect(tag(Problem.Answer.Decimal({ value: '0' }), '−0')).toBe('Correct')
  })

  test('marks quotients with remainders', () => {
    const answer = Problem.Answer.Remainder({ quotient: 5, remainder: 4 })
    const exact = Problem.Answer.Remainder({ quotient: 49, remainder: 0 })

    expect(tag(answer, '5 R4')).toBe('Correct')
    expect(tag(answer, '5r 4')).toBe('Correct')
    expect(tag(answer, '5')).toBe('Incorrect')
    expect(tag(answer, '4 R5')).toBe('Incorrect')
    expect(tag(answer, ' R4')).toBe('Invalid')
    expect(tag(exact, '49')).toBe('Correct')
    expect(tag(exact, '49 R0')).toBe('Correct')
  })

  test('accepts mixed or improper answers in simplest form', () => {
    const answer = fraction(17, 12, 'simplest')

    expect(tag(answer, '17/12')).toBe('Correct')
    expect(tag(answer, '1 5/12')).toBe('Correct')
    expect(tag(answer, '34/24')).toBe('Almost')
    expect(tag(answer, '1 10/24')).toBe('Almost')
    expect(tag(answer, '0 17/12')).toBe('Almost')
    expect(tag(answer, '5/12')).toBe('Incorrect')
    expect(tag(answer, '1/0')).toBe('Invalid')
    expect(tag(answer, '17/')).toBe('Invalid')
    expect(tag(fraction(4, 2, 'simplest'), '2')).toBe('Correct')
    expect(tag(fraction(4, 2, 'simplest'), '4/2')).toBe('Almost')
  })

  test('insists on the requested form for conversions', () => {
    expect(tag(fraction(7, 4, 'mixed'), '1 3/4')).toBe('Correct')
    expect(tag(fraction(7, 4, 'mixed'), '7/4')).toBe('Almost')
    expect(tag(fraction(7, 4, 'improper'), '7/4')).toBe('Correct')
    expect(tag(fraction(7, 4, 'improper'), '1 3/4')).toBe('Almost')
    expect(tag(fraction(7, 4, 'improper'), '14/8')).toBe('Almost')
  })

  test('marks a signed fraction by its value, with one sign for the whole fraction', () => {
    const answer = Problem.fractionAnswer(
      Rational.make(-5, 4),
      'simplest',
      'Signed',
    )

    expect(tag(answer, '−5/4')).toBe('Correct')
    expect(tag(answer, '-1 1/4')).toBe('Correct')
    expect(tag(answer, '-10/8')).toBe('Almost')
    expect(tag(answer, '5/4')).toBe('Incorrect')
    expect(tag(answer, '-')).toBe('Invalid')
    expect(
      tag(
        Problem.fractionAnswer(Rational.make(-1, 4), 'simplest', 'Signed'),
        '-0 1/4',
      ),
    ).toBe('Correct')
  })

  test('marks a time box by box, accepting hours with or without a leading zero', () => {
    const answer = Problem.timeAnswer(9, 5)

    expect(tag(answer, '09:05')).toBe('Correct')
    expect(tag(answer, '9:05')).toBe('Correct')
    expect(tag(answer, ' 9 : 05 ')).toBe('Correct')
    expect(tag(answer, '9:5')).toBe('Almost')
    expect(tag(answer, '10:05')).toBe('Incorrect')
    expect(tag(answer, '9:06')).toBe('Incorrect')
    expect(tag(answer, '9:60')).toBe('Invalid')
    expect(tag(answer, '8:75')).toBe('Invalid')
    expect(tag(answer, '24:05')).toBe('Invalid')
    expect(tag(answer, '9:')).toBe('Invalid')
    expect(tag(answer, ':05')).toBe('Invalid')
    expect(Check.check(answer, '9:60')).toStrictEqual(
      Check.Verdict.Invalid({ hint: 'Minutes go up to 59' }),
    )
  })

  test('marks a general layout only when every box is right, each in its own place', () => {
    const answer = Problem.Answer.Boxes({
      pieces: [
        Problem.Piece.Symbol({ text: '(' }),
        Problem.Piece.Box({ field: 'minutes', value: '05' }),
        Problem.Piece.Symbol({ text: ',' }),
        Problem.Piece.Box({ field: 'minutes', value: '40' }),
        Problem.Piece.Symbol({ text: ')' }),
      ],
      rule: Problem.CheckRule.InPlace(),
    })

    expect(tag(answer, '(05, 40)')).toBe('Correct')
    expect(tag(answer, '(40, 05)')).toBe('Incorrect')
    expect(tag(answer, '(05, 41)')).toBe('Incorrect')
    expect(tag(answer, '(05, )')).toBe('Invalid')
  })

  test('marks a set of numbers entered in any order, each number once', () => {
    const answer = Problem.numberSetAnswer([6, 1, 3, 2])

    expect(tag(answer, '1, 2, 3, 6')).toBe('Correct')
    expect(tag(answer, '6, 3, 2, 1')).toBe('Correct')
    expect(tag(answer, '2,6 , 1,3')).toBe('Correct')
    expect(tag(answer, '1, 2, 2, 6')).toBe('Incorrect')
    expect(tag(answer, '6, 6, 6, 6')).toBe('Incorrect')
    expect(tag(answer, '1, 2, 4, 6')).toBe('Incorrect')
    expect(tag(answer, '1, 2, , 6')).toBe('Invalid')
    expect(tag(answer, '1, 2, 6')).toBe('Invalid')
    expect(Check.check(answer, '1, 2, , 6')).toStrictEqual(
      Check.Verdict.Invalid({ hint: 'Fill in every box' }),
    )
  })

  test('marks groups of boxes in any order, each group in its own order', () => {
    const box = (value: string) => Problem.Piece.Box({ field: 'number', value })
    const answer = Problem.Answer.Boxes({
      pieces: [
        Problem.Piece.Symbol({ text: '(' }),
        box('1'),
        Problem.Piece.Symbol({ text: ',' }),
        box('2'),
        Problem.Piece.Symbol({ text: ')(' }),
        box('3'),
        Problem.Piece.Symbol({ text: ',' }),
        box('4'),
        Problem.Piece.Symbol({ text: ')' }),
      ],
      rule: Problem.CheckRule.AnyOrder({ groupSize: 2 }),
    })

    expect(tag(answer, '(1, 2)(3, 4)')).toBe('Correct')
    expect(tag(answer, '(3, 4)(1, 2)')).toBe('Correct')
    expect(tag(answer, '(2, 1)(4, 3)')).toBe('Incorrect')
    expect(tag(answer, '(1, 2)(1, 2)')).toBe('Incorrect')
  })

  test('marks a coordinate pair box by box, with negative numbers', () => {
    const answer = Problem.pointAnswer(-3, 4)

    expect(tag(answer, '(−3, 4)')).toBe('Correct')
    expect(tag(answer, '(-3,4)')).toBe('Correct')
    expect(tag(answer, '(3, 4)')).toBe('Incorrect')
    expect(tag(answer, '(−3, −4)')).toBe('Incorrect')
    expect(tag(answer, '(−3, 4.5)')).toBe('Invalid')
    expect(tag(answer, '(−3, four)')).toBe('Invalid')
    expect(tag(answer, '(−3, )')).toBe('Invalid')
  })

  test('marks a ratio in simplest form, with an unsimplified ratio almost right', () => {
    const answer = Problem.ratioAnswer(2, 3)

    expect(tag(answer, '2:3')).toBe('Correct')
    expect(tag(answer, '2 : 3')).toBe('Correct')
    expect(tag(answer, '3:2')).toBe('Incorrect')
    expect(tag(answer, '1:1')).toBe('Incorrect')
    expect(tag(answer, '4:6')).toBe('Almost')
    expect(Check.check(answer, '4:6')).toStrictEqual(
      Check.Verdict.Almost({ hint: 'Right ratio. Now simplify it.' }),
    )
    expect(tag(answer, '2:')).toBe('Invalid')
    expect(tag(answer, 'two : three')).toBe('Invalid')
    expect(tag(answer, '2:0')).toBe('Invalid')
  })

  test('accepts any equivalent ratio when the level does not ask for simplest form', () => {
    const answer = Problem.ratioAnswer(2, 3, 'equivalent')

    expect(tag(answer, '2:3')).toBe('Correct')
    expect(tag(answer, '4:6')).toBe('Correct')
    expect(tag(answer, '3:2')).toBe('Incorrect')
    expect(tag(answer, '4:5')).toBe('Incorrect')
  })

  test('marks comparisons', () => {
    const answer = Problem.Answer.Comparison({ value: '<' })

    expect(tag(answer, '<')).toBe('Correct')
    expect(tag(answer, '>')).toBe('Incorrect')
  })

  test('marks a choice by its one ticked option, and nothing ticked as unanswered', () => {
    const answer = Problem.Answer.Choice({ value: 'Yes' })

    expect(tag(answer, 'Yes')).toBe('Correct')
    expect(tag(answer, 'No')).toBe('Incorrect')
    expect(tag(answer, '')).toBe('Empty')
  })
})

describe('Is it prime?', () => {
  const isPrime = (n: number): boolean =>
    n >= 2 &&
    Array.every(
      Array.makeBy(n - 2, index => index + 2),
      divisor => n % divisor !== 0,
    )

  test('answers Yes only for primes, and uses both options across the level', () => {
    const problems = worksheet('is-it-prime', 1, 30, 'test')

    problems.forEach(problem => {
      const number = Number(/\d+/.exec(Problem.questionText(problem))?.[0])
      expect(Problem.answerText(problem.answer)).toBe(
        isPrime(number) ? 'Yes' : 'No',
      )
    })
    expect(
      new Set(problems.map(problem => Problem.answerText(problem.answer))),
    ).toStrictEqual(new Set(['Yes', 'No']))
  })
})

describe('Rounded answers', () => {
  type Source = Parameters<typeof Problem.Answer.Rounded>[0]['source']
  type Rounding = Parameters<typeof Problem.Answer.Rounded>[0]['rounding']

  const dp = (places: number): Rounding => ({
    unit: 'DecimalPlaces',
    places,
  })
  const sf = (places: number): Rounding => ({
    unit: 'SignificantFigures',
    places,
  })
  const sqrtOf = (radicand: string): Source => ({
    _tag: 'SquareRoot',
    radicand,
  })
  const ratioOf = (n: string, d: string): Source => ({
    _tag: 'Quotient',
    n,
    d,
  })
  const rounded = (source: Source, rounding: Rounding) =>
    Problem.Answer.Rounded({ source, rounding })

  test('marks the correctly rounded value with or without trailing zeros', () => {
    const answer = rounded(sqrtOf('50'), dp(1))

    expect(Problem.answerText(answer)).toBe('7.1')
    expect(tag(answer, '7.1')).toBe('Correct')
    expect(tag(answer, '7.10')).toBe('Correct')
    expect(tag(answer, ' 7.100 ')).toBe('Correct')
  })

  test('rejects the unrounded value and values rounded the wrong way', () => {
    const answer = rounded(sqrtOf('50'), dp(1))

    expect(tag(answer, '7.0710678')).toBe('Incorrect')
    expect(tag(answer, '7.07')).toBe('Incorrect')
    expect(tag(answer, '7.2')).toBe('Incorrect')
    expect(tag(answer, '7.0')).toBe('Incorrect')
    expect(tag(answer, '7')).toBe('Incorrect')
    expect(tag(answer, 'seven')).toBe('Invalid')
    expect(tag(answer, '  ')).toBe('Empty')
  })

  test('rounds exact half-way values away from zero', () => {
    expect(tag(rounded(ratioOf('2675', '1000'), dp(2)), '2.68')).toBe('Correct')
    expect(tag(rounded(ratioOf('2675', '1000'), dp(2)), '2.67')).toBe(
      'Incorrect',
    )
    expect(tag(rounded(ratioOf('-5', '2'), dp(0)), '-3')).toBe('Correct')
    expect(tag(rounded(ratioOf('-5', '2'), dp(0)), '-2')).toBe('Incorrect')
    expect(tag(rounded(sqrtOf('2.25'), dp(0)), '2')).toBe('Correct')
    expect(tag(rounded(sqrtOf('0.25'), dp(0)), '1')).toBe('Correct')
    expect(tag(rounded(ratioOf('345', '10000'), sf(2)), '0.035')).toBe(
      'Correct',
    )
  })

  test('rounds quotients and roots to decimal places and significant figures', () => {
    expect(Problem.answerText(rounded(ratioOf('2', '3'), dp(2)))).toBe('0.67')
    expect(Problem.answerText(rounded(ratioOf('2', '3'), dp(1)))).toBe('0.7')
    expect(Problem.answerText(rounded(sqrtOf('2'), sf(3)))).toBe('1.41')
    expect(Problem.answerText(rounded(sqrtOf('50'), sf(3)))).toBe('7.07')
    expect(Problem.answerText(rounded(sqrtOf('2'), dp(2)))).toBe('1.41')
    expect(Problem.answerText(rounded(sqrtOf('850'), dp(1)))).toBe('29.2')
    expect(Problem.answerText(rounded(sqrtOf('0.5'), sf(2)))).toBe('0.71')
    expect(Problem.answerText(rounded(ratioOf('12345', '1'), sf(2)))).toBe(
      '12000',
    )
    expect(Problem.answerText(rounded(sqrtOf('5000'), sf(1)))).toBe('70')
  })
})

describe('Problem', () => {
  test('writes powers, roots, subscripts and variables so none reads as another', () => {
    const text = Problem.tokenText

    expect(text(Problem.power('2', '3'))).toBe('2^3')
    expect(text(Problem.power('2', '3'))).not.toBe(text(Problem.num(23)))
    expect(text(Problem.power('10', 'n'))).toBe('10^n')
    expect(text(Problem.power('(−4)', '12'))).toBe('(−4)^(12)')
    expect(text(Problem.power('x+1', '2'))).toBe('(x+1)^2')
    expect(text(Problem.root(2, 'x+1'))).toBe('√(x+1)')
    expect(text(Problem.root(2, '144'))).toBe('√144')
    expect(text(Problem.root(3, '125'))).toBe('∛125')
    expect(text(Problem.root(5, '32'))).toBe('5√32')
    expect(text(Problem.subscript('x', '1'))).toBe('x_1')
    expect(text(Problem.variable('x'))).toBe('x')
    expect(text(Problem.pi)).toBe('π')
  })

  test('mixes prose with number tokens, read back as one sentence', () => {
    const tokens = Problem.prose`A recipe uses ${Problem.frac(3, 4)} cup of flour per cake, and Mia bakes ${3}. How much flour is that?`

    expect(tokens.map(token => token._tag)).toStrictEqual([
      'Text',
      'Frac',
      'Text',
      'Num',
      'Text',
    ])
    expect(
      Problem.questionText({
        tokens,
        answer: Problem.Answer.Decimal({ value: '1' }),
      }),
    ).toBe(
      'A recipe uses 3/4 cup of flour per cake, and Mia bakes 3. How much flour is that?',
    )
  })

  test('describes a number line by what it shows, never by its answer', () => {
    const line = (marked: number) =>
      Problem.numberLine({
        from: 10,
        step: 1,
        intervals: 10,
        labels: [10, 20],
        marked,
      })

    expect(Problem.tokenText(line(13))).toBe(
      'Number line with 11 marks, labelled 10 at mark 1 and 20 at mark 11, with an arrow at mark 4',
    )
    expect(Problem.tokenText(line(13))).not.toContain('13')
    expect(Problem.tokenText(line(13.5))).toBe(
      'Number line with 11 marks, labelled 10 at mark 1 and 20 at mark 11, with an arrow halfway between marks 4 and 5',
    )
    expect(
      Problem.tokenText(
        Problem.numberLine({
          from: -4,
          step: 2,
          intervals: 4,
          labels: [-4, 0, 4],
          marked: 2,
        }),
      ),
    ).toBe(
      'Number line with 5 marks, labelled −4 at mark 1, 0 at mark 3 and 4 at mark 5, with an arrow at mark 4',
    )
  })

  test('two questions with different diagrams read differently', () => {
    const question = (marked: number): Problem.Problem => ({
      tokens: Problem.prose`What number is the arrow pointing to? ${Problem.numberLine(
        { from: 0, step: 10, intervals: 10, labels: [0, 100], marked },
      )}`,
      answer: Problem.Answer.Decimal({ value: `${marked}` }),
    })

    expect(Problem.questionText(question(30))).not.toBe(
      Problem.questionText(question(70)),
    )
    expect(Problem.isProse(question(30).tokens)).toBe(true)
  })

  test('reads every cell of a table, so tables that differ never read the same', () => {
    const tableWith = (middle: number, blankColumn: number) =>
      Problem.table([
        [Problem.cell('x'), Problem.cell(1), Problem.cell(2)],
        blankColumn === 1
          ? [Problem.cell('y'), Problem.blankCell, Problem.cell(middle)]
          : [Problem.cell('y'), Problem.cell(middle), Problem.blankCell],
      ])
    const readOf = (token: Problem.Token) => Problem.tokenText(token)

    expect(readOf(tableWith(5, 2))).toContain('5')
    expect(readOf(tableWith(5, 2))).toContain('1')
    expect(readOf(tableWith(5, 2))).not.toBe(readOf(tableWith(6, 2)))
    expect(readOf(tableWith(5, 2))).not.toBe(readOf(tableWith(5, 1)))
  })

  test('writes negative numbers with a minus sign, not a hyphen', () => {
    expect(Problem.tokenText(Problem.num(-8))).toBe('−8')
    expect(
      Problem.answerTokens(Problem.Answer.Decimal({ value: '-5' })).map(
        Problem.tokenText,
      ),
    ).toStrictEqual(['−5'])
    expect(Problem.tokenText(Problem.frac(-3, 4))).toBe('−3/4')
    expect(Problem.tokenText(Problem.mixed(-1, 3, 4))).toBe('−1 3/4')
  })

  test('writes coordinates with minus signs and ratios with a colon', () => {
    expect(Problem.answerText(Problem.pointAnswer(5, -7))).toBe('(5, −7)')
    expect(Problem.answerText(Problem.ratioAnswer(4, 6))).toBe('2 : 3')
  })

  test('formats decimals exactly', () => {
    expect(Problem.formatDecimal(123456, 4)).toBe('12.3456')
    expect(Problem.formatDecimal(1230, 2)).toBe('12.3')
    expect(Problem.formatDecimal(5, 3)).toBe('0.005')
    expect(Problem.formatDecimal(2000, 3)).toBe('2')
  })

  test('lists a set of numbers in ascending order in the answer key', () => {
    expect(
      Problem.answerTokens(Problem.numberSetAnswer([6, 1, 3, 2])).map(
        Problem.tokenText,
      ),
    ).toStrictEqual(['1, 2, 3, 6'])
  })

  test('writes a time answer as its filled layout', () => {
    expect(
      Problem.answerTokens(Problem.timeAnswer(9, 5)).map(Problem.tokenText),
    ).toStrictEqual(['09:05'])
    expect(Problem.answerText(Problem.timeAnswer(14, 30))).toBe('14:30')
  })

  test('shows improper answers alongside their mixed form', () => {
    expect(
      Problem.answerTokens(fraction(34, 24, 'simplest')).map(Problem.tokenText),
    ).toStrictEqual(['17/12', '=', '1 5/12'])
    expect(
      Problem.answerTokens(fraction(6, 3, 'mixed')).map(Problem.tokenText),
    ).toStrictEqual(['2'])
    expect(
      Problem.answerTokens(fraction(-10, 8, 'simplest')).map(Problem.tokenText),
    ).toStrictEqual(['−5/4', '=', '−1 1/4'])
  })
})

describe('Entry', () => {
  const fieldsOf = (topicId: string, level: number) =>
    worksheet(topicId, level, 1, 'boxes').map(Entry.fields)

  test('chooses boxes that match the shape of the answer', () => {
    expect(fieldsOf('add', 1)).toStrictEqual([['value']])
    expect(fieldsOf('divide', 2)).toStrictEqual([['quotient', 'remainder']])
    expect(fieldsOf('fraction-add', 2)).toStrictEqual([
      ['whole', 'numerator', 'denominator'],
    ])
    expect(fieldsOf('fraction-to-mixed', 1)).toStrictEqual([
      ['whole', 'numerator', 'denominator'],
    ])
    expect(fieldsOf('fraction-simplify', 1)).toStrictEqual([
      ['numerator', 'denominator'],
    ])
    expect(fieldsOf('fraction-to-improper', 1)).toStrictEqual([
      ['numerator', 'denominator'],
    ])
    expect(fieldsOf('fraction-compare', 1)).toStrictEqual([['sign']])
    expect(fieldsOf('is-it-prime', 1)).toStrictEqual([['yesNo']])
    expect(fieldsOf('time-add-duration', 1)).toStrictEqual([
      ['hours', 'minutes'],
    ])
    expect(fieldsOf('midpoint-segment', 1)).toStrictEqual([['x', 'y']])
    expect(fieldsOf('ratio-simplify', 1)).toStrictEqual([
      ['ratioLeft', 'ratioRight'],
    ])
  })

  test('keeps one leading minus in a coordinate box, and only digits after it', () => {
    expect(Entry.mask('x', '--3a')).toBe('−3')
    expect(Entry.mask('y', '3-4')).toBe('34')
  })

  test('gives a set of numbers exactly one box per number', () => {
    const factors = worksheet('factors', 1, 30, 'boxes')

    expect(factors).toHaveLength(30)
    factors.forEach(problem => {
      const n = Number(Problem.questionText(problem).replace(/\D/g, ''))
      const count = Array.range(1, n).filter(d => n % d === 0).length
      expect(Entry.fields(problem)).toStrictEqual(
        Array.replicate('number', count),
      )
    })
  })

  test('numbers the labels of boxes of the same kind by their place', () => {
    const set = answering(
      [Problem.num(6)],
      Problem.numberSetAnswer([1, 2, 3, 6]),
    )
    const time = answering([Problem.num('09:05')], Problem.timeAnswer(12, 5))

    expect(Entry.labels(set)).toStrictEqual([
      'number 1',
      'number 2',
      'number 3',
      'number 4',
    ])
    expect(Entry.labels(time)).toStrictEqual(['hours', 'minutes'])
  })

  test('only lets valid characters into a box', () => {
    expect(Entry.mask('numerator', '1a2/ 3')).toBe('123')
    expect(Entry.mask('value', '1,234.5x.6')).toBe('1,234.56')
    expect(Entry.mask('value', '-12')).toBe('−12')
    expect(Entry.mask('value', '−12')).toBe('−12')
    expect(Entry.mask('value', '--1-2')).toBe('−12')
    expect(Entry.mask('value', '5-3')).toBe('53')
    expect(Entry.mask('x', '-3.5,')).toBe('−35')
    expect(Entry.mask('y', '4-')).toBe('4')
    expect(Entry.mask('hours', '1a:2')).toBe('12')
    expect(Entry.mask('minutes', '-0 5')).toBe('05')
    expect(Entry.mask('number', '1,2 a')).toBe('12')
  })

  const answering = (
    tokens: ReadonlyArray<Problem.Token>,
    answer: Problem.Answer,
  ): Problem.Problem => ({ tokens, answer })
  const sum = [Problem.frac(1, 2), Problem.op('+'), Problem.frac(3, 4)]

  test('joins boxes into an answer', () => {
    const mixed = answering(sum, fraction(5, 4, 'simplest'))
    const remainder = answering(
      [Problem.num(14), Problem.op('÷'), Problem.num(3)],
      Problem.Answer.Remainder({ quotient: 4, remainder: 2 }),
    )
    const decimal = answering(
      [Problem.num(40), Problem.op('+'), Problem.num(2)],
      Problem.Answer.Decimal({ value: '42' }),
    )

    expect(Entry.compose(mixed, ['1', '3', '4'])).toBe('1 3/4')
    expect(Entry.compose(mixed, ['', '3', '4'])).toBe('3/4')
    expect(Entry.compose(mixed, ['2', '', ''])).toBe('2')
    expect(Entry.compose(mixed, ['', '', ''])).toBe('')
    expect(Entry.compose(mixed, ['', '3', ''])).toBe('3/')
    expect(Entry.compose(remainder, ['5', '4'])).toBe('5 R4')
    expect(Entry.compose(remainder, ['5', ''])).toBe('5')
    expect(Entry.compose(decimal, [' 42 '])).toBe('42')
    expect(Entry.compose(decimal, ['−42'])).toBe('−42')

    const signed = answering(
      sum,
      Problem.fractionAnswer(Rational.make(-5, 4), 'simplest', 'Signed'),
    )
    expect(Entry.compose(signed, ['−', '1', '3', '4'])).toBe('-1 3/4')
    expect(Entry.compose(signed, ['−', '', '3', '4'])).toBe('-3/4')
    expect(Entry.compose(signed, ['', '', '3', '4'])).toBe('3/4')
    expect(Entry.compose(signed, ['−', '', '', ''])).toBe('-')
  })

  test('writes the boxes of a general layout out with its symbols', () => {
    const time = answering(
      [Problem.num('09:05'), Problem.op('+'), Problem.num('3 h')],
      Problem.timeAnswer(12, 5),
    )

    expect(Entry.compose(time, ['12', '05'])).toBe('12:05')
    expect(Entry.compose(time, [' 9 ', '5'])).toBe('9:5')
    expect(Entry.compose(time, ['12', ''])).toBe('12:')
    expect(Entry.compose(time, ['', ''])).toBe('')

    const set = answering(
      [Problem.num(6)],
      Problem.numberSetAnswer([1, 2, 3, 6]),
    )
    expect(Entry.compose(set, ['6', '1', '3', '2'])).toBe('6, 1, 3, 2')
    expect(
      Check.check(set.answer, Entry.compose(set, ['6', '1', '3', '2'])),
    ).toStrictEqual(Check.Verdict.Correct())
    expect(
      Check.check(set.answer, Entry.compose(set, ['6', '', '3', '2'])),
    ).toStrictEqual(Check.Verdict.Invalid({ hint: 'Fill in every box' }))
    const point = answering([Problem.num('(5, 7)')], Problem.pointAnswer(5, 7))
    expect(Entry.compose(point, ['−3', '4'])).toBe('(−3, 4)')
    expect(Entry.compose(point, ['−3', ''])).toBe('(−3, )')

    const ratio = answering([Problem.num('4 : 6')], Problem.ratioAnswer(2, 3))
    expect(Entry.compose(ratio, ['4', '6'])).toBe('4:6')
    expect(Entry.compose(ratio, ['4', ''])).toBe('4:')
    expect(Entry.compose(ratio, ['', ''])).toBe('')
  })
})
