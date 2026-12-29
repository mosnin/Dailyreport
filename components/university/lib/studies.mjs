// Original teaching cases. The indexed readings are for further study.
// Only attach a case to an unmodified starter objective, never overwrite
// an imported source, the learner's definition, or their evidence.
import { subjects, starterObjective } from './curriculum.mjs'
import { applications } from './applications.mjs'
import { standards } from './standards.mjs'

const dynamics = ['MIT OpenCourseWare', 'Introduction to System Dynamics', 'https://ocw.mit.edu/courses/15-871-introduction-to-system-dynamics-fall-2013/']
const economics = ['CORE Econ', 'The Economy 2.0', 'https://www.core-econ.org/the-economy/']
const physics2 = ['OpenStax', 'University Physics, Volume 2', 'https://openstax.org/details/books/university-physics-volume-2']
const climate = ['IPCC', 'Climate Change 2021 · The Physical Science Basis', 'https://www.ipcc.ch/report/ar6/wg1/']
const readings = {
  'Systems thinking': [[dynamics], [dynamics], [dynamics]],
  'Computer science': [
    [['MIT OpenCourseWare', 'Introduction to Algorithms', 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/']],
    [['MIT OpenCourseWare', 'Computation Structures', 'https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/']],
    [['MIT', 'Distributed Systems · Readings and lectures', 'https://pdos.csail.mit.edu/6.824/']],
  ],
  Mathematics: [
    [['MIT OpenCourseWare', 'Linear Algebra', 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/']],
    [['OpenStax', 'Calculus, Volume 1', 'https://openstax.org/details/books/calculus-volume-1']],
    [['Brown University', 'Seeing Theory · Visual introductions to probability and statistics', 'https://seeing-theory.brown.edu/']],
  ],
  Neuroscience: [
    [['OpenStax', 'Introduction to Behavioral Neuroscience', 'https://openstax.org/details/books/introduction-behavioral-neuroscience']],
    [['OpenStax', 'Psychology 2e · Learning and memory', 'https://openstax.org/details/books/psychology-2e']],
    [['OpenStax', 'Psychology 2e · Sensation and perception', 'https://openstax.org/details/books/psychology-2e']],
  ],
  Economics: [
    [['OpenStax', 'Principles of Economics 3e', 'https://openstax.org/details/books/principles-economics-3e']],
    [economics], [economics],
  ],
  Physics: [
    [['OpenStax', 'University Physics, Volume 1', 'https://openstax.org/details/books/university-physics-volume-1']],
    [physics2], [physics2],
  ],
  Philosophy: [
    [['Stanford Encyclopedia of Philosophy', 'Logical Consequence', 'https://plato.stanford.edu/entries/logical-consequence/']],
    [['Stanford Encyclopedia of Philosophy', 'Epistemological Problems of Testimony', 'https://plato.stanford.edu/entries/testimony-episprob/']],
    [['Stanford Encyclopedia of Philosophy', 'Consequentialism', 'https://plato.stanford.edu/entries/consequentialism/']],
  ],
  'Earth systems': [
    [climate], [climate],
    [['IPCC', 'Climate Change 2022 · Impacts, Adaptation and Vulnerability', 'https://www.ipcc.ch/report/ar6/wg2/']],
  ],
  'Global history': [
    [['Library of Congress', 'Getting Started with Primary Sources', 'https://www.loc.gov/programs/teachers/getting-started-with-primary-sources/']],
    [['OpenStax', 'World History, Volume 1', 'https://openstax.org/details/books/world-history-volume-1'],
     ['Library of Congress', 'Digital collections', 'https://www.loc.gov/collections/']],
    [['CORE Econ', 'Technology, population, and growth', 'https://www.core-econ.org/the-economy/book/text/02.html'],
     ['OpenStax', 'World History, Volume 2', 'https://openstax.org/details/books/world-history-volume-2']],
  ],
  'Public law': [
    [['U.S. Supreme Court', 'Whitman v. American Trucking Associations (2001)', 'https://www.law.cornell.edu/supremecourt/text/531/457'],
     ['U.S. Supreme Court', 'Youngstown Sheet & Tube Co. v. Sawyer (1952)', 'https://www.law.cornell.edu/supremecourt/text/343/579']],
    [['Congressional Research Service', 'Constitution Annotated · Article III', 'https://constitution.congress.gov/browse/article-3/'],
     ['U.S. Supreme Court', 'Lujan v. Defenders of Wildlife (1992)', 'https://www.law.cornell.edu/supremecourt/text/504/555']],
    [['Legal Information Institute', 'Strict scrutiny', 'https://www.law.cornell.edu/wex/strict_scrutiny'],
     ['U.S. Supreme Court', 'Brown v. Board of Education II (1955)', 'https://www.law.cornell.edu/supremecourt/text/349/294']],
  ],
}

// Each entry pairs a principle with a small case, a reasoning check and
// a change of conditions. A check is never submitted as a learner answer.
const cases = {
  'Mass balance': [
    'Choose a boundary and an interval. A stock is measured at an instant. A flow changes that stock over time, so compare volumes over the same interval before adding them.',
    'A tank starts with 60 L. For four minutes water enters at 8 L/min and drains at 5 L/min. What do you expect the gauge to show at the end?',
    'The net rate is 3 L/min. Four minutes add 12 L, so the expected reading is 72 L. The prediction assumes constant rates and enough room in the tank.',
    'The gauge reads 68 L. Propose two explanations and one independent measurement that would distinguish them.',
  ],
  'Thermostat stability': [
    'A controller compares a measurement with a target. Negative feedback tends to reduce the gap. Long delays can make a corrective action arrive after the gap has changed sign.',
    'A room is cooler than its set point. Which sign should connect temperature to heat input? Trace the loop back to temperature.',
    'As the room warms, the controller should call for less heat. Added heat raises the temperature. One negative link and one positive link give a balancing loop. A heater that stays on after the target is reached can overshoot.',
    'Compare a wider on–off band and a longer sensor delay. Which observation could tell them apart?',
  ],
  'Inventory oscillation': [
    'A replenishment order enters a pipeline before it reaches the shelf. A decision based on the shelf alone can duplicate a correction that is already in transit.',
    'A store wants 100 units, counts 60 and has 35 on the way. Ignore sales and backorders. How many units should it order?',
    'Its inventory position is 95, giving a shortfall of 5. Ordering 40 on the basis of shelf stock alone would eventually leave 135 units. Repeating that decision can amplify fluctuations upstream.',
    'Sales suddenly rise by 10 per day. Compare the response if deliveries take one day versus five.',
  ],
  'Traffic waves': [
    'Cars move through a traffic pattern. The location where a queue begins can travel in the opposite direction as more vehicles reach the back than leave the front.',
    'A lane receives 24 cars per minute and releases 18. After five minutes, how many more cars are waiting? Which way is the queue likely to grow?',
    'The queue gains 6 cars per minute, or 30 in five minutes. With a fixed bottleneck its tail moves upstream. Its precise speed also depends on vehicle density.',
    'The bottleneck disappears but braking waves persist. What observation would point to driver response delay?',
  ],
  'Policy resistance': [
    'An intervention changes the incentives of people inside a system. Their response can offset part of the intended effect. Trace immediate and delayed consequences separately.',
    'A faster route cuts each trip from 30 to 24 minutes. Daily trips rise from 100 to 130. What happened to time per trip and total travel time?',
    'Each trip takes 20% less time. Aggregate time rises from 3,000 to 3,120 minutes. The calculations describe different outcomes. They do not establish that the time saving caused all the new trips.',
    'How would you separate induced demand from population growth or traffic diverted from another route?',
  ],
  'Grid failure': [
    'A network may carry its normal load while lacking spare capacity for a failure. Removing a link redistributes flow, and a newly overloaded neighbor can fail in turn.',
    'Three identical parallel links carry 90 units equally. Each has a limit of 40. If one link is lost, can the other two carry the same demand?',
    'Initially each carries 30. After the loss each would carry 45, exceeding its limit by 5. The two links can carry at most 80 in this simplified model.',
    'Suppose the two remaining links have different impedances. Explain why a sum of ratings alone could overstate usable capacity.',
  ],
  'Search cost': [
    'A search procedure can discard candidates only when the data justify that step. In a sorted range, the middle entry rules out an entire side. In an unordered range, a mismatch eliminates one item.',
    'A sorted shelf holds 31 distinct numbered folders. With three-way comparisons to a middle folder, how many comparisons suffice to find any present folder?',
    'Five suffice. After each unsuccessful comparison the largest remaining range has 15, 7, 3, then 1 folder. The fifth comparison checks that final folder. This counts comparisons and assumes direct access to the middle.',
    'Put the same records on a tape that permits sequential reads only. Which cost changes, and which stays the same?',
  ],
  'Growth rates': [
    'An asymptotic growth rate describes how a cost changes as the input grows. Constants and fixed costs still affect which algorithm wins on a particular workload.',
    'Procedure A costs 40n steps and B costs n². Compare them at 10, 40 and 100 items. For which positive sizes is A faster?',
    'At 10 the costs are 400 and 100. At 40 both are 1,600. At 100 they are 4,000 and 10,000. Dividing by positive n shows that A wins when n exceeds 40.',
    'A now has a one-time setup cost of 2,000 steps. Estimate the new crossover and check it with nearby integers.',
  ],
  'Queue latency': [
    'In a stable system, mean occupancy equals throughput times the mean time an item spends inside the chosen boundary. Waiting time and service time both count if the boundary includes the server.',
    'A service completes 120 jobs per minute. On average, 10 jobs are waiting or being served. What is the mean time from arrival to completion?',
    'Throughput is 2 jobs per second. By Little’s law the average time is 10 divided by 2, or 5 seconds. The calculation assumes stable long-run averages and consistent counting.',
    'Arrivals double while capacity stays fixed. What trend in the backlog would invalidate the steady-state calculation?',
  ],
  'Cache locality': [
    'A cache fetches a block containing nearby values. Reading neighbors soon afterward exploits spatial locality. Reusing a value before eviction exploits temporal locality.',
    'An aligned array contains 64 integers of 4 bytes each. A cache line holds 64 bytes. How many initially cold lines are needed for one contiguous pass?',
    'One line covers 16 integers. The aligned 256-byte region spans four lines. With no eviction or prefetch between accesses the first access to each line misses and the other 60 hit.',
    'Start the array four bytes past a line boundary. Count the lines again and describe a workload where traversal order matters.',
  ],
  'Consistency tradeoffs': [
    'A client may want every read to reflect the most recently completed write. During a partition, a replica that cannot reach the writer may have to delay a read or return an older value.',
    'Two replicas show 4 seats. A sale at the first replica completes, leaving 3. They lose contact before replication. What answer can the second replica justify?',
    'The second replica knows only its local value of 4. It cannot distinguish the sale from a world with no sale. Returning 4 permits a stale read. Waiting for coordination protects a stronger guarantee but can postpone the response.',
    'Design separate policies for browsing seat counts and confirming a reservation. State the cost of each.',
  ],
  'Leader failure': [
    'A timeout indicates missing communication. A slow network and a crashed coordinator can look identical. Election terms and intersecting quorums help prevent conflicting decisions.',
    'Five replicas require three votes to elect a leader. Can two disjoint groups each form a quorum in the same term? State a necessary voting rule.',
    'Two sets of three drawn from five must share at least one member. If each replica records at most one vote per term, that shared member prevents two winners in the same term. This alone does not prove the safety of every write.',
    'An old leader returns after a new election. Explain what a storage service should check before honoring the old leader’s requests.',
  ],
  'Basis changes': [
    'Coordinates describe a vector relative to chosen directions. A basis gives every vector in the space one unique coordinate list. The columns of a basis matrix convert that list to standard coordinates.',
    'Use b₁ = (1, 1) and b₂ = (1, −1). Which coefficients give the vector (5, 1)? Verify by reconstruction.',
    'For coefficients a and b, the equations are a + b = 5 and a − b = 1. They give a = 3 and b = 2. Indeed, (3, 3) + (2, −2) = (5, 1).',
    'Replace b₂ with (2, 2). Which vectors can still be represented, and what happens to uniqueness?',
  ],
  Eigenvectors: [
    'A nonzero eigenvector spans a direction preserved by a linear map. Its eigenvalue tells how far and in which sense the map scales it, including possible reversal or collapse to zero.',
    'A map sends (x, y) to (3x, −y). Test (0, 2) and (1, 1) as possible eigenvectors.',
    'The image of (0, 2) is (0, −2), a multiple with eigenvalue −1. The image of (1, 1) is (3, −1). No single scalar gives both components, so the second vector is not an eigenvector.',
    'Apply the map twice. Which directions are now preserved, and what happens to the sign of each scale factor?',
  ],
  'Local linearity': [
    'A derivative gives the slope of the best local linear approximation. At a differentiable point, the error shrinks faster than the size of a sufficiently small step.',
    'Use the tangent to f(x) = x² at x = 3 to estimate 3.1². How large is the error?',
    'The tangent has slope 6. Starting at 9, a step of 0.1 adds about 0.6, giving 9.6. The exact result is 9.61. Expanding (3 + h)² shows the omitted term is h².',
    'Replace the function with the absolute value of x. Why does a two-sided tangent estimate fail at zero?',
  ],
  'Accumulated change': [
    'Integrating a rate accumulates signed change. The final stock also depends on the initial value. Opposing flows can cancel even when substantial activity occurred.',
    'An account starts at 20 units. Its rate is +4 units per hour for three hours, then −2 for five hours. Find the net change and final balance.',
    'The two signed areas are +12 and −10 units. Net change is +2 and the final balance is 22. The total amount moved in either direction is 22 units, a different quantity that happens to match the final balance here.',
    'Replace the first rate with a linear ramp from 0 to 4 over three hours. Sketch the areas and recompute.',
  ],
  'Bayesian updates': [
    'A conditional probability reverses direction only after accounting for base rates. Natural frequencies make the competing sources of an observation easier to see.',
    'Of 1,000 parcels, 100 are late. A model flags 80% of late parcels and 10% of punctual parcels. Among flagged parcels, what fraction are late?',
    'There are 80 late flags and 90 punctual flags. The desired fraction is 80 out of 170, approximately 47%. The 80% sensitivity answers the reverse question.',
    'Keep both flagging rates fixed but double the proportion of late parcels. Explain how the composition of the flagged group changes.',
  ],
  'Sampling error': [
    'Random samples vary even when the measurement is exact. For independent observations with fixed variance, the standard error of a mean falls with the square root of sample size.',
    'A random sample of 100 has an estimated standard error of 6. If variability stays similar, what sample size would halve the standard error?',
    'The target is 3. Halving the standard error requires multiplying the sample size by four, giving 400. This calculation assumes independent draws and comparable variability.',
    'The 400 observations come from just four classrooms. Identify a source of dependence and explain how it could change precision.',
  ],
  'Threshold response': [
    'In a simple model of a neuron, small inputs change membrane potential continuously. If the voltage reaches a threshold, positive feedback initiates a spike. The threshold model omits changes in excitability over time.',
    'A model neuron starts at −70 mV with a threshold of −55 mV. Inputs shift it by +9 mV and +7 mV at the same instant. What does the model predict?',
    'The net change is +16 mV. The predicted potential reaches −54 mV, just above threshold, so the model predicts a spike. Neither input alone would reach threshold. This assumes simple addition and no leak during the inputs.',
    'Move the smaller input later in time. What would you need to know to predict whether the threshold is still reached?',
  ],
  'Temporal summation': [
    'A voltage change can persist after an input ends. A second input arriving during that residual change can add to it. The size of the residual depends on the interval between inputs.',
    'Each of two inputs adds 6 mV. When the second arrives, half the first response remains. How far above baseline is the combined response?',
    'The remaining 3 mV plus the new 6 mV gives 9 mV in a linear model. Simultaneous inputs would give 12 mV. With complete decay between inputs the response would be 6 mV.',
    'If the time between inputs doubles and the response halves again, how would you distinguish weaker inputs from faster decay?',
  ],
  'Recall interference': [
    'Similar memories can compete when a cue points to several answers. Older learning can interfere with new recall, and newer learning can make older material harder to retrieve.',
    'After changing a locker code, a student repeatedly enters the old code. Which direction of interference fits? What would the opposite direction look like?',
    'The earlier code intrudes on memory for the newer one, consistent with proactive interference. Difficulty retrieving the old code after learning the new one would fit retroactive interference. Habitual movement is an alternative explanation.',
    'Design a comparison using spoken recall and keypad entry that separates verbal memory from a practiced movement.',
  ],
  'Prediction errors': [
    'A prediction error measures the difference between an outcome and an expectation. A simple learning rule updates the prediction by a fraction of that error.',
    'A learner expects 6 points and receives 10. With a learning rate of 0.25, compute the signed error and the next prediction.',
    'The error is 10 − 6 = 4 points. A quarter of that gap is 1 point, so the updated prediction is 7. The result describes a simple model of learning, not a direct neural measurement.',
    'Suppose the next outcome is zero. Compare a rule that weights losses more heavily with the original rule.',
  ],
  'Task switching': [
    'Switch costs compare trials where a task changes with otherwise similar trials where it repeats. Response time and accuracy must be interpreted together because people can trade one for the other.',
    'Median response times are 510 ms on repeat trials and 590 ms on switch trials. Error rates are 3% and 7%. What do the two contrasts show?',
    'Switching is associated with an 80 ms delay and a 4 percentage point rise in errors. Both outcomes worsened. The comparison alone cannot separate reconfiguration time from interference by the prior task.',
    'Preparation time differs between trial types. Describe a balanced comparison that would isolate the effect of switching.',
  ],
  'Sensory integration': [
    'When two cues refer to the same event, an observer can combine their estimates. In an idealized model with unbiased independent errors, more reliable estimates receive greater weight.',
    'Vision places a target at 8 cm and hearing places it at 2 cm. If the visual weight is 0.75 and the auditory weight is 0.25, where is the combined estimate?',
    'The weighted estimate is 0.75 × 8 + 0.25 × 2 = 6.5 cm. It lies between the two estimates and closer to the cue carrying greater weight.',
    'The two signals now appear to come from different objects. Explain why averaging may be a poor strategy even when both cues are precise.',
  ],
  'Opportunity cost': [
    'The opportunity cost of a choice is the value of the best feasible alternative forgone. Costs already paid and unrecoverable should be kept separate from the costs a decision can still change.',
    'A nonrefundable workshop ticket cost $20. Attending now means missing a shift worth $60. Ignore travel. How much value must attending offer to beat working?',
    'From this point, the ticket cost is sunk. Attending must be worth more than $60 to beat the shift, with indifference at $60. Adding the original ticket price again would double-count an unavoidable expense.',
    'The ticket can now be resold for $15 if the shift is taken. Reconsider the threshold and explain the change.',
  ],
  'Price elasticity': [
    'Own-price elasticity compares the proportional change in quantity demanded with the proportional change in price. A midpoint calculation gives the same magnitude when the comparison is reversed.',
    'Price rises from $10 to $12 while sales fall from 110 to 90 units. Calculate midpoint elasticity and compare revenue before and after.',
    'The quantity change is −20/100. The price change is 2/11. Their ratio is −1.1. Revenue slips from $1,100 to $1,080. Treating the ratio as a demand elasticity requires other demand determinants to stay fixed.',
    'A competitor launched a promotion at the same time. What additional comparison could help isolate the effect of price?',
  ],
  'Market clearing': [
    'A clearing price equates quantities supplied and demanded at a point in time. A binding price limit may leave a gap, and some other mechanism then determines who trades.',
    'Demand is 100 − 2p and supply is 10 + p. Find the clearing price and quantity. What happens at a price ceiling of 20?',
    'Setting the expressions equal gives 90 = 3p, so p = 30 and quantity is 40. At 20, buyers want 60 units and sellers supply 30, leaving excess demand of 30.',
    'Suppose buyers queue for scarce units. How would you measure the full cost paid by a successful buyer?',
  ],
  'Adverse selection': [
    'When one party privately knows quality before trade, a pooled price affects which sellers join the market. The participants who remain may differ from the original population.',
    'Half the items are worth $100 to buyers and half $40. High-quality sellers require $85 and low-quality sellers $25. What happens if buyers initially offer the average value?',
    'The pooled offer is $70. High-quality sellers decline, leaving only items worth $40. Buyers who anticipate this will revise the offer. A $40 price can support trade in low-quality goods alone.',
    'A trusted inspection costs $10 per item. Can a high-quality seller afford to certify, and what must the inspection establish?',
  ],
  'Carbon pricing': [
    'A price on emissions gives each source a reason to compare the cost of reducing its next unit with the charge for emitting it. Different sources can respond differently to the same price.',
    'Two firms can each avoid one additional tonne for $18 and $42 respectively. At a carbon price of $30 per tonne, which reduction is privately worthwhile?',
    'The first firm saves $12 by avoiding its tonne. The second would spend $12 more than the charge, so it pays instead. This comparison assumes the charge is enforceable and each reduction is measurable.',
    'A monitoring scheme misses half the emissions at the cheaper source. Explain how the effective incentive might change.',
  ],
  'Free riding': [
    'A shared benefit can exceed total costs even when no single person can justify paying the entire cost alone. Exclusion rules and credible commitments affect whether people contribute.',
    'Four neighbors would each gain $9 from a shared repair that costs $24. Any one person can pay for it. Compare the group surplus with the return to a sole payer.',
    'Total benefit is $36, so the repair produces $12 of surplus. A sole payer receives $9 and spends $24, a net loss of $15. Equal enforceable contributions of $6 would leave everyone $3 ahead.',
    'One neighbor values the repair at only $2. Find a cost-sharing rule that could attract all four and state what must be observable.',
  ],
  'Free body diagrams': [
    'Isolate one object and draw each external force acting on it. The vector sum determines acceleration. A pair of equal and opposite interaction forces acts on different objects.',
    'A 4 kg crate slides right on a level floor. A 14 N push acts right and friction is 6 N left. Draw the forces and find the acceleration.',
    'The weight points down and the normal force points up. With no vertical acceleration they balance. Horizontally, 14 − 6 = 8 N to the right. Dividing by 4 kg gives 2 m/s² to the right.',
    'Tilt the push downward. How does that change the normal force and the prediction if kinetic friction depends on it?',
  ],
  'Elastic collisions': [
    'An isolated collision conserves total momentum. An elastic collision also preserves kinetic energy. The two constraints together limit the outgoing velocities.',
    'Two identical carts on a straight track collide elastically. One approaches at 3 m/s and the other is at rest. Find their outgoing velocities after contact.',
    'Dividing out mass gives v₁ + v₂ = 3 and v₁² + v₂² = 9. Thus v₁v₂ = 0. The solution describing a collision with the carts separating is v₁ = 0 and v₂ = 3 m/s.',
    'The carts latch together. Compute the common velocity and account for the missing kinetic energy.',
  ],
  'Heat transfer': [
    'Under steady one-dimensional conduction, the rate of heat transfer through a uniform slab is proportional to conductivity, area and temperature difference, and inversely proportional to thickness.',
    'A wall conducts 80 W at a temperature difference of 10 K. What rate do you predict if the difference doubles and the thickness also doubles?',
    'The driving temperature difference doubles while the resistance of the wall doubles. Their ratio stays the same, giving 80 W, assuming constant conductivity and negligible other resistances.',
    'A thin, poorly conducting air gap appears. Show how the additional resistance changes the prediction.',
  ],
  'Engine efficiency': [
    'For a heat engine operating in a cycle, net work is the heat received minus the heat released. Efficiency compares that work with heat input. Reservoir temperatures provide an independent upper bound.',
    'An engine absorbs 500 J and releases 320 J per cycle. Find its efficiency and compare it with the reversible limit between 600 K and 300 K.',
    'Work is 180 J, giving an efficiency of 180/500 = 36%. The reversible limit is 1 − 300/600 = 50%. Falling below the bound is necessary for this real engine and does not prove the design is practical.',
    'Raise the cold reservoir to 420 K. Decide whether the same heat flows can still describe the engine.',
  ],
  'Field superposition': [
    'In electrostatics, fields from different charges add as vectors. At a point where two contributions cancel, the local force on a test charge vanishes even though the electric potential can be nonzero.',
    'Two equal positive point charges sit the same distance to the left and right of a midpoint. What are the field and potential there, with zero potential at infinity?',
    'The two fields have equal magnitudes and opposite directions, so the net field is zero. Each charge contributes a positive scalar potential. Those contributions add.',
    'Reverse the sign of the right-hand charge. Compare the new direction of the field and the value of the potential.',
  ],
  'Flux changes': [
    'Magnetic flux measures the field component normal to a surface integrated over its area. The induced electromotive force in a loop depends on how fast that flux changes and opposes the change.',
    'Flux through one turn rises uniformly from 0.02 Wb to 0.08 Wb in 0.3 s. What is the magnitude of the induced electromotive force?',
    'The change is 0.06 Wb. Dividing by 0.3 s gives 0.2 V. The sign requires an orientation convention for the loop. The induced current also depends on the circuit.',
    'Rotate the loop in a constant field. What geometric quantity changes, and when would the flux vanish?',
  ],
  Validity: [
    'A deductive argument is valid when no case makes every premise true and the conclusion false. Its soundness also requires the premises to be true.',
    'Every archive is catalogued. Some catalogued collections are public. Does it follow that some archives are public?',
    'Imagine one private archive and one public collection that is not an archive, both catalogued. Both premises hold and the conclusion fails. The premises do not force the two groups to overlap.',
    'Replace “some catalogued collections” with “all catalogued collections.” Which existence premise is still needed for the original conclusion?',
  ],
  Counterexamples: [
    'A single case can refute a universal claim if it satisfies every stated condition while violating the conclusion. A useful counterexample also tells us which condition needs attention.',
    'Consider the claim that every action that benefits someone is morally permissible. Construct an example and make its disputed premise explicit.',
    'Keeping another person’s lost wallet could benefit the finder. If the owner retains a claim to it and it can readily be returned, keeping it may violate a duty. The example challenges the sufficiency of benefit and depends on a view about entitlement.',
    'Revise the claim to require an overall increase in welfare. Does your original case still challenge it? Defend the answer.',
  ],
  'Reliable testimony': [
    'Testimonial evidence depends on access to the event, competence, incentives and how information travels. Multiple reports can trace back to one observation.',
    'Three newspapers report the same event. All quote one anonymous dispatch. What independent support do the three reports provide?',
    'The articles document three editorial decisions to publish. For the event itself they share a single evidential origin. Independent witnesses or a contemporaneous record would add a different basis for belief.',
    'One reporter verifies a photograph but cannot establish its date. Identify the part of the claim this would support.',
  ],
  Defeaters: [
    'A rebutting defeater supports a competing conclusion. An undercutting defeater weakens the connection between the original evidence and the conclusion without settling which conclusion is true.',
    'A clock reads noon. Compare learning that it stopped yesterday with receiving a trusted time signal showing 12:20. Which kind of defeater is each?',
    'A stopped clock undercuts the reliability of its reading. It might coincidentally be noon. A trusted signal of 12:20 directly rebuts the claim that it is noon, assuming the same location and moment.',
    'Consider evidence that the time signal itself is delayed. Explain which parts of the original reasoning survive.',
  ],
  'Welfare tradeoffs': [
    'An aggregate evaluation combines effects on different people. Its conclusions depend on whether gains are comparable across people, how losses are weighted and whether distribution matters independently.',
    'Policy A changes two people’s welfare by +9 and −4. Policy B gives each +2. Rank them by total change and by the smaller individual change.',
    'The totals are +5 for A and +4 for B, so summing favors A. The smaller changes are −4 and +2, so prioritizing that measure favors B. Comparing changes alone leaves starting welfare levels unspecified.',
    'Change the starting distribution. When might maximizing the final welfare of the worse-off person reverse one of the rankings?',
  ],
  'Conflicting duties': [
    'Duties can supply genuine reasons for incompatible actions. A reasoned resolution specifies who is owed what, which facts give one claim priority and what responsibility remains afterward.',
    'You promised to attend a meeting and then find a lost child who needs immediate help. Give a reason for each duty and defend a course of action.',
    'Reliance supports keeping the promise. The child’s vulnerability and urgency support immediate help. If no one else can safely assist, helping first and notifying the group if possible respects the stronger claim while acknowledging the broken commitment.',
    'A responsible adult is already helping. Which facts would change the priority of the promise, and why?',
  ],
  'Ice albedo feedback': [
    'Albedo is the fraction of incoming radiation reflected. When bright ice retreats and exposes a darker surface, a larger fraction of incoming sunlight can be absorbed, amplifying warming.',
    'A sunlit surface receives 200 W/m². Its albedo falls from 0.7 to 0.3. How much more solar energy per second and square meter does it absorb?',
    'Absorbed power per area is incoming power times one minus albedo. It rises from 60 to 140 W/m², an increase of 80 W/m². Translating that into a temperature change requires a fuller energy budget.',
    'During polar night, what happens to this particular feedback? Identify another process that still changes the energy budget.',
  ],
  'Energy storage': [
    'A material with a larger heat capacity requires more energy for the same temperature change. A deep mixed layer can store a large amount of heat while its surface warms slowly.',
    'Two water columns have equal area and receive the same net energy. One is mixed to 10 m and one to 40 m. Compare their temperature changes, assuming uniform density and heat capacity.',
    'The deeper column has four times the mixed mass. With equal energy input its temperature rises by one quarter as much. This comparison assumes no exchange below the mixed layers.',
    'A storm deepens a warm surface layer into cooler water. How could the surface cool while the column retains nearly all its energy?',
  ],
  'Delta sediment budgets': [
    'A sediment budget counts material entering, leaving and remaining inside a boundary. Turning retained mass into an elevation estimate requires area, bulk density and an account of compaction.',
    'A delta receives 12 million tonnes of sediment in a year and exports 9 million tonnes. If an upstream change halves input while export initially stays fixed, how does the budget change?',
    'The original balance is +3 million tonnes per year. With input of 6 million tonnes the new balance is −3 million, a swing of 6 million. Long-run export may also change as channels adjust.',
    'A survey reports falling elevation despite a positive sediment budget. What independent measurements would you request?',
  ],
  'Relative sea level': [
    'A local tide gauge measures water level relative to land. A rising sea and sinking land contribute in the same direction to the observed rate.',
    'Sea-surface height rises 3 mm per year in a fixed reference frame. Land at the gauge sinks 2 mm per year. What local trend would the gauge measure?',
    'Relative change is sea-surface change minus land movement. With upward positive, 3 − (−2) = 5 mm per year. At constant rates that would accumulate to 100 mm in 20 years.',
    'An adjacent gauge records just 1 mm per year. Explain how land motion and ocean variability could each produce the discrepancy.',
  ],
  'Reservoir yield': [
    'A reliable release depends on the order of wet and dry periods as well as average inflow. Storage carries water across periods, subject to a finite capacity and losses.',
    'A reservoir starts with 10 units. Inflows over three months are 4, 0 and 8. Releases are 6 per month. Ignore losses and capacity limits. Is the schedule feasible?',
    'End-of-month stocks are 8, 2 and 4 units. The schedule is feasible under the stated monthly accounting if inflow is available before each release. Timing within a month could change the result.',
    'Move the drought to the first two months and put all 12 inflow units in the last. Which promise fails first?',
  ],
  'Adaptation thresholds': [
    'A threshold is the condition where an existing measure no longer meets its goal. A decision trigger may need to occur earlier because approval, construction and learning take time.',
    'A service limit is projected to be crossed in 2040. A replacement takes six years and requires two additional years of planning. What is the latest start under that projection?',
    'Working backward by eight years gives 2032. That is a latest start under one assumed path. Uncertainty in the crossing date or delays would call for a margin or a staged decision.',
    'The threshold could be reached as early as 2036. Specify a monitoring trigger and one action that preserves options.',
  ],
  'Witness reliability': [
    'Separate what a source could observe from what it had reason to claim. Time, audience, access and dependence on other accounts shape the evidential value of testimony.',
    'A fictional harbor diary records three ships on a stormy morning. A later memoir describes a crowded harbor that day. How would you evaluate the disagreement?',
    'The diary is closer in time and specific about the morning. The memoir may cover a longer interval or emphasize a dramatic scene. Compare vantage point, weather and dated harbor records before claiming a contradiction.',
    'Both authors copied the same shipping circular. Reassess the independence of their testimony.',
  ],
  'Archival gaps': [
    'Surviving records reflect decisions about what to create, preserve, catalogue and make accessible. Silence is informative only when a record would probably have existed and survived.',
    'A fictional payroll archive lists no women in a workshop. A household survey mentions paid piecework done at home. What can you conclude about labor in the trade?',
    'The payroll directly describes the workers it covered. It may have excluded subcontractors and home workers. The survey suggests a wider labor market, but linking it to this workshop requires matching employers, dates or orders.',
    'A rule required all subcontractors to be registered. Identify evidence about enforcement and survival that would change the value of the missing entries.',
  ],
  'Port connectivity': [
    'A port with many direct partners can be important locally. A port with few partners can still matter greatly if it bridges otherwise disconnected routes.',
    'In a hypothetical shipping network, A, B and C trade with one another. D, E and F do likewise. Only C and D connect the groups. Which route is structurally critical?',
    'Removing the C–D route disconnects the groups despite the many links within them. This is a statement about the observed network. Trade volume, sailing seasons and plausible substitute routes determine its practical importance.',
    'A seasonal A–F crossing appears in a newly catalogued log. Compare connectivity in the annual network and in the winter network.',
  ],
  'Trade volumes': [
    'Total trade value reflects prices, quantities and the mix of goods. For a single homogeneous good, a price index can help separate changes in quantity from changes in money value.',
    'A hypothetical port records an increase in tea import value from 100 to 150 units while the price per comparable chest rises from 5 to 7.5. What changed in physical volume?',
    'Both periods imply 20 chests. Nominal value rose by half while implied volume stayed constant. The calculation assumes comparable chest sizes, grades, currency and reporting coverage.',
    'The later ledger uses larger chests and records only taxed shipments. What additional series would make the comparison defensible?',
  ],
  'Coal prices': [
    'Energy costs at the point of use reflect extraction, transport, losses and fuel quality. Comparing prices per tonne can conceal major differences in usable heat.',
    'In a hypothetical comparison, town A pays 6 units at the mine and 4 for delivery. Town B pays 8 at the mine and 1 for delivery. Which has cheaper delivered coal?',
    'A pays 10 per tonne and B pays 9. The ranking reverses when transport is included. If fuel quality differs, compare delivered cost per unit of usable energy before inferring an industrial advantage.',
    'A canal cuts delivery costs in A. Which evidence could distinguish its effect on factory location from a pre-existing industrial trend?',
  ],
  'Labor markets': [
    'A wage series captures the price of paid labor for the workers and days it covers. To infer living standards, consider prices, employment days, household size and income outside wages.',
    'A hypothetical daily wage rises from 10 to 12 while the cost of a fixed basket rises from 5 to 8. How does purchasing power per paid day change?',
    'The first wage buys two baskets and the second buys one and a half. Purchasing power per day falls by 25%. A change in annual days worked could change the conclusion about yearly income.',
    'Suppose the wage series is drawn only from adult men in port cities. Which comparison would help assess its relevance for rural households?',
  ],
  'Delegation limits': [
    'In U.S. federal law, distinguish the policy judgment Congress sets by statute from the details an agency may fill in. An intelligible principle can guide discretion while leaving difficult technical choices.',
    'Compare a hypothetical instruction to “regulate as you see fit” with one to “set a health standard sufficient to protect the public with an adequate margin of safety.” What constrains the second decision?',
    'The second instruction names an objective, a beneficiary and a margin for uncertainty. In Whitman, the Court upheld a public health standard against a nondelegation challenge. The statutory context still matters when evaluating either instruction.',
    'The agency offers to narrow a broad instruction by adopting a rule of its own. Explain why the source of the limiting principle matters under Whitman.',
  ],
  'Executive authority': [
    'Justice Jackson’s Youngstown concurrence organizes presidential authority by Congress’s position. Statutory support, silence and contrary legislation create different starting points for assessing a claim of executive power.',
    'An executive order takes temporary control of a factory. Compare the analysis under an express authorization and an express statutory prohibition.',
    'With valid authorization, presidential power includes authority Congress can delegate. Acting against an applicable prohibition places the claim at its lowest ebb under Jackson’s framework. Identifying an exclusive constitutional power then becomes especially important.',
    'Congress considered a takeover provision but left it out. What evidence would help distinguish a legislative choice against seizure from mere silence?',
  ],
  'Subject matter jurisdiction': [
    'Federal trial courts need authority over the category of dispute. Federal-question and diversity jurisdiction are different routes. A party’s consent cannot create missing subject matter jurisdiction.',
    'Two individuals domiciled in the same U.S. state litigate a state-law contract claim for $100,000. The defendant plans a federal defense. What possible bases for federal jurisdiction should you test?',
    'On these facts, ordinary diversity is missing because the parties share state citizenship. A federal defense generally does not create a federal question on the face of the plaintiff’s well-pleaded complaint. Check for any special statutory grant before concluding.',
    'Change one party’s domicile to another state. Explain how the amount in controversy and the timing of citizenship affect the analysis.',
  ],
  'Limits of review': [
    'Article III standing connects a particular plaintiff to a dispute. Identify a concrete and particularized injury, traceability to the challenged conduct and likely redress by the requested relief.',
    'A plaintiff objects to a distant development and hopes to visit the affected site someday. What evidence would bear on the imminence of the claimed injury?',
    'Specific plans, prior use and a credible account of how the development affects that use would matter. Lujan illustrates why indefinite future intentions can be insufficient. The causal link and the court’s ability to remedy the harm require separate analysis.',
    'Assume a booked visit next month, but the defendant controls only a small part of the project. Which elements still need evidence?',
  ],
  'Standards of review': [
    'The applicable standard helps determine the government’s burden in a constitutional challenge. Under strict scrutiny, identify the asserted compelling interest and examine how narrowly the measure serves it.',
    'A hypothetical court has already selected strict scrutiny. The government identifies a compelling goal. What else must the analysis address?',
    'The government must also defend the fit of the challenged means. Evidence about whom the policy reaches, whom it misses and feasible narrower approaches bears on tailoring. The exact inquiry depends on the constitutional provision and precedent.',
    'Suppose a narrower alternative exists but evidence on its effectiveness is weak. Identify what each side needs to establish.',
  ],
  'Remedial discretion': [
    'A ruling on liability identifies a legal violation. A remedy specifies what must change, who must act and how compliance will be assessed. Implementation choices can affect the practical value of a right.',
    'Compare the constitutional holding in Brown with the implementation problem addressed in Brown II. Which questions would remain for a trial court after liability was settled?',
    'The first decision held state-imposed segregation in public schools unconstitutional. Brown II assigned implementation work to district courts. Plans, timing and supervision remained contested, and the history of delay is important when evaluating the remedy.',
    'Compare a fixed deadline with a schedule of enforceable milestones. Which evidence would reveal progress and which would reveal avoidable delay?',
  ],
}

const catalog = new Map()
for (const [name, , phases] of subjects) {
  const humanistic = ['Philosophy', 'Public law', 'Global history'].includes(name)
  phases.forEach(([phase, , , first, , second], chapter) => {
    for (const topic of [first, second]) {
      const [principle, prompt, check, variation] = cases[topic]
      const steps = ['Explain', humanistic ? 'Analyze' : 'Model', 'Stress-test']
      const applied = applications[topic]
      const legacyTask = prompt + ' ' + (humanistic
        ? 'Use evidence to weigh two competing interpretations.'
        : 'Build a diagram, equation or explicit model. Justify each step.')
      const exercises = [
        {
          task: prompt + ' Explain your reasoning and identify an assumption.',
          check, variation,
        },
        {
          task: applied.task, check: applied.check, variation: standards[topic][2],
          legacy: { task: legacyTask, check, variation },
        },
        {
          task: prompt + ' ' + variation, baseCheck: check,
          check: applied.extension, variation, extension: true,
        },
      ]
      steps.forEach((step, i) => {
        catalog.set(name + '/' + step + ' ' + topic.toLowerCase(), {
          topic, phase, principle, readings: readings[name][chapter], ...exercises[i],
        })
      })
    }
  })
}

export function studyCase(node, field, draft) {
  if (!starterObjective(node, field)) return null
  const study = catalog.get(field.title + '/' + node.title)
  if (!study) return null
  // Before the second case had its own task, tab drafts only stored the answer.
  // Keep that answer paired with its original question and worked reasoning.
  if (study.legacy && (draft?.task === study.legacy.task ||
      (!draft?.task && (draft?.answer || draft?.compared === 'yes')))) {
    return { ...study, ...study.legacy }
  }
  return study
}
