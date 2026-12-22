/* Every explanation the app shows. Plain text only: app.js escapes it.
   example and each rewrite end with [before, after]; every "after" must itself pass E-Prime (the tests check). */
(function (root) {
  'use strict';

  const TYPES = {
    identity: {
      name: 'Identity / classification',
      why: 'Equates a thing with a label or class. Korzybski’s “is of identity”: the word stands in for the whole person or thing.',
      fix: 'Say what you observed, or own the classification.',
      example: ['He is a liar.', 'He lied to me about the invoice.'],
      about: 'Links a subject to a noun, a name, or a group as if that label captured the whole thing. “Sam is a procrastinator” turns one pattern of behavior into who Sam is. This use, the “is of identity,” drew the most criticism from general semantics. It also covers definitions and classifications, such as “a whale is a mammal”.',
      rewrites: [
        ['Describe the behavior', 'Replace the label with what actually happened.', 'Sam is a procrastinator.', 'Sam put off the report until Friday.'],
        ['Own the label', 'Show that a person made the classification.', 'This book is a masterpiece.', 'I rank this book among the best I have read.'],
        ['Use a role verb', 'works as, serves as, acts as, runs', 'She is the editor.', 'She edits the magazine.'],
        ['Use a belonging verb', 'belongs to, counts as, falls under, qualifies as', 'A whale is a mammal.', 'Whales belong to the mammal class.'],
        ['Use a defining verb', 'means, refers to, denotes, stands for', 'E-Prime is English without “to be.”', 'E-Prime means English without “to be.”'],
        ['Turn the noun into a verb', 'Most “-er” nouns hide an action.', 'He is a runner.', 'He runs five miles a day.'],
      ],
    },
    predication: {
      name: 'Predication',
      why: 'Presents your reaction as a property of the thing. Korzybski’s “is of predication.”',
      fix: 'Put the observer back in, or use a sensing verb: looks, sounds, feels, seems to me.',
      example: ['The movie was boring.', 'The movie bored me.'],
      about: 'Attaches a quality to something as if the quality lived inside the thing instead of in the person noticing it. “The coffee is bitter” hides that bitterness depends on who drinks it. This use is called the “is of predication.” It also covers states and conditions such as “I am tired” or “the store is closed.”',
      rewrites: [
        ['Put the observer in', 'Say who reacted and how.', 'The talk was boring.', 'The talk bored me.'],
        ['Use a sense verb', 'looks, sounds, feels, tastes, smells', 'The coffee is bitter.', 'The coffee tastes bitter to me.'],
        ['Name the evidence', 'Swap the judgment for what you saw.', 'The staff is friendly.', 'The staff greets every patient by name.'],
        ['Give a measurement', 'Replace a vague adjective with a number.', 'The room is big.', 'The room holds 200 people.'],
        ['Use a state verb', 'feel, stand, stay, need, lack', 'The door is open. I am tired.', 'The door stands open. I feel tired.'],
        ['Use a comparison verb', 'resembles, looks like, compares to', 'Her voice is like her mother’s.', 'Her voice resembles her mother’s.'],
      ],
    },
    existence: {
      name: 'Existence',
      why: '“There is / there are,” or be used to assert that something exists.',
      fix: 'Give the thing a real verb, or name who has it.',
      example: ['There are three options.', 'We have three options.'],
      about: 'Uses “be” to say that something exists or happens, usually as “there is,” “there are,” or “here is.” It rarely distorts meaning, but strict E-Prime still bans it. Rewrites often come out tighter, because “there are” pushes the real subject later in the sentence.',
      rewrites: [
        ['Make the thing the subject', 'Lead with the noun and give it a verb.', 'There are three options.', 'Three options exist.'],
        ['Name who has it', 'have, hold, contain, include', 'There is a problem with the file.', 'The file has a problem.'],
        ['Use an event verb', 'happens, occurs, takes place, met', 'There was a meeting at noon.', 'The team met at noon.'],
        ['Replace “here is”', 'Point to the action of giving or showing.', 'Here is the report.', 'I have attached the report.'],
        ['State existence directly', 'exists, lives, survives', 'I think, therefore I am.', 'I think, therefore I exist.'],
      ],
    },
    location: {
      name: 'Location',
      why: 'Be used to state where something sits.',
      fix: 'Use a position verb: sits, stands, lies, lives, hangs, waits.',
      example: ['The keys are on the table.', 'The keys lie on the table.'],
      about: 'Uses “be” to place something in space or time: “the keys are on the table,” “the meeting is at 3,” “I am from Ohio.” The meaning holds up fine, but strict E-Prime bans the form. Position verbs usually add a sharper image.',
      rewrites: [
        ['Use a position verb', 'sits, stands, lies, hangs, rests', 'The keys are on the table.', 'The keys lie on the table.'],
        ['Say what the person does there', 'lives, works, stays, waits', 'She is in Boston this week.', 'She stays in Boston this week.'],
        ['Use a timing verb for events', 'starts, takes place, falls on', 'The meeting is at 3.', 'The meeting starts at 3.'],
        ['Use an origin verb', 'comes from, grew up in, moved from', 'I am from Ohio.', 'I grew up in Ohio.'],
        ['Tell the reader where to look', 'find, see, appears', 'The office is next to the bank.', 'You will find the office next to the bank.'],
      ],
    },
    progressive: {
      name: 'Progressive auxiliary',
      why: 'Be as a helper verb for an ongoing action: is running, was writing.',
      fix: 'Use the simple tense, or add “currently” or “keeps.”',
      example: ['She is writing a novel.', 'She writes novels; she has a draft underway.'],
      about: 'Uses “be” as a helper for an action in progress: “is running,” “was writing,” “have been working.” The helper makes no claim about identity, but strict E-Prime still bans it. Most sentences lose little by dropping it.',
      rewrites: [
        ['Use the simple tense', 'Often the plainest fix.', 'She is writing a novel.', 'She writes fiction every morning.'],
        ['Add a time word', 'now, currently, this week', 'He is working from home.', 'He works from home this week.'],
        ['Use a continuing verb', 'keeps, continues, goes on', 'Prices are rising.', 'Prices keep rising.'],
        ['Use have + participle', 'For actions that started earlier.', 'I have been waiting an hour.', 'I have waited an hour.'],
        ['Mark the start', 'started, began, set out to', 'They are building a house.', 'They started building a house in May.'],
      ],
    },
    passive: {
      name: 'Passive voice',
      why: 'Be + past participle hides who acted. Also catches participle adjectives: is tired, is based.',
      fix: 'Name the actor and make it the subject.',
      example: ['Mistakes were made.', 'We made mistakes.'],
      about: 'Uses “be” with a past participle: “was written,” “were made,” “is based.” The subject receives the action, and the person who did it often disappears, as in “mistakes were made.” This mark also catches participle adjectives like “is tired” or “is interested,” which behave like predication.',
      rewrites: [
        ['Name the actor', 'Put whoever acted first.', 'The report was written in May.', 'Dana wrote the report in May.'],
        ['Use a stand-in actor', 'someone, people, we, the team', 'The window was broken.', 'Someone broke the window.'],
        ['Use a verb that needs no actor', 'closes, opens, sold out, ended', 'The store is closed at 9.', 'The store closes at 9.'],
        ['Use an informal “get”', 'Legal in E-Prime, but casual.', 'He was fired.', 'He got fired.'],
        ['Flip the feeling', 'For participle adjectives.', 'I am interested in history.', 'History interests me.'],
        ['Replace “is based”', 'operates, draws on, grows out of', 'The film is based on a true story.', 'The film draws on a true story.'],
      ],
    },
    modal: {
      name: 'Be + to / future',
      why: 'Be used for plans, obligations, or “going to” futures.',
      fix: 'Use must, will, plan to, or intend to.',
      example: ['You are to report at noon.', 'Report at noon.'],
      about: 'Uses “be” for plans, duties, and futures: “is to report,” “am going to,” “will be,” “is about to.” No identity claim here; the verb only carries time or obligation.',
      rewrites: [
        ['Use a modal', 'must, should, have to, need to', 'You are to report at noon.', 'You must report at noon.'],
        ['Use will + an action verb', 'Name what will happen.', 'It will be ready Friday.', 'We will finish it Friday.'],
        ['Say the intention', 'plan to, intend to, expect to', 'I am going to call her.', 'I plan to call her.'],
        ['Give the time', 'Present tense with a time word.', 'The show is about to start.', 'The show starts in a minute.'],
        ['Use an imperative', 'For commands with “be.”', 'Be careful.', 'Watch your step.'],
      ],
    },
    watch: {
      name: 'Stand-in, not a violation',
      why: 'Seems, becomes, and remains follow the rule but can carry the same identity claim.',
      fix: 'Check whether the sentence still labels a person or thing.',
      example: ['He remains a failure.', 'He has not yet passed the exam.'],
      about: 'Seems, becomes, and remains follow the letter of E-Prime but can carry the same labeling. “He remains a failure” makes the claim “he is a failure.” These marks appear only when the stand-in option is on and never count as violations.',
      rewrites: [
        ['Look for a hidden label', 'If a noun follows, you may have an identity claim.', 'She became a burden.', 'Caring for her took most of my evenings.'],
        ['Claim your perception', 'Replace seems with what you think or see.', 'It seems pointless.', 'I do not see the point.'],
        ['Describe the ongoing state', 'Say what continues and why.', 'The problem remains unsolved.', 'Nobody has solved the problem yet.'],
        ['Leave real changes alone', 'Events of change read fine.', 'He became a manager in 2021.', 'No change needed: this reports an event.'],
      ],
    },
  };

  const SAMPLE = `SAMPLE TEXT: replace with your own

Our new clinic is the best in the region. The staff is friendly, and the waiting room is never crowded. There are three locations, and each one is open on weekends.

Appointments are booked online in minutes, so you're always in control. Dr. Alvarez, who has been practicing for twenty years, is a specialist in sports medicine. She's currently accepting new patients, and the practice's patient portal was redesigned last spring.

It seems like the obvious choice. Better care is waiting for you.

E-Prime version: Our new clinic outranks every other in the region. Friendly staff greet you, and you won't wait in a crowded room. You can visit any of our three locations on weekends. Book online in minutes.`;

  const api = { TYPES, SAMPLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EPrimeContent = api;
})(typeof self !== 'undefined' ? self : this);
