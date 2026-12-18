// Synthetic regression questions. The guide never imports this file.
// Each goal has ten phrasings, exercised against ten different user contexts.
import { catalog } from '../events.js'

const prompts = {
  high: [
    'Which contest has the largest prize pool?',
    'Can you sort the payouts from high to low?',
    'Where is the biggest cash award?',
    'Who pays the most?',
    'I want to aim for the highest prize money.',
    'Which three competitions have the biggest rewards?',
    'Show me the top paying events.',
    'I care more about cash than popularity. What has the biggest prize?',
    'Which competitions have the most money up for grabs?',
    'If I only look at the total prize, which event comes first?',
  ],
  low: [
    'Which competition has the smallest pool?',
    'What pays the least?',
    'Can you sort prize money from low to high?',
    'I want a low payout contest for practice.',
    'Which prizes are on the modest side?',
    'Where are the smallest cash awards?',
    'Rank the prize pools in ascending order.',
    'I’m looking for contests with less money at stake.',
    'Which events have the lowest total rewards?',
    'Can I see the bottom three by prize size?',
  ],
  easy: [
    'What gives me a realistic shot at a prize?',
    'Which contest looks easiest to win?',
    'Where can I get easy payout money?',
    'I don’t need a big win. Where are my chances better?',
    'What would be the least competitive option?',
    'I just want to win something. Where should I try?',
    'Which competitions have the lowest difficulty?',
    'What are my best odds of placing?',
    'Can you find a contest with light competition?',
    'I’m nervous. Which challenge feels most winnable?',
  ],
  hard: [
    'Which competition will be the hardest to win?',
    'Can you sort by highest difficulty first?',
    'Where will I face the toughest opposition?',
    'I’m looking for the most competitive event.',
    'I want to test my limits. Where is competition fiercest?',
    'What looks most difficult to place in?',
    'Which event puts the most pressure on its entrants?',
    'I want a stretch goal. Which option is most challenging?',
    'Show me the toughest contests to get a prize in.',
    'What has the stiffest competition for an award?',
  ],
  few: [
    'Which contest has the fewest competitors?',
    'Where would I face the smallest crowd?',
    'Are there any events with fewer people signed up?',
    'I want to avoid crowds. Which event has the lowest turnout?',
    'What looks least crowded right now?',
    'Show me contests with a small number of participants.',
    'Which one has the lowest headcount?',
    'Where are there the fewest individual entrants?',
    'I’m looking for a quiet event with fewer opponents.',
    'Which contest has the fewest signups so far?',
  ],
  many: [
    'Which contest has the most competitors?',
    'Where are the biggest crowds?',
    'What has the highest participant turnout?',
    'Which competitions attract the most people?',
    'I’d like to meet people. Which event is most crowded?',
    'Can you rank events by the largest headcount?',
    'Where will I find the most opponents?',
    'Which option has the largest number of participants?',
    'How many entrants are in the most popular contest?',
    'Show me events with lots of signups.',
  ],
  novice: [
    'Which fields have the fewest prior finalists by share?',
    'Where will I meet fewer veterans?',
    'Is there an event with a low percentage of seasoned competitors?',
    'I would prefer a crowd with more rookies.',
    'Which contest has the least experienced field?',
    'Where are there more newcomers than elsewhere?',
    'Can I avoid the experts?',
    'Find competitions with the smallest proportion of past finalists.',
    'I’m just starting out. Which contest has the fewest pros?',
    'I’d rather face less experienced opponents. Where should I go?',
  ],
  expert: [
    'Where are the strongest competitors by prior finalist experience?',
    'Which event has the highest percentage of past finalists?',
    'Can I compete against seasoned participants?',
    'What has the most experienced field?',
    'Show contests with the biggest share of veterans.',
    'Which competition attracts more pros?',
    'I want to learn from the experts. Where should I enter?',
    'Which field has the fewest rookies by share?',
    'Where is the average experience level highest?',
    'How does the field compare on competency?',
  ],
  awards: [
    'Which event has the most paid places?',
    'Where are there more winners?',
    'I care about the number of awards. Which event has the most?',
    'Which organizers reward the most entries?',
    'What offers the largest number of prize slots?',
    'Are there contests with lots of paid spots?',
    'Where are the most winning spots available?',
    'Which competitions have the highest number of awards?',
    'What tournament has the most prize positions?',
    'I would like several chances to place. Which contest has the most awards?',
  ],
  value: [
    'Where can I balance prize size and difficulty?',
    'Which competition gives the best value for the effort?',
    'What has a large prize pool but low competition?',
    'Which has the most attractive reward for the risk?',
    'I’m torn between a big prize and a realistic chance. What is worth it?',
    'Can you compare the trade-off between prize money and competing entries?',
    'Which contests offer high payouts without much competition?',
    'Where can I get a decent prize with less pressure?',
    'I want good money and a manageable field. What would you pick?',
    'How do the contests stack up on risk versus reward?',
  ],
}

// Explicit expectations, independent of the classifier, scoring code and UI.
const orderBy = {
  high: (e) => -e.prize,
  low: (e) => e.prize,
  easy: (e) => ((100 + e.field.experienced) * e.field.entries) / e.field.places,
  hard: (e) => -orderBy.easy(e),
  few: (e) => e.field.people,
  many: (e) => -e.field.people,
  novice: (e) => e.field.experienced,
  expert: (e) => -e.field.experienced,
  awards: (e) => -e.field.places,
  value: (e) => -e.prize / orderBy.easy(e),
}

function randomizer(seed) {
  let value = seed
  return (limit) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return Math.floor((value / 4294967296) * limit)
  }
}

const scopes = [
  'All contests',
  'Online',
  'Solo',
  'No coding',
  'Category',
  'City',
  'Earlier picks',
  'Named comparison',
  'Minimum prize',
  'Competitor cap',
]

export function* contestScenarios(now = Date.now()) {
  const base = catalog(now).filter((e) => !e.external)
  const kinds = [...new Set(base.map((e) => e.type))]
  let seed = 0
  for (const [goal, examples] of Object.entries(prompts)) {
    for (const [i, prompt] of examples.entries()) {
      for (const [scope, context] of scopes.entries()) {
        const roll = randomizer(++seed)
        const type = kinds[i % kinds.length]
        const city = ['Hanoi', 'Da Nang', 'Ho Chi Minh City'][i % 3]
        const floor = 1000 + 500 * i
        const cap = 110 + 20 * i
        const events = base.map((e) => {
          const entries = 12 + roll(210)
          const places = 1 + roll(10)
          const people = entries * e.min + roll(entries * (e.max - e.min) + 1)
          const experienced = roll(90)
          return {
            ...e,
            field: { entries, people, experienced, places },
            prize: 500 + 100 * roll(250),
          }
        })
        // Throw in a closed decoy that would otherwise win several rankings.
        events.push({
          ...events[0],
          title: 'Past Finals',
          id: 'closed',
          closes: now - 1,
          prize: 1000000,
          field: { entries: 12, people: 12, experienced: 0, places: 12 },
        })
        const open = events.filter((e) => e.closes > now)
        const shortlist = Array.from({ length: 3 }, (_, j) => open[(seed + j * 5) % open.length])
        const earlier = shortlist.map((e) => e.id)
        const body = {}
        const [detail, include] = [
          ['', () => true],
          ['Online events only.', (e) => e.location === 'Online'],
          ['I need to enter solo.', (e) => e.min === 1],
          ['I can’t code.', (e) => e.noCode],
          [
            'For ' +
              (type === 'Pitch / Startup' ? 'startup' : type.toLowerCase()) +
              ' events only.',
            (e) => e.type === type,
          ],
          ['In ' + city + ' only.', (e) => e.location === city],
          ['Only consider these three.', (e) => earlier.includes(e.id)],
          [
            'Compare ' + shortlist[0].title + ' and ' + shortlist[1].title + '.',
            (e) => earlier.slice(0, 2).includes(e.id),
          ],
          [
            'Only consider pools of at least $' + floor.toLocaleString('en-US') + '.',
            (e) => e.prize >= floor,
          ],
          ['I only want events with under ' + cap + ' competitors.', (e) => e.field.people < cap],
        ][scope]
        const question =
          scope === 7 ? detail + ' ' + prompt : [prompt, detail].filter(Boolean).join(' ')
        if (scope === 6)
          body.search = {
            noCode: false,
            solo: false,
            type: '',
            location: '',
            shown: earlier,
            picks: earlier,
          }
        const ordered = open
          .filter(include)
          .sort((a, b) => orderBy[goal](a) - orderBy[goal](b) || a.id.localeCompare(b.id))
        yield {
          seed,
          question,
          goal,
          context,
          events,
          body,
          expected: ordered.slice(0, 3).map((e) => e.id),
        }
      }
    }
  }
}
