// All nodes in a view share an orthographically projected unit sphere.
// Camera motion turns the environment behind a fixed key light.
const colors = {
  // Orbit swatch -> pigment in shade, secondary reflection
  '#a7c9ff': ['#3767cf', '#ffe0ba'],
  '#c9afff': ['#7848c7', '#ffbddf'],
  '#ffb898': ['#e15b37', '#ffebac'],
  '#99e3d4': ['#169585', '#c9f4a9'],
  '#f7dd8f': ['#d99224', '#ffbd93'],
  '#abdfaa': ['#48a541', '#e4f8a9'],
  '#efadcc': ['#ce427c', '#ffdfaf'],
  '#a7adef': ['#5144b9', '#99dcff'],
  '#89d4ec': ['#1f8dc7', '#aff9ef'],
  '#e5c4a5': ['#b27950', '#ffe8cb'],
  '#cfacff': ['#8556da', '#f2baff'],
  '#ffae9c': ['#dc5349', '#ffcfaa'],
}
export function rgb(color) {
  const s =
    color.length === 4
      ? color.slice(1).replace(/./g, (c) => c + c)
      : color.slice(1)
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16))
}
const palette = new Map()
export function pearlColors(color) {
  if (!palette.has(color)) {
    const pair = colors[color.toLowerCase()]
    const tint = rgb(color)
    const shade = pair ? rgb(pair[0]) : tint.map((v) => v * 0.62)
    const accent = pair ? rgb(pair[1]) : tint.map((v) => 110 + 0.56 * v)
    if (palette.size >= 128) palette.clear()
    palette.set(color, { tint, shade, accent })
  }
  return palette.get(color)
}

export function reflection(yaw = 0, pitch = 0) {
  const x = 0.8 * Math.cos(yaw) - 0.36 * Math.sin(yaw)
  const z = -0.36 * Math.cos(yaw) - 0.8 * Math.sin(yaw)
  return {
    key: yaw + '/' + pitch,
    x,
    y: -0.48 * Math.cos(pitch) - z * Math.sin(pitch),
    z: z * Math.cos(pitch) - 0.48 * Math.sin(pitch),
  }
}
export const still = reflection()
const fields = new Map()
const sat = (v) => Math.max(0, Math.min(1, v))
const bell = (t, width) => Math.exp(-((t / width) ** 2))

function bake(size) {
  const field = new Float32Array(size * size * 6)
  const pixels = new Uint8Array(size * size * 4)
  let i = 0
  for (let j = 0; j < size; j++)
    for (let k = 0; k < size; k++, i++) {
      const x = ((k + 0.5) * 2) / size - 1
      const y = ((j + 0.5) * 2) / size - 1
      const r = Math.hypot(x, y)
      const z = Math.sqrt(Math.max(0, 1 - r * r))
      const fresnel = (1 - z) ** 3
      const key = sat(-0.46 * x - 0.63 * y + 0.625 * z)
      // The curved reflection of an elongated studio light.
      const tangent = 0.78 * x - 0.625 * y
      const facing = -0.625 * x - 0.78 * y
      const strip =
        bell(r - 0.814, 0.025) * bell(tangent + 0.06, 0.295) * sat(facing * 2)
      const soft =
        bell(r - 0.63, 0.141) * bell(tangent + 0.05, 0.335) * sat(facing * 2)
      const lip = bell(r - 0.983, 0.028)
      const groove = bell(r - 0.917, 0.049)
      const lower = sat(0.96 * y - 0.25 * x + 0.22 * z)
      const bounce = bell(r - 0.751, 0.143) * lower ** 3
      const tint = sat(
        0.055 + 0.79 * key ** 1.9 + 0.32 * bounce + 0.54 * lip - 0.44 * groove,
      )
      const white = sat(
        0.73 * strip +
          0.42 * soft +
          0.15 * key ** 6 +
          0.15 * lip +
          0.26 * fresnel +
          0.09 * bounce,
      )
      const p = i * 6
      // Reflection of the camera ray around N = (x, y, z).
      field[p] = 2 * x * z
      field[p + 1] = 2 * y * z
      field[p + 2] = 2 * z * z - 1
      field[p + 3] = tint
      field[p + 4] = white
      field[p + 5] = 1.17 * bounce
      pixels[i * 4 + 3] = Math.round(255 * sat(0.5 + (1 - r) * size * 0.5))
    }
  return { field, pixels }
}

// Reuse the buffers. Only the part of the reflection in world space changes
// during a turn. The shading cost is independent of the number of nodes.
export function pearlMap(size, view = still) {
  if (!fields.has(size)) fields.set(size, bake(size))
  const frame = fields.get(size)
  if (frame.key === view.key) return frame.pixels
  const { field, pixels } = frame
  for (let p = 0, i = 0; i < pixels.length; p += 6, i += 4) {
    const dot =
      field[p] * view.x + field[p + 1] * view.y + field[p + 2] * view.z
    const lobe = sat((1 + dot) * 0.5)
    const cube = lobe * lobe * lobe
    const white = field[p + 4]
    const accent = sat(
      field[p + 5] + 0.86 * cube * cube * (1 - 0.6 * sat(field[p + 2])),
    )
    const remaining = (1 - white) * (1 - accent)
    // RGB encode weights of tint, white and the accent. Shade fills the rest.
    pixels[i] = Math.round(255 * remaining * field[p + 3])
    pixels[i + 1] = Math.round(255 * white)
    pixels[i + 2] = Math.min(
      255 - pixels[i] - pixels[i + 1],
      Math.round(255 * (1 - white) * accent),
    )
  }
  frame.key = view.key
  return pixels
}
