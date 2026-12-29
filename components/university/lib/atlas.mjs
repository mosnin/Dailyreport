// Project a reviewed curriculum onto Orbit's library and Graph lab layouts.
// Nodes here are disposable copies. D3 mutates them, never the signed source.
import { colors, states, passed } from './model.mjs'
import { embed } from './lab/terrain.js'
export const layouts = [
  'Clusters',
  'Force',
  'Matrix',
  'Timeline',
  'Terrain',
  'Radial',
  'Hierarchy',
  'Geographic',
]
export const descriptions = {
  Clusters:
    'Each cluster is a field of study. Smaller points show its topics, objectives and evidence.',
  Force: 'Connected subjects pull together. Drag empty space to rotate in three dimensions.',
  Matrix:
    'Read left to right in curriculum order. Each field starts a new branch of phases, objectives and evidence.',
  Radial:
    'Follow the curriculum in order around the circle. Links crossing the center connect distant branches.',
  Terrain:
    'Height reflects independent mastery and volume of evidence. Nearby points share connections.',
  Hierarchy:
    'Read from field through phase, system and subsystem to each objective and its evidence.',
  Timeline:
    'Earlier assessments appear above later ones. Undated objectives are in the middle.',
  Geographic:
    'The map uses coordinates in page text. Add a line like “Geo: 42.36, -71.09” to place a page. Your device location stays private.',
}
export const swatches = [
  '#f9ffe5', '#bdbfb8', '#e5e6df', '#a4a89e', '#f0f4e7',
  '#d3d5cb', '#999d95', '#ffffff', '#c2c9b3', '#dbded6',
]
export const types = ['field', 'phase', 'system', 'subsystem', 'objective', 'evidence']
export const defaults = {
  layout: 'Clusters',
  tint: 'Field',
  hidden: [],
  status: -1,
  depth: 5,
  relation: 'All',
  size: 'Scope',
  scale: 100,
  labels: 2,
  arcs: false,
  gravity: false,
  bundle: false,
  flow: false,
  slice: 100,
  anchors: false,
  waves: false,
  well: false,
  lens: false,
  lod: false,
  gpu: false,
  sound: false,
  haptics: false,
}
export const fieldColor = (graph, id) =>
  swatches[
    Math.max(
      0,
      graph.fields.findIndex((n) => n.id === id),
    ) % swatches.length
  ]
export function position(context) {
  const m = /^\s*Geo:\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*$/im.exec(
    context || '',
  )
  if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) return
  return [+m[2] / 180, -m[1] / 90]
}
function attemptLevel(a, n) {
  if (a.review === 'reject') return 0
  if (passed(a))
    return n.level === 4 && n.attempts.findLast((row) => row.review !== 'reject')?.id === a.id
      ? 4
      : 3
  return Math.min(...Object.values(a.scores)) >= 2 ? 2 : 1
}
function color(opt, group, level) {
  return opt.tint === 'Mastery' ? colors[level] : opt.tint === 'Monochrome' ? '#c7c7ca' : group
}
const utcDay = (at) => new Date(at).toISOString().slice(0, 10)
export function atlas(graph, state, root, opt = defaults, dayAt = utcDay) {
  const nameForDay = (at) => (at ? dayAt(at) : '')
  const { layout, hidden, status, depth, relation } = opt
  const lab = layout !== 'Clusters'
  const sources = root ? [root] : graph.fields.filter((f) => !hidden.includes(f.id))
  const visible = new Set()
  for (const f of sources) {
    for (const leaf of f.leaves) {
      const n = graph.index.get(leaf)
      if (status >= 0 && n.level !== status) continue
      for (const id of n.path) visible.add(id)
    }
  }
  const nodes = [],
    links = [],
    byId = new Map(),
    branches = new Map(),
    ranks = new Map()
  function add(n, id, at, attempt) {
    const i = nodes.length
    const level = attempt ? 5 : n.path.length - 1
    const type = types[level]
    const owner = n.path[0]
    const group = fieldColor(graph, owner)
    const grade = attempt ? attemptLevel(attempt, n) : n.level
    const result = attempt
      ? attempt.review === 'reject'
        ? 'Excluded'
        : passed(attempt)
          ? 'Passed'
          : 'Not passed'
      : undefined
    const parent = byId.get(attempt ? n.id : n.parent)
    const geo = position(n.context) || parent?.geo
    const node = {
      i,
      r: [11.5, 6.3, 4.5, 3.6, 2.45, 1.5][level],
      type: type[0].toUpperCase() + type.slice(1),
      name: attempt ? attempt.method + ' · ' + nameForDay(at) : n.title,
      color: color(opt, group, grade),
      children: [],
      level,
      geo,
      score: n.complete / Math.max(n.leaves.length, 1) / Math.max(1, visible.size),
      energy: Math.min(
        0.02,
        (attempt ? +passed(attempt) : n.progress / 100) * 0.015 +
          0.0005 * Math.min(10, n.attempts.length),
      ),
      date: nameForDay(at),
      caption:
        result || (n.type === 'objective' ? states[n.level] : n.progress + '% mastered'),
      action: { id, node: n.id, attempt: attempt?.id },
      owner,
      detail: attempt
        ? result + ' · ' + n.title
        : n.type === 'objective'
          ? states[n.level] +
            ' · ' +
            n.attempts.length +
            (n.attempts.length === 1 ? ' attempt' : ' attempts')
          : n.complete + ' of ' + n.leaves.length + ' mastered · ' + states[n.level],
    }
    if (!parent) node.part = 'root'
    if (level === 0) node.r = Math.min(17, 8.5 + Math.sqrt(n.leaves.length) * 0.99)
    if (level === 1) node.r = Math.min(10, 5 + Math.sqrt(n.leaves.length) * 0.72)
    byId.set(id, node)
    nodes.push(node)
    if (!ranks.has(level)) ranks.set(level, [])
    ranks.get(level).push(node)
    if (parent)
      links.push({
        source: parent,
        target: node,
        kind: attempt ? 'assessed by' : 'contains',
        confidence: 1,
      })
    // In the library, a field is the hub. Orbit distributes branch heads
    // around it and groups smaller members around the nearest head. Edges
    // always follow the exact original parent, even for deep subtrees.
    if (!lab && parent) {
      const head = byId.get(owner)
      if (level <= 3 || (root && level === 4)) {
        head.children.push(node)
        branches.set(id, node)
      } else {
        const b =
          branches.get(n.path[root ? 4 : 3]) ||
          branches.get(n.path[2]) ||
          branches.get(n.path[1])
        ;(b || head).children.push(node)
      }
    }
  }
  // Tree order is semantic, including phases appended after other fields.
  function walk(n) {
    if (visible.has(n.id) && n.path.length <= depth + 1) {
      add(n, n.id, n.attempts[0]?.at)
      if (depth === 5 && n.type === 'objective')
        for (const a of n.attempts) add(n, 'attempt:' + a.id, a.at, a)
      n.children.forEach(walk)
    }
  }
  sources.forEach(walk)
  for (const l of state.links) {
    const a = byId.get(l.from),
      b = byId.get(l.to)
    if (
      !a ||
      !b ||
      relation === 'Structure' ||
      (relation === 'Prerequisites' && l.type !== 'requires') ||
      (relation === 'Related' && l.type !== 'related')
    )
      continue
    links.push({
      source: a,
      target: b,
      kind: l.type === 'requires' ? 'requires' : 'related to',
      weak: true,
      confidence: l.type === 'requires' ? 0.86 : 0.6,
    })
  }
  if (opt.size === 'Connections') {
    const deg = new Map()
    for (const l of links)
      for (const n of [l.source, l.target]) deg.set(n, (deg.get(n) || 0) + 1)
    for (const n of nodes) n.r = 1.6 + Math.sqrt(deg.get(n) || 1) * 1.68 + (!n.level ? 6 : 0)
  }
  if (opt.size === 'Uniform') for (const n of nodes) n.r = 3.4
  // Partition each branch recursively. A field and all its descendants
  // stay in the same interval, including a branch with many assessments.
  const subtrees = new Map(nodes.map((n) => [n, []]))
  for (const link of links) if (!link.weak) subtrees.get(link.source).push(link.target)
  function branch(members, left, right) {
    const span = (right - left) / Math.max(1, members.length)
    members.forEach((n, i) => {
      n.tree = [left + (i + 0.5) * span, (n.level + 0.5) / ranks.size - 0.5]
      branch(subtrees.get(n), left + i * span, left + (i + 1) * span)
    })
  }
  branch(
    nodes.filter((n) => n.level === 0),
    -0.5,
    0.5,
  )
  const unplaced = nodes.filter((n) => !n.geo)
  unplaced.forEach((n, i) => {
    n.unplaced = [i, unplaced.length]
  })
  if (layout === 'Terrain') {
    const embeddings = embed(
      links.map((l) => ({
        kind: 'assert',
        confidence: l.confidence,
        roles: [{ name: l.source.action.id }, { name: l.target.action.id }],
      })),
    )
    for (const n of nodes) n.latent = embeddings.get(n.action.id)?.slice(0, 2)
  }
  const days = [...new Set(nodes.map((n) => n.date).filter(Boolean))].sort()
  const rank = new Map(days.map((d, i) => [d, (i + 0.5) / days.length]))
  for (const n of nodes) n.stratum = rank.get(n.date) ?? 0.5
  const hubs = lab ? nodes.slice() : nodes.filter((n) => n.level === 0)
  const groups = graph.fields.slice(0, 10).map((n) => n.title)
  return {
    nodes,
    links,
    hubs,
    byId,
    groups,
    lab,
    level: root ? 3 : 0,
    visible,
    days,
    placed: nodes.length - unplaced.length,
  }
}
