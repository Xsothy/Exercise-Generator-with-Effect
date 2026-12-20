import { Array, Option } from 'effect'

import * as Problem from './problem'

export type WorkedSolution = Readonly<{
  hint: string
  steps: ReadonlyArray<string>
}>

const fallbackForAnswer = (problem: Problem.Problem): WorkedSolution => {
  const question = Problem.questionText(problem)
  const answer = Problem.answerText(problem.answer)

  return Problem.Answer.match<WorkedSolution>(problem.answer, {
    Decimal: () => {
      if (question.includes('%')) {
        return {
          hint: 'Convert the percentage to a decimal or fraction (divide by 100), then multiply.',
          steps: [
            `Work out the percentage part carefully from the given values.`,
            `Result: ${answer}`,
          ],
        }
      }
      if (question.includes('mean')) {
        return {
          hint: 'Add all the numbers together, then divide by how many numbers there are.',
          steps: [
            'Sum every value in the list, then divide by the count of values.',
            `Mean = ${answer}`,
          ],
        }
      }
      if (question.includes('median')) {
        return {
          hint: 'Sort the numbers from smallest to largest and find the middle value (or average the two middle values).',
          steps: [
            'Order all values from least to greatest and locate the centre.',
            `Median = ${answer}`,
          ],
        }
      }
      if (question.includes('mode')) {
        return {
          hint: 'Look for the value that appears most often in the list.',
          steps: [
            'Count how many times each number appears.',
            `Most frequent value (mode) = ${answer}`,
          ],
        }
      }
      if (question.includes('range')) {
        return {
          hint: 'Subtract the smallest number from the largest number.',
          steps: [
            'Find the largest and smallest values in the list and take their difference.',
            `Range = ${answer}`,
          ],
        }
      }
      if (
        question.includes('standard deviation') ||
        question.includes('variance')
      ) {
        return {
          hint: 'Find the mean first, square each distance from the mean, average the squares to get variance, then take the square root for standard deviation.',
          steps: [
            'Compute the mean, sum the squared deviations (x − mean)², and divide by n (or n − 1 for a sample).',
            `Result = ${answer}`,
          ],
        }
      }
      if (Array.some(problem.tokens, Problem.Token.guards.Table)) {
        return {
          hint: 'Substitute the x-value from that column into the rule to find the missing y-value.',
          steps: [
            'Apply the given rule to the column with the blank cell.',
            `Missing value = ${answer}`,
          ],
        }
      }
      if (Array.some(problem.tokens, Problem.Token.guards.Diagram)) {
        return {
          hint: 'First find the size of one interval between adjacent tick marks, then count from a labelled mark.',
          steps: [
            'Determine the step size between marks on the number line.',
            `Count along to the arrow: ${answer}`,
          ],
        }
      }
      if (Array.some(problem.tokens, Problem.Token.guards.Power)) {
        return {
          hint: 'Multiply the base by itself as many times as the exponent indicates.',
          steps: [`Evaluate the power: ${question} = ${answer}`],
        }
      }
      if (Array.some(problem.tokens, Problem.Token.guards.Root)) {
        return {
          hint: 'Ask what number raised to the root index gives the number under the radical sign.',
          steps: [`Evaluate the root: ${question} = ${answer}`],
        }
      }
      if (problem.tokens.length === 3) {
        const [left, mid, right] = problem.tokens
        if (left && mid && right && Problem.Token.guards.Op(mid)) {
          const sym = mid.symbol
          const verb =
            sym === '+'
              ? 'Add the two numbers carefully, aligning place values.'
              : sym === Problem.MINUS
                ? 'Subtract the second number from the first, watching signs and borrowing.'
                : sym === '×'
                  ? 'Multiply the two numbers (break into place values if helpful).'
                  : 'Divide the first number by the second; check by multiplying back.'
          return {
            hint: verb,
            steps: [`${question} = ${answer}`],
          }
        }
      }
      return {
        hint: 'Break the calculation into smaller steps and check your arithmetic.',
        steps: [`Final answer: ${answer}`],
      }
    },

    Rounded: ({ rounding }) => {
      const unitLabel =
        rounding.unit === 'DecimalPlaces'
          ? `decimal ${rounding.places === 1 ? 'place' : 'places'}`
          : `significant ${rounding.places === 1 ? 'figure' : 'figures'}`
      return {
        hint: `Compute the value accurately first, then round to ${rounding.places} ${unitLabel}.`,
        steps: [
          `Evaluate the exact value and inspect the next digit to decide whether to round up.`,
          `Rounded value: ${answer}`,
        ],
      }
    },

    Remainder: ({ quotient, remainder }) => ({
      hint: 'Find how many whole times the divisor fits, then subtract to find what is left over.',
      steps: [
        `Whole-number quotient = ${quotient}`,
        `Leftover remainder = ${remainder}`,
        `Result: ${quotient} R${remainder}`,
      ],
    }),

    Fraction: ({ form }) => {
      const formNote =
        form === 'mixed'
          ? 'Write your final answer as a mixed number (whole part + proper fraction).'
          : form === 'improper'
            ? 'Write your final answer as an improper fraction (numerator over denominator).'
            : 'Simplify the fraction by dividing numerator and denominator by their highest common factor.'
      return {
        hint: `Use a common denominator for adding/subtracting, or multiply across (invert and multiply for division). ${formNote}`,
        steps: [
          'Perform the fraction operation carefully.',
          `Final simplified form: ${answer}`,
        ],
      }
    },

    Comparison: () => ({
      hint: 'Compare both sides by converting to a common denominator or equivalent decimals.',
      steps: [
        'Compare the left-hand value with the right-hand value.',
        `Correct comparison symbol: ${answer}`,
      ],
    }),

    Choice: () => ({
      hint: 'Check whether the number has any divisors other than 1 and itself (test primes up to its square root).',
      steps: [
        'Test divisibility by small primes (2, 3, 5, 7, ...).',
        `Answer: ${answer}`,
      ],
    }),

    Ratio: ({ left, right, form }) => ({
      hint:
        form === 'simplest'
          ? 'Divide both parts of the ratio by their highest common factor (HCF).'
          : 'Scale both sides of the ratio by the same factor.',
      steps: [
        'Find the highest common factor of both parts and divide each part by it.',
        `Simplified ratio: ${left} : ${right}`,
      ],
    }),

    Boxes: ({ pieces }) => {
      const fields = Array.getSomes(
        Array.map(pieces, piece =>
          piece._tag === 'Box' ? Option.some(piece.field) : Option.none(),
        ),
      )
      if (Array.contains(fields, 'hours')) {
        return {
          hint: 'Add hours and minutes separately, remembering 60 minutes = 1 hour (and 24-hour clock wraps at 24:00).',
          steps: [
            'Combine minutes (carry 1 hour if 60 or more), then combine hours.',
            `Resulting time: ${answer}`,
          ],
        }
      }
      if (Array.contains(fields, 'number')) {
        return {
          hint: 'Test whole numbers starting from 1 in pairs (1 × n, 2 × ..., etc.) until the factors meet.',
          steps: [
            'List all whole numbers that divide evenly with no remainder.',
            `Factors in order: ${answer}`,
          ],
        }
      }
      if (Array.contains(fields, 'ineq')) {
        return {
          hint: 'Isolate x just like an equation, and flip the inequality sign if you multiply or divide by a negative number.',
          steps: [`Solution: ${answer}`],
        }
      }
      if (Array.contains(fields, 'x') && Array.contains(fields, 'y')) {
        if (Problem.isEquation(problem.tokens)) {
          return {
            hint: 'Eliminate one variable by adding or subtracting the equations, then substitute back.',
            steps: [`Solution: ${answer}`],
          }
        }
        return {
          hint: 'Average the two x-coordinates and average the two y-coordinates: ((x₁ + x₂)/2, (y₁ + y₂)/2).',
          steps: [
            'Add the x-values and divide by 2; add the y-values and divide by 2.',
            `Midpoint: ${answer}`,
          ],
        }
      }
      return {
        hint: 'Isolate the unknown step by step using inverse operations.',
        steps: [`Solution: ${answer}`],
      }
    },
  })
}

/** Returns a helpful hint and step-by-step worked solution for any problem,
 *  using the problem's own authored explanation when available. */
export const explainProblem = (problem: Problem.Problem): WorkedSolution => {
  const fallback = fallbackForAnswer(problem)
  return {
    hint: problem.hint ?? fallback.hint,
    steps:
      problem.steps !== undefined && problem.steps.length > 0
        ? problem.steps
        : fallback.steps,
  }
}
