import { Segments } from '@/components/ui/segments'
import { DisclosureTitle } from '@/components/ui/disclosure'
import { Input, Form, Picker } from "@/components/ui/fields";
import { Confirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/notifications";
import { readingCopy } from '../lib/curriculum.mjs'
import { Pressable } from "@/components/ui/button";
import { useEffect, useState, useRef } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  Pencil,
  Download,
  Check,
  Copy,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
} from '@/components/icons'
import { Bar, Status, useStudyClock, useLearningRequest, download } from './shared'
import { criteria, attemptLabel, attemptGroup, score, telemetry, diagram } from '../lib/model.mjs'
import { LineTrend, RadarComparison } from '@/components/charts/Charts'
import { skills } from '../lib/skills.mjs'
export function Attempt({ a, open = false }) {
  const { date } = useStudyClock()
  return (
    <details className="attempt" open={open}>
      <DisclosureTitle>
        <span>
          {date(a.at)} · {a.method}
        </span>
        <b>
          {attemptLabel(a)} ·{' '}
          {score(a)}%
        </b>
      </DisclosureTitle>
      <p className="attempt-task">{a.task}</p>
      <p>
        {a.support} · {a.transfer ? 'New application' : 'Standard task'} · {a.actor}
      </p>
      <blockquote>{a.evidence}</blockquote>
      {criteria.map((k) => (
        <div className="split" key={k}>
          {k}
          <b>{a.scores[k]} / 4</b>
        </div>
      ))}
      <p>{a.feedback}</p>
      {a.review && (
        <p>
          {a.review === 'reject' ? 'Excluded from results' : 'Accepted'} · {a.comment}
        </p>
      )}
    </details>
  )
}
export function Inspector({ graph, n, pick, user, show, go, read, historical, attempt, trace }) {
  const { date } = useStudyClock()
  const copy = readingCopy(n, graph.index.get(n.path[0]), historical)
  const selected = attempt && n.attempts.find(a => a.id === attempt)
  const canReview = user && !historical && n.rubric
  return (
    <section className="inspector scroll">
      <header>
        <small>{n.type}</small>
      </header>
      <div className="trail" role="navigation" aria-label="Curriculum path">
        {n.path.slice(0, -1).map((k) => (
          <Pressable key={k} onClick={() => pick(graph.index.get(k))}>
            {graph.index.get(k).title}
            <ChevronRight />
          </Pressable>
        ))}
      </div>
      <h2 tabIndex={-1}>{n.title}</h2>
      <div className="iq-inspect-status">
        <Status n={n} />
        <Pressable className="primary iq-open-page" onClick={() => read(n)}>
          Read page <ArrowUpRight />
        </Pressable>
      </div>
      {n.phaseResult && <h3>{n.phaseResult}</h3>}
      <p className="context">{copy.context}</p>
      {selected && <>
        <Attempt a={selected} open key={selected.id} />
        {canReview && !selected.review && (
          <Pressable className="primary" onClick={() => show('review', selected.id)}>
            Review this attempt
          </Pressable>
        )}
      </>}
      <Pressable className="line" onClick={trace}>
        Focus connections <ArrowUpRight />
      </Pressable>
      {user && !historical && (
        <Pressable className="outline" onClick={() => show('edit')}>
          <Pencil />
          Edit page
        </Pressable>
      )}
      {n.rubric && (
        <>
          <h3>Pass criteria</h3>
          <p>{copy.rubric}</p>
        </>
      )}
      <h3>
        {n.complete} of {n.leaves.length} objectives mastered
      </h3>
      <Bar n={n} />
      {n.children.map((c) => (
        <Pressable className="row" key={c.id} onClick={() => pick(c)}>
          {c.title}
          <Status n={c} />
        </Pressable>
      ))}
      {['needs', 'related'].map(
        (k) =>
          n[k].length > 0 && (
            <div key={k}>
              <h3>{k === 'needs' ? 'Prerequisites' : 'Related concepts'}</h3>
              {n[k].map((id) => (
                <Pressable className="row" key={id} onClick={() => pick(graph.index.get(id))}>
                  {graph.index.get(id).title}
                  <ArrowRight />
                </Pressable>
              ))}
            </div>
          ),
      )}
      {n.due && <p>Review due {date(n.due)}</p>}
      <h3>Evidence · {n.attempts.length}</h3>
      {n.pending && <p>Review the new evidence to confirm demonstrated mastery.</p>}
      {canReview && (!selected || selected.review) && n.attempts.some((a) => !a.review) && (
        <Pressable className="primary" onClick={() => show('review')}>
          {selected ? 'Review other attempts' : 'Review evidence'}
        </Pressable>
      )}
      {!n.attempts.length && (
        <p>{user && !historical ? 'Open the page to save your first attempt.' : 'No attempts yet.'}</p>
      )}
      {n.attempts
        .toReversed()
        .filter((a) => a.id !== attempt)
        .slice(0, 10)
        .map((a) => (
          <Attempt a={a} key={a.id} />
        ))}
      <Pressable className="outline" onClick={() => go(2, n.path[0])}>
        View mastery <ArrowUpRight />
      </Pressable>

      {user && <CopyText text={n.id} label="Copy page ID" />}
    </section>
  )
}
export function Analytics({ state, root, roots, graph, pick, user, run, busy }) {
  const { date, dayAt, zone } = useStudyClock()
  const api = useLearningRequest()
  const data = telemetry(root?.attempts || state.attempts, dayAt),
    [sync, setSync] = useState(null)
  const within = (n) => !root || n.path.includes(root.id)
  const leaves = graph.leaves.filter(within)
  const waiting = leaves.filter(n => n.blocked.length).length
  const upcoming = graph.queue.filter(within).slice(0, 6)
  return (
    <div className="scroll analytics">
      <div className="metrics">
        {[
          ['Independent passes', data.passes + ' / ' + data.attempts],
          ['Pass rate', data.attempts ? data.passRate + '%' : '—'],
          ['Transfer passes', data.transferPasses],
          ['Demonstrated', leaves.filter((n) => n.level === 4).length],
        ].map(([t, v]) => (
          <article key={t}>
            {t}
            <strong>{v}</strong>
          </article>
        ))}
      </div>
      <div className="cards">
        <article>
          <h2>{root ? 'Phase' : 'Field'} mastery</h2>
          {(root ? root.children : roots).map((n) => (
            <Pressable className="barRow" key={n.id} onClick={() => pick(n)}>
              <div className="split">
                {n.title}
                <b>
                  {n.complete} / {n.leaves.length}
                </b>
              </div>
              <Bar n={n} />
            </Pressable>
          ))}
          <p>Includes every objective with a current independent pass.</p>
        </article>
        <article>
          <h2>Weekly pass rate</h2>
          {data.weeks.length ? (
            <LineTrend
              title="Weekly pass rate"
              data={data.weeks.slice(-12).map(w => ({ ...w, date: w.week, label: w.week.slice(5) }))}
              series={[{ key:'passRate', name:'Pass rate' }]}
              domain={[0,100]} suffix="%" height={185}
              detail={point => <div className="px-3 py-2 text-xs">
                {point.week} · {point.passes} of {point.attempts} passed
              </div>}
            />
          ) : (
            <p>Save an attempt to see your weekly pass rate.</p>
          )}
          <p>Weeks start on Monday in {zone.replaceAll('_', ' ')}. Excluded attempts don’t count.</p>
        </article>
        <article>
          <h2>Assessment method</h2>
          {data.methods.map((m) => (
            <div className="row" key={m.method}>
              {m.method}
              <b>{m.attempts ? m.passes + ' / ' + m.attempts + ' passed' : '—'}</b>
            </div>
          ))}
          <p>Only independent work can pass. The total includes guided and prompted practice.</p>
        </article>
        <article>
          <h2>Reasoning profile</h2>
          {!!data.attempts && <RadarComparison title="Reasoning profile" metric="skill"
            series={[{ key:'points', name:'Score' }]} height={246}
            data={criteria.map(k => ({ skill:k, points:data.rubric[k] }))} />}
          {criteria.map(k => <div className="split" key={k}>
            {k}<b>{data.attempts ? data.rubric[k] + '%' : '—'}</b>
          </div>)}
          <p>Average score for each criterion as a percentage of its four points.</p>
        </article>
        <article>
          <h2>Ready to study</h2>
          {!upcoming.length && <p>No new objectives or reviews due.</p>}
          {upcoming.map((n) => (
              <Pressable key={n.id} className="row" onClick={() => pick(n)}>
                {n.title}
                <small>{n.due ? date(n.due) : 'New'}</small>
              </Pressable>
            ))}
          {waiting > 0 && <p>{waiting} {waiting === 1 ? 'objective needs' : 'objectives need'} a prerequisite.</p>}
        </article>
        <article>
          <h2>After a missed attempt</h2>
          <p>
            See which study methods you tried next across all curricula and how often you passed.
          </p>
          {user ? (
            <>
              <Pressable
                className="outline"
                disabled={busy}
                onClick={() => run(async () => setSync(await api('/api/graph', {})))}
              >
                {busy ? 'Updating…' : 'Update analysis'}
              </Pressable>
              {sync && (
                <>
                  <p>
                    {sync.patterns.length ? sync.patterns.length + (sync.patterns.length === 1 ? ' pattern' : ' patterns')
                      : 'Try an objective again to compare methods.'}
                  </p>
                  {sync.patterns.map(([a, b, total, wins]) => (
                    <div className="row" key={a + b}>
                      {a} → {b}
                      <b>
                        {wins}/{total} passed
                      </b>
                    </div>
                  ))}
                </>
              )}
            </>
          ) : (
            <p>Sign in to analyze your own attempts.</p>
          )}
        </article>
      </div>
    </div>
  )
}
const changes = {
  assess: 'Attempt recorded', review: 'Evidence reviewed', add: 'Pages added',
  edit: 'Page edited', link: 'Pages linked', profile: 'Preferences saved',
}

const reviewFilters = ['All', 'Passed', 'Needs work', 'Practice', 'Pending', 'Excluded']
  .map(value => ({ value, label: value }))

export function Ledger({ root, state, user, graph, pick, historical, go, create }) {
  const { date } = useStudyClock()
  const [filter, set] = useState('All')
  const [limit, show] = useState(12)
  const record = useRef(null)
  const [search, find] = useState('')
  const match = search.trim().toLowerCase()
  const list = (root?.attempts || state.attempts)
    .toReversed()
    .filter(a => !match || [graph.index.get(a.node)?.title, a.task, a.evidence, a.feedback, a.comment]
      .some(text => text?.toLowerCase().includes(match)))
    .filter(a => filter === 'All' || (filter === 'Pending' ? !a.review : attemptGroup(a) === filter))
  return (
    <div className="scroll ledger">
      <div className="iq-ledger-head">
        <h2><span role="status">{list.length} {list.length === 1 ? 'attempt' : 'attempts'}</span></h2>
        {user && <Pressable onClick={() => record.current?.focus()}><ShieldCheck /> Signed record</Pressable>}
      </div>
      <Input type="search" className="field" aria-label="Search evidence"
        placeholder="Topic, answer or feedback" value={search}
        onChange={event => { find(event.target.value); show(12) }} />
      <Segments label="Filter evidence" value={filter} options={reviewFilters}
        onChange={key => { set(key); show(12) }} />
      {!list.length && (filter !== 'All' || match ? <div className="iq-table-empty">
        No matching attempts
        <Pressable className="outline" onClick={() => { find(''); set('All'); show(12) }}>Clear filters</Pressable>
      </div> : user && !historical ? (
        <div className="iq-table-empty">
          <p>Save an answer and its scores to start your learning record.</p>
          {graph.fields.length ? (
            <Pressable className="outline" onClick={() => go(1)}>Choose a lesson <ArrowRight /></Pressable>
          ) : <Pressable className="outline" onClick={create}>New curriculum</Pressable>}
        </div>
      ) : <p>No attempts in this version.</p>)}
      {list.slice(0, limit).map((a) => (
        <article key={a.id}>
          <h3>
            <Pressable className="textLink" onClick={() => pick(graph.index.get(a.node), a.id)}>
              {graph.index.get(a.node).title}
              <ArrowUpRight />
            </Pressable>
          </h3>
          <Attempt a={a} />
        </article>
      ))}
      {limit < list.length && <Pressable className="outline" onClick={() => show(n => n + 12)}>
        Show {Math.min(12, list.length - limit)} more
      </Pressable>}
      {user && (
        <article className="iq-evidence-record">
          <h2 ref={record} tabIndex={-1}>
            <ShieldCheck /> Signed record · revision {state.revision}
          </h2>
          <details>
            <DisclosureTitle>Verify a record</DisclosureTitle>
            <p>Keep the public key and the latest record hash separately from your JSON export. They help check whether entries changed or disappeared.</p>
            <CopyText text={user.record.publicKey} label="Copy public key" />
            {user.record.head && <CopyText text={user.record.head} label="Copy latest hash" />}
          </details>
          <details>
            <DisclosureTitle>Phase results</DisclosureTitle>
            {user.record.events
              .at(-1)
              ?.phases?.filter((p) => !root || graph.index.get(p.id).path.includes(root.id))
              .map((p) => (
                <div className="row" key={p.id}>
                  {p.title}
                  <b>
                    {p.result} · {p.mastered}/{p.total}
                  </b>
                </div>
              ))}
          </details>
          <details>
            <DisclosureTitle>Curriculum history</DisclosureTitle>
            {user.record.events
              .filter(
                (e) =>
                  !root ||
                  e.data.nodes?.some((n) => graph.index.get(n.id).path.includes(root.id)) ||
                  [
                    e.data.id,
                    e.data.from,
                    e.data.node,
                    state.attempts.find((a) => a.id === e.data.attempt)?.node,
                  ].some((id) => graph.index.get(id)?.path.includes(root.id)),
              )
              .toReversed()
              .map((e) => (
                <div className="row" key={e.id}>
                  #{e.seq} {changes[e.kind] || e.kind} ·{' '}
                  {e.data.nodes?.[0]?.title || e.data.changes?.title || e.actor}
                  <small>{date(e.at)}</small>
                </div>
              ))}
          </details>
        </article>
      )}
    </div>
  )
}
function CopyText({ text, label }) {
  const [ok, set] = useState(false)
  return (
    <Pressable
      className="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          set(true)
          setTimeout(() => set(false), 1800)
        } catch {
          toast.error('Couldn’t copy. Allow clipboard access and try again.')
        }
      }}
    >
      {ok ? <Check /> : <Copy />}
      {ok ? 'Copied' : label}
    </Pressable>
  )
}
const tutorTasks = {
  import_space: 'Import selected pages',
  map_field: 'Plan a curriculum',
  examine: 'Assess my understanding',
  plan_review: 'Plan my next review',
  make_cards: 'Make recall cards',
}
export function Agents({ user, show, run, refresh, busy, learningOrigin }) {
  const { date } = useStudyClock()
  const api = useLearningRequest()
  const [token, setToken] = useState('')
  const [visible, reveal] = useState(false)
  const url = learningOrigin
  return (
    <div className="scroll agents">
      <article>
        <h2>Connect an assistant</h2>
        <p>Choose which reports, trackers and learning records your assistant can use.</p>
        <a className="primary" href="/agents">Open agent connections</a>
      </article>
      {user && !!user.keys.length && <article className="iq-keys">
        <h2>Applied IQ keys</h2>
        {user.keys.map(k => (
          <div key={k.id} className="iq-key-row">
            <div>
              <strong>{k.label}</strong>
              <p>{({read:"Read",assess:"Read and assess",manage:"Read, assess and edit"})[k.scope] || k.scope} · Expires {date(k.expires)}</p>
            </div>
            <Confirm title={'Revoke access for ' + k.label + '?'}
              detail="This key will lose curriculum access immediately. Any connected Reports token keeps its other permissions."
              action="Revoke key" disabled={busy} className="outline" onConfirm={async () => {
                await api('/api/keys', { revoke: k.id })
                setToken('')
                toast.success('Curriculum access revoked.')
                await run(refresh)
              }}>Revoke</Confirm>
          </div>
        ))}
      </article>}
      <article>
        <details>
        <DisclosureTitle>Create a curriculum-only key</DisclosureTitle>
        <p>This key works only with the Applied IQ server. It can’t open reports, trackers or your study log.</p>
        {user && <>
          <p>Use Streamable HTTP and enter the key as a bearer token.</p>
          <pre>{url}/mcp</pre>
          <CopyText text={url + '/mcp'} label="Copy URL" />
        </>}
        {user ? (
          <>
            {!token && <Form
              onSubmit={(e) => {
                e.preventDefault()
                const data = Object.fromEntries(new FormData(e.currentTarget))
                run(async () => {
                  reveal(false)
                  setToken((await api('/api/keys', data)).token)
                  await refresh()
                })
              }}
            >
              <label>
                Agent name
                <Input name="label" maxLength={100} required placeholder="Personal tutor" />
              </label>
              <label>
                Access
                <Picker name="scope">
                  <option value="read">Read curriculum and evidence</option>
                  <option value="assess">Read and assess</option>
                  <option value="manage">Read, assess and edit curriculum</option>
                </Picker>
              </label>
              <Pressable type="submit" disabled={busy} className="primary">
                Issue 90-day token
              </Pressable>
            </Form>}
            {token && (
              <>
                <p role="status">Copy the key now. You can’t see it again after you close this page.</p>
                {visible && <pre>{token}</pre>}
                <div className="row iq-key-actions">
                  <CopyText text={token} label="Copy token" />
                  <Pressable className="outline" onClick={() => reveal(!visible)}>
                    {visible ? <><EyeOff /> Hide token</> : <><Eye /> Reveal token</>}
                  </Pressable>
                  <Pressable className="primary" onClick={() => setToken('')}>Done</Pressable>
                </div>
              </>
            )}
          </>
        ) : (
          <Pressable className="primary" onClick={() => show('login')}>
            Sign in to issue a token
          </Pressable>
        )}
        </details>
      </article>
      <article>
        <h2>Instructions for your tutor</h2>
        {Object.entries(skills).map(([name, text]) => (
          <details key={name}>
            <DisclosureTitle>{tutorTasks[name] || name}</DisclosureTitle>
            <p>{text}</p>
            <CopyText text={text} label="Copy instructions" />
          </details>
        ))}
      </article>
    </div>
  )
}
export function Mermaid({ roots, graph }) {
  const [id, set] = useState(''),
    [scale, zoom] = useState(1),
    [fitted, autoFit] = useState(true),
    [fit, setFit] = useState(1),
    [failedSource, fail] = useState(null)
  const options = roots.flatMap((n) => [n, ...n.children])
  const node = options.find((n) => n.id === id) || roots[0]
  const code = diagram(graph, node.id)
  const ref = useRef()
  useEffect(() => {
    let alive = true
    const host = ref.current
    const viewport = host.parentElement
    host.replaceChildren()
    function measure() {
      const svg = host.firstElementChild
      if (!svg) return
      const width = svg.viewBox.baseVal.width || svg.width.baseVal.value
      const height = svg.viewBox.baseVal.height || svg.height.baseVal.value
      setFit(
        Math.min(
          1,
          Math.max(0.01, (viewport.clientWidth - 6) / width),
          Math.max(0.01, (window.innerHeight * 0.65 - 38) / height),
        ),
      )
    }
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(document.documentElement)
    import('mermaid')
      .then(async ({ default: m }) => {
        m.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: {
            darkMode: true,
            background: '#000000',
            primaryColor: '#090909',
            primaryTextColor: '#eeeeee',
            primaryBorderColor: '#737373',
            lineColor: '#838383',
            secondaryColor: '#121212',
            tertiaryColor: '#080808',
            edgeLabelBackground: '#000000',
            fontFamily: 'Inter, sans-serif',
            fontSize: '13px',
          },
          flowchart: { htmlLabels: false, useMaxWidth: false },
        })
        const { svg } = await m.render('tree' + crypto.randomUUID().replaceAll('-', ''), code)
        if (alive) {
          fail(null)
          host.innerHTML = svg
          measure()
        }
      })
      .catch(() => { if (alive) fail(code) })
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [code])
  const factor = fitted ? fit : scale
  return (
    <div className="scroll diagram">
      <div className="toolbar">
        <Picker
          aria-label="Diagram field"
          value={node.id}
          onChange={(e) => {
            set(e.target.value)
            autoFit(true)
          }}
        >
          {options.map((n) => (
            <option key={n.id} value={n.id}>
              {n.type === 'phase' ? '↳ ' : ''}
              {n.title}
            </option>
          ))}
        </Picker>
        <Pressable className="outline" onClick={() => download('curriculum.mmd', code)}>
          <Download />
          Mermaid
        </Pressable>
      </div>
      {failedSource === code && <p role="alert">Couldn’t display the diagram. Download the Mermaid file to view it in another editor.</p>}
      <div className="zoomControls">
        <label>
          Scale · {Math.round(factor * 100)}%
          <Input
            type="range"
            aria-label="Diagram scale"
            min=".01"
            step=".01"
            max="2"
            value={factor}
            onChange={(e) => {
              autoFit(false)
              zoom(+e.target.value)
            }}
          />
        </label>
        <Pressable aria-pressed={fitted} onClick={() => autoFit(true)}>
          Fit diagram
        </Pressable>
        <Pressable
          aria-pressed={!fitted && scale === 1}
          onClick={() => {
            autoFit(false)
            zoom(1)
          }}
        >
          100%
        </Pressable>
      </div>
      <div className="mermaid">
        <div style={{ zoom: factor }} ref={ref} />
      </div>
      <details>
        <DisclosureTitle>Mermaid source</DisclosureTitle>
        <pre>{code}</pre>
      </details>
    </div>
  )
}
