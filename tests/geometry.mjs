// Independent facelet-level cube simulator built purely from 3D sticker geometry.
// Shares no tables with solver.mjs, so it can validate the cubie model and every solution.
const FACES = 'URFDLB';
const NORMAL = [[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];
function geom(f, idx) {
  const r = (idx / 3) | 0, c = idx % 3;
  switch (f) {
    case 0: return [[c - 1, 1, r - 1], NORMAL[0]];
    case 1: return [[1, 1 - r, 1 - c], NORMAL[1]];
    case 2: return [[c - 1, 1 - r, 1], NORMAL[2]];
    case 3: return [[c - 1, -1, 1 - r], NORMAL[3]];
    case 4: return [[-1, 1 - r, c - 1], NORMAL[4]];
    default: return [[1 - c, 1 - r, -1], NORMAL[5]];
  }
}
const G = []; for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) G.push(geom(f, i));
const key = (p, n) => p.join(',') + '|' + n.join(',');
const IDX = new Map(G.map(([p, n], i) => [key(p, n), i]));
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// clockwise quarter turn seen from outside = -90deg about the outward normal n: v' = -(n x v) + n (n.v)
const rot = (n, v) => { const c = cross(n, v), d = dot(n, v); return [-c[0] + n[0]*d + 0, -c[1] + n[1]*d + 0, -c[2] + n[2]*d + 0]; };
const QUARTER = [];
for (let f = 0; f < 6; f++) {
  const n = NORMAL[f], perm = [];
  for (let i = 0; i < 54; i++) {
    const [p, nn] = G[i];
    perm.push(dot(p, n) > 0 ? IDX.get(key(rot(n, p), rot(n, nn))) : i); // sticker i moves to perm[i]
  }
  QUARTER.push(perm);
}
export function turn(state, face, k) { // k: 0 cw, 1 half, 2 ccw
  let s = state.slice();
  for (let t = 0; t <= k; t++) { const o = s.slice(); for (let i = 0; i < 54; i++) o[QUARTER[face][i]] = s[i]; s = o; }
  return s;
}
export const SOLVED = Array.from({ length: 54 }, (_, i) => FACES[(i / 9) | 0]);
export function applyText(state, text) {
  let s = state;
  for (const tok of text.trim().split(/\s+/).filter(Boolean)) {
    const f = FACES.indexOf(tok[0]);
    if (f < 0 || tok.length > 2) throw new Error('illegal move token ' + tok);
    const suf = tok.slice(1);
    if (suf !== '' && suf !== '2' && suf !== "'") throw new Error('illegal move token ' + tok);
    s = turn(s, f, suf === '' ? 0 : suf === '2' ? 1 : 2);
  }
  return s;
}
export const isSolved = (s) => s.every((c, i) => c === FACES[(i / 9) | 0]);
export function randomScramble(len, rnd) {
  const out = []; let last = -1;
  while (out.length < len) {
    const f = Math.floor(rnd() * 6);
    if (f === last) continue;
    last = f; out.push(FACES[f] + ['', '2', "'"][Math.floor(rnd() * 3)]);
  }
  return out.join(' ');
}
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
