import { type Answer, kindOf } from './answer'
import { clean } from './answer-kind'
import { Verdict } from './verdict'

export { Verdict } from './verdict'

/** Marks what a student entered against the model answer. */
export const check = (answer: Answer, input: string): Verdict => {
  const text = clean(input)
  return text === '' ? Verdict.Empty() : kindOf(answer).check(text)
}
