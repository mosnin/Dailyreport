'use client'
import { hasOpenModal } from "@/hooks/useWorkspaceDialog";
import { Input } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { toast } from '@/components/ui/notifications'
import { Selection } from '@/components/ui/motion'
import { useId, useMemo, useState, useRef, useEffect, useCallback } from 'react'
import {
  Network,
  Maximize2,
  Minimize2,
  Table2,
  Check,
  CircleDot,
  Grid3X3,
  ScatterChart,
  Globe,
  Mountain,
  GitFork,
  Clock,
  FileText,
  SlidersHorizontal,
  Search,
  ChevronDown,
  ChevronRight,
  Plus,
  ChartNoAxesCombined,
  ShieldCheck,
  Plug,
  ArrowLeft,
  X,
  RefreshCw,
  Download,
  History,
  SquareArrowOutUpRight,
  Settings2,
  Workflow,
  Library,
} from '@/components/icons'
import { matchesReading, readingCopy } from '../lib/curriculum.mjs'
import { sample } from '../lib/examples.mjs'
import { analyze, replay, empty, states, colors, snapshot } from '../lib/model.mjs'
import { atlas, defaults, layouts, descriptions } from '../lib/atlas.mjs'
import { useLearningRequest, Modal, useStudyClock, download } from './shared'
import { StudyQueue } from './Queue'
import { Curricula, Reader, PageIndex } from './Library'
import { Inspector, Analytics, Ledger, Agents, Mermaid } from './Views'
import { Create, Extend, Assess, Connect, Edit, Review, Preferences } from './Forms'
import Graph, { Btn } from './Graph'
import Resizer from './Resizer'
import { useLens, FocusPanel, emptyLens } from './Focus'
import { Filters, StoredViews, Table } from './Controls'

const tabs = [
  ['Graph', Network],
  ['Table', Table2],
  ['Pages', FileText],
]
const layoutIcons = {
  Clusters: Network,
  Force: ScatterChart,
  Matrix: Grid3X3,
  Radial: CircleDot,
  Timeline: Clock,
  Geographic: Globe,
  Hierarchy: GitFork,
  Terrain: Mountain,
}
const sections = [
  ['Knowledge graph', Network],
  ['Curricula', Library],
  ['Mastery', ChartNoAxesCombined],
  ['Evidence', ShieldCheck],
  ['Learning agents', Plug],
  ['Study queue', Clock],
]
const firstSteps = {
  curricula: ['What do you want to learn?', 'Choose a subject, build your own course or bring in a curriculum you’ve already started.'],
  graph: ['Map your first subject', 'Start a curriculum to see how its topics connect. Select a point to open the lesson.'],
  pages: ['Start your library', 'Each topic gets a page for reading, practice and your own notes. Choose a subject to begin.'],
  table: ['Compare topics', 'Add a curriculum to compare mastery, attempts and assessment dates side by side.'],
  analytics: ['See what you’ve mastered', 'Start a curriculum and score your first answer to see how you did on each criterion.'],
  review: ['Nothing to review yet', 'Start a curriculum to get your first objective. As you practice, upcoming reviews appear here.'],
}
function FirstSubject({ page, mode, historical, latest, create, connect, pending }) {
  const [title, body] = firstSteps[page ? destinations[page] : modes[mode]]
  const Icon = historical ? History : page ? sections[page][1] : tabs[mode][1]
  return (
    <div className="intro iq-first">
      <span className="iq-mark"><Icon /></span>
      <h2>{historical ? 'No curriculum at this revision' : pending ? 'Keep learning' : title}</h2>
      <p>{historical ? 'Choose a later version to see your work.' : pending ? 'Start another subject or bring in a curriculum. Your new work will appear alongside earlier lessons when they reconnect.' : body}</p>
      {historical ? (
        <Pressable className="outline" onClick={latest}>Return to latest</Pressable>
      ) : (
        <div className="row">
          <Pressable className="primary" onClick={create}><Plus /> New curriculum</Pressable>
          {page === 1 && <Pressable className="outline" onClick={connect}>Connect an agent</Pressable>}
        </div>
      )}
    </div>
  )
}
const headings = {
  create: 'New curriculum',
  review: 'Review evidence',
  profile: 'Learning preferences',
  edit: 'Edit page',
  extend: 'Add to curriculum',
  assess: 'Record attempt',
  practice: 'Score this answer',
  connect: 'Link pages',
  search: 'Search',
  history: 'Curriculum history',
  guide: 'Graph guide',
  account: 'Your account',
}
const destinations = ['graph', 'curricula', 'analytics', 'evidence', 'agents', 'review']
const modes = ['graph', 'table', 'pages']

function syncRoute(page, mode, field, topic = '', diagram = false) {
  const url = new URL(location.href)
  for (const key of ['field', 'topic', 'layout']) url.searchParams.delete(key)
  if (field) url.searchParams.set('field', field)
  if (topic && topic !== field) url.searchParams.set('topic', topic)
  url.hash = page ? destinations[page] : diagram ? 'mermaid' : modes[mode]
  if (location.href !== url.href) window.history.pushState(null, '', url)
  window.dispatchEvent(new Event('rq:section'))
}

const compact = () => window.innerWidth < 840
export default function Workspace({ preview = false, learningOrigin = '' }) {
  const { date, dayAt } = useStudyClock()
  const api = useLearningRequest()
  const publicView = preview
  const [offline, failed] = useState(''),
    [ready, setReady] = useState(publicView),
    [user, setUser] = useState(null)
  const [page, setPage] = useState(publicView ? 0 : 1),
    [mode, setMode] = useState(0),
    [outline, setOutline] = useState(0)
  const [field, setField] = useState(''),
    [topic, setTopic] = useState(''),
    [selected, setSelected] = useState(''),
    [attempt, setAttempt] = useState('')
  const [panel, setPanel] = useState(''),
    [width, setWidth] = useState(264),
    [detailWidth, setDetailWidth] = useState(400),
    [expanded, setExpanded] = useState(false),
    [smallScreen, setSmallScreen] = useState(false),
    [trail, setTrail] = useState([])
  const returnTo = useRef(null)
  const panelRef = useRef(null)
  const scrollRestore = useRef(null)
  const stageRef = useRef(null)
  const viewGroup = useId()
  const detailsOpen = panel === 'detail' && !!selected
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 839px)')
    const update = () => setSmallScreen(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!detailsOpen) return
    const scroller = panelRef.current?.querySelector('.inspector')
    if (!scroller) return
    const destination = scrollRestore.current
    scrollRestore.current = null
    scroller.scrollTop = destination?.top || 0
    const focus =
      scroller.querySelectorAll('button')[destination?.index] || scroller.querySelector('h2')
    focus?.focus({ preventScroll: true })
  }, [detailsOpen, selected, attempt])
  const dismiss = useCallback(() => {
    const previous = returnTo.current
    setSelected('')
    setAttempt('')
    setPanel(previous?.panel || '')
    setExpanded(false)
    setTrail([])
    returnTo.current = null
    requestAnimationFrame(() => {
      const trigger = previous?.trigger
      const stage = stageRef.current
      const source = trigger?.isConnected && trigger !== document.body ? trigger : stage
      source?.focus({ preventScroll: true })
    })
  }, [])
  const [opt, options] = useState(defaults),
    [rev, seek] = useState(null)
  const [exercise, setExercise] = useState(null)
  const [reviewId, setReviewId] = useState('')
  const [modal, open] = useState(''),
    [pop, popup] = useState(''),
    [query, type] = useState('')
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [camera, setCamera] = useState({ version: 0 })
  const menuRef = useRef(null),
    deepLink = useRef(false)
  // A personal workspace always starts empty. Only explicit preview routes seed an example.
  const current = useMemo(() => user ? replay(user.record.events) : publicView ? sample() : empty(), [user, publicView])
  const history = user ? user.record.events : current.attempts
  const historical = rev !== null && rev < history.length
  const state = useMemo(() => snapshot(current, user?.record, rev), [current, user, rev])
  const graph = useMemo(() => analyze(state), [state])
  const root = graph.index.get(field),
    picked = graph.index.get(selected),
    reading = graph.index.get(topic) || root,
    target = picked || reading
  const roots = root ? [root] : graph.fields
  const net = useMemo(() => atlas(graph, state, root, opt, dayAt), [graph, state, root, opt, dayAt])
  const focus = useLens(net)
  const storage = 'applied-iq:views:' + (user?.record.owner || 'sample')
  const daily = '/reports/daily'
  const close = () => {
    open('')
    setExercise(null)
    setError('')
  }
  const show = useCallback((name, answer = null) => {
    setExercise(name === 'practice' ? answer : null)
    setReviewId(name === 'review' && typeof answer === 'string' ? answer : '')
    popup('')
    setError('')
    if (name === 'login' || name === 'signup') {
      const path = name === 'login' ? '/sign-in' : '/sign-up'
      location.assign(path + '?redirect_url=%2Flearn')
      return
    }
    if (name === 'search') type('')
    open(name)
  }, [])
  const load = useCallback(async (signal) => {
    if (publicView) return
    const res = await api('/api/workspace', undefined, true, signal)
    if (res.status === 401 || res.redirected) {
      location.replace(
        '/sign-in?redirect_url=' + encodeURIComponent('/learn' + location.search + location.hash),
      )
      throw Error('Sign in to open your learning record.')
    }
    if (!res.ok) throw Error((await res.json()).error || 'We couldn’t open Applied IQ. Try again.')
    const data = await res.json()
    if (!data.record?.events) throw Error('We couldn’t load your learning record. Try again.')
    return data
  }, [publicView, api])
  const accept = useCallback((data) => {
    if (data === undefined) return
    setUser(data)
    failed('')
  }, [])
  const refresh = useCallback(async () => accept(await load()), [load, accept])
  useEffect(() => {
    if (location.hostname === 'applied-iq.vercel.app') {
      location.replace(
        'https://www.reports.quest' +
          (preview ? '/explore/learn' : '/learn') +
          location.search +
          location.hash,
      )
      return
    }
    const hash = location.hash.slice(1)
    const authRoute = ['signup', 'login'].includes(hash)
    if (authRoute) {
      const path = hash === 'login' ? '/sign-in' : '/sign-up'
      location.replace(path + '?redirect_url=%2Flearn')
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    load(signal)
      .then(data => { if (!signal.aborted) accept(data) })
      .catch((e) => { if (!signal.aborted) failed(e.message) })
      .finally(() => {
        if (signal.aborted) return
        setReady(true)
      })
    const key = (e) => {
      if (publicView && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (hasOpenModal()) return
        e.preventDefault()
        show('search')
      }
      if (e.key === 'Escape' && !hasOpenModal()) {
        if (menuRef.current) {
          popup('')
          return
        }
        if (panelRef.current?.hasAttribute('data-details')) {
          dismiss()
          return
        }
        setPanel('')
        setSelected('')
      }
    }
    const outside = (e) => {
      if (!e.target.closest('[data-picker]')) popup('')
    }
    const search = () => show('search')
    window.addEventListener('rq:find-topic', search)
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', outside)
    return () => {
      controller.abort()
      window.removeEventListener('rq:find-topic', search)
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', outside)
    }
  }, [load, accept, dismiss, publicView, preview, show])
  useEffect(() => {
    if (!ready) return
    function route() {
      const params = new URLSearchParams(location.search)
      const view = location.hash.slice(1)
      const layout = params.get('layout')
      const target = graph.index.get(params.get('topic')) || graph.index.get(params.get('field'))
      const path = destinations.indexOf(view)
      const reading = ['pages', 'tree', 'mermaid'].includes(view) || (!view && target && !layout)
      setField(target?.path[0] || '')
      setTopic(reading && target ? target.id : '')
      setMode(view === 'table' ? 1 : reading ? 2 : 0)
      setOutline(view === 'mermaid' ? 1 : 0)
      setPage(path >= 0 ? path : view || target || publicView || layout ? 0 : 1)
      if (layouts.includes(layout)) options(old => ({ ...old, layout }))
      if (view === 'mastery') options(old => ({ ...old, tint: 'Mastery' }))
      setPanel('')
      setSelected('')
      setAttempt('')
      popup('')
      seek(null)
      setCamera(c => ({ version: c.version + 1 }))
    }
    if (!deepLink.current) route()
    deepLink.current = true
    window.addEventListener('hashchange', route)
    window.addEventListener('popstate', route)
    window.addEventListener('rq:navigate', route)
    return () => {
      window.removeEventListener('hashchange', route)
      window.removeEventListener('popstate', route)
      window.removeEventListener('rq:navigate', route)
    }
  }, [ready, graph, publicView])
  useEffect(() => {
    if (!ready) return
    const headline = stageRef.current?.querySelector('.iq-page h1')
    headline?.focus({ preventScroll: true })
  }, [ready, topic, field, page, mode])
  async function run(fn) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  function pick(n, a = '', fromPanel = false) {
    if (!n || (detailsOpen && selected === n.id && attempt === a)) return
    if (!detailsOpen) {
      returnTo.current = { panel, trigger: document.activeElement }
      setExpanded(false)
      setTrail([])
    } else if (fromPanel) {
      const scroller = panelRef.current.querySelector('.inspector')
      const index = Array.from(scroller.querySelectorAll('button')).indexOf(
        document.activeElement,
      )
      const last = { selected, attempt, top: scroller.scrollTop, index }
      setTrail((items) => [...items.slice(-49), last])
    } else {
      setTrail([])
    }
    setSelected(n.id)
    setAttempt(a)
    setPanel('detail')
    popup('')
  }
  function back() {
    const last = trail.at(-1)
    if (!last) return dismiss()
    scrollRestore.current = last
    setTrail((items) => items.slice(0, -1))
    setSelected(last.selected)
    setAttempt(last.attempt)
  }
  function inspectNode(point) {
    pick(graph.index.get(point.action.node), point.action.attempt || '')
  }
  const patch = (partial) => options((o) => ({ ...o, ...partial }))
  function changeField(id) {
    setField(id)
    setTopic('')
    setSelected('')
    setAttempt('')
    focus.set(emptyLens, false)
    popup('')
    if (id) patch({ status: -1 })
    setPanel('')
    setCamera(c => ({ version: c.version + 1 }))
  }
  function scope(id) {
    changeField(id)
    syncRoute(page, mode, id, '', !!outline && mode === 2)
  }
  function go(p = 0, f = '', v = 0) {
    const next = v === 1 ? 2 : v === 2 ? 1 : 0
    setPage(p)
    setMode(next)
    setOutline(0)
    changeField(f)
    syncRoute(p, next, f)
    close()
    if (p) seek(null)
  }
  function read(n) {
    if (!n) return
    const id = n.path[0]
    changeField(id)
    setTopic(n.id)
    setPage(0)
    setMode(2)
    setOutline(0)
    close()
    syncRoute(0, 2, id, n.id)
  }
  function view(v) {
    setPage(0)
    setMode(v)
    setOutline(0)
    popup('')
    setSelected('')
    setPanel('')
    syncRoute(0, v, field, v === 2 ? topic : '')
  }
  function reset() {
    options(defaults)
    if (mode !== 2 || page) go()
  }
  function navigate(n) {
    read(n)
  }
  const create = () => {
    seek(null)
    show(user ? 'create' : 'signup')
  }
  async function write(name, args) {
    const data = await api('/api/workspace', {
      name,
      args: { ...args, revision: current.revision },
    })
    // A successful POST includes the committed event. A second request failing
    // should never turn a saved assessment into a retry or duplicate attempt.
    const entry = data.entry
    if (entry?.owner === user.record.owner && entry.previous === user.record.head &&
        entry.seq === current.revision + 1 && entry.hash) {
      setUser((latest) => {
        if (latest?.record.owner !== entry.owner || latest.record.head !== entry.previous) return latest
        const record = { ...latest.record, historyPending: data.historyPending, head: entry.hash, events: [...latest.record.events, entry] }
        return { ...latest, record }
      })
    } else {
      try {
        await refresh()
      } catch {
        close()
        toast.warning('Saved. Reload to see your changes.')
        return
      }
    }
    close()
    const receipt = {
      connect_nodes: 'Connection saved',
      create_curriculum: 'Curriculum created',
      edit_context: 'Page updated',
      extend_curriculum: 'Curriculum updated',
      record_assessment: 'Assessment recorded',
      review_evidence: 'Review saved',
      set_profile: 'Learning preferences saved',
    }[name] || 'Changes saved'
    if (data.graph === 'pending') {
      toast.warning(receipt + '. Your graph is still updating. In Mastery, choose Update analysis to retry.', { duration: 8500 })
    } else {
      toast.success(receipt)
    }
    if (name === 'create_curriculum') go(0, data.entry.data.nodes[0].id, 1)
  }
  const common = {
    user,
    historical,
    show,
    graph,
    root,
    roots,
    state,
    pick,
    navigate,
    read,
    go,
    create,
    run,
    refresh,
    busy,
    write,
    close,
    error,
    learningOrigin,
  }
  const save = () => ({
    field,
    opt,
    camera: focus.control.current?.snapshot(),
    lens: focus.lens,
  })
  function restore(v) {
    const f = graph.fields.find((n) => n.id === v.field)
    if (v.field && !f) {
      toast.warning('This version doesn’t include that curriculum.')
      return
    }
    options({
      ...defaults,
      ...v.opt,
      hidden: graph.fields.map((n) => n.id).filter((k) => v.opt.hidden?.includes(k)),
    })
    setPage(0)
    setMode(0)
    setField(v.field)
    setTopic('')
    syncRoute(0, 0, v.field)
    focus.set(v.lens || emptyLens, false)
    setSelected('')
    setPanel('')
    setCamera((c) => ({ version: c.version + 1, initial: v.camera }))
  }
  const toggle = (name) => popup(pop === name ? '' : name)
  const hits = graph.all
    .filter(n => matchesReading(n, graph, query, historical))
    .slice(0, 60)
  const indexOnly = page === 0
  const menuTitle = page ? sections[page][0] : root?.title || (graph.fields.length ? 'All fields' : mode ? tabs[mode][0] : 'Knowledge graph')
  const bottom = () => {
    setSelected('')
    setPanel(compact() || page ? '' : 'filters')
  }
  const showPanel = (p) => {
    setPanel(p)
    setSelected('')
    popup('')
  }
  const noData = !graph.fields.length
  function historyAt(seq) {
    seek(seq === history.length ? null : seq)
    setSelected('')
    setField('')
    setTopic('')
    syncRoute(0, 0, '')
    focus.set(emptyLens, false)
    setPanel('')
    setPage(0)
    setMode(0)
  }
  if (!ready || (offline && !user))
    return (
      <div className="university entrance" data-account="reports">
        <h1>Applied IQ</h1>
        {offline ? (
          <>
            <p>{offline}</p>
            <Pressable onClick={() => location.reload()}>Try again</Pressable>
            <a href={daily}>Daily report</a>
          </>
        ) : (
          <p role="status">Opening your curriculum…</p>
        )}
      </div>
    )
  const historyPending = user?.record.historyPending === true
  async function reconnect() {
    const data = await load()
    accept(data)
    if (data?.record.historyPending) toast.info('Earlier lessons are still unavailable. You can keep working here.')
    else toast.success('Learning history is up to date.')
  }
  const currentPanel = panel === 'detail' && !picked ? 'filters' : panel
  const mobileTitle =
    panel === 'detail'
      ? picked?.title
      : panel === 'filters'
        ? 'Filters'
        : panel === 'focus'
          ? 'Focus'
          : 'Saved views'
  const detail = currentPanel === 'detail'
  const fullscreen = detail && expanded && !smallScreen
  const sourceName = page ? menuTitle : tabs[mode][0]
  const pageRoots = roots.filter((n) => net.visible.has(n.id))
  return (
    <div className="studio university" data-account="reports">
      <div role="region" aria-label="Learning tools" className={'mast' + (indexOnly ? '' : ' iq-toolbar')}>
        <div className="row headleft" data-picker="">
          {indexOnly && !noData ? <Pressable className="workspace" aria-expanded={pop === 'fields'}
            aria-label={menuTitle + ', select a field'} onClick={() => toggle('fields')}>
            <span>{menuTitle}</span><ChevronDown />
          </Pressable> : <h1>{menuTitle}</h1>}
          {pop === 'fields' && (
            <div className="menuPopup scroll" ref={menuRef}>
              <small>Field of study</small>
              <Pressable className="line" onClick={() => scope('')}><Network />All fields</Pressable>
              {graph.fields.map(n => <Pressable key={n.id} className="line" onClick={() => scope(n.id)}>
                <span>{n.title}</span><small>{n.complete} / {n.leaves.length}</small>
              </Pressable>)}
              <Pressable className="line" onClick={create}><Plus />New curriculum</Pressable>
            </div>
          )}
        </div>
        {indexOnly && (
        <nav aria-label="Curriculum views">
          {tabs.map(([name, Icon], i) => {
            const button = (
              <Pressable
                key={name}
                aria-label={name}
                aria-current={indexOnly && mode === i ? 'page' : undefined}
                title={name}
                onClick={() => view(i)}
              >
                {mode === i && <Selection group={viewGroup} />}
                <Icon />
                <span>{name}</span>
              </Pressable>
            )
            return i || noData ? (
              button
            ) : (
              <div className="viewChoice" data-picker="" key={name}>
                {button}
                <Pressable
                  title="Graph layouts"
                  aria-label="Graph layouts"
                  aria-expanded={pop === 'layouts'}
                  onClick={() => toggle('layouts')}
                >
                  <ChevronDown />
                </Pressable>
                {pop === 'layouts' && (
                  <div className="layoutList scroll" ref={menuRef}>
                    <small>Graph layout</small>
                    {layouts.map((layout) => {
                      const Graphic = layoutIcons[layout]
                      return (
                        <Pressable
                          className="line"
                          key={layout}
                          aria-pressed={opt.layout === layout}
                          title={descriptions[layout]}
                          onClick={() => {
                            view(0)
                            patch({ layout })
                          }}
                        >
                          <Graphic />
                          {layout}
                          {opt.layout === layout && <Check />}
                        </Pressable>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>)}
        <div className="row right">
          {page === 2 && user && (
            <Btn title="Refresh" disabled={busy} onClick={() => run(refresh)}><RefreshCw /></Btn>
          )}
          {page === 3 && user && (
            <Btn title={historyPending ? 'Download recent learning record (JSON)' : 'Download full learning record (JSON)'} onClick={() => download(historyPending ? 'applied-iq-recent.json' : 'applied-iq.json', user.record)}><Download /></Btn>
          )}
          {page === 3 && !user && <small>Sample evidence</small>}
          {history.length > 0 && <Btn title="Curriculum history" onClick={() => show('history')}><History /></Btn>}
          {user && <Btn title="Learning settings" onClick={() => show('account')}><Settings2 /></Btn>}
          {!noData && <Btn title="Search pages" onClick={() => show('search')}><Search /></Btn>}
          {indexOnly && !noData && <>
            {mode === 2 && <Btn title={outline ? 'Read pages' : 'View diagram'} active={!!outline} onClick={() => {
              setOutline(outline ? 0 : 1)
              syncRoute(0, 2, field, topic, !outline)
            }}><Workflow /></Btn>}
            <Btn title="Filters" aria-expanded={panel === 'filters'} active={panel === 'filters'}
              onClick={() => showPanel(panel === 'filters' ? '' : 'filters')}>
              <SlidersHorizontal />
            </Btn>
          </>}
          {page === 1 && !noData && !historical && <Pressable className="primary iq-new" onClick={create} aria-label="New curriculum">
            <Plus /><span>New curriculum</span>
          </Pressable>}
        </div>
      </div>
      {historyPending && (
        <div className="iq-recovery">
          <p role="status">Earlier lessons are temporarily unavailable. New work still saves.</p>
          <Pressable disabled={busy} onClick={() => run(reconnect)}>Check again</Pressable>
        </div>
      )}
      <main className="surface">
        {indexOnly && !noData && (mode !== 2 || outline || !reading) ? (
          <h1 className="sr-only">{mode === 2 && outline ? 'Diagram' : sourceName} · {menuTitle}</h1>
        ) : null}
        <section
          ref={stageRef}
          tabIndex={-1}
          inert={fullscreen || (smallScreen && !!currentPanel)}
          className="stage"
          aria-label={indexOnly ? tabs[mode][0] : menuTitle}
        >
          {root && mode !== 2 && (
            <div className="row crumbs">
              <Btn title="All fields" onClick={() => scope('')}>
                <ArrowLeft />
              </Btn>
              <Pressable onClick={() => scope('')}>All fields</Pressable>
              <ChevronRight />
              <Pressable onClick={() => pick(root)}>{root.title}</Pressable>
              {picked &&
                picked !== root &&
                picked.path.includes(root.id) &&
                picked.path.slice(1).map((id) => (
                  <span key={id}>
                    <ChevronRight />
                    <Pressable onClick={() => pick(graph.index.get(id))}>
                      {graph.index.get(id).title}
                    </Pressable>
                  </span>
                ))}
            </div>
          )}
          {historical && (
            <div className="row replay">
              Revision {rev} of {history.length} · Read only
              <Input
                aria-label="Displayed revision"
                type="range"
                min="0"
                max={history.length}
                value={rev}
                onChange={(e) => historyAt(+e.target.value)}
              />
              <Pressable onClick={() => historyAt(history.length)}>Return to latest</Pressable>
            </div>
          )}
          {noData && page !== 4 && page !== 3 ? (
            <FirstSubject pending={historyPending} page={page} mode={mode} historical={historical} create={create}
              latest={() => historyAt(history.length)} connect={() => go(4)} />
          ) : (
            <>
              {page === 0 &&
                mode === 0 &&
                (net.nodes.length ? (
                  <Graph
                    key={camera.version}
                    net={net}
                    opt={opt}
                    {...focus.props}
                    initialCamera={camera.initial}
                    onPick={(action, node, alt) => {
                      if (alt || panel === 'focus') {
                        focus.pick(node)
                        showPanel('focus')
                      } else inspectNode(node)
                    }}
                    onSlice={(slice) => patch({ slice })}
                    help={() => show('guide')}
                  />
                ) : (
                  <div className="intro">
                    <h2>No matching objectives</h2>
                    <Pressable className="outline" onClick={reset}>
                      Reset filters
                    </Pressable>
                  </div>
                ))}
              {page === 0 && mode === 1 && <Table net={net} graph={graph} pick={pick} />}
              {page === 0 && mode === 2 && (outline === 1
                ? <Mermaid {...common} roots={pageRoots} />
                : reading
                  ? <Reader {...common} key={reading.id} node={reading} visible={net.visible} reset={reset} />
                  : <PageIndex {...common} visible={net.visible} reset={reset} />)}
              {page === 1 && <Curricula {...common} roots={graph.fields} />}
              {page === 2 && <Analytics {...common} />}
              {page === 3 && <Ledger {...common} />}
              {page === 4 && <Agents {...common} />}
              {page === 5 && <StudyQueue {...common} />}
            </>
          )}
        </section>
        {currentPanel && (
          <>
            <Pressable
              className="shade"
              onClick={detail ? dismiss : () => showPanel('')}
              tabIndex={-1}
              aria-label="Dismiss side panel"
            />
            <aside
              ref={panelRef}
              data-details={detail ? '' : undefined}
              className={fullscreen ? 'readingMode' : undefined}
              style={{ '--width': (detail ? detailWidth : width) + 'px' }}
              aria-label={mobileTitle || 'Inspector'}
            >
              {!fullscreen && (
                <Resizer
                  key={detail ? 'detail' : 'filters'}
                  size={detail ? detailWidth : width}
                  setSize={detail ? setDetailWidth : setWidth}
                  defaultSize={detail ? 400 : 264}
                  min={detail ? 320 : 240}
                  max={detail ? 580 : 455}
                />
              )}
              {detail ? (
                <div className="detailTools">
                  <Pressable onClick={back}>
                    <ArrowLeft />{' '}
                    {trail.length ? 'Back' : 'Back to ' + sourceName.toLowerCase()}
                  </Pressable>
                  {!smallScreen && (
                    <Pressable
                      onClick={() => setExpanded(!expanded)}
                      aria-label={expanded ? 'Collapse details' : 'Expand details'}
                      title={expanded ? 'Collapse details' : 'Expand details'}
                    >
                      {expanded ? <Minimize2 /> : <Maximize2 />}
                    </Pressable>
                  )}
                  <Pressable
                    onClick={dismiss}
                    aria-label="Close details"
                    title="Close details (Esc)"
                  >
                    <X />
                  </Pressable>
                </div>
              ) : (
                <Pressable
                  className="mobileClose"
                  aria-label="Close panel"
                  onClick={() => showPanel('')}
                >
                  <X />
                </Pressable>
              )}
              {detail && picked ? (
                <Inspector
                  {...common}
                  key={picked.id + attempt}
                  n={picked}
                  attempt={attempt}
                  pick={(node) => pick(node, '', true)}
                  trace={() => {
                    go(0)
                    patch({ depth: 5, status: -1, relation: 'All', hidden: [] })
                    focus.set({
                      ...emptyLens,
                      start: attempt ? 'attempt:' + attempt : picked.id,
                    })
                    showPanel('focus')
                  }}
                />
              ) : currentPanel === 'focus' || currentPanel === 'views' ? (
                <div className="scroll sidebody">
                  <div className="row sideHead">
                    <Btn title="Back to filters" onClick={bottom}>
                      <ArrowLeft />
                    </Btn>
                    <strong>{currentPanel === 'focus' ? 'Focus' : 'Views'}</strong>
                  </div>
                  {currentPanel === 'focus' ? (
                    <FocusPanel focus={focus} net={net} open={inspectNode} />
                  ) : (
                    <StoredViews key={storage} storage={storage} save={save} restore={restore} />
                  )}
                </div>
              ) : (
                <Filters
                  {...common}
                  net={net}
                  opt={opt}
                  patch={patch}
                  scope={scope}
                  setPanel={showPanel}
                  mode={indexOnly ? mode : -1}
                  reset={reset}
                  history={history}
                />
              )}
            </aside>
          </>
        )}
      </main>
      {modal && (
        <Modal title={headings[modal]} close={close}>
          {modal === 'create' && <Create {...common} />}
          {modal === 'extend' && target && <Extend {...common} n={target} />}
          {(modal === 'assess' || modal === 'practice') && target &&
            <Assess {...common} n={readingCopy(target, graph.index.get(target.path[0]), historical)} exercise={exercise} />}
          {modal === 'connect' && target && <Connect {...common} n={target} />}
          {modal === 'profile' && <Preferences {...common} state={current} />}
          {modal === 'review' && target && <Review {...common} n={target} reviewId={reviewId} />}
          {modal === 'edit' && target && <Edit {...common} n={target} />}
          {modal === 'account' && (
            <>
              <p>{user?.email}</p>
              <Pressable className="line" onClick={() => show('profile')}>
                <Settings2 />
                Learning preferences
              </Pressable>
              <Pressable className="line" onClick={() => go(4)}>
                <Plug />
                Learning agents
              </Pressable>
              <Pressable
                className="line"
                onClick={() =>
                  run(async () => {
                    await refresh()
                    close()
                    toast.success('Learning history refreshed')
                  })
                }
              >
                <RefreshCw />
                Refresh curriculum
              </Pressable>
              <a className="line" href="/settings">
                Account settings <SquareArrowOutUpRight />
              </a>
              <a className="line" href={daily}>
                Daily report <SquareArrowOutUpRight />
              </a>
              <Pressable
                className="line"
                onClick={() => window.dispatchEvent(new Event('applied-iq:sign-out'))}
              >
                Sign out
              </Pressable>
            </>
          )}
          {modal === 'search' && (
            <>
              <Input
                type="search"
                autoFocus
                aria-label="Search curriculum"
                placeholder="Search titles, text and pass criteria"
                value={query}
                onChange={(e) => type(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && hits[0]) navigate(hits[0])
                }}
              />
              <div className="results">
                {hits.map((n) => (
                  <Pressable key={n.id} className="line" onClick={() => navigate(n)}>
                    <span>{n.title}</span>
                    <small>{n.type}</small>
                  </Pressable>
                ))}
                {!hits.length && <p>No matching pages</p>}
              </div>
            </>
          )}
          {modal === 'history' && (
            <>
              <p>
                {user
                  ? 'Choose a version to see the curriculum at that point in time.'
                  : 'This sample history stays separate from your account.'}
              </p>
              <label>
                Revision {rev ?? history.length} of {history.length}
                <Input
                  aria-label="History revision"
                  type="range"
                  min="0"
                  max={history.length}
                  value={rev ?? history.length}
                  onChange={(e) => historyAt(+e.target.value)}
                />
              </label>
              {history[(rev ?? history.length) - 1] && (
                <p>
                  {date(history[(rev ?? history.length) - 1].at)} ·{' '}
                  {history[(rev ?? history.length) - 1].kind ||
                    history[(rev ?? history.length) - 1].method}
                </p>
              )}
              <div className="row">
                <Pressable className="primary" onClick={close}>
                  Show graph
                </Pressable>
                <Pressable
                  className="outline"
                  onClick={() => {
                    historyAt(history.length)
                    close()
                  }}
                >
                  Latest
                </Pressable>
              </div>
            </>
          )}
          {modal === 'guide' && (
            <>
              <p>
                Select a field to open its cluster. Select a point for details and evidence.
                Table and Pages let you look up a topic by name.
              </p>
              <p>
                Drag to rotate. Scroll or hold Shift and drag to pan. Pinch or hold Ctrl
                and scroll to zoom. Shift + 1 fits the graph. Shift + 0 resets the view.
              </p>
              <p>
                With the graph in focus, press [ or ] to move between points. Enter opens a point.
                F traces a connection. Shift + 2 fits the selection.
              </p>
              <h3>Graph layouts</h3>
              {layouts.map((k) => (
                <Pressable
                  key={k}
                  className="guideLine"
                  onClick={() => {
                    patch({ layout: k })
                    close()
                  }}
                >
                  <b>{k}</b> {descriptions[k]}
                </Pressable>
              ))}
              <h3>Mastery</h3>
              {states.map((s, i) => (
                <p key={i}>
                  <i className="swatch" style={{ background: colors[i] }} /> {s} ·{' '}
                  {
                    [
                      'No scored work yet.',
                      'At least one criterion scored below 2.',
                      'Every criterion scored at least 2. An independent pass is still due.',
                      'An independent attempt scored 3 or 4 on every criterion.',
                      'A reviewed pass on a new task, with different evidence, at least seven days after an earlier pass.',
                    ][i]
                  }
                </p>
              ))}
            </>
          )}
          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
      {error && !modal && (
        <div className="notice" role="alert">
          <span>{error}</span>
          <Pressable type="button" aria-label="Dismiss error" onClick={() => setError('')}>
            <X />
          </Pressable>
        </div>
      )}
    </div>
  )
}
