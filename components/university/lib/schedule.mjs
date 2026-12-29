// A reminder to retrieve a learned objective is different from a new
// objective. Keep blocked and unassessed work out of the review count.
export function studyPlan(graph, now, fieldId = '') {
  const ready = [], upcoming = [], fresh = [], blocked = []
  const latest = new Map()
  for (const leaf of graph.leaves) {
    const field = leaf.path[0]
    if (fieldId && field !== fieldId) continue
    const last = leaf.attempts.findLast(a => a.review !== 'reject')?.at ?? 0
    latest.set(field, Math.max(last, latest.get(field) ?? 0))
    if (leaf.blocked.length) blocked.push(leaf)
    else if (leaf.due === null) fresh.push(leaf)
    else if (leaf.due <= now) ready.push(leaf)
    else upcoming.push(leaf)
  }
  const firstDue = (a, b) => a.due - b.due
  ready.sort(firstDue)
  upcoming.sort(firstDue)
  fresh.sort((a, b) => latest.get(b.path[0]) - latest.get(a.path[0]))
  return { ready, upcoming, fresh, blocked, next: ready[0] ?? fresh[0] ?? null }
}

export function studyDestinations(graph, now) {
  const next = new Map()
  for (const field of graph.fields) {
    const plan = studyPlan({ leaves:field.leaves.map(id => graph.index.get(id)) }, now)
    next.set(field.id, {
      objective:plan.next?.id ?? null,
      due:plan.ready.length,
      reviewAt:(plan.ready[0] ?? plan.upcoming[0])?.due ?? null,
      activeAt:field.attempts.findLast(a => a.review !== 'reject')?.at ?? null,
    })
  }
  return next
}
