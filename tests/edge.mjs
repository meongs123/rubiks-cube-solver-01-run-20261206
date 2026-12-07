// Edge cases through the real entry point: solved cube, every single move, superflip, long random
// scrambles (not just 16-18), and an invalid cube string. Every answer is checked independently.
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import * as G from './geometry.mjs';
const dir = '/tmp/mf_edge'; rmSync(dir, { recursive: true, force: true });
const cases = [['solved', '']];
for (const f of 'URFDLB') for (const s of ['', '2', "'"]) cases.push(['move_' + f + (s || 'cw').replace("'", 'ccw'), f + s]);
cases.push(['superflip', "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"]);
const rnd = G.mulberry32(2024);
for (let i = 0; i < 4; i++) cases.push(['random' + (20 + i * 3), G.randomScramble(20 + i * 3, rnd)]);
const inputs = new Map();
for (const [name, sc] of cases) {
  mkdirSync(join(dir, 'input', name), { recursive: true });
  const fl = G.applyText(G.SOLVED, sc).join('');
  inputs.set(name, { sc, fl });
  writeFileSync(join(dir, 'input', name, 'cube.txt'), fl + '\n');
}
mkdirSync(join(dir, 'input', 'invalid'), { recursive: true });
writeFileSync(join(dir, 'input', 'invalid', 'cube.txt'), 'U'.repeat(54) + '\n');
const r = spawnSync('node', ['main.ts'], { env: { ...process.env, MAKEFUN_INPUT_DIR: join(dir, 'input'), MAKEFUN_OUTPUT_DIR: join(dir, 'out') }, encoding: 'utf8' });
let bad = 0;
for (const [name, { sc, fl }] of inputs) {
  const text = readFileSync(join(dir, 'out', name, 'solution.txt'), 'utf8');
  let ok = false;
  try { ok = G.isSolved(G.applyText(fl.split(''), text)); } catch { ok = false; }
  if (!ok) bad++;
  console.log(name.padEnd(12), ok ? 'SOLVED' : 'FAIL ', String(text.trim().split(/\s+/).filter(Boolean).length).padStart(2), 'moves', sc.split(' ').filter(Boolean).length, 'scramble moves');
}
const inv = readFileSync(join(dir, 'out', 'invalid', 'solution.txt'), 'utf8');
console.log('invalid cube ->', JSON.stringify(inv), '(empty answer, no crash)');
console.log(bad ? `EDGE FAILURES: ${bad}` : 'edge cases: all verified', `exit ${r.status}`);
process.exit(bad || r.status ? 1 : 0);
