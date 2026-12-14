// The words behind the Reading and Writing field labs. Like the lessons, this is content: every
// verdict and reason here is something a student will be taught, so it is checked like a lesson.

// ---------- Join the clauses (rw-boundaries) ----------

export type JoinMark = 'period' | 'semicolon' | 'comma' | 'commaAnd' | 'colon' | 'nothing';
export const JOIN_MARKS: { id: JoinMark; label: string; shows: string }[] = [
  { id: 'period', label: 'Period', shows: '.' },
  { id: 'semicolon', label: 'Semicolon', shows: ';' },
  { id: 'comma', label: 'Comma', shows: ',' },
  { id: 'commaAnd', label: 'Comma + and', shows: ', and' },
  { id: 'colon', label: 'Colon', shows: ':' },
  { id: 'nothing', label: 'Nothing', shows: '' },
];
export interface JoinRound {
  left: string;
  right: string;
  /** For each mark: does it work between these two parts, and why. */
  verdicts: Record<JoinMark, { ok: boolean; why: string }>;
}
export const JOIN_ROUNDS: JoinRound[] = [
  {
    left: 'The storm knocked out the power', right: 'the game went on by candlelight',
    verdicts: {
      period: { ok: true, why: 'Each side is a complete sentence. A period always works between two complete sentences.' },
      semicolon: { ok: true, why: 'A semicolon joins two complete sentences that belong together.' },
      comma: { ok: false, why: 'Comma splice. A comma by itself cannot hold two complete sentences together.' },
      commaAnd: { ok: true, why: 'A comma with a joining word (for, and, nor, but, or, yet, so) can join two complete sentences. "But" would fit the meaning better than "and", yet the punctuation is right either way.' },
      colon: { ok: false, why: 'A colon promises an explanation or a list. The second sentence says what happened next; it does not explain the first.' },
      nothing: { ok: false, why: 'Run-on. Two complete sentences cannot simply be pushed together.' },
    },
  },
  {
    left: 'Because the bridge was closed', right: 'the bus took the long way around',
    verdicts: {
      period: { ok: false, why: '"Because the bridge was closed" would be left standing alone, and it is not a complete sentence.' },
      semicolon: { ok: false, why: 'Between clauses, a semicolon needs a complete sentence on each side. "Because the bridge was closed" is not one.' },
      comma: { ok: true, why: 'An opening "because" clause cannot stand alone. It is followed by a comma, and then a complete sentence.' },
      commaAnd: { ok: false, why: 'With "and", both halves hang on "because", and the sentence never reaches a part that can stand alone.' },
      colon: { ok: false, why: 'A colon has to come after a complete sentence.' },
      nothing: { ok: false, why: 'An opening "because" clause needs a comma before the complete sentence that follows it.' },
    },
  },
  {
    left: 'The recipe needs only three things', right: 'flour, water and salt',
    verdicts: {
      period: { ok: false, why: '"Flour, water and salt" is a list, not a sentence.' },
      semicolon: { ok: false, why: 'Between clauses, a semicolon needs a complete sentence on each side. The list is not one.' },
      comma: { ok: false, why: 'With a comma, the list blurs into the sentence. A list that explains a complete sentence is introduced by a colon.' },
      commaAnd: { ok: false, why: '"And" has nothing to join here: "three things, and flour, water and salt" makes no sense.' },
      colon: { ok: true, why: 'A complete sentence, then a colon, then the list it promised.' },
      nothing: { ok: false, why: 'Nothing separates the sentence from its list.' },
    },
  },
  {
    left: 'The first trial failed', right: 'however, the second one worked',
    verdicts: {
      period: { ok: true, why: 'Two complete sentences. "However" simply begins the second one.' },
      semicolon: { ok: true, why: '"However" is not a joining word like "but", so the two sentences need a semicolon or a period between them.' },
      comma: { ok: false, why: 'Comma splice. "However" cannot join two sentences the way "but" can.' },
      commaAnd: { ok: false, why: '"And however" piles one connector on top of another. Use a semicolon or a period before "however".' },
      colon: { ok: false, why: 'The second sentence contrasts with the first. It does not explain it.' },
      nothing: { ok: false, why: 'Run-on. Two complete sentences cannot simply be pushed together.' },
    },
  },
  {
    left: 'The lake looked green from the air', right: 'algae had bloomed across its surface',
    verdicts: {
      period: { ok: true, why: 'Each side is a complete sentence.' },
      semicolon: { ok: true, why: 'A semicolon joins two complete sentences that belong together.' },
      comma: { ok: false, why: 'Comma splice. A comma by itself cannot hold two complete sentences together.' },
      commaAnd: { ok: true, why: 'Punctuated correctly, though "and" hides the fact that the second sentence is the reason for the first.' },
      colon: { ok: true, why: 'The second sentence explains the first, which is exactly what a colon announces.' },
      nothing: { ok: false, why: 'Run-on. Two complete sentences cannot simply be pushed together.' },
    },
  },
];

// ---------- Sort the signposts (rw-transitions) ----------

export type SignpostJob = 'adds' | 'contrasts' | 'result' | 'example' | 'restates';
export const SIGNPOST_JOBS: { id: SignpostJob; label: string }[] = [
  { id: 'adds', label: 'Adds a point' },
  { id: 'contrasts', label: 'Turns the other way' },
  { id: 'result', label: 'Shows a result' },
  { id: 'example', label: 'Gives an example or the specifics' },
  { id: 'restates', label: 'Says it again' },
];
export const SIGNPOSTS: { word: string; job: SignpostJob; note: string }[] = [
  { word: 'Moreover', job: 'adds', note: 'It adds a second point that pushes in the same direction as the first.' },
  { word: 'Furthermore', job: 'adds', note: 'Like "moreover": one more point on the same side.' },
  { word: 'In addition', job: 'adds', note: 'It simply adds another item.' },
  { word: 'However', job: 'contrasts', note: 'The general word for a turn: what follows goes against what came before.' },
  { word: 'Nevertheless', job: 'contrasts', note: 'It means "in spite of that": the first point is true, and the second holds anyway.' },
  { word: 'By contrast', job: 'contrasts', note: 'It sets two different things side by side.' },
  { word: 'Instead', job: 'contrasts', note: 'It replaces one thing with another: not this, but that.' },
  { word: 'Therefore', job: 'result', note: 'What follows is a conclusion drawn from what came before.' },
  { word: 'Consequently', job: 'result', note: 'What follows happened because of what came before.' },
  { word: 'As a result', job: 'result', note: 'Cause first, effect second.' },
  { word: 'For instance', job: 'example', note: 'What follows is one case of the general statement before it.' },
  { word: 'Specifically', job: 'example', note: 'It narrows a general statement down to its exact particulars.' },
  { word: 'In other words', job: 'restates', note: 'The same idea again, in plainer or different words.' },
  { word: 'That is', job: 'restates', note: 'It says the same thing again more exactly.' },
];

// ---------- Find the subject (rw-form) ----------

export interface SubjectItem {
  /** The sentence, word by word. "___" marks where the verb goes. */
  words: string[];
  /** Which word the verb has to agree with. */
  subject: number;
  /** The right verb first, then the tempting wrong one. */
  verbs: [string, string];
  why: string;
}
export const SUBJECT_ITEMS: SubjectItem[] = [
  { words: ['The', 'box', 'of', 'old', 'letters', '___', 'on', 'the', 'top', 'shelf.'], subject: 1, verbs: ['sits', 'sit'], why: '"Of old letters" only describes the box. One box sits.' },
  { words: ['The', 'paintings', 'in', 'the', 'hallway', '___', 'cleaned', 'every', 'spring.'], subject: 1, verbs: ['are', 'is'], why: '"In the hallway" says where. The paintings are cleaned.' },
  { words: ['Each', 'of', 'the', 'players', '___', 'a', 'locker.'], subject: 0, verbs: ['has', 'have'], why: '"Each" means each one, so it is singular: each has.' },
  { words: ['The', 'results', 'of', 'the', 'second', 'experiment,', 'which', 'surprised', 'the', 'team,', '___', 'published', 'last', 'week.'], subject: 1, verbs: ['were', 'was'], why: 'Everything between "results" and the blank is description. The results were published.' },
  { words: ['There', '___', 'three', 'reasons', 'for', 'the', 'delay.'], subject: 3, verbs: ['are', 'is'], why: 'After "there", the subject comes after the verb. There are three reasons.' },
  { words: ['The', 'team', 'of', 'researchers,', 'along', 'with', 'two', 'assistants,', '___', 'arriving', 'today.'], subject: 1, verbs: ['is', 'are'], why: '"Along with two assistants" sits between commas and does not change the subject. The team is arriving.' },
];

// ---------- Sort the statements (rw-central, rw-inferences) ----------

export interface StatementSet {
  /** A line shown above the passage, for a story. */
  intro?: string;
  passage: string;
  statements: { text: string; tag: string; why: string }[];
}
export interface StatementLab { tags: { id: string; label: string }[]; sets: StatementSet[]; }

export const CENTRAL_LAB: StatementLab = {
  tags: [
    { id: 'main', label: 'Main idea' },
    { id: 'detail', label: 'A detail' },
    { id: 'not', label: 'Not in the text' },
  ],
  sets: [
    {
      passage: 'For most of the twentieth century, the Aral Sea in Central Asia was one of the largest lakes in the world. Then the two rivers that fed it were diverted to water cotton fields. By the early 2000s the lake had lost most of its water, and old fishing towns stood many kilometres from the shore. A dam finished in 2005 has since let the northern part partly refill.',
      statements: [
        { text: 'Diverting rivers for farming took most of the water from one of the world\'s largest lakes, though part of it is now recovering.', tag: 'main', why: 'It covers the whole text: what the lake was, why it shrank, and the recovery at the end.' },
        { text: 'The river water was diverted to grow cotton.', tag: 'detail', why: 'True, and stated in the second sentence, but it is one step in the story, not the whole of it.' },
        { text: 'A dam has let the northern part of the lake begin to refill.', tag: 'detail', why: 'True, and stated in the last sentence, but it leaves out everything that came before.' },
        { text: 'The whole Aral Sea will be restored within a few years.', tag: 'not', why: 'The text says only that the northern part has partly refilled. This goes further than the text does.' },
      ],
    },
    {
      intro: 'The following text is from a short story.',
      passage: 'Every evening Tomas wound the clock in the hall, though it had not kept the right time since his wife\'s death. His daughter offered twice to have it repaired. He thanked her and changed the subject. The clock went on striking four at half past six, and he went on winding it.',
      statements: [
        { text: 'Tomas holds on to a broken clock for what it means to him, not for the time it tells.', tag: 'main', why: 'Nobody says this aloud, but it is what every sentence shows: he winds it, lets the offer of a repair drop, and keeps winding.' },
        { text: 'The clock strikes four at half past six.', tag: 'detail', why: 'Stated in the last sentence. It shows how wrong the clock is, but it is not the point of the passage.' },
        { text: 'Tomas\'s daughter has offered to get the clock repaired.', tag: 'detail', why: 'Stated in the second sentence. It matters because he does not take the offer up.' },
        { text: 'Tomas cannot afford to have the clock repaired.', tag: 'not', why: 'Money is never mentioned. His daughter offers, and he changes the subject.' },
      ],
    },
  ],
};

export const INFERENCE_LAB: StatementLab = {
  tags: [
    { id: 'must', label: 'Must be true' },
    { id: 'far', label: 'A step too far' },
  ],
  sets: [
    {
      passage: 'The school cafeteria sold 120 lunches a day in September. In October it added a salad bar, and sales rose to 150 a day. In the same month the football season ended, so fewer students left early for matches.',
      statements: [
        { text: 'The cafeteria sold more lunches a day in October than in September.', tag: 'must', why: '150 is more than 120. The text gives both numbers.' },
        { text: 'The salad bar caused the rise in sales.', tag: 'far', why: 'It may have, but something else changed in the same month: fewer students left early. The text cannot tell the two apart.' },
        { text: 'More than one thing changed at the school between September and October.', tag: 'must', why: 'The salad bar was added and the football season ended. That is two changes.' },
        { text: 'Students at the school prefer salad to hot meals.', tag: 'far', why: 'The text says nothing about what students prefer, or even about which lunches they bought.' },
      ],
    },
    {
      passage: 'All four of the town\'s bakeries open before six in the morning. Rosa\'s bakery sells out of bread by noon on most days. The other three usually have loaves left at closing time.',
      statements: [
        { text: 'Rosa\'s bakery opens before six in the morning.', tag: 'must', why: 'All four bakeries do, and Rosa\'s is one of the four.' },
        { text: 'Rosa bakes less bread than the other bakeries do.', tag: 'far', why: 'Selling out early could mean she bakes less, or that she sells far more. The text does not say which.' },
        { text: 'On most days, at least one bakery in town has run out of bread by noon.', tag: 'must', why: 'Rosa\'s sells out by noon on most days, and Rosa\'s is one of the town\'s bakeries.' },
        { text: 'Rosa\'s bread is the best in town.', tag: 'far', why: 'Nothing in the text compares how good the bread is.' },
      ],
    },
  ],
};

/** Which skill each word lab belongs to. */
export const WORD_LAB_FOR_SKILL: Record<string, 'join' | 'signposts' | 'subject' | 'central' | 'inference'> = {
  'rw-boundaries': 'join', 'rw-transitions': 'signposts', 'rw-form': 'subject', 'rw-central': 'central', 'rw-inferences': 'inference',
};
