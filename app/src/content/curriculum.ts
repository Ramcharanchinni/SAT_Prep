import type { Domain, Skill, Stage } from '../core/types';

// ---------------------------------------------------------------------------
// Stages: the gradual progression from 9th-grade foundations to 1500+.
// ---------------------------------------------------------------------------
export const STAGES: Stage[] = [
  { id: 1, name: 'Foundations', gradeBand: 'Grade 9', targetRange: [900, 1050], goal: 'Lock in the core arithmetic, algebra and reading habits every SAT question builds on.' },
  { id: 2, name: 'Building Blocks', gradeBand: 'Grade 9–10', targetRange: [1050, 1200], goal: 'Turn basics into tools: functions, expressions, grammar rules and text structure.' },
  { id: 3, name: 'Core SAT Skills', gradeBand: 'Grade 10', targetRange: [1200, 1350], goal: 'Master the highest-frequency SAT question types in Algebra, Advanced Math and Information & Ideas.' },
  { id: 4, name: 'Advanced', gradeBand: 'Grade 10–11', targetRange: [1350, 1450], goal: 'Handle multi-step, data-heavy and paired-passage questions under time pressure.' },
  { id: 5, name: 'Elite 1500+', gradeBand: 'Grade 11–12', targetRange: [1450, 1600], goal: 'Win the hardest second-module questions: nonlinear functions, circles and precision grammar.' },
];

// ---------------------------------------------------------------------------
// Domains with approximate digital-SAT weighting. Weight drives "Focus Now"
// priority: high-weight domains get more practice.
// ---------------------------------------------------------------------------
export const DOMAINS: Domain[] = [
  { id: 'algebra', section: 'math', name: 'Algebra', examWeight: 0.35, description: 'Linear equations, functions, inequalities and systems. About 13–15 questions.' },
  { id: 'advanced', section: 'math', name: 'Advanced Math', examWeight: 0.35, description: 'Equivalent expressions, quadratics, exponential and nonlinear functions. About 13–15 questions.' },
  { id: 'psda', section: 'math', name: 'Problem-Solving & Data Analysis', examWeight: 0.15, description: 'Ratios, percents, statistics, probability and data models. About 5–7 questions.' },
  { id: 'geometry', section: 'math', name: 'Geometry & Trigonometry', examWeight: 0.15, description: 'Area, volume, angles, triangles, trig and circles. About 5–7 questions.' },
  { id: 'craft', section: 'rw', name: 'Craft & Structure', examWeight: 0.28, description: 'Words in context, text structure and purpose, cross-text connections. About 13–15 questions.' },
  { id: 'info', section: 'rw', name: 'Information & Ideas', examWeight: 0.26, description: 'Central ideas, command of evidence and inferences. About 12–14 questions.' },
  { id: 'sec', section: 'rw', name: 'Standard English Conventions', examWeight: 0.26, description: 'Sentence boundaries, punctuation, agreement and verb form. About 11–15 questions.' },
  { id: 'expression', section: 'rw', name: 'Expression of Ideas', examWeight: 0.2, description: 'Transitions and rhetorical synthesis from notes. About 8–12 questions.' },
];

// ---------------------------------------------------------------------------
// Skills + lessons
// ---------------------------------------------------------------------------
export const SKILLS: Skill[] = [
  // ======================= STAGE 1 =======================
  {
    id: 'm-lin-eq', domainId: 'algebra', name: 'Linear Equations in One Variable', stage: 1, prerequisites: [],
    lesson: {
      overview: 'A linear equation has a variable raised only to the first power. Solving it means isolating the variable by doing the same operation to both sides. This is the single most reused skill on the SAT Math section.',
      keyIdeas: [
        'Whatever you do to one side, do to the other. That keeps the equation balanced.',
        'Undo operations in the reverse of the order they were done to x. In 2x + 3 = 11, x was multiplied by 2 and then 3 was added, so subtract 3 first and then divide by 2. In (x + 3)/2 = 5, 3 was added and then the result was divided by 2, so multiply by 2 first and then subtract 3.',
        'Distribute first if there are parentheses: 3(x − 2) = 3x − 6.',
        'If the variables cancel and you get a true statement (like 4 = 4), the equation has infinitely many solutions. If you get a false one (like 4 = 7), it has no solution.',
      ],
      strategy: [
        'Clear fractions by multiplying every term by the common denominator.',
        'Move all variable terms to one side and all constants to the other.',
        'Divide by the coefficient of the variable.',
        'Check: substitute your answer back into the original equation.',
      ],
      workedExample: {
        problem: 'Solve 5(x − 3) + 2 = 3x + 7.',
        steps: ['Distribute: 5x − 15 + 2 = 3x + 7 → 5x − 13 = 3x + 7.', 'Subtract 3x from both sides: 2x − 13 = 7.', 'Add 13: 2x = 20.', 'Divide by 2: x = 10.', 'Check: 5(7) + 2 = 37 and 3(10) + 7 = 37. ✔'],
        answer: 'x = 10',
      },
      traps: ['Forgetting to distribute the negative: −(x − 4) = −x + 4, not −x − 4.', 'Solving for x when the question asks for 2x + 1. Always reread what the question asks for.'],
      eliteTip: 'Hard questions ask "for what value of k does the equation have no solution?" Simplify both sides, then choose k so that the x-terms on the two sides match while the constants do not.',
    },
  },
  {
    id: 'm-ratios', domainId: 'psda', name: 'Ratios, Rates, Proportions & Percents', stage: 1, prerequisites: [],
    lesson: {
      overview: 'Ratios compare quantities, rates compare quantities with different units, and percents are ratios out of 100. These appear in word problems all over the test.',
      keyIdeas: [
        'Proportion: a/b = c/d. Cross-multiply to get ad = bc.',
        'Percent of: 30% of 80 = 0.30 × 80 = 24.',
        'Percent change = (new − old) / old × 100%.',
        'Increase by p%: multiply by (1 + p/100). Decrease by p%: multiply by (1 − p/100).',
        'Unit conversion: multiply by fractions equal to 1, such as (60 min / 1 hr).',
      ],
      strategy: ['Label units on every number.', 'Set up a proportion with matching units in the same position.', 'For successive percent changes, multiply the factors. Never add the percents.'],
      workedExample: {
        problem: 'A jacket costs $80. It is discounted 25%, and then 8% tax is added to the sale price. What is the final cost?',
        steps: ['Discount factor: 1 − 0.25 = 0.75 → 80 × 0.75 = $60.', 'Tax factor: 1 + 0.08 = 1.08 → 60 × 1.08 = $64.80.'],
        answer: '$64.80',
      },
      traps: ['A 20% increase followed by a 20% decrease is NOT the original value: 1.2 × 0.8 = 0.96.', 'Percent change divides by the ORIGINAL value, not the new one.'],
      eliteTip: 'For "what percent of A is B" questions, write B = (p/100)·A and solve for p. Writing the equation stops you from mixing up the two numbers.',
    },
  },
  {
    id: 'm-geo-basics', domainId: 'geometry', name: 'Lines, Angles & Triangles', stage: 1, prerequisites: [],
    lesson: {
      overview: 'Angle relationships and triangle facts unlock most SAT geometry figures. Learn the rules below and look for them in every diagram.',
      keyIdeas: [
        'Angles on a straight line sum to 180°. Vertical angles (the opposite angles where two lines cross) are equal.',
        'When a third line (a transversal) crosses two parallel lines: alternate interior angles are equal, and same-side interior angles sum to 180°.',
        'The interior angles of a triangle sum to 180°. An exterior angle equals the sum of the two interior angles that do not touch it.',
        'Isosceles triangle: equal sides are opposite equal angles.',
        'Similar triangles have equal angles and proportional sides.',
      ],
      strategy: ['Mark every angle you know directly on the figure.', 'Look for straight lines and triangles to write equations.', 'For similar triangles, match corresponding vertices before you set up a ratio.'],
      workedExample: {
        problem: 'In a triangle, one angle is 40° and the other two angles are equal. What is each of the equal angles?',
        steps: ['Let each equal angle be x.', '40 + x + x = 180 → 2x = 140.', 'x = 70.'],
        answer: '70°',
      },
      traps: ['Missing the note "Figure not drawn to scale". On the digital SAT, figures are drawn to scale unless that note appears. Either way, base your answer on the given facts, not on how the figure looks.', 'Mixing up corresponding sides in similar triangles.'],
      eliteTip: 'When two triangles share an angle (or have one pair of equal angles) and have a second pair of equal angles, they are similar (the angle-angle rule, AA). Use that to set up proportions quickly.',
    },
  },
  {
    id: 'rw-words', domainId: 'craft', name: 'Words in Context', stage: 1, prerequisites: [],
    lesson: {
      overview: 'You choose the word that best fits a blank, or the meaning of a word as it is used in the passage. The right answer matches the context, which is not always the most common definition.',
      keyIdeas: [
        'Context clues include contrast words (but, however, although), cause words (because, so) and restatements (that is, in other words).',
        'Predict your own word for the blank BEFORE you look at the choices.',
        'Decide whether the blank needs a positive, a negative or a neutral word. That often eliminates one or two choices.', 'For "most nearly mean" questions, a familiar word often has a less common sense ("arrest" meaning to stop, "plastic" meaning easily shaped). Put each choice into the sentence in place of the word and keep the one that leaves the sentence\'s meaning unchanged.',
      ],
      strategy: ['Cover the choices and read the full text.', 'Put your own simple word in the blank.', 'Pick the choice closest to your word, then reread the sentence with it in place.'],
      workedExample: {
        problem: 'Although the senator was usually ______, she spoke for nearly two hours at the rally. (A) verbose (B) taciturn (C) jovial (D) ambitious',
        steps: ['"Although" signals a contrast with speaking for two hours.', 'So she is usually quiet. Predicted word: "quiet".', '"Taciturn" means reserved, saying little.'],
        answer: '(B) taciturn',
      },
      traps: ['Choosing a word because it "sounds SAT-like" or advanced.', 'Choosing a word with the right topic but the wrong tone.'],
      eliteTip: 'Hard questions use second meanings of common words (e.g., "qualify" = limit, "check" = restrain). Always test the choice in the sentence.',
    },
  },
  {
    id: 'rw-central', domainId: 'info', name: 'Central Ideas & Details', stage: 1, prerequisites: [],
    lesson: {
      overview: 'Central-idea questions ask what the passage is mostly about. Detail questions ask what the passage directly states. Both reward precise, literal reading.',
      keyIdeas: [
        'The main idea covers the WHOLE passage, not just one sentence.',
        'Correct answers are usually paraphrases, not copied phrases.',
        'If the passage does not support an answer, eliminate it, however reasonable it sounds.', 'In a story or a poem the main idea is rarely stated. Ask what the character does, notices or leaves unsaid, and what changes between the first line and the last.',
      ],
      strategy: ['After reading, summarize the passage in about 10 words.', 'Eliminate choices that are too narrow (only one detail), too broad, or off-topic.', 'Prove your choice with a specific line.'],
      workedExample: {
        problem: 'A passage describes how urban bees, once thought rare, are thriving in rooftop gardens because cities have diverse flowers and fewer pesticides. Which choice best states the main idea?',
        steps: ['10-word summary: "City bees thrive due to flower diversity and fewer pesticides."', 'Eliminate "Pesticides harm bees" (too narrow) and "Cities are good for nature" (too broad).'],
        answer: 'Urban bees, once thought to be rare, are thriving because cities offer varied flowers and fewer pesticides.',
      },
      traps: ['Extreme words like "always", "never" and "proves" are usually wrong.', 'Picking a choice that is true in real life but not supported by the passage.'],
      eliteTip: 'The best answer often reflects the passage\'s TURN, such as "Although X was believed, research shows Y."',
    },
  },
  {
    id: 'rw-boundaries', domainId: 'sec', name: 'Sentence Boundaries & Punctuation', stage: 1, prerequisites: [],
    lesson: {
      overview: 'Boundary questions test how to join or separate clauses correctly. They make up a large share of the grammar questions on the SAT, and you can master them completely.',
      keyIdeas: [
        'Independent clause (IC) = subject + verb + complete thought.',
        'IC. IC   |   IC; IC   |   IC, and IC (comma + FANBOYS: for, and, nor, but, or, yet, so).',
        'A comma alone between two ICs is a comma splice. It is always wrong.',
        'A colon comes after a complete IC and introduces an explanation or a list.',
        'Words like "however" and "therefore" are not FANBOYS. When one of them begins a second independent clause, it needs a semicolon or a period before it and a comma after it ("IC; however, IC"). When it merely interrupts a single clause, it is set off by commas ("The results, however, were mixed"). When it ends the first clause, the semicolon comes after it ("IC, however; IC"). Decide which clause it belongs to by meaning.', 'In a list whose items already contain commas, semicolons separate the items: "Lima, Peru; Quito, Ecuador; and Bogotá, Colombia." This is the one case where the words between semicolons are not full clauses.',
      ],
      strategy: ['Find the punctuation point and ask: "Is the part before it an IC? Is the part after it an IC?"', 'Choose the punctuation that matches the pattern.', 'If a period and a semicolon appear as choices with the same words around them, they do the same job, so neither can be the answer, usually because one side is not a full clause. Choose between the other two choices.'],
      workedExample: {
        problem: 'The museum reopened in May ___ attendance doubled within a month. (A) , (B) ; (C) , while, (D) no punctuation',
        steps: ['"The museum reopened in May" is an IC.', '"attendance doubled within a month" is an IC.', 'IC + IC needs a period, a semicolon, or comma + FANBOYS (a colon or dash also works when the second clause explains the first). Of the choices here, only the semicolon works.'],
        answer: '(B) ;',
      },
      traps: ['Comma splices that look natural when you read them aloud.', 'Using a semicolon before a dependent clause (a group of words that cannot stand alone, such as "because attendance doubled").'],
      eliteTip: 'Dashes act like commas (in pairs) or like colons (one dash). Be consistent: if a nonessential phrase in the middle of a sentence opens with a dash, it must also close with a dash, not a comma.',
    },
  },

  // ======================= STAGE 2 =======================
  {
    id: 'm-lin-func', domainId: 'algebra', name: 'Linear Functions & Graphs', stage: 2, prerequisites: ['m-lin-eq'],
    lesson: {
      overview: 'A linear function has a constant rate of change. On the SAT you must move easily between equations, tables, graphs and real-world meaning.',
      keyIdeas: [
        'Slope-intercept form: y = mx + b, where m = slope (rate) and b = y-intercept (starting value).',
        'Slope = (y₂ − y₁)/(x₂ − x₁).',
        'Parallel lines have equal slopes. Perpendicular slopes are negative reciprocals (2 and −1/2).',
        'In context, the slope is the "per unit" amount and the intercept is the value when x = 0.', 'Standard form: Ax + By = C. When A and B are not 0, the slope is −A/B, the x-intercept is C/A and the y-intercept is C/B. In a word problem, A and B are the amounts per item and C is the total.',
      ],
      strategy: ['Pick two clean points to compute the slope.', 'Use one point to solve for b.', 'When interpreting, say it in a sentence: "Each additional ___ increases ___ by m."'],
      workedExample: {
        problem: 'A plumber charges a fixed fee plus an hourly rate. A 2-hour job costs $190 and a 5-hour job costs $385. Write the cost function.',
        steps: ['Slope = (385 − 190)/(5 − 2) = 195/3 = 65 dollars per hour.', '190 = 65(2) + b → b = 60.', 'C(h) = 65h + 60.'],
        answer: 'C(h) = 65h + 60',
      },
      traps: ['Reversing the slope: it is rise over run, the change in y divided by the change in x.', 'Reading the y-intercept from a graph whose axis does not start at 0.'],
      eliteTip: 'For f(x) = mx + b, f(a + 1) − f(a) = m, always. Use this to answer "how much does it increase" questions instantly.',
    },
  },
  {
    id: 'm-expressions', domainId: 'advanced', name: 'Equivalent Expressions & Exponents', stage: 2, prerequisites: ['m-lin-eq'],
    lesson: {
      overview: 'Advanced Math starts with rewriting expressions: expanding, factoring and applying exponent rules without making mistakes.',
      keyIdeas: [
        'Exponent rules (a, b ≠ 0): aᵐ·aⁿ = aᵐ⁺ⁿ, aᵐ/aⁿ = aᵐ⁻ⁿ, (aᵐ)ⁿ = aᵐⁿ, (ab)ⁿ = aⁿbⁿ, a⁰ = 1, a⁻ⁿ = 1/aⁿ, a^(1/n) = ⁿ√a (for even n, a must be ≥ 0). With fraction exponents, these rules are only guaranteed when a > 0.',
        'FOIL (First, Outer, Inner, Last): (a + b)(c + d) = ac + ad + bc + bd.',
        'Special products: (a + b)² = a² + 2ab + b², and a² − b² = (a − b)(a + b).',
        'Factor out the greatest common factor (GCF) first: 6x² + 9x = 3x(2x + 3).', 'Rational expressions work like fractions. To add or subtract, rewrite both over a common denominator. To simplify, factor the top and the bottom and cancel common FACTORS, never terms.',
      ],
      strategy: ['Expand everything, then combine like terms.', 'To check equivalence, plug the same number into both expressions. Use 3, not 0, 1 or 2, which can make different expressions agree by coincidence. A mismatch rules a choice out; if two choices still match, try a second number.', 'For "which is equivalent" questions with exponents, convert everything to the same base.'],
      workedExample: {
        problem: 'Which is equivalent to (2x³)² · x⁻¹?',
        steps: ['(2x³)² = 4x⁶.', '4x⁶ · x⁻¹ = 4x⁵.'],
        answer: '4x⁵',
      },
      traps: ['(a + b)² ≠ a² + b².', '(2x)³ = 8x³, not 2x³.'],
      eliteTip: 'Matching coefficients: if ax² + bx + c = 3x² − 5x + 2 is true for every value of x, then a = 3, b = −5 and c = 2.',
    },
  },
  {
    id: 'm-stats', domainId: 'psda', name: 'Mean, Median & Spread', stage: 2, prerequisites: ['m-ratios'],
    lesson: {
      overview: 'One-variable statistics questions ask you to compute or compare centers (mean, median) and spreads (range, standard deviation).',
      keyIdeas: [
        'Mean = sum ÷ count. So sum = mean × count, which is the key trick for "missing value" questions.',
        'Median = the middle value of the sorted list (the average of the two middle values if the count is even).',
        'Outliers pull the mean toward them. The median barely moves.',
        'Standard deviation measures spread around the mean: data clustered near the mean has a smaller SD.', 'From a frequency table, the mean is the sum of (value × how many times it occurs) divided by the total count. For the median, work out which position is the middle (with 25 values, the 13th; with 24 values, halfway between the 12th and 13th), then add up the frequencies row by row until you reach that position. The median is the value in that row, not simply the middle row of the table.', 'A box plot shows five numbers: minimum, first quartile, median, third quartile and maximum. The range is maximum − minimum, and the middle half of the data lies between the quartiles. A box plot does not show the mean.',
      ],
      strategy: ['Always sort the data before finding the median.', 'Use sum = mean × n for added or removed values.', 'For SD comparisons, ask: "Which set is more spread out from its center?"'],
      workedExample: {
        problem: 'The mean of 5 test scores is 82. After a sixth test, the mean is 84. What was the sixth score?',
        steps: ['Sum of 5 = 5 × 82 = 410.', 'Sum of 6 = 6 × 84 = 504.', 'Sixth score = 504 − 410 = 94.'],
        answer: '94',
      },
      traps: ['Forgetting to sort before finding the median.', 'Thinking standard deviation changes when you add the same constant to every value. It does not.'],
      eliteTip: 'Adding a constant to every value shifts the mean and median but leaves the SD and range unchanged. Multiplying every value by k multiplies the mean and median by k and multiplies the SD and range by |k|.',
    },
  },
  {
    id: 'm-area-volume', domainId: 'geometry', name: 'Area & Volume', stage: 2, prerequisites: ['m-geo-basics'],
    lesson: {
      overview: 'The SAT reference sheet gives you the formulas. Your job is to choose the right one and work with scale factors.',
      keyIdeas: [
        'Rectangle A = lw. Triangle A = ½bh. Circle A = πr², C = 2πr.',
        'Rectangular prism V = lwh. Cylinder V = πr²h. Sphere V = (4/3)πr³. Cone V = (1/3)πr²h.',
        'If lengths scale by k, areas scale by k² and volumes scale by k³.',
      ],
      strategy: ['Write the formula first, then substitute values.', 'Watch the units (cm vs. m).', 'For composite shapes, add or subtract simpler shapes.'],
      workedExample: {
        problem: 'A cylinder has radius 3 and height 10. What is its volume?',
        steps: ['V = πr²h = π(3²)(10) = 90π.'],
        answer: '90π ≈ 282.7',
      },
      traps: ['Using the diameter as the radius.', 'Doubling the volume when only the radius doubles. For a cylinder or cone with the same height, the volume becomes 4× (r is squared); for a sphere it becomes 8× (r is cubed).'],
      eliteTip: 'Scale-factor questions are fast points: if two similar solids have a volume ratio of 27:1, their length ratio is 3:1.',
    },
  },
  {
    id: 'rw-structure', domainId: 'craft', name: 'Text Structure & Purpose', stage: 2, prerequisites: ['rw-words'],
    lesson: {
      overview: 'These questions ask WHY the author wrote something, or what job a sentence does. Think about the author\'s purpose, not the topic.',
      keyIdeas: [
        'Common functions: introduce a claim, give an example, present a counterargument, explain a cause, describe a contrast.',
        'The answer\'s verb matters: "criticize", "describe", "challenge" and "illustrate" mean different things.',
        'An underlined sentence\'s function depends on the sentences around it.',
      ],
      strategy: ['Label each sentence\'s role in 2–3 words.', 'Check every part of each choice: one wrong word makes the whole choice wrong.', 'Prefer moderate verbs unless the text is strongly argumentative.'],
      workedExample: {
        problem: 'A passage states a common belief about octopuses, then presents a new study that contradicts it. What is the overall structure?',
        steps: ['Sentence roles: belief → new evidence → contradiction.'],
        answer: 'It presents a widely held view and then describes research that challenges it.',
      },
      traps: ['Choices that describe the topic correctly but the structure wrongly.', 'Verbs that are too strong (e.g., "refutes" when the text only "questions").'],
      eliteTip: 'Read the choice as two halves ("It does X, then Y"). Hard distractors get the first half right and the second half wrong.',
    },
  },
  {
    id: 'rw-form', domainId: 'sec', name: 'Agreement, Verb Tense & Form', stage: 2, prerequisites: ['rw-boundaries'],
    lesson: {
      overview: 'Form, Structure & Sense questions test whether verbs and pronouns agree with what they refer to, and whether verb tense fits the timeline.',
      keyIdeas: [
        'Subject–verb agreement: find the TRUE subject. Ignore prepositional phrases ("The box of apples IS…").',
        'Pronouns must match their antecedent (the noun they stand for) in number: "the company … its", not "their".',
        'Keep tense consistent with time clues ("in 1990", "currently", "by next year").',
        'Possessive: its (belongs to it) vs. it\'s (it is). Plural possessive: the students\' books.', 'Every sentence needs a main verb with a tense. An -ing form ("running") or a "to" form ("to run") cannot be the main verb by itself: "The river, running through the valley." is not a sentence.', 'Plural or possessive? No apostrophe for a simple plural (the scientists agree). Apostrophe + s for one owner (the scientist\'s notes). For several owners, write the plural first and then add the apostrophe: just an apostrophe if the plural ends in s (the scientists\' notes), apostrophe + s if it does not (the children\'s notes, the people\'s choice).',
      ],
      strategy: ['Cross out phrases between the subject and the verb.', 'Find the noun the pronoun replaces.', 'Look for time words in the sentence and in nearby sentences.'],
      workedExample: {
        problem: 'The collection of rare manuscripts ___ housed in the east wing. (A) are (B) is (C) were (D) have been',
        steps: ['Cross out "of rare manuscripts". The subject is "collection" (singular).', 'Singular present: "is".'],
        answer: '(B) is',
      },
      traps: ['Agreeing with the noun closest to the verb instead of the real subject.', 'Treating collective nouns (team, group, committee) as plural.'],
      eliteTip: 'One exception to "ignore the nearer noun": when the subject is joined by "or" or "nor" ("Neither A nor B", "Either A or B"), the verb agrees with B, the part closer to it. "Neither the coach nor the players ARE ready"; "Neither the players nor the coach IS ready."',
    },
  },
  {
    id: 'rw-transitions', domainId: 'expression', name: 'Transitions', stage: 2, prerequisites: ['rw-central'],
    lesson: {
      overview: 'Transition questions ask for the logical connector between two ideas. Identify the relationship first, and only then look at the words.',
      keyIdeas: [
        'Addition: moreover, furthermore, in addition. Comparison (the second idea is LIKE the first): similarly, likewise.',
        'Contrast: however, nevertheless, in contrast, still.',
        'Cause/effect: therefore, consequently, as a result, thus.',
        'Example: for instance, for example. Sequence: subsequently, then, finally.',
      ],
      strategy: ['Read the sentence BEFORE the blank and the sentence AFTER it.', 'Name the relationship: same direction, opposite direction, cause, or example.', 'Eliminate every choice in the wrong category.'],
      workedExample: {
        problem: 'The new battery charges twice as fast as older models. ___, it costs 40% less to produce. (A) However (B) For instance (C) Moreover (D) Consequently',
        steps: ['Both sentences are advantages, so they go in the same direction (addition).', '"Moreover" adds a point.'],
        answer: '(C) Moreover',
      },
      traps: ['Picking "However" just because the second sentence starts a new idea.', 'Picking "Consequently" when there is no cause-and-effect relationship.'],
      eliteTip: 'When two choices mean exactly the same thing (e.g., "For example" and "For instance"), neither can be the single correct answer, so eliminate both. Contrast words are not all alike, though: "however" marks a general contrast, "nevertheless" and "still" mean "in spite of that", "in contrast" compares two different things, and "instead" replaces one thing with another.',
    },
  },

  // ======================= STAGE 3 =======================
  {
    id: 'm-systems', domainId: 'algebra', name: 'Systems of Linear Equations', stage: 3, prerequisites: ['m-lin-func'],
    lesson: {
      overview: 'A system is two or more equations that are true at the same time. The solution is the point where the lines intersect.',
      keyIdeas: [
        'Substitution: solve one equation for a variable and plug it into the other.',
        'Elimination: add or subtract the equations to cancel a variable.',
        'One solution: different slopes. No solution: same slope, different intercept (parallel). Infinitely many: the same line.',
      ],
      strategy: ['If a variable already has coefficient 1, substitute.', 'If the coefficients line up, eliminate.', 'Check what the question asks for. If it is an expression such as x + y or 3x − y, adding or subtracting the equations sometimes gives it directly, with no need to find x and y separately.', 'The test\'s built-in graphing calculator can check a system: graph both equations and read where they cross. Use it to confirm an answer, and be ready to reason without it when the question has a constant such as k.'],
      workedExample: {
        problem: 'Solve: 2x + 3y = 12 and x − y = 1.',
        steps: ['From the second equation, x = y + 1.', '2(y + 1) + 3y = 12 → 5y + 2 = 12 → y = 2.', 'x = 3.'],
        answer: '(3, 2)',
      },
      traps: ['Arithmetic sign errors in elimination: subtract every term.', 'Stopping after finding one variable.'],
      eliteTip: 'For "no solution" with ax + 3y = 7 and 4x + 6y = 5: scale the first equation so its y-coefficient matches the second (2ax + 6y = 14), then make the x-coefficients equal: 2a = 4 → a = 2. Check the constants: 14 ≠ 5, so the lines are parallel and there is no solution. If the constants had matched too, there would be infinitely many solutions.',
    },
  },
  {
    id: 'm-inequalities', domainId: 'algebra', name: 'Linear Inequalities & Modeling', stage: 3, prerequisites: ['m-lin-func'],
    lesson: {
      overview: 'Inequalities model limits such as budgets, capacity and minimums. Solve them like equations, with one important exception.',
      keyIdeas: [
        'Multiplying or dividing by a negative number FLIPS the inequality sign.',
        '"At least" means ≥, "at most" / "no more than" means ≤.',
        'For a graphed inequality, a solid line means ≤ or ≥, and a dashed line means < or >.',
      ],
      strategy: ['Translate the words to symbols carefully.', 'Solve, then interpret the answer: you cannot buy 3.7 shirts, so round in the direction the context demands.', 'Test a point to check which region of a graph is shaded.'],
      workedExample: {
        problem: 'A phone plan costs $25 per month plus $0.10 per text. Maria has at most $40. What is the most texts she can send?',
        steps: ['25 + 0.10t ≤ 40.', '0.10t ≤ 15 → t ≤ 150.'],
        answer: '150 texts',
      },
      traps: ['Forgetting to flip the sign when dividing by a negative.', 'Rounding up when the context requires rounding down.'],
      eliteTip: 'For "which point satisfies the system", test the answer choices. Checking is often faster than solving.',
    },
  },
  {
    id: 'm-quadratics', domainId: 'advanced', name: 'Quadratic Equations & Functions', stage: 3, prerequisites: ['m-expressions'],
    lesson: {
      overview: 'Quadratics are the backbone of Advanced Math. You need to factor them, use the quadratic formula, and read key features from different forms.',
      keyIdeas: [
        'Standard form ax² + bx + c. Vertex form a(x − h)² + k has vertex (h, k). Factored form a(x − r)(x − s) has zeros r and s.',
        'Quadratic formula: x = [−b ± √(b² − 4ac)] / (2a).',
        'Discriminant D = b² − 4ac: D > 0 gives 2 real solutions, D = 0 gives exactly 1 real solution, D < 0 gives no real solutions.',
        'Sum of roots = −b/a. Product of roots = c/a.',
        'The x-coordinate of the vertex is −b/(2a).', 'A line and a parabola: set the two expressions for y equal and move everything to one side. The discriminant of that quadratic tells you how many points they share: two, one (the line just touches the parabola) or none.',
      ],
      strategy: ['Try factoring first. When a = 1, find two numbers that multiply to c and add to b; they go straight into the brackets: x² − 5x − 14 = (x − 7)(x + 2). When a is not 1, find two numbers that multiply to ac and add to b, use them to split the middle term, and factor in pairs: 2x² + 7x + 3 = 2x² + 6x + x + 3 = 2x(x + 3) + 1(x + 3) = (2x + 1)(x + 3).', 'If factoring fails, use the formula.', 'Choose the form that shows what the question asks for (vertex, zeros, or y-intercept).', 'On the test, graphing a quadratic in the built-in calculator shows its vertex and zeros (as decimals). When a question has an unknown constant, or wants an exact answer such as 3 + √5, be ready to reason with the discriminant or the vertex instead.'],
      workedExample: {
        problem: 'Solve x² − 5x − 14 = 0.',
        steps: ['Two numbers that multiply to −14 and add to −5: −7 and 2.', '(x − 7)(x + 2) = 0.', 'x = 7 or x = −2.'],
        answer: 'x = 7 or x = −2',
      },
      traps: ['Dividing both sides by x and losing the solution x = 0.', 'Getting the vertex sign wrong: (x − 3)² has its vertex at x = +3.'],
      eliteTip: 'For "exactly one solution" questions, set the discriminant equal to 0. For "no real solutions", set it below 0.',
    },
  },
  {
    id: 'm-probability', domainId: 'psda', name: 'Probability & Two-Way Tables', stage: 3, prerequisites: ['m-ratios'],
    lesson: {
      overview: 'SAT probability is mostly about reading tables correctly and picking the right "whole" for the denominator.',
      keyIdeas: [
        'P(event) = favorable outcomes ÷ total outcomes.',
        'Conditional: "given that" or "of those who…" restricts the denominator to that group.',
        'Independent events: P(A and B) = P(A)·P(B).',
      ],
      strategy: ['Underline the group the question restricts to. That group is your denominator.', 'Find the cell or row for the numerator.', 'Simplify only at the end.'],
      workedExample: {
        problem: 'Of 200 students, 120 play a sport. Of those, 45 also play an instrument. If a sport-playing student is chosen at random, what is the probability they play an instrument?',
        steps: ['Given they play a sport, the denominator is 120.', 'P = 45/120 = 3/8.'],
        answer: '3/8',
      },
      traps: ['Using the grand total (200) when the question restricts the group.', 'Confusing "A given B" with "B given A".'],
      eliteTip: 'Find the phrase that names the group being chosen from ("if a student who plays a sport is chosen…", "given that…", "of those who…"). That group is the denominator, wherever it appears in the question.',
    },
  },
  {
    id: 'rw-evidence', domainId: 'info', name: 'Command of Evidence', stage: 3, prerequisites: ['rw-central'],
    lesson: {
      overview: 'You choose the quotation or the data point that best supports, weakens or illustrates a claim. Match the claim exactly, not just its topic.',
      keyIdeas: [
        'Textual evidence: the correct quote proves EVERY part of the claim.',
        'Quantitative evidence: read the title, axes, units and legend before the choices.',
        'A data choice can be true according to the graph and still fail to support the claim.',
      ],
      strategy: ['Restate the claim in your own words and split it into its parts.', 'For each choice, ask: "Does this prove the claim, or is it just related?"', 'For graphs, verify every number in a choice against the figure.'],
      workedExample: {
        problem: 'Claim: "Species X tolerates cold better than Species Y." Which data supports this?',
        steps: ['Look for a comparison between X and Y at low temperatures.', 'Eliminate data that covers only one species or only warm temperatures.'],
        answer: 'At 2 °C, 80% of Species X survived compared with 30% of Species Y.',
      },
      traps: ['Accurate data that does not address the claim.', 'Quotes that support only half the claim.'],
      eliteTip: 'For "weaken" questions, look for evidence where the predicted pattern FAILS: the claimed cause is present, but the effect is missing.',
    },
  },
  {
    id: 'rw-inferences', domainId: 'info', name: 'Inferences', stage: 3, prerequisites: ['rw-central'],
    lesson: {
      overview: 'You complete the passage with the most logical conclusion. Inference here means the conclusion the text gives enough evidence for, not one that merely could be true. The right answer is often worded cautiously ("may", "suggests") because it claims no more than the text supports.',
      keyIdeas: [
        'The answer is the conclusion the text\'s logic forces.',
        'Track the argument: premise → premise → ______.',
        'Wrong answers go too far, reverse the logic, or bring in new ideas.',
      ],
      strategy: ['Summarize the argument so far.', 'Predict the conclusion before reading the choices.', 'Choose the most modest choice that is fully supported.'],
      workedExample: {
        problem: 'Plants in group A got fertilizer; group B did not. Both grew equally. Therefore, ______',
        steps: ['The fertilizer made no difference in growth.'],
        answer: 'the fertilizer did not affect growth under these conditions.',
      },
      traps: ['Conclusions that go beyond the scope (e.g., "fertilizer is useless for all plants").', 'Conclusions that reverse cause and effect.'],
      eliteTip: 'Words like "may", "suggests" and "under these conditions" often mark the right answer, because SAT inferences are cautious.',
    },
  },

  // ======================= STAGE 4 =======================
  {
    id: 'm-exponential', domainId: 'advanced', name: 'Exponential Growth & Decay', stage: 4, prerequisites: ['m-expressions', 'm-ratios'],
    lesson: {
      overview: 'Exponential models multiply by the same factor every period. Linear models add the same amount. Telling them apart is tested frequently.',
      keyIdeas: [
        'f(t) = a·bᵗ, where a = initial value and b = growth factor.',
        'Growth by r%: b = 1 + r/100. Decay by r%: b = 1 − r/100.',
        'Doubling every k years: a·2^(t/k). Halving: a·(1/2)^(t/k).',
        'Linear: the same DIFFERENCE each step. Exponential: the same RATIO each step.', 'Changing the time unit changes the exponent, not the starting value. A factor of b per year is a factor of b^(1/12) per month, so the model becomes a·b^(m/12) when m is in months.',
      ],
      strategy: ['Identify the initial amount and the factor per period.', 'Watch for changes of period (monthly vs. yearly).', 'For tables, check differences (linear) or ratios (exponential).'],
      workedExample: {
        problem: 'A town of 5,000 people grows 4% per year. Which expression gives the population after t years?',
        steps: ['a = 5000, b = 1.04.'],
        answer: '5000(1.04)ᵗ',
      },
      traps: ['Writing 0.04ᵗ instead of 1.04ᵗ.', 'Treating 4% growth over 3 years as 12%.'],
      eliteTip: 'Rewrite to compare periods: (1.21)^t = (1.1)^(2t). Growing 21% per year is the same as growing 10% every half year.',
    },
  },
  {
    id: 'm-right-tri', domainId: 'geometry', name: 'Right Triangles & Trigonometry', stage: 4, prerequisites: ['m-geo-basics'],
    lesson: {
      overview: 'Right-triangle questions use the Pythagorean theorem, special triangles and the three trig ratios (remembered as SOH-CAH-TOA).',
      keyIdeas: [
        'a² + b² = c², where a and b are the legs and c is the hypotenuse (the longest side, opposite the right angle). Common triples: 3-4-5, 5-12-13, 8-15-17 (and their multiples).',
        '45-45-90 sides: x, x, x√2. 30-60-90 sides: x opposite 30°, x√3 opposite 60°, 2x opposite 90°.',
        'sin = opposite/hypotenuse, cos = adjacent/hypotenuse, tan = opposite/adjacent.',
        'Complementary angles: sin(x°) = cos(90° − x°).',
      ],
      strategy: ['Label opposite, adjacent and hypotenuse relative to the given angle.', 'Look for triples before calculating.', 'Use sin(x) = cos(90 − x) for "which equals sin 30°" style questions.'],
      workedExample: {
        problem: 'In right triangle ABC with right angle C, sin A = 3/5. What is cos A?',
        steps: ['Opposite = 3 and hypotenuse = 5, so adjacent = 4 (a 3-4-5 triangle).', 'cos A = 4/5.'],
        answer: '4/5',
      },
      traps: ['Using the hypotenuse as a leg.', 'Labeling sides relative to the wrong angle.'],
      eliteTip: 'In a right triangle with the right angle at C, sin A = cos B, because the two acute angles add to 90°. Hard questions hide this identity.',
    },
  },
  {
    id: 'm-scatter', domainId: 'psda', name: 'Scatterplots, Models & Study Design', stage: 4, prerequisites: ['m-stats', 'm-lin-func'],
    lesson: {
      overview: 'You interpret lines of best fit, predict values and judge what conclusions a study design allows.',
      keyIdeas: [
        'The slope of the best-fit line is the predicted change in y per unit of x.',
        'Residual = actual − predicted.',
        'Random SAMPLING lets you generalize to the population. Random ASSIGNMENT lets you conclude cause and effect.',
        'Margin of error: a larger sample gives a smaller margin.',
      ],
      strategy: ['Read the axes and units first.', 'For predictions, plug the value into the line equation.', 'For conclusions, check how participants were chosen and how they were assigned.'],
      workedExample: {
        problem: 'A random sample of 1,000 voters in a city shows 54% support a measure (margin of error 3 percentage points). What is a reasonable conclusion?',
        steps: ['The interval is 51% to 57%.'],
        answer: 'It is plausible that the true support among all city voters is between 51% and 57%.',
      },
      traps: ['Claiming causation from an observational study.', 'Generalizing to a population that was not sampled.'],
      eliteTip: 'A random sample of one school\'s students can only generalize to THAT school, never to all teens.',
    },
  },
  {
    id: 'rw-cross-text', domainId: 'craft', name: 'Cross-Text Connections', stage: 4, prerequisites: ['rw-structure'],
    lesson: {
      overview: 'Two short texts discuss the same topic. You predict how one author would respond to the other.',
      keyIdeas: [
        'Find each author\'s main claim.',
        'Their relationship is usually agreement, disagreement, qualification ("yes, but…") or extension.',
        'The answer reflects the author\'s actual stance in the text, not a general view of the topic.',
      ],
      strategy: ['Summarize Text 1 in one line and Text 2 in one line.', 'Ask: "What would Author 2 say about Author 1\'s claim?"', 'Eliminate choices that are too extreme in either direction.'],
      workedExample: {
        problem: 'Text 1: Remote work boosts productivity. Text 2: Productivity gains from remote work fade without in-person collaboration. How would Author 2 respond to Text 1?',
        steps: ['Author 2 partially agrees but adds a limitation.'],
        answer: 'By arguing that the benefits Author 1 describes may be temporary without collaboration.',
      },
      traps: ['Choosing full disagreement when the author only qualifies the claim.', 'Answering from Text 1\'s perspective.'],
      eliteTip: 'Do not default to full disagreement. Many cross-text answers have the second author qualifying or complicating the first claim rather than rejecting it, so pick the choice whose strength matches the text.',
    },
  },
  {
    id: 'rw-synthesis', domainId: 'expression', name: 'Rhetorical Synthesis (Notes)', stage: 4, prerequisites: ['rw-transitions'],
    lesson: {
      overview: 'You are given bullet-point notes and a GOAL. Choose the sentence that uses the notes to accomplish exactly that goal.',
      keyIdeas: [
        'The goal in the question stem is everything, so read it first.',
        'Several choices will be accurate. Only one meets the goal.',
        'Goals like "emphasize a difference", "introduce to an unfamiliar audience" and "present a study\'s results" each require specific content.',
      ],
      strategy: ['Read the question (the goal) BEFORE the notes.', 'For each choice, ask: "Does it do the goal?" Accuracy alone is not enough.', 'You rarely need to read all the notes closely.'],
      workedExample: {
        problem: 'Goal: emphasize a DIFFERENCE between two painters. Choices compare their dates, styles, nationalities, etc.',
        steps: ['Eliminate choices that state similarities or describe only one painter.'],
        answer: 'The choice that contrasts the two painters (e.g., "While A used bold colors, B preferred muted tones").',
      },
      traps: ['Picking the most detailed choice.', 'Picking a choice that mentions only one of the two items being compared.'],
      eliteTip: 'For "unfamiliar audience" goals, the correct choice explains who or what something is (e.g., "Maya Lin, an American architect,…").',
    },
  },

  // ======================= STAGE 5 =======================
  {
    id: 'm-nonlinear', domainId: 'advanced', name: 'Nonlinear Functions & Transformations', stage: 5, prerequisites: ['m-quadratics'],
    lesson: {
      overview: 'Elite questions mix polynomials, radicals, rational expressions and function transformations. Pattern recognition beats brute force here.',
      keyIdeas: [
        'f(x) + k shifts the graph up by k. f(x − h) shifts it RIGHT by h. −f(x) reflects it over the x-axis.',
        'If p(a) = 0, then (x − a) is a factor of p(x) (Factor Theorem). The remainder of p(x) ÷ (x − a) is p(a).',
        'Radical and rational equations can produce extraneous solutions: values that come out of the algebra but do not make the original equation true. Always check.',
        'Composition: f(g(x)) means apply g first.', 'Absolute value: |x − a| = b (with b > 0) means x − a = b or x − a = −b, so there are two solutions. |x − a| = 0 has one solution, and |x − a| can never equal a negative number. The graph of y = |x − h| + k is a V with its corner at (h, k).', 'To solve an equation with a square root, isolate the root and square both sides. To solve one with x in a denominator, multiply through by the denominators. Then test every answer in the ORIGINAL equation: a value that makes a denominator zero, or makes a square root equal a negative number, is not a solution.',
      ],
      strategy: ['Translate the transformation into a shift of the key points.', 'For polynomial zeros, use factored forms.', 'Substitute your answers back to catch extraneous solutions.'],
      workedExample: {
        problem: 'p(x) = x³ − 4x² + x + 6. Given p(2) = 0, find all zeros.',
        steps: ['Since p(2) = 0, (x − 2) is a factor.', 'Divide: p(x) = (x − 2)(x² − 2x − 3) = (x − 2)(x − 3)(x + 1).', 'The zeros are 2, 3 and −1.'],
        answer: 'x = −1, 2, 3',
      },
      traps: ['Shifting the wrong way: f(x + 3) moves the graph LEFT.', 'Keeping an extraneous root from squaring both sides.'],
      eliteTip: 'For a graph shown, the number of x-intercepts equals the number of DISTINCT real zeros. A "bounce" off the axis means a repeated root: its factor appears an even number of times, as in (x − 2)².',
    },
  },
  {
    id: 'm-circles', domainId: 'geometry', name: 'Circles: Equations, Arcs & Radians', stage: 5, prerequisites: ['m-right-tri', 'm-area-volume'],
    lesson: {
      overview: 'Circle questions are among the hardest geometry items. They test the circle equation, arc length, sector area and radians.',
      keyIdeas: [
        'Equation: (x − h)² + (y − k)² = r², with center (h, k) and radius r.',
        'Complete the square to turn x² + y² + Dx + Ey + F = 0 into standard form.',
        'With θ in degrees: arc length = (θ/360)·2πr and sector area = (θ/360)·πr².',
        'Radians: 180° = π radians. Arc length = rθ when θ is in radians.',
        'A tangent line is perpendicular to the radius at the point of tangency.',
      ],
      strategy: ['Group the x terms and the y terms, then complete the square for each.', 'Convert degrees to radians with ×π/180.', 'Use the fraction of the circle (θ/360) for arcs and sectors.'],
      workedExample: {
        problem: 'Find the radius of x² + y² − 6x + 4y − 12 = 0.',
        steps: ['(x² − 6x + 9) + (y² + 4y + 4) = 12 + 9 + 4.', '(x − 3)² + (y + 2)² = 25.', 'r = 5.'],
        answer: 'r = 5',
      },
      traps: ['Forgetting to add the completing-the-square constants to BOTH sides.', 'Reporting r² as the radius.'],
      eliteTip: 'Central angle = arc measure. An inscribed angle is HALF the arc it intercepts.',
    },
  },
  {
    id: 'rw-punct-adv', domainId: 'sec', name: 'Advanced Punctuation & Modifiers', stage: 5, prerequisites: ['rw-boundaries', 'rw-form'],
    lesson: {
      overview: 'Top-score grammar questions test nonessential elements, matching punctuation, and dangling modifiers.',
      keyIdeas: [
        'Nonessential information is set off by matching punctuation: two commas, two dashes, or two parentheses.',
        'Essential (restrictive) information gets NO commas: "The author Toni Morrison wrote…"',
        'A modifying phrase at the start of a sentence must be followed immediately by the noun it describes.',
        'Never put a single comma between a subject and its verb.',
      ],
      strategy: ['Remove the phrase. If the sentence still works and keeps its meaning, the phrase is nonessential and needs punctuation on both sides.', 'For opening modifiers, ask "Who is doing the action?" That person or thing must come right after the comma.', 'Match the punctuation: if one side uses a dash, the other side does too.'],
      workedExample: {
        problem: 'Having studied the data for months, ______ (A) the conclusion was clear to the researchers. (B) the researchers reached a clear conclusion.',
        steps: ['Who studied the data? The researchers.', '"The researchers" must come right after the comma.'],
        answer: '(B)',
      },
      traps: ['Mixing a comma with a dash around the same phrase.', 'Adding commas around essential names.'],
      eliteTip: 'A title or job description before a name takes NO comma ("biologist Rachel Carson", "the biologist Rachel Carson"): the name is needed to say which biologist. A description placed after a name ("Rachel Carson, a biologist, wrote…") takes a comma on each side. The exception comes when the words before the name can only mean one person ("the book\'s author, Rachel Carson, …"; "her oldest sister, Maria, …"): the name is then extra information and is set off by commas. Test it by deleting the name: if the reader still knows exactly who is meant, use commas; if not, use none.',
    },
  },
];

export const skillById = new Map(SKILLS.map((s) => [s.id, s]));
export const domainById = new Map(DOMAINS.map((d) => [d.id, d]));
export const stageById = new Map(STAGES.map((s) => [s.id, s]));

export function skillsForStage(stage: number): Skill[] {
  return SKILLS.filter((s) => s.stage === stage);
}

export function sectionOfSkill(skillId: string) {
  const sk = skillById.get(skillId);
  return sk ? domainById.get(sk.domainId)!.section : undefined;
}
