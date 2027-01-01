import { version as engineVersion } from './version.mjs'
// Generated JS lives in the skill so a copied skill and an installed package run the same engine.
import { facts, ids, intents, roles, rules } from './catalog.mjs'
import { recommendMapping, type MappingRequest, type MappingResult } from './mapping.mjs'
export * from './mapping.mjs'
import type { derived } from './catalog.mjs'

export type Intent = typeof intents[number]
export type Role = typeof roles[number]
export type Fact = typeof facts[number]
export type Visual = typeof ids[number]
export type Family = 'charts' | 'diagrams' | 'sparklines' | 'alternatives'
export type Fields = Partial<Record<Role, string>>
export type Row = Readonly<Record<string, unknown>>
type Signal = Fact | typeof derived[number]

export interface Rule {
  id: Visual
  family: Family
  title: string
  why: string
  caution: string
  alternative: string
  path: string
  intents: Partial<Record<Intent, number>>
  mapping: Record<string, Role | `${Role}?`>
  requires?: readonly Signal[]
  byIntent?: Partial<Record<Intent, readonly Signal[]>>
  exclude?: Partial<Record<Signal, string>>
  adjust?: readonly (readonly [Signal, number, string])[]
}
export interface Profile {
  categoryCount?: number
  seriesCount?: number
  timeCount?: number
  maxLabelLength?: number
  hasNegative?: boolean
  hasMissing?: boolean
}
export interface Request {
  family?: Exclude<Family, 'alternatives'>
  intent?: Intent
  fields?: Fields
  facts?: readonly Fact[]
  rows?: readonly Row[]
  profile?: Profile
  prefer?: Visual
  limit?: number
}
export interface Candidate {
  id: Visual
  family: Family
  title: string
  score: number
  reasons: { points: number, reason: string }[]
  mapping: Record<string, string>
  caution: string
  alternative: string
  rule: string
}
export interface Result {
  version: string
  status: 'recommended' | 'needs-input'
  intent: Intent | null
  fields: Fields
  profile: Profile
  warnings: string[]
  question?: string
  basis?: string
  recommendation: Candidate | null
  alternatives: Candidate[]
  exclusions: { id: Visual, reasons: string[] }[]
}

const registry: readonly Rule[] = rules
export const catalog = () => structuredClone(registry)
export const vocabulary = () => ({ intents: [...intents], roles: [...roles], facts: [...facts], visuals: [...ids] })
const numeric = new Set(['value', 'target', 'threshold', 'critical', 'low', 'high', 'stdDev', 'x', 'y', 'size'])
const isRecord = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const absent = (v: unknown) => v == null || (typeof v === 'string' && !v.trim())

function guard(ok: unknown, message: string): asserts ok {
  if (!ok) throw new TypeError(message)
}

function validate(r: Request) {
  guard(Boolean(isRecord(r)), 'Expected a JSON object.')
  for (const key of Object.keys(r)) {
    guard(['family','intent','fields','facts','rows','profile','prefer','limit'].includes(key), 'Unknown option ' + key)
  }
  if (r.family !== undefined) {
    guard(['charts','diagrams','sparklines'].includes(r.family), 'Unknown visual family.')
    guard(r.intent === undefined, 'Choose a family for automatic selection or give an explicit intent.')
  }
  if (r.intent !== undefined) guard(intents.includes(r.intent), 'Unknown intent. Use vocabulary() for valid choices.')
  if (r.prefer !== undefined) guard(ids.includes(r.prefer), 'Unknown preferred visual.')
  if (r.limit !== undefined) guard(Number.isInteger(r.limit) && r.limit > 0, 'limit must be a positive integer.')
  if (r.facts !== undefined) guard(Array.isArray(r.facts) && r.facts.every(f => facts.includes(f)), 'Unknown fact or invalid facts array.')
  if (r.fields !== undefined) {
    guard(isRecord(r.fields), 'fields must be an object.')
    for (const [key, name] of Object.entries(r.fields)) {
      guard(roles.includes(key as Role) && typeof name === 'string' && name.trim(), 'Invalid field role or name at ' + key)
    }
  }
  if (r.rows !== undefined) {
    guard(Array.isArray(r.rows) && r.rows.length > 0 && r.rows.every(isRecord), 'rows must contain one or more records.')
    guard(r.profile === undefined, 'Use rows or profile, not both.')
  }
  if (r.profile !== undefined) {
    guard(isRecord(r.profile), 'profile must be an object.')
    for (const [k,v] of Object.entries(r.profile)) {
      const count = ['categoryCount','seriesCount','timeCount','maxLabelLength'].includes(k)
      guard(count ? typeof v === 'number' && Number.isSafeInteger(v) && v >= (k === 'maxLabelLength' ? 0 : 1) :
        ['hasNegative','hasMissing'].includes(k) && typeof v === 'boolean', 'Invalid profile field ' + k)
    }
  }
}

// Avoid implicit string-to-number conversions, host time zones and ambiguous date formats.
export function timeKey(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(v)) return
  const day = new Date(v.slice(0, 10))
  if (!Number.isFinite(+day) || day.toISOString().slice(0,10) !== v.slice(0,10)) return
  const t = Date.parse(v)
  return Number.isFinite(t) ? t : undefined
}
function infer(rows: readonly Row[], intent?: Intent): Fields {
  const names = new Set(rows.flatMap(row => Object.keys(row)))
  if (names.size > 2) return {}
  const fields: Fields = {}
  for (const key of names) {
    if (!key.trim()) return {}
    const values = rows.map(row => Object.hasOwn(row,key) ? row[key] : null).filter(v => !absent(v))
    if (!values.length) return {}
    const role = values.every(v => typeof v === 'number') ? 'value'
      : values.every(v => typeof v === 'string' && timeKey(v) !== undefined) ? 'time'
      : values.every(v => typeof v === 'string') ? 'category' : null
    if (!role || fields[role]) return {}
    fields[role] = key
  }
  if (!intent || !['compare','rank','composition','trend','change','distribution','spark-trend','spark-volume'].includes(intent)) return {}
  return fields.value ? fields : {}
}

// Automatic selection is opt-in. Match canonical names only. Never assume that
// unrelated numeric columns are measures or that percentages form a whole.
function canonical(rows: readonly Row[]): Fields {
  const keys = new Set(rows.flatMap(row => Object.keys(row)))
  const fields: Fields = {}
  for (const role of roles) if (keys.has(role)) fields[role] = role
  return fields
}

function decide(family: Request['family'], f: Fields, evidence: Set<Signal>): [Intent?, string?] {
  if (!family) return []
  if (family === 'diagrams') {
    if (f.step && (f.start || f.end)) return ['schedule','Task boundaries call for a schedule.']
    if (f.step && f.time) return ['chronology','Dated events form a timeline.']
    if (f.step && f.order) return f.owner
      ? ['handoffs','An ordered step list includes responsible owners.']
      : ['process','Step names and positions define a process.']
    if (!f.from || !f.to) return []
    if (evidence.has('states')) return evidence.has('authoritative-rules')
      ? ['allowed-transitions','An authoritative model defines permitted state changes.']
      : ['observed-transitions','Transitions need event evidence when no rule source is supplied.']
    if (evidence.has('messages')) return ['sequence','Messages need participants, labels and a send order.']
    if (evidence.has('branching')) return ['decisions','Branches distinguish decisions from generic links.']
    if (evidence.has('reporting-lines')) return ['reporting','The links identify reporting relationships.']
    if (evidence.has('hierarchical')) return ['hierarchy','The links describe containment.']
    if (evidence.has('prerequisites')) return ['dependencies','Links represent prerequisites.']
    if (evidence.has('payloads')) return ['data-flow','The labels describe exchanged data.']
    if (evidence.has('components')) return ['architecture','Links join system components.']
    return ['connections','Endpoints establish connections without asserting direction of authority or causation.']
  }
  if (f.time && f.value) {
    const spark = family === 'sparklines'
    if (f.target || f.threshold || f.critical || f.low || f.high || f.stdDev)
      return [spark ? 'spark-monitor' : 'monitor','The mapped references determine which comparisons are possible.']
    return [spark ? 'spark-trend' : 'trend',f.series ? 'Time, a measure and a series identifier support separate paths. Stacking requires confirmed parts.' : 'One measure over time shows a trend.']
  }
  if (family === 'sparklines') return []
  if (f.from && f.to && f.value && evidence.has('measured-flow')) return ['flow','Links carry measured quantities.']
  if (f.x && f.y) return ['relationship','Two numeric coordinates describe a relationship.']
  if (f.value && evidence.has('observations')) return ['distribution','Individual observations reveal a distribution.']
  if (f.category && f.value) {
    if (f.series) return ['matrix','Two categorical fields and one measure form a matrix.']
    if (evidence.has('parts')) return ['composition','Confirmed parts of a whole support composition. The category count affects which forms qualify.']
    return ['compare','One measure grouped by category supports a comparison. The number and length of labels affect the ranking.']
  }
  return []
}

function invalidTree(rows: readonly Row[], from: string, to: string): boolean {
  const parent = new Map<unknown,unknown>()
  for (const row of rows) {
    const a = row[from], b = row[to]
    if (absent(a) || absent(b)) continue
    if (parent.has(b) && parent.get(b) !== a) return true
    parent.set(b, a)
  }
  const done = new Set<unknown>()
  for (const node of parent.keys()) {
    const path = new Set<unknown>()
    let current = node
    while (parent.has(current) && !done.has(current)) {
      if (path.has(current)) return true
      path.add(current)
      current = parent.get(current)
    }
    for (const member of path) done.add(member)
  }
  return false
}

function inspect(rows: readonly Row[], fields: Fields, signals: Set<Signal>): Profile {
  const profile: Profile = { hasMissing: false }
  for (const [role, name] of Object.entries(fields)) {
    const distinct = new Set<unknown>()
    let timeType: string | undefined
    let positive = false
    for (const row of rows) {
      const v = Object.hasOwn(row, name) ? row[name] : null
      if (absent(v)) {
        profile.hasMissing = true
        continue
      }
      guard(typeof v === 'string' || typeof v === 'boolean' || Number.isFinite(v), 'Expected plain values for ' + role)
      if (numeric.has(role)) guard(typeof v === 'number', 'Expected finite numbers for ' + role)
      if (role === 'value' && typeof v === 'number') {
        if (v < 0) profile.hasNegative = true
        if (v > 0) positive = true
      }
      if (role === 'size' && Number(v) <= 0) signals.add('invalidSize')
      if (role === 'category') profile.maxLabelLength = Math.max(profile.maxLabelLength ?? 0, [...String(v)].length)
      if (['time','start','end'].includes(role)) {
        guard(!timeType || timeType === typeof v, 'Use one time representation for ' + role)
        timeType = typeof v
        const t = timeKey(v)
        guard(t !== undefined, 'Expected ISO date, zoned timestamp or numeric time for ' + role)
        distinct.add(t)
      } else distinct.add(v)
    }
    guard(distinct.size, 'No usable data for mapped role ' + role)
    if (role === 'value' && !positive && !profile.hasNegative) signals.add('zeroTotal')
    if (role === 'category') profile.categoryCount = distinct.size
    if (role === 'series') profile.seriesCount = distinct.size
    if (role === 'time') profile.timeCount = distinct.size
  }
  const { from, to, start, end, category, value } = fields
  if (from && to && invalidTree(rows, from, to)) signals.add('notTree')
  if (category && value && fields.series) {
    const positive = new Set(rows.filter(r => Number(r[value]) > 0).map(r => r[category]))
    if (rows.some(r => !positive.has(r[category]))) signals.add('emptyGroup')
  }
  if (start && end) {
    const units = new Set<string>()
    for (const row of rows) {
      const a = timeKey(row[start]), b = timeKey(row[end])
      if (a !== undefined) units.add(typeof row[start])
      if (b !== undefined) units.add(typeof row[end])
      if (a !== undefined && b !== undefined && a > b) signals.add('reversedDates')
    }
    guard(units.size <= 1, 'Use one time representation for all task boundaries.')
  }
  return profile
}

// Repeated periods across series are expected. Repeats within one series are ambiguous.
function inspectPeriods(rows: readonly Row[], fields: Fields, profile: Profile, signals: Set<Signal>) {
  const { time, value, series, target } = fields
  if (!time || !value) return
  const groups = new Map<unknown, { periods: Set<number>, readings: number }>()
  for (const row of rows) {
    const group = series ? row[series] : null
    const t = timeKey(row[time])
    if (t === undefined || (series && absent(group))) {
      signals.add('incompleteKey')
      continue
    }
    const history = groups.get(group) ?? { periods: new Set<number>(), readings: 0 }
    if (history.periods.has(t)) signals.add('duplicatePeriod')
    history.periods.add(t)
    if (!absent(row[value])) {
      history.readings++
      const field = (name?: string) => name && Object.hasOwn(row,name) ? row[name] as number : undefined
      const low = field(fields.low), high = field(fields.high)
      const limit = field(fields.threshold), critical = field(fields.critical)
      const sd = field(fields.stdDev), center = row[value] as number
      if (target && absent(row[target])) signals.add('unpairedTarget')
      if ((fields.low || fields.high) && (!Number.isFinite(low) || !Number.isFinite(high) || low! > high!))
        signals.add('invalidRange')
      if ((fields.threshold || fields.critical) && (!Number.isFinite(limit) ||
          (fields.critical && (!Number.isFinite(critical) || critical! < limit!)))) signals.add('invalidThreshold')
      if (fields.stdDev && (!Number.isFinite(sd) || sd! < 0 || !Number.isFinite(center + sd!) || !Number.isFinite(center - sd!)))
        signals.add('invalidSpread')
    }
    groups.set(group, history)
  }
  for (const history of groups.values()) {
    if (history.readings < 2) signals.add('shortHistory')
    if (history.periods.size !== profile.timeCount) profile.hasMissing = true
  }
}

function derive(p: Profile, fields: Fields, s: Set<Signal>) {
  const { categoryCount: n, seriesCount: k, timeCount: t } = p
  if (fields.category) s.add('grouped')
  if (fields.series && k !== 1) s.add('multipleSeries')
  if (k && k > 5) s.add('manySeries')
  if (p.hasNegative) s.add('negative')
  if (n === 1) s.add('singleCategory')
  if (n && n <= 5) s.add('fewCategories')
  if (n && n > 6) s.add('tooManySlices')
  if (n && n > 12) s.add('manyCategories')
  if ((p.maxLabelLength ?? 0) > 16) s.add('longLabels')
  if (t === 1) s.add('singleTime')
  if (t === 2) s.add('twoTimes')
  if (t && t > 48) s.add('denseTime')
}

function evaluate(rule: Rule, intent: Intent, fields: Fields, signals: Set<Signal>): Candidate | string[] {
  const base = rule.intents[intent]
  if (base === undefined) return ['Does not address ' + intent + '.']
  const problems = new Set<string>()
  const mapping: Record<string, string> = {}
  const required = new Map<string, string>()
  for (const [channel, token] of Object.entries(rule.mapping)) {
    const role = token.replace(/\?$/, '') as Role
    const name = fields[role]
    if (!name) {
      if (!token.endsWith('?')) problems.add('Missing field role ' + role + '.')
    } else {
      const prior = required.get(name)
      if (prior && prior !== role) problems.add('Use distinct fields for ' + prior + ' and ' + role + '.')
      required.set(name, role)
      mapping[channel] = name
    }
  }
  for (const fact of [...rule.requires ?? [], ...rule.byIntent?.[intent] ?? []]) {
    if (!signals.has(fact)) problems.add('Needs evidence for ' + fact + '.')
  }
  for (const [signal, reason] of Object.entries(rule.exclude ?? {})) {
    if (signals.has(signal as Signal)) problems.add(reason)
  }
  if (problems.size) return [...problems]
  const reasons = [{ points: base, reason: rule.why }]
  for (const [condition, points, reason] of rule.adjust ?? []) {
    if (signals.has(condition)) reasons.push({ points, reason })
  }
  const score = reasons.reduce((total, term) => total + term.points, 0)
  return { id: rule.id, title: rule.title, family: rule.family, mapping, score,
    reasons, caution: rule.caution, alternative: rule.alternative, rule: rule.path }
}

export function recommend(input: MappingRequest): MappingResult
export function recommend(input: Request): Result
export function recommend(input: Request | MappingRequest): Result | MappingResult {
  if (input && typeof input === 'object' && 'mapping' in input) return recommendMapping(input)
  validate(input)
  const { rows, family, prefer, limit = 3 } = input
  const signals = new Set<Signal>(input.facts)
  const fields = input.fields ? { ...input.fields } : rows ? family ? canonical(rows) : infer(rows, input.intent) : {}
  const [goal, basis] = decide(family, fields, signals)
  const intent = input.intent ?? goal
  const profile = rows ? inspect(rows, fields, signals) : { ...input.profile }
  if (rows || Object.keys(fields).length) signals.add('records')
  derive(profile, fields, signals)
  if (rows && (intent?.startsWith('spark-') || intent === 'monitor')) inspectPeriods(rows, fields, profile, signals)
  const warnings: string[] = []
  if (rows && !input.fields && Object.keys(fields).length) warnings.push('Inferred field roles. Check their meaning before drawing.')
  if (signals.has('negative') && signals.has('parts')) {
    signals.delete('parts')
    warnings.push('Negative values contradict the parts assumption.')
  }
  if (profile.hasMissing) warnings.push('Missing observations must remain visible as gaps or unknowns. Never silently convert them to zero.')
  if (intent === 'observed-transitions') warnings.push('These paths describe observations. Other paths may be allowed.')
  const result: Result = { version: engineVersion, status: 'needs-input', intent: intent ?? null,
    fields, profile, warnings, ...(basis ? { basis } : {}), recommendation: null, alternatives: [], exclusions: [] }
  if (!intent) {
    result.question = family ? 'Which fields and evidence describe the ' + family + ' input? Supply a role mapping or choose an intent.' : 'What should the reader learn or decide?'
    return result
  }
  if ((profile.seriesCount ?? 0) > 1 && !fields.series &&
      (intent.startsWith('spark-') || ['monitor','trend','compare','composition','rank','matrix','change'].includes(intent))) {
    result.question = 'Which field identifies the ' + profile.seriesCount + ' series?'
    warnings.push('The profile describes multiple series but the mapping would collapse them.')
    return result
  }
  const candidates: Candidate[] = []
  for (const rule of registry) {
    if (rule.intents[intent] === undefined && rule.id !== prefer) continue
    if (family && rule.family !== family) continue
    const outcome = evaluate(rule, intent, fields, signals)
    if (Array.isArray(outcome)) result.exclusions.push({ id: rule.id, reasons: outcome })
    else candidates.push(outcome)
  }
  candidates.sort((a,b) => b.score - a.score || (a.id < b.id ? -1 : 1))
  const chosen = candidates.find(c => c.id === prefer)
  if (prefer && !chosen) warnings.push('Preference ' + prefer + ' is ineligible. See exclusions.')
  if (!candidates.length) {
    result.question = intent === 'allowed-transitions' && !signals.has('authoritative-rules')
      ? 'Which policy or configuration specifies the permitted transitions?'
      : 'What fields or supporting evidence can you provide for ' + intent + '? See exclusions.'
    return result
  }
  if (chosen) {
    candidates.splice(candidates.indexOf(chosen), 1)
    candidates.unshift(chosen)
  }
  const best = candidates[0]!
  if (best.id === 'table' && intent !== 'lookup') warnings.push('The table preserves available records. Check missing roles before drawing a chart.')
  if (!rows && (best.family === 'charts' || best.family === 'sparklines')) warnings.push('Metadata only. Verify signs, coverage and units before rendering.')
  if (intent === 'monitor' || intent === 'spark-monitor') {
    const eligible = [...candidates].sort((a,b) => b.score - a.score).map(c => c.title.toLowerCase())
    if (family && eligible.length > 1) result.basis = 'The default order for these inputs is ' + eligible.join(', ') + '.'
    if (fields.stdDev) warnings.push('Use the matching mean as value for a standard deviation band. This band is descriptive.')
    if (candidates.length > 1) warnings.push('Each recommendation shows its mapped reference fields only. Compare alternatives for other references.')
  }
  if (chosen && candidates[1] && chosen.score < candidates[1].score) warnings.push('Explicit preference overrides the score order.')
  if (candidates.some(c => c !== best && c.score === best.score)) warnings.push('Several candidates share the selected score.')
  return { ...result, status: 'recommended', recommendation: best, alternatives: candidates.slice(1, limit) }
}
