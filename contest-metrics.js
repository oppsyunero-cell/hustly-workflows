// One entry is one competing team or solo submission. Experience is the
// simulated % of entries with at least one previously shortlisted finalist.
export function estimate(event) {
  if (event.org || event.external || !event.field) return
  const { entries, places, experienced, people } = event.field
  if (
    !Number.isSafeInteger(entries) ||
    !Number.isSafeInteger(places) ||
    places < 1 ||
    entries < places ||
    !Number.isSafeInteger(people) ||
    people < entries ||
    !Number.isFinite(experienced) ||
    experienced < 0 ||
    experienced > 100
  )
    return

  // Transparent demo heuristic. One extra entry per experienced entry is
  // the most weight prior experience can add. This is not a probability.
  const perPlace = entries / places
  const pressure = perPlace * (1 + experienced / 100)
  const level = pressure <= 10 ? 'Low' : pressure <= 25 ? 'Moderate' : 'High'
  return { ...event.field, perPlace, pressure, level }
}

export function fieldSummary(field) {
  return [
    field.entries.toLocaleString('en-US') + ' entries',
    field.places + (field.places === 1 ? ' award' : ' awards'),
    field.experienced + '% prior finalists',
  ].join(' · ')
}
