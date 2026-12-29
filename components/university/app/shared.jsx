'use client'
import { useDisplayZone } from "@/hooks/useReportCalendar";
import { calendarClock } from "@/lib/progress";
import { useMemo, useState, useCallback } from "react";
import { useExpectedAccount } from "@/components/AccountBoundary";
import { ModalPanel } from "@/components/ui/dialog";
import { Pressable } from "@/components/ui/button";
import { colors, states } from '../lib/model.mjs'
import { BarChart } from '@/components/charts/bar-chart'
import { Bar as Segment } from '@/components/charts/bar'
import { X } from '@/components/icons'
// Signed timestamps stay absolute. Only the displayed day and the
// weekly summaries follow the learner's chosen zone.
export function useStudyClock() {
  const timeZone = useDisplayZone()
  return useMemo(() => {
    const date = new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'medium' })
    const stamp = new Intl.DateTimeFormat('en-US', { timeZone, dateStyle:'medium', timeStyle:'short' })
    const review = new Intl.DateTimeFormat('en-US', {
      timeZone, weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short',
    })
    return {
      zone: timeZone,
      dayAt: calendarClock(timeZone).day,
      date: date.format,
      timestamp: stamp.format,
      reviewTime: review.format,
    }
  }, [timeZone])
}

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
  const [host] = useState(() => typeof document !== 'undefined' && document.querySelector('.university'))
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
export function useLearningRequest() {
  const account = useExpectedAccount()
  return useCallback(async (path, body, raw = false, signal) => {
    const headers = new Headers()
    if (account) headers.set('X-Reports-Account', account)
    if (body) headers.set('Content-Type', 'application/json')
    const res = await fetch(account ? path.replace('/api/', '/api/learning/') : path, {
      headers,
      signal,
      cache: 'no-store',
      ...(body ? {method:'POST', body: JSON.stringify(body)} : {}),
    })
    if (raw) return res
    const data = await res.json()
    if (!res.ok) throw Error(data.error || data.message || 'Request failed')
    return data
  }, [account])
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
