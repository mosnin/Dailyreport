'use client'

import { DisclosureTitle } from '@/components/ui/disclosure'
import { useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpenText, CheckBook } from '@/components/icons'
import { Pressable } from '@/components/ui/button'
import { Textarea } from '@/components/ui/fields'
import { readStudy, saveStudy, studyKey } from '@/lib/study-draft'
import { studyCase } from '../lib/studies.mjs'

export const practiceKey = (user, node, kind='exercise') =>
  studyKey(user?.record?.owner, node.id, kind, node.attempts.at(-1)?.id)

export function ReadingList({ study }) {
  if (!study) return null
  return <section className="iq-readings">
    <h2>Further reading</h2>
    {study.readings.map(([author,title,url]) => (
      <a href={url} key={url} className="iq-reference-link" rel="noopener noreferrer" target="_blank">
        <span><small>{author}</small>{title}</span><ArrowUpRight size={16} />
      </a>
    ))}
  </section>
}

// A first answer is frozen when the learner compares it to a worked case.
// Revisions after revealing the check are marked as guided work.
export function Practice({ node, field, user, show, canWrite }) {
  const study = studyCase(node, field)
  const key = practiceKey(user,node)
  const [saved] = useState(() => canWrite && readStudy(key))
  const [draft, setDraft] = useState(saved || {})
  const [opened, open] = useState(!!saved?.answer)
  const [kept, confirm] = useState(!!saved)
  const compared = draft.compared === 'yes'
  const supported = draft.guided === 'yes' || (compared && draft.first !== draft.answer)
  const answer = draft.answer || ''
  function update(changes) {
    const next = { ...draft, ...changes }
    setDraft(next)
    if (canWrite) confirm(saveStudy(key,next))
  }
  function assess() {
    show('practice',{task:study?.task || node.context,evidence:answer,supported})
  }
  const task = study?.task || node.context
  if (!task) return null
  return (
    <section className="iq-practice" aria-label="Recall practice">
      {study && <details onToggle={event => {
        if (event.currentTarget.open && !compared && draft.guided !== 'yes') update({guided:'yes'})
      }}>
        <DisclosureTitle><BookOpenText />Read the principle</DisclosureTitle>
        <p>{study.principle}</p>
      </details>}
      <div className="iq-prompt">
        <h2>{study ? 'Practice case' : 'Try from memory'}</h2>
        {study ? <p>{task}</p> : <p>Close your sources and explain the objective above in your own words. Give an example and a limitation.</p>}
        {!opened && <Pressable className="primary" onClick={() => open(true)}>Try it<ArrowRight size={16} /></Pressable>}
        {opened && <>
          <label>Your answer
            <Textarea rows={5} maxLength={2400} value={answer} placeholder="Show the steps that led you to your conclusion."
              onChange={e => update({answer:e.target.value})} />
          </label>
          {canWrite && answer && <small role="status">{kept ? 'Draft in this tab' : 'Draft recovery unavailable. Keep this page open.'}</small>}
          {study && !compared && <Pressable className="outline" disabled={!answer.trim()}
            onClick={() => update({first:answer,compared:'yes'})}>Compare reasoning</Pressable>}
          {study && compared && <div className="iq-check" role="region" aria-label="Worked reasoning">
            <h3>{study.extension ? 'Reasoning for the original case' : 'One way to reason through it'}</h3>
            <p>{study.check}</p>
            <h3>{study.extension ? 'Check your extension' : 'Change one condition'}</h3>
            <p>{study.variation}</p>
            {draft.first !== draft.answer && <details><DisclosureTitle>First response</DisclosureTitle><p>{draft.first}</p></details>}
          </div>}
          {canWrite && answer.trim() && <div className="iq-ready">
            {supported && <p>You used the principle or revised your answer after the comparison. This counts as guided practice.</p>}
            <Pressable className="primary" onClick={assess}><CheckBook size={16} />Score this answer</Pressable>
          </div>}
        </>}
      </div>
    </section>
  )
}
