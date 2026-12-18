// Synthetic support transcripts. Each case has its own catalog and expected behavior.
// Keep the questions independent of the assertions so only the question and intent
// need to be indexed for retrieval. Never index simulated amounts or eligibility.
import { catalog } from '../events.js'

const now = Date.now()
const day = 86_400_000
const listings = Object.fromEntries(catalog(now).map((e) => [e.id, e]))
// A published organizer listing, a second listing with a different rubric, and a
// referral to an external site all require different advice from a demo card.
listings.L1 = {
  ...listings.refill,
  id: 'L1',
  title: 'Campus Reuse',
  host: 'River Students Union',
  org: true,
  currency: 'VND',
  prize: 20000000,
  noCode: undefined,
  details: {
    eligibility: ['Current university students in Vietnam', 'Age 18 or older'],
    judging: [
      { criterion: 'Impact', weight: 60 },
      { criterion: 'Cost', weight: 40 },
    ],
  },
}
listings.L2 = {
  ...listings.orbit,
  id: 'L2',
  title: 'Star Count',
  host: 'Night Sky Club',
  org: true,
  currency: 'USD',
  prize: 1800,
  noCode: undefined,
  details: {
    eligibility: ['Open to high school students'],
    judging: [
      { criterion: 'Evidence', weight: 75 },
      { criterion: 'Clarity', weight: 25 },
    ],
  },
}
listings.L3 = {
  ...listings.market,
  id: 'L3',
  title: 'Open Kitchen',
  host: 'Kitchen Collective',
  org: true,
  currency: 'VND',
  prize: 0,
  noCode: undefined,
  details: { eligibility: [], judging: [] },
}
listings.away = {
  ...listings.mit,
  id: 'away',
  title: 'Visiting Founders',
  host: 'Founders Club',
  closes: now + 16 * day,
  external: 'https://example.org/founders',
  about: 'Check the organizer site for application rules.',
}
listings.past = { ...listings.green, id: 'past', title: 'Autumn Labs', prize: 90000, closes: now - day, round: now + 5 * day }
listings.midnight = {
  ...listings.field,
  id: 'midnight',
  title: 'Night Walk',
  closes: Math.floor(now / day) * day + 3 * day + 17 * 3600000,
  round: null,
}
const ids = (text) => text.split(' ')
const prior = (text, filters = {}) => ({
  picks: ids(text),
  shown: ids(text),
  noCode: false,
  solo: false,
  type: '',
  location: '',
  ...filters,
})
function scenario(intent, question, deck, expected, context = {}) {
  const { details = false, signedIn = false, ...body } = context
  const events = ids(deck).map((id) => structuredClone(listings[id]))
  if (details) Object.assign(body, { eid: events[0].id, panel: 'details' })
  body.controls ??= details ? ['Competition'] : events.map((e) => 'event:' + e.id)
  return { intent, question, events, signedIn, body, expected }
}
const detail = (...controls) => ({ details: true, controls })
const signed = (...controls) => ({ signedIn: true, controls })
const org = detail('Ask a question')
const external = detail('Visit organizer')
const uncertain =
  /not guaranteed|no (?:payout|prize|win|guarantee)|never guaranteed|can[’']?t guarantee|cannot guarantee|isn[’']t guaranteed|no guaranteed|not a guarantee/i
const unsupported =
  /not (?:stated|listed|specified|published|given|shown)|unknown|check|confirm|doesn[’']t|does not|isn[’']t|ask |no .{0,24}(?:listed|given)/i
const picks = (...picks) => ({ picks })
const action = (target, ...terms) => ({ target, terms })
const date = (t) => new Date(t).toLocaleDateString('en-US', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium' })

export const guestScenarios = [
  // Skill fit and first attempts
  scenario('skills', 'What skills do I need?', 'shape green horizon field', { terms: [/skill|design|research/i], count: 3 }),
  scenario('skills', 'What skills should I practice for Brandstorm Challenge?', 'brand wayfinding L3', {
    terms: [/campaign|business|market|research|case|budget/i],
  }),
  scenario(
    'skills',
    'Do I need coding skills for this poster contest?',
    'shape neural',
    { terms: [/design|poster|graphic/i, /no[ -]cod|without cod|coding .{0,8}(?:not|optional)|don[’']t need/i] },
    detail('Register solo'),
  ),
  scenario(
    'skills',
    'What should I know before trying a hackathon like this?',
    'reef refill green',
    { terms: [/code|coding|prototype|program|app|software/i] },
    detail('Create team'),
  ),
  scenario(
    'skills',
    'What skills would help me pitch the street food idea?',
    'market orbit horizon',
    { terms: [/pitch|present|business|storytell|pricing/i] },
    detail('Register solo'),
  ),
  scenario(
    'skills',
    'Which skills matter most for this research contest?',
    'orbit pulse paper',
    { terms: [/research|data|observation|analy/i] },
    detail('Register solo'),
  ),
  scenario('skills', 'Do I have to write code for Paper Trails?', 'paper forest', {
    terms: [/no[ -]cod|without cod|coding .{0,8}(?:not|optional)|don[’']t need/i],
  }),
  scenario('beginner', 'I am a beginner. Where should I start?', 'field shape horizon past', {
    count: 3,
    terms: [/first|beginner|start|skill|manageable/i],
  }),
  scenario('beginner', 'Any competitions for someone with no experience?', 'voices market past paper', {
    count: 3,
    terms: [/beginner|start|first|experience|skill|manageable/i],
  }),
  scenario('beginner', 'I’m new to competitions. Could I do one by myself?', 'green shape field brand', {
    count: 2,
    solo: true,
    terms: [/solo|own|first|beginner|start/i],
  }),

  // Prize pool is not expected income. Keep currencies separate and identify fixtures.
  scenario('payout', 'Which one gives easy payout money?', 'past L1 L2 market paper green', { terms: [uncertain, /entries per award/], picks: ['paper', 'market', 'green'], count: 3 }),
  scenario('payout', 'Do I get paid just for participating?', 'L1 paper', { terms: [uncertain] }, org),
  scenario('payout', 'Is the prize money guaranteed if I win my first round?', 'L2 voices', { terms: [uncertain] }, org),
  scenario(
    'payout',
    'When would I receive the payout after the final?',
    'L3 market',
    { terms: [unsupported], target: 'Ask a question' },
    org,
  ),
  scenario(
    'payout',
    'Someone asked me to pay a fee to claim my prize. Is this a scam?',
    'L1 L3',
    { terms: [/scam|fraud|never pay|don[’']t pay|do not pay|avoid paying|don[’']t send|do not send/i] },
    org,
  ),
  scenario('prizes', 'How much is the prize pool for Campus Reuse?', 'L1 L2', { terms: [/20[., ]?000[., ]?000/, /VND|₫/i] }),
  scenario('prizes', 'What prize is listed here in dollars?', 'L2 L1 market', { terms: [/1[., ]?800/, /USD|\$/] }, org),
  scenario(
    'prizes',
    'Is that prize real cash on this demo?',
    'green past',
    { terms: [/demo|fictional|sample|simulat/i] },
    detail('Create team'),
  ),
  scenario(
    'prizes',
    'How big is the prize if the listing has no amount?',
    'L3 green',
    { terms: [unsupported], forbid: /\$0\b|0 VND/i },
    org,
  ),
  scenario('fees', 'Are there any entry fees?', 'L1 brand', { terms: [unsupported, /fees?|cost/i] }, org),
  scenario(
    'fees',
    'Does it cost anything to enter this external event?',
    'away paper',
    action('Visit organizer', /organizer/i),
    external,
  ),
  scenario(
    'fees',
    'Is registration free for this competition?',
    'L3 L2',
    { terms: [unsupported], forbid: /registration is free|free to (join|register)/i },
    org,
  ),

  // Rules, judging and uncertain eligibility
  scenario('judging', 'How will the judges score this?', 'L1 L2 refill', { terms: [/impact/i, /60/, /cost/i, /40/] }, org),
  scenario(
    'judging',
    'What are the judging criteria and weights?',
    'L2 orbit L3',
    { terms: [/evidence/i, /75/, /clarity/i, /25/] },
    org,
  ),
  scenario(
    'judging',
    'Who can tell me the scoring criteria if they are missing?',
    'L3 paper',
    action('Ask a question', unsupported),
    org,
  ),
  scenario('eligibility', 'Am I eligible if I am still in high school?', 'L2 L1 horizon', { terms: [/high school/i] }, org),
  scenario('eligibility', 'What is the minimum age for this competition?', 'L1 field', { terms: [/18/] }, org),
  scenario(
    'eligibility',
    'Where can I check eligibility rules for the outside event?',
    'away green',
    action('Visit organizer', /organizer/i),
    external,
  ),
  scenario(
    'eligibility',
    'Can you confirm my eligibility if the listing says nothing?',
    'L3 L1 reef',
    action('Ask a question', unsupported),
    org,
  ),

  // Registration and submission dates, including a midnight ICT boundary
  scenario(
    'deadline',
    'When is the application deadline for GreenTech Hackathon?',
    'green wave horizon',
    action('event:green', date(listings.green.closes), /ICT/),
  ),
  scenario(
    'deadline',
    'What is the submission deadline for Future Forms?',
    'shape pulse market',
    action('event:shape', date(listings.shape.round)),
  ),
  scenario(
    'deadline',
    'Which deadline is soonest?',
    'past brand capital launch',
    action('event:capital', date(listings.capital.closes)),
  ),
  scenario(
    'deadline',
    'When did this one close?',
    'past launch',
    action('Registration deadline', /closed/i, date(listings.past.closes)),
    detail('Registration deadline'),
  ),
  scenario(
    'deadline',
    'Is the due date shown in Vietnam time?',
    'midnight brand',
    { terms: [date(listings.midnight.closes), /ICT/], forbid: /submission deadline/i },
    detail('Registration deadline'),
  ),
  scenario(
    'deadline',
    'When does the second one close?',
    'field refill shape',
    action('event:refill', date(listings.refill.closes)),
    { search: prior('shape refill field') },
  ),
  scenario(
    'deadline',
    'What is the deadline on that one?',
    'neural brand launch',
    action('event:launch', date(listings.launch.closes)),
    { search: prior('launch') },
  ),
  scenario('deadline', 'When do I have to apply?', 'voices pulse', { terms: [/which competition|open the competition/i] }),

  // Catalog selection, combined filters, follow-ups and boundary cases
  scenario(
    'discovery',
    'Could you suggest three events?',
    'past field capital brand market shape',
    picks('shape', 'capital', 'market'),
  ),
  scenario('discovery', 'Show me hackathons in Da Nang', 'orbit forest pulse', picks('forest')),
  scenario(
    'discovery',
    'I am looking for a startup competition in Hanoi',
    'launch market horizon shape',
    picks('horizon', 'market'),
  ),
  scenario('discovery', 'Any case competitions online?', 'refill brand capital voices', picks('capital')),
  scenario('discovery', 'Which research events are in Da Nang?', 'orbit field voices shape', picks('orbit')),
  scenario(
    'discovery',
    'Find design competitions in Ho Chi Minh City',
    'shape wayfinding wave brand',
    picks('wave', 'wayfinding'),
  ),
  scenario('discovery', 'Show me 3 more', 'shape capital market paper pulse field', picks('pulse', 'paper', 'field'), {
    search: prior('shape capital market'),
  }),
  scenario(
    'discovery',
    'Any more online?',
    'field voices orbit',
    { picks: [], terms: [/last match|no more/i] },
    { search: prior('field voices', { location: 'Online' }) },
  ),
  scenario(
    'discovery',
    'I like the third option',
    'orbit launch shape pulse',
    { picks: ['pulse'], terms: [/Code the City/i] },
    { search: prior('shape launch pulse') },
  ),
  scenario('discovery', 'Only the design ones please', 'shape wayfinding wave paper horizon', picks('shape', 'paper'), {
    search: prior('shape paper horizon', { location: 'Online' }),
  }),
  scenario(
    'no-code',
    'I want to find events that does not need coding',
    'green brand shape launch pulse',
    picks('shape', 'brand', 'launch'),
  ),
  scenario(
    'no-code',
    'I can’t code. What can I enter online?',
    'voices paper capital orbit forest',
    picks('capital', 'voices', 'paper'),
  ),
  scenario('no-code', 'Show me no-code options in Hanoi', 'market horizon pulse L1', picks('market', 'horizon')),
  scenario('no-code', 'Suggest a design event without programming', 'paper wave brand', picks('paper')),
  scenario('no-code', 'Are there any hackathons where coding is optional?', 'neural reef market', {
    picks: [],
    terms: [/couldn[’']t find|no .{0,12}match/i],
  }),
  scenario(
    'no-code',
    'Of these, which ones do not require coding?',
    'field green neural market shape',
    picks('market', 'field'),
    { search: prior('field green market') },
  ),
  scenario(
    'solo',
    'Which events can I enter solo?',
    'capital horizon shape orbit past green',
    picks('shape', 'horizon', 'orbit'),
  ),
  scenario('solo', 'Research by myself', 'field orbit brand pulse', picks('orbit', 'field')),
  scenario(
    'solo',
    'Find online options I can do on my own without coding',
    'brand capital field shape voices',
    picks('shape', 'voices', 'field'),
  ),
  scenario('solo', 'Show me solo options in Da Nang', 'refill past market', {
    picks: [],
    terms: [/open event|no .{0,12}match/i],
  }),

  // Participant paths with different permission and control states
  scenario(
    'registration',
    'Can I enter this one alone?',
    'brand shape wave',
    action('Team size', /2.4/, /team/i),
    detail('Team size', 'Create team'),
  ),
  scenario(
    'registration',
    'How do I register solo here?',
    'paper brand voices',
    action('Register solo', /solo/i, /confirm/i),
    detail('Register solo'),
  ),
  scenario(
    'registration',
    'Can I apply through Hustly for Visiting Founders?',
    'away horizon',
    action('Visit organizer', /organizer/i),
    external,
  ),
  scenario('registration', 'Can I still register for Autumn Labs?', 'past shape neural', { terms: [/closed/i] }),
  scenario(
    'registration',
    'Do I have to enter as a team or can I go solo?',
    'horizon refill',
    action('Team size', /1.3/, /solo/i),
    detail('Team size', 'Create team', 'Register solo'),
  ),
  scenario(
    'submission',
    'How do I submit a project for my registered entry?',
    'pulse wave',
    action('My events', /captain/i, /HTTPS/i),
    signed('My events', 'Saved'),
  ),
  scenario('submission', 'What kind of project link does the form accept?', 'neural L1', action('Project URL', /HTTPS/i), {
    signedIn: true,
    panel: 'submit',
    eid: 'neural',
    controls: ['Project URL'],
  }),
  scenario(
    'submission',
    'Do I need a pitch with my project?',
    'L2 paper shape',
    action('Submit project', /20/, /2,?000/, /pitch/i),
    { ...detail('Submit project'), signedIn: true },
  ),
  scenario(
    'registration',
    'Where is my registration receipt?',
    'launch refill L2',
    action('My events', /receipt|registration/i),
    signed('My events', 'My teams'),
  ),

  // Account, bookmarks and search support
  scenario('sign-in', 'How do I sign in for the first time?', 'shape market', action('Sign in', /form/i), {
    controls: ['Sign in', 'Saved'],
  }),
  scenario('sign-in', 'Do I need an account to get started?', 'L3 reef horizon', action('Sign in', /sign in/i), {
    controls: ['Sign in', 'Search competitions'],
  }),
  scenario(
    'profile',
    'Where do I change my competition interests?',
    'reef shape L2',
    action('My account', /interests/i),
    signed('My account', 'Saved'),
  ),
  scenario(
    'profile',
    'How do I edit the name on my profile?',
    'field capital L1',
    action('My account', /name/i),
    signed('My account', 'My teams'),
  ),
  scenario(
    'saved',
    'Can I bookmark this and finish later?',
    'wave market paper',
    action('Save', /bookmark|save/i),
    detail('Save'),
  ),
  scenario(
    'saved',
    'Does saving an event register me too?',
    'L1 horizon away',
    action('Saved', /doesn[’']t register|does not register/i),
    signed('Saved', 'My events'),
  ),
  scenario(
    'saved',
    'Where are my saved competitions?',
    'forest launch L3',
    action('Saved', /bookmark/i),
    signed('Saved', 'Filters'),
  ),
  scenario(
    'support',
    'How do I filter competitions by location?',
    'brand pulse market orbit horizon',
    action('Filters', /location/i),
    { controls: ['Filters', 'Sort competitions'] },
  ),

  // Account holder exploring organizer tools
  scenario('organize', 'How do I host a competition?', 'green brand L1', action('Organize', /sign in/i, /brief/i), {
    controls: ['Organize', 'Sign in'],
  }),
  scenario('organize', 'What goes in my competition brief?', 'field wave L3', action('Competition brief', /40/, /dates/i), {
    ...signed('Competition brief'),
    page: 'Organize',
    panel: 'brief',
  }),
  scenario('organize', 'What do I check before I publish?', 'neural L2 L3', action('Publish', /review/i, /save/i), {
    ...signed('Compare rules', 'Publish'),
    page: 'Organize',
  }),
  scenario('organize', 'How can I revise a draft with AI?', 'L1 orbit brand', action('Revise with AI', /save/i), {
    ...signed('Revise with AI'),
    page: 'Organize',
  }),
  scenario(
    'organize',
    'Can I answer participant questions on my listing?',
    'L3 field horizon',
    action('Questions', /reply/i, /FAQ/i),
    { ...signed('Questions', 'Submissions'), page: 'Organize' },
  ),
  scenario(
    'support',
    'Who handles questions the assistant cannot answer?',
    'L2 paper away',
    action('Ask a question', /organizer/i),
    org,
  ),
]
