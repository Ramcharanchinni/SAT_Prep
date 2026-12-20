# The learning engine

This document lists every rule that decides what a student sees and how they are scored, with the numbers behind each rule and the file it lives in. Use it to understand the app's behaviour, or to find what to change when you want to tune it.

All of these rules are pure functions in [app/src/core/](../app/src/core/). For how they fit into the rest of the app, see [ARCHITECTURE.md](ARCHITECTURE.md). The values below were read from the code on 2026-11-28.

## Contents

1. [Vocabulary](#1-vocabulary)
2. [Stages, placement and checkpoints](#2-stages-placement-and-checkpoints)
3. [Mastery](#3-mastery)
4. [Choosing questions](#4-choosing-questions)
5. [Mini-tests](#5-mini-tests)
6. [Estimated score](#6-estimated-score)
7. [Spaced review](#7-spaced-review)
8. [What to work on next](#8-what-to-work-on-next)
9. [Subject courses](#9-subject-courses)
10. [Badges, quests, rank and celebrations](#10-badges-quests-rank-and-celebrations)
11. [Guardrails](#11-guardrails)
12. [Index of constants](#12-index-of-constants)

## 1. Vocabulary

| Term | Meaning |
| --- | --- |
| **Section** | One of the two halves of the SAT: Math, or Reading & Writing (`rw` in code). |
| **Domain** | A subject area within a section, such as Algebra. There are eight. The app's screens call a domain a *subject* or a *course*. |
| **Exam weight** | A domain's approximate share of its section's questions on the real test. The weights in each section add up to 1. |
| **Skill** | One teachable topic, such as *Systems of Linear Equations*. There are 27. Each belongs to one domain and one stage, and has one lesson. |
| **Stage** | One of five steps in the course. A skill is *unlocked* when its stage is at or below the student's unlocked stage. |
| **Difficulty** | A whole number from 1 (easiest) to 5 on every question, on the real exam's scale: 3 is a typical question and 5 is the hardest kind in the harder second module. Shown to students as *Level*. Levels are set by independent checkers, not by the question's author. As of 2026-12-07 the bank holds 120 questions at level 4 and 10 at level 5, all ten in Math. |
| **Rating** | The engine's estimate of a student's ability in one skill, on a chess-style scale. |
| **Mastery** | The rating expressed as a percentage from 0 to 100, measured against the hardest questions that skill has. 80% is mastered. |
| **First try** | A student's result the first time they meet a question. The score estimate is built from first tries only. |
| **Grid-in** | A question where the student types a number instead of choosing an answer (`spr` in code, for *student-produced response*). |

The five stages:

| Stage | Name | Typical grade | Target score |
| --- | --- | --- | --- |
| 1 | Foundations | 9 | 900–1050 |
| 2 | Building Blocks | 9–10 | 1050–1200 |
| 3 | Core SAT Skills | 10 | 1200–1350 |
| 4 | Advanced | 10–11 | 1350–1450 |
| 5 | Elite 1500+ | 11–12 | 1450–1600 |

The eight domains:

| Section | Domain | Exam weight | Skills |
| --- | --- | --- | --- |
| Math | Algebra | 35% | 4 |
| Math | Advanced Math | 35% | 4 |
| Math | Problem-Solving & Data Analysis | 15% | 4 |
| Math | Geometry & Trigonometry | 15% | 4 |
| Reading & Writing | Craft & Structure | 28% | 3 |
| Reading & Writing | Information & Ideas | 26% | 3 |
| Reading & Writing | Standard English Conventions | 26% | 3 |
| Reading & Writing | Expression of Ideas | 20% | 2 |

## 2. Stages, placement and checkpoints

Source: [adaptive.ts](../app/src/core/adaptive.ts), [session.ts](../app/src/core/session.ts), [guardrails.ts](../app/src/core/guardrails.ts).

Every student starts with Stage 1 unlocked. There are two ways to move up.

### The placement check

Offered at the end of onboarding and again from the Tests screen. It has **up to 12 questions**: for each section, one question at each of difficulties 1, 2, 4 and 5, and two at difficulty 3. A level the bank does not hold in a section is left out, so with level-5 questions in Math only, the check has 11 today. It runs in test mode, with no hints.

The result is read one difficulty level at a time, starting from 1, with both sections counted together:

- If the student got at least **66%** of that level's questions right, they are placed one stage above that level, and the next level is examined.
- At the first level they do not clear, the reading stops.

With the current question counts, that means: both level-1 questions right places a student in Stage 2; both level-2 questions as well, Stage 3; and three of the four level-3 questions as well, Stage 4.

Placement is capped. Grades 9 and 10 can place no higher than **Stage 3**. Grades 11 and 12 can place as high as **Stage 4**, because they have less time before test day. No one is placed directly into Stage 5.

Placement never moves a student down. Earlier stages always stay open.

### Stage checkpoints

Each stage ends with a checkpoint of **10 questions**:

- drawn from the skills of that stage and all earlier ones,
- limited to questions whose difficulty is within one level of the stage number, or of the hardest level those skills have when that is lower,
- with at least **60%** from the current stage's own skills when enough exist.

A score of **80%** or more passes. Passing the checkpoint of the stage the student is currently on unlocks the next stage. Passing an earlier checkpoint again changes nothing. A checkpoint can be retaken at any time and draws a fresh, reshuffled set.

**Questions the student has not met are preferred.** After the set is drawn, each question the student has answered before is swapped for one of the **same level** they have not met, where one exists. A checkpoint should test the skill, not the memory of an explanation, and swapping level for level keeps it exactly as hard as it would have been. Stage 1 has few level 1 and 2 questions, so a student who has practised all of them will still see repeats there.

Unanswered questions count as wrong. Leaving a checkpoint before submitting records nothing. The browser's Back button, or a phone's back gesture, asks before leaving any session, exactly like the Exit button.

## 3. Mastery

Source: [mastery.ts](../app/src/core/mastery.ts).

Mastery uses an Elo-style rating, the method used to rank chess players. Each skill has a rating for the student. Each question has a rating set by its difficulty. After every answer the student's rating for that skill moves toward what the answer suggests it should be. The method is cheap to compute, works offline and is easy to explain.

**Ratings.** A student starts each skill at **900** and stays between 600 and 1700. A question's rating is `700 + 150 × difficulty`:

| Difficulty | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Question rating | 850 | 1000 | 1150 | 1300 | 1450 |

**Expected result.** Before an answer, the engine estimates the chance of a correct answer:

```
expected = 1 / (1 + 10 ^ ((question rating − student rating) / 400))
```

**Credit.** The answer earns credit between 0 and 1. Hints cost credit, so a correct answer that needed help counts for less:

| Outcome | Credit |
| --- | --- |
| Wrong | 0 |
| Correct, no hints | 1.0 |
| Correct, 1 hint | 0.8 |
| Correct, 2 hints | 0.6 |
| Correct, 3 or more hints | 0.5 |

**Update.** The rating moves by `K × (credit − expected)`. `K` controls how fast ratings move. It is large at first, so the engine finds a student's level quickly, and smaller later, so one slip does not undo steady work:

| Answers so far in this skill | K |
| --- | --- |
| Fewer than 5 | 64 |
| 5 to 14 | 40 |
| 15 or more | 24 |

A worked example: a new student (rating 900) meets a level-2 question (rating 1000). The expected result is 0.36. A correct answer without hints moves the rating up by `64 × (1 − 0.36) ≈ 41`, to 941. A wrong answer moves it down by `64 × 0.36 ≈ 23`, to 877. Getting a hard question right is worth more than getting an easy one right, and missing an easy one costs more than missing a hard one.

**The bar for mastering a skill** is a rating a little above the hardest questions that skill has: the rating of its hardest level plus 60. It is never below **1210** (level 3 plus 60) and never above **1360**. A student cannot show more than the questions ask, so a skill whose questions stop at level 3 has the lower bar, and a skill with level-4 or level-5 questions has the full one. When harder questions are added to a skill, its bar rises by itself.

**Mastery percentage.** A rating of 800 is 0%, and the skill's bar is always **80%**, in a straight line through both. For a skill with the full bar, 100% is a rating of 1500 and a new skill starts at about 14%. For a skill whose questions stop at level 3, 100% is about 1310 and a new skill starts at about 20%.

**Mastered.** A skill is mastered when its rating reaches the bar, which is 80% mastery, with at least **3** answers. The minimum stops a couple of lucky answers from counting. A student who gets everything right typically masters a skill on the second or third time through its questions.

The teacher dashboard shows mastery on the full scale for every skill (800 to 1500). A skill a student has mastered in the app can therefore read as about 60% there.

**Target difficulty.** The next question a student should see is slightly harder than their current level: the difficulty whose rating is closest to the student's rating plus 60. A new student is aimed at level 2.

Ratings can go down as well as up, so a mastered skill can stop being mastered.

## 4. Choosing questions

Source: [adaptive.ts](../app/src/core/adaptive.ts), [courses.ts](../app/src/core/courses.ts), [Session.tsx](../app/src/ui/screens/Session.tsx).

| Session | Size | How questions are chosen |
| --- | --- | --- |
| **Practice** one skill | 5 | See [the order below](#the-order-within-a-skill), looking back 40 answers. |
| **Mixed practice** for one subject | 8 | The subject's unlocked skills are ordered weakest first. One question is taken from each skill in turn, then a second from each, until there are eight. Within a skill the order is [the same](#the-order-within-a-skill), looking back 60 answers. |
| **Your turn**, at the end of a lesson | 2 | The skill's questions the student has never met come first, then the easiest first. Answered in the lesson itself, with one optional hint, and recorded like any other answer. |
| **Review** | up to 10 | The questions in the review queue that are due now and belong to a stage the student has unlocked. |
| **Checkpoint** | 10 | See [section 2](#stage-checkpoints). Random each time, preferring questions not yet met. |
| **Placement check** | 12 | See [section 2](#the-placement-check). Random each time. |
| **Mini-test module** | 8 | See [section 5](#5-mini-tests). |

### The order within a skill

A skill's questions are served in this order:

1. Questions **within two levels** of the student's target difficulty come before those further off. A question three levels too hard or too easy teaches little, so it is served only when nothing nearer is left.
2. Within each of those two groups, questions **not answered lately** come first: the closest to the target, with easier ones breaking a tie.
3. Then the questions answered lately, **the one answered longest ago first**.

Rule 3 matters once a student has been through a small pool. The pool then comes round in turn, and the student is not handed the same five questions session after session.

### Order of answer choices

Every time a multiple-choice question is shown, its choices are arranged afresh, so the position of the right answer cannot be learned:

- If all four choices are distinct numbers, they are shown in **ascending order**, as on the real test. Values such as `−4`, `$64.80`, `90%`, `1/3` and `1,200` are read as numbers.
- Otherwise they are **shuffled**.

The answer key and the per-choice notes move with the choices. Because of this, question text must never mention a choice by letter or position. A test enforces that.

## 5. Mini-tests

Source: [Mock.tsx](../app/src/ui/screens/Mock.tsx), `buildModule` in [adaptive.ts](../app/src/core/adaptive.ts), [scoring.ts](../app/src/core/scoring.ts).

A mini-test is a short version of one section of the digital SAT, which adapts by sending students to an easier or harder second module.

1. **Module 1** has 8 questions.
2. A score of **60%** or more on Module 1 routes the student to the **harder** Module 2. Anything less routes to the **easier** one. Module 2 also has 8 questions and never repeats one from Module 1.
3. Each module has a countdown: **71 seconds per question** for Reading & Writing and **95 seconds per question** for Math, taken from the real test's pace (32 minutes for 27 questions, and 35 for 22). When time runs out the module is submitted as it stands.
4. There are no hints or explanations until the end.
5. The countdown follows the clock, not a count of ticks, so it keeps running while the tab is hidden or the phone is put away, as the real test's does.
6. Each module is recorded when it is submitted. Leaving during Module 1 records nothing. Leaving during Module 2 gives no test result, but Module 1's answers are already part of the student's record, and the leave dialog says so.

**Scaled score.** With `p1` and `p2` the fraction correct on each module:

```
raw    = 0.4 × p1 + 0.6 × p2
scaled = low + (high − low) × raw        rounded to the nearest 10
```

| Route | Low | High |
| --- | --- | --- |
| Harder | 450 | 800, or the section's ceiling if that is lower |
| Easier | 200 | 600, or the section's ceiling if that is lower |

So the easier route cannot score above 600, and reaching the top of the range requires the harder route, as on the real test.

**A mini-test never reports more than the section's questions can vouch for.** The top of each range stops at the section's *ceiling*, explained in [section 6](#6-estimated-score). Today that is 800 in Math and 760 in Reading and Writing, so a perfect Reading and Writing mini-test shows **760+**. The result screen always says that a full-length official practice test gives the real picture.

**Which difficulties a module draws from.** Every module is a deliberate mix of levels:

| Module | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
| --- | --- | --- | --- | --- | --- |
| Module 1 | | 3 | 3 | 2 | |
| Easier Module 2 | 3 | 3 | 2 | | |
| Harder Module 2 | | | 1 | 4 | 3 |

So Module 1 is a spread around the middle, the easier route steps down, and the harder route is where level-5 questions appear once the bank has some. If the bank runs short at one level, the gap is filled from the module's other levels, so a module always has eight questions. Today the harder module is mostly level-4 questions, with level-5 questions in Math only. The eight are shown from easiest to hardest. The mix lives in `MODULE_MIX`.

## 6. Estimated score

Source: [scoring.ts](../app/src/core/scoring.ts).

The estimate answers one question: going by how the student did the **first time** they met each question, what section score does that point to? It is deliberately separate from mastery. Mastery rewards practice, including repeating questions. The estimate must not, or a student could raise it by memorising the bank.

Three rules keep it honest:

1. **Only first tries count.**
2. **It stops at what the bank can vouch for.**
3. **It stops at what the student has shown.** Doing well on medium questions cannot, by itself, produce a top score, and neither can trying hard questions and missing them.

**First tries.** The first time a question is answered, in any kind of session, the app records the credit earned: 0 for wrong, 1 for right without hints, and the same partial credit as in [section 3](#3-mastery) for right with hints. Later answers to that question never change the record. It is kept in the saved state as `firstTries`.

**From first tries to a score**, for each section:

1. Take every first try on a question in that section. Each is a question rating (from its difficulty) and a credit.
2. Find the ability rating that best explains those results. This uses the same curve as mastery: a student at a question's rating is expected to get it right half the time. Before any evidence, ability is assumed to be near the starting rating of 900, give or take about 200 (`PRIOR_SD`); a few dozen answers outweigh that assumption. The order of the answers does not matter.
3. Turn the rating into a score. Up to the rating of a level-5 question (1450) it is a straight line: `200 + 600 × (ability − 800) ÷ 700`, which gives about 760 at 1450. Above that the line flattens: the last 40 points run from 1450 to 1650, a rating at which the hardest questions are answered right about three times in four. The score is limited to 200–800 and rounded to the nearest 10.
4. If that is above either limit below, show the limit.

The total is the two section scores added together. A brand-new student is at 290 per section, 580 in total. The limit a student's own record sets is never below that starting score: fewer than three right answers is no evidence of a level, and it is not shown as a limit either.

**The two limits** work the same way: evidence up to a level vouches for scores **one level beyond it**, and no further.

| Hardest level covered | Limit |
| --- | --- |
| 1 | 370 |
| 2 | 500 |
| 3 | 630 |
| 4 | 760 |
| 5 | 800, the whole scale |

- **What the bank covers.** A section covers a level when it holds at least **8** questions at that level or above. Today Math holds 10 level-5 questions, so its whole scale is open. Reading and Writing covers level 4 but holds no level-5 questions, so its limit is 760. The total therefore cannot go above **1560**. Reading and Writing opens fully when it holds at least 8 level-5 questions.
- **What the student has shown.** A student has shown a level once they have at least **3** right first tries at that level or above. (A right answer with hints counts for less than one, as in the credit table; a miss counts nothing.) To reach the top of the scale they also need at least **8** right first tries at level 5.

So a student who gets every easy and medium question right, and nothing harder, is shown 630 per section and no more, however many they answer. Getting level-4 questions right opens the range up to 760; eight level-5 questions answered right open the rest. A student who gets everything up to level 4 right and misses every level-5 question stays at 760.

**When a limit is what holds the number down**, the score is shown with a plus sign, for example **1260+**, and the app says which limit it is:

| Limit | What the student is told |
| --- | --- |
| Not yet answered harder questions right | That the score is held until they answer harder questions right the first time: Level 4 and 5 in practice, or the harder module of a mini-test. This is said only while the section still holds questions the student has not met that could lift the limit. |
| The bank has nothing harder left to offer | To take a full-length official practice test, because their real level may be higher. |

**When the estimate has settled.** Only first tries count, so once a student has met **90%** of a section's questions the number can hardly move, whatever they have learned since. The app then says so in place of the confidence label, and points to an official practice test, until new questions arrive.

The dial fades the part of the scale above what the bank covers.

**Confidence** is a label based on how many first tries the student has in that section:

| First tries in the section | Confidence |
| --- | --- |
| Fewer than 15 | low |
| 15 to 59 | medium |
| 60 or more | high |

The total carries the **lower** of its two sections' labels: it is only as trustworthy as its weaker half.

**When it is shown.** No estimate appears until the student has answered **10** questions, so nobody is shown a number built on no evidence. Home, Progress and the teacher dashboard all apply the same threshold.

**What it is not.** The estimate is a guide for choosing what to study. It is not a prediction of an official score, and it has never been checked against real test results. The difficulty levels it relies on are independent checkers' judgements, not measurements from students. The app says on the dial, on the Tests screen and on mini-test results that an official practice test gives the real picture.

## 7. Spaced review

Source: [review.ts](../app/src/core/review.ts).

Missed questions are brought back at growing intervals, a method known as Leitner boxes.

- A question enters the queue the first time it is answered **wrong**. Questions answered correctly the first time never enter.
- It is next due after **1 day**. Each correct answer **on or after the due date** moves it to the next interval: **3**, **7**, then **14 days**.
- A correct answer at the 14-day interval removes it from the queue.
- A wrong answer at any point sends it back to the 1-day interval.
- A correct answer **before** the due date changes nothing. The question was seen too recently for that to prove anything.

So a missed question must be answered correctly four times in a row, spread over about 25 days, before it leaves the queue. It cannot be cleared by answering it four times in one sitting.

The schedule is updated whenever the question is answered, in any kind of session, not only in a review session. A question left blank in a test that has been marked also enters the queue: its answer has been shown.

**Questions from a locked stage wait.** A placement check or a mini-test can put a hard question from a later stage into the queue. It is not offered for review, or counted as due, until the student has unlocked that question's stage.

When the app counts what is due, it leaves out questions that are not in the bank at that moment, such as one from a content pack that has not loaded yet. They stay in the queue and are counted again once the pack is there.

## 8. What to work on next

Source: [recommender.ts](../app/src/core/recommender.ts), [today.ts](../app/src/core/today.ts).

### Recommended skills

Home lists the three unlocked skills with the highest priority:

```
priority = (exam weight × 2 + 0.3)
         × (weakness + staleness)
         × readiness
         × stage boost
         × mastered factor
```

| Part | Value |
| --- | --- |
| Weakness | `1 − mastery`. |
| Staleness | Up to 0.3, growing over 7 days since the skill was last practised. A skill never practised counts as 7 days. |
| Readiness | 1 when every prerequisite skill has at least 2 answers; otherwise 0.35. |
| Stage boost | 1.15 for skills in the student's current stage; otherwise 1. |
| Mastered factor | 0.4 for a mastered skill; otherwise 1. |

In words: spend time where the test puts the most questions and the student has the most still to gain, lean toward the current stage, do not start a skill before its foundations, and revisit things that are going stale.

Each recommendation comes with a one-line reason: new skill, weak area, not practised recently, or close to mastery.

### Today's next step

The large button on Home offers exactly one thing:

1. If any reviews are due, **review them**. They are time-sensitive.
2. Otherwise, **practise the top recommended skill**.
3. If there is nothing to recommend, suggest a mini-test.

### Pacing note

Home compares the student's stage with the stage typical for their grade and shows a gentle note: ahead, on pace, or how many stages to catch up.

| Grade | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- |
| Typical stage | 1 | 3 | 4 | 5 |

## 9. Subject courses

Source: [courses.ts](../app/src/core/courses.ts).

The Courses screen shows the same 27 skills grouped by domain instead of by stage. Each skill is a **module** with three steps:

| Step | Done when |
| --- | --- |
| Lesson | The student reaches the last of the lesson's six steps. The worked example must be revealed in full before moving past it. |
| Practice | The student has answered at least **5** questions in the skill. |
| Mastery | The skill is mastered ([section 3](#3-mastery)). |

A module's status is the first of these that applies: *Locked* (its stage is not unlocked yet), *Mastered*, *Practising* (at least one answer), *Lesson done*, *Not started*.

**Course progress** is the number of completed steps divided by three times the number of modules.

**Priority subjects.** Each course gets a score of `exam weight × (1 − average mastery)`: how much of the test it is worth, times how much the student still has to gain. The top three that are not fully mastered are shown first, with the reason in a sentence. The order changes as the student practises.

### Vocabulary

Source: [vocab.ts](../app/src/core/vocab.ts). The vocabulary section stands beside the Reading and Writing courses and keeps its own record, `vocab`, in the saved state.

- A quiz has **10** words. Each shows a sentence with a blank and four choices: the word and three others of the same part of speech, never a near-synonym of the answer.
- Words not yet known come first, in a fresh order each time.
- A word is **known** after **2** right answers in a row. A miss starts the count again.
- Quiz time counts toward the day's study minutes and the streak. Vocabulary answers do not touch skill ratings, the review queue or the score estimate: those are built from SAT-style questions only.

## 10. Badges, quests, rank and celebrations

Source: [badges.ts](../app/src/core/badges.ts), [celebrate.ts](../app/src/core/celebrate.ts).

Badges are worked out from the student's data each time they are shown. Nothing is stored, so a badge can never be out of step with the facts.

| Badge | Earned by |
| --- | --- |
| First step | Answering one question. |
| Warmed up | Answering 50 questions. |
| Bookworm | Answering 200 questions. |
| 3-day streak | Studying 3 days in a row. |
| Full week | Studying 7 days in a row. |
| First mastery | Mastering one skill. |
| Skill collector | Mastering 5 skills. |
| Summit | Mastering every skill. |
| Stage 1 to 5 cleared (five badges) | Passing that stage's checkpoint. |
| Test day ready | Finishing a mini-test. |
| Hard route | Reaching the harder Module 2. |
| Clean slate | Having an empty review queue after missing at least one question. |

Streak badges use the longest run the student has ever had, so breaking a streak does not take one away. A **streak** counts consecutive days with any study time; a day that has not started yet does not break it. *Clean slate* and the mastery badges describe the present, so they can be lost and earned again.

**Celebrations.** When the state changes, the app compares before and after and shows a short toast for each new win: a stage unlocked, a skill mastered, a new trail rank, the daily goal reached, a badge earned. Stage unlocks, masteries and new ranks also get confetti. Toasts appear one at a time for 4.5 seconds each. Setting up a profile, importing progress and restoring from another device never trigger them.

### Daily quests

Source: [quests.ts](../app/src/core/quests.ts).

Home shows three small goals for today. Like badges, they are worked out from the student's record each time and nothing extra is stored.

| Quest | Done when |
| --- | --- |
| Answer 5 questions | Five questions have been answered today, in any kind of session. |
| Get 3 right in a row | Today's answers include a run of three correct, in the order they were given. A miss breaks a run. |
| Study for the daily goal | Today's study time reaches the student's own daily goal. |

The third quest is the student's own goal, which the wellbeing rules cap at 120 minutes. The quests can therefore never ask for more study than those rules allow. They reset at midnight in the device's local time.

Beside the quests, Home shows the last seven days as a row of dots, filled for each day with any study time.

### Trail rank

Source: [rank.ts](../app/src/core/rank.ts).

Rank is a title that grows with effort. It is built from counters the app already keeps:

| Earned for | Points |
| --- | --- |
| A correct answer | 10 |
| An answer that was wrong | 2 |
| Finishing a lesson | 25 |
| Passing a stage's checkpoint, once per stage | 50 |
| Finishing a mini-test | 20 |

A wrong answer still earns points on purpose: trying is how learning happens, and the rank should say so. Retaking a checkpoint that is already passed earns nothing more.

| Rank | From |
| --- | --- |
| Day Hiker | 0 |
| Trail Scout | 150 |
| Pathfinder | 400 |
| Ridge Runner | 900 |
| Mountaineer | 1,800 |
| Summit Guide | 3,500 |

The results screen shows the points a session earned. Rank is separate from the estimated score: it measures effort, not level, and it never goes down.

### In a practice session

Two small things keep a session moving. Neither changes scoring.

- **In a row.** After two or more correct answers in a row in one session, the feedback shows the run, for example "3 in a row".
- **Keyboard.** A to D (or 1 to 4) choose an answer, H asks for a hint and Enter checks or moves on.

## 11. Guardrails

Source: [guardrails.ts](../app/src/core/guardrails.ts). These rules protect students, the quality of their learning, and the integrity of their data.

### Typed answers

Grid-in answers follow the real test's rules:

- at most **5** characters, or **6** when the answer is negative;
- only digits, one decimal point, one fraction bar and a leading minus sign;
- a fraction may not have a denominator of zero;
- no mixed numbers and no space between digits: `1 1/2` is refused with a message, and is entered as `3/2` or `1.5`.

Any form with the same value is accepted, to within 0.0001: `1/8`, `.125` and `0.125` are the same answer.

The field asks a phone for its number pad, which has no minus sign and no fraction bar. Two keys beside the field supply them, so a negative or fractional answer can be entered on any device.

### Privacy

A nickname must be 2 to 20 characters of letters, numbers, spaces, hyphens, underscores or full stops. It is refused if it looks like an email address, contains a run of seven or more digits (a phone number), or contains a word from a short blocked list. The blocked list matches whole words only, so a name such as Michelle is not rejected.

### Wellbeing

| Rule | Value |
| --- | --- |
| Daily study goal | Between 10 and 120 minutes; default 30. The cap exists so the app never pushes a teenager toward more than two hours a day. |
| Break reminder | After 20 to 50 minutes of answering in one sitting; default 25. The student can take five more minutes or stop. Not shown during tests. |
| Late-night reminder | A note on Home between 10 pm and 5 am. Can be switched off. |
| Past the goal | A note suggesting the student stop once they reach 1.5 times their daily goal. |
| Time counted per answer | Between 1 and 600 seconds, so a tab left open does not inflate study time. |
| Target score | Between 400 and 1600, to the nearest 10; default 1500. |

### Learning integrity

- **No peeking.** The explanation appears only after the student has answered.
- **Rapid guessing.** If at least 3 of the last 4 answers took under 8 seconds and at least 2 of them were wrong, the student is asked to slow down.
- **Checkpoints mean something.** The pass mark is 80%, and unanswered questions count as wrong.
- **Honest scores.** No estimate is shown anywhere before 10 answers.
- **Only real answers train the model.** In a test, a question left blank lowers the score but does not change the skill's rating. Because the results page then shows its answer, its first try is spent (worth nothing) and it joins the review queue. An entry still being typed when time runs out, such as `1/`, counts as blank, not as a wrong answer.
- **One student, two tabs.** A tab takes over progress saved by another tab before it saves its own, so neither tab's work overwrites the other's.

### Tone

Feedback is always encouraging. A wrong answer is met with a message such as "Mistakes are data. Check the steps below.", followed by why the chosen answer is wrong and how to solve the question.

## 12. Index of constants

| What | Value | Where |
| --- | --- | --- |
| Starting rating | 900 | `INITIAL_RATING`, mastery.ts |
| Rating limits | 600 to 1700 | `MIN_RATING`, `MAX_RATING`, mastery.ts |
| Rating for 0% and 100% mastery | 800 and 1500, for a skill with the full bar | `MASTERY_FLOOR`, `MASTERY_CEIL`, mastery.ts |
| Mastered at | 80%, with at least 3 answers | `MASTERED_THRESHOLD`, `MIN_ATTEMPTS_FOR_MASTERY`, mastery.ts |
| Bar for mastering a skill | its hardest level's rating + 60, from 1210 to 1360 | `masteryBar`, `LOWEST_MASTERY_BAR`, mastery.ts |
| Question rating | `700 + 150 × difficulty` | `questionRating`, mastery.ts |
| K factor | 64, 40, 24 | `kFactor`, mastery.ts |
| Hint cost | 0.2 of credit each, never below 0.5 | `answerCredit`, mastery.ts |
| Target difficulty offset | rating + 60 | `targetDifficulty`, mastery.ts |
| Practice set size | 5 | `buildPractice`, called in Session.tsx |
| Questions at the end of a lesson | 2 | `buildTryIt`, adaptive.ts |
| A question is "far" from the target beyond | 2 levels | `FAR_LEVELS`, adaptive.ts |
| Mixed practice size | 8 | `buildCoursePractice`, courses.ts |
| Review session size | up to 10 | Session.tsx |
| Checkpoint size and pass mark | 10 questions, 80% | `buildCheckpoint`, adaptive.ts; `CHECKPOINT_PASS_RATE`, guardrails.ts |
| Placement threshold | 66% per level | `placementFromDiagnostic`, adaptive.ts |
| Highest placement | Stage 3, or Stage 4 for grades 11 and 12 | `maxPlacementForGrade`, adaptive.ts |
| Mini-test module size | 8 | `buildModule`, adaptive.ts |
| Mini-test difficulty mix | 3-3-2 around the middle, the easier route, or 4-3-1 on the harder route | `MODULE_MIX`, adaptive.ts |
| Mini-test routing | 60% on Module 1 | `ROUTING_THRESHOLD`, scoring.ts |
| Mini-test time per question | 71 s (R&W), 95 s (Math) | `PER_Q_SECONDS`, Mock.tsx |
| Mini-test score ranges | 450–800 harder, 200–600 easier, both stopping at the section's ceiling | `scaleAdaptiveTest`, scoring.ts |
| Section score | `200 + 600 × (ability − 800) ÷ 700` up to 760, then flattening to 800 at a rating of 1650; from first tries, up to the two limits | `estimateSection`, `TOP_SCORE_RATING`, scoring.ts |
| Spread assumed before any evidence | 200 rating points | `PRIOR_SD`, scoring.ts |
| What the bank covers | a level with at least 8 questions at or above it; the limit is one level beyond | `sectionCeiling`, `MIN_QUESTIONS_AT_LEVEL`, scoring.ts |
| What a student has shown | a level with at least 3 right first tries at or above it; the limit is one level beyond | `testedCeiling`, `MIN_RIGHT_AT_LEVEL`, scoring.ts |
| Level-5 questions needed for the top of the scale | 8 in the bank, and 8 answered right on the first try by the student | `MIN_HARDEST_FOR_TOP`, scoring.ts |
| Share of a section's questions met before its estimate is called settled | 90% | `SETTLED_SHARE`, scoring.ts |
| Confidence thresholds | 15 and 60 first tries | `estimateSection`, scoring.ts |
| First tries kept | up to 5,000 | `MAX_FIRST_TRIES_KEPT`, storage.ts |
| Answers before an estimate is shown | 10 | `MIN_ANSWERS_FOR_ESTIMATE`, scoring.ts |
| Review intervals | 1, 3, 7, 14 days | `INTERVAL_DAYS`, review.ts |
| Answers before a module counts as practised | 5 | `PRACTISED_AFTER`, courses.ts |
| Typical stage by grade | 1, 3, 4, 5 | `TYPICAL_STAGE`, today.ts |
| Break interval | 20 to 50 minutes, default 25 | `validateBreakInterval`, guardrails.ts |
| Daily goal | 10 to 120 minutes, default 30 | `validateDailyMinutes`, guardrails.ts |
| Rapid-guess rule | 3 of the last 4 under 8 s, 2 wrong | `isRapidGuessing`, guardrails.ts |
| Attempts kept | the last 2,000 | `MAX_ATTEMPTS_KEPT`, storage.ts |
| Celebration toast | 4.5 seconds | App.tsx |
| Daily quests | 5 answers, 3 in a row, the daily goal | `QUEST_ANSWERS`, `QUEST_RUN`, quests.ts |
| Trail points | 10 correct, 2 wrong, 25 lesson, 50 checkpoint, 20 mini-test | `POINTS`, rank.ts |
| Rank thresholds | 0, 150, 400, 900, 1,800, 3,500 | `RANKS`, rank.ts |
| Check for new questions | every 6 hours | `CONTENT_CHECK_MS`, store.tsx |
| Pause before uploading shared progress | 1.5 seconds | store.tsx |

Most of these values are pinned by a test in [app/tests/](../app/tests/). When you change one, expect to update the test that states it.
