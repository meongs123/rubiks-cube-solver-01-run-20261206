// make.fun Rubik's Cube solver entry point: `node main.ts`
//
// Reads  $MAKEFUN_INPUT_DIR/<id>/cube.txt   (default /input)   - 54-letter Kociemba facelet string
// Writes $MAKEFUN_OUTPUT_DIR/<id>/solution.txt (default /output) - space separated moves, HTM
//
// Two-phase (Kociemba) search over six views of every cube; see README.md. Work is budgeted
// purely by counted search nodes, never by the wall clock, so two runs write byte-identical
// output. (The kit forbids reading the wall clock; no clock is read anywhere in this program.)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTables, movesToString, solveAll, faceletsToCubie } from './solver.mjs';

const INPUT = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// Global search budget in nodes (deterministic). Tuned empirically on a slow 1-CPU VM so a
// full 10-cube run (tables + search) stays well under the 60 s wall limit: see README.md.
// Stage B stops at phase-1 depth 11: depth 12 costs ~10x more nodes than 11, so it is done
// in stage C instead, where the same node budget is spent longest-solution-first under the
// global cap (stage C is strictly node-budgeted; stage A/B are not, so the expensive depth
// must not live there). This keeps wall time predictable on any cube set.
const TOTAL_NODES = 4e7;

const ids = readdirSync(INPUT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const facelets: string[] = ids.map((id) => {
  try { return readFileSync(join(INPUT, id, 'cube.txt'), 'utf8').trim(); } catch { return ''; }
});

function write(i: number, moves: number[] | null) {
  mkdirSync(join(OUTPUT, ids[i]), { recursive: true });
  writeFileSync(join(OUTPUT, ids[i], 'solution.txt'), (moves ? movesToString(moves) : '') + '\n');
}
// make sure every instance has a file even if something below fails
ids.forEach((_, i) => write(i, null));

buildTables();
const valid = facelets.map((f) => faceletsToCubie(f) !== null);
const results = solveAll(facelets.map((f, i) => (valid[i] ? f : 'invalid')), { totalNodes: TOTAL_NODES, stageBDepth: 11 }, (i: number, moves: number[]) => write(i, moves));
results.forEach((r, i) => { if (r && r.moves) write(i, r.moves); });
if (process.env.CUBE_VERBOSE) {
  const lens = results.map((r) => (r && r.moves ? r.len : -1));
  results.forEach((r, i) => console.error(ids[i], r ? r.len + ' views@' + r.levels + ' nodes ' + (r.nodes / 1e6).toFixed(0) + 'M bestView ' + r.view + ' d1 ' + r.d1 : ''));
  console.error('lengths', lens.join(' '), 'mean', (lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(2));
}
