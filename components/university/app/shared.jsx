'use client'
import { colors, states } from '../lib/model.mjs'
import { X, Layers3 } from 'lucide-react'
import { useRef, useEffect } from 'react'
export const date = (at) =>
  new Date(at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const Brand = () => (
  <a href="/welcome" className="brand">
    <Layers3 size={27} strokeWidth={2.5} />
    Applied IQ
  </a>
)
export function Status({ n }) {
  return (
    <span className="status">
      <i style={{ background: colors[n.level] }} />
      {states[n.level]}
    </span>
  )
}
export function Bar({ n }) {
  return (
    <div className="bar" aria-label={n.progress + '% mastered'}>
      {[4, 3, 2, 1, 0].map((i) => (
        <span
          key={i}
          style={{ width: (100 * n.counts[i]) / n.leaves.length + '%', background: colors[i] }}
        />
      ))}
    </div>
  )
}
export function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div className="dialog">
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export function apiPath(path) {
  return document.querySelector('.university[data-account=reports]')
    ? path.replace('/api/', '/api/learning/')
    : path
}
export async function api(path, body) {
  const res = await fetch(
    apiPath(path),
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  )
  const data = await res.json()
  if (!res.ok) throw Error(data.error || data.message || 'Request failed')
  return data
}
export function download(name, value) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(
    new Blob([typeof value === 'string' ? value : JSON.stringify(value, null, 2)], {
      type: 'text/plain',
    }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
