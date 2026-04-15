# Sky Warfare: Iron Dome — Game Design Document

## 1. High Concept

A fast, replayable missile-defense action game where the player protects a city from escalating aerial threats. The core fantasy is **being the last defensive line**: reading incoming threats, prioritizing targets, intercepting missiles under pressure, and shaping a build through upgrades between waves.

## 2. Design Goals

* Deliver a **tight 30–90 second wave loop** with constant pressure.
* Create a strong **"one more run"** feeling through upgrades, unlocks, and comeback moments.
* Keep controls simple while allowing deep mastery through prioritization, combo maintenance, and build choices.
* Make each run feel different with enemy variety, upgrade choices, and crisis waves.

## 3. Core Gameplay Loop

1. **Wave starts** with a brief warning and incoming threat preview.
2. Player **intercepts missiles** before they hit the city.
3. Successful interceptions grant **score, money, and combo growth**.
4. Missed interceptions damage **City Integrity**.
5. At wave end, player sees a **results summary**.
6. Player chooses **1 of 3 upgrade cards**.
7. Next wave starts with higher difficulty and possible new enemy behavior.

## 4. Session Structure

### Run Start

* Base launcher stats
* City Integrity: 100
* No abilities or 1 starter ability depending on meta progression

### Mid Run

* New enemy types introduced
* Player build begins to specialize
* Combo rewards start to matter

### Late Run

* Mixed threat patterns
* Crisis waves / mini-boss waves
* Higher pressure, stronger synergy between upgrades

### Run End

* Defeat when City Integrity reaches 0
* Results screen shows progress, rewards, unlocks, best combo, best wave

## 5. Core Systems

### 5.1 City Integrity

Represents the health of the city.

| Value  | State     | Gameplay Impact                                     |
| ------ | --------- | --------------------------------------------------- |
| 100–76 | Stable    | Normal                                              |
| 75–51  | Concern   | Mild warning feedback                               |
| 50–26  | Critical  | Stronger alerts, more tension                       |
| 25–1   | Panic     | Intense warning state, comeback bonus opportunities |
| 0      | Destroyed | Run ends                                            |

### 5.2 Combo System

Combo increases when the player chains successful interceptions without city damage or prolonged inactivity.

| Combo Threshold | Bonus                             |
| --------------- | --------------------------------- |
| x3              | +5% score                         |
| x5              | +10% score, small money bonus     |
| x10             | +20% score, faster special charge |
| x15             | +30% score, milestone bonus       |

**Combo breaks when:**

* A missile hits the city
* The player misses too many shots in a short period
* No successful intercept occurs within a timeout window

### 5.3 Wave Rewards

At the end of each wave, rewards are calculated from performance.

**Reward Formula:**
`Wave Base Reward + Interception Reward + Performance Bonuses`

Performance bonuses include:

* No damage wave
* Accuracy bonus
* Combo milestone reached
* Crisis wave cleared

## 6. Enemy Types and Stats

| Enemy Type      | HP | Speed | Damage to City | Score | Reward | Special Trait                      |
| --------------- | -: | ----: | -------------: | ----: | -----: | ---------------------------------- |
| Basic Missile   |  1 |   1.0 |              5 |   100 |     20 | Standard straight path             |
| Fast Missile    |  1 |   1.5 |              4 |   130 |     25 | Harder to react to                 |
| Heavy Missile   |  2 |   0.8 |             10 |   220 |     40 | Requires 2 hits                    |
| Split Missile   |  1 |   1.0 |        6 total |   180 |     35 | Splits into 2 smaller missiles     |
| Zigzag Missile  |  1 |   1.2 |              6 |   160 |     30 | Slight horizontal movement         |
| Stealth Missile |  1 |   1.1 |              7 |   200 |     35 | Lower visibility / delayed warning |
| Decoy           |  1 |   1.3 |         0 or 1 |    40 |      5 | Distracts player; low reward       |
| Siege Missile   |  3 |   0.6 |             20 |   500 |     80 | Large, high-priority threat        |

### Recommended Initial Enemy Set

For the first playable version, start with:

* Basic
* Fast
* Heavy
* Split

## 7. Weapon and Player Stats

| Stat                   | Starting Value | Description                                   |
| ---------------------- | -------------: | --------------------------------------------- |
| Reload Time            |           1.2s | Time between shots                            |
| Projectile Speed       |            1.0 | Travel speed of defensive shot                |
| Blast Radius           |            1.0 | Explosion size on intercept                   |
| Max Ammo / Charges     |              1 | Shots available before reload cycle, if used  |
| Special Charge Rate    |            1.0 | Speed of ability charge gain                  |
| Radar Warning Strength |            1.0 | Early awareness / clarity of incoming threats |

## 8. Upgrade System

Player gets **3 random upgrade cards** after each wave and picks 1.

### 8.1 Weapon Upgrades

| Upgrade           | Effect per Level                        | Max Level |
| ----------------- | --------------------------------------- | --------: |
| Reload Speed      | -10% reload time                        |         5 |
| Projectile Speed  | +15% projectile speed                   |         5 |
| Blast Radius      | +12% blast radius                       |         5 |
| Precision Payload | +15% score on direct hits               |         3 |
| Multi-Launch      | 10% chance to fire an extra interceptor |         3 |
| Magazine Capacity | +1 ammo/charge                          |         3 |

### 8.2 Defense Upgrades

| Upgrade           | Effect per Level                           | Max Level |
| ----------------- | ------------------------------------------ | --------: |
| City Repair       | Restore 8 City Integrity between waves     |         5 |
| Shield Capacity   | Add shield points before city takes damage |         5 |
| Damage Reduction  | -10% city damage taken                     |         3 |
| Emergency Barrier | Periodic free save from one hit            |         3 |
| Radar Boost       | Earlier / clearer incoming alerts          |         4 |

### 8.3 Tactical Upgrades

| Upgrade          | Effect per Level                    | Max Level |
| ---------------- | ----------------------------------- | --------: |
| Combo Amplifier  | Combo bonuses scale faster          |         4 |
| Credit Booster   | +10% money gain                     |         4 |
| Overdrive Charge | Faster special ability charging     |         4 |
| Threat Scanner   | Highlight highest-priority target   |         3 |
| Tactical Reroll  | Reroll upgrade choices once per run |         2 |

## 9. Abilities

Start with one unlockable ability for MVP, then expand.

| Ability          | Cooldown / Charge | Effect                                       |
| ---------------- | ----------------- | -------------------------------------------- |
| EMP Pulse        | Medium            | Slows all incoming missiles for 3s           |
| Airburst         | Medium            | Trigger a large explosion anywhere on screen |
| Emergency Shield | Long              | Blocks city damage for a short duration      |
| Overdrive        | Long              | Faster reload + score bonus for 5s           |

### MVP Recommendation

Start with **EMP Pulse** only.

## 10. Economy

### Per-Run Currency

Used during a run to evaluate player performance and optionally for shops.

| Source            | Reward |
| ----------------- | -----: |
| Basic intercept   |     20 |
| Fast intercept    |     25 |
| Heavy intercept   |     40 |
| Split intercept   |     35 |
| Siege intercept   |     80 |
| No damage wave    |    100 |
| Accuracy > 85%    |     80 |
| Combo milestone   | 25–100 |
| Crisis wave clear |    150 |

### Meta Currency

Awarded at run end.

| Source                     | Meta Credits |
| -------------------------- | -----------: |
| Each wave cleared          |           10 |
| New personal best wave     |           25 |
| Combo milestone reached    |           15 |
| Special challenge complete |           20 |
| Boss / Crisis wave clear   |           30 |

## 11. Wave Progression Table

### Early Game Waves

| Wave | Enemies                           | Difficulty Goal          | Notes                                 |
| ---- | --------------------------------- | ------------------------ | ------------------------------------- |
| 1    | 6 Basic                           | Tutorial pressure        | Teaches core shooting loop            |
| 2    | 8 Basic, 2 Fast                   | Introduce urgency        | First speed check                     |
| 3    | 6 Basic, 4 Fast, 1 Heavy          | Introduce prioritization | First real threat choice              |
| 4    | 8 Basic, 4 Fast, 2 Heavy          | Build check              | Player should feel first build impact |
| 5    | 6 Basic, 5 Fast, 2 Heavy, 2 Split | Complexity increase      | First crisis-lite wave                |

### Mid Game Waves

| Wave | Enemies                              | Difficulty Goal    | Notes                      |
| ---- | ------------------------------------ | ------------------ | -------------------------- |
| 6    | 8 Basic, 6 Fast, 3 Heavy, 2 Split    | Sustain pressure   | More overlapping decisions |
| 7    | 5 Fast, 4 Heavy, 4 Split             | Priority stress    | Punishes bad target order  |
| 8    | 6 Fast, 3 Heavy, 4 Split, 3 Zigzag   | Tracking challenge | Movement variety           |
| 9    | 8 Fast, 4 Split, 3 Zigzag, 2 Stealth | Awareness test     | Radar value rises          |
| 10   | 1 Siege, 8 Fast, 3 Heavy             | Mini-boss wave     | Big threat + distraction   |

### Late Game Waves

| Wave | Enemies                               | Difficulty Goal  | Notes                         |
| ---- | ------------------------------------- | ---------------- | ----------------------------- |
| 11   | 10 Fast, 5 Heavy, 4 Split             | Sustained chaos  | Strong builds should emerge   |
| 12   | 6 Heavy, 6 Split, 4 Zigzag, 2 Stealth | Strategic load   | Requires clean prioritization |
| 13   | 12 Fast, 4 Zigzag, 4 Stealth          | Reaction stress  | Favors fast builds            |
| 14   | 8 Heavy, 5 Split, 3 Stealth, 2 Decoy  | Discipline check | Avoid false priorities        |
| 15   | 2 Siege, mixed support wave           | Boss-like climax | Strong survival milestone     |

## 12. Crisis / Event Wave Concepts

Use every 5 waves or occasionally as random events.

| Event         | Description                                |
| ------------- | ------------------------------------------ |
| Barrage Wave  | Large volume of weak missiles              |
| Siege Wave    | One or two huge missiles plus distractions |
| Split Storm   | Many split missiles forcing AoE value      |
| Blackout Wave | Lower visibility / weaker radar            |
| Command Wave  | Multiple city sectors must be protected    |

## 13. Progression Between Runs (Meta Progression)

| Unlock Category        | Examples                                       |
| ---------------------- | ---------------------------------------------- |
| Starting Bonuses       | +10 starting city shield, +50 starting credits |
| New Abilities          | EMP, Airburst, Emergency Shield                |
| Upgrade Pool Expansion | Unlock new card types for future runs          |
| Utility Upgrades       | One reroll per run, better radar baseline      |
| Cosmetic Rewards       | HUD skins, reticles, radar themes              |

### Example Unlock Track

| Milestone         | Unlock                                 |
| ----------------- | -------------------------------------- |
| Reach Wave 5      | Split missiles appear in future runs   |
| Reach Wave 8      | EMP Pulse unlocked                     |
| Reach Wave 10     | Tactical upgrade pool unlocked         |
| Reach Wave 12     | Siege missiles added to high-tier runs |
| Achieve Combo x15 | Precision Payload unlocked             |

## 14. Difficulty Scaling Rules

To keep runs fair but escalating:

* Increase **spawn frequency** every wave
* Add **new enemy type layers** every few waves
* Increase overlap rather than raw HP first
* Use crisis waves to create spikes, then slight recovery

### Scaling Priorities

1. More simultaneous threats
2. Faster threats
3. Trickier behavior
4. Heavier threats
5. Mixed compositions

## 15. MVP Scope Recommendation

Build in this order.

### Phase 1

* Basic wave spawning
* 4 enemy types: Basic, Fast, Heavy, Split
* City Integrity system
* Combo system
* End-of-wave reward screen
* Choose 1 of 3 upgrades

### Phase 2

* EMP ability
* Crisis wave at Wave 5 or 10
* Economy balancing
* Better reward breakdown screen

### Phase 3

* Meta progression
* Additional missile types
* Boss / Siege wave polish
* Missions / challenges

## 16. Balancing Targets

These are good starting targets.

| Metric                                  | Target        |
| --------------------------------------- | ------------- |
| Average run length (new player)         | 5–8 waves     |
| Average run length (skilled player)     | 10–15 waves   |
| Wave duration                           | 30–60 seconds |
| Upgrade choice time                     | 3–8 seconds   |
| Full run duration                       | 8–18 minutes  |
| Time to first meaningful build identity | 3–4 waves     |

## 17. Example End-of-Wave Results Screen

Show concise, satisfying feedback.

| Field               | Example              |
| ------------------- | -------------------- |
| Wave Cleared        | 6                    |
| Intercepts          | 18                   |
| Accuracy            | 87%                  |
| Longest Combo       | x9                   |
| City Integrity Left | 62%                  |
| Credits Earned      | 540                  |
| Bonus               | No Damage + Accuracy |

## 18. Why This Loop Works

This design aims to create addiction through:

* **Pressure:** constant threat of losing the city
* **Mastery:** improving aim and target priority
* **Reward:** combo, score, money, unlocks
* **Growth:** clear build progression inside and across runs
* **Variety:** enemy types and crisis waves prevent repetition

## 19. Final Recommendation

For the first polished version, focus on:

1. Clean wave pacing
2. Strong combo feedback
3. Good upgrade choices
4. 4 meaningful enemy types
5. 1 memorable special ability

