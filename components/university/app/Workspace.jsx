'use client'
import { useMemo, useState, useRef, useEffect, useCallback } from 'react'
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
  BookOpen,
  ChartNoAxesCombined,
  ShieldCheck,
  Plug,
  ArrowLeft,
  Menu,
  X,
  RefreshCw,
  Download,
  History,
  UserRound,
  NotebookPen,
  SquareArrowOutUpRight,
  Settings2,
  Workflow,
  CalendarDays,
  CalendarRange,
  Library,
  ClipboardList,
} from 'lucide-react'
import { sample } from '../lib/examples.mjs'
import { analyze, replay, states, colors, snapshot } from '../lib/model.mjs'
import { atlas, defaults, layouts, descriptions } from '../lib/atlas.mjs'
import { api, apiPath, Modal, date, download } from './shared'
import { Curricula, Inspector, Tree, Analytics, Ledger, Agents, Mermaid } from './Views'
import { Account, Create, Edit, Review, Preferences } from './Forms'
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
  ['Analytics', ChartNoAxesCombined],
  ['Evidence', ShieldCheck],
  ['Agents & CLI', Plug],
]
const headings = {
  login: 'Sign in',
  signup: 'Create an account',
  create: 'New curriculum',
  review: 'Review evidence',
  profile: 'Learning preferences',
  edit: 'Edit context',
  search: 'Search',
  history: 'Curriculum history',
  guide: 'Graph guide',
  account: 'Your account',
}
const sandbox = sample()
const compact = () => window.innerWidth < 840
function locationFor(reports, login, path) {
  return (reports ? '' : login || 'https://www.reports.quest') + path
}

export default function Workspace({ reports = false, preview = false }) {
  const login = process.env.NEXT_PUBLIC_REPORTS_URL
  const publicView = preview || (!reports && !!login)
  const [offline, failed] = useState(''),
    [ready, setReady] = useState(publicView),
    [user, setUser] = useState(null)
  const [page, setPage] = useState(0),
    [mode, setMode] = useState(0),
    [outline, setOutline] = useState(0)
  const [field, setField] = useState(''),
    [selected, setSelected] = useState(''),
    [attempt, setAttempt] = useState('')
  const [panel, setPanel] = useState('filters'),
    [width, setWidth] = useState(264),
    [detailWidth, setDetailWidth] = useState(400),
    [expanded, setExpanded] = useState(false),
    [smallScreen, setSmallScreen] = useState(false),
    [trail, setTrail] = useState([])
  const returnTo = useRef(null)
  const panelRef = useRef(null)
  const scrollRestore = useRef(null)
  const stageRef = useRef(null)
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
  const [modal, open] = useState(''),
    [pop, popup] = useState(''),
    [query, type] = useState('')
  const [notice, tell] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [camera, setCamera] = useState({ version: 0 })
  const menuRef = useRef(null),
    deepLink = useRef(false)
  const current = useMemo(() => (user ? replay(user.record.events) : sandbox), [user])
  const history = user ? user.record.events : current.attempts
  const historical = rev !== null && rev < history.length
  const state = useMemo(() => snapshot(current, user?.record, rev), [current, user, rev])
  const graph = useMemo(() => analyze(state), [state])
  const root = graph.index.get(field),
    picked = graph.index.get(selected)
  const roots = root ? [root] : graph.fields
  const net = useMemo(() => atlas(graph, state, root, opt), [graph, state, root, opt])
  const focus = useLens(net)
  const storage = 'applied-iq:views:' + (user?.record.owner || 'sample')
  const daily = locationFor(reports, login, '/reports/daily')
  const close = () => {
    open('')
    setError('')
  }
  const show = (name) => {
    popup('')
    setError('')
    if (name === 'login' || name === 'signup') {
      if (reports || login) {
        location.assign(
          locationFor(reports, login, name === 'login' ? '/sign-in' : '/sign-up') +
            '?redirect_url=%2Flearn',
        )
        return
      }
    }
    if (name === 'search') type('')
    open(name)
  }
  const refresh = useCallback(async () => {
    if (publicView) return
    const res = await fetch(apiPath('/api/workspace'), { cache: 'no-store' })
    if (reports && (res.status === 401 || res.redirected)) {
      location.replace(
        '/sign-in?redirect_url=' + encodeURIComponent('/learn' + location.search),
      )
      throw Error('Please sign in to open your record.')
    }
    if (res.status === 401) {
      setUser(null)
      seek(null)
      return
    }
    if (!res.ok) throw Error((await res.json()).error || 'Please retry.')
    const data = await res.json()
    if (!data.record?.events) throw Error('Your record is unavailable. Please try again.')
    setUser(data)
    failed('')
  }, [reports, publicView])
  useEffect(() => {
    if (compact()) setPanel('')
    if (reports && location.hostname === 'applied-iq.vercel.app') {
      location.replace(
        'https://www.reports.quest' +
          (preview ? '/explore/learn' : '/learn') +
          location.search +
          location.hash,
      )
      return
    }
    const hash = location.hash.slice(1)
    if (['signup', 'login'].includes(hash)) show(hash)
    refresh()
      .catch((e) => failed(e.message))
      .finally(() => setReady(true))
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (document.querySelector('dialog[open]')) return
        e.preventDefault()
        show('search')
      }
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        if (menuRef.current) {
          popup('')
          return
        }
        if (panelRef.current?.hasAttribute('data-details')) {
          dismiss()
          return
        }
        setPanel((old) =>
          old === 'detail' || old === 'views' || old === 'focus'
            ? !compact()
              ? 'filters'
              : ''
            : compact()
              ? ''
              : old,
        )
        setSelected('')
      }
    }
    const outside = (e) => {
      if (!e.target.closest('[data-picker]')) popup('')
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', outside)
    }
  }, [refresh, dismiss])
  useEffect(() => {
    if (!ready || deepLink.current) return
    deepLink.current = true
    const params = new URLSearchParams(location.search)
    const f = params.get('field'),
      layout = params.get('layout')
    if (graph.fields.some((n) => n.id === f)) {
      setField(f)
      setMode(2)
    }
    if (layouts.includes(layout)) {
      options((old) => ({ ...old, layout }))
      setMode(0)
    }
    const view = location.hash.slice(1)
    if (view === 'table') setMode(1)
    if (['pages', 'tree', 'mermaid'].includes(view)) {
      setMode(2)
      setOutline(view === 'mermaid' ? 1 : 0)
    }
    if (view === 'mastery') options((old) => ({ ...old, tint: 'Mastery' }))
    const route = ['graph', 'curricula', 'analytics', 'evidence', 'agents'].indexOf(view)
    if (route > 0) {
      setPage(route)
      setPanel('')
    }
  }, [ready, graph])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => tell(''), 5200)
    return () => clearTimeout(t)
  }, [notice])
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
  function scope(id) {
    setField(id)
    setSelected('')
    setAttempt('')
    focus.set(emptyLens, false)
    popup('')
    if (id) patch({ status: -1 })
    setPanel(compact() || page ? '' : 'filters')
    setCamera((c) => ({ version: c.version + 1 }))
  }
  function go(p = 0, f = '', v = 0) {
    setPage(p)
    setMode(v === 1 ? 2 : v === 2 ? 1 : 0)
    setOutline(0)
    scope(f)
    setPanel(!p && !compact() ? 'filters' : '')
    close()
    if (p) seek(null)
  }
  function view(v) {
    setPage(0)
    setMode(v)
    popup('')
    setSelected('')
    if (compact()) setPanel('')
    else if (panel === 'detail' || panel === 'focus' || panel === 'views' || page !== 0)
      setPanel('filters')
  }
  function reset() {
    scope('')
    setPanel(compact() ? '' : 'filters')
    options(defaults)
    if (page) setPage(0)
  }
  function navigate(n) {
    go(0, n.path[0])
    patch({ depth: Math.max(opt.depth, n.path.length - 1) })
    pick(n)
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
    await refresh()
    close()
    tell(
      data.graph === 'pending'
        ? 'Saved. Graph sync pending. Retry in Analytics.'
        : 'Saved to signed record',
    )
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
    go,
    create,
    run,
    refresh,
    tell,
    busy,
    write,
    close,
    error,
    reports,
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
      tell('The saved field is unavailable at this revision.')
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
    focus.set(v.lens || emptyLens, false)
    setSelected('')
    setPanel(compact() ? '' : 'filters')
    setCamera((c) => ({ version: c.version + 1, initial: v.camera }))
  }
  const toggle = (name) => popup(pop === name ? '' : name)
  const hits = graph.all
    .filter((n) =>
      (n.title + ' ' + n.context).toLowerCase().includes(query.toLowerCase().trim()),
    )
    .slice(0, 60)
  const indexOnly = page === 0
  const menuTitle = page ? sections[page][0] : 'Applied IQ'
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
    focus.set(emptyLens, false)
    setPanel(compact() ? '' : 'filters')
    setPage(0)
    setMode(0)
  }
  if (!ready || (offline && !user))
    return (
      <div className="university entrance" data-account={reports ? 'reports' : 'independent'}>
        <h1>Applied IQ</h1>
        {offline ? (
          <>
            <p>{offline}</p>
            <button onClick={() => location.reload()}>Try again</button>
            <a href={daily}>Daily report</a>
          </>
        ) : (
          <p role="status">Opening your curriculum…</p>
        )}
      </div>
    )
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
    <div className="studio university" data-account={reports ? 'reports' : 'independent'}>
      <header className="mast">
        <div className="row headleft" data-picker="">
          <Btn
            title="Workspace menu"
            aria-expanded={pop === 'menu'}
            onClick={() => toggle('menu')}
          >
            {pop === 'menu' ? <X /> : <Menu />}
          </Btn>
          <button
            className="workspace"
            aria-expanded={pop === 'fields'}
            aria-label="Select a field"
            onClick={() => toggle('fields')}
          >
            <span>{menuTitle}</span>
            <ChevronDown />
          </button>
          {!user && <span className="demoFlag">Sample</span>}
          {pop && pop !== 'layouts' && (
            <div className="menuPopup scroll" ref={menuRef}>
              {pop === 'fields' ? (
                <>
                  <small>Field of study</small>
                  <button
                    className="line"
                    onClick={() => {
                      if (page === 1 || page === 4) go(0)
                      else scope('')
                    }}
                  >
                    <Network />
                    All fields
                  </button>
                  {graph.fields.map((n) => (
                    <button
                      key={n.id}
                      className="line"
                      onClick={() => {
                        if (page === 1 || page === 4) go(0, n.id)
                        else scope(n.id)
                      }}
                    >
                      <span>{n.title}</span>
                      <small>
                        {n.complete} / {n.leaves.length}
                      </small>
                    </button>
                  ))}
                  <button className="line" onClick={create}>
                    <Plus />
                    New curriculum
                  </button>
                </>
              ) : (
                <>
                  <small>Applied IQ</small>
                  {sections.map(([label, Icon], i) => (
                    <button
                      key={i}
                      className="line"
                      aria-current={i === page ? 'page' : undefined}
                      onClick={() => go(i, i === 1 ? '' : field)}
                    >
                      <Icon />
                      {label}
                    </button>
                  ))}
                  <button
                    className="line"
                    onClick={() => {
                      go(0, field, 1)
                      setOutline(1)
                    }}
                  >
                    <Workflow />
                    Mermaid
                  </button>
                  {history.length > 0 && (
                    <button className="line" onClick={() => show('history')}>
                      <History />
                      History
                    </button>
                  )}
                  <hr />
                  <small>Daily Report</small>
                  <a className="line" href={daily}>
                    <NotebookPen />
                    Daily report
                  </a>
                  <a className="line" href={locationFor(reports, login, '/today')}>
                    <ClipboardList />
                    Today
                  </a>
                  <a className="line" href={locationFor(reports, login, '/trackers')}>
                    <BookOpen />
                    Trackers
                  </a>
                  {reports && (
                    <>
                      <a className="line" href="/reports/education">
                        <BookOpen />
                        Study log
                      </a>
                      <a className="line" href="/agents">
                        <Plug />
                        Agent connections
                      </a>
                    </>
                  )}
                  <a className="line" href={locationFor(reports, login, '/calendar')}>
                    <CalendarDays />
                    Calendar
                  </a>
                  <a className="line" href={locationFor(reports, login, '/reports/weekly')}>
                    <CalendarRange />
                    Weekly report
                  </a>
                  {!user && (
                    <a className="line" href={locationFor(reports, login, '/explore/report')}>
                      <FileText />
                      Sample report
                    </a>
                  )}
                  <hr />
                  {user && (
                    <button className="line" onClick={() => show('profile')}>
                      <Settings2 />
                      Learning preferences
                    </button>
                  )}
                  <button className="line" onClick={() => show(user ? 'account' : 'login')}>
                    <UserRound />
                    {user ? 'Your account' : 'Sign in'}
                  </button>
                  {!user && <small>Sample curricula and simulated evidence</small>}
                </>
              )}
            </div>
          )}
        </div>
        <nav aria-label="Curriculum views">
          {tabs.map(([name, Icon], i) => {
            const button = (
              <button
                key={name}
                aria-label={name}
                aria-current={indexOnly && mode === i ? 'page' : undefined}
                title={name}
                onClick={() => view(i)}
              >
                <Icon />
                <span>{name}</span>
              </button>
            )
            return i ? (
              button
            ) : (
              <div className="viewChoice" data-picker="" key={name}>
                {button}
                <button
                  title="Graph layouts"
                  aria-label="Graph layouts"
                  aria-expanded={pop === 'layouts'}
                  onClick={() => toggle('layouts')}
                >
                  <ChevronDown />
                </button>
                {pop === 'layouts' && (
                  <div className="layoutList scroll" ref={menuRef}>
                    <small>Graph layout</small>
                    {layouts.map((layout) => {
                      const Graphic = layoutIcons[layout]
                      return (
                        <button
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
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <div className="row right">
          <a className="journal" href={daily} aria-label="Daily report" title="Daily report">
            <NotebookPen />
            <span>Daily report</span>
          </a>
          {user ? (
            <Btn title="Your account" onClick={() => show('account')}>
              <UserRound />
            </Btn>
          ) : (
            <button className="login" onClick={() => show('login')}>
              Sign in
            </button>
          )}
          <Btn title="Search" onClick={() => show('search')}>
            <Search />
          </Btn>
          <Btn title="New curriculum" data-create onClick={create}>
            <Plus />
          </Btn>
          <Btn
            title="Filters"
            aria-expanded={panel === 'filters'}
            active={panel === 'filters'}
            onClick={() => {
              setSelected('')
              setPanel(panel === 'filters' ? '' : 'filters')
            }}
          >
            <SlidersHorizontal />
          </Btn>
        </div>
      </header>
      <main className="surface">
        <section
          ref={stageRef}
          tabIndex={-1}
          inert={fullscreen || (smallScreen && !!currentPanel)}
          className="stage"
          aria-label={indexOnly ? tabs[mode][0] : menuTitle}
        >
          {root && (
            <div className="row crumbs">
              <Btn title="All fields" onClick={() => scope('')}>
                <ArrowLeft />
              </Btn>
              <button onClick={() => scope('')}>All fields</button>
              <ChevronRight />
              <button onClick={() => pick(root)}>{root.title}</button>
              {picked &&
                picked !== root &&
                picked.path.includes(root.id) &&
                picked.path.slice(1).map((id) => (
                  <span key={id}>
                    <ChevronRight />
                    <button onClick={() => pick(graph.index.get(id))}>
                      {graph.index.get(id).title}
                    </button>
                  </span>
                ))}
            </div>
          )}
          {historical && (
            <div className="row replay">
              Revision {rev} of {history.length} · Read only
              <input
                aria-label="Displayed revision"
                type="range"
                min="0"
                max={history.length}
                value={rev}
                onChange={(e) => historyAt(+e.target.value)}
              />
              <button onClick={() => historyAt(history.length)}>Return to latest</button>
            </div>
          )}
          {!indexOnly && (
            <div className="pageTitle">
              <h1>{menuTitle}</h1>
              {page === 2 && user && (
                <button className="outline" disabled={busy} onClick={() => run(refresh)}>
                  <RefreshCw />
                  Refresh
                </button>
              )}
              {page === 3 && user && (
                <button
                  className="outline"
                  onClick={() => download('applied-iq.json', user.record)}
                >
                  <Download />
                  Export record
                </button>
              )}
              {page === 3 && !user && <small>Simulated attempts · unsigned</small>}
              {page === 1 && (
                <button className="outline" onClick={create}>
                  <Plus />
                  New curriculum
                </button>
              )}
            </div>
          )}
          {noData && page !== 4 && page !== 3 ? (
            <div className="intro">
              <small>{historical ? 'Historical view' : 'Applied IQ'}</small>
              <h1>{historical ? 'No curriculum at this revision' : 'Start with one field'}</h1>
              <p>
                {historical
                  ? 'Move forward in history to inspect a later version.'
                  : 'Outline a system, define the skill each phase tests and keep the work that demonstrates it.'}
              </p>
              {historical ? (
                <button className="outline" onClick={() => historyAt(history.length)}>
                  Return to latest
                </button>
              ) : (
                <>
                  <div className="row">
                    <button className="primary" onClick={create}>
                      <Plus />
                      New curriculum
                    </button>
                    <button className="outline" onClick={() => go(4)}>
                      Connect an agent
                    </button>
                  </div>
                  <a href={reports ? '/explore' : '/sample'}>
                    Explore a sample graph <SquareArrowOutUpRight />
                  </a>
                </>
              )}
            </div>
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
                    <button className="outline" onClick={reset}>
                      Reset filters
                    </button>
                  </div>
                ))}
              {page === 0 && mode === 1 && <Table net={net} graph={graph} pick={pick} />}
              {page === 0 && mode === 2 && (
                <>
                  <div className="row pageTabs">
                    {['Outline', 'Mermaid', 'Curricula'].map((p, i) => (
                      <button
                        key={p}
                        aria-pressed={i === outline}
                        onClick={() => setOutline(i)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  {outline === 0 &&
                    (!pageRoots.length ? (
                      <div className="intro">
                        <h2>No matching objectives</h2>
                        <button className="outline" onClick={reset}>
                          Reset filters
                        </button>
                      </div>
                    ) : (
                      <Tree
                        {...common}
                        roots={pageRoots}
                        filter={opt.status < 0 ? null : opt.status}
                        visible={net.byId}
                      />
                    ))}
                  {outline === 1 &&
                    (pageRoots.length ? (
                      <Mermaid {...common} roots={pageRoots} />
                    ) : (
                      <button className="outline" onClick={reset}>
                        Reset filters
                      </button>
                    ))}
                  {outline === 2 && <Curricula {...common} />}
                </>
              )}
              {page === 1 && <Curricula {...common} />}
              {page === 2 && <Analytics {...common} />}
              {page === 3 && <Ledger {...common} />}
              {page === 4 && <Agents {...common} />}
            </>
          )}
        </section>
        {currentPanel && (
          <>
            <button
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
                  <button onClick={back}>
                    <ArrowLeft />{' '}
                    {trail.length ? 'Back' : 'Back to ' + sourceName.toLowerCase()}
                  </button>
                  {!smallScreen && (
                    <button
                      onClick={() => setExpanded(!expanded)}
                      aria-label={expanded ? 'Collapse details' : 'Expand details'}
                      title={expanded ? 'Collapse details' : 'Expand details'}
                    >
                      {expanded ? <Minimize2 /> : <Maximize2 />}
                    </button>
                  )}
                  <button
                    onClick={dismiss}
                    aria-label="Close details"
                    title="Close details (Esc)"
                  >
                    <X />
                  </button>
                </div>
              ) : (
                <button
                  className="mobileClose"
                  aria-label="Close panel"
                  onClick={() => showPanel('')}
                >
                  <X />
                </button>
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
                    <StoredViews storage={storage} save={save} restore={restore} />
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
          {['signup', 'login'].includes(modal) && (
            <Account {...common} signup={modal === 'signup'} />
          )}
          {modal === 'create' && <Create {...common} />}
          {modal === 'profile' && <Preferences {...common} state={current} />}
          {modal === 'review' && picked && <Review {...common} n={picked} />}
          {modal === 'edit' && picked && <Edit {...common} n={picked} />}
          {modal === 'account' && (
            <>
              <p>{user?.email}</p>
              <button className="line" onClick={() => show('profile')}>
                <Settings2 />
                Learning preferences
              </button>
              <button className="line" onClick={() => go(4)}>
                <Plug />
                Agents & CLI
              </button>
              <button
                className="line"
                onClick={() =>
                  run(async () => {
                    await refresh()
                    close()
                    tell('Record refreshed')
                  })
                }
              >
                <RefreshCw />
                Refresh curriculum
              </button>
              {reports ? (
                <>
                  <a className="line" href="/settings">
                    Account settings <SquareArrowOutUpRight />
                  </a>
                  <a className="line" href={daily}>
                    Daily report <SquareArrowOutUpRight />
                  </a>
                  <button
                    className="line"
                    onClick={() => window.dispatchEvent(new Event('applied-iq:sign-out'))}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <button
                  className="line"
                  onClick={() =>
                    run(async () => {
                      await api('/api/auth/sign-out', {})
                      location.replace('/')
                    })
                  }
                >
                  Sign out
                </button>
              )}
            </>
          )}
          {modal === 'search' && (
            <>
              <input
                type="search"
                autoFocus
                aria-label="Search curriculum"
                placeholder="Find a field, system or objective"
                value={query}
                onChange={(e) => type(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && hits[0]) navigate(hits[0])
                }}
              />
              <div className="results">
                {hits.map((n) => (
                  <button key={n.id} className="line" onClick={() => navigate(n)}>
                    <span>{n.title}</span>
                    <small>{n.type}</small>
                  </button>
                ))}
                {!hits.length && <p>No matching subjects</p>}
              </div>
            </>
          )}
          {modal === 'history' && (
            <>
              <p>
                {user
                  ? 'Each revision corresponds to a signed change.'
                  : 'Simulated assessment history. No results are added to your account.'}
              </p>
              <label>
                Revision {rev ?? history.length} of {history.length}
                <input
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
                <button className="primary" onClick={close}>
                  Show graph
                </button>
                <button
                  className="outline"
                  onClick={() => {
                    historyAt(history.length)
                    close()
                  }}
                >
                  Latest
                </button>
              </div>
            </>
          )}
          {modal === 'guide' && (
            <>
              <p>
                Click a field to open its cluster. Click a smaller point to inspect its context
                and evidence. Use Table or Pages to navigate by name.
              </p>
              <p>
                Drag to rotate. Shift-drag or scroll to pan. Pinch or hold Control while
                scrolling to zoom. Shift + 1 fits the graph. Shift + 0 resets the camera.
              </p>
              <p>
                Focus the canvas and use [ or ] to select a node. Enter opens it. F traces a
                connection. Shift + 2 fits a selection.
              </p>
              <h3>Graph layouts</h3>
              {layouts.map((k) => (
                <button
                  key={k}
                  className="guideLine"
                  onClick={() => {
                    patch({ layout: k })
                    close()
                  }}
                >
                  <b>{k}</b> {descriptions[k]}
                </button>
              ))}
              <h3>Mastery</h3>
              {states.map((s, i) => (
                <p key={i}>
                  <i className="swatch" style={{ background: colors[i] }} /> {s} ·{' '}
                  {
                    [
                      'No current assessment.',
                      'A rubric dimension is below two.',
                      'Foundation shown, independent pass pending.',
                      'Independent score of at least three on every dimension.',
                      'A second, reviewed transfer pass on new work at least seven days later.',
                    ][i]
                  }
                </p>
              ))}
              <p>
                Signatures establish the sequence and integrity of recorded assessments. This
                is a personal academic record, with no accredited degree or IQ score.
              </p>
            </>
          )}
          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
      {(notice || (error && !modal)) && (
        <button
          role="status"
          className="notice"
          onClick={() => {
            tell('')
            setError('')
          }}
        >
          {error || notice}
          <X />
        </button>
      )}
    </div>
  )
}
