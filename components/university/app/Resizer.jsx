'use client'
import { useEffect, useRef } from 'react'
import { snapTo } from '../lib/craft/resizable-panels'
export default function Resizer({ size, setSize, defaultSize = 264, min = 240, max = 455 }) {
  const ref = useRef(),
    drag = useRef(),
    frame = useRef()
  const update = (x) => {
    let n = Math.max(min, Math.min(max, x))
    setSize(snapTo(n, [264, 320, 400]) ?? n)
  }
  const reset = () => {
    cancelAnimationFrame(frame.current)
    drag.current = null
  }
  useEffect(() => {
    function stop(e) {
      if (e.key === 'Escape' && drag.current) {
        setSize(drag.current.size)
        reset()
      }
    }
    window.addEventListener('keydown', stop)
    return () => {
      reset()
      window.removeEventListener('keydown', stop)
    }
  }, [setSize])
  return (
    <div
      className="resize"
      ref={ref}
      tabIndex={0}
      role="separator"
      aria-label="Resize panel"
      aria-orientation="vertical"
      aria-valuenow={size}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, size }
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        const value = drag.current.size + drag.current.x - e.clientX
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => update(value))
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={reset}
      onDoubleClick={() => update(defaultSize)}
      onKeyDown={(e) => {
        const s = e.shiftKey ? 40 : 8
        const n = {
          ArrowLeft: size + s,
          ArrowRight: size - s,
          Home: min,
          End: max,
          Enter: defaultSize,
        }[e.key]
        if (n) {
          e.preventDefault()
          setSize(Math.min(max, Math.max(min, n)))
        }
      }}
    />
  )
}
