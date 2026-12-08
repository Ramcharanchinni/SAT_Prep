// The mini diagnostic: all four sections of the paper-format SAT in miniature.
// Every passage and question here is original, written for this site in the style of the test.
import type { TestDef } from '../lib/types';

export const DIAGNOSTIC: TestDef = {
  id: 'mini-diagnostic-1',
  title: 'Mini Diagnostic',
  blurb: 'All four sections in miniature: one Reading passage, one Writing and Language passage and five Math questions.',
  sections: [
    {
      id: 'reading',
      title: 'Reading Test',
      minutes: 8,
      directions: 'The passage below is followed by a number of questions. After reading the passage, choose the best answer to each question based on what is stated or implied in the passage.',
      passage: {
        title: 'Questions 1–5 are based on the following passage.',
        intro: 'This passage is from an original short story written for this site. In 1911, Marguerite Vance arrives for her first day as an assistant in a small-town clock repair shop.',
        numbered: true,
        paragraphs: [
          'Marguerite had expected the shop to be loud. In her imagination, a room that held three hundred clocks ought to have clattered like a mill, each mechanism insisting on its own account of the hour. Instead, the place hummed. The ticking was so various and so constant that it dissolved, after a minute or two, into something closer to weather than to noise, and she found that she had to listen on purpose in order to hear it at all.',
          'Mr. Okafor did not look up when she entered. He was bent over a pocket watch no larger than a walnut, and he held his breath as he worked, the way a person does when threading a needle. She waited beside the door with her gloves in her hand. It occurred to her, standing there, that she had never before been in a room where she was so thoroughly beside the point.',
          '“You are the niece,” he said at last, still not looking up.',
          '“I am Miss Vance,” she said. “My aunt wrote to you.”',
          '“She wrote that you were quick.” He set down a tool as fine as an eyelash. “Quick is not a virtue in this trade. Quick breaks things.”',
          'Marguerite, who had been praised for quickness all her life and had come to regard it as the truest thing about herself, felt the remark land like a small stone. She had finished her schooling a year ahead of the other girls. She could total a column of figures while the grocer was still reaching for his pencil. Now this man, whom she had known for less than a minute, proposed to treat her chief distinction as a defect.',
          '“Then I shall learn to be slow,” she said, more sharply than she intended.',
          'For the first time he raised his head. His expression was not unkind; it was the look of someone revising an estimate. “No,” he said. “You will learn to be exact. That is different, and it takes longer.”',
          'He gave her, that first morning, a brass alarm clock with a dented case and told her to take it apart and lay out every piece in the order she removed it. She worked with a confidence that lasted exactly as long as the first six screws. After that the clock seemed to multiply under her hands. Wheels she had not noticed slid free from behind other wheels; a spring leapt from its housing and vanished beneath the bench. By noon the cloth before her was a scatter of parts that corresponded to no order she could reconstruct, and the clock, which had at least been whole when she received it, was now thoroughly, expertly ruined.',
          'She expected a reprimand. What she received was a second clock, identical to the first, dented in nearly the same place.',
          '“Again,” said Mr. Okafor. “This time, before you remove anything, look until you can say what it is for.”',
          'It took her the entire afternoon to remove four pieces. She understood, by the time the lamps were lit, that this had been the faster way.',
        ],
      },
      questions: [
        {
          id: 'r1', kind: 'choice',
          prompt: 'As used in {{lines:account}}, “account” most nearly means',
          refs: { account: 'its own account of the hour' },
          choices: ['version.', 'invoice.', 'importance.', 'customer.'],
          answer: 0,
          explanation: [
            'Go back to {{lines:account}}. Each clock is “insisting on its own account of the hour”: every clock is telling the time in its own way.',
            'Put each choice in place of “account”. “Its own version of the hour” keeps that meaning.',
            'An “invoice” is a bill and a “customer” is a person, which are other senses of “account” that do not fit a clock telling the time. “Importance” does not fit either: a clock does not insist on the importance of the hour.',
          ],
        },
        {
          id: 'r2', kind: 'choice',
          prompt: 'The description of Mr. Okafor in {{lines:needle}} mainly serves to',
          refs: { needle: 'He was bent over a pocket watch no larger than a walnut, and he held his breath as he worked, the way a person does when threading a needle.' },
          choices: [
            'suggest that he is nervous about meeting his new assistant.',
            'emphasize the delicacy and concentration that his work demands.',
            'indicate that he is in poor health.',
            'show that he resents being interrupted.',
          ],
          answer: 1,
          explanation: [
            'Reread {{lines:needle}}. The watch is tiny (“no larger than a walnut”), he holds his breath, and the work is compared to threading a needle.',
            'All three details point the same way: the work is very fine, and it takes his full attention.',
            'Nothing in these lines mentions his feelings about Marguerite, his health or any annoyance. Those ideas have to be added by the reader, so they are not what the description “mainly serves” to do.',
          ],
        },
        {
          id: 'r3', kind: 'choice',
          prompt: 'In {{lines:stone}}, the comparison to “a small stone” mainly conveys that Mr. Okafor’s remark',
          refs: { stone: 'felt the remark land like a small stone' },
          choices: [
            'was meant as a deliberate insult.',
            'was spoken too quietly to be heard clearly.',
            'stung because it challenged the way Marguerite saw herself.',
            'struck Marguerite as amusing.',
          ],
          answer: 2,
          explanation: [
            'Read the whole sentence around {{lines:stone}}. Marguerite “had come to regard” quickness “as the truest thing about herself”.',
            'Mr. Okafor has just said that quickness is “not a virtue”. A stone that lands on you hurts a little: the remark stings, and it stings because it is aimed at what she values most in herself.',
            'The passage later says his expression was “not unkind”, so “a deliberate insult” goes too far. Nothing suggests she could not hear him or that she found it funny.',
          ],
        },
        {
          id: 'r4', kind: 'choice',
          prompt: 'Which choice provides the best evidence that Mr. Okafor begins to take Marguerite more seriously after she answers him?',
          refs: {
            niece: '“You are the niece,” he said at last, still not looking up.',
            quick: '“Quick is not a virtue in this trade. Quick breaks things.”',
            estimate: 'For the first time he raised his head. His expression was not unkind; it was the look of someone revising an estimate.',
            second: 'What she received was a second clock, identical to the first, dented in nearly the same place.',
          },
          choices: [
            '{{Lines:niece}} (“You are . . . looking up”)',
            '{{Lines:quick}} (“Quick is . . . things”)',
            '{{Lines:estimate}} (“For the . . . estimate”)',
            '{{Lines:second}} (“What she . . . place”)',
          ],
          answer: 2,
          explanation: [
            'The question asks for a change in Mr. Okafor that comes after Marguerite speaks up. Find where she answers him: “Then I shall learn to be slow.”',
            'The very next lines, {{lines:estimate}}, say that “for the first time he raised his head” and that he looked like “someone revising an estimate”. To revise an estimate is to change your first opinion, here his opinion of her.',
            'In {{lines:niece}} and {{lines:quick}} he has not yet looked at her at all, so they show the opposite. {{Lines:second}} describe what he does after she fails, which is about his teaching, not about a change in how he sees her.',
          ],
        },
        {
          id: 'r5', kind: 'choice',
          prompt: 'The last sentence of the passage ({{lines:faster}}) suggests that Marguerite has come to believe that',
          refs: { faster: 'She understood, by the time the lamps were lit, that this had been the faster way.' },
          choices: [
            'she is not suited to the trade.',
            'careful attention at the start saves time in the end.',
            'Mr. Okafor’s methods are needlessly slow.',
            'she should have asked for an easier task.',
          ],
          answer: 1,
          explanation: [
            'Compare her two attempts. In the morning she works fast and ruins the clock, so the morning produces nothing. In the afternoon she removes only four pieces, but she understands each one.',
            'She calls the slow afternoon “the faster way”. Slow, careful work got her further than hurrying did.',
            'That matches “careful attention at the start saves time in the end”. The other choices say she gives up, blames his methods or wants less work, and the sentence says none of those things.',
          ],
        },
      ],
    },
    {
      id: 'writing',
      title: 'Writing and Language Test',
      minutes: 5,
      directions: 'Each question asks about an underlined portion of the passage. Choose the answer that makes the passage follow the conventions of standard written English and express its ideas most effectively. Choose “NO CHANGE” to leave the portion as it is.',
      passage: {
        title: 'Questions 1–5 are based on the following passage.',
        intro: 'A Library You Can Plant',
        numbered: false,
        paragraphs: [
          'Most public libraries lend books, films, and music. A growing number now lend something less expected: seeds. In a seed library, patrons “borrow” packets of vegetable, herb, and flower seeds in the spring, grow the plants at home, and [[1|returns]] seeds saved from the harvest in the fall.',
          'The idea is older than it [[2|sounds, farmers]] have exchanged seeds with their neighbors for thousands of years. What is new is the setting. The first collection housed in a public library in the United States opened in 2000, and within two decades there were several hundred.',
          'Supporters point to practical benefits. Seeds saved from plants that thrived in a particular town are, over many seasons, better suited to [[3|it’s]] soil and climate than seeds shipped from far away. [[4|However,]] a packet from the library costs nothing, which matters to families for whom a garden is a way to stretch a grocery budget.',
          'Seed libraries also face a real obstacle: they depend on borrowers who know how to save seeds properly. Seeds collected too early may not sprout, and some crops, such as squash, cross-pollinate so readily that the next generation can be [[5|a surprise that no one expected]]. For this reason, many libraries now pair their seed drawers with free workshops on harvesting, drying, and labeling.',
          'The workshops have had an effect that organizers did not plan for. People who arrive to learn about drying bean pods stay to trade advice about soil, pests, and recipes. A drawer of envelopes, it turns out, can do what a shelf of gardening books cannot: give neighbors a reason to talk to one another.',
        ],
      },
      questions: [
        {
          id: 'w1', kind: 'choice',
          prompt: 'Which choice is best for underlined portion 1?',
          choices: ['NO CHANGE', 'return', 'returning', 'have returned'],
          answer: 1,
          explanation: [
            'Find the subject and every verb that goes with it. The patrons do three things: they “borrow” packets, “grow” the plants, and bring seeds back.',
            'Verbs in a list must have the same form. “Borrow” and “grow” are plain present-tense verbs for a plural subject, so the third must be “return”.',
            '“Returns” would need a singular subject, “returning” is not a complete verb here, and “have returned” changes the tense in the middle of the list.',
          ],
        },
        {
          id: 'w2', kind: 'choice',
          prompt: 'Which choice is best for underlined portion 2?',
          choices: ['NO CHANGE', 'sounds farmers', 'sounds; farmers', 'sounds and, farmers'],
          answer: 2,
          explanation: [
            'Read each side of the underlined portion as its own sentence. “The idea is older than it sounds” is complete. “Farmers have exchanged seeds with their neighbors for thousands of years” is complete too.',
            'Two complete sentences cannot be joined by a comma alone (a comma splice) or by nothing at all (a run-on).',
            'A semicolon correctly joins two complete, closely related sentences. “And,” puts the comma on the wrong side of the conjunction.',
          ],
        },
        {
          id: 'w3', kind: 'choice',
          prompt: 'Which choice is best for underlined portion 3?',
          choices: ['NO CHANGE', 'its', 'its’', 'their'],
          answer: 1,
          explanation: [
            'Ask whose soil and climate is meant. It is the soil and climate of “a particular town”, which is singular.',
            'The possessive form for a singular thing is “its”, with no apostrophe.',
            '“It’s” always means “it is”, and “it is soil” makes no sense here. “Its’” is not a word. “Their” is plural and would not agree with “town”.',
          ],
        },
        {
          id: 'w4', kind: 'choice',
          prompt: 'Which choice provides the most logical transition from the previous sentence?',
          choices: ['NO CHANGE', 'In addition,', 'For example,', 'Nevertheless,'],
          answer: 1,
          explanation: [
            'Decide how the two sentences are related before looking at the choices. The paragraph promises “practical benefits”. The previous sentence gives one: locally saved seeds suit local conditions. This sentence gives another: the seeds are free.',
            'A second benefit is an addition, so “In addition,” is the logical link.',
            '“However,” and “Nevertheless,” signal a contrast, but free seeds do not contrast with well-suited seeds. “For example,” would make cost an example of suitability, which it is not.',
          ],
        },
        {
          id: 'w5', kind: 'choice',
          prompt: 'Which choice is best for underlined portion 5?',
          choices: ['NO CHANGE', 'an unexpected surprise that is startling', 'a surprise', 'surprising in a way that was not anticipated'],
          answer: 2,
          explanation: [
            'Look for words that repeat an idea already given. A surprise is, by definition, something no one expected.',
            '“A surprise that no one expected”, “an unexpected surprise that is startling” and “surprising in a way that was not anticipated” all say the same thing twice or three times.',
            'When every choice is grammatical and means the same, the shortest one that keeps the meaning is best: “a surprise”.',
          ],
        },
      ],
    },
    {
      id: 'math-nc',
      title: 'Math Test – No Calculator',
      minutes: 5,
      calculator: 'none',
      directions: 'Solve each problem and choose the best answer. The use of a calculator is not permitted in this section.',
      questions: [
        {
          id: 'm1', kind: 'choice',
          prompt: 'If \\(3x - 7 = 2(x + 4)\\), what is the value of \\(x\\)?',
          choices: ['\\(1\\)', '\\(5\\)', '\\(11\\)', '\\(15\\)'],
          answer: 3,
          explanation: [
            'Distribute on the right side: \\(3x - 7 = 2x + 8\\).',
            'Subtract \\(2x\\) from both sides: \\(x - 7 = 8\\).',
            'Add \\(7\\) to both sides: \\(x = 15\\).',
            'Check: \\(3(15) - 7 = 38\\) and \\(2(15 + 4) = 38\\).',
          ],
        },
        {
          id: 'm2', kind: 'choice',
          prompt: 'Which of the following is equivalent to \\(\\dfrac{x^2 - 9}{x + 3}\\) for all \\(x \\neq -3\\)?',
          choices: ['\\(x - 3\\)', '\\(x + 3\\)', '\\(x - 6\\)', '\\(x^2 - 3\\)'],
          answer: 0,
          explanation: [
            'The numerator is a difference of two squares: \\(x^2 - 9 = (x - 3)(x + 3)\\).',
            'Rewrite the fraction: \\(\\dfrac{(x - 3)(x + 3)}{x + 3}\\).',
            'Because \\(x \\neq -3\\), the factor \\(x + 3\\) is not zero and can be cancelled, leaving \\(x - 3\\).',
          ],
        },
        {
          id: 'm3', kind: 'choice',
          prompt: 'The function \\(f\\) is defined by \\(f(x) = 2x^2 - 8x + 5\\). What is the minimum value of \\(f\\)?',
          choices: ['\\(-11\\)', '\\(-3\\)', '\\(2\\)', '\\(5\\)'],
          answer: 1,
          explanation: [
            'The graph is a parabola that opens upward, because the coefficient of \\(x^2\\) is positive. Its lowest point is the vertex.',
            'The vertex is at \\(x = -\\dfrac{b}{2a} = -\\dfrac{-8}{2(2)} = 2\\).',
            'Substitute: \\(f(2) = 2(2)^2 - 8(2) + 5 = 8 - 16 + 5 = -3\\).',
            'The choice \\(2\\) is the value of \\(x\\) at the minimum, not the minimum value of \\(f\\).',
          ],
        },
      ],
    },
    {
      id: 'math-calc',
      title: 'Math Test – Calculator',
      minutes: 4,
      calculator: 'permitted',
      directions: 'Solve each problem and enter your answer in the boxes. The use of a calculator is permitted in this section. An answer may be a whole number, a decimal or a fraction such as 3/2. The grid cannot record a negative number or a mixed number.',
      questions: [
        {
          id: 'm4', kind: 'grid',
          prompt: 'If \\(\\dfrac{2}{3}x + \\dfrac{1}{2} = 2\\), what is the value of \\(x\\)?',
          accepted: ['9/4', '2.25'],
          explanation: [
            'Subtract \\(\\dfrac{1}{2}\\) from both sides: \\(\\dfrac{2}{3}x = \\dfrac{3}{2}\\).',
            'Multiply both sides by \\(\\dfrac{3}{2}\\): \\(x = \\dfrac{3}{2} \\cdot \\dfrac{3}{2} = \\dfrac{9}{4}\\).',
            'Either \\(9/4\\) or \\(2.25\\) can be entered. A mixed number such as \\(2\\tfrac{1}{4}\\) cannot be gridded.',
          ],
        },
        {
          id: 'm5', kind: 'grid',
          prompt: 'A store raises the price of a jacket by 20 percent. During a sale, the new price is then reduced by 25 percent, and the jacket sells for $72. What was the original price of the jacket, in dollars? (Disregard the dollar sign when entering your answer.)',
          accepted: ['80'],
          explanation: [
            'Let \\(p\\) be the original price. Raising it by 20 percent multiplies it by \\(1.20\\).',
            'Reducing the new price by 25 percent multiplies it by \\(0.75\\). Together: \\(p \\times 1.20 \\times 0.75 = 0.90p\\).',
            'Set this equal to the sale price: \\(0.90p = 72\\), so \\(p = 72 \\div 0.90 = 80\\).',
            'A common mistake is to treat the two changes as a single 5 percent decrease from the sale price. The 25 percent is taken from the raised price, not the original one.',
          ],
        },
      ],
    },
  ],
};

export const TESTS: TestDef[] = [DIAGNOSTIC];
export const testById = (id: string): TestDef | undefined => TESTS.find((t) => t.id === id);
