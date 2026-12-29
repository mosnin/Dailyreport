'use client'
import { DisclosureTitle } from '@/components/ui/disclosure'
import { Input, Form, Picker } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useLayoutEffect, useState, useSyncExternalStore, useRef } from 'react'
import {
  ChevronRight,
  EyeOff,
  X,
  Check,
  SlidersHorizontal,
  Scan,
  Bookmark,
  History,
  ArrowLeft,
  ArrowDown,
  ArrowUp,
} from '@/components/icons'
import { states, colors } from '../lib/model.mjs'
import { layouts, descriptions, fieldColor } from '../lib/atlas.mjs'
import { sortRows } from '../lib/craft/table-behaviors'
import { useStudyClock, Status } from './shared'
import { Btn } from './Graph'

function Choice({ label, options, value, change }) {
  return (
    <label className="selector">
      <span>{label}</span>
      <Picker aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {options.map((s, i) => (
          <option value={s} key={i}>
            {s}
          </option>
        ))}
      </Picker>
      <ChevronRight />
    </label>
  )
}
const depths = ['Fields', 'Phases', 'Systems', 'Subsystems', 'Objectives', 'Evidence']
const densities = ['Off', 'Main nodes', 'Automatic', 'Detailed']
export function Filters({
  graph,
  net,
  opt,
  patch,
  root,
  scope,
  setPanel,
  reset,
  show,
  history,
  mode,
}) {
  const choose = (name, key, list) => (
    <Choice label={name} value={opt[key]} options={list} change={(v) => patch({ [key]: v })} />
  )
  const toggle = (title, key) => (
    <Pressable
      className="toggle"
      key={key}
      role="switch"
      aria-checked={!!opt[key]}
      onClick={() => patch({ [key]: !opt[key] })}
    >
      {title}
      <i>{opt[key] && <Check />}</i>
    </Pressable>
  )
  const range = (title, key, min, max, unit = '') => (
    <label className="selector">
      <span>
        {title} · {opt[key]}
        {unit}
      </span>
      <Input
        type="range"
        aria-label={title}
        min={min}
        max={max}
        value={opt[key]}
        onChange={(e) => patch({ [key]: +e.target.value })}
      />
    </label>
  )
  const visible = graph.leaves.filter((n) => net.visible.has(n.id))
  const lab = opt.layout !== 'Clusters'
  return (
    <>
      <div className="scroll sidebody">
        <div className="row spread sideHead">
          <strong>Filters</strong>
          <Pressable className="muted" onClick={reset}>
            Reset
          </Pressable>
        </div>
        <details open>
          <DisclosureTitle>Fields of study</DisclosureTitle>
          {root && (
            <Pressable className="line back" onClick={() => scope('')}>
              <ArrowLeft />
              All fields
            </Pressable>
          )}
          {graph.fields.map((n) => {
            const hidden = root ? n.id !== root.id : opt.hidden.includes(n.id)
            return (
              <div key={n.id} className={'catrow' + (hidden ? ' off' : '')}>
                <Pressable
                  onClick={() => scope(n.id === root?.id ? '' : n.id)}
                  title={n.id === root?.id ? 'Show all fields' : 'Open ' + n.title}
                  aria-label={n.id === root?.id ? 'Show all fields' : 'Open ' + n.title}
                >
                  <i
                    className="swatch"
                    style={{
                      background:
                        opt.tint === 'Monochrome'
                          ? '#bdbdbd'
                          : opt.tint === 'Mastery'
                            ? colors[n.level]
                            : fieldColor(graph, n.id),
                    }}
                  />
                  <span>{n.title}</span>
                  <small>{n.leaves.length}</small>
                </Pressable>
                {!root && (
                  <Pressable
                    aria-label={(hidden ? 'Show ' : 'Hide ') + n.title}
                    className="eye"
                    disabled={!hidden && opt.hidden.length === graph.fields.length - 1}
                    onClick={() =>
                      patch({
                        hidden: hidden
                          ? opt.hidden.filter((id) => id !== n.id)
                          : [...opt.hidden, n.id],
                      })
                    }
                  >
                    <EyeOff />
                  </Pressable>
                )}
              </div>
            )
          })}
        </details>
        <details open>
          <DisclosureTitle>Scope</DisclosureTitle>
          <Choice
            label="Mastery"
            options={['All', ...states]}
            value={states[opt.status] || 'All'}
            change={(s) => patch({ status: states.indexOf(s) })}
          />
          <Choice
            label="Depth"
            options={depths}
            value={depths[opt.depth]}
            change={(s) => patch({ depth: depths.indexOf(s) })}
          />
          {choose('Links', 'relation', ['All', 'Structure', 'Prerequisites', 'Related'])}
        </details>
        {mode === 0 && (
          <>
            <details open>
              <DisclosureTitle>Graph</DisclosureTitle>
              {choose('Layout', 'layout', layouts)}
              {choose('Color by', 'tint', ['Field', 'Mastery', 'Monochrome'])}
              {opt.tint === 'Mastery' && (
                <div className="legend">
                  {states.map((s, i) => (
                    <Pressable
                      key={s}
                      aria-pressed={opt.status === i}
                      onClick={() => patch({ status: opt.status === i ? -1 : i })}
                    >
                      <i className="swatch" style={{ background: colors[i] }} />
                      {s}
                      <small>{visible.filter((n) => n.level === i).length}</small>
                    </Pressable>
                  ))}
                </div>
              )}
              {lab && <p className="hint">{descriptions[opt.layout]}</p>}
              {opt.layout === 'Geographic' && (
                <small>
                  {net.placed} mapped · {net.nodes.length - net.placed} without locations
                </small>
              )}
              {opt.layout === 'Timeline' && (
                <small>
                  {net.days.length ? net.days[0] + ' to ' + net.days.at(-1) : 'No dated attempts'}
                </small>
              )}
            </details>
            <details>
              <DisclosureTitle>
                <SlidersHorizontal />
                Graph settings
              </DisclosureTitle>
              {choose('Node size', 'size', ['Scope', 'Connections', 'Uniform'])}
              <Choice
                label="Labels"
                options={densities}
                value={densities[opt.labels]}
                change={(s) => patch({ labels: densities.indexOf(s) })}
              />
              {range('Scale', 'scale', 60, 170, '%')}
              {lab ? (
                <>
                  {range('Depth slice', 'slice', -100, 100)}
                  {Object.entries({
                    arcs: 'Curved links',
                    bundle: 'Bundle links',
                    flow: 'Show flow',
                    gravity: 'Gravity',
                    anchors: 'Data labels',
                    lens: 'Reveal lens',
                    well: 'Pointer attraction',
                    waves: 'Arrival waves',
                    lod: 'Group at a distance',
                    gpu: 'Hardware acceleration',
                    sound: 'Flight sounds',
                    haptics: 'Vibrate during flight',
                  }).map(([k, v]) => toggle(v, k))}
                </>
              ) : (
                <small>Switch from Clusters to another layout to adjust depth and flow.</small>
              )}
            </details>
            <Pressable className="line" onClick={() => setPanel('focus')}>
              <Scan />
              Focus a connection
              <ChevronRight />
            </Pressable>
            <Pressable className="line" onClick={() => setPanel('views')}>
              <Bookmark />
              Saved views
              <ChevronRight />
            </Pressable>
            {history.length > 0 && (
              <Pressable className="line" onClick={() => show('history')}>
                <History />
                History
                <ChevronRight />
              </Pressable>
            )}
          </>
        )}
        {!visible.length && (
          <p className="hint">No objectives match these filters.</p>
        )}
      </div>
      <div className="sidebottom">
        {visible.length} of {graph.leaves.length} {graph.leaves.length === 1 ? 'objective' : 'objectives'}
      </div>
    </>
  )
}
function observeViews(change) {
  window.addEventListener('storage', change)
  window.addEventListener('rq:views', change)
  return () => {
    window.removeEventListener('storage', change)
    window.removeEventListener('rq:views', change)
  }
}
function viewsFor(key) {
  try {
    return localStorage.getItem(key) ?? '[]'
  } catch {
    return null
  }
}
function readViews(raw) {
  try {
    const list = JSON.parse(raw)
    if (Array.isArray(list))
      return list.filter((v) => typeof v?.name === 'string' && layouts.includes(v?.opt?.layout))
  } catch {}
  return null
}
export function StoredViews({ storage, save, restore }) {
  const [name, type] = useState(''), [message, say] = useState('')
  const raw = useSyncExternalStore(observeViews, () => viewsFor(storage), () => '[]')
  const saved = readViews(raw)
  const items = saved ?? []
  const update = (list, status) => {
    try {
      if (!saved || viewsFor(storage) !== raw) {
        say('Your views changed in another tab. Check the list and try again.')
        return false
      }
      localStorage.setItem(storage, JSON.stringify(list))
      window.dispatchEvent(new Event('rq:views'))
      say(status)
      return true
    } catch {
      say('Couldn’t update saved views. Check your browser’s storage settings.')
      return false
    }
  }
  return (
    <div className="deskFields">
      <h2>Saved views</h2>
      <p>Saved views keep your layout, filters, focus and camera position in this browser.</p>
      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          if (items.some((item) => item.name === name.trim()))
            return say('You already have a view with that name. Choose another.')
          if (update([{ name: name.trim(), ...save() }, ...items], 'View saved.')) type('')
        }}
      >
        <label>
          View name
          <Input
            value={name}
            required
            maxLength={80}
            onChange={(e) => type(e.target.value)}
            placeholder="Exam review"
          />
        </label>
        <Pressable type="submit" className="outline" disabled={!saved || !name.trim() || items.length >= 80}>
          Save current view
        </Pressable>
      </Form>
      <p role="status">{!saved ? 'Couldn’t read the saved views on this device.' : items.length >= 80 ? 'You’ve saved 80 views. Remove one to make room.' : message}</p>
      {items.map((item) => (
        <div className="row" key={item.name}>
          <Pressable className="line" onClick={() => restore(item)}>
            <span>{item.name}</span>
            <small>{item.opt.layout}</small>
          </Pressable>
          <Btn
            title={'Delete view ' + item.name}
            onClick={() => update(items.filter((i) => i !== item), 'View removed.')}
          >
            <X />
          </Btn>
        </div>
      ))}
    </div>
  )
}
export function Table({ net, graph, pick }) {
  const { date } = useStudyClock()
  const [sort, order] = useState({}),
    [filter, query] = useState(''),
    [kind, choose] = useState('All')
  const [widths, resize] = useState([252, 160, 104, 192, 128, 96, 152])
  const start = useRef(null)
  const cols = [
    ['title', 'Subject'],
    ['source', 'Field'],
    ['type', 'Level'],
    ['level', 'Mastery'],
    ['progress', 'Completion'],
    ['count', 'Attempts'],
    ['last', 'Last assessed'],
  ]
  // Keep the subject in view when a phone or an open inspector leaves
  // too little room for a spreadsheet. Keep the active sort visible too.
  const area = useRef(null)
  const [narrow, setNarrow] = useState(false)
  const [measure, compare] = useState('level')
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 740))
    observer.observe(area.current)
    return () => observer.disconnect()
  }, [])
  const selected = sort.key && sort.key !== 'title' ? sort.key : measure
  const visible = narrow ? cols.filter(([key]) => key === 'title' || key === selected) : cols
  function chooseMetric(key) {
    compare(key)
    if (sort.key !== 'title') order({})
  }
  function sortBy(key) {
    if (key !== 'title') compare(key)
    const direction = sort.key === key ? sort.dir : 'none'
    order(direction === 'descending' ? {} : {
      key, dir: direction === 'ascending' ? 'descending' : 'ascending',
    })
  }
  const list = sortRows(
    graph.all
      .filter(
        (n) =>
          net.byId.has(n.id) &&
          (kind === 'All' || n.type === kind) &&
          n.title.toLowerCase().includes(filter.toLowerCase().trim()),
      )
      .map((n) => ({
        ...n,
        count: n.attempts.length,
        source: graph.index.get(n.path[0]).title,
        last: n.attempts.at(-1)?.at,
      })),
    sort,
  )
  const move = (i, w) =>
    resize((prev) => prev.map((s, j) => (j === i ? Math.min(650, Math.max(w, 96)) : s)))
  return (
    <>
      <div className="tableTools">
        <Input
          type="search"
          aria-label="Filter table"
          placeholder="Filter by subject"
          value={filter}
          onChange={(e) => query(e.target.value)}
        />
        <Picker aria-label="Row type" value={kind} onChange={(e) => choose(e.target.value)}>
          {['All', 'field', 'phase', 'system', 'subsystem', 'objective'].map((t) => (
            <option key={t} value={t}>
              {t === 'All' ? 'All levels' : t[0].toUpperCase() + t.slice(1)}
            </option>
          ))}
        </Picker>
        <small role="status">{list.length} {list.length === 1 ? 'row' : 'rows'}</small>
      </div>
      <div className="tb-scroll" ref={area}>
        <table className="register" aria-label="Curriculum by subject" data-compare={narrow}
          style={{ width: narrow ? '100%' : widths.reduce((a, b) => a + b, 0) }}>
          <colgroup>
            {visible.map(([k], i) => (
              <col key={k} style={{ width: narrow ? i ? 'clamp(151px, 43%, 245px)' : 'auto' : widths[i] }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {visible.map(([k, v], i) => {
                const dir = sort.key === k ? sort.dir : 'none'
                const arrow = dir === 'ascending' ? <ArrowUp /> : dir === 'descending' ? <ArrowDown /> : null
                return (
                  <th key={narrow && i ? 'metric' : k} aria-sort={dir} scope="col">
                    {narrow && i === 1 ? (
                      <div className="iq-compare">
                        <Picker aria-label="Compare subjects by" value={selected} onChange={e => chooseMetric(e.target.value)}>
                          {cols.slice(1).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                        </Picker>
                        <Pressable aria-label={'Sort by ' + v} title={'Sort by ' + v} onClick={() => sortBy(k)}>
                          {arrow || <span className="iq-sort-both"><ArrowUp /><ArrowDown /></span>}
                        </Pressable>
                      </div>
                    ) : <Pressable onClick={() => sortBy(k)}>{v}{arrow}</Pressable>}
                    {!narrow && <span
                      className="grip"
                      role="separator"
                      aria-label={'Resize ' + v}
                      tabIndex={0}
                      aria-orientation="vertical"
                      aria-valuenow={widths[i]}
                      aria-valuemax={650}
                      aria-valuemin={96}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId)
                        start.current = { x: e.clientX, width: widths[i] }
                      }}
                      onPointerMove={(e) => {
                        if (start.current)
                          move(i, start.current.width + e.clientX - start.current.x)
                      }}
                      onPointerCancel={() => (start.current = null)}
                      onPointerUp={() => (start.current = null)}
                      onKeyDown={(e) => {
                        if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                          e.preventDefault()
                          move(i, widths[i] + (e.key === 'ArrowRight' ? 8 : -8))
                        }
                      }}
                    />}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {list.map((n) => (
              <tr
                key={n.id}
                onClick={() => pick(graph.index.get(n.id))}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault()
                    const next =
                      e.key === 'ArrowDown'
                        ? e.currentTarget.nextElementSibling
                        : e.currentTarget.previousElementSibling
                    next?.querySelector('button')?.focus()
                  }
                }}
              >
                <td>
                  <Pressable title={n.title}>
                    <span>{n.title}</span>
                  </Pressable>
                </td>
                {visible.slice(1).map(([key]) => (
                  <td data-metric={key} key={key}>
                    {key === 'level' ? <Status n={n} /> :
                      key === 'progress' ? n.complete + ' / ' + n.leaves.length :
                      key === 'last' ? n.last ? date(n.last) : '—' :
                      n[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <div className="blank iq-table-empty">
          No matching subjects
          {(filter || kind !== 'All') && (
            <Pressable className="outline" onClick={() => { query(''); choose('All') }}>
              Clear table filters
            </Pressable>
          )}
        </div>}
      </div>
    </>
  )
}
