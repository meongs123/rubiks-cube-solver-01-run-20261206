# Rubik's Cube solver — make.fun bounty entry

[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/meongs123/rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/meongs123/rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

Entry point: **`main.ts`** (Node 22, TypeScript type-stripping, no dependencies). The solver core is
`solver.mjs` (plain ES module, Node built-ins only). Repository 46 KB (< 1 MiB), no tables shipped:
every move table and pruning table is built at start-up (~6–7 s on a slow 1-CPU VM).

```
mkdir -p out
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Contract (verified against the official kit)

* `node main.ts` under Node 22; reads `$MAKEFUN_INPUT_DIR/<id>/cube.txt` (default `/input`), one 54-letter
  Kociemba facelet string (faces U R F D L B, facelets U1..U9 R1..R9 F1..F9 D1..D9 L1..L9 B1..B9).
* Writes `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt` (default `/output`): whitespace-separated moves
  (`U U2 U'` …), half-turn metric, newline terminated. Empty line for an already solved cube.
* Cubes are random 16–18 move scrambles; per-instance score is `200 + 800·min(1, par/moves)²`
  (par = scramble length − 2), total `1000 ×` mean, max 1.000.000 (official scorer).
* One run for the whole set, ≤ 60 s wall; two runs must write identical bytes; repo ≤ 1 MiB.
* The program reads **no wall clock, no environment variable except the two kit-sanctioned
  `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`, and no file outside `/bot`, `/input`, `/output`, `/tmp`.

## Method

1. **Cubie model** from the Kociemba definitions, parsed from / printed to facelets. Its 18 move tables are
   checked against an *independent* facelet simulator built from 3-D sticker geometry (`tests/geometry.mjs`).
2. **Phase 1** (IDA\*): reach G1 = ⟨U,D,R2,L2,F2,B2⟩ (twist 2187 × flip 2048 × slice 495). Pruning = max of three
   exact BFS tables (twist×slice, flip×slice, twist×flip, 4-bit packed). Each table also stores, per state, a bitmask
   of the moves that lower / keep its distance, so a node only expands the moves whose child can still pass pruning
   (92 % of children are rejected, so this is a ~2× speed-up). The last two plies are resolved with
   "moves that zero this coordinate" bitmasks instead of recursion.
3. **Phase 2** is solved **exactly** for every G1 endpoint: IDA\* over corner perm (8!) × slice perm (24) and
   UD-edge perm (8!) × slice perm with exact BFS pruning, limited to `best − 1 − depth` moves, so a prefix only
   matters if it can beat the current best.
4. **Six views** per cube: the three whole-cube axes (identity, U→F, U→R — the only distinct G1 subgroups,
   obtained by geometric rotation + colour relabelling) × {cube, inverse cube}. Solutions found on the inverse
   cube are reversed and inverted; rotated ones are mapped back. Each view is searched level by level
   (phase-1 depth D1), *all* prefixes of exactly D1 moves, no sampling.
5. **Scheduling:** depth-major across cubes. Stage A/B: every cube to D1 ≤ 11 (guarantees an answer for
   everyone, cheap: ~3 M nodes for 10 cubes). Depth 12 is deliberately NOT in stage B: it costs ~10× depth 11,
   so it is done in stage C instead, where the same work is spent longest-solution-first under the global node
   cap. Stage C: spend the remaining global node budget one depth level at a time over all cubes, longest
   solutions first, so a stubborn cube cannot starve the others. Levels deeper than `best − 3` are skipped.
   The final answer is simplified (cancellations) and **re-verified on the original cube** before it is
   written; files are rewritten on every improvement, so a valid answer is always on disk.
6. **Determinism:** all budgets are counted *nodes*, no randomness, no clock reads anywhere in the program
   (verified by grep; two full practice runs are byte-identical, `diff -r`). The global budget is
   40 M nodes, tuned so a full 10-cube run stays well under 60 s even on a slow 1-CPU VM (see *Results*).
   A bounded rescue (≤ 8 M nodes total, ≤ 2 M per task) deepens any cube that still has no answer after
   stage A; it has never triggered on 65 test cubes.

## Table build (fast)

* The three pruning BFS runs also compute the A/B move masks in the same pass: when a state at distance h
  is expanded, every neighbour already has its final distance, so each move is classified on the spot
  (child at h−1 = "down", at h = "same"). One pass over the edges instead of two.
* Permutation ranks use a bitmask + popcount Lehmer code instead of nested loops (~7× faster).
* Verified: every table is byte-identical to the unoptimised build (FNV checksums), and the search
  produces identical node counts and solutions. Tables build in ~6–7 s instead of ~9 s.

## Tests (all actually executed on this VM)

```
node tests/unit.mjs          # cubie model == geometry model for all 18 moves and 300 random scrambles, inverse, parsing
node tests/edge.mjs          # solved cube, all 18 single moves, superflip, 20/23/26/29-move scrambles, invalid cube
node tests/run_set.mjs 1 10  # generate 10 random 16-18 move cubes, run `node main.ts`, verify with the independent simulator
```

Every returned solution is applied to the original scrambled cube by the independent simulator, every token is
checked to be a legal move, and the size is checked to be ≤ 1024 bytes.

## Results (slow 1-CPU VM, 1 process, default budget 4e7 nodes)

| set | lengths | mean | official score | wall |
|---|---|---|---|---|
| practice resmi 20261206 (2 runs, byte-identical) | 19 20 19 19 19 19 20 18 19 16 | 18.80 | **716.323** / 1.000.000 (10/10, passed=1) | 9,3–9,6 s (VM lengang) |
| holdout segar, 25 kubus (3 batch) | — | 17,48 | 799.767 (formula resmi, estimasi) | ~10 s / 10 kubus (VM lengang) |
| dev set seed 1 / seed 2 | 17 18 18 13 19 19 19 18 18 19 / 19 14 16 14 19 13 18 19 15 17 | 17.80 / 16.40 | — | ~11 s |

House baseline on the official practice set: **585.405** — this entry beats it by **+130.918**.
Edge suite: 25/25 verified (single moves → 1 move, superflip → 21, solved → 0), invalid cube → empty
answer without crashing. Peak memory ≈ 154 MB (limit 512 MB).

**Wall time is CPU-dependent — read it as a range, not a single number.** On this VM the same code
measured 11–37 s for the 50 M variant across loaded vs idle periods (throughput 1,2–1,9 M nodes/s,
occasionally ~10 M nodes/s when idle); the 40 M variant measured 9,3–9,6 s while the VM was idle.
Worst case from the slowest throughput observed (1,2 M nodes/s): a 40 M-node run costs ~33 s of
search + ~8 s of tables ≈ 42 s, ~49 s if the bounded rescue ever triggers — still inside the 60 s
limit. The node budget is what is deterministic; wall time is not.

**Expected final score is a range, not a point.** The sealed final set (drand round 34628412) is a
fresh draw of 10 cubes: practice 716.323 and holdout 799.767 bracket it, and a set one move harder
than practice would land near ~660k. Honest expectation: **~620–830k, central ~700–800k**.
A 50 M-node budget scores the same 716.323 on practice and +5.653 on the 25-cube holdout
(805.420, one cube 19 → 17 moves in stage C) but costs ~8 s more wall at the slowest throughput
observed, so 40 M was chosen on expected value: the timeout risk it removes is worth more than
the ~5k holdout gain it gives up.

## Known limitations

* It is **not** an optimal solver. Roughly 20–30 % of cubes stay at 18–19 moves: their short solutions enter G1
  late in all six views and would need phase-1 depth ≥ 14 (each extra level costs ≈ 13.6× more nodes).
  A WASM / symmetry-reduced optimal search would be the next step.
* Pure single-threaded JS; no worker threads (the grader gives 1 CPU, and thread-count-dependent
  budgets would break determinism).
* A 60 M-node budget scores slightly higher on the practice set (720.558, one cube 20 → 19 moves) but
  was rejected: at the slowest throughput observed it would reach ~58 s wall, too close to the 60 s limit
  for a 0.6 % gain.
