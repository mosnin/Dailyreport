// Model examination briefs. A reference is for further reading. Locations
// describe examples in the subject, never the person studying them.
const frames = {
  'Systems thinking': [
    'Donella H. Meadows, Thinking in Systems (2008)',
    [
      'Lake Mead',
      '36.11, -114.39',
      'Reconcile inflow, evaporation and withdrawals over a year. State the measurement error that would reverse the sign of the net flow.',
    ],
    [
      'Los Angeles',
      '34.05, -118.24',
      'Compare two explanations for a congestion wave. Identify the observation that distinguishes delayed feedback from a capacity loss.',
    ],
    [
      'Texas grid',
      '30.27, -97.74',
      'Defend a resilience intervention under a demand shock, then name the group that bears its cost.',
    ],
  ],
  'Computer science': [
    'Cormen, Leiserson, Rivest and Stein, Introduction to Algorithms, fourth edition (2022)',
    [
      'An index of ten million records',
      null,
      'Derive the comparison bound for two search strategies and give an input where the expected ranking reverses.',
    ],
    [
      'A shared processor',
      null,
      'Use an execution trace to distinguish a scheduling bottleneck from a memory bottleneck. Predict the effect of a tighter latency budget.',
    ],
    [
      'A replicated ledger',
      null,
      'Construct a failure trace for a proposed consistency guarantee. Specify which guarantees remain provable during a partition.',
    ],
  ],
  Mathematics: [
    'Gilbert Strang, Introduction to Linear Algebra, sixth edition (2023)',
    [
      'An observation matrix',
      null,
      'Identify the null space of a measurement and construct two distinct states that generate identical observations.',
    ],
    [
      'A time varying flow',
      null,
      'Recover a rate and a cumulative quantity from sampled data. Bound the error introduced by finite steps.',
    ],
    [
      'An uncertain forecast',
      null,
      'Derive a posterior from a prior and a likelihood. Recompute it after relaxing independence and defend the new model.',
    ],
  ],
  Neuroscience: [
    'Kandel et al., Principles of Neural Science, sixth edition (2021)',
    [
      'Sensory integration',
      null,
      'Use a causal diagram to distinguish changes in timing from changes in signal magnitude. State one limit of your model.',
    ],
    [
      'Delayed recall',
      null,
      'Distinguish a retrieval problem from a learning problem using two behavioral predictions and a competing account.',
    ],
    [
      'Selective attention',
      null,
      'Design a comparison that separates perceptual load from a response bias. Defend the inference under a change of context.',
    ],
  ],
  Economics: [
    'Hal R. Varian, Intermediate Microeconomics, ninth edition (2014)',
    [
      'London transport',
      '51.51, -0.12',
      'Predict how demand changes under a congestion charge. Identify the elasticity assumptions and the effect of substitution.',
    ],
    [
      'Nairobi credit markets',
      '-1.29, 36.82',
      'Show how hidden information affects a market. Propose a test that distinguishes selection from a cash flow constraint.',
    ],
    [
      'Stockholm carbon policy',
      '59.33, 18.07',
      'Estimate incidence under two counterfactuals and identify the households for whom the sign of the net effect changes.',
    ],
  ],
  Physics: [
    'Richard Feynman, Robert Leighton and Matthew Sands, The Feynman Lectures on Physics, volumes I and II',
    [
      'A glancing collision',
      null,
      'Derive the vector constraint from momentum conservation. Identify what additional measurement determines the final velocities.',
    ],
    [
      'A heat engine',
      null,
      'Use energy balance to bound work per cycle. Explain why an energy balance alone cannot establish feasibility.',
    ],
    [
      'A moving conductor',
      null,
      'Calculate the induced voltage in two reference frames and reconcile the signs using the same physical boundary.',
    ],
  ],
  Philosophy: [
    'David Hume, An Enquiry Concerning Human Understanding (1748)',
    [
      'An argument from experience',
      null,
      'Formalize the premises and supply a countermodel to the strongest unsupported implication.',
    ],
    [
      'A contested testimony',
      null,
      'Develop two accounts of justified belief. State what evidence would force a revision of each.',
    ],
    [
      'A scarce public resource',
      null,
      'Defend a choice under two incompatible ethical frameworks. Resolve an objection without changing the facts.',
    ],
  ],
  'Earth systems': [
    'IPCC, Climate Change 2021, The Physical Science Basis, chapters 7, 8 and 9',
    [
      'Greenland ice sheet',
      '72.58, -38.46',
      'Close a surface energy budget. Estimate the sensitivity of melt to an albedo perturbation and name the missing terms.',
    ],
    [
      'Ganges delta',
      '22.14, 89.05',
      'Separate the contributions of land movement and changing water levels. Give an observation that would reject your attribution.',
    ],
    [
      'Cape Town',
      '-33.92, 18.42',
      'Choose a drought policy under two rainfall distributions and quantify a threshold at which the ranking changes.',
    ],
  ],
  'Global history': [
    'Kenneth Pomeranz, The Great Divergence (2000)',
    [
      'Hangzhou',
      '30.27, 120.15',
      'Read two sources against one another. Distinguish the underlying event from the incentives of the witnesses.',
    ],
    [
      'Malacca',
      '2.19, 102.25',
      'Map a trading route from partial accounts. Predict how a missing archive would bias estimates of trade volume.',
    ],
    [
      'Manchester',
      '53.48, -2.24',
      'Evaluate a resource explanation against an institutional account of industrialization. Defend a comparison case.',
    ],
  ],
  'Public law': [
    'U.S. Constitution, Articles I to III and XIV Amendment. Read alongside the opinions named below.',
    [
      'Philadelphia',
      '39.95, -75.16',
      'Derive the competing allocations of power from the text. Identify a conflict that the text alone cannot settle.',
    ],
    [
      'Washington, D.C.',
      '38.89, -77.04',
      'Reconstruct the reasoning of Marbury v. Madison (1803) and distinguish jurisdiction from remedy.',
    ],
    [
      'Topeka',
      '39.05, -95.68',
      'Compare the legal rule in Brown v. Board of Education (1954) with the implementation questions in Brown II (1955).',
    ],
  ],
}
export function seminar(field, index) {
  const book = frames[field]
  if (!book) return ''
  const [title, location, brief] = book[index + 1]
  return (
    '\n\nPhase examination · ' +
    title +
    '\n' +
    brief +
    '\n\nReference · ' +
    book[0] +
    (location ? '\nGeo: ' + location : '')
  )
}
