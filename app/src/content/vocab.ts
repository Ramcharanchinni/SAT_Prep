// The vocabulary section for Reading and Writing: words the SAT's passages and answer choices
// lean on, in sets of ten. Each word has a plain meaning and one sentence with a blank, written so
// that the sentence itself gives the meaning away: the same skill a Words in Context question tests.
// Rules for this file are in docs/CONTENT.md ("Vocabulary").

import type { VocabSet, VocabWord } from '../core/vocab';

const adj = (word: string, meaning: string, sentence: string): VocabWord => ({ word, part: 'adjective', meaning, sentence });
const verb = (word: string, meaning: string, sentence: string): VocabWord => ({ word, part: 'verb', meaning, sentence });
/** A verb used with no object ("prices fluctuate"). In a quiz it is set only beside others like it, so grammar does not give the answer away. */
const verbNoObject = (word: string, meaning: string, sentence: string): VocabWord => ({ word, part: 'verb', noObject: true, meaning, sentence });
const noun = (word: string, meaning: string, sentence: string): VocabWord => ({ word, part: 'noun', meaning, sentence });

export const VOCAB_SETS: VocabSet[] = [
  {
    id: 'tone', title: 'Tone and attitude', blurb: 'Words for how a writer or a character feels. Tone questions turn on them.',
    words: [
      adj('ambivalent', 'having mixed or opposite feelings about something', 'She felt ___ about the move: excited by the new city, yet sad to leave her friends.'),
      adj('candid', 'honest and direct, even when the truth is uncomfortable', 'In an interview that was unusually ___, the coach admitted that the loss was his own fault.'),
      adj('cynical', 'believing that people act only out of self-interest', 'Years of broken promises had left the voters ___, sure that every politician was only after power.'),
      adj('earnest', 'serious and sincere', 'His apology was ___; nobody who heard it doubted that he meant every word.'),
      adj('indifferent', 'having no interest or concern', 'The cat was completely ___: it did not even glance at the new toy.'),
      adj('skeptical', 'doubting that something is true until there is proof', 'The editor remained ___, refusing to print the claim until she had seen the data herself.'),
      adj('wry', 'showing dry, quiet humor, often about something disappointing', 'Her smile was ___ as she remarked that the rain had at least watered her ruined picnic.'),
      adj('nostalgic', 'longing fondly for the past', 'Hearing the old song left him ___, longing for the summers he had spent on his grandmother\'s farm.'),
      adj('indignant', 'angry at something unfair', 'The players were ___ when the goal was disallowed for no reason they could see.'),
      adj('reverent', 'showing deep respect', 'The visitors grew ___ as they stepped into the ancient temple, lowering their voices and bowing their heads in respect.'),
    ],
  },
  {
    id: 'argument', title: 'Claims and evidence', blurb: 'Verbs for what a writer does with a claim. They fill the answer choices of evidence and inference questions.',
    words: [
      verb('corroborate', 'to support a claim with new evidence', 'A second witness was able to ___ the driver\'s account, describing the same events in the same order.'),
      verb('refute', 'to prove a claim false', 'The team hoped its measurements would ___ the old theory by showing that it could not be true.'),
      verb('concede', 'to admit, often unwillingly, that something is true', 'Although she still preferred her own plan, she had to ___ that her rival\'s was cheaper.'),
      verb('undermine', 'to weaken little by little', 'Repeated delays began to ___ public trust in the project, weakening it a little more each month.'),
      verbNoObject('speculate', 'to guess without firm evidence', 'With no records surviving, historians can only ___ about why the town was abandoned.'),
      verb('infer', 'to reach a conclusion from evidence, not from a direct statement', 'From the wet umbrella by the door, we can ___ that it was raining when he arrived.'),
      verb('assert', 'to state firmly', 'In her opening line, the author chose to ___ her main claim plainly and firmly, without hedging.'),
      verb('imply', 'to suggest without saying directly', 'He never said the plan would fail, but his long silence seemed to ___ it.'),
      verb('reconcile', 'to make two things agree', 'The study tried to ___ two results that seemed to disagree, showing that both could be true.'),
      verbNoObject('allude', 'to refer to something indirectly', 'The poet never names the war but seems to ___ to it through images of smoke and empty streets.'),
    ],
  },
  {
    id: 'change', title: 'More, less, faster, slower', blurb: 'Verbs for change. Science and social-science passages are full of them.',
    words: [
      verbNoObject('dwindle', 'to shrink steadily', 'As the drought went on, the lake began to ___ until only a muddy pond was left.'),
      verb('bolster', 'to support or strengthen', 'She added three new studies to ___ her argument and make it harder to dismiss.'),
      verb('exacerbate', 'to make a bad situation worse', 'Pouring water on a grease fire will only ___ the danger, spreading the flames across the kitchen.'),
      verb('mitigate', 'to make less severe', 'Sea walls cannot stop a storm, but they can ___ the damage it does, making it less severe.'),
      verbNoObject('proliferate', 'to increase quickly in number', 'Once the first café succeeded, coffee shops began to ___ until there was one on nearly every corner.'),
      verbNoObject('fluctuate', 'to rise and fall irregularly', 'Fuel prices tend to ___, rising one week and falling the next.'),
      verb('eradicate', 'to wipe out completely', 'The campaign aimed to ___ the disease, leaving not a single case anywhere in the country.'),
      verb('supplant', 'to take the place of', 'Many expected streaming to ___ radio entirely, replacing it in every home.'),
      verbNoObject('stagnate', 'to stop growing or developing', 'Without new ideas, a company will ___, neither growing nor improving.'),
      verb('accelerate', 'to speed up', 'Warmer air is expected to ___ the melting of the glacier, which is already faster than it was a decade ago.'),
    ],
  },
  {
    id: 'character', title: 'People and character', blurb: 'Adjectives for how people behave. Fiction passages and biographies use them constantly.',
    words: [
      adj('meticulous', 'extremely careful about small details', 'As an editor she was ___: she checked every comma and every date twice.'),
      adj('pragmatic', 'concerned with what works in practice, not with ideals', 'Her approach was ___: she gave up the perfect plan for one that could actually be built on time.'),
      adj('tenacious', 'refusing to give up', 'The reporter was ___: she asked for the records every month for two years and refused to give up until the city released them.'),
      adj('prudent', 'careful to avoid risk; wise about the future', 'It seemed ___ to save part of each paycheck in case of an emergency later.'),
      adj('gregarious', 'enjoying the company of others; sociable', 'Naturally ___, he had made friends with half the passengers before the train left the station.'),
      adj('taciturn', 'saying very little', 'Usually ___, the farmer surprised everyone by talking for an hour.'),
      adj('impartial', 'treating all sides equally; not biased', 'A referee must be ___, favoring neither team.'),
      adj('resourceful', 'good at solving problems with whatever is at hand', 'With no tent, the ___ hikers built a shelter from branches and a rain jacket.'),
      adj('complacent', 'so pleased with oneself that one stops trying or stops noticing danger', 'After ten straight wins the team grew ___, skipped practice, and lost to a weaker side.'),
      adj('altruistic', 'caring about the good of others more than one\'s own', 'Her reasons were ___: she gained nothing herself from the hours she gave to the shelter.'),
    ],
  },
  {
    id: 'ideas', title: 'Describing ideas and things', blurb: 'Adjectives that passages use to judge an idea, a method or an object.',
    words: [
      adj('ambiguous', 'able to be understood in more than one way', 'The sign was ___: "Fine for parking" could mean that parking was allowed or that it would cost you.'),
      adj('novel', 'new and unlike what came before', 'The engineers\' approach was ___: no one in the field had tried anything like it before.'),
      adj('obsolete', 'no longer used because something newer has replaced it', 'Typewriters became ___ once offices filled with computers.'),
      adj('ubiquitous', 'found everywhere', 'Phones are now ___; it is hard to find a street, a bus or a café without one in sight.'),
      adj('plausible', 'seeming reasonable or likely to be true', 'Her explanation was ___, since it fit every fact we knew, though no one could yet prove it.'),
      adj('anomalous', 'different from what is normal or expected', 'One ___ reading, far higher than the hundreds around it, made the scientists check the sensor.'),
      adj('tentative', 'not certain or final', 'The schedule is still ___ and may change once the room is confirmed.'),
      adj('intricate', 'having many small, detailed parts', 'The clock\'s mechanism was ___, with more than three hundred tiny gears.'),
      adj('superficial', 'concerned only with the surface; not deep or thorough', 'The review was ___, describing the book\'s cover and length but saying nothing about its ideas.'),
      adj('inevitable', 'certain to happen; impossible to avoid', 'With the dam cracked and the rain still falling, a flood was ___.'),
    ],
  },
  {
    id: 'research', title: 'The language of research', blurb: 'Nouns from science passages. Knowing them makes a dense paragraph readable.',
    words: [
      noun('hypothesis', 'a proposed explanation that can be tested', 'The experiment was designed to test the ___ that plants grow faster under blue light.'),
      noun('phenomenon', 'something observed to happen, especially something that needs explaining', 'The northern lights are a natural ___ that puzzled observers for centuries.'),
      noun('consensus', 'general agreement', 'The committee\'s ___ came only after hours of debate: in the end every member accepted the new rule.'),
      noun('correlation', 'a relationship in which two things change together', 'The data showed a strong ___ between hours of sleep and test scores: as one rose, so did the other.'),
      noun('precedent', 'an earlier case used as an example or a rule for later ones', 'The ruling became the ___ that judges followed in similar cases for decades.'),
      noun('constraint', 'a limit or restriction', 'The small budget was the main ___ on the project, limiting what the team could build.'),
      noun('discrepancy', 'a difference between things that should match', 'The auditor could not explain the ___ between the receipts and the amount recorded in the books.'),
      noun('catalyst', 'something that causes or speeds up a change', 'The closing of the factory was the ___ for change, setting off a wave of new small businesses.'),
      noun('criterion', 'a standard by which something is judged', 'Cost was the only ___ the judges used; they compared nothing else.'),
      noun('implication', 'a likely consequence, or something suggested but not stated', 'One ___ of the finding is that the planet may once have held water, though the study does not say so outright.'),
    ],
  },
  {
    id: 'second', title: 'Familiar words, unfamiliar meanings', blurb: 'The hardest Words in Context questions use an everyday word in a sense you may not know.',
    words: [
      verb('qualify', 'to limit a statement or make it less absolute', 'Instead of claiming that the drug always works, the author was careful to ___ the statement by adding "in most adults".'),
      verb('arrest', 'to stop or halt', 'The medicine could not cure the disease, but it did ___ its spread, stopping it where it was.'),
      verb('champion', 'to support or defend publicly', 'She went on to ___ the cause of clean water, speaking for it in every town she visited.'),
      verb('yield', 'to produce', 'The orchard is expected to ___ twice as many apples this year as it produced last year.'),
      verb('harbor', 'to hold a feeling or a thought, often secretly', 'He continued to ___ doubts about the plan, though he kept them to himself.'),
      verb('weather', 'to come safely through a difficulty', 'The small shop managed to ___ the recession and was still open when good times returned.'),
      adj('sound', 'reliable; based on good reasoning', 'The bridge design proved ___: every calculation was checked, and no weakness was found.'),
      adj('plastic', 'easily shaped or changed', 'A young child\'s brain is remarkably ___, reshaping itself with each new skill.'),
      adj('pedestrian', 'dull and ordinary', 'Critics called the film ___, with a plot they had seen a hundred times and not one surprise.'),
      adj('grave', 'very serious', 'The doctor\'s face was ___ as she explained how serious the injury was.'),
    ],
  },
  {
    id: 'purpose', title: 'What a sentence does', blurb: 'Verbs from the answer choices of structure and purpose questions: "to illustrate", "to acknowledge", "to underscore".',
    words: [
      verb('illustrate', 'to make clear with an example', 'To ___ what "erosion" means in practice, the author gives the example of a cliff that lost ten meters in a decade.'),
      verb('underscore', 'to emphasize', 'The author repeats the figure three times to ___ how large it is, so that no reader can miss it.'),
      verb('juxtapose', 'to place side by side for comparison or contrast', 'The photographer chose to ___ the two buildings, setting a glass tower right beside a wooden hut so that viewers would compare them.'),
      verbNoObject('digress', 'to wander from the main subject', 'Halfway through the lecture the speaker began to ___, leaving her topic for a long story about her dog.'),
      verbNoObject('elaborate', 'to add more detail', 'Asked to ___, the witness added the time, the place and the color of the car.'),
      verb('acknowledge', 'to admit or recognize that something is true', 'Although the author defends the study, she does ___ one weakness, admitting that its sample was small.'),
      verb('clarify', 'to make easier to understand', 'A footnote was added to ___ the term, which many readers had found confusing.'),
      verb('contradict', 'to say or show the opposite of', 'The new letters appear to ___ the diary, giving the opposite account of that night.'),
      verb('depict', 'to show or describe, in a picture or in words', 'The murals were painted to ___ daily life in the village, showing its markets and its harvests.'),
      verb('lament', 'to express sorrow or regret about', 'In the final stanza the speaker pauses to ___ the loss of the forest, mourning each fallen tree.'),
    ],
  },
];

/**
 * Words too close in meaning to be offered as wrong answers for each other. A quiz question must
 * have one defensible answer, so a word is never set beside a near-synonym that could also fill the blank.
 */
export const VOCAB_NEAR: string[][] = [
  ['candid', 'earnest'], ['earnest', 'grave', 'reverent'], ['cynical', 'skeptical', 'wry'], ['indifferent', 'complacent', 'impartial'],
  ['ambivalent', 'tentative', 'ambiguous'], ['pragmatic', 'prudent', 'sound', 'plausible'], ['plausible', 'inevitable'],
  ['meticulous', 'intricate'], ['tenacious', 'resourceful'], ['novel', 'anomalous'], ['superficial', 'pedestrian'], ['indignant', 'skeptical'],
  ['concede', 'acknowledge', 'lament'], ['refute', 'contradict', 'undermine'], ['assert', 'champion', 'underscore'], ['imply', 'allude'],
  ['corroborate', 'bolster', 'reconcile'], ['speculate', 'infer', 'digress'], ['dwindle', 'stagnate'], ['mitigate', 'arrest', 'weather'],
  ['eradicate', 'arrest', 'supplant'], ['exacerbate', 'accelerate'], ['illustrate', 'depict', 'clarify', 'elaborate', 'underscore'],
  ['qualify', 'clarify', 'elaborate'], ['hypothesis', 'implication'], ['constraint', 'criterion'],
  ['juxtapose', 'depict', 'reconcile'], ['illustrate', 'bolster', 'corroborate', 'underscore'], ['imply', 'concede', 'acknowledge'],
  ['acknowledge', 'underscore', 'assert', 'illustrate'], ['sound', 'meticulous', 'prudent'], ['tentative', 'plastic'], ['ubiquitous', 'inevitable', 'pedestrian'],
  ['cynical', 'indignant', 'indifferent'], ['resourceful', 'pragmatic', 'prudent', 'plastic'], ['reverent', 'taciturn', 'nostalgic', 'tentative'], ['champion', 'bolster'],
  ['precedent', 'criterion', 'constraint'], ['wry', 'tentative', 'ambivalent'], ['hypothesis', 'consensus'], ['exacerbate', 'underscore'], ['reconcile', 'clarify'],
  ['lament', 'depict', 'underscore'], ['infer', 'assert'], ['qualify', 'mitigate'], ['tenacious', 'skeptical', 'indignant'], ['altruistic', 'impartial', 'superficial'],
  ['intricate', 'novel'], ['candid', 'grave'], ['discrepancy', 'correlation'],
];

export const VOCAB_WORDS: VocabWord[] = VOCAB_SETS.flatMap((s) => s.words);
