import { Array, Effect } from 'effect'

import { int } from '../generator'
import { Answer, type Problem, prose } from '../problem'
import type { Topic } from '../topic'

const isPrime = (n: number): boolean =>
  n >= 2 &&
  Array.every(
    Array.makeBy(n - 2, index => index + 2),
    divisor => n % divisor !== 0,
  )

/** Asks whether a whole number from 2 up to `max` is prime. The answer is the
 *  one option that is ticked. */
const primeQuestion = (max: number) =>
  Effect.gen(function* () {
    const n = yield* int(2, max)
    const question: Problem = {
      tokens: prose`Is ${n} a prime number?`,
      answer: Answer.Choice({ value: isPrime(n) ? 'Yes' : 'No' }),
    }
    return question
  })

export const isItPrime: Topic = {
  id: 'is-it-prime',
  strand: 'Number',
  subStrand: 'Factors, multiples, primes, powers, roots',
  title: 'Is it prime?',
  sample: prose`Is ${37} a prime number?`,
  levels: [
    {
      description: 'Decide if a number to 50 is prime (e.g., 37 is prime)',
      generate: primeQuestion(50),
    },
    {
      description: 'Decide if a number to 100 is prime (e.g., 91 is not prime)',
      generate: primeQuestion(100),
    },
  ],
}

export const topics: ReadonlyArray<Topic> = [isItPrime]
