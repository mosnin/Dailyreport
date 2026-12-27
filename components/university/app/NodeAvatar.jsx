// The tooltip uses the same solid swatch as the plotted point.
export default function NodeAvatar({ color, size = 12 }) {
  return (
    <span
      aria-hidden="true"
      className="nodeAvatar"
      style={{ width: size, height: size, background: color }}
    />
  )
}
