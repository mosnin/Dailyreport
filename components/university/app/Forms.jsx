import { useState } from 'react'
import { parsePage } from '../lib/import.mjs'
import { api } from './shared'
import { subjects, template } from '../lib/examples.mjs'
export function Account({ signup, run, show, busy }) {
  return (
    <form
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
          <input name="name" required autoComplete="name" />
        </label>
      )}
      <label>
        Email
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          required
          minLength={11}
          maxLength={128}
          placeholder="At least 11 characters"
          autoComplete={signup ? 'new-password' : 'current-password'}
        />
      </label>
      <button className="primary" disabled={busy}>
        {signup ? 'Create account' : 'Sign in'}
      </button>
      <button type="button" onClick={() => show(signup ? 'login' : 'signup')}>
        {signup ? 'Already have an account? Sign in' : 'Create an account'}
      </button>
    </form>
  )
}
const names = ['Field', 'Phase', 'System', 'Subsystem', 'Objective']
export function Create({ run, write, busy }) {
  const [mode, choose] = useState('Build'),
    [which, setWhich] = useState(0)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        run(async () => {
          let field
          if (mode === 'Import') {
            const text = form.get('json').trim()
            field = (text.startsWith('#') ? parsePage(text) : JSON.parse(text)).field
          } else if (mode === 'Template') field = template(subjects[which])
          else {
            let child
            for (let i = 4; i >= 0; i--) {
              child = {
                title: form.get('n' + i),
                context: form.get('c' + i),
                ...(child
                  ? { [names[i + 1].toLowerCase() + 's']: [child] }
                  : { rubric: form.get('rubric') }),
              }
            }
            field = child
          }
          if (!field) throw Error('Import the JSON object containing "field".')
          await write('create_curriculum', { field })
        })
      }}
    >
      <div className="switch">
        {['Build', 'Template', 'Import'].map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => choose(m)}>
            {m}
          </button>
        ))}
      </div>
      {mode === 'Build' ? (
        <>
          <p>Start with one complete path. Expand it with your agent.</p>
          {names.map((name, i) => (
            <fieldset key={name}>
              <legend>{name}</legend>
              <input
                name={'n' + i}
                aria-label={name}
                required
                placeholder={
                  [
                    'Field name',
                    'Phase name',
                    'System name',
                    'Subsystem name',
                    'Observable task',
                  ][i]
                }
                maxLength={100}
              />
              <input
                required
                name={'c' + i}
                aria-label={name + ' context'}
                placeholder={
                  [
                    'What do you want to understand?',
                    'What proves readiness to move on?',
                    'What does the whole system do?',
                    'How does this part affect the whole?',
                    'What should the learner demonstrate?',
                  ][i]
                }
              />
            </fieldset>
          ))}
          <label>
            Pass criteria
            <textarea
              required
              name="rubric"
              placeholder="What must a correct answer justify?"
            />
          </label>
        </>
      ) : mode === 'Template' ? (
        <>
          <label>
            Sample structure
            <select onChange={(e) => setWhich(Number(e.target.value))} value={which}>
              {subjects.map(([s], i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <p>{subjects[which][1]}</p>
          <ol>
            {subjects[which][2].map((r) => (
              <li key={r[0]}>
                {r[0]} · {r[1]}
              </li>
            ))}
          </ol>
          <p>Imports 18 objectives with no assessment history.</p>
        </>
      ) : (
        <>
          <p>
            Paste a create_curriculum JSON object or Markdown with five heading levels from
            field through objective. Include context below each heading and a Rubric: line for
            each objective.
          </p>
          <textarea
            name="json"
            rows="12"
            required
            defaultValue={JSON.stringify({ field: template(subjects[0]) }, null, 2)}
          />
        </>
      )}
      <button className="primary" disabled={busy}>
        Create curriculum
      </button>
    </form>
  )
}
export function Edit({ n, busy, run, write }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(() => write('edit_context', { node: n.id, ...data }))
      }}
    >
      <label>
        Title
        <input
          name="title"
          defaultValue={n.title}
          readOnly={!!n.attempts.length}
          required
          maxLength={100}
        />
      </label>
      <label>
        Context
        <textarea name="context" defaultValue={n.context} rows={6} required />
      </label>
      <p>
        Keep the original learning standard. For a new standard, add a new objective with your
        agent.
      </p>
      <button className="primary" disabled={busy}>
        Save changes
      </button>
    </form>
  )
}
export function Review({ n, run, busy, write }) {
  const open = n.attempts.filter((a) => !a.review).toReversed()
  const [id, setId] = useState(open[0]?.id)
  const a = open.find((a) => a.id === id)
  if (!a) return <p>All attempts have been reviewed.</p>
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run(() => write('review_evidence', { attempt: id, ...data }))
      }}
    >
      <select aria-label="Attempt" value={id} onChange={(e) => setId(e.target.value)}>
        {open.map((a) => (
          <option key={a.id} value={a.id}>
            {new Date(a.at).toISOString()} · {a.task}
          </option>
        ))}
      </select>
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
        <select name="decision">
          <option value="accept">Accept as recorded</option>
          <option value="reject">Exclude from results</option>
        </select>
      </label>
      <label>
        Reason
        <textarea name="comment" required />
      </label>
      <p>Decisions are permanent. Acceptance preserves the original result.</p>
      <button className="primary" disabled={busy}>
        Sign review
      </button>
    </form>
  )
}
export function Preferences({ state, run, write, busy }) {
  const profile = state.profile
  return (
    <form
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
        <textarea name="goals" defaultValue={profile.goals} maxLength={1500} />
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
          <select name={name} defaultValue={profile[name]}>
            {opts.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      ))}
      <label>
        How should your agent support you?
        <textarea
          name="preferences"
          placeholder="Pause after each question. Let me draw my answer."
          defaultValue={profile.preferences}
          maxLength={1500}
        />
      </label>
      <button className="primary" disabled={busy}>
        Save preferences
      </button>
    </form>
  )
}
