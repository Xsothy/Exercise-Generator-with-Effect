import { Option, Record } from 'effect'

export type WorkedExample = Readonly<{
  prompt: string
  solution: string
}>

export type TopicGuide = Readonly<{
  /** Core concept for the exercise in one clear sentence. */
  summary: string
  /** Key rule, formula, or mental anchor for the exercise. */
  formula: string
  /** Ordered method to solve any question in this exercise. */
  steps: ReadonlyArray<string>
  /** Shortcuts, mental-math tricks, and common pitfalls to avoid. */
  tricks: ReadonlyArray<string>
  /** Compact worked mini-example demonstrating the method. */
  example: WorkedExample
}>

/** Curated guide, shortcuts, and worked mini-example for every ready exercise. */
export const topicGuides: Readonly<Record<string, TopicGuide>> = {
  'read-number-line': {
    summary:
      'Find the size of one gap between neighbouring tick marks, then count steps from a labelled number.',
    formula: 'Step size = (Difference between labels) ÷ (Number of gaps)',
    steps: [
      'Pick two adjacent labelled numbers and find the distance between them.',
      'Count the spaces (intervals), not the tick marks, between those two labels.',
      'Divide the distance by the number of spaces to get one tick’s value, then count to the arrow.',
    ],
    tricks: [
      'Always count gaps, never ticks — 4 gaps have 5 tick marks including both ends.',
      'If the arrow sits left of zero, count backwards into negative numbers.',
      'Double-check by counting on from the arrow to the next labelled number.',
    ],
    example: {
      prompt: 'Ticks split 0 to 10 into 5 equal gaps; arrow at the 3rd mark',
      solution: 'Each gap = 10 ÷ 5 = 2, so 3rd mark = 3 × 2 = 6',
    },
  },

  add: {
    summary:
      'Combine numbers by lining up place values (ones, tens, hundreds) or splitting into friendly chunks.',
    formula: 'a + b = b + a   (order does not change the sum)',
    steps: [
      'Start from the larger number so you have less to add on.',
      'Add place values from right to left (ones, then tens, then hundreds), carrying whenever a column reaches 10 or more.',
      'Estimate by rounding both numbers to check that your answer is in the right ballpark.',
    ],
    tricks: [
      'Make tens first: 48 + 37 → (48 + 2) + 35 = 50 + 35 = 85.',
      'Use compensation for numbers ending in 8 or 9: add 20 and subtract 1 instead of adding 19.',
      'Check by adding in reverse order or subtracting one addend from your sum.',
    ],
    example: {
      prompt: '67 + 28',
      solution: '67 + 30 − 2 = 97 − 2 = 95',
    },
  },

  subtract: {
    summary:
      'Find the difference between two numbers by borrowing across columns or counting up from the smaller number.',
    formula: 'a − b = c   ⇔   c + b = a',
    steps: [
      'Align place values vertically and subtract column by column from right to left.',
      'If the top digit is smaller than the bottom digit, borrow 1 from the next column to the left (adding 10 to the current column).',
      'Check your answer by adding it back to the number you subtracted.',
    ],
    tricks: [
      'Same-difference trick: add the same small amount to both numbers to avoid borrowing! 83 − 29 = 84 − 30 = 54.',
      'For numbers near 100 or 1000, count up in easy jumps instead of borrowing across zeros.',
      'Order matters in subtraction: never swap the two numbers.',
    ],
    example: {
      prompt: '104 − 47',
      solution: 'Add 3 to both: 107 − 50 = 57',
    },
  },

  multiply: {
    summary:
      'Break larger multiplications into place-value parts, multiply each part, and add the partial products.',
    formula: 'a × (b + c) = (a × b) + (a × c)',
    steps: [
      'Split multi-digit numbers into tens and ones (or use standard column multiplication).',
      'Multiply each digit carefully, remembering a placeholder zero when multiplying by the tens digit.',
      'Add the partial products and check the last digit matches the product of the ones digits.',
    ],
    tricks: [
      'Doubling & halving: 16 × 25 = 8 × 50 = 4 × 100 = 400.',
      'To multiply by 9, multiply by 10 and subtract the number once (9 × 14 = 140 − 14 = 126).',
      'To multiply by 5, multiply by 10 and halve it.',
    ],
    example: {
      prompt: '24 × 15',
      solution: 'Halve & double: 12 × 30 = 360',
    },
  },

  divide: {
    summary:
      'Find how many equal groups of the divisor fit into the dividend, and note any leftover remainder.',
    formula: 'Dividend = (Divisor × Quotient) + Remainder   (0 ≤ Remainder < Divisor)',
    steps: [
      'Work from left to right: see how many times the divisor fits into the leading digits.',
      'Multiply, subtract to find the leftover, and bring down the next digit.',
      'Verify your result by multiplying quotient × divisor and adding any remainder.',
    ],
    tricks: [
      'Chunking: subtract easy multiples of the divisor (like ×10, ×5, ×2) until what remains is smaller than the divisor.',
      'A remainder must always be strictly smaller than the divisor.',
      'Dividing both numbers by 2 or 10 first keeps the exact same quotient (for exact division).',
    ],
    example: {
      prompt: '154 ÷ 7',
      solution: '140 ÷ 7 = 20 and 14 ÷ 7 = 2, so 20 + 2 = 22',
    },
  },

  'add-subtract-word-problems': {
    summary:
      'Translate the story into a clear starting amount, a change, and a final total before calculating.',
    formula: 'Start ± Change = End   |   Whole = Part₁ + Part₂',
    steps: [
      'Read once for the story, then highlight the numbers and what the question actually asks for.',
      'Decide whether quantities are being combined (add) or compared / taken away (subtract).',
      'Re-read the question with your answer plugged in to make sure the size makes sense.',
    ],
    tricks: [
      'Sketch a quick bar model (one whole bar split into parts) whenever a problem says “more than” or “fewer than”.',
      'Watch out for two-step stories where you must add or subtract twice before reaching the final answer.',
      'Do not rely only on keywords — check whether the total should get bigger or smaller.',
    ],
    example: {
      prompt: 'Maya has 34 stickers and buys 19 more, then gives 12 away.',
      solution: '34 + 19 = 53, then 53 − 12 = 41 stickers',
    },
  },

  'order-of-operations': {
    summary:
      'Always evaluate operations in strict priority order: Brackets, Powers, Multiply/Divide (left to right), then Add/Subtract (left to right).',
    formula: 'BIDMAS / PEMDAS:  ( )  →  aⁿ  →  × ÷ (L→R)  →  + − (L→R)',
    steps: [
      'Simplify inside any brackets (parentheses) first — innermost brackets first if nested.',
      'Evaluate all powers and roots next.',
      'Do multiplication and division in one sweep from left to right, then addition and subtraction from left to right.',
    ],
    tricks: [
      'Multiplication does NOT beat division, and addition does NOT beat subtraction — when tied, always go left to right: 12 ÷ 3 × 2 = 8, not 2.',
      'Rewrite the expression line by line, replacing just one evaluated part each time to avoid slip-ups.',
      'A number right next to brackets means multiply: 3(4 + 2) = 3 × 6 = 18.',
    ],
    example: {
      prompt: '5 + 2 × (3² − 4)',
      solution: '3² = 9 → (9 − 4) = 5 → 2 × 5 = 10 → 5 + 10 = 15',
    },
  },

  'fraction-add': {
    summary:
      'Give both fractions the same denominator before adding the numerators, then simplify the result.',
    formula: 'a/c + b/c = (a + b)/c   |   a/b + c/d = (ad + bc)/(bd)',
    steps: [
      'Find the lowest common multiple (LCM) of the denominators.',
      'Convert each fraction by multiplying top and bottom by the same factor.',
      'Add the numerators, keep the common denominator, and simplify by the highest common factor.',
    ],
    tricks: [
      'Never add the denominators! 1/2 + 1/3 is 5/6, not 2/5.',
      'If one denominator divides the other (like 4 and 12), you only need to convert one fraction.',
      'For mixed numbers, add the whole parts and fraction parts separately, carrying 1 if the fraction becomes ≥ 1.',
    ],
    example: {
      prompt: '2/3 + 1/4',
      solution: '8/12 + 3/12 = 11/12',
    },
  },

  'fraction-subtract': {
    summary:
      'Match the denominators first, subtract the numerators while keeping the denominator, and simplify.',
    formula: 'a/c − b/c = (a − b)/c   |   a/b − c/d = (ad − bc)/(bd)',
    steps: [
      'Find the lowest common denominator (LCM of the two denominators).',
      'Rewrite each fraction as an equivalent fraction with that denominator.',
      'Subtract the second numerator from the first and reduce to simplest terms.',
    ],
    tricks: [
      'Check if the smaller denominator already divides the larger one to save work.',
      'When subtracting mixed numbers and the first fraction is too small, borrow 1 whole as d/d (e.g. 3 1/5 = 2 6/5).',
      'Simplify your final fraction by checking divisibility by 2, 3, and 5.',
    ],
    example: {
      prompt: '5/6 − 1/4',
      solution: '10/12 − 3/12 = 7/12',
    },
  },

  'fraction-multiply': {
    summary:
      'Multiply numerators together and denominators together — cross-cancelling common factors first makes the numbers tiny.',
    formula: '(a/b) × (c/d) = (a × c) / (b × d)',
    steps: [
      'Convert any whole number n to n/1 and any mixed number to an improper fraction.',
      'Look for any top number and bottom number that share a common factor and divide both by it (cross-cancel).',
      'Multiply straight across: top × top over bottom × bottom, then confirm it is fully simplified.',
    ],
    tricks: [
      'Cross-cancel BEFORE multiplying so you never have to simplify huge numbers at the end.',
      'You do NOT need a common denominator to multiply fractions.',
      'Multiplying by a proper fraction (less than 1) always makes the result smaller.',
    ],
    example: {
      prompt: '3/4 × 8/9',
      solution: 'Cancel 3 with 9 (→1, 3) and 8 with 4 (→2, 1) ⇒ 2/3',
    },
  },

  'fraction-divide': {
    summary:
      'Dividing by a fraction is the exact same as multiplying by its reciprocal (Keep, Change, Flip).',
    formula: '(a/b) ÷ (c/d) = (a/b) × (d/c)',
    steps: [
      'Convert any whole or mixed numbers into improper fractions first.',
      'Keep the first fraction, change ÷ to ×, and flip the second fraction upside down.',
      'Cross-cancel any common factors, multiply across, and simplify.',
    ],
    tricks: [
      'Always flip the SECOND fraction (the divisor), never the first.',
      'Do not cross-cancel until AFTER you have flipped the second fraction.',
      'Dividing by 1/2 doubles a number; dividing by 1/4 quadruples it — use this to sanity-check.',
    ],
    example: {
      prompt: '3/5 ÷ 9/10',
      solution: '3/5 × 10/9 → cancel to 1/1 × 2/3 = 2/3',
    },
  },

  'fraction-simplify': {
    summary:
      'Divide both numerator and denominator by their highest common factor (HCF) until they share no factor other than 1.',
    formula: '(a × k) / (b × k) = a / b',
    steps: [
      'Spot any common factor shared by both numerator and denominator.',
      'Divide top and bottom by that factor.',
      'Repeat until no whole number greater than 1 divides both top and bottom.',
    ],
    tricks: [
      'Quick divisibility tests: both even (÷2), digit sums divisible by 3 (÷3), both end in 0 or 5 (÷5), both end in 0 (÷10).',
      'You do not have to find the biggest factor in one leap — dividing in two small steps reaches the exact same answer.',
      'If the numerator and denominator differ by 1 (like 7/8), the fraction is already in simplest form.',
    ],
    example: {
      prompt: 'Simplify 24/36',
      solution: 'Divide top and bottom by 12 (or ÷6 then ÷2) ⇒ 2/3',
    },
  },

  'fraction-to-mixed': {
    summary:
      'Divide the numerator by the denominator: the quotient becomes the whole number and the remainder stays over the denominator.',
    formula: 'n / d = q  r/d   where  n = q × d + r',
    steps: [
      'Ask how many whole times the denominator fits into the numerator.',
      'Write that quotient as the whole-number part.',
      'Put the leftover remainder over the original denominator, and simplify the fraction part if needed.',
    ],
    tricks: [
      'The denominator never changes (unless you simplify the leftover fraction afterwards).',
      'Check by converting back: (whole × denominator) + remainder must equal the starting numerator.',
    ],
    example: {
      prompt: 'Write 17/5 as a mixed number',
      solution: '17 ÷ 5 = 3 remainder 2 ⇒ 3 2/5',
    },
  },

  'fraction-to-improper': {
    summary:
      'Multiply the whole number by the denominator, add the numerator, and place the total over the original denominator.',
    formula: 'w  a/b = (w × b + a) / b',
    steps: [
      'Multiply the whole number by the denominator to turn the wholes into fraction pieces.',
      'Add the existing numerator to get the new numerator.',
      'Keep the exact same denominator.',
    ],
    tricks: [
      'Picture the “MAD” loop clockwise from the bottom: Multiply (denominator × whole), Add (numerator), keep Denominator.',
      'Quick sanity check: an improper fraction’s numerator is always larger than its denominator.',
    ],
    example: {
      prompt: 'Write 4 2/3 as an improper fraction',
      solution: '(4 × 3 + 2) / 3 = 14/3',
    },
  },

  'fraction-compare': {
    summary:
      'Compare two fractions by giving them a common denominator, benchmarking against 1/2, or cross-multiplying.',
    formula: 'a/b > c/d   ⇔   a × d > c × b   (for positive denominators)',
    steps: [
      'Check if the numerators or denominators are already equal.',
      'Otherwise, cross-multiply upwards (a × d for the left, c × b for the right) or convert to a common denominator.',
      'Pick <, =, or > based on which side is larger.',
    ],
    tricks: [
      'Same numerator trick: the SMALLER denominator makes the BIGGER fraction (3/5 > 3/8 because fifths are larger slices than eighths).',
      'Benchmark against 1/2: compare whether each numerator is more or less than half its denominator.',
      'Cross-multiplication is instant: for 3/7 vs 4/9, compare 3×9 = 27 against 4×7 = 28 → 3/7 < 4/9.',
    ],
    example: {
      prompt: 'Compare 5/8 and 7/12',
      solution: '5 × 12 = 60 and 7 × 8 = 56, since 60 > 56 ⇒ 5/8 > 7/12',
    },
  },

  'percentage-of-quantity': {
    summary:
      'Build any percentage from easy chunks (10%, 5%, 1%) or multiply by the percentage as a decimal.',
    formula: 'p% of N = (p / 100) × N',
    steps: [
      'Break the percentage into friendly parts like 50%, 25%, 10%, 5%, and 1% — or write p% as a decimal (p ÷ 100).',
      'Calculate each chunk of the number.',
      'Add (or subtract) the chunks to get the exact percentage.',
    ],
    tricks: [
      '10% is just ÷ 10; 5% is half of 10%; 1% is ÷ 100; 25% is ÷ 4.',
      'Reversible trick: x% of y equals y% of x! For example, 16% of 25 = 25% of 16 = 4.',
      'For 90% or 95%, subtract 10% or 5% from the whole.',
    ],
    example: {
      prompt: '15% of 80',
      solution: '10% of 80 = 8, 5% of 80 = 4 → 8 + 4 = 12',
    },
  },

  'percentage-increase-decrease': {
    summary:
      'Find the percentage change and add it for an increase or subtract it for a decrease — or multiply directly by a multiplier.',
    formula: 'Increase: N × (1 + p/100)   |   Decrease: N × (1 − p/100)',
    steps: [
      'Work out p% of the starting amount.',
      'For an increase, add that amount to the original; for a decrease, subtract it from the original.',
      'Check the direction: an increase must finish larger than the start, and a decrease smaller.',
    ],
    tricks: [
      'Multiplier shortcut: +20% means ×1.20; −15% means ×0.85; +5% means ×1.05.',
      'A 50% increase followed by a 50% decrease does NOT return to the start (100 → 150 → 75).',
    ],
    example: {
      prompt: 'Decrease 60 by 20%',
      solution: '20% of 60 = 12 → 60 − 12 = 48 (or 60 × 0.8 = 48)',
    },
  },

  'integer-add-subtract': {
    summary:
      'Adding a negative moves left on the number line; subtracting a negative cancels out and moves right.',
    formula: 'a + (−b) = a − b   |   a − (−b) = a + b',
    steps: [
      'First rewrite double signs: + (−) becomes −, and − (−) becomes +.',
      'Picture starting at the first number on a number line: + moves right, − moves left.',
      'When adding two numbers with opposite signs, take the difference of their sizes and keep the sign of the larger magnitude.',
    ],
    tricks: [
      'Two like signs right next to each other make a plus: 5 − (−3) = 5 + 3 = 8.',
      'Think of temperature or money: −7 + 12 means starting 7° below zero and warming up 12° to +5°.',
      'Adding two negatives stays negative: add their sizes and put a minus sign in front.',
    ],
    example: {
      prompt: '−6 − (−11)',
      solution: '−6 + 11 = 5',
    },
  },

  'signed-fraction-add-subtract': {
    summary:
      'Simplify the signs first, find a common denominator, then combine the signed numerators.',
    formula: '−(a/c) + (b/c) = (−a + b)/c',
    steps: [
      'Resolve adjacent signs first: + (−) → − and − (−) → +.',
      'Convert both fractions to the lowest common denominator and keep each minus sign attached to its numerator.',
      'Combine the signed numerators, simplify the fraction, and place any final minus sign in front of the whole fraction.',
    ],
    tricks: [
      'Keep the denominator positive at all times — attach the negative sign to the numerator while calculating.',
      'Estimate whether the answer should be positive or negative by comparing which fraction is larger in size.',
    ],
    example: {
      prompt: '−1/2 + 3/4',
      solution: '−2/4 + 3/4 = (−2 + 3)/4 = 1/4',
    },
  },

  factors: {
    summary:
      'Test whole numbers starting from 1 and collect factor pairs until the pairs meet in the middle.',
    formula: 'a is a factor of n   ⇔   n ÷ a leaves remainder 0',
    steps: [
      'Start at 1 (1 and n are always factors) and test 2, 3, 4, … in order.',
      'Each time a number divides n cleanly, record BOTH that number and its partner n ÷ a.',
      'Stop as soon as your next test number passes √n (where the two sides of the pair meet).',
    ],
    tricks: [
      'Pairing guarantees you never miss a large factor — for 36: (1, 36), (2, 18), (3, 12), (4, 9), (6, 6).',
      'Only square numbers have an odd number of factors (because the middle pair repeats the same number).',
      'Use quick divisibility rules for 2, 3, 4, 5, and 9 to test candidates quickly.',
    ],
    example: {
      prompt: 'All factors of 18',
      solution: 'Pairs: (1, 18), (2, 9), (3, 6) ⇒ 1, 2, 3, 6, 9, 18',
    },
  },

  'is-it-prime': {
    summary:
      'A prime number has exactly two positive factors (1 and itself) — test divisibility only by primes up to its square root.',
    formula: 'Test primes p with p² ≤ n   (2, 3, 5, 7, 11, …)',
    steps: [
      'Check if n is even (only 2 is an even prime) or ends in 5 (only 5 is a prime ending in 5).',
      'Sum the digits to test divisibility by 3.',
      'Test remaining primes (7, 11, 13, …) up to √n; if none divide n, it is prime.',
    ],
    tricks: [
      'You never need to test composite numbers like 4, 6, or 9 — if 2 or 3 failed, their multiples fail too.',
      'Watch out for “fake primes” like 51 (= 3×17), 57 (= 3×19), 87 (= 3×29), and 91 (= 7×13)!',
      'Remember: 1 is NOT prime, and 2 is the only even prime.',
    ],
    example: {
      prompt: 'Is 91 prime?',
      solution: '91 ÷ 7 = 13, so 91 is NOT prime (it is composite).',
    },
  },

  'squares-cubes-roots': {
    summary:
      'Squares multiply a number by itself twice, cubes three times, and roots reverse that operation.',
    formula: 'a² = a × a,   a³ = a × a × a,   √(a²) = a,   ∛(a³) = a',
    steps: [
      'For powers, multiply the base by itself the number of times shown by the exponent.',
      'For square roots (√) or cube roots (∛), ask which whole number squared or cubed gives the number inside.',
      'Verify roots by squaring or cubing your answer back.',
    ],
    tricks: [
      'Last-digit clue for cubes: 1³→1, 2³→8, 3³→7, 4³→4, 5³→5, 6³→6, 7³→3, 8³→2, 9³→9 (every digit 0–9 is unique!).',
      'Memorize squares up to 15² (225) and cubes up to 10³ (1000) to spot roots on sight.',
      'A square never means “multiply by 2”: 5² is 25, not 10.',
    ],
    example: {
      prompt: 'Find ∛64 and 12²',
      solution: '4 × 4 × 4 = 64 ⇒ ∛64 = 4;  12 × 12 = 144',
    },
  },

  'square-roots-rounded': {
    summary:
      'Bracket the number between two neighbouring perfect squares, refine the decimals, then round to the required accuracy.',
    formula: 'a² < n < (a + 1)²   ⇒   a < √n < a + 1',
    steps: [
      'Find the two consecutive perfect squares that sandwich the number under the root.',
      'Estimate the decimal part by seeing how far the number sits between those two squares, and test by squaring.',
      'Inspect the digit right after your rounding position: 5 or more rounds up, 4 or less stays down.',
    ],
    tricks: [
      'Linear estimate trick: √(a² + d) ≈ a + d / (2a). For √50 = √(7² + 1) ≈ 7 + 1/14 ≈ 7.07!',
      'Check if your rounded answer squared is closer to n than the next tenth or hundredth up/down.',
      'Keep trailing zeros if required by decimal places, or count from the first non-zero digit for significant figures.',
    ],
    example: {
      prompt: '√20 to 1 decimal place',
      solution: '4² = 16, 5² = 25; 4.5² = 20.25, 4.45² = 19.8025 ⇒ √20 ≈ 4.5',
    },
  },

  'time-add-duration': {
    summary:
      'Add minutes first and carry every 60 minutes into 1 extra hour, then add hours on the 24-hour clock.',
    formula: '60 minutes = 1 hour   |   24:00 wraps to 00:00',
    steps: [
      'Add the minutes together; if the total is 60 or more, subtract 60 and carry +1 to the hours.',
      'Add the hours (including any carried hour).',
      'If the hours reach 24 or more, subtract 24 to wrap into the next day.',
    ],
    tricks: [
      'Bridge to the next full hour first: 14:45 + 35 min → (+15 min) 15:00 → (+20 min) 15:20.',
      'Never use base-10 carrying for time — 100 minutes is 1 hour 40 minutes, not 1 hour.',
      'Always write minutes with two digits (e.g. 09:05, not 9:5).',
    ],
    example: {
      prompt: '13:45 + 1 h 35 min',
      solution: '45 + 35 = 80 min = 1 h 20 min → 13 + 1 + 1 = 15 ⇒ 15:20',
    },
  },

  'area-and-perimeter': {
    summary:
      'Perimeter measures the total boundary length around a shape; area measures the flat space inside it.',
    formula: 'Rect: A = lw, P = 2(l + w)   |   Tri: A = ½bh   |   Trap: A = ½(a + b)h',
    steps: [
      'Check first whether the question asks for perimeter (add all outer sides) or area (multiply dimensions).',
      'For triangles and parallelograms, always use the perpendicular height (at 90° to the base), never a slanted side.',
      'Check that your units make sense (linear units for perimeter, square units for area).',
    ],
    tricks: [
      'Perimeter = “rim” (walk all the way around the fence); Area = “carpet” covering the floor.',
      'For a triangle, halve whichever of base or height is even BEFORE multiplying to keep arithmetic tiny.',
      'For a trapezium, average the two parallel sides first, then multiply by the perpendicular height.',
    ],
    example: {
      prompt: 'Triangle with base 10 cm and height 6 cm',
      solution: 'Area = ½ × 10 × 6 = 5 × 6 = 30 cm²',
    },
  },

  'angles-basic': {
    summary:
      'Use angle facts around a straight line (180°), a triangle (180°), or a full turn (360°) to find the missing angle.',
    formula: 'Straight line = 180°   |   Triangle = 180°   |   Full turn = 360°',
    steps: [
      'Identify the geometric rule shown in the diagram (straight line, triangle, right angle 90°, or full point 360°).',
      'Add together all the known angles in that group.',
      'Subtract their sum from 90°, 180°, or 360° to find the missing angle.',
    ],
    tricks: [
      'A little square in a corner always means a right angle (90°).',
      'In an isosceles triangle, the two angles opposite the equal sides are equal.',
      'Always add your final answer back to the given angles to verify the total is 180° or 360°.',
    ],
    example: {
      prompt: 'Triangle with angles 48° and 67°; find x',
      solution: '48° + 67° = 115° → x = 180° − 115° = 65°',
    },
  },

  pythagoras: {
    summary:
      'In any right-angled triangle, the square of the hypotenuse (longest side, opposite the 90° angle) equals the sum of the squares of the two shorter legs.',
    formula: 'a² + b² = c²   (c is always the hypotenuse opposite 90°)',
    steps: [
      'Label the side directly across from the right-angle square as c (the hypotenuse).',
      'If finding the hypotenuse c: square both legs, ADD them, then take the square root.',
      'If finding a shorter leg: square both known sides, SUBTRACT the smaller square from c², then take the square root.',
    ],
    tricks: [
      'Spot classic Pythagorean triples on sight: (3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25) — and their multiples like (6, 8, 10) or (9, 12, 15)!',
      'Sanity check: the hypotenuse must ALWAYS be the longest side; if your answer is shorter than a leg, you subtracted instead of adding.',
      'Do not forget the final square root step!',
    ],
    example: {
      prompt: 'Right triangle with legs 6 and 8; find hypotenuse c',
      solution: 'c² = 6² + 8² = 36 + 64 = 100 ⇒ c = √100 = 10',
    },
  },

  'evaluate-expressions': {
    summary:
      'Replace each letter with its given value (using brackets around negative numbers), then follow the order of operations.',
    formula: 'Substitute each variable → Apply BIDMAS / PEMDAS',
    steps: [
      'Rewrite the expression replacing every variable with its number inside parentheses.',
      'Remember that a number next to a letter means multiplication (e.g. 4x = 4 × x).',
      'Evaluate powers first, then multiplication/division, then addition/subtraction.',
    ],
    tricks: [
      'Always wrap negative substitutions in brackets: if x = −3, then x² = (−3)² = +9, and 2x = 2(−3) = −6.',
      'Watch −x² vs (−x)²: for x = 3, −x² = −9, whereas (−x)² = +9.',
    ],
    example: {
      prompt: 'Evaluate 3x² − 2x when x = 4',
      solution: '3(4²) − 2(4) = 3(16) − 8 = 48 − 8 = 40',
    },
  },

  'one-step-equations': {
    summary:
      'Undo the single operation acting on the unknown by doing the exact inverse operation to both sides.',
    formula: '+ ↔ −     |     × ↔ ÷',
    steps: [
      'Spot what is being done to x (added, subtracted, multiplied, or divided).',
      'Apply the opposite (inverse) operation to BOTH sides to isolate x.',
      'Plug your answer back into the original equation to confirm both sides match.',
    ],
    tricks: [
      'Keep the equation like a balanced scale: whatever you do to one side, do to the other.',
      'If x is being subtracted (like 15 − x = 9), add x to both sides or ask “15 minus what gives 9?”.',
    ],
    example: {
      prompt: '7x = 56',
      solution: 'Divide both sides by 7 ⇒ x = 56 ÷ 7 = 8',
    },
  },

  'two-step-equations': {
    summary:
      'Peel off operations in reverse order of BIDMAS: undo addition or subtraction first, then undo multiplication or division.',
    formula: 'ax + b = c   ⇒   ax = c − b   ⇒   x = (c − b) / a',
    steps: [
      'Move the standalone constant term first by adding or subtracting it on both sides.',
      'Divide (or multiply) both sides to remove the coefficient on x.',
      'Substitute your value of x back into the original equation to verify.',
    ],
    tricks: [
      'Think “wrapping a present in reverse”: if x was multiplied by 3 then had 5 added, undo +5 first, then ÷3.',
      'If brackets wrap the whole left side like 3(x + 4) = 27, dividing both sides by 3 first is often faster than expanding!',
      'Watch negative coefficients: if −2x = 10, divide both sides by −2 to get x = −5.',
    ],
    example: {
      prompt: '4x − 7 = 21',
      solution: 'Add 7: 4x = 28 → Divide by 4: x = 7',
    },
  },

  'simultaneous-equations': {
    summary:
      'Eliminate one variable by matching its coefficient in both equations and adding or subtracting the equations, then substitute back.',
    formula: 'Same signs → Subtract (SSS)   |   Different signs → Add (DSA)',
    steps: [
      'Pick x or y to eliminate. If its coefficients do not match yet, multiply one (or both) equations so they do.',
      'Add the two equations if the matching terms have opposite signs, or subtract if they have the same sign.',
      'Solve the resulting one-variable equation, substitute into the simpler original equation for the second variable, and check in BOTH equations.',
    ],
    tricks: [
      'Remember SSS / DSA: Same Signs Subtract, Different Signs Add.',
      'When subtracting an equation, apply the minus sign to EVERY term (especially negative constants).',
      'Always verify your (x, y) pair in the equation you did NOT use for substitution — that catches 100% of sign errors.',
    ],
    example: {
      prompt: 'x + y = 9 and x − y = 3',
      solution: 'Add equations: 2x = 12 ⇒ x = 6; then 6 + y = 9 ⇒ y = 3',
    },
  },

  'quadratic-equations': {
    summary:
      'Set the equation to zero, factorise into two brackets (x + p)(x + q) = 0, and set each bracket equal to zero.',
    formula: 'x² + bx + c = (x + p)(x + q) = 0   where  p + q = b  and  p × q = c',
    steps: [
      'Rearrange so all terms are on one side and 0 is on the other.',
      'Find two numbers p and q that multiply to c (or a·c) and add to b.',
      'Set each factor equal to 0 to read off both roots (or take ±√ if the form is x² = k).',
    ],
    tricks: [
      'Sign shortcut: if c is positive, both numbers share the sign of b; if c is negative, they have opposite signs and the bigger one takes the sign of b.',
      'Don’t forget to flip the sign when solving (x − 5) = 0 → x = +5!',
      'For x² − k² = 0 (difference of two squares), the roots are immediately +k and −k.',
    ],
    example: {
      prompt: 'x² − 5x + 6 = 0',
      solution: '(x − 2)(x − 3) = 0 ⇒ x = 2 or x = 3',
    },
  },

  'function-table': {
    summary:
      'Feed the x-value from the blank column into the function rule to compute y (or work backwards if x is the blank).',
    formula: 'Input x  →  [ Rule f(x) ]  →  Output y',
    steps: [
      'Read the function rule above the table and check it on one filled-in column to confirm how it works.',
      'Substitute the given x-value in the blank column into the rule to calculate the missing y.',
      'If x increases in equal steps, check whether y changes by a constant step (for linear rules) as a quick verification.',
    ],
    tricks: [
      'For linear rules y = mx + c, every +1 step in x always adds m to y — great for double-checking!',
      'Be careful when substituting x = 0 (the result is just the constant term) or negative x values.',
    ],
    example: {
      prompt: 'y = 3x + 2; find y when x = 5',
      solution: 'y = 3(5) + 2 = 15 + 2 = 17',
    },
  },

  'midpoint-segment': {
    summary:
      'The midpoint sits halfway between two points — average their x-coordinates and average their y-coordinates.',
    formula: 'M = ( (x₁ + x₂) / 2 ,  (y₁ + y₂) / 2 )',
    steps: [
      'Add the two x-coordinates together and divide by 2.',
      'Add the two y-coordinates together and divide by 2.',
      'Write the result as a coordinate pair (x, y).',
    ],
    tricks: [
      'Be careful not to subtract! Distance subtracts coordinates; Midpoint ADDS them and halves.',
      'Sanity check: each midpoint coordinate must lie strictly between the two endpoints’ coordinates.',
      'With negative coordinates, adding first carefully prevents sign slips: (−4 + 10)/2 = 3.',
    ],
    example: {
      prompt: 'Midpoint of (2, 7) and (8, −3)',
      solution: '((2 + 8)/2, (7 + (−3))/2) = (5, 2)',
    },
  },

  'ratio-simplify': {
    summary:
      'Divide every part of the ratio by their highest common factor (HCF) until the parts share no common factor other than 1.',
    formula: 'a : b = (a ÷ k) : (b ÷ k)   where k = HCF(a, b)',
    steps: [
      'Find a common factor shared by both numbers in the ratio.',
      'Divide both sides by that factor.',
      'Repeat until no whole number greater than 1 divides both parts.',
    ],
    tricks: [
      'Simplifying a ratio works just like simplifying a fraction, except you NEVER turn it into a mixed number and you keep both sides (e.g. 3 : 1, not just 3).',
      'Keep the original left-to-right order — 2 : 5 is not the same as 5 : 2.',
    ],
    example: {
      prompt: 'Simplify 18 : 24',
      solution: 'Divide both by 6 ⇒ 3 : 4',
    },
  },

  mean: {
    summary:
      'The mean is the fair-share average: add every number in the data set and divide by how many numbers there are.',
    formula: 'Mean = (Sum of all values) ÷ (Number of values)',
    steps: [
      'Add all the values together carefully (group pairs that make tens to avoid slips).',
      'Count how many values are in the list.',
      'Divide the total sum by the count.',
    ],
    tricks: [
      'Sanity check: the mean must ALWAYS sit somewhere between the smallest and largest numbers in the list.',
      'Guess-and-balance shortcut: guess a middle number, add up how far each value is above/below it, divide that net difference by the count, and adjust your guess.',
      'Don’t drop zeros from the count — 0 still counts as a data value!',
    ],
    example: {
      prompt: 'Mean of 4, 7, 9, 12',
      solution: '(4 + 7 + 9 + 12) ÷ 4 = 32 ÷ 4 = 8',
    },
  },

  'median-mode-range': {
    summary:
      'Always sort the numbers from smallest to largest first — then Median is the middle, Mode is most frequent, and Range is max minus min.',
    formula: 'Range = Max − Min   |   Median = middle sorted value',
    steps: [
      'Rewrite the data in ascending order (count the items afterwards so none go missing).',
      'Median: cross off ends in pairs until you hit the middle number (if two sit in the middle, average them).',
      'Mode: pick the value occurring most often. Range: subtract the smallest value from the largest.',
    ],
    tricks: [
      'Memory hooks: MOde = MOst often, MEdian = MIddle, RAnge = Reach Across (largest − smallest).',
      'Forgetting to sort first is the #1 mistake on median questions!',
      'Range measures spread, not an average — it can be smaller than every number in the list.',
    ],
    example: {
      prompt: 'Data: 8, 3, 5, 3, 11',
      solution: 'Sorted: 3, 3, 5, 8, 11 → Median = 5, Mode = 3, Range = 11 − 3 = 8',
    },
  },

  'standard-deviation': {
    summary:
      'Standard deviation measures how far data values spread out from their mean: find the mean, square each deviation, average those squares to get variance, then take the square root.',
    formula: 'σ = √( ∑(x − μ)² / n )   |   Sample: s = √( ∑(x − x̄)² / (n − 1) )',
    steps: [
      'Calculate the mean μ (sum of all values divided by n).',
      'Subtract the mean from each value to get the deviations (x − μ), and square each deviation so all terms are non-negative.',
      'Add the squared deviations and divide by n for population variance σ², or by (n − 1) for sample variance s².',
      'Take the square root of the variance to get the standard deviation, rounding only at the very last step.',
    ],
    tricks: [
      'Quick check before squaring: the signed deviations (x − μ) MUST always add up to 0!',
      'Adding or subtracting the same constant to every number shifts the mean but leaves standard deviation completely unchanged.',
      'Sample standard deviation s is always slightly larger than population σ because dividing by (n − 1) gives a bigger variance.',
    ],
    example: {
      prompt: 'Population σ of 7, 9, 10, 11, 13',
      solution: 'μ = 10 → deviations −3, −1, 0, 1, 3 → squares 9+1+0+1+9 = 20 → σ² = 20 ÷ 5 = 4 → σ = √4 = 2',
    },
  },

  'basic-probability': {
    summary:
      'Probability compares favourable outcomes to all equally likely outcomes, giving a fraction between 0 (impossible) and 1 (certain).',
    formula: 'P(A) = favourable / total   |   P(not A) = 1 − P(A)   |   P(A and B) = P(A) × P(B)',
    steps: [
      'Add all items to find the total number of equally likely outcomes.',
      'Write P(A) as (favourable count) / (total count) and divide top and bottom by their HCF to simplify.',
      'For “not A”, subtract P(A) from 1; for expected frequency multiply p × trials; for two independent draws multiply P(A) × P(B).',
    ],
    tricks: [
      'A probability can NEVER be greater than 1 or negative — if your fraction is top-heavy, re-check the total!',
      'Cancel common factors diagonally BEFORE multiplying independent probabilities to keep the arithmetic tiny.',
      'For expected frequency (a/b) × N, divide N by b first and then multiply by a.',
    ],
    example: {
      prompt: 'Bag with 4 red and 6 blue marbles: find P(red)',
      solution: 'Total = 4 + 6 = 10 → P(red) = 4/10 = 2/5',
    },
  },

  derivatives: {
    summary:
      'Differentiate polynomials term by term using the power rule, then substitute the given x-value.',
    formula: 'd/dx (a·xⁿ) = n·a·xⁿ⁻¹   |   d/dx (c) = 0',
    steps: [
      'For each term a·xⁿ, multiply the coefficient a by the power n, then reduce the power by 1.',
      'Drop any standalone constant term (its derivative is 0); a linear term b·x becomes just b.',
      'Substitute the given x-value into your derivative expression and evaluate carefully.',
    ],
    tricks: [
      'Chant “power down, power minus one” for every x term.',
      'Differentiate FIRST, substitute SECOND — if you substitute first you just get a constant whose derivative is 0.',
      'When evaluating at a negative x, wrap x in parentheses before raising to a power: (−2)² = +4, (−2)³ = −8.',
    ],
    example: {
      prompt: 'f(x) = 3x² − 4x + 7; find f′(2)',
      solution: 'f′(x) = 6x − 4 ⇒ f′(2) = 6(2) − 4 = 8',
    },
  },

  'definite-integrals': {
    summary:
      'Find the antiderivative term by term (reverse power rule), evaluate it at the top limit and bottom limit, then subtract.',
    formula: '∫ₐᵇ xⁿ dx = [ xⁿ⁺¹ / (n + 1) ]ₐᵇ = F(b) − F(a)',
    steps: [
      'Integrate each term: add 1 to the exponent and divide the coefficient by the new exponent (a constant c becomes c·x).',
      'Plug the upper limit b into the antiderivative F(x) to get F(b), and the lower limit a to get F(a).',
      'Subtract carefully: F(b) − F(a).',
    ],
    tricks: [
      'Differentiate your antiderivative F(x) mentally — it must give back the exact integrand!',
      'When the lower limit is 0 for a polynomial with no constant term, F(0) = 0 automatically, so the answer is just F(b).',
      'Always wrap F(a) in brackets when subtracting, especially when a is negative: F(b) − (F(a)).',
    ],
    example: {
      prompt: '∫₀³ (2x + 1) dx',
      solution: 'F(x) = x² + x ⇒ F(3) − F(0) = (9 + 3) − 0 = 12',
    },
  },
}

const fallbackGuide: TopicGuide = {
  summary:
    'Read the problem carefully, apply the core operation step by step, and double-check your final value.',
  formula: 'Plan → Compute → Check',
  steps: [
    'Identify what the question gives you and what it asks you to find.',
    'Break the calculation into clear intermediate steps.',
    'Estimate or plug your answer back in to verify it makes sense.',
  ],
  tricks: [
    'Watch signs, units, and rounding instructions carefully.',
    'Check arithmetic by reversing the operation where possible.',
  ],
  example: {
    prompt: 'Verify each step before submitting',
    solution: 'Clean intermediate steps prevent sign and slip errors.',
  },
}

/** Returns the tailored guide, tricks, and worked mini-example for a topic ID. */
export const guideForTopic = (topicId: string): TopicGuide =>
  Option.getOrElse(Record.get(topicGuides, topicId), () => fallbackGuide)

/** True when the topic has a dedicated authored guide (used by catalog tests). */
export const hasTopicGuide = (topicId: string): boolean =>
  Option.isSome(Record.get(topicGuides, topicId))
