// Observable tasks for the three passes through each subsystem. No sample
// result or model answer is included in the curriculum an account can import.
export const standards = {
  'Mass balance': [
    'Draw the control volume. Distinguish a stock of water from each flow across its boundary.',
    'Reconcile a month of storage changes with measured inflow, releases and evaporation. Keep units explicit.',
    'Test whether an unmeasured withdrawal or a calibration error explains the residual. Specify a discriminating measurement.',
  ],
  'Thermostat stability': [
    'Trace the sign of each link between the set point, the sensor and heat input.',
    'Predict the time path after a step in outdoor temperature. Give a stability argument for the controller.',
    'Add sensor delay and actuator limits. Identify where the original argument breaks.',
  ],
  'Inventory oscillation': [
    'Locate information and material delays between a retailer and a supplier.',
    'Use a stock and flow model to predict orders after a short demand spike.',
    'Compare the effect of shorter shipping time with the effect of sharing sales data under the same demand shock.',
  ],
  'Traffic waves': [
    'Distinguish the direction of vehicle travel from the motion of a congestion boundary.',
    'Estimate wave speed from two observed pairs of density and flow. Interpret its sign.',
    'Separate a delayed driver response from a lane closure using a measurement taken upstream.',
  ],
  'Policy resistance': [
    'Identify which actors can adapt when a rule changes and what each is trying to preserve.',
    'Predict the direct effect and a compensating response for a cap on a scarce resource.',
    'Propose an observable outcome that would overturn the proposed feedback explanation.',
  ],
  'Grid failure': [
    'Map the dependencies between generation, transmission, demand and available reserves.',
    'Trace how losing one component redistributes load. Distinguish local overload from loss of supply.',
    'Compare redundancy and demand reduction under correlated outages. State the tradeoff for vulnerable users.',
  ],
  'Search cost': [
    'State the operation being counted and what ordering permits a search to discard.',
    'Bound the comparisons for two lookup methods on the same input. Include construction cost.',
    'Choose a different method for a workload dominated by updates and justify the change.',
  ],
  'Growth rates': [
    'Distinguish an asymptotic bound from a claim about measured runtime on one machine.',
    'Derive a bound for a recursive algorithm from its recurrence and check the boundary condition.',
    'Give an input distribution that separates expected cost from the worst case.',
  ],
  'Queue latency': [
    'Separate service time, waiting time and end-to-end response time on a trace.',
    'Estimate utilization and average occupancy from arrival and completion records. State when steady state is plausible.',
    'Hold mean service time fixed and change its variance. Predict the impact on tail latency.',
  ],
  'Cache locality': [
    'Identify spatial and temporal reuse in two traversals of a data structure.',
    'Predict misses from a concrete access trace, line size and eviction policy.',
    'Construct a strided traversal that defeats the initial prediction and explain the role of associativity.',
  ],
  'Consistency tradeoffs': [
    'Define a client-visible consistency guarantee in terms of permitted read and write histories.',
    'Draw a two-replica execution with a delayed message. Decide which observations meet the guarantee.',
    'Explain which guarantee a partition forces a specified service to give up if every request must return successfully.',
  ],
  'Leader failure': [
    'Separate leader election from commitment of a replicated operation.',
    'Reconstruct the state of each replica after the leader fails between receipt and acknowledgment.',
    'Evaluate safety and liveness separately when an isolated leader reconnects.',
  ],
  'Basis changes': [
    'Distinguish a vector from its coordinates by specifying two bases of the same space.',
    'Construct a change-of-basis matrix and verify both coordinate descriptions produce the same vector.',
    'Exhibit a nearly dependent basis and estimate how it amplifies a small measurement error.',
  ],
  Eigenvectors: [
    'Explain invariant direction and scaling for a linear transformation.',
    'Use the eigenspaces of a two-dimensional map to predict iterated behavior.',
    'Give a map without a complete eigenbasis and identify which step of the previous method fails.',
  ],
  'Local linearity': [
    'Explain what is held fixed in the limit defining a derivative and state its units.',
    'Use a tangent approximation to predict a finite change and bound the error on a specified interval.',
    'Exhibit a continuous function for which the linear approximation fails at a point.',
  ],
  'Accumulated change': [
    'Connect signed area, a rate of change and the units of the resulting quantity.',
    'Estimate accumulated change from irregularly spaced readings and justify a quadrature rule.',
    'Find two plausible paths through the same observations with different integrals. State what would bound the difference.',
  ],
  'Bayesian updates': [
    'Distinguish the likelihood of data under a hypothesis from the probability of that hypothesis given the data.',
    'Compute posterior odds from a prior and a likelihood ratio. Verify against a frequency table.',
    'Recalculate when two observations share a cause. Explain why multiplying marginal likelihood ratios can fail.',
  ],
  'Sampling error': [
    'Distinguish the variability of observations from the variability of their average.',
    'Construct an interval estimate and state the sampling design and assumptions behind its interpretation.',
    'Assess how clustering or nonresponse changes precision or bias even with a larger sample.',
  ],
  'Threshold response': [
    'Relate changes in membrane potential to the competing currents that influence excitability.',
    'Use a recorded input trace to predict when a simplified threshold model would signal a response.',
    'Identify a refractory interval in a trace that a fixed-threshold model cannot explain.',
  ],
  'Temporal summation': [
    'Explain how the time course of a postsynaptic response affects overlap between inputs.',
    'Compare predicted responses to two input trains with the same count and different spacing.',
    'Introduce an inhibitory input and identify when adding isolated responses becomes misleading.',
  ],
  'Recall interference': [
    'Separate failure to encode an item from failure to retrieve it in a competing context.',
    'Use recall errors from two lists to distinguish proactive and retroactive interference.',
    'Propose a control that separates retrieval competition from fatigue and specify the expected difference.',
  ],
  'Prediction errors': [
    'Separate an observed outcome from an expectation and a signed prediction error.',
    'Fit a simple update rule to a short sequence of predictions. Predict a reversal trial.',
    'Distinguish a shift in attention from a changed learning rate using a held-out trial.',
  ],
  'Task switching': [
    'Separate a switch cost from a general cost of maintaining multiple task sets.',
    'Estimate a switch cost from matched response times and check the speed-accuracy tradeoff.',
    'Control for cue changes and practice. State what residual difference would support a switching account.',
  ],
  'Sensory integration': [
    'Explain why cue reliability affects how strongly two sensory estimates should be weighted.',
    'Predict a combined estimate from two noisy cues and specify assumptions about their dependence.',
    'Introduce a conflict between cues and distinguish integration from choosing one cue on each trial.',
  ],
  'Opportunity cost': [
    'Identify the feasible alternatives at the decision margin and distinguish sunk costs.',
    'Estimate the value of the best forgone option under a time or budget constraint.',
    'Introduce a binding capacity limit and identify whose opportunity cost changes.',
  ],
  'Price elasticity': [
    'Distinguish a movement along a demand curve from a shift in demand.',
    'Estimate a local elasticity and use it to forecast the change in revenue from a small price increase.',
    'Explain how simultaneous changes in supply and demand could reverse an observational estimate.',
  ],
  'Market clearing': [
    'Distinguish willingness to trade from realized transactions when an adjustment is constrained.',
    'Compute a clearing quantity and price from explicit schedules and trace a supply shock.',
    'Impose a binding ceiling. Compare rationing rules and identify transfers as well as lost surplus.',
  ],
  'Adverse selection': [
    'Identify which information is private before an agreement and which actions occur afterward.',
    'Use two risk groups to derive participation under pooled pricing.',
    'Test whether a proposed screening rule improves matching once the incentive to imitate is included.',
  ],
  'Carbon pricing': [
    'Distinguish private marginal cost from the marginal harm imposed on others.',
    'Compare abatement across two firms under a shared emission price and an equal quantity cut.',
    'Account for leakage and unequal household burdens. Identify evidence needed to evaluate a rebate.',
  ],
  'Free riding': [
    'Explain how nonexcludability changes an individual contribution decision.',
    'Compare voluntary provision with a collective optimum using specified benefits and costs.',
    'Introduce repeated interaction and incomplete monitoring. Identify when cooperation is sustainable.',
  ],
  'Free body diagrams': [
    'Choose a system boundary and distinguish external forces from internal force pairs.',
    'Draw and resolve the forces on an accelerating object, checking sign conventions and units.',
    'Change to a noninertial frame and reconcile the predicted trajectory with the original description.',
  ],
  'Elastic collisions': [
    'Specify when total momentum and kinetic energy are separately conserved.',
    'Predict outgoing velocities in a one-dimensional collision and verify both conservation laws.',
    'Use imperfect measurements to estimate energy loss and test whether elasticity is consistent with uncertainty.',
  ],
  'Heat transfer': [
    'Identify the driving differences and relevant geometry for conduction, convection and radiation.',
    'Construct an energy balance for a cooling object and estimate the characteristic time.',
    'Explain where the uniform-temperature assumption fails and propose an observation that detects the failure.',
  ],
  'Engine efficiency': [
    'Trace heat and work across a complete cycle and distinguish state functions from path-dependent quantities.',
    'Compare a measured cycle with a reversible bound at specified reservoir temperatures.',
    'Introduce a heat leak and trace its effect on entropy production and useful output.',
  ],
  'Field superposition': [
    'Distinguish the electric field due to sources from the force on a specified test charge.',
    'Use symmetry and vector addition to locate a point of field cancellation.',
    'Move one source slightly. Determine whether the cancellation point persists and how it shifts.',
  ],
  'Flux changes': [
    'Separate flux through an oriented surface from field strength at a point.',
    'Predict the direction and magnitude of induction for a time-varying flux through a loop.',
    'Change the area instead of the field. Reconcile a motional description with the flux calculation.',
  ],
  Validity: [
    'Distinguish the truth of the premises from the validity of an inference.',
    'Formalize an argument from ordinary language. Defend the translation and test the inference.',
    'Give a second plausible reading under which the conclusion no longer follows.',
  ],
  Counterexamples: [
    'Distinguish a universal claim from a statistical generalization and state what each commits its author to.',
    'Construct a counterexample that retains every premise while overturning the proposed conclusion.',
    'Revise the claim narrowly enough to survive the case and test it on a different example.',
  ],
  'Reliable testimony': [
    'Separate a witness’s sincerity, access to the event and ability to report it accurately.',
    'Assess a contested claim supported by two accounts. Track each account to its source.',
    'Introduce a shared intermediary and reconsider the apparent strength of independent corroboration.',
  ],
  Defeaters: [
    'Distinguish evidence against a conclusion from evidence that undermines the route to that conclusion.',
    'Map the justificatory role of each premise and identify which link a new fact weakens.',
    'Construct a case in which a rebuttal fails but an undercutting objection survives.',
  ],
  'Welfare tradeoffs': [
    'State what counts as welfare, whose interests enter and how gains across people are compared.',
    'Rank two policies under total welfare and a priority-weighted criterion, with explicit assumptions.',
    'Identify a distributional objection to the preferred option and defend or revise the criterion.',
  ],
  'Conflicting duties': [
    'Identify two duties owed to different parties and explain why satisfying both may be impossible.',
    'Construct a rule for resolving the conflict. Apply it to a case with specified consequences.',
    'Reverse the identities of the parties and test whether the justification remains consistent.',
  ],
  'Ice albedo feedback': [
    'Trace the feedback from surface reflectivity through absorbed radiation and temperature to ice cover.',
    'Estimate the change in absorbed shortwave energy for a specified change in reflective area.',
    'Introduce cloud cover and seasonal darkness. State what measurements constrain the revised feedback.',
  ],
  'Energy storage': [
    'Distinguish surface temperature from total heat content and identify the controlling heat capacities.',
    'Estimate the energy change in a mixed layer from area, depth and a temperature anomaly.',
    'Change the depth of mixing. Explain how a slower surface response can coexist with continuing heat gain.',
  ],
  'Delta sediment budgets': [
    'Specify sediment sources, sinks and storage at the boundary between river and coast.',
    'Reconcile observed deposition with upstream transport, offshore losses and subsidence.',
    'Compare a change in upstream retention with a shift in storm frequency as explanations for retreat.',
  ],
  'Relative sea level': [
    'Separate changing sea surface height from vertical motion of the land beneath a gauge.',
    'Reconcile satellite, tide gauge and land-motion records using a consistent reference frame.',
    'Propagate uncertainty in local subsidence into two possible flood exposure estimates.',
  ],
  'Reservoir yield': [
    'Distinguish average inflow, usable storage and reliable yield during an extended drought.',
    'Use a multiyear water balance to estimate the largest sustained withdrawal consistent with a reserve.',
    'Reorder the same annual inflows and test how consecutive dry years alter reliability.',
  ],
  'Adaptation thresholds': [
    'Specify the outcome to protect, the acceptable level of disruption and the time needed to respond.',
    'Compare an immediate intervention with a staged plan under two plausible climate paths.',
    'Allow observations to arrive late. Identify a trigger that preserves an option to adapt.',
  ],
  'Witness reliability': [
    'Situate an account by authorship, intended audience, access to events and distance in time.',
    'Corroborate a contested statement against an independent source and describe what remains uncertain.',
    'Reassess the conclusion after discovering a shared source or a change in the intended audience.',
  ],
  'Archival gaps': [
    'Explain who produced and preserved a record and whose activity the process could omit.',
    'Compare an administrative register with another source to estimate selective coverage.',
    'Construct a plausible missing population large enough to alter the conclusion and bound it with external evidence.',
  ],
  'Port connectivity': [
    'Define what a link in a shipping network represents and what a recorded voyage omits.',
    'Reconstruct a port network from two sets of voyage records. Distinguish traffic from brokerage.',
    'Evaluate whether a change in archival coverage could explain an apparent shift in maritime centrality.',
  ],
  'Trade volumes': [
    'Distinguish physical quantities, prices, values and duties in historical trade accounts.',
    'Reconcile exporter and importer records after aligning units, dates and valuation conventions.',
    'Assess the likely effect of unrecorded trade on a claim about market integration.',
  ],
  'Coal prices': [
    'Separate extraction cost, transport cost and delivered energy cost at a factory.',
    'Compare the relative cost of two production methods using a price series and an explicit productivity assumption.',
    'Test a competing institutional explanation against a region where energy was cheap but adoption was slow.',
  ],
  'Labor markets': [
    'Explain how coverage, pay period and household composition affect a historical wage measure.',
    'Reconstruct a real-wage comparison using a stated consumption basket and labor supply assumption.',
    'Assess how unpaid labor and changes in the work year alter an inference about living standards.',
  ],
  'Delegation limits': [
    'Identify the constitutional allocation of legislative power and distinguish lawmaking from implementation.',
    'Compare two statutes by the guidance they give an implementing official. Cite the controlling standard.',
    'Defend the strongest opposing interpretation in a case with broad discretion and a narrow statutory purpose.',
  ],
  'Executive authority': [
    'Identify competing constitutional and statutory sources for a claimed exercise of executive power.',
    'Classify a hypothetical under the three categories in Justice Jackson’s Youngstown concurrence. Distinguish the concurrence from the holding.',
    'Change congressional silence to an express prohibition and defend the revised conclusion.',
  ],
  'Subject matter jurisdiction': [
    'Distinguish constitutional judicial power, statutory authorization and the merits of a claim.',
    'Trace the jurisdictional analysis for a hypothetical federal action through the relevant text and precedent.',
    'Change the relief requested and explain which jurisdictional barriers remain.',
  ],
  'Limits of review': [
    'Separate standing, mootness and political-question analysis from a decision on the merits.',
    'Analyze injury, causation and redressability against a stated factual record.',
    'Change one party or one requested remedy. Explain why the new posture could alter justiciability.',
  ],
  'Standards of review': [
    'Identify the government classification and the relevant constitutional provision before choosing a standard.',
    'Apply a stated standard of review to a hypothetical. Address both the government interest and the fit of the classification.',
    'Change the factual justification and identify which precedent becomes distinguishable.',
  ],
  'Remedial discretion': [
    'Separate a judicial finding of a constitutional violation from the choice of relief.',
    'Compare proposed remedies in light of the injury, the record and the institution that must implement the order.',
    'Test a remedy against a change in implementation capacity and account for the cost of delay.',
  ],
}
