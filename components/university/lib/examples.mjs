import { standards } from './standards.mjs'
import { seminar } from './seminars.mjs'
// Fictional sandbox content. Importing a template never imports sandbox attempts.
export const subjects = [
  [
    'Systems thinking',
    'Explain how structure creates behavior, then test interventions before acting.',
    [
      [
        'System boundaries',
        'Stocks and flows',
        'Reservoirs',
        'Mass balance',
        'Feedback loops',
        'Thermostat stability',
      ],
      [
        'Dynamic behavior',
        'Nonlinear dynamics',
        'Delays',
        'Inventory oscillation',
        'Emergence',
        'Traffic waves',
      ],
      [
        'Intervention design',
        'Leverage points',
        'Incentives',
        'Policy resistance',
        'Resilience',
        'Grid failure',
      ],
    ],
  ],
  [
    'Computer science',
    'Trace computation from information representation to reliable distributed services.',
    [
      ['Computation', 'Algorithms', 'Data structures', 'Search cost', 'Complexity', 'Growth rates'],
      [
        'Architecture',
        'Operating systems',
        'Scheduling',
        'Queue latency',
        'Memory',
        'Cache locality',
      ],
      [
        'Scale',
        'Distributed systems',
        'Replication',
        'Consistency tradeoffs',
        'Coordination',
        'Leader failure',
      ],
    ],
  ],
  [
    'Mathematics',
    'Build mathematical models and establish when their conclusions follow.',
    [
      [
        'Structure',
        'Linear algebra',
        'Vector spaces',
        'Basis changes',
        'Transformations',
        'Eigenvectors',
      ],
      ['Change', 'Calculus', 'Derivatives', 'Local linearity', 'Integration', 'Accumulated change'],
      [
        'Uncertainty',
        'Probability',
        'Conditioning',
        'Bayesian updates',
        'Expectation',
        'Sampling error',
      ],
    ],
  ],
  [
    'Neuroscience',
    'Connect cellular signaling to cognition and test the limits of behavioral inference.',
    [
      [
        'Signals',
        'Neural circuits',
        'Excitability',
        'Threshold response',
        'Synapses',
        'Temporal summation',
      ],
      [
        'Adaptation',
        'Plasticity',
        'Memory',
        'Recall interference',
        'Learning',
        'Prediction errors',
      ],
      [
        'Cognition',
        'Attention',
        'Selection',
        'Task switching',
        'Perception',
        'Sensory integration',
      ],
    ],
  ],
  [
    'Economics',
    'Connect individual constraints to market outcomes and institutional choices.',
    [
      ['Choice', 'Microeconomics', 'Tradeoffs', 'Opportunity cost', 'Demand', 'Price elasticity'],
      ['Markets', 'Coordination', 'Pricing', 'Market clearing', 'Incentives', 'Adverse selection'],
      [
        'Policy',
        'Public economics',
        'Externalities',
        'Carbon pricing',
        'Public goods',
        'Free riding',
      ],
    ],
  ],
  [
    'Physics',
    'Predict observed motion and energy exchange from conservation laws.',
    [
      ['Motion', 'Mechanics', 'Forces', 'Free body diagrams', 'Momentum', 'Elastic collisions'],
      ['Energy', 'Thermodynamics', 'Heat', 'Heat transfer', 'Entropy', 'Engine efficiency'],
      ['Fields', 'Electromagnetism', 'Charge', 'Field superposition', 'Induction', 'Flux changes'],
    ],
  ],
  [
    'Philosophy',
    'Evaluate arguments and identify hidden assumptions in decisions under uncertainty.',
    [
      ['Argument', 'Logic', 'Deduction', 'Validity', 'Induction', 'Counterexamples'],
      ['Knowledge', 'Epistemology', 'Justification', 'Reliable testimony', 'Belief', 'Defeaters'],
      [
        'Action',
        'Ethics',
        'Consequences',
        'Welfare tradeoffs',
        'Obligations',
        'Conflicting duties',
      ],
    ],
  ],
  [
    'Earth systems',
    'Explain the coupling of energy, water and matter across a changing climate.',
    [
      [
        'Energy budget',
        'Climate dynamics',
        'Radiation',
        'Ice albedo feedback',
        'Oceans',
        'Energy storage',
      ],
      [
        'Hydrology',
        'Watersheds',
        'Rivers',
        'Delta sediment budgets',
        'Coasts',
        'Relative sea level',
      ],
      [
        'Adaptation',
        'Water security',
        'Drought',
        'Reservoir yield',
        'Decision theory',
        'Adaptation thresholds',
      ],
    ],
  ],
  [
    'Global history',
    'Test explanations of social and economic change against incomplete historical evidence.',
    [
      [
        'Primary sources',
        'Archives',
        'Provenance',
        'Witness reliability',
        'Selection',
        'Archival gaps',
      ],
      [
        'Exchange',
        'Maritime networks',
        'Shipping',
        'Port connectivity',
        'Commerce',
        'Trade volumes',
      ],
      [
        'Industrialization',
        'Political economy',
        'Resource constraints',
        'Coal prices',
        'Institutions',
        'Labor markets',
      ],
    ],
  ],
  [
    'Public law',
    'Reason from constitutional design through judicial decisions to implementation and remedies.',
    [
      [
        'Foundations',
        'Separation of powers',
        'Legislature',
        'Delegation limits',
        'Executive',
        'Executive authority',
      ],
      [
        'Adjudication',
        'Judicial review',
        'Jurisdiction',
        'Subject matter jurisdiction',
        'Remedies',
        'Limits of review',
      ],
      [
        'Rights',
        'Equal protection',
        'Classification',
        'Standards of review',
        'Enforcement',
        'Remedial discretion',
      ],
    ],
  ],
]
export function template([title, context, rows]) {
  return {
    title,
    context,
    phases: rows.map(([phase, system, a, b, c, d], i) => ({
      title: phase,
      context:
        [
          'Draw the boundary and justify the basic assumptions.',
          'Predict behavior when one constraint changes.',
          'Defend a model in an unfamiliar case and identify where it fails.',
        ][i] + seminar(title, i),
      systems: [
        {
          title: system,
          context: 'How does ' + system.toLowerCase() + ' explain ' + phase.toLowerCase() + '?',
          subsystems: [
            [a, b],
            [c, d],
          ].map(([sub, topic]) => ({
            title: sub,
            context: standards[topic][0] + ' Connect the argument to ' + system.toLowerCase() + '.',
            objectives: [
              'Explain',
              ['Philosophy', 'Public law', 'Global history'].includes(title) ? 'Analyze' : 'Model',
              'Stress-test',
            ].map((verb, j) => ({
              title: verb + ' ' + topic.toLowerCase(),
              context: standards[topic][j],
              rubric:
                'For ' +
                topic.toLowerCase() +
                ', ' +
                (['Philosophy', 'Public law', 'Global history'].includes(title)
                  ? [
                      'define the disputed terms, identify a primary source or premise and justify the distinction.',
                      'cite evidence, reconstruct each inferential step and address the strongest objection.',
                      'test the claim against a new case, defend a revision and specify what remains uncertain.',
                    ]
                  : [
                      'justify the causal or logical steps, give an example and name a limit.',
                      'state assumptions, show intermediate reasoning, check the result against evidence and bound error.',
                      'identify a failure case, apply the model under new conditions and explain the residual uncertainty.',
                    ])[j],
            })),
          })),
        },
      ],
    })),
  }
}
export function sample() {
  const nodes = [],
    attempts = [],
    links = [],
    now = Date.UTC(2026, 11, 27)
  const fields = []
  function visit(n, type, parent, field) {
    const id = 's' + nodes.length
    nodes.push({ id, type, parent, title: n.title, context: n.context, rubric: n.rubric })
    const child = {
      field: 'phase',
      phase: 'system',
      system: 'subsystem',
      subsystem: 'objective',
    }[type]
    if (child) {
      for (const item of n[child + 's']) visit(item, child, id, field)
      return
    }
    const idx = fields[field].length
    fields[field].push(id)
    const level = +[
      '444444444444444444',
      '333334333333333343',
      '222222223222322222',
      '111121213211102010',
      '333433333233323322',
      '222322322232222222',
      '444344344333343331',
      '433432432223332122',
      '222223222111001100',
      '333444333322221001',
    ][field][idx]
    if (idx % 3) links.push({ from: id, to: fields[field][idx - 1], type: 'requires' })
    if (!level) return
    const add = (l, offset, transfer = false) => {
      const scores = { mechanism: Math.min(l + 1, 4), reasoning: l, application: l, limits: l }
      attempts.push({
        id: 'a' + attempts.length,
        node: id,
        at: now - (offset + ((idx * 17 + field * 7) % 24)) * 86400000,
        actor: 'Example assessor',
        method: [
          'Systems map',
          'First principles',
          'Worked example',
          'Retrieval',
          'Project',
          'Oral defense',
        ][(field + idx + offset) % 6],
        support: l < 2 ? 'Guided' : 'Independent',
        task: transfer ? 'Apply the model to an unfamiliar case' : n.title,
        scores,
        transfer,
        evidence:
          (transfer ? 'Simulated transfer for ' : 'Simulated response for ') +
          n.title.toLowerCase() +
          '.',
        feedback:
          l >= 3
            ? 'Reasoning and limits justified.'
            : 'Revisit assumptions and test a boundary case.',
        review: transfer ? 'accept' : undefined,
      })
    }
    if (idx % 3 === 0) add(1, 32)
    if (level === 4) add(3, 15)
    add(level, 0, level === 4)
  }
  subjects.forEach((s, i) => {
    fields.push([])
    visit(template(s), 'field', null, i)
  })
  // Concrete conceptual bridges between fields. Link the application
  // objective in each branch, independent of the order of fields.
  const byTopic = new Map()
  subjects.forEach(([, , rows], i) =>
    rows
      .flatMap((row) => [row[3], row[5]])
      .forEach((topic, j) => byTopic.set(topic, fields[i][3 * j + 1])),
  )
  for (const [left, right] of [
    ['Mass balance', 'Reservoir yield'],
    ['Mass balance', 'Delta sediment budgets'],
    ['Mass balance', 'Accumulated change'],
    ['Thermostat stability', 'Heat transfer'],
    ['Thermostat stability', 'Ice albedo feedback'],
    ['Inventory oscillation', 'Queue latency'],
    ['Inventory oscillation', 'Market clearing'],
    ['Grid failure', 'Leader failure'],
    ['Policy resistance', 'Free riding'],
    ['Policy resistance', 'Remedial discretion'],
    ['Search cost', 'Growth rates'],
    ['Queue latency', 'Sampling error'],
    ['Growth rates', 'Local linearity'],
    ['Accumulated change', 'Flux changes'],
    ['Eigenvectors', 'Thermostat stability'],
    ['Bayesian updates', 'Prediction errors'],
    ['Bayesian updates', 'Reliable testimony'],
    ['Sampling error', 'Archival gaps'],
    ['Recall interference', 'Witness reliability'],
    ['Sensory integration', 'Bayesian updates'],
    ['Market clearing', 'Trade volumes'],
    ['Opportunity cost', 'Welfare tradeoffs'],
    ['Carbon pricing', 'Adaptation thresholds'],
    ['Engine efficiency', 'Coal prices'],
    ['Reliable testimony', 'Witness reliability'],
    ['Conflicting duties', 'Remedial discretion'],
    ['Adaptation thresholds', 'Executive authority'],
    ['Labor markets', 'Standards of review'],
  ])
    links.push({ from: byTopic.get(left), to: byTopic.get(right), type: 'related' })
  return { nodes, links, attempts: attempts.sort((a, b) => a.at - b.at), revision: 0 }
}
