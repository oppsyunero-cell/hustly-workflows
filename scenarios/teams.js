// Fictional snapshots for learning question intent and replaying the resulting
// conversation. Answers and rankings must come from the active session.
import { catalog } from '../events.js'
import { demoTeams } from '../demo-teams.js'

const events = new Map(catalog(Date.UTC(2040, 0, 1)).map(e => [e.id, e]))
function scenario(question, intent, eid, alternate) {
  const pair = [events.get(eid), events.get(alternate)]
  if (!pair.every(Boolean)) throw Error('Unknown competition in ' + question)
  return {question, intent, events: structuredClone(pair)}
}

function privatePath(question, intent, eid, alternate, target) {
  const controls = {
    'Create team': ['Join a team', 'Create team'],
    'Join a team': ['Create team', 'Join a team'],
    'Team name': ['Team name', 'Create this team'],
    'Public listing': ['Team name', 'Public listing', 'Create this team'],
    'Copy': ['Register team', 'Copy', 'Find members'],
    'Invite code': ['Invite code', 'Request to join'],
    'Search competitions': ['Search competitions', 'My teams'],
    card: ['event:' + alternate, 'event:' + eid],
  }
  return {
    ...scenario(question, intent, eid, alternate),
    controls: controls[target],
    target: target === 'card' ? 'event:' + eid : target,
  }
}

const privateTeams = [
  privatePath('How do I start a team just for my classmates?', 'friends', 'green', 'capital', 'Create team'),
  privatePath('I need to invite my friend from outside Hustly.', 'friends', 'brand', 'horizon', 'Copy'),
  privatePath('My coworkers and I already agreed to team up. Should I list us publicly?', 'friends', 'neural', 'reef', 'Public listing'),
  privatePath('I want my own team with my sisters. Where do I name it?', 'friends', 'pulse', 'orbit', 'Team name'),
  privatePath('Where can my friends and I sign up together?', 'friends', 'forest', 'launch', 'card'),
  privatePath('We already have a team from school, how do we get started?', 'friends', 'wayfinding', 'wave', 'Search competitions'),
  privatePath('Can I recruit my colleagues privately?', 'friends', 'refill', 'market', 'Copy'),
  privatePath('We’re people who know each other. Can we form a private team?', 'friends', 'voices', 'capital', 'Create team'),
  privatePath('I only want to work with people I already know.', 'friends', 'reef', 'orbit', 'Public listing'),
  privatePath('I am looking for members from my friends outside the platform.', 'friends', 'wave', 'market', 'Copy'),
  privatePath('My friends and I want to participate, but we have no invite yet.', 'friends', 'launch', 'horizon', 'Create team'),
  privatePath('We formed a group outside of Hustly. Can we enter as a team?', 'friends', 'market', 'green', 'card'),

  privatePath('My roommate sent me an invite code. What now?', 'code', 'green', 'brand', 'Join a team'),
  privatePath('Where exactly should I type the invite code?', 'code', 'capital', 'neural', 'Invite code'),
  privatePath('How do I join my friend’s team?', 'code', 'pulse', 'horizon', 'Join a team'),
  privatePath('I’ve got a code from our team captain. Where do I go?', 'code', 'launch', 'refill', 'card'),
  privatePath('Can I join by code instead of requesting a place?', 'code', 'voices', 'market', 'Invite code'),
  privatePath('I received a code from my classmates last night.', 'code', 'forest', 'orbit', 'Search competitions'),
  privatePath('I have an invite. Do I need to find a team too?', 'code', 'reef', 'wave', 'Join a team'),
  privatePath('Can I paste my invite code here in chat?', 'code', 'wayfinding', 'green', 'Invite code'),
  privatePath('I have a code for a private group. Is there a form?', 'code', 'neural', 'brand', 'card'),
  privatePath('A colleague gave me the code for their team on Discord.', 'code', 'horizon', 'orbit', 'Invite code'),
  privatePath('Join with code please', 'code', 'capital', 'launch', 'Join a team'),
  privatePath('My captain sent me the invite, but I can’t find the field.', 'code', 'brand', 'wave', 'Invite code'),
]

function ambiguous(question, eid, alternate, answers, outcome) {
  return {...scenario(question, 'intent', eid, alternate), answers, outcome, controls:['Create team','Join a team']}
}
const undecided = [
  ambiguous('How do I join a team?', 'green', 'refill', ['Find new teammates'], 'role'),
  ambiguous('I want to team up.', 'capital', 'brand', ['Team up with friends'], 'Create team'),
  ambiguous('Can we pair up for this competition?', 'wave', 'horizon', ['I have an invite code'], 'Join a team'),
  ambiguous('Is there a way to join a group?', 'neural', 'voices', ['public teams', 'I can code'], 'time'),
  ambiguous('How does teaming up work here?', 'orbit', 'refill', ['I’m undecided'], 'intent'),
  ambiguous('Can you help me form a team?', 'launch', 'market', ['strangers', 'Actually, my friend sent me a code'], 'Join a team'),
  ambiguous('What is the process to join a team?', 'pulse', 'forest', ['New people', 'Figma', 'Team up with friends'], 'Create team'),
  ambiguous('Team up?', 'wayfinding', 'reef', ['cancel'], 'stop'),
  ambiguous('I want to join a team for this one.', 'market', 'forest', ['Hustly', 'I cannot code'], 'role'),
  ambiguous('Could I join a team here?', 'brand', 'orbit', ['public', 'I do marketing', 'after work'], 'want'),
]

function seeker(question, eid, alternate, answers, role, time, want, first, exclusions = {}) {
  const snapshot = scenario(question, 'find', eid, alternate)
  const pool = demoTeams.filter(t => [eid, alternate].includes(t.eid)).map((t, i) => ({
    id: i + 1, name:t.name, eid:t.eid, simulated:true,
    size: exclusions.full === t.key ? events.get(t.eid).max : t.people.length,
    info: {people:t.people, time:t.time, need:t.need, style:t.style},
  }))
  const pending = pool.filter(t => exclusions.pending === t.name)
  const teams = exclusions.joined ? [{eid}] : []
  return {...snapshot, answers, preferences: {role,time,want}, first, pool,pending,teams}
}

const seekers = [
  seeker('I don’t know anybody. Please find me a team.', 'green', 'neural', ['I use Figma', 'Saturday afternoons', 'Someone patient'], 'Design','Weekends','Beginner-friendly','Canopy Lab'),
  seeker('Who has open teams that could use my Python skills?', 'green', 'orbit', ['programming','after school','I want to win'], 'Coding','Weeknights','Competitive','Carbon Crew'),
  seeker('Can you match me with a group that checks in regularly?', 'green', 'wave', ['I analyze data','mornings','reliable partners'], 'Research','Daytime','Regular check-ins','Sprout Studio'),
  seeker('I need teammates for my first business case.', 'capital', 'forest', ['presentations','evenings','communicative'], 'Pitching','Weeknights','Regular check-ins','Margin Makers'),
  seeker('No friends on this site. Can I still join a team?', 'capital', 'market', ['research','Sunday','a mentor'], 'Research','Weekends','Beginner-friendly','Open Ledger'),
  seeker('Are there teams looking for members I can apply to?', 'capital', 'pulse', ['finance','during the day','a designer'], 'Business','Daytime','Design','North Star'),
  seeker('Where can I request to join an existing group?', 'market', 'wayfinding', ['sales','weekends','public speaking'], 'Business','Weekends','Pitching','Citrus Club'),
  seeker('I want to join a team without a code.', 'brand', 'reef', ['an illustrator','weekends','strategy'], 'Design','Weekends','Business','Mosaic'),
  seeker('I have no team yet, any room for a storyteller?', 'horizon', 'neural', ['storytelling','afternoons','supportive people'], 'Pitching','Daytime','Beginner-friendly','Tide Pool'),
  seeker('Find new teammates who can do the coding part.', 'neural', 'pulse', ['UX','at night','a developer'], 'Design','Weeknights','Coding','Spark Labs'),
  seeker('I’m looking for a group, but I already requested one.', 'orbit', 'market', ['interviews','weeknights','an engineer'], 'Research','Weeknights','Coding',null,{pending:'Night Watch'}),
  seeker('Do you have public teams with one more slot?', 'pulse', 'launch', ['javascript','Sundays','design'], 'Coding','Weekends','Design',null,{full:'metro'}),
  seeker('Can I find a team if I’m already in another one here?', 'wave', 'voices', ['design','Daytime','user research'], 'Design','Daytime','Research',null,{joined:true}),
  seeker('Could you match me even if I have no preference yet?', 'launch', 'wayfinding', ['skip','not sure','anything'], 'Flexible','Flexible','Flexible','Daybreak'),
]

// These participants are invented for the corpus. Mix simulated and opted-in
// profiles, including partial matches and people from a different event.
const people = {
  Hoa:['Design', 'Weekends', 'Beginner-friendly'],
  Min:['Design', 'Weeknights', 'Competitive'],
  Lin:['Design', 'Daytime', 'Regular check-ins'],
  Nhi:['Coding', 'Weekends', 'Regular check-ins'],
  Ben:['Coding', 'Daytime', 'Competitive'],
  Aki:['Coding', 'Weeknights', 'Beginner-friendly'],
  Tam:['Research', 'Weeknights', 'Regular check-ins'],
  Thu:['Research', 'Weekends', 'Competitive'],
  Jay:['Research', 'Daytime', 'Beginner-friendly'],
  Mo:['Business', 'Weekends', 'Beginner-friendly'],
  Yen:['Business', 'Daytime', 'Regular check-ins'],
  Sam:['Business', 'Weeknights', 'Competitive'],
  Leo:['Pitching', 'Weekends', 'Competitive'],
  Chi:['Pitching', 'Weeknights', 'Regular check-ins'],
  Kia:['Pitching', 'Daytime', 'Beginner-friendly'],
  Rio:['Coding', 'Flexible', 'Competitive'],
  Ivy:['Design', 'Weekends', 'Beginner-friendly', true],
}
const candidate = (eid,name) => {
  const [role,time,style,simulated=false] = people[name]
  return {id:eid+'-'+name, eid, name, role, time, style, simulated, bio: role + ' on ' + time.toLowerCase()}
}

function captain(question, eid, alternate, roster, names, answers, first, options={}) {
  const sample = scenario(question,'recruit',eid,alternate)
  const [event] = sample.events
  const {condition, listed, invited, choose, initial} = options
  if (condition === 'closed') event.closes = Date.UTC(2020, 3, 2)
  const user = condition === 'guest' ? null : {id:1, name:'Mai'}
  const team = {
    eid, id:11, name:roster, owner:condition==='member' ? 2 : 1,
    registered:condition==='locked' ? Date.UTC(2039,11,30) : null,
    members:['Mai','Anh','Kim','Luke','Kay'].slice(0,condition==='full'?event.max:Math.min(event.max-1,2)).map((name,i)=>({name,id:i+1})),
    invites:invited ? [candidate(eid,invited)] : [],
    preferences:listed ? JSON.stringify(listed) : null,
  }
  const teams = ['guest','new','solo','external'].includes(condition) ? [] : [team]
  const candidates = names ? names.split(' ').map(name=>candidate(eid,name)) : []
  if (choose) {
    teams.unshift({id:10,name:'Night Owls',eid:alternate,owner:1,members:[user],invites:[]})
    candidates.unshift(candidate(alternate,first))
  }
  const controls = ['Sign in','Create team','My teams','Register team','Explore','Copy']
  return {...sample, teams, candidates, user, controls, initial, answers, first, condition, choose, tid:team.id}
}

const captains = [
  // Explicit skill, availability, and collaboration style in the initial question or across follow-ups.
  captain('I’m looking for members.', 'green','pulse','Sea Salt','Jay Ivy Min Lin Hoa', ['Design','Weekends','Beginner-friendly'], 'Hoa', {initial:'need'}),
  captain('We need a designer for evenings.', 'wave','neural','Ripple','Lin Kia Min Hoa', ['Competitive'], 'Min', {initial:'style'}),
  captain('Our team needs a developer on weekends who checks in regularly.', 'reef','capital','Bay Lab','Tam Rio Ben Nhi Aki', [], 'Nhi', {initial:'ready'}),
  captain('Could you recommend three candidates for our team?', 'orbit','wayfinding','Night Watch','Thu Nhi Jay Tam', ['research','after school','regular check-ins'], 'Tam'),
  captain('Find a presenter for my team.', 'launch','neural','Pitch Club','Kia Chi Ben Leo', ['Sunday','competitive'], 'Leo', {initial:'time'}),
  captain('My team is looking for a marketer.', 'market','brand','Tea Shop','Chi Mo Sam Yen', ['mornings','reliable'], 'Yen'),
  captain('I need a programmer who is patient with beginners.', 'pulse','brand','Lantern','Ben Nhi Hoa Aki', ['weeknights'], 'Aki', {initial:'time'}),
  captain('I’m captain and I need another teammate. Can you help?', 'capital','horizon','Broadway','Yen Tam Sam Leo', ['Business','Weeknights','Competitive'], 'Sam'),
  captain('Show me people I could invite for daytime work.', 'voices','refill','Airwaves','Tam Thu Jay Chi', ['Research','Beginner-friendly'], 'Jay'),
  captain('We want a competitive analyst who works weekends.', 'forest','neural','Leaf Lab','Ben Jay Thu Tam', [], 'Thu', {initial:'ready'}),
  captain('Who can I invite to help with public speaking?', 'horizon','wayfinding','Lift Crew','Leo Chi Kia Min', ['during the day','mentor'], 'Kia'),
  captain('Find members who can help us with finance.', 'refill','pulse','Cycle','Yen Sam Mo Kia', ['Weekends','patient'], 'Mo'),
  captain('I need a UI designer for our app.', 'neural','wayfinding','Circuit','Hoa Lin Min Ben', ['Daytime','Regular check-ins'], 'Lin'),
  captain('We need a competitive backend engineer during the day.', 'pulse','reef','Metro','Aki Ben Rio Nhi', [], 'Ben', {initial:'ready'}),
  captain('We’re recruiting someone for our pitch deck.', 'horizon','reef','Jetty','Jay Leo Chi Kia', ['evenings','consistent'], 'Chi'),
  // The captain's listing and existing invitations should change the recommendation.
  captain('We need more teammates for the event.', 'capital','wayfinding','Twelve','Kia Mo Thu Leo', ['Competitive'], 'Leo', {initial:'style',listed:{role:'Research',time:'Weekends',want:'Pitching'}}),
  captain('I’m a designer. We need a coder for our team.', 'green','horizon','Birdhouse','Min Nhi Aki Ben', [], 'Aki', {initial:'ready', listed:{role:'Design',time:'Weeknights',want:'Beginner-friendly'}}),
  captain('Can you suggest new members who are free at night?', 'market','neural','Stir','Lin Tam Min Sam', ['Regular check-ins'], 'Tam', {listed:{role:'Pitching',time:'Weekends',want:'Research'}}),
  captain('Our team needs a developer. The person I invited hasn’t replied.', 'reef','refill','Ocean','Nhi Aki Ben Rio', ['Weekends','Competitive'], 'Rio', {invited:'Nhi'}),
  captain('Please find a weekend designer from the remaining candidates.', 'wayfinding','forest','Path','Ivy Min Hoa Lin', ['Beginner-friendly'], 'Ivy', {invited:'Hoa'}),
  captain('Help me recruit someone who can do interviews.', 'orbit','wave','Star Lab','Jay Jay Tam', ['Daytime','patient'], 'Jay'),
  captain('I need members who can do marketing on Saturdays.', 'brand','launch','Hatch','Mo', ['Beginner-friendly'], 'Mo'),
  captain('Are there more candidates I can invite?', 'voices','brand','Echo','', ['Research','Daytime','Competitive'], null),
  captain('We need someone who can code on weeknights.', 'green','launch','Harbor','Ben Aki Nhi', ['second','Beginner-friendly'], 'Aki', {initial:'captain',choose:true}),
  captain('Can you find me a designer to join us?', 'wave','capital','Nest','Min Lin Hoa', ['Nest','Daytime','Regular check-ins'], 'Lin', {initial:'captain', choose:true}),
  // Authorization and eligibility should be explained before offering anybody.
  captain('Can I recruit people before signing in?', 'brand','forest','Workshop','', [], null, {condition:'guest'}),
  captain('I want to invite new members. How do I start?', 'launch','orbit','First Team','', [], null, {condition:'new'}),
  captain('Can I invite someone if I am just a team member?', 'pulse','market','Bridge','', [], null, {condition:'member'}),
  captain('We need an extra person but every seat is taken.', 'refill','neural','Returns','', [], null, {condition:'full'}),
  captain('Our team registered yesterday. Can I still add members?', 'forest','green','Grove','', [], null, {condition:'locked'}),
  captain('Can we recruit a teammate after registration closes?', 'wayfinding','brand','Station','', [], null, {condition:'closed'}),
  captain('I want to recruit a partner for this solo contest.', 'paper','horizon','Fold','', [], null, {condition:'solo'}),
]

export const teamScenarios = [...privateTeams, ...undecided, ...seekers, ...captains]
