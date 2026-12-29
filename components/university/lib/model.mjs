export const states = ['Unassessed', 'Partial', 'Covered', 'Mastered', 'Demonstrated mastery']
export const colors = ['#737471', '#999b96', '#bbbbba', '#dde2cf', '#f9ffe5']
export const methods = [
  'Systems map',
  'First principles',
  'Worked example',
  'Retrieval',
  'Project',
  'Oral defense',
]
export const criteria = ['mechanism', 'reasoning', 'application', 'limits']
export const day = 86400000
export const percent = (part, total) => (total ? Math.round((100 * part) / total) : 0)
export const passed = (a) =>
  a.support === 'Independent' && criteria.every((k) => a.scores[k] >= 3)
// A supported attempt records practice even with a perfect score. The
// independent rubric and review rules still determine the mastery level.
export function attemptGroup(a) {
  if (a.review === 'reject') return 'Excluded'
  if (a.support !== 'Independent') return 'Practice'
  return passed(a) ? 'Passed' : 'Needs work'
}
export function attemptLabel(a) {
  const group = attemptGroup(a)
  if (group === 'Passed') return 'Independent pass'
  if (group === 'Practice') return a.support === 'Guided' ? 'Guided practice' : 'Prompted practice'
  return group
}
export const score = (a) =>
  Math.round((criteria.reduce((t, k) => t + a.scores[k], 0) * 100) / 16)
export const defaultProfile = {
  approach: 'Whole system first',
  format: 'Diagram and text',
  pace: 'One objective at a time',
  goals: '',
  preferences: '',
}
export const empty = () => ({
  profile: defaultProfile,
  nodes: [],
  attempts: [],
  links: [],
  revision: 0,
})
export function replay(events) {
  const state = empty()
  for (const e of events) {
    const { data, kind } = e
    if (kind === 'profile') state.profile = data
    if (kind === 'add') state.nodes.push(...data.nodes.map((n) => ({ ...n })))
    if (kind === 'edit')
      Object.assign(
        state.nodes.find((n) => n.id === data.id),
        data.changes,
      )
    if (kind === 'link') state.links.push(data)
    if (kind === 'assess') state.attempts.push({ ...data, at: e.at, actor: e.actor, id: e.id })
    if (kind === 'review')
      Object.assign(
        state.attempts.find((a) => a.id === data.attempt),
        { review: data.decision, reviewedAt: e.at, comment: data.comment },
      )
    state.revision++
  }
  return state
}
export function snapshot(state, record, revision) {
  if (revision === null) return state
  if (record) return replay(record.events.slice(0, revision))
  return { ...state, attempts: state.attempts.slice(0, revision) }
}
export function analyze(state, now = Date.now()) {
  const all = state.nodes.map((n) => ({
    ...n,
    children: [],
    attempts: [],
    needs: [],
    related: [],
  }))
  const index = new Map(all.map((n) => [n.id, n]))
  const fields = all.filter((n) => !n.parent)
  for (const n of all) {
    const p = index.get(n.parent)
    p?.children.push(n)
    n.path = p ? [...p.path, n.id] : [n.id]
  }
  for (const a of state.attempts) index.get(a.node).attempts.push(a)
  for (const { from, to, type } of state.links) {
    const a = index.get(from),
      b = index.get(to)
    if (type === 'requires') a.needs.push(to)
    else {
      a.related.push(to)
      b.related.push(from)
    }
  }
  for (const n of all.toReversed()) {
    if (n.type === 'objective') {
      n.leaves = [n.id]
      const valid = n.attempts.filter((a) => a.review !== 'reject')
      const a = valid.at(-1)
      const wins = valid.filter(passed)
      const previous = wins.find(
        (b) => a && a.at - b.at >= 7 * day && b.evidence !== a.evidence && b.task !== a.task,
      )
      n.level = !a
        ? 0
        : !passed(a)
          ? criteria.every((k) => a.scores[k] >= 2)
            ? 2
            : 1
          : a.transfer && a.review === 'accept' && previous
            ? 4
            : 3
      n.due = a ? a.at + day * [0, 1, 3, 7, 30][n.level] : null
      n.pending = !!(a && passed(a) && a.transfer && previous && !a.review)
    } else {
      n.leaves = n.children.flatMap((c) => c.leaves)
      n.attempts = n.children.flatMap((c) => c.attempts).sort((a, b) => a.at - b.at)
      const low = Math.min(...n.children.map((c) => c.level))
      n.level = !n.children.some((c) => c.level) ? 0 : Math.max(1, low)
    }
    n.counts = states.map((_, i) => n.leaves.filter((id) => index.get(id).level === i).length)
    n.complete = n.counts[3] + n.counts[4]
    n.progress = percent(n.complete, n.leaves.length)
    n.accepted =
      n.type === 'objective'
        ? n.level >= 3 &&
          n.attempts.findLast((a) => a.review !== 'reject')?.review === 'accept'
        : n.children.every((c) => c.accepted)
    n.phaseResult =
      n.type !== 'phase'
        ? null
        : n.level === 4
          ? 'Demonstrated'
          : n.accepted
            ? 'Passed and reviewed'
            : n.level >= 3
              ? 'Passed · review pending'
              : n.level
                ? 'In progress'
                : 'Unassessed'
  }
  const leaves = all.filter((n) => n.type === 'objective')
  for (const n of leaves) n.blocked = n.needs.filter((id) => index.get(id).level < 3)
  const queue = leaves
    .filter((n) => !n.blocked.length && (!n.due || n.due <= now))
    .sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity))
  return { fields, index, all, leaves, queue }
}
export function telemetry(attempts, dayAt = (at) => new Date(at).toISOString().slice(0, 10)) {
  const valid = attempts.filter((a) => a.review !== 'reject')
  function summarize(list) {
    const wins = list.filter(passed).length
    return {
      attempts: list.length,
      passes: wins,
      passRate: percent(wins, list.length),
      mean: list.length ? Math.round(list.reduce((s, a) => s + score(a), 0) / list.length) : 0,
      transferPasses: list.filter((a) => a.transfer && passed(a)).length,
    }
  }
  return {
    ...summarize(valid),
    methods: methods.map((method) => ({
      method,
      ...summarize(valid.filter((a) => a.method === method)),
    })),
    rubric: Object.fromEntries(
      criteria.map((k) => [
        k,
        percent(
          valid.reduce((s, a) => s + a.scores[k], 0),
          valid.length * 4,
        ),
      ]),
    ),
    weeks: [
      ...Map.groupBy(valid, (a) => {
        const d = new Date(dayAt(a.at) + 'T12:00:00Z')
        d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
        return d.toISOString().slice(0, 10)
      }),
    ].map(([week, list]) => ({ week, ...summarize(list) })),
  }
}
export function diagram(graph, id) {
  const nodes = graph.all.filter((n) => n.path.includes(id))
  const ids = new Map(nodes.map((n, i) => [n.id, 'n' + i]))
  const lines = ['flowchart TD']
  for (const n of nodes) {
    const key = ids.get(n.id)
    lines.push(
      key + '["' + n.title.replace(/[^\p{L}\p{N} .,:_-]/gu, ' ') + '"]',
      'style ' + key + ' fill:' + '#000000' + ',stroke:' + colors[n.level] + ',color:#ededee',
    )
    if (ids.has(n.parent)) lines.push(ids.get(n.parent) + ' --> ' + key)
    for (const req of n.needs)
      if (ids.has(req)) lines.push(ids.get(req) + ' -. prerequisite .-> ' + key)
  }
  return lines.join('\n')
}
