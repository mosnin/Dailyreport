'use client'

import { DisclosureTitle } from '@/components/ui/disclosure'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, Check, ChevronRight, Filter } from '@/components/icons'
import { Pressable } from '@/components/ui/button'
import { Picker } from '@/components/ui/fields'
import { Segments } from '@/components/ui/segments'
import { availablePrerequisite, studyPlan } from '../lib/schedule.mjs'
import { Status } from './shared'

export const reviewTime = at => new Date(at).toLocaleString('en-US', {
  weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit',
})

export function useStudyPlan(graph, fieldId = '') {
  const [now, setNow] = useState(Date.now)
  const plan = useMemo(() => studyPlan(graph, now, fieldId), [graph, now, fieldId])
  const upcoming = plan.upcoming[0]?.due
  useEffect(() => {
    function refresh() {
      if (!document.hidden) setNow(Date.now())
    }
    const timeout = upcoming ? window.setTimeout(refresh, Math.max(0, Math.min(upcoming - Date.now() + 100, 86400000))) : 0
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [upcoming, now])
  return plan
}

const tabs = [
  {value:'ready', label:'Due'},
  {value:'upcoming', label:'Scheduled'},
  {value:'fresh', label:'New'},
  {value:'blocked', label:'Prerequisites'},
]

function Schedule({ plan, read, graph }) {
  const [view, setView] = useState(() => plan.ready.length ? 'ready' : plan.upcoming.length ? 'upcoming' :
    plan.fresh.length ? 'fresh' : 'blocked')
  const [limit, show] = useState(12)
  const items = plan[view]
  const title = {
    ready:'Ready for review', upcoming:'Scheduled reviews', fresh:'New objectives', blocked:'Waiting on prerequisites',
  }[view]
  const empty = {
    ready:'You’re up to date.', upcoming:'Record an attempt to schedule a review.',
    fresh:'You’ve tried every available objective.', blocked:'No objectives are waiting on prerequisites.',
  }[view]
  return <>
    <Segments label="Choose study group" value={view} options={tabs}
      onChange={key => { setView(key); show(12) }} />
    <div className="iq-heading"><h2>{title} <small>{items.length}</small></h2></div>
    {!items.length && <p className="iq-queue-empty" role="status">{empty}</p>}
    {items.slice(0,limit).map(node => {
      const subject = graph.index.get(node.path[0])
      const parent = graph.index.get(node.parent)
      const first = availablePrerequisite(graph, node)
      return <Pressable key={node.id} className="iq-queue-row" onClick={() => read(first || node)}>
        <span>
          <small>{subject?.title}{parent && subject !== parent ? ' / ' + parent.title : ''}</small>
          <strong>{node.title}</strong>
          {first ? <small>Start with {first.title}</small> :
            node.due && <small>{view === 'ready' ? 'Due ' : ''}{reviewTime(node.due)}</small>}
        </span>
        <Status n={node} /><ChevronRight size={16} />
      </Pressable>
    })}
    {limit < items.length && <Pressable className="outline" onClick={() => show(s => s+20)}>Show more</Pressable>}
  </>
}

export function StudyQueue({ graph, root, go, read }) {
  const plan = useStudyPlan(graph, root?.id)
  const n = plan.next
  const due = plan.ready.length
  const first = plan.upcoming[0]
  return <section className="scroll iq-library iq-queue" aria-label="Review calendar">
    <div className="iq-shelf">
      <label className="iq-sort">
        <Filter /><Picker value={root?.id || ''} onChange={e => go(5,e.target.value)} aria-label="Filter study queue">
          <option value="">All curricula</option>
          {graph.fields.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
        </Picker>
      </label>
      <Pressable className="iq-link" onClick={() => go(1)}>Curricula<ArrowRight /></Pressable>
    </div>
    <div className="iq-bench">
      <span className="iq-bookmark">{due || !first ? <CalendarDays size={20} /> : <Check size={20} />}</span>
      <div>
        <h2>{due ? due + (due === 1 ? ' review due' : ' reviews due') :
          first ? 'Reviews up to date' : n ? 'Ready to study' : 'Check prerequisites'}</h2>
        {n && <p>{due ? 'First to review' : 'Next objective'} · {n.title}</p>}
        {!due && first && <p>Next review · {reviewTime(first.due)}</p>}
      </div>
      {n && <Pressable className="primary" onClick={() => read(n)}>{due ? 'Start review' : 'Study next'}<ArrowRight /></Pressable>}
    </div>
    <details className="iq-interval">
      <DisclosureTitle>How review dates work</DisclosureTitle>
      <p>Your latest valid attempt sets the interval. Partial work comes back in one day and covered work in three.
        An independent pass returns in seven days. Demonstrated mastery returns in thirty.</p>
      <p>To demonstrate mastery, pass independently on a different task at least seven days after a prior pass.
        Show how you used the idea in a new setting and have the evidence accepted.</p>
    </details>
    <Schedule key={root?.id || 'all'} {...{plan, read, graph}} />
  </section>
}
