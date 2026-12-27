'use client'
import { useState } from 'react'
import { colors, states } from '../university/lib/model.mjs'
import { Check } from 'lucide-react'
const cases = [
  [
    'Guided explanation',
    'Identified the feedback loop with hints. The direction of change is still unclear.',
  ],
  [
    'Worked example',
    'Traced the loop and described the delay. Needed help predicting overshoot.',
  ],
  [
    'Independent pass',
    'Predicted overshoot, justified the mechanism and explained the limits without assistance.',
  ],
  [
    'Reviewed transfer · day 9',
    'Applied the idea independently to inventory delays. The owner checked and accepted the new evidence.',
  ],
]
export default function Walkthrough() {
  const [active, set] = useState(2)
  return (
    <article>
      <small>Systems thinking　 /　 Feedback</small>
      <h3>Predict the effect of a delay</h3>
      {cases.map(([name], i) => (
        <button aria-pressed={active === i} key={i} onClick={() => set(i)}>
          <i style={{ background: colors[i + 1] }} />
          {name}
          {active === i && <Check />}
        </button>
      ))}
      <div aria-live="polite">
        <strong>{states[active + 1]}</strong>
        <p>{cases[active][1]}</p>
      </div>
    </article>
  )
}
