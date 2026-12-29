'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useConvexUser } from '@/hooks/useConvexUser'
import { useQuery } from '@/lib/report-hooks'
import { api } from '@/convex/_generated/api'
import { Surface } from '@cloudflare/kumo/components/surface'
import { Pressable } from '@/components/ui/button'
import { Input, Picker } from '@/components/ui/fields'
import { ScoreRing } from '@/components/bento/ScoreRing'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, BookOpen, CheckBook, ChevronRight, FileText,
  Clock, EditBook, GitFork, Filter, Network, Plus, Search, ShieldCheck, Plug, X,
} from '@/components/icons'
import { atlas, defaults } from '../lib/atlas.mjs'
import { place } from './Graph'
import { Attempt } from './Views'
import { Notebook, ReadingText } from './Notebook'
import { Practice, ReadingList } from './Practice'
import { DisclosureTitle } from '@/components/ui/disclosure'
import { passed, day } from '../lib/model.mjs'
import { readingCopy, matchesReading } from '../lib/curriculum.mjs'
import { studyCase } from '../lib/studies.mjs'
import { useStudyPlan } from './Queue'
import { useStudyClock } from './shared'
import { availablePrerequisite } from '../lib/schedule.mjs'
import { Bar, Status } from './shared'

const level = ['Field', 'Phase', 'System', 'Subsystem', 'Objective']
const collection = ['Fields', 'Phases', 'Systems', 'Subsystems', 'Objectives']
const pad = n => String(n).padStart(2, '0')
const fold = text => text.toLocaleLowerCase().trim()

// A still of the selected field from Orbit's own cluster layout. No second
// live force simulation, labels or extra GPU contexts in the card grid.
function FieldPrint({ graph, state, field }) {
  const canvas = useRef(null)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      const ctx = el.getContext('2d')
      if (!ctx) return
      const opt = { ...defaults, depth: field.leaves.length > 170 ? 3 : 5 }
      const net = atlas(graph, state, field, opt)
      place(net, 318, 194, opt).stop()
      ctx.resetTransform()
      ctx.clearRect(0, 0, el.width, el.height)
      ctx.scale(2, 2)
      ctx.translate(160, 90)
      const angle = [...field.title].reduce((n, c) => n + c.charCodeAt(0), 0) * 0.1
      const point = n => [n.x + 0.38 * n.z * Math.cos(angle), n.y + 0.28 * n.z * Math.sin(angle)]
      ctx.strokeStyle = 'rgba(207,211,194,.29)'
      ctx.lineWidth = .75
      ctx.beginPath()
      for (const { source, target } of net.links) {
        ctx.moveTo(...point(source))
        ctx.lineTo(...point(target))
      }
      ctx.stroke()
      for (const n of net.nodes) {
        const node = graph.index.get(n.action.node)
        ctx.fillStyle = node?.level >= 3 || n === net.nodes[0] ? '#f9ffe5' : n.z > 10 ? '#cacbc6' : '#80827d'
        ctx.beginPath()
        ctx.arc(...point(n), Math.max(1.6, n.rad * .85), 0, Math.PI * 2)
        ctx.fill()
      }
    }, { rootMargin: '240px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [graph, state, field])
  return <canvas ref={canvas} aria-hidden="true" width="640" height="360" />
}

function NextPage({ node, read, label }) {
  return (
    <Pressable className="iq-resume" onClick={() => read(node)}>
      <span className="iq-bookmark"><Bookmark size={22} /></span>
      <span>
        <small>{label}</small>
        <strong>{node.title}</strong>
      </span>
      <span className="iq-next">Open page <ArrowRight /></span>
    </Pressable>
  )
}

// A curriculum or chapter can lead straight to practice. The shared queue
// orders due reviews first and never recommends a locked objective.
function ChapterStart({ graph, section, read }) {
  const { reviewTime } = useStudyClock()
  const chapter = useMemo(() => ({ leaves: section.leaves.map(id => graph.index.get(id)) }), [graph, section])
  const { next, upcoming, blocked } = useStudyPlan(chapter)
  if (next) {
    const label = next.due ? 'Ready for review' : section.attempts.length ? 'Up next' : 'Start here'
    return <NextPage node={next} read={read} label={label} />
  }
  if (upcoming.length) {
    return <NextPage node={upcoming[0]} read={read} label={'Next review · ' + reviewTime(upcoming[0].due)} />
  }
  const first = availablePrerequisite(graph, blocked[0])
  return first ? <NextPage node={first} read={read} label="Prerequisite" /> : null
}

function ContinueReading({ graph, read, go }) {
  const { reviewTime } = useStudyClock()
  const { next, ready, upcoming } = useStudyPlan(graph)
  const planned = <Pressable className="iq-link iq-queue-link" onClick={() => go(5)}>
    <Clock />
    {ready.length ? ready.length + (ready.length === 1 ? ' review due' : ' reviews due') :
      upcoming.length ? 'Next review · ' + reviewTime(upcoming[0].due) : 'Study queue'}
    <ChevronRight size={15} />
  </Pressable>
  if (!next) return planned
  const subject = graph.index.get(next.path[0])
  const label = (next.due ? 'Ready for review' : 'Up next') + ' · ' + subject.title
  return (
    <>
      <NextPage node={next} read={read} label={label} />
      {planned}
    </>
  )
}

function PersonalLibrary(props) {
  const { convexUserId } = useConvexUser()
  const notes = useQuery(api.education.notebook, convexUserId ? { userId: convexUserId } : 'skip')
  return <Shelves {...props} notes={notes} />
}

export function Curricula(props) {
  return props.user && !props.historical
    ? <PersonalLibrary {...props} />
    : <Shelves {...props} />
}

function RecentNotes({ items, graph, read }) {
  if (!items?.length) return null
  return <section className="iq-recent" aria-label="Recent notes">
    <header>
      <h2>Recent notes</h2>
      <Link href="/reports/education" className="iq-link">Study log <ArrowUpRight /></Link>
    </header>
    <div>
      {items.map(note => {
        const node = graph.index.get(note.topicId)
        const title = node?.title || note.title
        const field = node && graph.index.get(node.path[0])
        const snippet = note.snippet.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/^#{1,6}\s+/gm, '').replace(/[*_`]/g, '').replace(/\s+/g, ' ')
        return <article key={note.id}>
          <Link className="iq-note-preview" href={'/reports/education?entry=' + encodeURIComponent(note.id)}>
            <small>{note.date} · {note.minutes} min</small>
            <h3>{title}</h3>
            <p>{snippet}</p>
          </Link>
          {node && <Pressable className="iq-link" onClick={() => read(node)} aria-label={(field?.title || 'Open page') + ' · Open learning page for ' + title}>
            <BookOpen /> <span>{field?.title || 'Open page'}</span><ArrowRight />
          </Pressable>}
        </article>
      })}
    </div>
  </section>
}

function Shelves({ graph, state, read, go, historical, roots, notes }) {
  const [query, search] = useState('')
  const [sort, order] = useState('recent')
  const fields = roots || graph.fields
  const notebooks = useMemo(() => {
    const counts = new Map()
    for (const note of notes?.topics || []) {
      const field = graph.index.get(note.topicId)?.path[0]
      if (!field) continue
      const previous = counts.get(field)
      counts.set(field, { count: (previous?.count || 0) + note.count, latest: Math.max(previous?.latest || 0, note.latest) })
    }
    return counts
  }, [graph, notes])
  const visible = useMemo(() => {
    const active = fields.filter(f => fold(f.title + ' ' + f.context).includes(fold(query)))
    const activity = f => Math.max(f.attempts.at(-1)?.at ?? 0, notebooks.get(f.id)?.latest ?? 0)
    return active.sort((a, b) => sort === 'name' ? a.title.localeCompare(b.title)
      : sort === 'progress' ? b.progress - a.progress : activity(b) - activity(a))
  }, [fields, query, sort, notebooks])
  return (
    <section className="scroll iq-library" aria-label="Curriculum library">
      {!historical && !query && <ContinueReading {...{graph, read, go}} />}
      <div className="iq-shelf">
        <label className="iq-find">
          <Search />
          <Input type="search" value={query} placeholder="Find a curriculum" onChange={e => search(e.target.value)}
            aria-label="Find a curriculum" />
          {!!query && <Pressable aria-label="Clear curriculum search" onClick={() => search('')}><X /></Pressable>}
        </label>
        <label className="iq-sort">
          <Filter /><Picker value={sort} onChange={e => order(e.target.value)} aria-label="Sort curricula">
            <option value="recent">Recent</option>
            <option value="name">Title</option>
            <option value="progress">Mastery</option>
          </Picker>
        </label>
      </div>
      <div className="iq-bookcase">
        {visible.map((f, i) => (
          <Surface key={f.id} render={<article />} className="iq-volume">
            <Pressable className="iq-cover" onClick={() => read(f)}>
              <span className="iq-plate" aria-hidden="true">
                <span className="iq-number">{pad(i + 1)}</span>
                <FieldPrint graph={graph} state={state} field={f} />
                <ArrowUpRight />
              </span>
              <span className="iq-volume-title">{f.title}</span>
              <span className="iq-synopsis">{f.context}</span>
            </Pressable>
            <div className="iq-volume-foot">
              <div>
                <span>{f.complete} of {f.leaves.length} mastered{notebooks.has(f.id) && (
                  <> · {notebooks.get(f.id).count} {notebooks.get(f.id).count === 1 ? 'note' : 'notes'}</>
                )}</span>
                <Bar n={f} />
              </div>
              <Pressable title="Open graph" aria-label={'Map ' + f.title} onClick={() => go(0, f.id)}><Network /></Pressable>
            </div>
          </Surface>
        ))}
      </div>
      {!query && <RecentNotes items={notes?.items} graph={graph} read={read} />}
      {!visible.length && <div className="iq-blank"><BookOpen /><h2>No matching curricula</h2>
        <Pressable className="outline" onClick={() => search('')}>Clear search</Pressable></div>}
    </section>
  )
}

export function PageIndex({ graph, read, visible, reset, historical }) {
  const [query, search] = useState('')
  const [type, choose] = useState('')
  const [limit, show] = useState(30)
  const rows = useMemo(() => graph.all.filter(n =>
    (!visible || visible.has(n.id)) && (!type || n.type === type) &&
    matchesReading(n, graph, query, historical)
  ), [graph, visible, query, type, historical])
  return (
    <section className="iq-index scroll" aria-label="All pages">
      <div className="iq-shelf">
        <label className="iq-find">
          <Search />
          <Input type="search" placeholder="Search all pages" aria-label="Search all pages" value={query} onChange={e => {
            search(e.target.value)
            show(30)
          }} />
          {query && <Pressable aria-label="Clear page search" onClick={() => search('')}><X /></Pressable>}
        </label>
        <label className="iq-sort">
          <Filter />
          <Picker aria-label="Page level" value={type} onChange={e => { choose(e.target.value); show(30) }}>
            <option value="">All levels</option>
            {level.map((name,i) => <option key={name} value={name.toLowerCase()}>{collection[i]}</option>)}
          </Picker>
        </label>
      </div>
      <p role="status">{rows.length.toLocaleString()} {rows.length === 1 ? 'page' : 'pages'}</p>
      {rows.slice(0,limit).map(n => <Pressable key={n.id} className="iq-index-row" onClick={() => read(n)}>
        <FileText /><span>
          <strong>{n.title}</strong>
          <small>{n.path.length > 1 ? n.path.slice(0,-1).map(id => graph.index.get(id).title).join(' / ') : 'Field'}</small>
        </span>
        <Status n={n} /><ArrowRight />
      </Pressable>)}
      {rows.length > limit && <Pressable className="outline" onClick={() => show(limit + 30)}>More pages</Pressable>}
      {!rows.length && <Pressable className="outline" onClick={() => { search(''); choose(''); reset() }}>Clear filters</Pressable>}
    </section>
  )
}

function Content({ text }) {
  return text.split(/\n\n+/).map((part, i) => {
    if (part.startsWith('Phase examination · ')) {
      const [title, ...brief] = part.split('\n')
      return <div className="iq-case" key={i}><small>Case study</small>
        <h2>{title.slice('Phase examination · '.length)}</h2><ReadingText text={brief.join('\n')} /></div>
    }
    if (part.startsWith('Reference · ')) return (
      <div className="iq-reference" key={i}><BookOpen /><span>{part.slice(12).replace(/\nGeo:.*/, '')}</span></div>
    )
    return <ReadingText key={i} text={part} />
  })
}

function ReadingPath({ graph, node, read, go }) {
  return (
    <div className="iq-reading-trail" aria-label="Reading path">
      <Pressable onClick={() => go(1)}><ArrowLeft />Curricula</Pressable>
      {node.path.slice(0,-1).map(key => (
        <span key={key}><ChevronRight /><Pressable onClick={() => read(graph.index.get(key))}>
          {graph.index.get(key)?.title}
        </Pressable></span>
      ))}
    </div>
  )
}

function Connections({ graph, node, read }) {
  const related = [
    ...node.needs.map(id => [id, 'Prerequisite']),
    ...graph.all.filter(n => n.needs.includes(node.id)).map(n => [n.id, 'Leads to']),
    ...node.related.map(id => [id, 'Related']),
  ]
  if (!related.length) return null
  return <section className="iq-connections">
    <h2>Connections</h2>
    {related.map(([id, label]) => (
      <Pressable className="iq-reference-link" key={id + label} onClick={() => read(graph.index.get(id))}>
        <span><small>{label}</small>{graph.index.get(id)?.title}</span><ArrowUpRight />
      </Pressable>
    ))}
  </section>
}

function NextChallenge({ node, show }) {
  const { reviewTime } = useStudyClock()
  const first = node.attempts.find(a => a.review !== 'reject' && passed(a))
  if (!first || node.level !== 3) return null
  return <div className="iq-transfer">
    {node.pending ? <>
      <h2>Review your new case</h2>
      <p>You passed on a different task. Check the evidence before counting it toward demonstrated mastery.</p>
      <Pressable className="iq-link" onClick={() => show('review')}>Review evidence <ArrowRight /></Pressable>
    </> : <>
      <h2>Apply it to a new case</h2>
      <p>Pass a different task independently on or after {reviewTime(first.at + 7 * day)}.
        Review and accept the new evidence to demonstrate mastery.</p>
      <Pressable className="iq-link" onClick={() => show('assess')}>Record a new case <ArrowRight /></Pressable>
    </>}
  </div>
}

export function Reader({ graph, node, read, go, user, show, historical, visible, reset }) {
  const { reviewTime } = useStudyClock()
  const [filter, setFilter] = useState('')
  const [limit, setLimit] = useState(6)
  const field = graph.index.get(node.path[0])
  const copy = readingCopy(node, field, historical)
  const parent = graph.index.get(node.parent)
  const siblings = parent?.children || graph.fields
  const index = siblings.findIndex(n => n.id === node.id)
  const objective = node.type === 'objective'
  const children = node.children.filter(n => (!visible || visible.has(n.id)) &&
    (!filter || fold(n.title + ' ' + readingCopy(n, field, historical).context).includes(fold(filter))))
  const leafIndex = field.leaves.indexOf(node.id)
  const adjacent = objective ? field.leaves.map(id => graph.index.get(id)) : siblings
  const previous = adjacent[(objective ? leafIndex : index) - 1]
  const next = adjacent[(objective ? leafIndex : index) + 1]
  const canWrite = user && !historical
  const attempts = node.attempts.toReversed()
  const pending = objective && attempts.some(a => !a.review)
  return (
    <article className="iq-reader scroll" aria-label={node.title}>
      <ReadingPath {...{ graph, node, read, go }} />
      <div className="iq-paper">
        <div className="iq-page">
          <div className="iq-meta">
            <span>{level[node.path.length - 1]} {pad(index + 1)}</span>
            <Status n={node} />
          </div>
          <h1 tabIndex={-1}>{node.title}</h1>
          <Content text={copy.context} />
          {canWrite && !objective && <ChapterStart graph={graph} section={node} read={read} />}
          {node.rubric && <details className="iq-standard">
            <DisclosureTitle><ShieldCheck />Pass criteria</DisclosureTitle>
            <ReadingText text={copy.rubric} />
          </details>}
          {node.blocked?.length > 0 && <div className="iq-blocked">
            <p>Start with {node.blocked.length === 1 ? 'this prerequisite' : 'these prerequisites'}</p>
            {node.blocked.map(id => <Pressable className="iq-link" key={id} onClick={() => read(graph.index.get(id))}>
              {graph.index.get(id).title} <ArrowRight />
            </Pressable>)}
          </div>}
          {objective && canWrite && !node.blocked.length && <NextChallenge node={node} show={show} />}
          {objective && !historical && !node.blocked.length && <Practice
            key={node.id + ':' + node.attempts.length} {...{node,field,user,show,canWrite}} />}
          <div className="iq-actions">
            {canWrite && objective && (node.level !== 3 || node.pending || node.blocked.length > 0) && <Pressable className="outline" onClick={() => show('assess')}><CheckBook />Record attempt</Pressable>}
            {canWrite && !objective && <Pressable className="outline" onClick={() => show('extend')}><Plus />Add {level[node.path.length].toLowerCase()}</Pressable>}
            {canWrite && <Pressable className="iq-link" onClick={() => show('edit')}><EditBook />Edit page</Pressable>}
            {canWrite && <Pressable className="iq-link" onClick={() => show('connect')}><GitFork />Link pages</Pressable>}
            <Pressable className="iq-link iq-reader-map" onClick={() => go(0, field.id)}><Network />View graph</Pressable>
          </div>

          {!objective && <section className="iq-contents">
            <div className="iq-heading">
              <h2>{collection[node.path.length]} <small>{node.children.length}</small></h2>
              {node.children.length > 5 && <label className="iq-find">
                <Search /><Input type="search" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter pages" placeholder="Find a page" />
              </label>}
            </div>
            {children.map((child, i) => (
              <Pressable className="iq-chapter" key={child.id} onClick={() => read(child)}>
                <small>{pad(i + 1)}</small>
                <span><strong>{child.title}</strong><span>{readingCopy(child, field, historical).context.split('\n')[0]}</span></span>
                <span className="iq-chapter-state">{child.type === 'objective'
                  ? <Status n={child} /> : child.complete + ' / ' + child.leaves.length}</span>
                <ChevronRight />
              </Pressable>
            ))}
            {!children.length && <Pressable className="iq-link" onClick={() => { setFilter(''); reset() }}>Clear page filters</Pressable>}
          </section>}
          {canWrite && <Notebook nodeId={node.id} title={node.title} />}
          <section className="iq-work">
            <div className="iq-heading">
              <h2><ShieldCheck />Evidence <small>{attempts.length}</small></h2>
              {canWrite && pending && <Pressable className="iq-link" onClick={() => show('review')}>Review evidence</Pressable>}
            </div>
            {attempts.slice(0, limit).map(a => <div className="iq-attempt" key={a.id}>
              {!objective && <Pressable className="iq-link" onClick={() => read(graph.index.get(a.node))}>{graph.index.get(a.node)?.title}<ArrowUpRight /></Pressable>}
              <Attempt a={a} />
            </div>)}
            {attempts.length > limit && <Pressable className="outline" onClick={() => setLimit(limit + 10)}>Show more attempts</Pressable>}
            {!attempts.length && <p>{objective ? 'Your first saved answer and scores will appear here.' : 'Saved answers from the objectives in this section will appear here.'}</p>}
          </section>
          <div className="iq-reading-steps">
            {previous && <Pressable onClick={() => read(previous)}><ArrowLeft /><span><small>Previous</small>{previous.title}</span></Pressable>}
            {next && <Pressable onClick={() => read(next)}><span><small>Next</small>{next.title}</span><ArrowRight /></Pressable>}
          </div>
        </div>
        <div className="iq-margin">
          <div className="iq-mastery">
            <ScoreRing value={node.progress} size={54} stroke={4} label="Mastery"><strong>{node.progress}%</strong></ScoreRing>
            <div><small>Mastered</small><b>{node.complete} of {node.leaves.length}</b></div>
          </div>
          {node.due && <Pressable className="iq-link iq-due" onClick={() => go(5, field.id)}><Clock /> Review {reviewTime(node.due)}</Pressable>}
          {!canWrite && !objective && <Pressable className="iq-reference-link" onClick={() =>
            read(graph.queue.find(n => node.leaves.includes(n.id)) || graph.index.get(node.leaves[0]))}>
            <span><small>Study</small>Open next objective</span><ArrowRight />
          </Pressable>}
          <ReadingList study={studyCase(node,field)} />
          <Connections {...{ graph, node, read }} />
          {node.type === 'objective' && user && <Pressable className="iq-reference-link" onClick={() => go(4)}>
            <span><small>Learning agents</small>Manage access</span><Plug />
          </Pressable>}
        </div>
      </div>
    </article>
  )
}
