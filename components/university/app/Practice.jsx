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
  const key = practiceKey(user,node)
  const [saved] = useState(() => canWrite && readStudy(key))
  const example = studyCase(node, field, saved)
  const task = saved?.task || example?.task || node.context
  const study = example?.task === task ? example : null
  const [draft, setDraft] = useState(saved || {})
  const [opened, open] = useState(!!saved?.answer || saved?.compared === 'yes')
  const [kept, confirm] = useState(!!saved)
  const compared = draft.compared === 'yes'
  const supported = draft.guided === 'yes' || (compared && draft.first !== draft.answer)
  const answer = draft.answer || ''
  function update(changes) {
    const next = { ...draft, task, ...changes }
    setDraft(next)
    if (canWrite) confirm(saveStudy(key,next))
  }
  function assess() {
    show('practice',{task,evidence:answer,supported})
  }
  if (!task) return null
  return (
    <section className="iq-practice" aria-label="Recall practice">
      {study && <details onToggle={event => {
        if (event.currentTarget.open && !compared && draft.guided !== 'yes') update({guided:'yes'})
      }}>
        <DisclosureTitle><BookOpenText />Read the principle
          {canWrite && !compared && <span className="iq-support">Guided practice</span>}
        </DisclosureTitle>
        <p>{study.principle}</p>
      </details>}
      <div className="iq-prompt">
        <h2>{study ? 'Practice case' : 'Try from memory'}</h2>
        {study || task !== node.context ? <p>{task}</p> : <p>Explain the idea from memory. Give one example and one limit.</p>}
        {!opened && <Pressable className="primary" onClick={() => open(true)}>Try it<ArrowRight size={16} /></Pressable>}
        {opened && <>
          <label>Your answer
            <Textarea rows={5} maxLength={2400} value={answer} placeholder="How did you reach your conclusion?"
              onChange={e => update({answer:e.target.value})} />
          </label>
          {canWrite && answer && <small role="status">{kept ? 'Draft saved in this tab for 24 hours.' : 'Couldn’t save this draft. Keep this page open.'}</small>}
          {study && !compared && <Pressable className="outline" disabled={!answer.trim()}
            onClick={() => update({first:answer,compared:'yes'})}>Compare reasoning</Pressable>}
          {study && compared && <div className="iq-check" role="region" aria-label="Worked reasoning">
            {study.extension && <>
              <h3>The original case</h3>
              <p>{study.baseCheck}</p>
            </>}
            <h3>{study.extension ? 'What changes' : 'One possible answer'}</h3>
            <p>{study.check}</p>
            {!study.extension && <>
              <h3>Try next</h3>
              <p>{study.variation}</p>
            </>}
            {draft.first !== draft.answer && <details><DisclosureTitle>First response</DisclosureTitle><p>{draft.first}</p></details>}
          </div>}
          {canWrite && answer.trim() && <div className="iq-ready">
            {supported ? <p>{draft.guided === 'yes'
              ? 'You opened the principle. This counts as guided practice.'
              : 'You revised your answer after comparing it. This counts as guided practice.'}</p>
              : compared && <p>You can still score your first answer independently. Changes count as guided practice.</p>}
            <Pressable className="primary" onClick={assess}><CheckBook size={16} />Score this answer</Pressable>
          </div>}
        </>}
      </div>
    </section>
  )
}
