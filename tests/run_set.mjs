// End-to-end harness: builds a set of scrambled cubes, runs `node main.ts` exactly as the grader does,
// then verifies every answer with the independent geometry simulator. usage: node tests/run_set.mjs [seed] [count]
import { mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import * as G from './geometry.mjs';
const seed = Number(process.argv[2] || 1), count = Number(process.argv[3] || 10);
const dir = `/tmp/mf_${seed}`; rmSync(dir, { recursive: true, force: true });
const rnd = G.mulberry32(seed);
const scr = [];
for (let i = 0; i < count; i++) {
  const len = 16 + Math.floor(rnd() * 3), sc = G.randomScramble(len, rnd), id = 'i' + String(i + 1).padStart(3, '0');
  mkdirSync(join(dir, 'input', id), { recursive: true });
  writeFileSync(join(dir, 'input', id, 'cube.txt'), G.applyText(G.SOLVED, sc).join('') + '\n');
  scr.push({ id, len, sc });
}
const r = spawnSync('node', ['main.ts'], { env: { ...process.env, MAKEFUN_INPUT_DIR: join(dir, 'input'), MAKEFUN_OUTPUT_DIR: join(dir, 'out'), CUBE_VERBOSE: '1' }, encoding: 'utf8', maxBuffer: 1 << 26 });
process.stderr.write(r.stderr.split('\n').filter((l) => !/ExperimentalWarning|--trace-warnings/.test(l)).join('\n'));
let bad = 0, total = 0; const lens = [];
for (const { id, len, sc } of scr) {
  const text = readFileSync(join(dir, 'out', id, 'solution.txt'), 'utf8');
  let ok = false, n = 0;
  try { const st = G.applyText(G.applyText(G.SOLVED, sc), text); ok = G.isSolved(st); n = text.trim().split(/\s+/).filter(Boolean).length; } catch (e) { ok = false; }
  if (!ok || Buffer.byteLength(text) > 1024) bad++;
  total += n; lens.push(n);
  console.log(id, 'scramble', len, 'solution', n, ok ? 'SOLVED' : 'FAIL');
}
console.log(`seed ${seed}: ${bad === 0 ? 'ALL VERIFIED' : bad + ' FAILURES'}; lengths [${lens.join(',')}] mean ${(total / count).toFixed(2)} max ${Math.max(...lens)}; exit ${r.status}`);
process.exit(bad ? 1 : 0);
