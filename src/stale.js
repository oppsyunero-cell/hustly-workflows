// "Use rules value" changes one structured field. The timeline, summary and
// eligibility were written earlier, so they can still carry the old value.
// Move timeline dates that match the old deadline exactly, and warn about
// free text that still mentions the old value instead of rewriting it.
const deadlines = ['registration_deadline', 'submission_deadline']
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const exact = (s) => new RegExp('(?<!\\d)' + s + '(?!\\d)')

function datePatterns(iso) {
  const [y, m, d] = iso.split('-')
  const forms = [iso, `${d}/${m}/${y}`, `${+d}/${+m}/${y}`, `${d}/${m}`, `${+d}/${+m}`]
  return [...new Set(forms)].map((f) => ({ label: f, re: exact(escape(f)) }))
}

function teamPatterns(min, max) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min === max) return []
  const label = `${min}–${max}`
  return [{ label, re: exact(`${min}\\s*(?:–|—|-|đến|tới|to)\\s*${max}`) }]
}

export function staleMentions(draft, field, old) {
  let patterns = []
  if (deadlines.includes(field) && typeof old === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(old))
    patterns = datePatterns(old)
  else if (field === 'min') patterns = teamPatterns(old, draft.max)
  else if (field === 'max') patterns = teamPatterns(draft.min, old)
  if (!patterns.length) return []
  const texts = {
    summary: [draft.summary || ''],
    eligibility: Array.isArray(draft.eligibility) ? draft.eligibility : [],
  }
  const out = []
  for (const [name, list] of Object.entries(texts)) {
    const hit = patterns.find((p) => list.some((t) => p.re.test(t)))
    if (hit)
      out.push({
        severity: 'warning',
        field: name,
        message: `Rules value applied, but the ${name} still says "${hit.label}". Update it to match the rules.`,
      })
  }
  return out
}

export function applyRuleValue(draft, field, value) {
  const old = draft[field]
  const next = { ...draft, [field]: value }
  if (deadlines.includes(field) && old && old !== value && Array.isArray(draft.timeline))
    next.timeline = draft.timeline.map((row) =>
      row.date === old ? { ...row, date: value } : row,
    )
  const issues = draft.issues || []
  const fresh = staleMentions(draft, field, old).filter(
    (w) => !issues.some((x) => x.field === w.field && x.message === w.message),
  )
  if (fresh.length) next.issues = [...issues, ...fresh].slice(0, 20)
  return next
}
