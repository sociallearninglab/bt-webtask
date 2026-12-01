# Slingshot experiments 1–4: what differed

Exp1 samples targets at random and shows a displaced ball. Exp2 and Exp3 fix the
targets and show the ball resting on them. Exp4 (`?v=zones`) brings Exp1's
mechanics back inside the newer engine.

## Overview

| Exp | Commit | Date | What it is |
|---|---|---|---|
| **1 Original** | `c33948a` | 27 Aug 2026 | Single-arm build. Targets sampled at random; the shown landing differs from the logged one, then rolls past it. |
| **2 Pilot** | `9b009be` | 30 Oct 2026 | Consolidated engine (`?v=` arms). Fixed coerced distances; the ball lands short and rolls onto the target. |
| **3 Disimprovement** | `05cf3b5` | 10–17 Nov 2026 | Exp2 + a disimprovement condition, failures pushed out to 5.5/5.0/4.5, and dev switches. |
| **4 Zones** | `e899b3a` | current | Exp3 + a `zones` arm restoring Exp1's sampling and roll, pinned to stochastic. New ball look. |

Assumed: Exp2 and Exp3 ran the default `baseline` arm and Exp4 runs `?v=zones`.
All three newer builds also contain the size, wobble and moving-ring arms.

## Conditions and assignment

| | Exp1 | Exp2 | Exp3 | Exp4 (zones) |
|---|---|---|---|---|
| Conditions assigned | improvement, stochastic | + unmanipulated | + disimprovement | stochastic only (pinned in code) |
| How assigned | DataPipe counter | DataPipe counter, index wraps (modulo) | same as Exp2 | no DataPipe call |
| DataPipe ID / `NUM_CONDITIONS` | `l4vuPmnrCh5F` / 2 | `cQu9bNMln6J8` (pooled) / 3 | `cQu9bNMln6J8` / 4 | `cQu9bNMln6J8` / 4 (unused) |

Trial strings: improvement `FFFSSSS`, stochastic `SSFFSFS`, unmanipulated
`UUUUUUU`. From Exp3: disimprovement `SSSSFFF`, with the distance schedules also
reversed so it mirrors improvement exactly.

## Target selection

Distances are from the ring centre. In every build the angle of a success is
random and the side of a failure follows the throw direction.

| | Exp1 | Exp2 | Exp3 | Exp4 (zones) |
|---|---|---|---|---|
| Success 1st–4th | random within 0.9–1.2, 0.6–0.9, 0.3–0.6, 0–0.3 | fixed 1.05, 0.75, 0.45, 0.15 | fixed 1.05, 0.75, 0.45, 0.15 | same as Exp1 |
| Failure 1st–3rd (sideways) | random within 3.5–4.5, 3.0–4.0, 2.5–3.5 | fixed 4.0, 3.5, 3.0 | fixed 5.5, 5.0, 4.5 | same as Exp1 |
| Failure depth | random ±1.5 | 0 (level with ring) | 0 | random ±1.5 |
| Varies between participants? | yes | no | no | yes |

## What the participant sees

| | Exp1 / Exp4 (zones) | Exp2 / Exp3 |
|---|---|---|
| Where it touches down | a displayed point: successes squeezed toward the aim with jitter; failures turned to the side the player pulled | 3.0 short of the target, along the throw line |
| Roll | forward 0.7–1.7 past the touchdown, depending on pull (~1.3 at a perfect pull) | 3.0 forward onto the target, then stops |
| Where it stops vs the logged point | about 1.3 past it | exactly on it |
| Successes stopping inside the 1.2 ring | **35%, 32%, 26%, 18%** by ordinal (simulated, perfect pull) | 100% |
| Time watched, coerced trial | 1050 ms flight + 650 ms roll ≈ 1.7 s | 1050 ms + ~1390 ms ≈ 2.4 s |
| Unmanipulated trials | real skill + forward roll, 1.7 s | same |
| Ball look | Exp1: flat red with a white seam in flight. Exp4: one shaded ball throughout | as Exp1 (flat with seam) |

Note the direction of that first row: under the original roll the **tighter** a
success is scored, the **less** likely it is to appear inside the ring, because
the fixed forward roll dominates a small scored offset. The manipulation runs
backwards on screen.

## Data logged

| | Exp1 | Exp2 | Exp3 | Exp4 |
|---|---|---|---|---|
| Filename | `participant.txt/.csv` | `participant_variant` | + `DEV_` prefix on dev runs | as Exp3 |
| Unmanipulated distance in the `.txt` | at touchdown | at rest (after the roll) | at rest | at rest |
| `real_x/y/dist` (uncoerced landing) | no | yes | yes | yes |
| `variant`, ring and motion columns | no | yes | yes | yes |
| `dev_run`, `dev_forced_condition` | no | no | yes | yes |
| `sampled_zones` | no | no | no | yes |

Unmanipulated distances in Exp1 can't be compared directly with the later
builds, because they're measured at a different point.

## Researcher tools

Exp2 adds `?ghost=1`, a debug ghost ball drawing the uncoerced trajectory. Exp3
adds `?cond=` to force a condition and `?quick=1` to skip the mic test, practice
throws and read gates, plus a red DEV banner. None appear in participant links.

`test-chooser/` is a test-only build that runs any of the four versions from a
setup screen. Nothing uploads; data is downloaded from the end screen.

## Known issues

- **Testing picker is mis-mapped** (Exp3, Exp4). The picker shows five buttons
  but maps only three conditions, so *Disimprovement* runs stochastic,
  *Stochastic* runs unmanipulated, and *Unmanipulated* falls through to a blind
  random draw. `TESTING: true` only — participants are unaffected, and the
  test-chooser build does not use this picker.
- **`small-target` arm** (Exp2–4). The ring is drawn at radius 0.24 but success
  distances stay 1.05/0.75/0.45/0.15, so the first three successes stop outside
  the drawn ring. The original `Improvement-SmallTarget` used
  `HIT_DIST_BY_ORDINAL` to schedule visual hits; that was dropped in the
  consolidation and not replaced.
- **A link missing `?v=` runs `baseline`**, so an Exp4 link that loses its
  parameter silently runs the fixed-target engine rather than `zones`. An
  *unknown* `?v=` is a hard error, but an absent one is not.
- **Out-of-date comments** (Exp4): one block still describes failures as
  4.0/3.5/3.0, and another calls the arm `zones-stochastic`.
