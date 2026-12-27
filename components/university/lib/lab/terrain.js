// Orbit terrain uses stable curriculum IDs instead of provider names.
const participantKey = (p) => p.name
// Learn a compact embedding by fitting skip-gram pairs from weighted
// random walks. A fixed seed and sorted names make comparisons repeatable.
export function embed(rows, dim = 12) {
  const links = new Map()
  for (const r of rows)
    if (r.kind === 'assert' && !r.negated) {
      const parts = r.roles.map(participantKey)
      for (const a of parts) {
        if (!links.has(a)) links.set(a, [])
        for (const b of parts) if (a !== b) links.get(a).push([b, Math.max(0.001, r.confidence)])
      }
    }
  const names = [...links.keys()].sort(),
    m = names.length
  let s = 1089
  const rand = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
  const vectors = () =>
    new Map(names.map((n) => [n, Array.from({ length: dim }, () => rand() - 0.5)]))
  const A = vectors(),
    B = vectors()
  const fit = (a, b, y) => {
    const l = A.get(a),
      r = B.get(b)
    let v = 0
    for (let j = 0; j < dim; j++) v += l[j] * r[j]
    const delta = 0.045 * (y - 1 / (1 + Math.exp(-v)))
    for (let j = 0; j < dim; j++) {
      const old = l[j]
      l[j] += delta * r[j]
      r[j] += delta * old
    }
  }
  for (const [name, list] of links)
    links.set(
      name,
      list.filter(([n]) => A.has(n)).sort((a, b) => a[0].localeCompare(b[0])),
    )
  for (let epoch = 0; epoch < Math.min(28, Math.max(3, Math.ceil(9000 / m))); epoch++)
    for (const n of names) {
      let v = n
      for (let step = 0; step < 3; step++) {
        const list = links.get(v)
        if (!list.length) break
        let t = rand() * list.reduce((sum, e) => sum + e[1], 0)
        v = (list.find((e) => (t -= e[1]) <= 0) || list.at(-1))[0]
        fit(n, v, 1)
        for (let k = 0; k < 3; k++) {
          const other = names[Math.floor(rand() * m)]
          if (other !== v) fit(n, other, 0)
        }
      }
    }
  for (const [k, a] of A) {
    const scale = Math.hypot(...a) || 1
    A.set(
      k,
      a.map((x) => x / scale),
    )
  }
  return A
}
