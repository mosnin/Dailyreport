import { Input, Form, Picker, Textarea } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState } from 'react'
import { readStudy, saveStudy, forgetStudy } from '@/lib/study-draft'
import { practiceKey } from './Practice'
import { parsePage } from '../lib/import.mjs'
import { useLearningRequest } from './shared'
import { subjects, template } from '../lib/examples.mjs'
export function Account({ signup, run, show, busy }) {
  const api = useLearningRequest()
  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(async () => {
          await api('/api/auth/' + (signup ? 'sign-up' : 'sign-in') + '/email', data)
          location.replace('/')
        })
      }}
    >
      {signup && (
        <label>
          Name
          <Input name="name" required autoComplete="name" />
        </label>
      )}
      <label>
        Email
        <Input type="email" name="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <Input
          type="password"
          name="password"
          required
          minLength={11}
          maxLength={128}
          placeholder="At least 11 characters"
          autoComplete={signup ? 'new-password' : 'current-password'}
        />
      </label>
      <Pressable type="submit" className="primary" disabled={busy}>
        {signup ? 'Create account' : 'Sign in'}
      </Pressable>
      <Pressable type="button" onClick={() => show(signup ? 'login' : 'signup')}>
        {signup ? 'Already have an account? Sign in' : 'Create an account'}
      </Pressable>
    </Form>
  )
}
import { methods, criteria } from '../lib/model.mjs'
const names = ['Field', 'Phase', 'System', 'Subsystem', 'Objective']
const examples = ['Ecology', 'Energy in ecosystems', 'Food webs', 'Primary production', 'Explain the effect of lower light on biomass']
const prompts = [
  'What do you want to understand?',
  'What should you know by the end of this phase?',
  'How do the parts of this system work together?',
  'How does this part of the system affect the whole?',
  'What task will test your understanding?',
]

function Build({ n, busy, write, run }) {
  const start = n?.path.length ?? 0
  const [step, setStep] = useState(start)
  const [draft, setDraft] = useState(() => names.map(() => ({ title:'', context:'', rubric:'' })))
  const atEnd = step === 4
  const update = key => ({
    value: draft[step][key],
    onChange: e => {
      const value = e.target.value
      setDraft(prev => prev.map((part, i) => step === i ? { ...part, [key]:value } : part))
    },
  })
  const save = e => {
    e.preventDefault()
    run(async () => {
      const { title, context, rubric } = draft[step]
      if (!title.trim() || !context.trim() || (atEnd && !rubric.trim())) throw Error('Fill in each field to continue.')
      if (!atEnd) return setStep(step + 1)
      let child = { title, context, rubric }
      for (let i = 3; i >= start; i--) {
        child = { title: draft[i].title, context: draft[i].context, [names[i + 1].toLowerCase() + 's']: [child] }
      }
      if (n) await write('extend_curriculum', { parent:n.id, child })
      else await write('create_curriculum', { field:child })
    })
  }
  return (
    <Form onSubmit={save} className="iq-build">
      <small>{[n?.title, ...draft.slice(start, step).map(x => x.title)].filter(Boolean).join(' / ') ||
        'Start with one path. Add more branches at any time.'}</small>
      <div className="iq-build-line"><h3>{names[step]}</h3><span>{step - start + 1} of {5 - start}</span></div>
      <fieldset key={step}>
        <label>{names[step]} name
          <Input {...update('title')} required maxLength={100} autoFocus={step !== start} placeholder={'e.g. ' + examples[step]} />
        </label>
        <label>{prompts[step]}
          <Textarea {...update('context')} rows={3} maxLength={2400} required />
        </label>
        {atEnd && <label>Pass criteria
          <Textarea {...update('rubric')} required rows={3} maxLength={2400} placeholder="What does a complete answer need to show?" />
        </label>}
      </fieldset>
      <div className="iq-actions">
        {step > start && <Pressable type="button" disabled={busy} onClick={() => setStep(step - 1)}>Back</Pressable>}
        <Pressable type="submit" className="primary" disabled={busy}>
          {atEnd ? n ? 'Add ' + names[start].toLowerCase() : 'Create curriculum' : 'Next'}
        </Pressable>
      </div>
    </Form>
  )
}

export function Create(props) {
  const { run, write, busy } = props
  const [mode, choose] = useState('Template')
  const [which, setWhich] = useState(0)
  const [text, setText] = useState('')
  const subject = subjects[which]
  return <>
    <div className="switch">
      {['Template', 'Build', 'Import'].map(m => (
        <Pressable key={m} type="button" disabled={busy} aria-pressed={mode === m} onClick={() => choose(m)}>
          {m}
        </Pressable>
      ))}
    </div>
    <div hidden={mode !== 'Build'}><Build {...props} /></div>
    {mode !== 'Build' && <Form onSubmit={e => {
      e.preventDefault()
      run(async () => {
        let field
        if (mode === 'Import') {
          const source = text.trim()
          try {
            field = (source.startsWith('#') ? parsePage(source) : JSON.parse(source)).field
          } catch (err) {
            if (source.startsWith('#')) throw err
            throw Error('Check the JSON syntax or start your Markdown with a # heading.')
          }
          if (!field) throw Error('Include a "field" object with a title, context and phases.')
        } else field = template(subject)
        await write('create_curriculum', { field })
      })
    }}>
      {mode === 'Template' ? <>
        <label>Subject
          <Picker onChange={e => setWhich(Number(e.target.value))} value={which}>
            {subjects.map(([s], i) => <option key={s} value={i}>{s}</option>)}
          </Picker>
        </label>
        <p>{subject[1]}</p>
        <ol className="iq-phases">
          {subject[2].map((r, i) => <li key={r[0]}>
            <small>0{i + 1}</small><span>{r[0]}<small>{r[1]}</small></span>
          </li>)}
        </ol>
        <small>{subject[2].length} phases · 18 objectives · No prior attempts</small>
      </> : <>
        <label>Markdown or JSON
          <Textarea name="json" rows={8} required value={text} onChange={e => setText(e.target.value)}
            placeholder="Paste a curriculum here…" />
        </label>
        <p>Use five heading levels from field to objective. Add context below every heading and a “Rubric:” line below each objective.</p>
        {!text && <Pressable className="outline" type="button" onClick={() => setText(JSON.stringify({field:template(subject)}, null, 2))}>Load JSON example</Pressable>}
      </>}
      <Pressable type="submit" className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create curriculum'}</Pressable>
    </Form>}
  </>
}
export const Extend = Build

export function Connect({ n, graph, busy, run, write }) {
  const [kind, setKind] = useState('related')
  const [query, search] = useState('')
  const [id, select] = useState('')
  const candidates = graph.all.filter(p => p.id !== n.id && !n.related.includes(p.id) && !n.needs.includes(p.id) &&
    (kind === 'related' || p.type === 'objective') &&
    p.title.toLowerCase().includes(query.trim().toLowerCase()))
  const selected = candidates.find(p => p.id === id)
  return <Form onSubmit={e => {
    e.preventDefault()
    if (selected) run(() => write('connect_nodes', { from:n.id, to:selected.id, type:kind }))
  }}>
    <strong>{n.title}</strong>
    <label>Relationship
      <Picker value={kind} onChange={e => { setKind(e.target.value); select('') }}>
        <option value="related">Related to</option>
        {n.type === 'objective' && <option value="requires">Requires first</option>}
      </Picker>
    </label>
    <label>Find a page<Input type="search" value={query} onChange={e => { search(e.target.value); select('') }} /></label>
    <div className="iq-results scroll">
      {candidates.slice(0, 80).map(p => <Pressable type="button" key={p.id} aria-pressed={id === p.id} onClick={() => select(p.id)}>
        <small>{graph.index.get(p.path[0]).title} · {p.type}</small>{p.title}
      </Pressable>)}
      {!candidates.length && <p>No matching pages available to link.</p>}
      {candidates.length > 80 && <small>Search by title to narrow the results.</small>}
    </div>
    <Pressable type="submit" className="primary" disabled={busy || !selected}>Link pages</Pressable>
  </Form>
}

const scoreBars = {
  mechanism: ['Mechanism','Identify what produces the result or what the argument assumes.'],
  reasoning: ['Reasoning','Show how each step follows from the evidence.'],
  application: ['Application','Use the idea to make a prediction or resolve a concrete case.'],
  limits: ['Limits','Give a boundary condition, counterexample or source of uncertainty.'],
}
const ratings = ['Absent','Incorrect','Partial','Sound','Complete']
export function Assess({ n, busy, run, write, user, exercise }) {
  const key = practiceKey(user,n,exercise ? 'score' : 'manual')
  const [saved] = useState(() => readStudy(key))
  const [status, report] = useState(saved ? 'Draft restored in this tab.' : '')
  const seed = exercise ? { ...saved, task:exercise.task, evidence:exercise.evidence,
    method:saved?.method || 'Retrieval', support:exercise.supported ? 'Guided' : saved?.support } : saved || {}
  const [preview, setPreview] = useState(() => seed)
  const scored = criteria.every(k => ratings[Number(preview[k])] && preview[k] !== '')
  const pass = preview.support === 'Independent' && criteria.every(k => Number(preview[k]) >= 3)

  function remember(e) {
    const values = Object.fromEntries(new FormData(e.currentTarget))
    setPreview(values)
    report(saveStudy(key,values) ? 'Draft in this tab.' : 'Draft recovery unavailable. Keep this form open.')
  }
  function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    for (const field of ['task','evidence','feedback']) {
      if (data[field]?.trim()) continue
      form.elements.namedItem(field)?.focus()
      report('Write a ' + (field === 'feedback' ? 'short reflection' : field === 'evidence' ? 'response' : 'task') + ' to record your attempt.')
      return
    }
    const { task, evidence, feedback, method, support, transfer } = data
    if (n.attempts.some(a => a.task === task.trim() && a.evidence === evidence.trim())) {
      report('This response is already in your history. Use a different task or a new answer.')
      return
    }
    const scores = Object.fromEntries(criteria.map(k => [k, Number(data[k])]))
    run(async () => {
      await write('record_assessment', { node:n.id, task, evidence, feedback, method, support,
        transfer:transfer === 'yes', scores })
      forgetStudy(key)
      if (exercise) forgetStudy(practiceKey(user,n))
    })
  }
  return <Form className="iq-assess" onChange={remember} onSubmit={submit}>
    <strong>{n.title}</strong>
    {n.rubric && <p>{n.rubric}</p>}
    <label>Task<Textarea name="task" rows={exercise ? 4 : 2} maxLength={2400} required
      readOnly={!!exercise} defaultValue={seed.task} placeholder="What did you try?" /></label>
    <label>Evidence<Textarea name="evidence" maxLength={2400} rows={4} required
      readOnly={!!exercise} defaultValue={seed.evidence}
      placeholder="Include your answer, reasoning or a link to your work." /></label>
    <div className="iq-pair">
      <label>Method<Picker name="method" required defaultValue={seed.method || ''}><option value="" disabled>Choose</option>
        {methods.map(m => <option key={m}>{m}</option>)}</Picker></label>
      <label>Support<Picker name="support" required defaultValue={seed.support || ''}><option value="" disabled>Choose</option>
        {(exercise?.supported ? ['Guided'] : ['Independent','Prompted','Guided']).map(m => <option key={m}>{m}</option>)}</Picker></label>
    </div>
    <fieldset>
      <legend>Score your work</legend>
      <p>Give each criterion at least 3 on an independent attempt to pass.</p>
      {criteria.map(k => <div key={k} className="iq-rank">
        <label htmlFor={'score-'+k}>{scoreBars[k][0]}</label>
        <small id={'standard-'+k}>{scoreBars[k][1]}</small>
        <Picker name={k} id={'score-'+k} aria-describedby={'standard-'+k} required defaultValue={seed[k] ?? ''}>
          <option value="" disabled>Score</option>
          {ratings.map((v,i) => <option key={i} value={i}>{i} · {v}</option>)}
        </Picker>
      </div>)}
      {scored && preview.support && <p className="iq-score-preview" role="status">{pass ? 'Independent pass' :
        preview.support === 'Independent' ? 'More practice needed' : 'Practice with support'} · {criteria.reduce((sum,k) => sum+Number(preview[k]),0)} / 16</p>}
    </fieldset>
    <label>Did you apply the idea in a new situation?
      <Picker name="transfer" required defaultValue={seed.transfer || ''}><option disabled value="">Choose</option>
        <option value="yes">Yes</option><option value="no">No</option>
      </Picker>
    </label>
    <label>Feedback<Textarea required rows={3} name="feedback" maxLength={2400} defaultValue={seed.feedback}
      placeholder="What held up? What would you change next time?" /></label>
    <small role="status">{status}</small>
    <Pressable type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save attempt'}</Pressable>
  </Form>
}

export function Edit({ n, busy, run, write }) {
  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(() => write('edit_context', { node: n.id, ...data }))
      }}
    >
      <label>
        Title
        <Input
          name="title"
          defaultValue={n.title}
          readOnly={!!n.attempts.length}
          required
          maxLength={100}
        />
      </label>
      <label>
        Context
        <Textarea name="context" defaultValue={n.context} rows={6} required />
      </label>
      <p>
        Keep the original learning standard. For a new standard, add a new objective with your
        agent.
      </p>
      <Pressable type="submit" className="primary" disabled={busy}>
        Save changes
      </Pressable>
    </Form>
  )
}
export function Review({ n, run, busy, write }) {
  const open = n.attempts.filter((a) => !a.review).toReversed()
  const [id, setId] = useState(open[0]?.id)
  const a = open.find((a) => a.id === id)
  if (!a) return <p>All attempts have been reviewed.</p>
  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(() => write('review_evidence', { attempt: id, ...data }))
      }}
    >
      <Picker aria-label="Attempt" value={id} onChange={(e) => setId(e.target.value)}>
        {open.map((a) => (
          <option key={a.id} value={a.id}>
            {new Date(a.at).toISOString()} · {a.task}
          </option>
        ))}
      </Picker>
      <p>{n.rubric}</p>
      <strong>{a.task}</strong>
      <blockquote>{a.evidence}</blockquote>
      <p>{a.feedback}</p>
      {Object.entries(a.scores).map(([k, v]) => (
        <div key={k}>
          {k} · {v}/4
        </div>
      ))}
      <label>
        Decision
        <Picker name="decision">
          <option value="accept">Accept as recorded</option>
          <option value="reject">Exclude from results</option>
        </Picker>
      </label>
      <label>
        Reason
        <Textarea name="comment" required />
      </label>
      <p>Decisions are permanent. Acceptance preserves the original result.</p>
      <Pressable type="submit" className="primary" disabled={busy}>
        Sign review
      </Pressable>
    </Form>
  )
}
export function Preferences({ state, run, write, busy }) {
  const profile = state.profile
  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(() => write('set_profile', data))
      }}
    >
      <p>
        Connected agents can read these preferences. Each saved version becomes part of your
        signed history. Omit sensitive details.
      </p>
      <label>
        What do you want to be able to do?
        <Textarea name="goals" defaultValue={profile.goals} maxLength={1500} />
      </label>
      {[
        [
          'approach',
          'Start with',
          [
            'Whole system first',
            'First principles',
            'Concrete example',
            'Diagnostic challenge',
          ],
        ],
        [
          'format',
          'Representation',
          ['Diagram and text', 'Plain text', 'Worked example', 'Socratic questions'],
        ],
        [
          'pace',
          'Pacing',
          ['One objective at a time', 'Short clusters', 'Self-directed deep dives'],
        ],
      ].map(([name, label, opts]) => (
        <label key={name}>
          {label}
          <Picker name={name} defaultValue={profile[name]}>
            {opts.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Picker>
        </label>
      ))}
      <label>
        How should your agent support you?
        <Textarea
          name="preferences"
          placeholder="Pause after each question. Let me draw my answer."
          defaultValue={profile.preferences}
          maxLength={1500}
        />
      </label>
      <Pressable type="submit" className="primary" disabled={busy}>
        Save preferences
      </Pressable>
    </Form>
  )
}
