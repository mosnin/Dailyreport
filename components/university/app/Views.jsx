import { useEffect, useState, useRef } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  Pencil,
  Download,
  Check,
  Copy,
  ShieldCheck,
  Plus,
  ArrowRight,
} from 'lucide-react'
import { Bar, Status, date, api, download } from './shared'
import { states, colors, criteria, passed, score, telemetry, diagram } from '../lib/model.mjs'
import { skills } from '../lib/skills.mjs'
export function Tree({ roots, graph, pick, filter, visible }) {
  const [expanded, setExpanded] = useState(false)
  function item(n) {
    if (visible && !visible.has(n.id)) return null
    if (!n.children.length && filter !== null && filter !== n.level) return null
    const row = (
      <button
        className="treeRow"
        onClick={(e) => {
          e.preventDefault()
          pick(n)
        }}
      >
        <span>
          <small>{n.type}</small>
          <span>{n.title}</span>
        </span>
        <Status n={n} />
        <b>{n.progress}%</b>
      </button>
    )
    if (!n.children.some((child) => !visible || visible.has(child.id)))
      return (
        <div className="leaf" key={n.id}>
          {row}
        </div>
      )
    return (
      <details
        key={n.id}
        open={expanded || n.type === 'field' || n.type === 'phase' || filter !== null}
      >
        <summary>
          <ChevronRight />
          {row}
        </summary>
        <div className="indent">{n.children.map(item)}</div>
      </details>
    )
  }
  return (
    <div className="scroll tree">
      <button className="outline" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Collapse' : 'Expand'} all
      </button>
      {roots.map(item)}
    </div>
  )
}
export function Curricula({ graph, go, create, pick }) {
  return (
    <div className="scroll">
      <div className="cards">
        {graph.fields.map((f) => (
          <article key={f.id}>
            <button className="textLink" onClick={() => go(0, f.id, 1)}>
              <h2>{f.title}</h2>
              <ArrowUpRight />
            </button>
            <p>{f.context}</p>
            <div className="split">
              <span>{f.children.length} phases</span>
              <b>
                {f.complete} / {f.leaves.length} mastered
              </b>
            </div>
            <Bar n={f} />
            {f.children.map((n, i) => (
              <button className="row" key={n.id} onClick={() => pick(n)}>
                0{i + 1}　{n.title}
                <Status n={n} />
              </button>
            ))}
          </article>
        ))}
        <button className="outline add" onClick={create}>
          <Plus />
          New curriculum
        </button>
      </div>
    </div>
  )
}
function Attempt({ a, open = false }) {
  return (
    <details className="attempt" open={open}>
      <summary>
        <span>
          {date(a.at)} · {a.method}
        </span>
        <b>
          {a.review === 'reject' ? 'Excluded' : passed(a) ? 'Passed' : 'Not passed'} ·{' '}
          {score(a)}%
        </b>
      </summary>
      <h4>{a.task}</h4>
      <p>
        {a.support} · {a.transfer ? 'Transfer' : 'Standard'} · {a.actor}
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
          Owner decision · {a.review} {a.comment}
        </p>
      )}
    </details>
  )
}
export function Inspector({ graph, n, pick, user, show, go, historical, attempt, trace }) {
  return (
    <section className="inspector scroll">
      <header>
        <small>{n.type}</small>
      </header>
      <div className="trail" role="navigation" aria-label="Curriculum path">
        {n.path.slice(0, -1).map((k) => (
          <button key={k} onClick={() => pick(graph.index.get(k))}>
            {graph.index.get(k).title}
            <ChevronRight />
          </button>
        ))}
      </div>
      <h2 tabIndex={-1}>{n.title}</h2>
      <Status n={n} />
      {n.phaseResult && <h3>{n.phaseResult}</h3>}
      <p className="context">{n.context}</p>
      {attempt &&
        n.attempts
          .filter((a) => a.id === attempt)
          .map((a) => <Attempt a={a} open key={a.id} />)}
      <button className="line" onClick={trace}>
        Focus connections <ArrowUpRight />
      </button>
      {user && !historical && (
        <button className="outline" onClick={() => show('edit')}>
          <Pencil />
          Edit context
        </button>
      )}
      {n.rubric && (
        <>
          <h3>Pass criteria</h3>
          <p>{n.rubric}</p>
        </>
      )}
      <h3>
        {n.complete} of {n.leaves.length} objectives mastered
      </h3>
      <Bar n={n} />
      {n.children.map((c) => (
        <button className="row" key={c.id} onClick={() => pick(c)}>
          {c.title}
          <Status n={c} />
        </button>
      ))}
      {['needs', 'related'].map(
        (k) =>
          n[k].length > 0 && (
            <div key={k}>
              <h3>{k === 'needs' ? 'Prerequisites' : 'Related concepts'}</h3>
              {n[k].map((id) => (
                <button className="row" key={id} onClick={() => pick(graph.index.get(id))}>
                  {graph.index.get(id).title}
                  <ArrowRight />
                </button>
              ))}
            </div>
          ),
      )}
      {n.due && <p>Review due {date(n.due)}</p>}
      <h3>Evidence · {n.attempts.length}</h3>
      {n.pending && <p>Transfer evidence awaits owner review.</p>}
      {user && !historical && n.rubric && n.attempts.some((a) => !a.review) && (
        <button className="primary" onClick={() => show('review')}>
          Review evidence
        </button>
      )}
      {!n.attempts.length && (
        <p>No assessments yet. Ask your connected agent to examine this objective.</p>
      )}
      {n.attempts
        .toReversed()
        .filter((a) => a.id !== attempt)
        .slice(0, 10)
        .map((a) => (
          <Attempt a={a} key={a.id} />
        ))}
      <button className="outline" onClick={() => go(2, n.path[0])}>
        Field analytics <ArrowUpRight />
      </button>
      <button className="outline" onClick={() => go(0, n.path[0], 1)}>
        Open curriculum
      </button>
      {user && <CopyText text={n.id} label="Copy node ID" />}
    </section>
  )
}
export function Analytics({ state, root, roots, graph, pick, user, run, busy }) {
  const data = telemetry(root?.attempts || state.attempts),
    [sync, setSync] = useState(null)
  const within = (n) => !root || n.path.includes(root.id)
  const leaves = graph.leaves.filter(within)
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
            <button className="barRow" key={n.id} onClick={() => pick(n)}>
              <div className="split">
                {n.title}
                <b>
                  {n.complete} / {n.leaves.length}
                </b>
              </div>
              <Bar n={n} />
            </button>
          ))}
          <p>Mastered and demonstrated objectives count toward completion.</p>
        </article>
        <article>
          <h2>Weekly pass rate</h2>
          {data.weeks.length ? (
            <div className="plot">
              {data.weeks.slice(-8).map((w) => (
                <div key={w.week} title={w.passes + ' of ' + w.attempts + ' passed'}>
                  <small>{w.passRate}%</small>
                  <div style={{ height: Math.max(1, w.passRate * 1.3) }} />
                  <small>{w.week.slice(5)}</small>
                </div>
              ))}
            </div>
          ) : (
            <p>No assessments yet</p>
          )}
          <p>Weeks starting Monday, UTC. Excludes rejected evidence.</p>
        </article>
        <article>
          <h2>Assessment method</h2>
          {data.methods.map((m) => (
            <div className="row" key={m.method}>
              {m.method}
              <b>{m.attempts ? m.passes + ' / ' + m.attempts + ' passed' : '—'}</b>
            </div>
          ))}
          <p>Different tasks and levels of assistance can affect these comparisons.</p>
        </article>
        <article>
          <h2>Reasoning profile</h2>
          {criteria.map((k) => (
            <div key={k} className="barRow">
              <div className="split">
                {k}
                <b>{data.attempts ? data.rubric[k] + '%' : '—'}</b>
              </div>
              <div className="bar">
                <span style={{ width: data.rubric[k] + '%', background: '#c7c7c9' }} />
              </div>
            </div>
          ))}
          <p>Mean share of the available rubric points.</p>
        </article>
        <article>
          <h2>Ready for review</h2>
          {graph.queue
            .filter(within)
            .slice(0, 6)
            .map((n) => (
              <button key={n.id} className="row" onClick={() => pick(n)}>
                {n.title}
                <small>{n.due ? date(n.due) : 'New'}</small>
              </button>
            ))}
          <p>
            {leaves.filter((n) => n.blocked.length).length} objectives have unmet
            prerequisites.
          </p>
        </article>
        <article>
          <h2>Learning transitions</h2>
          <p>
            Across all fields, which methods followed an unsuccessful attempt on the same
            objective?
          </p>
          {user ? (
            <>
              <button
                className="outline"
                disabled={busy}
                onClick={() => run(async () => setSync(await api('/api/graph', {})))}
              >
                Sync and analyze in Neo4j
              </button>
              {sync && (
                <>
                  <p>
                    Revision {sync.revision} · {sync.patterns.length} patterns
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
            <p>Available with your personal account.</p>
          )}
        </article>
      </div>
    </div>
  )
}
export function Ledger({ root, state, user, graph, pick }) {
  const [filter, set] = useState('All')
  const list = (root?.attempts || state.attempts)
    .toReversed()
    .filter(
      (a) =>
        filter === 'All' ||
        (filter === 'Excluded'
          ? a.review === 'reject'
          : a.review !== 'reject' &&
            (filter === 'Passed' ? passed(a) : filter === 'Pending' ? !a.review : !passed(a))),
    )
  return (
    <div className="scroll ledger">
      {user && (
        <article>
          <h2>
            <ShieldCheck /> Signed record · revision {state.revision}
          </h2>
          <p>
            The server checks signatures on every read. Keep the public key and latest head
            separately to detect changes or missing entries.
          </p>
          <CopyText text={user.record.publicKey} label="Copy public key" />
          {user.record.head && <CopyText text={user.record.head} label="Copy head" />}
          <details>
            <summary>Phase results</summary>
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
            <summary>Curriculum history</summary>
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
                  #{e.seq} {e.kind} ·{' '}
                  {e.data.nodes?.[0]?.title || e.data.changes?.title || e.actor}
                  <small>{date(e.at)}</small>
                </div>
              ))}
          </details>
        </article>
      )}
      <div className="switch">
        {['All', 'Passed', 'Not passed', 'Pending', 'Excluded'].map((t) => (
          <button key={t} aria-pressed={filter === t} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      {!list.length && <p>No attempts in this view.</p>}
      {list.map((a) => (
        <article key={a.id}>
          <button className="textLink" onClick={() => pick(graph.index.get(a.node))}>
            {graph.index.get(a.node).title}
            <ArrowUpRight />
          </button>
          <Attempt a={a} />
        </article>
      ))}
    </div>
  )
}
function CopyText({ text, label }) {
  const [ok, set] = useState(false)
  return (
    <button
      className="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          set(true)
          setTimeout(() => set(false), 1800)
        } catch {
          window.prompt('Copy this value', text)
        }
      }}
    >
      {ok ? <Check /> : <Copy />}
      {ok ? 'Copied' : label}
    </button>
  )
}
export function Agents({ user, show, run, refresh, busy, reports }) {
  const [token, setToken] = useState('')
  const [url, set] = useState('')
  useEffect(() => set(reports ? 'https://applied-iq.vercel.app' : location.origin), [])
  return (
    <div className="scroll agents">
      <article>
        <h2>Connect over MCP</h2>
        {reports && (
          <>
            <p>
              Connect an agent to daily reports, trackers, your study log and Applied IQ. You
              choose the permissions for each area.
            </p>
            <a className="primary" href="/agents">
              Open agent connections
            </a>
            <h3>Curriculum only</h3>
            <p>Use the server and keys below for Applied IQ alone.</p>
          </>
        )}
        <p>
          Use Streamable HTTP with a bearer token. For desktop clients using stdio, run node
          cli.mjs mcp with EDUCATE_URL and EDUCATE_TOKEN in the client environment.
        </p>
        <pre>{url}/mcp</pre>
        <CopyText text={url + '/mcp'} label="Copy URL" />
        <p>Authorization header</p>
        <pre>Bearer &lt;your token&gt;</pre>
        {user ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const data = Object.fromEntries(new FormData(e.currentTarget))
                run(async () => {
                  setToken((await api('/api/keys', data)).token)
                  await refresh()
                })
              }}
            >
              <label>
                Agent name
                <input name="label" maxLength={100} required placeholder="Personal tutor" />
              </label>
              <label>
                Access
                <select name="scope">
                  <option value="read">Read curriculum and evidence</option>
                  <option value="assess">Read and assess</option>
                  <option value="manage">Read, assess and edit curriculum</option>
                </select>
              </label>
              <button disabled={busy} className="primary">
                Issue 90-day token
              </button>
            </form>
            {token && (
              <>
                <p>Save this token now. It is shown once.</p>
                <pre>{token}</pre>
                <CopyText text={token} label="Copy token" />
                <button className="outline" onClick={() => setToken('')}>
                  Hide
                </button>
              </>
            )}
            {user.keys.map((k) => (
              <div key={k.id} className="row">
                {k.label} · {k.scope} · expires {date(k.expires)}
                <button
                  onClick={() =>
                    run(async () => {
                      await api('/api/keys', { revoke: k.id })
                      setToken('')
                      await refresh()
                    })
                  }
                >
                  Revoke
                </button>
              </div>
            ))}
          </>
        ) : (
          <button className="primary" onClick={() => show('login')}>
            Sign in to issue a token
          </button>
        )}
      </article>
      <article>
        <h2>Command line</h2>
        <p>
          In the repository, install dependencies with npm ci. Set EDUCATE_TOKEN through your
          secret manager.
        </p>
        <pre>
          export EDUCATE_URL="{url}"{'\n'}node cli.mjs get_workspace{'\n'}node cli.mjs schema
          create_curriculum{'\n'}node cli.mjs create_curriculum field.json
        </pre>
      </article>
      <article>
        <h2>Agent skills</h2>
        {Object.entries(skills).map(([name, text]) => (
          <details key={name}>
            <summary>{name}</summary>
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
    [err, error] = useState('')
  const options = roots.flatMap((n) => [n, ...n.children])
  const node = options.find((n) => n.id === id) || roots[0]
  const code = diagram(graph, node.id)
  const ref = useRef()
  useEffect(() => {
    let alive = true
    error('')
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
          host.innerHTML = svg
          measure()
        }
      })
      .catch(
        () =>
          alive && error('Diagram too large or unavailable. Export the Mermaid source below.'),
      )
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [code])
  const factor = fitted ? fit : scale
  return (
    <div className="scroll diagram">
      <div className="toolbar">
        <select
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
        </select>
        <button className="outline" onClick={() => download('curriculum.mmd', code)}>
          <Download />
          Mermaid
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
      <div className="zoomControls">
        <label>
          Scale · {Math.round(factor * 100)}%
          <input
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
        <button aria-pressed={fitted} onClick={() => autoFit(true)}>
          Fit diagram
        </button>
        <button
          aria-pressed={!fitted && scale === 1}
          onClick={() => {
            autoFit(false)
            zoom(1)
          }}
        >
          100%
        </button>
      </div>
      <div className="mermaid">
        <div style={{ zoom: factor }} ref={ref} />
      </div>
      <details>
        <summary>Mermaid source</summary>
        <pre>{code}</pre>
      </details>
    </div>
  )
}
