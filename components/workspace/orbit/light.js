import { pearlColors, pearlMap, rgb, still } from './pearl.js'
export { rgb }
// Classic and Glass keep the original diffuse, white and opacity channels.
// All finishes store silhouette coverage in alpha.
export const finishes = ['Spheres', 'Classic', 'Flat', 'Glass']
export function lighting(x, y, glass = false) {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
  const diffuse = Math.max(0, -0.44 * x - 0.6 * y + 0.66 * z)
  const highlight = Math.max(0, -0.29 * x - 0.39 * y + 0.874 * z) ** 40
  const rim = (1 - z) ** 3
  const bounce = Math.max(0, 0.42 * x + 0.86 * y + 0.26 * z) ** 9
  const white = Math.min(
    1,
    0.48 * highlight + 0.21 * diffuse ** 5 + 0.3 * rim + 0.13 * bounce,
  )
  if (glass)
    return [
      0.82 * (1 - white),
      white,
      Math.min(1, 0.32 + 0.66 * rim + 0.44 * highlight + 0.2 * bounce),
    ]
  return [
    (0.43 + 0.18 * z + 0.42 * diffuse + 0.22 * rim + 0.1 * bounce) *
      (1 - white),
    white,
    1,
  ]
}
const lights = new Map(),
  paint = new Map()
export function lightMap(style, size = 128, view = still) {
  if (style === 'Spheres') return pearlMap(size, view)
  const key = style + size
  if (lights.has(key)) return lights.get(key)
  const bytes = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) * 2) / size - 1,
        y = ((j + 0.5) * 2) / size - 1
      const [d, s, a] =
        style === 'Flat' ? [1, 0, 1] : lighting(x, y, style === 'Glass')
      const k = (j * size + i) * 4
      bytes[k] = Math.round(Math.min(d, 1) * 255)
      bytes[k + 1] = Math.round(s * 255)
      bytes[k + 2] = Math.round(a * 255)
      bytes[k + 3] = Math.round(
        Math.max(0, Math.min(1, 0.5 + (1 - Math.hypot(x, y)) * size * 0.5)) *
          255,
      )
    }
  lights.set(key, bytes)
  return bytes
}
// Each tint and resolution owns one reusable Canvas surface. Rotation
// updates the pixels in place without keeping a texture for every angle.
export function sphereSprite(color, style, radius, view = still) {
  const size = radius <= 4 ? 16 : radius <= 15 ? 48 : radius <= 52 ? 128 : 256
  const key = color + style + size
  const pearl = style === 'Spheres'
  const pose = pearl ? view.key : still.key
  let entry = paint.get(key)
  if (!entry) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    entry = { canvas, ctx, image: ctx.createImageData(size, size) }
    if (paint.size >= 128) paint.delete(paint.keys().next().value)
    paint.set(key, entry)
  }
  if (entry.pose === pose) return entry.canvas
  const { canvas, ctx, image } = entry
  const map = lightMap(style, size, view)
  const { tint, shade, accent } = pearlColors(color)
  for (let i = 0; i < map.length; i += 4) {
    const base = map[i],
      white = map[i + 1],
      sheen = pearl ? map[i + 2] : 0
    const dark = pearl ? 255 - base - white - sheen : 0
    for (let k = 0; k < 3; k++)
      image.data[i + k] =
        white + (base * tint[k] + sheen * accent[k] + dark * shade[k]) / 255
    image.data[i + 3] = pearl ? map[i + 3] : (map[i + 2] * map[i + 3]) / 255
  }
  ctx.putImageData(image, 0, 0)
  entry.pose = pose
  return canvas
}
