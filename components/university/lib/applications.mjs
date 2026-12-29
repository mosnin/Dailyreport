// Independent application cases and worked examples for the reader only.
// Keep solutions out of curriculum imports and the learner’s signed record.
export const applications = {
  "Mass balance": {
    "task": "A reservoir holds 420,000 m³ on June 1. During June it receives 18,000 m³ per day, releases 15,000 m³ per day and loses 21,000 m³ to evaporation. A survey on July 1 reports 480,000 m³. Reconcile the figures.",
    "check": "Over 30 days the net inflow is 90,000 m³. Subtracting evaporation gives a predicted stock of 489,000 m³. Observed minus predicted storage is −9,000 m³. This residual could come from measurement error or an omitted flow.",
    "extension": "The reading is 4 L below prediction. A leak of 1 L/min over four minutes and a gauge offset of −4 L both fit. Weighing the water independently should show 68 L for the leak or 72 L for the offset, given the same initial volume."
  },
  "Thermostat stability": {
    "task": "A room follows C dT/dt = 2(20 − T) − (T − Tₒ), with C positive. Outdoor temperature Tₒ falls from 8°C to 2°C. Find both equilibria and describe the path between them. Assume the heater stays within its limits.",
    "check": "Equilibrium gives 3T = 40 + Tₒ. The equilibria are 16°C and 14°C. With the new outdoor temperature the deviation T − 14 decays at rate 3/C, so the room cools monotonically. Heater saturation would change the equation.",
    "extension": "Log the heater switch and an independent fast thermometer at several heating rates. Fixed thresholds give roughly the same switch temperatures at each rate. A lag shifts the observed switch temperature farther past the target as the rate increases."
  },
  "Inventory oscillation": {
    "task": "Start with 40 units on the shelf, none on order and a target of 40. A customer buys 12 on Monday. There are no more sales. Orders arrive two mornings later. Compare Monday and Tuesday orders if the store checks only the shelf or also counts orders in transit.",
    "check": "Both rules order 12 on Monday. On Tuesday the shelf still shows 28. The shelf rule orders another 12, while the pipeline rule sees 40 committed units and orders zero. Once both shipments arrive the shelf rule overshoots by 12.",
    "extension": "At steady sales the extra pipeline requirement is daily demand growth times lead time. A rise of 10 per day requires 10 more units in transit at one day and 50 at five. Sharing sales data can reduce duplicate orders, but it cannot deliver the extra stock sooner."
  },
  "Traffic waves": {
    "task": "On one side of a queue boundary a lane carries 1,800 vehicles per hour at 30 vehicles per km. On the other it carries 1,200 per hour at 90 per km. Estimate the boundary speed using conservation of cars. Interpret it.",
    "check": "In the boundary frame, flow minus boundary speed times density must agree on both sides. The speed is (1,200 − 1,800)/(90 − 30) = −10 km/h. The queue tail moves upstream although cars still travel downstream.",
    "extension": "Look for braking and recovery at successively earlier positions on the road after the obstruction has cleared. Successive drivers braking a short time after their leaders supports a response lag. A drop tied to one fixed point would suggest a remaining obstruction."
  },
  "Policy resistance": {
    "task": "A district caps municipal irrigation at 70 units per farm, down from 100. Half the farms replace the entire shortfall with well water. Estimate the change in total withdrawals and explain the difference from the utility’s estimate.",
    "check": "Municipal deliveries fall by 30 per farm. Average well withdrawals rise by 15, so total withdrawals fall from 100 to 85 if there are no other changes. Metering municipal deliveries alone overstates conservation by a factor of two.",
    "extension": "Count trips across all parallel routes per resident before and after the change. Compare with a similar corridor without an upgrade. Stable per-resident totals with offsetting losses elsewhere support diversion. Growth beyond both population and the comparison trend supports new travel."
  },
  "Grid failure": {
    "task": "Two paths from a source to a town carry power in a fixed 3 to 1 split. Each is rated for 60 MW. Can the town draw 100 MW? Find the largest safe draw and what remains if the heavier path trips.",
    "check": "At 100 MW the paths carry 75 and 25 MW. The heavier path reaches 60 MW at 80 MW of total demand. If it trips and the other path can carry all remaining flow, the town is limited to 60 MW. Available generation alone cannot remove the transmission limit.",
    "extension": "With a 2 to 1 split and 80 units demanded, the paths would carry about 53 and 27. The first exceeds 40. Under that split the safe total is 60, even though the two ratings sum to 80. A different dispatch or network model could change the split."
  },
  "Search cost": {
    "task": "A field station stores 255 unsorted records. Preparing a sorted array costs 1,976 comparisons. Compare worst-case costs for successful lookups by linear scan and binary search with random access. How many lookups justify sorting if records never change?",
    "check": "Worst-case linear search takes 255 comparisons per query. Binary search needs at most eight, since 255 = 2⁸ − 1. Sorting saves 247 comparisons per query after setup. Eight queries break even. Nine give the first strict saving. Frequent rebuilding would move that threshold.",
    "extension": "Five comparisons still suffice if you can rewind and count past unwanted records without comparing their keys. Reaching the first middle record already costs 16 reads. On a single forward pass, discarding the earlier records prevents a later search of the left half. A scan may then be preferable."
  },
  "Growth rates": {
    "task": "A routine splits n items into equal halves, solves both halves and spends 3n steps merging them. T(1) = 2 and n is a power of two. Derive an exact count, give a tight growth bound and verify it at n = 8.",
    "check": "The recurrence is T(n) = 2T(n/2) + 3n. Each of log₂ n merging levels costs 3n. The n leaves add 2n, so T(n) = 3n log₂ n + 2n, or Θ(n log n). This gives T(1) = 2 and T(8) = 88, matching T(4) = 32 followed by 64 + 24.",
    "extension": "The threshold solves n² − 40n − 2,000 = 0, with positive root 20 + √2,400 ≈ 68.99. At 68, A takes 4,720 steps against B’s 4,624. At 69 it takes 4,760 against 4,761. A wins from 69 onward if each run pays setup."
  },
  "Queue latency": {
    "task": "A single worker serves in arrival order. Three jobs arrive at 0, 1 and 4 seconds and need 3, 2 and 1 seconds of service. For the interval from 0 to 8 seconds, compute utilization, mean occupancy and each job’s wait. Can you infer a steady rate?",
    "check": "Service runs from 0 to 3, 3 to 5 and 5 to 6. Waits are 0, 2 and 1 seconds. The worker is busy 6/8 of the time. Total time in the system is 3 + 4 + 2 = 9 job-seconds, giving mean occupancy 9/8. Three jobs followed by idle time give little evidence of a stable long-run pattern.",
    "extension": "If 240 jobs arrive per minute and capacity is 120, a lossless queue gains about 120 jobs each minute. Backlog and waiting times that keep growing across many intervals invalidate the previous steady-state estimate. If excess requests are rejected, count admissions separately."
  },
  "Cache locality": {
    "task": "An empty, fully associative cache holds two 16-byte lines and evicts the least recently used line. Read byte addresses 0, 4, 16, 0, 32, 16, 36 in order. Which accesses miss? Identify one instance each of spatial and temporal reuse.",
    "check": "The line trace is 0, 0, 1, 0, 2, 1, 2. Misses occur on reads 1, 3, 5 and 6. Revisiting address 0 makes line 1 the first victim. Address 4 benefits from proximity to 0. The second read of 0 reuses the same address.",
    "extension": "The array occupies bytes 4 through 259, crossing five lines. In a direct-mapped cache, alternating between rows separated by the cache capacity can evict the previous row at every step. Consecutive reads within one row use its line before eviction. Two ways can hold both conflicting lines."
  },
  "Consistency tradeoffs": {
    "task": "Replicas A and B start with a draft titled Red. Ana renames it Blue at A and receives success before opening it at B. B still says Red. Ben reads Red at B too. A’s update arrives later. Evaluate linearizability and read-your-writes for each client.",
    "check": "Both reads follow the completed rename, so Red violates linearizability for either read if there are no intervening writes. Ana’s read also violates read-your-writes. Ben made no write, so his observation alone does not violate that weaker guarantee. Later delivery cannot repair the earlier observations.",
    "extension": "Browsing can return a count with its last update time, accepting a risk of stale availability. A reservation can require a conditional update at an authoritative service with a quorum. A disconnected replica must then defer or decline confirmation. This costs availability but prevents two successful claims on the same seat."
  },
  "Leader failure": {
    "task": "A three-replica log commits a current-term entry when a majority stores it durably. Leader A and follower B store entry 9. C has only entries through 8. A fails before replying to the client. Which entries must a safe new leader retain, and what should a retry do?",
    "check": "A and B form a majority, so 9 meets the given commit rule even if B has yet to learn that fact. A safe election must preserve 9. With A down, B can bring C up to date. A client timeout leaves the outcome unknown. A retry with the same operation identifier can return the stored result without applying the change twice.",
    "extension": "A storage service can persist the highest authorized leadership term it has accepted and reject requests carrying an older term. The new leader must establish that authority at the resource before serving writes. Reconnection alone gives the old leader no rights. If current authority cannot be established, writes may need to wait."
  },
  "Basis changes": {
    "task": "Let B = ((1, 2), (2, 1)) and C = ((1, 0), (1, 1)). Build the matrix that maps B coordinates to C coordinates. A vector has B coordinates (3, −1). Find its C coordinates and verify the result in standard coordinates.",
    "check": "The C coordinates of (x, y) are (x − y, y). Applying this to B gives columns (−1, 2) and (1, 1). Multiplying by (3, −1) gives (−4, 5). In standard coordinates, −4(1, 0) + 5(1, 1) = (1, 5), also equal to 3(1, 2) − (2, 1).",
    "extension": "Both vectors now lie on y = x. Any point (t, t) has infinitely many coordinate pairs with a + 2b = t. For instance, (2, 2) has pairs (2, 0) and (0, 1). If the second direction were (2, 2 + ε), then b = (y − x)/ε, amplifying small errors as ε approaches zero."
  },
  "Eigenvectors": {
    "task": "A map takes (x, y) to (0.75x + 0.25y, 0.25x + 0.75y). Find the image of (10, 2) after n steps using the sum and difference directions. What does the sequence approach?",
    "check": "The map fixes (1, 1) and halves (1, −1). The start is 6(1, 1) + 4(1, −1), so step n gives (6 + 4/2ⁿ, 6 − 4/2ⁿ). The first step is (8, 4) and the limit is (6, 6). This argument uses two independent directions. A shear such as (x + y, y) has only one eigenvector direction.",
    "extension": "Applying the map twice gives (9x, y). Both axes are invariant with positive factors 9 and 1. Only vectors on the vertical axis are fixed. A vector with both components nonzero cannot be multiplied by a single factor that achieves both changes."
  },
  "Local linearity": {
    "task": "A cube has side length 10 cm. Use a tangent estimate for the volume after the side grows to 10.2 cm. Bound the absolute error using the second derivative of V(s) = s³, then check the exact change.",
    "check": "The slope is 3(10)² = 300 cm², giving a change of 60 cm³ and a predicted volume of 1,060 cm³. On [10, 10.2], |V″| ≤ 61.2 cm. The error is at most 61.2(0.2)²/2 = 1.224 cm³. The exact increase is 61.208 cm³, so the estimate is low by 1.208 cm³.",
    "extension": "At zero the quotient |h|/h equals 1 from the right and −1 from the left. Any one linear estimate misses by a fixed fraction of |h| on at least one side, even as h shrinks. The function is continuous there but has no two-sided derivative."
  },
  "Accumulated change": {
    "task": "Water flows into a tank at 2, 6 and 4 L/min at minutes 0, 2 and 7. Estimate the volume added by joining successive readings with straight lines. Construct another continuous flow history with the same readings but a different volume.",
    "check": "Trapezoids give 2(2 + 6)/2 + 5(6 + 4)/2 = 33 L. Adding a triangular rise of height 2 L/min centered at minute 4.5 with base from 2 to 7 leaves the readings unchanged but adds 5 L. A bound on the rate of change of flow would constrain such excursions.",
    "extension": "The initial gain falls from a rectangle of area 12 units to a triangle of area 3 × 4/2 = 6 units. The last five hours still remove 10. Net change is −4 and the final balance is 16. A reading halfway through the first interval would show 2 instead of 4 units per hour."
  },
  "Bayesian updates": {
    "task": "One in five museum visitors is a member. Members take a map 60% of the time and other visitors take one 15% of the time. Use odds and a table of 1,000 visitors to estimate membership given a map. A second record copies the same map transaction. Should it change the estimate?",
    "check": "Prior odds are 1 to 4. The likelihood ratio is 0.60/0.15 = 4, so the updated odds are 1 to 1. Of 200 members, 120 take maps. Of 800 others, 120 do too. The probability is 120/240 = 1/2. A duplicate record adds no evidence once the first transaction is known.",
    "extension": "With 200 late and 800 punctual parcels, the flags include 160 late and 80 punctual parcels. The late share rises from 80/170 to 160/240, or two thirds. More parcels now come from the group with the higher flagging rate."
  },
  "Sampling error": {
    "task": "A simple random sample of 225 commuters from a large city has a mean trip of 38 minutes and a sample standard deviation of 15 minutes. Construct an approximate 95% interval for the population mean. What changes if only commuters using a transit app can respond?",
    "check": "The estimated standard error is 15/√225 = 1 minute. A large-sample normal interval is 38 ± 1.96, about 36 to 40 minutes. Across repeated random samples, intervals formed this way should cover the true mean about 95% of the time. An app-only sample may exclude whole groups, a bias the margin does not quantify.",
    "extension": "Students in the same classroom share a teacher and schedule. Positive within-class correlation raises the variance of the mean relative to 400 independent observations. Sampling more classrooms with fewer students in each can improve precision. Four classes alone give little information about variation between classrooms."
  },
  "Threshold response": {
    "task": "In a teaching model, four peaks reach −53, −52, −54 and −56 mV at 0, 2, 6 and 10 ms. Responses occur only at 0 and 6 ms. Compare a fixed −55 mV threshold with a rule that ignores peaks for 4 ms after each response. Count a peak exactly at the end of the interval as eligible.",
    "check": "The fixed rule predicts responses at 0, 2 and 6 ms. The second rule excludes 2 ms after the first response. The 6 ms peak is eligible and the 10 ms peak is below threshold. A recovery interval longer than 2 and at most 6 ms fits these observations. The data do not uniquely determine 4 ms.",
    "extension": "The required shift is 15 mV. A delayed 7 mV input must arrive while at least 8 mV of the first 9 mV remains. The delay, decay of the earlier response and any opposing input matter. The simple rule also assumes that the threshold stays fixed."
  },
  "Temporal summation": {
    "task": "A model adds 4 mV at each input and halves the remaining response every 10 ms. Compare the final peak for inputs at 0, 10 and 20 ms with inputs at 0, 20 and 40 ms. What if a −3 mV contribution coincides with the last input in the faster schedule?",
    "check": "The faster schedule gives peaks 4, 6 and 7 mV above baseline. The slower one retains a quarter across each interval, giving 4, 5 and 5.25 mV. A −3 mV shift lowers the final fast peak to 4 mV under linear addition. If the opposing input also changes the decay rate, isolated responses no longer add in this way.",
    "extension": "After two halvings, 1.5 mV remains, giving 7.5 mV with the second input. Compare the immediate shift with the fraction remaining at matched delays. A smaller input reduces the starting shift. Faster decay reduces the retained fraction even at the same starting shift."
  },
  "Recall interference": {
    "task": "Students learn list A, then list B. They recall 12 of 20 words from A and 14 from B. Matched groups doing equally long unrelated activities instead of learning the other list recall 17 from A and 16 from B. Some responses are words from the wrong list. Interpret the two differences.",
    "check": "A falls by five after B, consistent with retroactive interference. B falls by two after A, consistent with proactive interference. Intrusions from the competing list strengthen a retrieval account. The unrelated activities help control elapsed time and fatigue, but unequal initial learning or differences between groups could still matter.",
    "extension": "Have participants report the new code aloud or enter it on a familiar keypad, balancing order and time since practice. Accurate speech with old-code entries on the keypad suggests a learned movement. Old-code errors in both modes are compatible with verbal competition too. A rearranged keypad can help test that interpretation."
  },
  "Prediction errors": {
    "task": "A learner predicts 2 points, receives 10 and next predicts 6. After receiving 10 again the prediction becomes 8. Fit a constant rate in new = old + rate × (outcome − old). Predict the next estimate after a zero. What would a learner who missed that feedback predict?",
    "check": "The first rise is 4 on an error of 8, implying a rate of 1/2. The next rise of 2 on an error of 4 agrees. A zero then predicts 4. Missing the feedback entirely could leave the estimate at 8. A separate trial where the learner reports the feedback before predicting can help separate inattention from a lower rate.",
    "extension": "The first update produces 7. A zero gives an error of −7. At 0.25 the new estimate is 5.25. At a loss rate of 0.5 it is 3.5. A stronger response to this loss fits the second rule, but attention to unusually bad outcomes could also change the observed update."
  },
  "Task switching": {
    "task": "At short preparation times, median responses for single-task, mixed repeat and mixed switch trials are 420, 460 and 540 ms. At long preparation times they are 410, 440 and 470 ms. Errors on repeat and switch trials are 4% and 6% at short times and 4% each at long times. What changes?",
    "check": "Mixing costs are 40 and 30 ms. Switching costs are 80 and 30 ms. Longer preparation is associated with a smaller switching cost and a drop in the extra errors from two percentage points to zero. The faster switch responses did not come at an observed loss of accuracy. Causal claims require comparable trials.",
    "extension": "Cross short and long preparation with both switch and repeat trials. Vary cues even on some repeats, balance practice order and compare switch with repeat at the same preparation time and cue-change status. A persistent difference at similar accuracy would support a switching account."
  },
  "Sensory integration": {
    "task": "Two independent, unbiased estimates of a position are 12 cm and 2 cm with standard deviations of 2 cm and 4 cm. Compute an inverse-variance weighted estimate. A different rule picks only one cue on each trial. Could its mean match? What else would you plot?",
    "check": "The inverse variances are 1/4 and 1/16. Normalizing gives weights 0.8 and 0.2, so the estimate is 10 cm if the cues share a source. Selecting the first cue 80% of the time can give the same mean. Plot individual responses. Selection can cluster them closer to the two original positions, especially when noise is small.",
    "extension": "A single weighted location may fall where neither object is. Separate judgments can be more appropriate when the sound and image move independently. Synchronized motion or a common onset would be evidence for a shared source and could make integration more plausible."
  },
  "Opportunity cost": {
    "task": "A tutor has three free hours. A workshop takes all three and pays $130. Private sessions pay $50 per hour, but only two students are available. Unused hours can go to editing at $20 per hour. What does accepting the workshop cost in forgone income? What changes if a third student books?",
    "check": "With two students the best alternative earns $100 plus $20 editing. The workshop’s opportunity cost is $120, leaving a $10 advantage. A third student raises forgone income to $150 and makes the workshop $20 worse. This assumes the commitments are mutually exclusive and preparation costs are equal.",
    "extension": "Working now gives $60 in wages plus $15 from selling the ticket. Attending must be worth more than $75 to win, with a tie at $75. The original $20 remains paid either way. Only a holder who can actually resell the ticket gains the new alternative."
  },
  "Price elasticity": {
    "task": "At $20 per admission a gallery sells 1,000 tickets a week. Local demand elasticity is estimated at −1.5. Forecast weekly sales and revenue after a 2% price increase. Compare a first-order revenue estimate with multiplying the predicted price and quantity.",
    "check": "Quantity falls about 3% to 970 and price rises to $20.40. Adding the percentage changes gives about a 1% revenue decline to $19,800. The product gives $19,788. The $12 gap comes from the interaction of the changes. The quantity estimate is itself approximate and assumes other conditions stay comparable.",
    "extension": "Compare sales changes at similar outlets facing the same promotion where only some raised prices. A difference in those changes can help if sales would otherwise have moved in parallel and customers did not simply switch outlets. The promotion might account for some of the observed fall."
  },
  "Market clearing": {
    "task": "Demand is 120 − 2p and supply is initially 3p. Higher costs reduce supply to 3p − 15. Find both market outcomes. After the shock, a ceiling of 25 applies. If scarce units reach the highest-value buyers, what revenue shifts to those buyers on units still sold?",
    "check": "Initially 120 = 5p gives p = 24 and 72 units. Afterward 135 = 5p gives p = 27 and 66 units. At 25 buyers want 70 and sellers offer 60. On the 60 sales the $2 reduction transfers $120 from sellers to buyers. Six beneficial trades disappear. A lottery could create further losses if high-value buyers miss out.",
    "extension": "Record the price, waiting and travel time, forgone earnings or other uses of that time, and any fees. Repeated failed visits can raise the expected cost of success. A queue favors people who can wait cheaply. A lottery may reduce waiting while allocating some units to buyers with lower willingness to pay."
  },
  "Adverse selection": {
    "task": "A warranty market has 80 low-risk buyers with expected claims of $30 and 20 high-risk buyers with expected claims of $130. Their maximum premiums are $45 and $145. Without administrative costs, could a single break-even price for the full pool survive voluntary enrollment?",
    "check": "Full enrollment would cost (80 × 30 + 20 × 130)/100 = $50 per person. Low-risk buyers would leave at $50. With only high-risk buyers, the break-even premium rises to $130, still within their limit. This conclusion assumes each group knows its risk and buyers can opt out.",
    "extension": "A certified item selling for $100 leaves $90 after inspection, above the $85 minimum. The inspection must establish relevant quality credibly enough to justify that price. If poor items could obtain the same certificate at the same cost, their sellers would have an incentive to imitate and the premium could collapse."
  },
  "Carbon pricing": {
    "task": "Two plants can each cut two tonnes. Their successive costs are $10 and $20 at A and $35 and $60 at B. Compare a $25 emissions charge with a rule requiring each plant to cut one tonne. What information would you need to assess the effect on low-income households?",
    "check": "A cuts twice and B pays the charge on remaining emissions. Two cuts cost $30 in resources. Equal cuts cost $10 + $35 = $45 for the same total reduction. Charge payments are transfers if the revenue stays within the population considered. Household effects depend on price changes, consumption, income and who receives any rebate.",
    "extension": "If each additional tonne has a one-half chance of being charged $30, avoiding it saves an expected $15, below the $18 reduction cost for a risk-neutral firm. A fixed omission that leaves the next tonne fully measured could instead preserve the $30 incentive. Independent estimates can reveal unrecorded emissions or shifts elsewhere."
  },
  "Free riding": {
    "task": "Three households each gain $8 each month from shared lighting that costs $15. One payment of $15 would cover everyone. Compare unilateral payment with a $5 contribution each. If a household can skip one payment while others cover it, how large must its expected future loss be to deter that choice?",
    "check": "One payer loses $7 while total surplus is $24 − $15 = $9. Equal contributions leave each household $3 ahead. Skipping once while keeping the light saves $5. A discounted expected future loss of at least $5 removes that immediate gain. Unreliable monitoring lowers the expected consequence of skipping.",
    "extension": "Total benefit becomes $29. One feasible split is $8, $8, $7 and $1, leaving every neighbor better off if provision depends on all payments. The shares require enough information about relative valuations and a way to verify contributions before the repair. A voluntary promise after completion invites free riding."
  },
  "Free body diagrams": {
    "task": "A 5 kg box rests on the smooth floor of a train. A horizontal rope pulls it forward with 15 N while the train accelerates forward at 2 m/s². Draw the forces and find the box’s acceleration relative to the ground and to the train. Assume the train does not rotate.",
    "check": "Weight and the normal reaction cancel vertically. The rope gives a ground-frame acceleration of 15/5 = 3 m/s² forward. Relative to the train the acceleration is 3 − 2 = 1 m/s² forward. In the train frame adding an inertial force of 10 N backward gives the same relative result.",
    "extension": "At an angle θ below horizontal, the push contributes 14 cos θ forward and 14 sin θ downward. With no vertical acceleration the normal reaction is 4g + 14 sin θ. For kinetic coefficient μ the forward acceleration is [14 cos θ − μ(4g + 14 sin θ)]/4 while sliding right. Less forward force and greater friction both reduce it."
  },
  "Elastic collisions": {
    "task": "A 2 kg cart moving right at 3 m/s catches a 1 kg cart moving right at 1 m/s. Predict the velocities after a one-dimensional elastic collision. A sensor reports 1.7 and 3.6 m/s, each within 0.1 m/s. Are these readings consistent with your prediction?",
    "check": "Momentum gives 2v₁ + v₂ = 7 and reversal of relative speed gives v₂ − v₁ = 2. Thus v₁ = 5/3 and v₂ = 11/3 m/s. Momentum remains 7 kg m/s and kinetic energy is 9.5 J both times. Each prediction falls inside its measurement interval, so these readings are consistent with elasticity.",
    "extension": "For cart mass m, momentum conservation gives 3m = 2mv and v = 1.5 m/s. In SI units kinetic energy falls from 4.5m to 2.25m joules. Half the initial kinetic energy becomes other forms of energy in the carts and surroundings. Latching prevents the separating motion of an elastic collision."
  },
  "Heat transfer": {
    "task": "A warm object has heat capacity 900 J/K and loses heat to a 20°C room at 5 W for each kelvin above room temperature. It starts at 80°C. Predict the temperature after one time constant. What observation would challenge the model?",
    "check": "With uniform temperature, 900 dT/dt = −5(T − 20). The time constant is 900/5 = 180 seconds, when the initial 60 K excess has fallen to 60/e. The predicted temperature is about 42.1°C. A persistent difference between surface and core readings would undermine the one-temperature assumption.",
    "extension": "The original wall has resistance 10/80 = 0.125 K/W. Doubling thickness gives 0.25 K/W. With 20 K across the new wall and gap, the rate is 20/(0.25 + Rgap) W, below 80 W for positive added resistance. Air motion or radiation across the gap may add parallel paths."
  },
  "Engine efficiency": {
    "task": "A cyclic engine draws 600 J from a 500 K reservoir and rejects 420 J to one at 300 K. A leak transfers a further 60 J directly from hot to cold each cycle. Find the useful work, overall efficiency and entropy change of both reservoirs together. Compare with the reversible bound.",
    "check": "The engine delivers 180 J. Total withdrawal is 660 J and total rejection is 480 J, so efficiency is 180/660 ≈ 27.3%, below 1 − 300/500 = 40%. The reservoirs gain 480/300 − 660/500 = 0.28 J/K together. The leak adds 0.08 J/K and no work.",
    "extension": "At 420 K the reversible limit falls to 1 − 420/600 = 30%. The proposed flows still imply 36%, which exceeds that bound. For 500 J in, work can be at most 150 J, so at least 350 J must be rejected to the cold reservoir in this two-reservoir cycle."
  },
  "Field superposition": {
    "task": "Place charges +q and +4q on a line at x = 0 and x = 6 m. Locate the point between them where the net field vanishes. Then shift the second charge to x = 6.3 m. Predict the shift of the cancellation point and the force there on a small negative test charge.",
    "check": "Between the charges the fields oppose. Setting 1/x² = 4/(6 − x)² gives 6 − x = 2x and x = 2 m. The point stays one third of the separation from +q, so it moves to 2.1 m. The force there is zero for either sign of a test charge if it does not disturb the sources.",
    "extension": "Both fields now point to the right at the midpoint, away from the positive charge and toward the negative one. At common distance r their total magnitude is 2kq/r². The potentials kq/r and −kq/r cancel. Zero potential at that point still permits a nonzero spatial slope."
  },
  "Flux changes": {
    "task": "A rectangular loop in the page has a right edge 0.20 m long sliding right at 3 m/s along rails. A uniform field of 0.50 T points into the page. Find the induced voltage and the current direction for a closed circuit. Check using the magnetic force on charges in the moving edge.",
    "check": "With outward normal positive, flux changes at −0.50 × 0.20 × 3 = −0.30 Wb/s. The induced voltage is +0.30 V in the counterclockwise direction, opposing the increasing inward flux. A positive charge moving right in the inward field feels an upward force along the right edge, consistent with that direction.",
    "extension": "Flux is BA cos θ, with θ measured from the field to the loop’s normal. The projected area vanishes when the normal is perpendicular to the field. At constant angular speed through that orientation the rate of change can be largest, so the induced voltage can peak as the flux passes through zero."
  },
  "Validity": {
    "task": "Every tutor recommended a book. Therefore there is a book every tutor recommended. Test the inference with two tutors. Give a reading of the first sentence that would make the inference valid and explain how to express it unambiguously.",
    "check": "On the usual reading, each tutor has at least one recommendation, and the book can vary. One tutor can recommend only a history and the other only a novel. A shared book does not follow. The stronger reading puts the book first in scope. “There was one particular book that every tutor recommended” makes the common choice explicit.",
    "extension": "If all archives are catalogued and all catalogued collections are public, then every archive is public. There might still be no archives. The further premise that at least one archive exists supplies the witness needed for “some archives are public.”"
  },
  "Counterexamples": {
    "task": "A committee says that whenever everyone has the same right to speak, everyone has an equal opportunity to influence the decision. Construct a counterexample. Revise the claim and test it on another meeting.",
    "check": "A chair can grant equal speaking time after the deciding votes have already been secured by a group with exclusive access to the draft. Equal formal rights survive while influence differs. Requiring timely access to the draft helps. A second meeting held without interpretation still disadvantages some participants, so the revised condition may remain insufficient.",
    "extension": "If the original act causes losses larger than the gain, the revision excludes it. A stronger test is publishing a private letter without consent where many readers gain a little and the owner loses less in total. Whether this remains wrong turns on the disputed claim that privacy can constrain aggregate benefit."
  },
  "Reliable testimony": {
    "task": "Two accounts say a bridge closed before the parade. A reporter saw barriers but got the time from a radio bulletin. A shopkeeper saw the parade start and heard the same bulletin about the closure. Which parts are independently supported? What could settle the order?",
    "check": "The reporter directly supports the presence of barriers and the shopkeeper the start of the parade. Neither independently fixes the closure time from what they saw. The bulletin supplies a shared premise about the order. Independently timed footage showing the closure and parade, with the clock checked, would bear more directly on that sequence.",
    "extension": "A verified image can support the existence of the depicted scene and any details visible in it, assuming the location is established. Without a date it gives little reason to place the event on the claimed day. An independently dated view of the same scene or a reliable contemporaneous record could supply that link."
  },
  "Defeaters": {
    "task": "A guide says a trail is open because the sign is green. A visitor reports a closure, and a ranger says the sign is disconnected. Later the visitor realizes the closure concerned another trail. Reconstruct the argument after that correction. What would restore confidence?",
    "check": "The guide relies on a link between green and current access. The visitor’s report challenged the conclusion directly, but its correction removes that challenge. The disconnected sign still undermines the link. A current notice from the responsible ranger could support access independently. Removing one objection alone does not restore the original warrant.",
    "extension": "A delay weakens the inference from the broadcast reading to the exact current time. If the signal showed 12:20 on the same day and was merely late, it may still rule out noon. The stopped clock remains unreliable either way. The reading on its face survives as an observation, with its evidential value in question."
  },
  "Welfare tradeoffs": {
    "task": "Two residents start with welfare levels of 10 and 40. Plan X adds 3 and 12 respectively. Plan Y adds 8 and 3. Rank the plans by total gain and again counting a gain to the initially worse-off resident twice. What objection could someone raise to the second rule?",
    "check": "Total gains are 15 for X and 11 for Y. With double weight on the first resident, X scores 18 and Y scores 19. Priority changes the choice. The factor of two requires justification, and the rule assumes comparable units and stable weights over the relevant range. One could also ask how close either person is to a minimum standard.",
    "extension": "With initial levels 0 and 20, A leaves 9 and 16 while B leaves 2 and 22. Maximizing the lower final level now favors A, reversing the smaller-change ranking. If both start at 10, A leaves 19 and 6 while B leaves 12 and 12. The same final-level rule then favors B."
  },
  "Conflicting duties": {
    "task": "You promised to help a friend move before a rental van is due back. A neighbor using a wheelchair is stranded because the only accessible lift has failed. Your help can arrange a safe route in 15 minutes, but the van will incur a fee. Give a rule and test it with the relationships reversed.",
    "check": "One defensible rule gives priority to an immediate serious risk that no available substitute can address over a financial loss that can be repaired. Check what assistance the neighbor wants, arrange it, alert the mover and offer to cover the fee. Swapping friend and neighbor leaves that rationale intact if the risks and alternatives remain equal.",
    "extension": "If the adult is capable, the child is safe and no extra help is needed, keeping the promise can again take priority. If assistance is incomplete or departure creates a serious risk, the duty to help may persist. Checking the handoff and notifying the meeting organizer can reduce the conflict."
  },
  "Ice albedo feedback": {
    "task": "Over a 1,000 km² region, 100 km² of ice with albedo 0.65 gives way to water with albedo 0.10. Incoming sunlight at the surface averages 160 W/m² over the interval. Estimate the extra absorbed power and its regional mean. What if clouds halve surface sunlight?",
    "check": "Absorption increases by 160 × (0.65 − 0.10) = 88 W/m² on the changed area. That area is 100 million m², so the gain is 8.8 billion watts, or 8.8 W/m² across the region. Halving surface sunlight halves both estimates if albedos are fixed. The result covers shortwave absorption only.",
    "extension": "With no incoming sunlight, a change of albedo has no direct shortwave effect during polar night. Infrared exchange, turbulent heat loss and ocean heat transport can continue. Seasonal measurements of ice extent, surface reflectivity and incoming sunlight under changing cloud cover help estimate the annual effect."
  },
  "Energy storage": {
    "task": "A 2 km² lake mixes uniformly to 5 m and warms by 0.4 K. Use density 1,000 kg/m³ and specific heat 4,200 J/(kg K). Estimate the energy gain. If the same gain were distributed over 20 m, what warming would you expect?",
    "check": "The volume is 2,000,000 × 5 = 10 million m³ and the mass is 10 billion kg. The heat gain is 10¹⁰ × 4,200 × 0.4 = 1.68 × 10¹³ J. Four times the mixed mass would warm by 0.1 K for the same gain. Holding the warming fixed instead would require four times the energy.",
    "extension": "Mixing spreads the upper layer’s heat over more mass. Equal masses at 18°C and 10°C would mix to about 14°C without an external loss. The surface cools by 4 K as the lower layer warms by 4 K. A full-depth profile can distinguish redistribution from cooling throughout the column."
  },
  "Delta sediment budgets": {
    "task": "A delta receives 8 million tonnes a year and loses 5 million offshore. Assume the retained sediment spreads over 500 km² at a bulk density of 1.5 tonnes/m³. Ground subsidence is 6 mm per year. A survey finds the surface falling 2 mm per year in a fixed frame. Do the records agree?",
    "check": "The retained 3 million tonnes occupy 2 million m³. Dividing by 500 million m² gives 0.004 m, or 4 mm of deposition per year. Subtracting 6 mm of subsidence predicts a 2 mm decline, consistent with the survey. Uneven deposition or changing density could yield very different local changes.",
    "extension": "Compare repeated elevation surveys with independent ground-motion records, shallow compaction measurements, sediment thickness and river and coastal transport records. Persistent reductions in river loads point toward upstream retention. Abrupt losses aligned with storms favor episodic erosion. A regional mass gain may coexist with local retreat."
  },
  "Relative sea level": {
    "task": "Over the same decade a satellite estimates a sea-surface trend of +4 mm/year near a harbor. The tide gauge reads +7 mm/year. A land receiver gives a plausible vertical trend between −4 and −2 mm/year. Are the records consistent? A quay has 150 mm of clearance above mean water. Project that clearance after 20 years at both rates.",
    "check": "The implied local rise is 4 − (−2) to 4 − (−4), or 6 to 8 mm/year, which includes 7. Over 20 years the change is 120 to 160 mm. The quay would stand 30 mm above mean water or 10 mm below it at the two bounds. Tides and surges are additional risks.",
    "extension": "If sea level rises 3 mm/year at both sites, uplift of 2 mm/year gives a local rise of 1 at the second gauge. Alternatively, if both sites sink 2 mm/year, the second site needs a sea-surface trend of −1 mm/year. Compare independent land receivers and local ocean observations over matching periods."
  },
  "Reservoir yield": {
    "task": "A reservoir starts with 18 units and must retain at least 6 after every year. Annual inflows are 3, 1 and 20 units, credited before withdrawals. Ignore losses and capacity limits. Find the largest constant annual release over these years. Repeat with inflows of 20, 1 and 3.",
    "check": "Cumulative constraints permit releases of at most 15 after year one, 8 per year after two and 12 per year after three. The minimum is 8, giving closing stocks of 13, 6 and 18. In the new order the limits are 32, 16.5 and 12, so 12 is feasible. The identical total supports a different reliable schedule.",
    "extension": "After the first release 4 units remain. Month two brings no inflow, so the promised 6 cannot be delivered in full. The deficit is 2 units. The last month’s 12 units arrive too late to satisfy the earlier promise without borrowing or another source."
  },
  "Adaptation thresholds": {
    "task": "In 2028 a town expects a water supply limit in either 2035 or 2045. Construction takes five years after two years of planning. Compare starting everything now with planning now and starting construction when a forecast first places the limit five years away. Forecasts reach the town one year late.",
    "check": "Starting now finishes in 2035, just in time for the early path and ten years ahead on the late path. With a one-year reporting delay, a five-year warning arrives with four years left, so construction would finish a year late on either path. A six-year warning could preserve the option to defer construction if planning remains valid.",
    "extension": "An eight-year lead time puts the early deadline in 2028. Begin preparatory work by then if 2036 remains plausible. With annual reporting a year late, use a forecast warning at least nine years before crossing or a fixed decision date, whichever comes first. Securing an option on a site can preserve choices without committing to the full build."
  },
  "Witness reliability": {
    "task": "In an imagined dock strike a merchant’s circular claims that no cargo moved on Monday. A porter’s letter describes unloading two barges at dawn. An independent toll register records two barges entering the harbor before sunrise. What does the third source establish, and what remains contested?",
    "check": "The register supports the presence and timing of two barges. Entry does not establish unloading. The porter may have seen work outside the merchant’s premises, or the circular may use “cargo” to mean goods cleared through customs. A dock receipt naming the goods, place and time would test the narrower claim.",
    "extension": "If both accounts derive their ship counts from the same circular, agreement adds little independent confirmation. Different descriptions may reflect how each writer interpreted that document. Firsthand details, the original circular’s scope and a separately kept pilot’s log could still distinguish the competing readings."
  },
  "Archival gaps": {
    "task": "In a fictional town a guild roll lists 80 weavers, 60 in workshops and 20 at home. A household count for the same year finds 50 home weavers, including all 20 on the roll. If workshop coverage is complete, estimate the roll’s coverage of home workers. How many additional home workers would overturn a workshop majority?",
    "check": "Among known home workers the roll covers 20/50 = 40%. The combined count gives 60 workshop and 50 home workers. Eleven more distinct home workers would make them the majority. Unvisited dwellings, contract lists and evidence about people who worked in both settings could constrain this estimate.",
    "extension": "Look for inspections, penalties, registration receipts and independent contracts naming known subcontractors. Check page sequences and retention rules for missing years or districts. A series that captured nearly all known contractors and survived intact makes omissions stronger evidence. The written rule alone cannot establish full coverage."
  },
  "Port connectivity": {
    "task": "A fictional departures book records 20 voyages A–B, 12 B–C and one C–D. An arrivals book confirms that same C–D voyage and adds 15 D–E and 9 E–F. Treat links as undirected for the year. Which is busiest? Which single link separates the network into the two largest equal groups when removed?",
    "check": "The matched voyage counts once. A–B is busiest with 20 voyages. Removing C–D separates A, B, C from D, E, F. Other links in this chain also disconnect it, but none splits it into two groups of three. This result assumes the registers capture all relevant crossings and says little about cargo capacity.",
    "extension": "If A–F runs only in summer, the annual network has an alternative across the two groups. Removing C–D would no longer disconnect it. In winter C–D remains essential if no other crossing operates. A newly catalogued log changes what we can document without establishing when the route first ran."
  },
  "Trade volumes": {
    "task": "A fictional exporter lists 100 bales of 40 kg in December at 2 currency units per kg. The matching January entry lists 95 bales of 40 kg at a landed price of 2.5 per kg, including freight and duty. Compare mass and reported value. What would help explain the difference?",
    "check": "The exporter records 4,000 kg worth 8,000. The importer records 3,800 kg worth 9,500. At the export price the arriving goods would be worth 7,600. The difference of 1,900 on the arriving cargo reflects valuation conventions. Check the manifest, losses, exemptions and subsequent arrivals before attributing the 200 kg gap to any one cause.",
    "extension": "Seek measured weights per chest by year, prices per common weight and independent manifests that include exempt or unrecorded cargo. Larger chests could mean a greater mass at the same chest count. If the share taxed also changed, even the direction of total trade growth may remain uncertain."
  },
  "Coal prices": {
    "task": "Two mills in a hypothetical district can produce the same cloth each week. Hand production costs 120 units. A powered method costs 60 for labor, 20 for machinery and four tonnes of coal. Delivered coal falls from 12 to 8 units per tonne. Which method is cheaper in each period? Why might adoption still lag?",
    "check": "Powered cost falls from 80 + 48 = 128 to 80 + 32 = 112. It beats hand production below 10 per tonne if output quality and weekly costs are comparable. Upfront finance, uncertain utilization or a shortage of trained workers could delay adoption. Loan records in a low-price district with slow uptake would help test those explanations.",
    "extension": "Compare factory entries and delivered prices before and after opening with similar districts that lacked the new connection. Examine earlier growth and whether canal planners selected an already expanding town. A price decline followed by a change in factory entry relative to similar trends would strengthen the transport explanation."
  },
  "Labor markets": {
    "task": "A fictional household has one paid worker earning 6 units for 240 days in one year and 8 for 180 days in another. A monthly basket costs 80 then 90 units. Compare annual purchasing power. How many paid days at the new rate would buy the original number of baskets?",
    "check": "Annual earnings are 1,440 in both years. Purchasing power falls from 18 monthly baskets to 16. Buying 18 at 90 requires 1,620 units, or 202.5 days at 8. With whole days the worker needs 203. Other earnings, household size and time available for unpaid work could change the welfare comparison.",
    "extension": "Match rural households by period and size. Compare local basket prices, workdays, earnings of all members and produce consumed at home. If rural households face different price changes or replace purchased food with home production, the port-city series may describe their living standards poorly."
  },
  "Delegation limits": {
    "task": "One statute authorizes a commission to set any shipping fees it prefers. A second limits fees to reasonable estimates of the cost of inspecting incoming cargo. Assume no other statutory guidance. Compare them under Whitman v. American Trucking Associations. What discretion remains under the second?",
    "check": "The test asks whether Congress supplied an intelligible principle. The second law identifies a service and a cost measure against which a fee can be checked. It leaves choices about estimating costs and allocating overhead. The first law is more vulnerable because it offers no comparable criterion. A defender could point to its narrow subject, but the stipulated absence of other guidance weakens that argument.",
    "extension": "Whitman locates the limiting principle in the legislation. An agency cannot cure a lack of congressional guidance simply by choosing one of many possible constraints for itself. A rule may implement a standard already present in the statute. The issue is whether Congress supplied that standard to begin with."
  },
  "Executive authority": {
    "task": "During a transport emergency the President orders federal control of private depots. Assume first that Congress authorized precisely this step, then that it enacted no relevant measure, then that it prohibited federal control. Apply Justice Jackson’s Youngstown framework. Which part of your analysis is drawn from a concurrence?",
    "check": "Authorization places the action in category one, where presidential authority includes what Congress can validly delegate. Silence may put it in the zone of twilight, requiring analysis of independent power and practice. A prohibition puts it at its lowest ebb, where the President must show power beyond Congress’s control. The three categories come from Jackson’s concurrence. The Court held the steel seizure before it unauthorized.",
    "extension": "Look at the enacted statute’s alternative procedures, any express exclusions, the history of the proposal and practice under similar laws. A detailed remedy deliberately used in place of seizure supports opposition. Omission alone can reflect many things. If opposition is established, the claim needs an executive power Congress cannot restrict in that setting."
  },
  "Subject matter jurisdiction": {
    "task": "A U.S. citizen domiciled in Ohio sues one U.S. citizen domiciled in Michigan in federal court for exactly $75,000 on a state contract. The defendant expects to rely on a federal statute. Assume no other jurisdictional grant. Apply 28 U.S.C. §§ 1331 and 1332. Would requesting a declaration under the same state contract automatically help?",
    "check": "Under the well-pleaded complaint rule illustrated by Mottley, an anticipated federal defense ordinarily cannot supply § 1331 jurisdiction. Citizenship differs, but § 1332 requires an amount exceeding $75,000, exclusive of interest and costs. Exactly $75,000 falls short. A request for a declaration creates no independent jurisdictional grant. Its value and the underlying controversy would need analysis.",
    "extension": "If the parties are U.S. citizens domiciled in different states when the action begins, complete diversity can exist here. A good-faith $100,000 claim ordinarily clears the threshold unless recovery above it is legally impossible. A move after filing generally cannot supply diversity that was missing at filing. Residence alone does not settle domicile."
  },
  "Limits of review": {
    "task": "A rower uses a river every Saturday. A city permit allows construction that will close her only landing next week. She sues a contractor responsible only for landscaping after the closure and seeks an order stopping the landscaping. Analyze standing for that remedy. How would a challenge to the closure itself differ?",
    "check": "Regular use and a scheduled closure support concrete imminent harm. The landscaping contractor appears neither to cause the closure nor to control access. Stopping landscaping may leave the injury unchanged. A claim against an official able to prevent the closure could strengthen traceability and redressability, subject to the facts and available relief. The permit’s validity remains a separate issue.",
    "extension": "The booking makes a visit more concrete. The plaintiff still needs to show how the challenged work threatens that particular use, how the defendant contributes and whether an order would likely prevent or reduce the injury. Partial control may suffice for a meaningful reduction even if other parts of the project continue."
  },
  "Standards of review": {
    "task": "A state restricts access to a public training program using an express racial classification. Assume strict scrutiny applies and a court accepts the state’s stated goal as compelling. A pilot using individual assessments reached the same measured outcome. Analyze the remaining question under the Fourteenth Amendment.",
    "check": "The state must establish narrow tailoring under the Equal Protection Clause. A feasible individual assessment reaching the same goal would weigh against the classification. Relevant questions include whether the pilot measured the full goal, covered comparable applicants and could operate at scale. Evidence of a different population or outcome could distinguish the pilot. The compelling interest alone does not settle the issue.",
    "extension": "The challenger can identify a workable alternative, evidence of comparable effectiveness and how it would reduce the burden. The government can respond with records about coverage, feasibility and consequences. Weak evidence of equivalence affects how persuasive the alternative is, but the government retains its burden of justifying the classification under the governing doctrine."
  },
  "Remedial discretion": {
    "task": "In a hypothetical school case a court has found unlawful exclusion. A district proposes new assignments in 18 months. Families show that 70% of affected pupils could enter next term with existing transport. Compare the proposal with phased admission starting next term. What should the court require for the remaining pupils?",
    "check": "Immediate admissions could reduce ongoing harm for many pupils. A single 18-month timetable risks delaying relief for those already able to enter. A phased plan needs a justified order of admission, prompt interim measures, funded transport, deadlines for the remaining pupils and review of actual attendance. Brown II supplies historical context. Later decisions rejected indefinite delay.",
    "extension": "A fixed end date makes an outer limit clear but can conceal inaction until late. Interim assignment, transport and attendance milestones reveal slippage early. Compare rosters and actual access with capacity records and explanations for missed dates. Combining enforceable interim duties with a firm end date can expose avoidable delay while accounting for real constraints."
  }
}
