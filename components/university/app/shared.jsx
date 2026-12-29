'use client'
import { useState } from "react";
import { ModalPanel } from "@/components/ui/dialog";
import { Pressable } from "@/components/ui/button";
import { colors, states } from '../lib/model.mjs'
import { BarChart } from '@/components/charts/bar-chart'
import { Bar as Segment } from '@/components/charts/bar'
import { X } from '@/components/icons'
import { useEffect } from 'react'
export const date = (at) =>
  new Date(at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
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
    <div className="iq-meter" role="img" aria-label={n.progress + '% mastered'}>
      <BarChart data={[{ label:n.title, ...Object.fromEntries(states.map((key,i) => [key, n.counts[i]])) }]}
        xDataKey="label" animationDuration={0} className="h-full" aspectRatio="" accessibility={false}
        valueDomain={[0, Math.max(1, n.leaves.length)]} orientation="horizontal"
        barGap={0} stacked stackGap={0} margin={{left:0, right:0, top:0, bottom:0}}>
        {[4,3,2,1,0].map(i => <Segment key={i} dataKey={states[i]} fill={i ? colors[i] : '#2a2b28'} lineCap={0} animate={false} />)}
      </BarChart>
    </div>
  )
}
export function Modal({ title, close, children }) {
  const [host, setHost] = useState(null)
  useEffect(() => { setHost(document.querySelector('.university')) }, [])
  if (!host) return null
  return (
    <ModalPanel className="iq-panel" title={title} close={close} container={host}>
      <div className="dialog">
        <header>
          <h2>{title}</h2>
          <Pressable aria-label="Close" onClick={close}>
            <X />
          </Pressable>
        </header>
        {children}
      </div>
    </ModalPanel>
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
