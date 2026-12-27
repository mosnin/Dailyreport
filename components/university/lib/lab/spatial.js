// Orbit spatial projections. The curriculum adapter supplies semantic depth,
// assessment dates and explicitly authored coordinates.
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
export const identity = (n) => n.action?.id || n.type + '|' + n.name
export function location3(n, w, h, opt) {
  const { x, y, z } = n
  switch (opt.layout) {
    case 'Terrain':
      return n.latent
        ? [clamp(n.latent[0] * 1.1, -0.43, 0.43) * w, y, n.latent[1] * 350]
        : [x, y, z]
    case 'Timeline':
      return [x, (n.stratum - 0.5) * h * 0.8, z]
    case 'Geographic': {
      if (n.geo) return [n.geo[0] * w * 0.43, (n.geo[1] * 0.32 - 0.09) * h, 0]
      if (!n.unplaced) return [x, h * 0.415, z]
      const [i, total] = n.unplaced
      const rows = Math.min(7, Math.ceil(total / Math.max(1, Math.floor(w / 14))))
      const columns = Math.ceil(total / rows)
      return [
        (((i % columns) + 0.5) / columns - 0.5) * w * 0.9,
        (0.29 + ((Math.floor(i / columns) + 0.5) / rows) * 0.145) * h,
        z,
      ]
    }
    case 'Hierarchy':
      return [n.tree[0] * w * 0.9, n.tree[1] * h * 0.85, z * 0.4]
    default:
      return [x, y, z]
  }
}
export function bend(a, b, confidence, arcs, bundle, w, h) {
  const k = bundle ? 0.46 : 0
  return [
    (a.u + b.u) * 0.5 * (1 - k) + w * 0.5 * k,
    (a.v + b.v) * 0.5 * (1 - k) + h * 0.5 * k - (arcs ? 12 + 50 * (1 - (confidence ?? 1)) : 0),
  ]
}
export function wave(d, age, count) {
  if (age < 0 || age > 850 || count <= 0) return 0
  return (12 * Math.exp(-(((d - age * 0.34) / 42) ** 2)) * (1 - age / 850)) / Math.sqrt(count)
}
export function aggregate(nodes, size = 35) {
  const groups = new Map()
  for (const n of nodes) {
    const k = Math.floor(n.u / size) + ',' + Math.floor(n.v / size)
    const bin = groups.get(k)
    if (bin) {
      bin.count++
      bin.R = Math.min(16, Math.hypot(bin.R, n.R))
    } else groups.set(k, { ...n, count: 1 })
  }
  return [...groups.values()]
}
export function flight(net, start, length = 8) {
  const seen = new Set(),
    list = [],
    next = [start || net.nodes[0]]
  while (next.length && list.length < length) {
    const n = next.shift()
    if (!n || seen.has(n)) continue
    list.push(n)
    seen.add(n)
    const candidates = net.links
      .flatMap((l) => (l.source === n ? [l.target] : l.target === n ? [l.source] : []))
      .filter((x) => !seen.has(x))
    next.length = 0
    next.push(...candidates.sort((a, b) => (b.energy || 0) - (a.energy || 0) || b.r - a.r))
  }
  return list
}
