'use client'
import { useEffect, useRef } from 'react'
import { snapTo } from '../lib/craft/resizable-panels'
export default function Resizer({ size, setSize }) {
  const ref = useRef(),
    drag = useRef(),
    frame = useRef()
  const update = (x) => {
    let n = Math.max(240, Math.min(455, x))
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
  }, [])
  return (
    <div
      className="resize"
      ref={ref}
      tabIndex={0}
      role="separator"
      aria-label="Resize panel"
      aria-orientation="vertical"
      aria-valuenow={size}
      aria-valuemin={240}
      aria-valuemax={455}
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
      onDoubleClick={() => update(264)}
      onKeyDown={(e) => {
        const s = e.shiftKey ? 40 : 8
        const n = {
          ArrowLeft: size + s,
          ArrowRight: size - s,
          Home: 240,
          End: 455,
          Enter: 264,
        }[e.key]
        if (n) {
          e.preventDefault()
          setSize(Math.min(455, Math.max(240, n)))
        }
      }}
    />
  )
}
