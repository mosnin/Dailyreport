// Original chapter introductions and assessment criteria for the starter fields.
// The structure and learning objectives come from the shared Applied IQ catalog.
export const chapters = {
  "Stocks and flows": {
    "overview": "A reservoir records past decisions. A thermostat acts on that record. Trace what accumulates, what crosses a boundary and what information changes the next flow.",
    "question": "How can a system return to a target even while material keeps moving through it?"
  },
  "Nonlinear dynamics": {
    "overview": "After a short disturbance, a shop can keep overordering and a road can keep slowing down. Distinguish a delay in observation from a delay in response.",
    "question": "When does a local correction amplify a disturbance as it moves through a network?"
  },
  "Leverage points": {
    "overview": "An intervention changes the choices available to people and the loads carried by a network. Test its effects after those adjustments have taken place.",
    "question": "Whose response could reverse the benefit of an intervention, and who would bear the risk?"
  },
  "Algorithms": {
    "overview": "A catalog can answer a query quickly and still be expensive to maintain. Decide which operations matter before comparing two search methods.",
    "question": "When does the time saved on each lookup repay the cost of preparing the data?"
  },
  "Operating systems": {
    "overview": "A slow response can come from a long queue or an expensive trip to memory. Read a timeline and an address trace to locate where the waiting begins.",
    "question": "Why can two workloads with the same amount of useful work finish at different times?"
  },
  "Distributed systems": {
    "overview": "A replica can fall behind while a customer books a seat. Use the order of messages and acknowledgments to separate a promise the service has made from a value one server has seen.",
    "question": "What can a server safely tell a client after it loses contact with its peers?"
  },
  "Linear algebra": {
    "overview": "Changing coordinates can make a transformation easier to read. First reconstruct a vector in two bases, then look for directions where repeated transformations reduce to scaling.",
    "question": "Which properties belong to the vector or map, and which depend on our choice of coordinates?"
  },
  "Calculus": {
    "overview": "A local rate can predict a small change, while an integral accounts for a whole interval. Test both methods against cases where the rate changes between observations.",
    "question": "What can a single slope or a handful of samples tell us about the change we did not observe?"
  },
  "Probability": {
    "overview": "A signal means different things in different populations. Use actual counts to update a belief, then examine how the sample was collected before trusting the precision of an estimate.",
    "question": "Which uncertainty comes from limited data, and which comes from the way the data were selected?"
  },
  "Neural circuits": {
    "overview": "Two signals can have the same size and produce different outcomes. Follow a simplified voltage trace to see how timing, decay and recent activity change the prediction.",
    "question": "When does the timing of an input matter as much as its size?"
  },
  "Plasticity": {
    "overview": "A familiar response can intrude after circumstances change. Compare the evidence for competing memories with the evidence for gradual revision of an expectation.",
    "question": "How can a pattern of mistakes help distinguish what a person has learned from what they can bring to mind?"
  },
  "Attention": {
    "overview": "A slower response may reflect preparation, a change of rule or uncertainty about the signal itself. Use matched comparisons and inspect variation across trials.",
    "question": "Which explanations can produce the same average response but different patterns across individual trials?"
  },
  "Microeconomics": {
    "overview": "A ticket holder chooses how to spend an evening. A venue chooses what to charge. Work out which alternatives are still available at each decision.",
    "question": "Which costs and changes in behavior should count when a decision is still open?"
  },
  "Coordination": {
    "overview": "Prices help coordinate trades, but a price can conceal a queue or a change in who is willing to participate. Reconstruct the market after a rule changes.",
    "question": "Who still trades when a price cannot adjust or quality cannot be observed?"
  },
  "Public economics": {
    "overview": "Emissions impose costs beyond a firm, while a repair can benefit people who never contribute. Compare individual incentives with the consequences for everyone affected.",
    "question": "Which part of a shared cost or benefit does each decision-maker actually face?"
  },
  "Mechanics": {
    "overview": "A push changes a crate’s motion. A collision redistributes motion between carts. Decide where to draw the boundary before choosing a force balance or a conservation law.",
    "question": "Which interactions cross the chosen boundary, and what does that let you predict?"
  },
  "Thermodynamics": {
    "overview": "A wall limits the rate at which energy crosses a boundary. A heat engine faces a different constraint on the fraction that can become work. Examine each limit on its own terms.",
    "question": "What sets the rate of heat transfer, and what sets the limit on useful work?"
  },
  "Electromagnetism": {
    "overview": "Two sources can cancel a field at one point without canceling potential. A loop can acquire an induced voltage even in a field of constant strength. Track direction and geometry in both cases.",
    "question": "How does geometry change what a field measurement or a circuit can reveal?"
  },
  "Logic": {
    "overview": "A conclusion can sound plausible even when a premise is missing. Translate the claim, search for a case in which it fails and decide how much of it can be saved.",
    "question": "What would have to be true for the premises to hold while the conclusion fails?"
  },
  "Epistemology": {
    "overview": "Sources can agree because they share an origin. New evidence can also reveal a fault in the route from an observation to a belief. Draw the links before deciding what to trust.",
    "question": "Which part of a belief survives when one of its sources becomes doubtful?"
  },
  "Ethics": {
    "overview": "A policy can increase total welfare and leave one person worse off. A promise can conflict with an urgent need. Make the basis of a judgment explicit and see if it survives a change of perspective.",
    "question": "Which features of a case deserve moral weight when people’s claims conflict?"
  },
  "Climate dynamics": {
    "overview": "A patch of dark water absorbs more sunlight than bright ice. Where the extra energy goes determines how quickly the surface warms. Track both the energy entering the system and the volume sharing it.",
    "question": "Why can the same change in sunlight lead to different patterns of surface warming?"
  },
  "Watersheds": {
    "overview": "A delta can gain sediment and still lose height relative to the sea. Bring river loads, coastal erosion, ground motion and water levels into a common account.",
    "question": "How can a growing deposit and a rising risk of inundation occur together?"
  },
  "Water security": {
    "overview": "A reservoir must meet demand through a sequence of dry periods. A replacement project must be ready before service fails. Work backward from the promise in each case.",
    "question": "When does waiting for more information put a service commitment at risk?"
  },
  "Archives": {
    "overview": "A diary preserves what one person thought worth writing. A payroll preserves what an employer needed to count. Reconstruct how each record came to exist before using it to describe a community.",
    "question": "Whose experience can a surviving record establish, and whose might it leave out?"
  },
  "Maritime networks": {
    "overview": "A route can hold a network together without moving much cargo. A rise in recorded trade can reflect price or a new accounting rule. Reconstruct connections and quantities separately.",
    "question": "How much of an apparent change in trade comes from the ships, and how much comes from the records?"
  },
  "Political economy": {
    "overview": "A factory responds to the delivered price of energy, while a household lives on the goods its income can buy. Rebuild both comparisons from the point of use.",
    "question": "Which prices and constraints would have shaped a decision at the time?"
  },
  "Separation of powers": {
    "overview": "Two disputes over executive action can raise different questions. One asks whether Congress gave enough guidance. The other asks whether the President had authority to act in the first place.",
    "question": "Who made the controlling policy choice, and what legal text supports that allocation of power?"
  },
  "Judicial review": {
    "overview": "A dispute can be serious and still fall outside a federal court’s authority. Trace the statutory route into court and the plaintiff’s connection to the requested remedy.",
    "question": "What must a court establish about the claim, the parties and the relief before deciding who is right?"
  },
  "Equal protection": {
    "overview": "The constitutional standard determines what a government must justify. Once a court finds a violation, it faces a separate question about how to make relief effective.",
    "question": "What evidence connects a government’s chosen means to its goal, and a court’s remedy to the injury it found?"
  }
}

export const topics = {
  "Mass balance": {
    "context": "A water level records the net effect of every inflow and withdrawal. A reading alone cannot tell you which flow changed.",
    "criteria": [
      "Distinguish liters from liters per minute, mark the boundary and account for both flows during the same interval.",
      "Reconcile the opening and closing stocks in one unit. Show the sign and timing of every term, then report the residual.",
      "Give two causes for the discrepancy and specify a measurement whose predictions differ under those explanations."
    ]
  },
  "Thermostat stability": {
    "context": "A room stores thermal energy. What the controller sees depends on where its sensor sits and how quickly the reading catches up.",
    "criteria": [
      "Trace a full loop from measured temperature through heater input and back. State what remains fixed when you assign the signs.",
      "Write a signed heat balance, find the equilibrium and use the coefficient on a disturbance to justify its decay or growth.",
      "Separate a switch threshold from a delay. Name a signal to record and predict how the two mechanisms differ when warming is faster."
    ]
  },
  "Inventory oscillation": {
    "context": "A shelf contains what has arrived. The ordering decision also depends on what is already in transit and what customers are waiting for.",
    "criteria": [
      "Explain which inventory the ordering decision should include. Predict what happens if the store orders from its shelf count alone.",
      "Track sales, receipts and outstanding orders on the same timeline. Compare the order paths after a temporary demand shock.",
      "Keep demand fixed while varying delivery time. Identify the extra pipeline stock and explain when information sharing would help."
    ]
  },
  "Traffic waves": {
    "context": "At the back of a queue, drivers move forward while the point where they first brake can move upstream.",
    "criteria": [
      "Balance arrivals against departures, distinguish vehicles from distance and explain which direction the boundary moves under the assumed approach flow.",
      "Use consistent flow and density units, compute the speed of the discontinuity and explain what the sign means to a roadside observer.",
      "Predict the pattern across sensors under a fixed obstruction and under delayed braking. Identify evidence against the delay explanation."
    ]
  },
  "Policy resistance": {
    "context": "A trip can become faster even while the city spends more time traveling. The result depends on which outcome you count and how travelers adapt.",
    "criteria": [
      "Compute both per-trip and aggregate effects. Explain the behavioral adjustment and separate the observation from a causal inference.",
      "Model a binding constraint, account for substitution outside it and compare the outcome with the stated policy goal.",
      "Propose a comparison that separates extra trips, rerouted trips and population growth. State what would contradict induced demand."
    ]
  },
  "Grid failure": {
    "context": "When one path disappears, the surviving lines carry a different share of the load. Total capacity can conceal a local overload.",
    "criteria": [
      "Compute the load before and after a loss. Identify which limit binds and state the assumption that permits equal sharing.",
      "Trace the surviving paths, distinguish local and aggregate capacity, and quantify how much demand can still be served.",
      "Use a plausible unequal split to locate the first overloaded path. Distinguish installed capacity from capacity that can be used safely."
    ]
  },
  "Search cost": {
    "context": "A comparison can eliminate half a sorted collection. The cost of reaching the item you want to compare depends on how you store it.",
    "criteria": [
      "Count comparisons to the middle folder and bound the remaining candidates after each comparison, including the last one.",
      "Include the setup cost once, bound both searches on the same collection and check the first whole number of queries that favors the index.",
      "Distinguish comparison count from physical reads. Explain how repeated insertions or a change of storage could reverse your choice."
    ]
  },
  "Growth rates": {
    "context": "A bound describes a family of inputs. Constants, setup costs and which inputs actually occur determine what a person waiting for an answer will notice.",
    "criteria": [
      "Compare both costs at all three sizes, solve the strict inequality and explain why a step count alone cannot predict elapsed time.",
      "Count the work at each depth, include the leaves and check the proposed formula against the base case and recurrence.",
      "Check the closest integers on each side of the crossover. Say how the frequency of small inputs affects a choice based on the worst case."
    ]
  },
  "Queue latency": {
    "context": "Time in a system includes time waiting for a resource. Bursts can change an individual request’s experience even when average demand stays fixed.",
    "criteria": [
      "Use consistent time units and population boundaries. Distinguish the mean time in the system from the time spent in service.",
      "Calculate busy time and the area under the occupancy curve separately. Check whether the trace warrants a prediction about future arrivals.",
      "Compare incoming work with capacity and identify a persistent trend that invalidates a steady average. Explain what long jobs do to followers."
    ]
  },
  "Cache locality": {
    "context": "Addresses near each other can share a cache line. A second use of the same address helps only while that line survives eviction.",
    "criteria": [
      "Convert the array length to bytes, account for alignment and distinguish the first read of a line from later reads within it.",
      "Translate each address to a line number and track which lines remain after every miss under the stated replacement rule.",
      "Count both partial edge lines and construct a stride that sends several live lines to the same cache set. State how many can coexist."
    ]
  },
  "Consistency tradeoffs": {
    "context": "A seat count and a confirmed sale make different promises about how recent and how authoritative the displayed value must be.",
    "criteria": [
      "Give a read history, identify which write finished before the read began and state whether an older value meets the promised guarantee.",
      "Order each client operation and message. Test the trace separately against real-time ordering and the promise to see one’s own writes.",
      "Choose a policy for each action. Identify which operation waits or fails during a partition and which value a customer might see out of date."
    ]
  },
  "Leader failure": {
    "context": "Winning an election and proving an operation was durably accepted require different evidence. Follow the records that survive a change of leader.",
    "criteria": [
      "Show the smallest overlap of two majorities and state the voting restriction that makes the overlap decisive in a single term.",
      "List each replica’s durable entries, identify the required acknowledgments and distinguish a missing reply from a missing commit.",
      "Describe where the service checks a leader’s term. Explain when it rejects old work and when it can resume accepting new requests."
    ]
  },
  "Basis changes": {
    "context": "Coefficients describe how to assemble a vector from chosen directions. Two coordinate pairs can describe exactly the same displacement.",
    "criteria": [
      "Write both coordinate equations, solve for the two coefficients and reconstruct the original vector to verify the result.",
      "Specify which direction the change of coordinates goes. Verify the matrix on both basis vectors and reconstruct the requested vector in both bases.",
      "Characterize the reachable line and give two representations of one point on it. Relate exact dependence to the sensitivity of a nearly parallel pair."
    ]
  },
  "Eigenvectors": {
    "context": "A vector along an invariant line can reverse orientation while staying on that line. Decomposing an initial state into these directions can reveal its long-run behavior.",
    "criteria": [
      "Compare each image with a single scalar multiple of the input. Explain the geometric meaning of a negative factor.",
      "Write the starting vector as a sum of eigenvector components. Raise each scale factor to the requested power and check the first iteration directly.",
      "Compute the two-step map and test general directions as well as the axes. Distinguish a preserved line from a fixed vector."
    ]
  },
  "Local linearity": {
    "context": "A derivative records the first-order response near a fixed point. The size of the step and the curvature determine how far a straight-line prediction can go.",
    "criteria": [
      "State the base point and slope, multiply by the increment and compare the estimate with the exact value. Give the sign of the error.",
      "State the interval and units, bound the second derivative throughout that interval and compare the bound with the observed error.",
      "Compute both one-sided slopes and explain why no single slope gives an error negligible relative to the step from both sides."
    ]
  },
  "Accumulated change": {
    "context": "The area under a rate curve measures net change. The line connecting two measurements is an assumption about the time between them.",
    "criteria": [
      "Multiply each signed rate by its duration, combine the contributions and distinguish the change from the final balance.",
      "Weight each pair of readings by its own interval width. Justify the interpolation and show how a different path changes the estimate.",
      "Compare the triangle and rectangle over the same duration. Keep the later loss fixed and identify which intermediate reading would distinguish the paths."
    ]
  },
  "Bayesian updates": {
    "context": "A flagging rate describes how a signal behaves within a group. To infer which group produced a signal, you also need the relative sizes of the groups.",
    "criteria": [
      "Count true and false flags and make the entire flagged group the denominator. Explain why the flagging rate for late parcels answers a different question.",
      "Convert the prior to odds, apply the likelihood ratio and recover the probability. Check it by counting outcomes and examine whether a second signal is independent.",
      "Rebuild both rows of the table at the new prevalence. Explain the change in the share of true flags despite fixed conditional rates."
    ]
  },
  "Sampling error": {
    "context": "The spread among people and the uncertainty in an estimated average are different quantities. Shared conditions can make observations less informative than their count suggests.",
    "criteria": [
      "Use the inverse square root rule for independent observations and state what you assume about individual variability and the sampling design.",
      "Calculate the standard error and margin separately, describe the repeated-sampling interpretation and name a source of bias the interval misses.",
      "Identify a shared classroom influence and explain how positive dependence changes the effective amount of information. Suggest a better allocation of observations."
    ]
  },
  "Threshold response": {
    "context": "A threshold model turns a changing voltage into a yes or no prediction. That simplification has limits, especially just after a response.",
    "criteria": [
      "Combine both signed shifts with the resting value, compare with the stated threshold and explain which assumption allows addition.",
      "Follow the trace in time order and list the predictions of each rule. Use the mismatches to bound a possible recovery interval.",
      "Calculate how much of the first input must remain and identify what information about decay or opposing currents would settle the prediction."
    ]
  },
  "Temporal summation": {
    "context": "The effect of an earlier input can still be present when a later input arrives. A peak alone may conceal how much came from each event.",
    "criteria": [
      "Calculate the remaining contribution and combine it with the new input. State the assumption about overlap that permits this sum.",
      "Track the residual just before each input and compare the peaks for the two schedules. Test the effect of an opposing input at a specified time.",
      "Give the prediction after a second interval and describe which features of a full trace separate a smaller starting value from faster decay."
    ]
  },
  "Recall interference": {
    "context": "An old response can intrude on a new one even when both were learned. The direction of the error matters.",
    "criteria": [
      "Name the older and newer memories, identify which one intrudes and give an example with their roles reversed.",
      "Compare each recall score with its matched control. Use the direction of intrusions to distinguish the two effects and consider fatigue.",
      "Specify a comparable spoken and keypad task. Predict what a verbal retrieval problem and a movement habit would each look like."
    ]
  },
  "Prediction errors": {
    "context": "An unexpected gain and an unexpected loss need not change the next prediction by equal amounts. Start with a simple rule and ask where it fails.",
    "criteria": [
      "Write outcome minus prediction with its sign, then apply the learning rate to the error and add the result to the prior prediction.",
      "Infer the rate from successive predictions, check it on another observation and use a reversal to distinguish competing rules.",
      "Hold the starting prediction and outcome fixed. Show how the next estimate changes with a larger rate for negative errors and suggest a way to distinguish attention."
    ]
  },
  "Task switching": {
    "context": "Repeating a task in a mixed block still requires keeping another rule available. A comparison with a single-task block captures a different cost from the cost of switching.",
    "criteria": [
      "Compute the time difference and the change in percentage points. Explain whether an improvement in accuracy could account for the slower response.",
      "Estimate mixing and switching costs separately at each preparation time and compare error rates before drawing a conclusion about speed.",
      "Match preparation, cue changes and practice across trial types. Name the remaining contrast that would support a switching cost."
    ]
  },
  "Sensory integration": {
    "context": "A reliable cue deserves more weight when two cues describe the same event. The assumption of a shared source is part of the model.",
    "criteria": [
      "Apply both weights to positions in the same units. Explain why the estimate lies nearer the more heavily weighted cue.",
      "Compute weights from inverse variances under explicit assumptions and give a prediction about individual trials that distinguishes averaging from cue selection.",
      "Explain why precise estimates of two separate sources need not be combined. Suggest an observation that would change the shared-source judgment."
    ]
  },
  "Opportunity cost": {
    "context": "The price paid yesterday can matter to a budget without changing today’s best choice. Look for what each option would still allow you to do.",
    "criteria": [
      "Separate the unrecoverable payment from the earnings still available. State when the two options tie and when attending wins.",
      "Compare feasible combinations over the same time window, subtract only costs that differ and identify the best alternative displaced by the decision.",
      "Identify the new option that makes part of the ticket value recoverable. Recalculate the threshold and explain who can use the resale opportunity."
    ]
  },
  "Price elasticity": {
    "context": "Observed sales reflect both a chosen price and the conditions under which customers decide. A sales comparison estimates price sensitivity only under assumptions about those conditions.",
    "criteria": [
      "Use the average price and average quantity as denominators. Compare actual revenues and state what would have to stay fixed to interpret the result as demand elasticity.",
      "Use proportional changes to estimate quantity and revenue responses. Distinguish a local forecast from a claim about a large price change.",
      "Identify a comparison exposed to the same promotion and specify which difference would isolate price under a stated assumption."
    ]
  },
  "Market clearing": {
    "context": "A shortage separates the number of units buyers want from the number they can obtain. The allocation rule then affects both costs and who benefits.",
    "criteria": [
      "Set the two schedules equal, then calculate both quantities at the ceiling. Distinguish the shortage from the number actually sold.",
      "Solve before and after the supply change. At the capped price, separate reduced output, transfers on completed sales and the effect of allocation.",
      "Include money, time and uncertainty in a buyer’s cost. Explain how a queue and a lottery could allocate the same supply differently."
    ]
  },
  "Adverse selection": {
    "context": "When sellers know more about quality, the terms of a deal can change the mix of offers. Recalculate the value of the pool after participants respond.",
    "criteria": [
      "Compute the initial expected value, check participation for each seller type and update the buyer’s offer after exits.",
      "Calculate costs among those who stay. Use each group’s willingness to pay to test whether the proposed pool can persist.",
      "Compare certification costs with the gain to an honest seller. Check whether a lower-quality seller could profit by obtaining the same signal."
    ]
  },
  "Carbon pricing": {
    "context": "A common emissions price rewards reductions wherever measured emissions can be avoided most cheaply. Its effect depends on what gets measured and where production moves.",
    "criteria": [
      "Compare the cost of the next reduction at each firm with the payment it avoids. Distinguish that payment from the harm to others.",
      "Order the available reductions by marginal cost, calculate total resource costs under both rules and identify whose payments are transfers.",
      "Specify how missing measurements affect the marginal tonne. Distinguish a change in recorded emissions from a change in actual emissions."
    ]
  },
  "Free riding": {
    "context": "A person may benefit from a shared good regardless of who pays. A group can value a project above its cost and still have trouble funding it.",
    "criteria": [
      "Compare total benefits with total cost, then calculate the sole payer’s net benefit. Explain why someone else’s payment changes the decision.",
      "Calculate private and collective returns for one round and identify the future loss needed to make cooperation individually worthwhile.",
      "Propose shares that sum to the cost and respect each person’s benefit. Explain how to verify payment and what happens if someone can opt out after provision."
    ]
  },
  "Free body diagrams": {
    "context": "An arrow belongs on a force diagram only if the chosen body experiences that force. The direction of motion alone does not determine the net force.",
    "criteria": [
      "Name the object, include weight and the normal reaction, choose a positive horizontal direction and give the acceleration with units.",
      "Resolve every force along stated axes and reconcile the acceleration measured from the ground with the acceleration seen in a moving frame.",
      "Resolve the tilted force, recalculate the normal reaction and show how the friction law changes the horizontal prediction while the crate still slides."
    ]
  },
  "Elastic collisions": {
    "context": "A short collision may leave total momentum almost unchanged while transferring kinetic energy to deformation, heat and sound.",
    "criteria": [
      "Identify the two-cart system and the negligible external impulse. Use momentum and kinetic energy to select the separating solution.",
      "Solve for signed outgoing velocities and independently verify momentum, kinetic energy and the direction of relative motion.",
      "Use momentum to find the joined speed, compare energies and state how measurement uncertainty affects a claim of loss."
    ]
  },
  "Heat transfer": {
    "context": "A thermal resistance relates a temperature difference to a heat flow. A body’s heat capacity determines how quickly that flow changes its temperature.",
    "criteria": [
      "State how area, conductivity, thickness and temperature difference enter the rate. Explain which properties must stay fixed for the scaling to hold.",
      "Balance the change in stored energy against the outward heat rate, compute the time constant and describe how to test the uniform-temperature assumption.",
      "Add the resistance of the gap in series and compare with the original rate. State which other paths for heat could invalidate the estimate."
    ]
  },
  "Engine efficiency": {
    "context": "After a full cycle the engine returns to its initial state. Heat and work cross its boundary even though stored energy has no net change.",
    "criteria": [
      "Calculate net work and efficiency, use absolute reservoir temperatures and compare the result with the reversible limit.",
      "Separate heat entering the engine from heat bypassing it. Check the energy balance, overall efficiency and entropy change of the reservoirs.",
      "Recompute the bound at the warmer sink, test the proposed flows and identify the minimum rejection compatible with the new limit."
    ]
  },
  "Field superposition": {
    "context": "Electric fields add as vectors and potentials as scalars. The sign of a test charge changes the force it feels without changing the field from the sources.",
    "criteria": [
      "State the direction of each contribution, add the potentials using their common reference and distinguish the field from a test charge’s force.",
      "Find where the source fields oppose, solve for equal magnitudes and verify how the position scales with separation.",
      "Track both the sign of the potential and the direction of the field after reversal. Explain why a zero of one need not be a zero of the other."
    ]
  },
  "Flux changes": {
    "context": "A loop samples the field through its oriented area. Motion can change that area even when the field at every fixed point stays constant.",
    "criteria": [
      "State the change in flux, divide by elapsed time and interpret the sign separately from the magnitude in volts.",
      "Choose a positive normal, calculate the area change and induced voltage, then compare the predicted current direction with the force on positive charges.",
      "Define the angle using the surface normal. Distinguish zero flux from zero rate of change during rotation."
    ]
  },
  "Validity": {
    "context": "Validity concerns what follows from premises taken together. A single possible arrangement of objects can expose a gap that familiar words conceal.",
    "criteria": [
      "Represent the three groups, construct a case with true premises and a false conclusion and distinguish invalidity from a claim about actual archives.",
      "Specify the scope of each quantifier, defend the reading and show whether the conclusion follows. Test another reading against the same example.",
      "Trace the new inclusion relation and identify the additional existence claim required to infer a particular instance."
    ]
  },
  "Counterexamples": {
    "context": "One exception defeats an unrestricted universal claim. Its force against a claim about typical outcomes depends on how common and representative it is.",
    "criteria": [
      "Construct a benefit, identify a reason the act may be wrong and state the moral premise an opponent could dispute.",
      "Keep every condition in the original rule, identify the failing conclusion and test a narrower formulation on a second, different case.",
      "Recalculate the balance of gains and losses. Explain which moral objection survives the revision and whether it relies on an independent constraint."
    ]
  },
  "Reliable testimony": {
    "context": "A source may accurately repeat someone else’s error. Trace the path from event to witness to publication before counting confirmations.",
    "criteria": [
      "Identify the original source, distinguish accurate quotation from independent observation and specify what remains uncertain.",
      "Map each claim to the witness with access to it. Distinguish evidence about what happened from evidence about when it happened.",
      "State exactly what an authenticated image supports, isolate the missing date and propose independent evidence that could supply it."
    ]
  },
  "Defeaters": {
    "context": "Some objections offer evidence for an incompatible conclusion. Others challenge whether the original evidence is a good guide at all.",
    "criteria": [
      "Identify what each new fact bears on and explain how a source could be unreliable even when its current display happens to be right.",
      "Separate evidence, reliability assumptions and conclusion. Show which objection loses force and which objection still weakens the inference.",
      "Identify the effect of a delay on the competing time claim and reassess the stopped clock independently of that change."
    ]
  },
  "Welfare tradeoffs": {
    "context": "A ranking by changes can differ from a ranking by final conditions. Compare the two while keeping track of who receives each gain or loss.",
    "criteria": [
      "Show the total and smallest change under each policy. State the comparison between people that these calculations assume.",
      "Apply each rule with the stated weights, explain any ranking reversal and identify a reason to question the weighting scheme.",
      "Give starting levels for both people, compute all four final levels and identify when a rule focused on the worse-off person changes the result."
    ]
  },
  "Conflicting duties": {
    "context": "A duty can remain significant even when another takes priority. Consider urgency, available substitutes and what can still be done for the party left waiting.",
    "criteria": [
      "Give a reason grounded in the promise and another grounded in need. Explain why the two conflict and what can still be done for both parties.",
      "State a decision rule, apply it to the consequences and repeat after swapping personal relationships. Justify any feature that changes the decision.",
      "Specify what a capable substitute changes, identify remaining risks and state when the meeting obligation regains priority."
    ]
  },
  "Ice albedo feedback": {
    "context": "Albedo measures the fraction of incoming light a surface reflects. A change in ice cover matters most where and when sunlight reaches the surface.",
    "criteria": [
      "Compute absorbed power before and after the change. Trace the sign of the loop from warming to ice loss and back to absorbed sunlight.",
      "Convert the changed area into square meters, apply the local reflectivity contrast and distinguish a local flux from a regional mean and a total power.",
      "Set the incoming solar flux for polar night, name a remaining energy pathway and identify observations needed when daylight returns."
    ]
  },
  "Energy storage": {
    "context": "Surface temperature describes one part of a water column. Heat content depends on the mass involved and the temperature change throughout it.",
    "criteria": [
      "Compare the masses mixed in each column and relate the same energy input to their temperature changes with consistent units.",
      "Calculate the mass and heat gain from a stated baseline. Separate the effect of greater depth at fixed energy from the effect at fixed temperature change.",
      "Conserve energy across the warm and cooler layers and describe what a profile before and after mixing would show."
    ]
  },
  "Delta sediment budgets": {
    "context": "A sediment balance measures mass within a boundary. Converting it to land elevation requires information about where material settles and how the ground moves.",
    "criteria": [
      "Calculate input minus export before and after the upstream change, with units and a time period. State which flux was held fixed.",
      "Convert retained mass to thickness using area and bulk density. Reconcile the result with vertical motion and compare predicted elevation with the survey.",
      "Specify independent records of deposition, compaction, land motion and erosion. Explain how their timing could distinguish upstream changes from storm losses."
    ]
  },
  "Relative sea level": {
    "context": "A tide gauge is attached to moving ground. An offshore measurement and a local gauge can both be accurate while showing different trends.",
    "criteria": [
      "Choose upward as positive, assign signs to both trends and subtract the land movement from the water movement.",
      "Translate each record to the same frame and interval, test whether the observations agree and carry both bounds of land motion into a local projection.",
      "Give a numerical land-motion explanation and a separate ocean explanation for the second gauge. Propose a measurement that can distinguish them."
    ]
  },
  "Reservoir yield": {
    "context": "An average inflow can hide a deficit early in a drought. Every intermediate balance must respect the usable storage limit.",
    "criteria": [
      "Carry the balance through every month in order and check availability at each release. State what assumptions you make about the timing of inflows.",
      "Test the reserve after each year, identify the binding interval and show that a slightly larger constant withdrawal would fail.",
      "Locate the first shortfall after changing the order. Distinguish the total amount available over the period from the amount available when promised."
    ]
  },
  "Adaptation thresholds": {
    "context": "A trigger converts observations into a decision while there is still time to act. Include delays in observing the change and preparing the response.",
    "criteria": [
      "Name the service outcome, sum all sequential lead times and work backward from the projected crossing date.",
      "Compare the completion dates, exposure to disruption and timing of spending under each path. Identify which assumption can make staging fail.",
      "Use the earliest plausible crossing to set a deadline, allow for reporting delays and name a reversible step that keeps a later choice available."
    ]
  },
  "Witness reliability": {
    "context": "Writers may describe the same scene at different times, for different readers and with different definitions of what counts as crowded.",
    "criteria": [
      "Compare the authors’ vantage points, timing, purposes and terms. Identify a disagreement that independent evidence could actually resolve.",
      "Break the claim into observable parts, assess each source’s access and use an independent record to bound the conclusion.",
      "Trace the common source and separate repeated information from any details each author could have observed independently."
    ]
  },
  "Archival gaps": {
    "context": "A missing name can reflect exclusion from the original list, loss of a page or genuine absence. Each explanation implies a different comparison.",
    "criteria": [
      "Identify who paid whom, which workers might appear under an intermediary and what the survey establishes about the location and form of work.",
      "Match the population and dates across sources, count the overlap and explain why observed coverage may vary by working arrangement.",
      "Describe the evidence needed for compliance and preservation. Bound how many omitted workers would be enough to change a conclusion."
    ]
  },
  "Port connectivity": {
    "context": "A recorded voyage can establish a route without showing its full frequency, availability in winter or importance for carrying goods.",
    "criteria": [
      "Define the links and time window. Remove the proposed route and describe which ports lose access to one another.",
      "Combine the two records without counting the same voyage twice. Distinguish the busiest link from the one connecting otherwise separate groups.",
      "Build a network for each season and assess whether the new record changes the interpretation of the past or demonstrates an actual route change."
    ]
  },
  "Trade volumes": {
    "context": "A ledger may record customs value, market price or duty collected. Each requires a different conversion before it can support a claim about quantities.",
    "criteria": [
      "Divide each value by the corresponding price per comparable unit. State what the result assumes about the containers and recorded shipments.",
      "Align departure and arrival periods, convert both records to a common weight and account separately for prices, duties and missing cargo.",
      "Identify independent measures of container size and untaxed trade. Explain which direction of missing coverage could reverse a claim of growth."
    ]
  },
  "Coal prices": {
    "context": "A low price at a mine does little for a factory if hauling the fuel is expensive. A cheaper source of energy may also require capital the owner cannot obtain.",
    "criteria": [
      "Separate extraction and transport costs in each town. State the assumption about fuel quality needed to compare delivered energy.",
      "Compare costs for equal output at each price, include fixed charges and identify the threshold at which the preferred method changes.",
      "Specify a comparison region and a trend before the canal. Describe evidence that credit constraints or other institutions could explain slow adoption despite cheap fuel."
    ]
  },
  "Labor markets": {
    "context": "A daily wage buys goods on a paid day. Annual household resources also depend on workdays, unpaid production, other earners and local prices.",
    "criteria": [
      "Express both wages in the same basket units, calculate the proportional change and identify which workers and days are represented.",
      "Convert daily pay to annual household resources under a stated work year. Compare baskets and calculate how many days would restore the earlier level.",
      "Propose comparable rural observations, include household composition and unpaid work and state what finding would weaken the urban inference."
    ]
  },
  "Delegation limits": {
    "context": "Congress can leave implementation choices to officials. The difficult question is whether the statute itself gives an intelligible principle for exercising that discretion.",
    "criteria": [
      "Identify the decision, protected public and standard in each instruction. Explain how a court could assess whether the official followed it.",
      "Apply the intelligible principle from Whitman to both texts. Address the strongest argument that context supplies a limit or that discretion remains too broad.",
      "Distinguish a constraint enacted by Congress from an agency’s choice to restrain itself. Explain why that difference matters to the constitutional objection."
    ]
  },
  "Executive authority": {
    "context": "An emergency can make action urgent without resolving its legal basis. Separate the claimed source of presidential power from Congress’s position.",
    "criteria": [
      "Contrast statutory support with express opposition, identify the independent constitutional claim and distinguish the Court’s judgment from Jackson’s framework.",
      "Classify the same action under three congressional positions. Explain what independent authority would still have to support the action in each setting.",
      "Compare omission with rejection in the enacted scheme. Identify evidence for both interpretations and weigh the argument for exclusive executive authority."
    ]
  },
  "Subject matter jurisdiction": {
    "context": "Federal judicial power has constitutional and statutory limits. A federal issue in a defense plays a different role from a federal claim in the complaint.",
    "criteria": [
      "Test federal-question and diversity jurisdiction separately. Identify the complaint, the parties’ citizenship and the amount placed in dispute.",
      "Use the well-pleaded complaint rule and the text of the diversity statute. Distinguish a threshold ruling from the merits of the requested relief.",
      "Specify citizenship when the suit begins and apply the strict amount threshold. Explain what a later move or change in relief would and would not establish."
    ]
  },
  "Limits of review": {
    "context": "A person seeking an injunction must connect a concrete threat to the defendant and to the likely effect of the requested order.",
    "criteria": [
      "Identify a particular use of the site and evidence about when it is likely to occur. Relate the difference between hope and concrete plans to Lujan.",
      "Test injury, traceability and redressability separately against the record and specify which fact a different remedy would change.",
      "Explain what a booked visit adds and what it leaves unresolved about the defendant’s role and the practical effect of an injunction."
    ]
  },
  "Standards of review": {
    "context": "Identifying the government actor, the classification and the governing right comes before testing the strength of the justification.",
    "criteria": [
      "State the two parts of strict scrutiny and explain why evidence of a compelling interest alone leaves the means unresolved.",
      "Identify the constitutional provision, apply the stipulated standard and compare evidence of fit with a plausible narrower approach.",
      "Describe what each side can show about effectiveness and burdens. Keep the ultimate burden of justification with the government."
    ]
  },
  "Remedial discretion": {
    "context": "A judgment states what violated the Constitution. An effective remedy needs steps that can be verified against the harm, with responsibility for delays made visible.",
    "criteria": [
      "Identify what Brown decided, what Brown II asked lower courts to address and which local facts would matter to effective relief.",
      "Connect each remedial term to the injury. Compare timing, implementation capacity and the cost of continued exclusion to affected students.",
      "Identify measurable milestones, an independent way to verify results and a response to missed obligations. Distinguish genuine obstacles from avoidable delay."
    ]
  }
}
