// Every curriculum and assessment has an immutable identity. A saved
// selection must survive renames and changes to depth, layout or scope.
export function identify(net) {
  return new Map(net.nodes.map((node) => [node, node.action.id]))
}
export function neighborhood(net, lens) {
  const keys = identify(net)
  if (!lens?.start) return null
  const start = net.nodes.find((n) => keys.get(n) === lens.start)
  const end = net.nodes.find((n) => keys.get(n) === lens.end)
  if (!start) return null
  const adjacent = new Map(net.nodes.map((n) => [n, []]))
  for (const l of net.links) {
    adjacent.get(l.source)?.push([l.target, l])
    adjacent.get(l.target)?.push([l.source, l])
  }
  const nodes = new Set([start]),
    edges = new Set(),
    previous = new Map(),
    distance = new Map([[start, 0]])
  const queue = [start]
  for (const a of queue) {
    if (a === end) break
    if (!end && distance.get(a) >= lens.hops) continue
    for (const [b, l] of adjacent.get(a)) {
      if (distance.has(b)) continue
      previous.set(b, [a, l])
      distance.set(b, distance.get(a) + 1)
      queue.push(b)
    }
  }
  const path = []
  if (end) {
    nodes.add(end)
    if (distance.has(end)) {
      for (let b = end; b !== start;) {
        const [a, l] = previous.get(b)
        path.unshift({ a, b, link: l })
        edges.add(l)
        nodes.add(a)
        b = a
      }
    }
  } else {
    for (const n of queue) nodes.add(n)
    for (const l of net.links) if (nodes.has(l.source) && nodes.has(l.target)) edges.add(l)
  }
  return {
    nodes,
    edges,
    start,
    end,
    path,
    connected: !end || distance.has(end),
    isolate: lens.isolate,
  }
}
export function band(z, a, b) {
  const t = Math.max(0, Math.min(1, (z - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export function cameraFor(nodes, cam, w, h) {
  if (!nodes.length) return cam
  const coords = nodes.map((n) => [(n.u - w / 2 - cam.x) / cam.z, (n.v - h / 2 - cam.y) / cam.z])
  const bounds = [0, 1].map((k) => {
    const v = coords.map((p) => p[k])
    return [Math.min(...v), Math.max(...v)]
  })
  const [[x, X], [y, Y]] = bounds
  const z = Math.max(0.1, Math.min(4, (w - 64) / Math.max(1, X - x), (h - 82) / Math.max(1, Y - y)))
  return { x: (-(x + X) * z) / 2, y: (-(y + Y) * z) / 2, z }
}
