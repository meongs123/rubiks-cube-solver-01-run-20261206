// Rubik's Cube solver core: Kociemba two-phase search, written from scratch.
// Plain ES module, Node built-ins only. See README.md for the method.
//
// Conventions (Kociemba): faces U R F D L B, facelets U1..U9 R1..R9 F1..F9 D1..D9 L1..L9 B1..B9,
// move index m = face*3 + k  (k: 0 = clockwise "X", 1 = half turn "X2", 2 = counter-clockwise "X'").

export const FACES = 'URFDLB';
export const MOVE_NAMES = [];
for (const f of FACES) MOVE_NAMES.push(f, f + '2', f + "'");

// ------------------------------------------------------------------ cubie model
const CP = [
  [3, 0, 1, 2, 4, 5, 6, 7], [4, 1, 2, 0, 7, 5, 6, 3], [1, 5, 2, 3, 0, 4, 6, 7],
  [0, 1, 2, 3, 5, 6, 7, 4], [0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 3, 7, 4, 5, 2, 6],
];
const CO = [
  [0, 0, 0, 0, 0, 0, 0, 0], [2, 0, 0, 1, 1, 0, 0, 2], [1, 2, 0, 0, 2, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 0, 0, 2, 1, 0], [0, 0, 1, 2, 0, 0, 2, 1],
];
const EP = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
];
const EO = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];

export function newCubie() {
  return {
    cp: Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7]), co: new Int8Array(8),
    ep: Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), eo: new Int8Array(12),
  };
}
export function mulCubie(a, b) {
  const r = newCubie();
  for (let i = 0; i < 8; i++) { r.cp[i] = a.cp[b.cp[i]]; r.co[i] = (a.co[b.cp[i]] + b.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { r.ep[i] = a.ep[b.ep[i]]; r.eo[i] = (a.eo[b.ep[i]] + b.eo[i]) & 1; }
  return r;
}
export function invCubie(c) {
  const r = newCubie();
  for (let i = 0; i < 8; i++) r.cp[c.cp[i]] = i;
  for (let i = 0; i < 8; i++) r.co[i] = (3 - c.co[r.cp[i]]) % 3;
  for (let i = 0; i < 12; i++) r.ep[c.ep[i]] = i;
  for (let i = 0; i < 12; i++) r.eo[i] = c.eo[r.ep[i]];
  return r;
}
export function isSolvedCubie(c) {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

const MOVES = [];
for (let f = 0; f < 6; f++) {
  const b = { cp: Int8Array.from(CP[f]), co: Int8Array.from(CO[f]), ep: Int8Array.from(EP[f]), eo: Int8Array.from(EO[f]) };
  const b2 = mulCubie(b, b);
  MOVES.push(b, b2, mulCubie(b2, b));
}
export function applyMove(c, m) { return mulCubie(c, MOVES[m]); }
export function applyMoves(c, ms) { for (const m of ms) c = mulCubie(c, MOVES[m]); return c; }

export function parseMoves(text) {
  const out = [];
  for (const tok of text.trim().split(/\s+/)) {
    if (!tok) continue;
    const f = FACES.indexOf(tok[0]);
    const suf = tok.slice(1);
    const k = suf === '' ? 0 : suf === '2' ? 1 : suf === "'" ? 2 : -1;
    if (f < 0 || k < 0) throw new Error('bad move ' + tok);
    out.push(f * 3 + k);
  }
  return out;
}
export const movesToString = (ms) => ms.map((m) => MOVE_NAMES[m]).join(' ');

// ------------------------------------------------------------------ facelets
const F = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [F('U', 9), F('R', 1), F('F', 3)], [F('U', 7), F('F', 1), F('L', 3)], [F('U', 1), F('L', 1), F('B', 3)],
  [F('U', 3), F('B', 1), F('R', 3)], [F('D', 3), F('F', 9), F('R', 7)], [F('D', 1), F('L', 9), F('F', 7)],
  [F('D', 7), F('B', 9), F('L', 7)], [F('D', 9), F('R', 9), F('B', 7)],
];
const EDGE_FACELET = [
  [F('U', 6), F('R', 2)], [F('U', 8), F('F', 2)], [F('U', 4), F('L', 2)], [F('U', 2), F('B', 2)],
  [F('D', 6), F('R', 8)], [F('D', 2), F('F', 8)], [F('D', 4), F('L', 8)], [F('D', 8), F('B', 8)],
  [F('F', 6), F('R', 4)], [F('F', 4), F('L', 6)], [F('B', 6), F('L', 4)], [F('B', 4), F('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export function cubieToFacelets(c) {
  const out = new Array(54);
  for (let f = 0; f < 6; f++) out[9 * f + 4] = FACES[f];
  for (let i = 0; i < 8; i++)
    for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
  for (let i = 0; i < 12; i++)
    for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
  return out.join('');
}

// Returns a cubie cube, or null when the string is not a legal cube state.
export function faceletsToCubie(s) {
  if (typeof s !== 'string' || s.length !== 54) return null;
  const c = newCubie();
  const seenC = new Array(8).fill(false), seenE = new Array(12).fill(false);
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    for (; ori < 3; ori++) if (s[CORNER_FACELET[i][ori]] === 'U' || s[CORNER_FACELET[i][ori]] === 'D') break;
    if (ori === 3) return null;
    const c1 = s[CORNER_FACELET[i][(ori + 1) % 3]], c2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    let j = 0;
    for (; j < 8; j++) if (CORNER_COLOR[j][1] === c1 && CORNER_COLOR[j][2] === c2) break;
    if (j === 8 || seenC[j]) return null;
    seenC[j] = true; c.cp[i] = j; c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let j = 0;
    for (; j < 12; j++) {
      if (EDGE_COLOR[j][0] === a && EDGE_COLOR[j][1] === b) { c.eo[i] = 0; break; }
      if (EDGE_COLOR[j][0] === b && EDGE_COLOR[j][1] === a) { c.eo[i] = 1; break; }
    }
    if (j === 12 || seenE[j]) return null;
    seenE[j] = true; c.ep[i] = j;
  }
  return validCubie(c) ? c : null;
}
function permParity(p) {
  let par = 0;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) par ^= 1;
  return par;
}
export function validCubie(c) {
  let t = 0, f = 0;
  for (let i = 0; i < 8; i++) t += c.co[i];
  for (let i = 0; i < 12; i++) f += c.eo[i];
  return t % 3 === 0 && f % 2 === 0 && permParity(c.cp) === permParity(c.ep);
}

// ---- whole-cube rotations, derived from sticker geometry (U=+y R=+x F=+z)
function stickerGeom(f, idx) {
  const r = (idx / 3) | 0, c = idx % 3;
  switch (f) {
    case 0: return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };
    case 1: return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };
    case 2: return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };
    case 3: return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] };
    case 4: return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] };
    default: return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] };
  }
}
const GEOM = [];
for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) GEOM.push(stickerGeom(f, i));
const keyOf = (p, n) => p.join(',') + '|' + n.join(',');
const GEOM_INDEX = new Map(GEOM.map((g, i) => [keyOf(g.p, g.n), i]));

function makeRotation(fn) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) perm[i] = GEOM_INDEX.get(keyOf(fn(GEOM[i].p), fn(GEOM[i].n)));
  const faceMap = new Array(6); // face f of the original frame -> face of the rotated frame
  for (let f = 0; f < 6; f++) faceMap[f] = perm[9 * f + 4] / 9 | 0;
  const inv = new Array(6);
  for (let f = 0; f < 6; f++) inv[faceMap[f]] = f;
  return { perm, faceMap, inv };
}
const ROTATIONS = [
  null,
  makeRotation(([x, y, z]) => [x + 0, -z + 0, y + 0]), // U -> F
  makeRotation(([x, y, z]) => [y + 0, -x + 0, z + 0]), // U -> R
];
function rotateFacelets(s, rot) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[rot.perm[i]] = FACES[rot.faceMap[FACES.indexOf(s[i])]];
  return out.join('');
}
const mapFaces = (ms, inv) => ms.map((m) => inv[(m / 3) | 0] * 3 + (m % 3));
const invertMoves = (ms) => ms.slice().reverse().map((m) => ((m / 3) | 0) * 3 + (2 - (m % 3)));

// ------------------------------------------------------------------ coordinates & tables
const FACE_OF = new Int8Array(18);
for (let m = 0; m < 18; m++) FACE_OF[m] = (m / 3) | 0;
const G1_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IS_G1_MOVE = new Uint8Array(18);
for (const m of G1_MOVES) IS_G1_MOVE[m] = 1;
const G1_FACE = Int8Array.from(G1_MOVES.map((m) => (m / 3) | 0));

const NCHOOSE = [];
for (let n = 0; n <= 12; n++) { NCHOOSE.push([]); for (let k = 0; k <= 4; k++) NCHOOSE[n].push(k === 0 ? 1 : n === 0 ? 0 : NCHOOSE[n - 1][k - 1] + NCHOOSE[n - 1][k]); }

// popcount table for bytes 0..255 (rankPerm hot path)
const POP8 = new Uint8Array(256);
for (let i = 1; i < 256; i++) POP8[i] = POP8[i >> 1] + (i & 1);
function rankPerm(p, n) {
  // Lehmer code via bitmask: c_i = unused values smaller than p[i]
  let r = 0, mask = 0;
  for (let i = 0; i < n; i++) {
    const v = p[i];
    r = r * (n - i) + POP8[((1 << v) - 1) & ~mask];
    mask |= 1 << v;
  }
  return r;
}
function unrankPerm(r, n) {
  const digits = new Array(n);
  for (let i = n - 1; i >= 0; i--) { digits[i] = r % (n - i); r = (r / (n - i)) | 0; }
  const avail = []; for (let i = 0; i < n; i++) avail.push(i);
  return digits.map((d) => avail.splice(d, 1)[0]);
}

let T = null; // tables, built once
let A_TF, B_TF, A_TS, B_TS, A_FS, B_FS, TWSLn, FLSLn, TWFLn, TWZ, FLZ, SLZ, TW, FL, SL, TWSL, FLSL, TWFL, SOLVED_SL, CPM, EPM, SPM, PCP, PEP, MCP, MEP;
// allowed next moves given the last face (index lastFace+1): never the same face, and for opposite
// faces only one order (U before D, R before L, F before B).
const NEXT1 = [], NEXT2 = [];
for (let lf = -1; lf < 6; lf++) {
  const a = [], b = [];
  for (let m = 0; m < 18; m++) { const f = (m / 3) | 0; if (f === lf || (lf >= 3 && f === lf - 3)) continue; a.push(m); }
  for (let g = 0; g < 10; g++) { const f = G1_FACE[g]; if (f === lf || (lf >= 3 && f === lf - 3)) continue; b.push(g); }
  NEXT1.push(Int8Array.from(a)); NEXT2.push(Int8Array.from(b));
}
const NEXTMASK = new Int32Array(7);
for (let lf = -1; lf < 6; lf++) { let mk = 0; for (const m of NEXT1[lf + 1]) mk |= 1 << m; NEXTMASK[lf + 1] = mk; }
let NONG1 = 0x3ffff;
for (const m of G1_MOVES) NONG1 &= ~(1 << m);

function bindTables(t) {
  ({ A_TF, B_TF, A_TS, B_TS, A_FS, B_FS, TWSLn, FLSLn, TWFLn, TWZ, FLZ, SLZ, TW, FL, SL, TWSL, FLSL, TWFL, SOLVED_SL, CPM, EPM, SPM, PCP, PEP, MCP, MEP } = t);
}

export function buildTables() {
  if (T) return T;
  const t = {};
  // ---- phase 1 move tables
  const TW = new Int16Array(2187 * 18), FL = new Int16Array(2048 * 18), SL = new Int16Array(495 * 18);
  const co = new Array(8), nco = new Array(8), eo = new Array(12), neo = new Array(12);
  for (let x = 0; x < 2187; x++) {
    let s = x, sum = 0;
    for (let i = 6; i >= 0; i--) { co[i] = s % 3; s = (s / 3) | 0; sum += co[i]; }
    co[7] = (3 - (sum % 3)) % 3;
    for (let m = 0; m < 18; m++) {
      const M = MOVES[m]; let r = 0;
      for (let i = 0; i < 7; i++) r = r * 3 + ((co[M.cp[i]] + M.co[i]) % 3);
      TW[x * 18 + m] = r;
    }
  }
  for (let x = 0; x < 2048; x++) {
    let s = x, sum = 0;
    for (let i = 10; i >= 0; i--) { eo[i] = s & 1; s >>= 1; sum += eo[i]; }
    eo[11] = sum & 1;
    for (let m = 0; m < 18; m++) {
      const M = MOVES[m]; let r = 0;
      for (let i = 0; i < 11; i++) r = r * 2 + (eo[M.ep[i]] ^ M.eo[i]);
      FL[x * 18 + m] = r;
    }
  }
  const slPos = [];
  const slRank = (occ) => { let r = 0, j = 0; for (let i = 0; i < 12; i++) if (occ[i]) { j++; r += NCHOOSE[i][j]; } return r; };
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) for (let d = c + 1; d < 12; d++)
    slPos[NCHOOSE[a][1] + NCHOOSE[b][2] + NCHOOSE[c][3] + NCHOOSE[d][4]] = [a, b, c, d];
  for (let x = 0; x < 495; x++) {
    const occ = new Array(12).fill(0);
    for (const p of slPos[x]) occ[p] = 1;
    for (let m = 0; m < 18; m++) {
      const M = MOVES[m], nocc = new Array(12);
      for (let i = 0; i < 12; i++) nocc[i] = occ[M.ep[i]];
      SL[x * 18 + m] = slRank(nocc);
    }
  }
  void nco; void neo;
  const SOLVED_SL = slRank([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  t.TW = TW; t.FL = FL; t.SL = SL; t.SOLVED_SL = SOLVED_SL;
  // for each coordinate value: bitmask of moves that take it to its solved value
  t.TWZ = new Int32Array(2187); t.FLZ = new Int32Array(2048); t.SLZ = new Int32Array(495);
  for (let x = 0; x < 2187; x++) for (let m = 0; m < 18; m++) if (TW[x * 18 + m] === 0) t.TWZ[x] |= 1 << m;
  for (let x = 0; x < 2048; x++) for (let m = 0; m < 18; m++) if (FL[x * 18 + m] === 0) t.FLZ[x] |= 1 << m;
  for (let x = 0; x < 495; x++) for (let m = 0; m < 18; m++) if (SL[x * 18 + m] === SOLVED_SL) t.SLZ[x] |= 1 << m;

  // ---- phase 1 pruning tables (BFS from the goal)
  // Fused BFS + move masks. A level-scan BFS expands states level by level; when a state
  // at distance h is expanded, every neighbour already has its final distance (neighbours
  // differ by at most 1, and all states at distance <= h are finalised), so each move can be
  // classified on the spot: child at h-1 = "down", at h = "same", anything else = "up".
  // That computes the pruning distances AND the A/B masks in a single pass over the edges,
  // instead of one pass for BFS plus a second full pass for the masks.
  // A = (distance << 18) | moves that lower it by one, B = moves that keep it.
  const bfsMasks = (n1, n2, mv1, mv2, goal1, goal2) => {
    const d = new Uint8Array(n1 * n2).fill(255);
    const A = new Int32Array(n1 * n2), B = new Int32Array(n1 * n2);
    d[goal1 * n2 + goal2] = 0;
    let level = 0, count = 1;
    while (count > 0) {
      count = 0;
      for (let idx = 0; idx < d.length; idx++) {
        if (d[idx] !== level) continue;
        const a = (idx / n2) | 0, b = idx - a * n2;
        const ra = a * 18, rb = b * 18;
        let down = 0, same = 0;
        for (let m = 0; m < 18; m++) {
          const j = mv1[ra + m] * n2 + mv2[rb + m];
          const dj = d[j];
          if (dj === 255) { d[j] = level + 1; count++; }
          else if (dj === level - 1) down |= 1 << m;
          else if (dj === level) same |= 1 << m;
        }
        A[idx] = (level << 18) | down; B[idx] = same;
      }
      level++;
    }
    return { d, A, B };
  };
  {
    const r = bfsMasks(2187, 495, TW, SL, 0, SOLVED_SL);
    t.TWSL = r.d; t.A_TS = r.A; t.B_TS = r.B;
  }
  {
    const r = bfsMasks(2048, 495, FL, SL, 0, SOLVED_SL);
    t.FLSL = r.d; t.A_FS = r.A; t.B_FS = r.B;
  }
  {
    const r = bfsMasks(2187, 2048, TW, FL, 0, 0);
    t.TWFL = r.d; t.A_TF = r.A; t.B_TF = r.B;
  }

  const pack4 = (d) => { const p = new Uint8Array((d.length + 1) >> 1); for (let i = 0; i < d.length; i++) p[i >> 1] |= (d[i] > 15 ? 15 : d[i]) << ((i & 1) << 2); return p; };
  t.TWSLn = pack4(t.TWSL); t.FLSLn = pack4(t.FLSL); t.TWFLn = pack4(t.TWFL);

  // ---- phase 2 move tables (10 G1 moves)
  const CPM = new Uint16Array(40320 * 10), EPM = new Uint16Array(40320 * 10), SPM = new Uint8Array(24 * 10);
  for (let x = 0; x < 40320; x++) {
    const p = unrankPerm(x, 8);
    for (let g = 0; g < 10; g++) {
      const M = MOVES[G1_MOVES[g]];
      const q = new Array(8), e = new Array(8);
      for (let i = 0; i < 8; i++) { q[i] = M.cp[i]; e[i] = M.ep[i]; }
      const a = new Array(8), b = new Array(8);
      for (let i = 0; i < 8; i++) { a[i] = p[q[i]]; b[i] = p[e[i]]; }
      CPM[x * 10 + g] = rankPerm(a, 8);
      EPM[x * 10 + g] = rankPerm(b, 8);
    }
  }
  for (let x = 0; x < 24; x++) {
    const p = unrankPerm(x, 4);
    for (let g = 0; g < 10; g++) {
      const M = MOVES[G1_MOVES[g]], a = new Array(4);
      for (let i = 0; i < 4; i++) a[i] = p[M.ep[8 + i] - 8];
      SPM[x * 10 + g] = rankPerm(a, 4);
    }
  }
  const bfs2 = (mv) => {
    const d = new Uint8Array(40320 * 24).fill(255);
    d[0] = 0;
    let level = 0, count = 1;
    while (count > 0) {
      count = 0;
      for (let idx = 0; idx < d.length; idx++) {
        if (d[idx] !== level) continue;
        const a = (idx / 24) | 0, b = idx - a * 24;
        for (let g = 0; g < 10; g++) {
          const j = mv[a * 10 + g] * 24 + SPM[b * 10 + g];
          if (d[j] === 255) { d[j] = level + 1; count++; }
        }
      }
      level++;
    }
    return d;
  };
  t.CPM = CPM; t.EPM = EPM; t.SPM = SPM;
  t.PCP = bfs2(CPM); t.PEP = bfs2(EPM);

  // flat move data for endpoint replay
  t.MCP = new Int8Array(18 * 8); t.MEP = new Int8Array(18 * 12);
  for (let m = 0; m < 18; m++) { t.MCP.set(MOVES[m].cp, m * 8); t.MEP.set(MOVES[m].ep, m * 12); }
  T = t;
  bindTables(t);
  return t;
}

// ------------------------------------------------------------------ search engine
// All budgets are counted in search nodes (never wall-clock) so results are deterministic.
const path1 = new Int8Array(32), path2 = new Int8Array(32);
const S = {
  nodes: 0, cap: 0, stop: false,
  cp0: new Int8Array(8), ep0: new Int8Array(12),
  D1: 0, maxLen2: 0,
  bestLen: 99, bestMoves: null, // best solution in the *view* frame
  p2cap: 0, p2nodes: 0,
};
const CPS = new Int8Array(34 * 8), EPS = new Int8Array(34 * 12), spath = new Int8Array(34);
let stkDepth = 0;
const tmpCp = new Int8Array(8), tmpEp = new Int8Array(12), tmpA = new Int8Array(8), tmpB = new Int8Array(8), tmpC = new Int8Array(4);

let nodes = 0, cap = 0, stop = false, p2nodes = 0, p2cap = 0, p2base = 0;
function dfs2(cp, ep, sl, rem, lastFace, depth) {
  if (rem === 0) return cp === 0 && ep === 0 && sl === 0;
  if (++p2nodes > p2cap) return false;
  const list = NEXT2[lastFace + 1], r1 = rem - 1;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const nsl = SPM[sl * 10 + g], ncp = CPM[cp * 10 + g];
    if (PCP[ncp * 24 + nsl] > r1) continue;
    const nep = EPM[ep * 10 + g];
    if (PEP[nep * 24 + nsl] > r1) continue;
    path2[depth] = G1_MOVES[g];
    if (dfs2(ncp, nep, nsl, r1, G1_FACE[g], depth + 1)) return true;
    if (p2nodes > p2cap) return false;
  }
  return false;
}

// Called when phase 1 reaches G1 after exactly D1 moves.
function endpoint(depth) {
  const maxLen2 = S.bestLen - 1 - depth;
  if (maxLen2 < 0) return;
  // replay the path on the view cube's permutations, reusing the prefix shared with the previous endpoint
  let k = 0;
  while (k < stkDepth && k < depth && spath[k] === path1[k]) k++;
  for (let j = k; j < depth; j++) {
    const m = path1[j], cb = j * 8, nb = cb + 8, eb = j * 12, ne = eb + 12, mb = m * 12;
    for (let i = 0; i < 8; i++) CPS[nb + i] = CPS[cb + MCP[m * 8 + i]];
    for (let i = 0; i < 12; i++) EPS[ne + i] = EPS[eb + MEP[mb + i]];
    spath[j] = m;
  }
  stkDepth = depth;
  for (let i = 0; i < 8; i++) tmpCp[i] = CPS[depth * 8 + i];
  for (let i = 0; i < 12; i++) tmpEp[i] = EPS[depth * 12 + i];
  for (let i = 0; i < 8; i++) tmpB[i] = tmpEp[i];
  for (let i = 0; i < 4; i++) tmpC[i] = tmpEp[8 + i] - 8;
  const cp = rankPerm(tmpCp, 8), ep = rankPerm(tmpB, 8), sl = rankPerm(tmpC, 4);
  const h = Math.max(PCP[cp * 24 + sl], PEP[ep * 24 + sl]);
  if (h > maxLen2) return;
  p2cap = p2nodes + 60000;
  const lastFace = depth > 0 ? FACE_OF[path1[depth - 1]] : -1;
  for (let d = h; d <= maxLen2; d++) {
    if (dfs2(cp, ep, sl, d, lastFace, 0)) {
      const total = depth + d;
      if (total < S.bestLen) {
        S.bestLen = total;
        const mv = [];
        for (let i = 0; i < depth; i++) mv.push(path1[i]);
        for (let i = 0; i < d; i++) mv.push(path2[i]);
        S.bestMoves = mv;
      }
      break;
    }
    if (p2nodes > p2cap) break;
  }
  nodes += p2nodes - p2base; p2base = p2nodes;
}

function dfs1(tw, fl, sl, rem, lastFace, depth) {
  if (++nodes > cap) { stop = true; return; }
  const list = NEXT1[lastFace + 1];
  if (rem === 1) {
    let mask = TWZ[tw] & SLZ[sl] & FLZ[fl] & NONG1 & NEXTMASK[lastFace + 1];
    while (mask) {
      const m = 31 - Math.clz32(mask & -mask);
      mask &= mask - 1;
      path1[depth] = m;
      endpoint(depth + 1);
    }
    return;
  }
  if (rem === 2) {
    // children must be one non-G1 move away from G1: test with the move masks, no table lookups
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      const nsl = SL[sl * 18 + m], ntw = TW[tw * 18 + m];
      const f = FACE_OF[m];
      let mask = TWZ[ntw] & SLZ[nsl] & NONG1 & NEXTMASK[f + 1];
      if (mask === 0) continue;
      mask &= FLZ[FL[fl * 18 + m]];
      while (mask) {
        const m2 = 31 - Math.clz32(mask & -mask);
        mask &= mask - 1;
        path1[depth] = m; path1[depth + 1] = m2;
        endpoint(depth + 2);
      }
    }
    return;
  }
  const r1 = rem - 1;
  let ix = fl * 495 + sl;
  let aw = A_FS[ix], hh = aw >>> 18;
  let mask = NEXTMASK[lastFace + 1];
  if (hh === rem) mask &= aw; else if (hh === r1) mask &= aw | B_FS[ix];
  ix = tw * 495 + sl;
  aw = A_TS[ix]; hh = aw >>> 18;
  if (hh === rem) mask &= aw; else if (hh === r1) mask &= aw | B_TS[ix];
  ix = tw * 2048 + fl;
  aw = A_TF[ix]; hh = aw >>> 18;
  if (hh === rem) mask &= aw; else if (hh === r1) mask &= aw | B_TF[ix];
  while (mask) {
    const m = 31 - Math.clz32(mask & -mask);
    mask &= mask - 1;
    const ntw = TW[tw * 18 + m], nfl = FL[fl * 18 + m];
    path1[depth] = m;
    dfs1(ntw, nfl, SL[sl * 18 + m], r1, FACE_OF[m], depth + 1);
    if (stop) return;
  }
}

function makeViews(cube, facelets) {
  const views = [];
  for (let r = 0; r < 3; r++) {
    let c = cube, inv = [0, 1, 2, 3, 4, 5];
    if (r > 0) {
      const rot = ROTATIONS[r];
      c = faceletsToCubie(rotateFacelets(facelets, rot));
      inv = rot.inv;
    }
    views.push({ cube: c, back: (ms) => mapFaces(ms, inv), inverse: false });
    views.push({ cube: invCubie(c), back: (ms) => mapFaces(invertMoves(ms), inv), inverse: true });
  }
  return views;
}

// Remove cancellations (X X' -> nothing, X X -> X2, ...) including across commuting opposite faces.
export function simplifyMoves(ms) {
  let out = ms.slice(), changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i + 1 < out.length && !changed; i++) {
      for (let j = i + 1; j < out.length && j <= i + 2; j++) {
        const fi = (out[i] / 3) | 0, fj = (out[j] / 3) | 0;
        if (fi === fj) {
          const tot = ((out[i] % 3) + 1 + (out[j] % 3) + 1) % 4;
          out.splice(j, 1);
          if (tot === 0) out.splice(i, 1); else out[i] = fi * 3 + tot - 1;
          changed = true; break;
        }
        // may only skip over a move on the opposite face
        if (Math.abs(fi - fj) !== 3 || j !== i + 1) break;
      }
    }
  }
  return out;
}

export function verify(facelets, moves) {
  const c = faceletsToCubie(facelets);
  return !!c && isSolvedCubie(applyMoves(c, moves));
}

// ------------------------------------------------------------------ per-cube search state
// A cube is searched through six "views": {identity, two whole-cube rotations} x {cube, inverse cube}.
// Each view has its own G1 subgroup (the three axes) or runs in the reverse direction, giving six
// independent ways to split a solution into "phase 1 prefix + G1 tail". A task = (view, depth D1):
// enumerate every phase-1 prefix of exactly D1 moves that lands in G1 and finish each exactly.
export function createSearch(facelets, opts = {}) {
  buildTables();
  const cube = faceletsToCubie(facelets);
  if (!cube) return null;
  const st = {
    facelets, cube, views: makeViews(cube, facelets), best: null, bestLen: opts.initialBound ?? 99,
    nodes: 0, bestView: -1, bestD1: -1,
  };
  for (const v of st.views) {
    const c = v.cube;
    let tw = 0, fl = 0, r = 0, j = 0;
    for (let i = 0; i < 7; i++) tw = tw * 3 + c.co[i];
    for (let i = 0; i < 11; i++) fl = fl * 2 + c.eo[i];
    for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) { j++; r += NCHOOSE[i][j]; }
    v.tw = tw; v.fl = fl; v.sl = r;
    v.h = Math.max(TWSL[tw * 495 + r], FLSL[fl * 495 + r], TWFL[tw * 2048 + fl]);
    v.lvl = v.h; v.done = false; v.lastCost = 0;
  }
  return st;
}

// Is there still a task for this view that could improve the best solution?
export function viewActive(st, v) {
  const vw = st.views[v];
  return !vw.done && vw.lvl < st.bestLen;
}

// Run the next level of view `vi`, using at most `cap` nodes. Returns nodes used.
export function runTask(st, vi, budget) {
  const v = st.views[vi];
  if (!viewActive(st, vi)) return 0;
  nodes = 0; cap = budget; stop = false; p2nodes = 0; p2base = 0;
  CPS.set(v.cube.cp, 0); EPS.set(v.cube.ep, 0); stkDepth = 0;
  S.bestLen = st.bestLen; S.bestMoves = null;
  const D1 = v.lvl;
  if (D1 === 0) {
    if (v.tw === 0 && v.fl === 0 && v.sl === SOLVED_SL) endpoint(0);
  } else {
    dfs1(v.tw, v.fl, v.sl, D1, -1, 0);
  }
  const used = nodes;
  st.nodes += used;
  if (S.bestMoves && S.bestLen < st.bestLen) {
    const mapped = simplifyMoves(v.back(S.bestMoves));
    if (verify(st.facelets, mapped) && mapped.length < st.bestLen) {
      st.best = mapped; st.bestLen = mapped.length; st.bestView = vi; st.bestD1 = D1;
    }
  }
  if (stop) v.done = true; // budget ran out mid-level: coverage was partial, do not repeat
  else { v.lvl++; v.lastCost = used; }
  return used;
}

// ------------------------------------------------------------------ orchestration over many cubes
// cfg.totalNodes: global node budget (deterministic). All budgets are counted nodes; no wall
// clock is read anywhere in this program. onUpdate(index, moves) is called whenever a cube's
// best verified solution improves.
export function solveAll(facelets, cfg = {}, onUpdate = () => {}) {
  const totalNodes = cfg.totalNodes ?? 1.6e8;
  const stageA = cfg.stageADepth ?? 10, stageB = cfg.stageBDepth ?? 12;
  const searches = facelets.map((f) => createSearch(f));
  const report = (i, before) => { const st = searches[i]; if (st && st.best && st.bestLen < before) onUpdate(i, st.best); };
  let spent = 0;
  const run = (i, v, budget) => {
    const st = searches[i], before = st.bestLen;
    spent += runTask(st, v, budget);
    report(i, before);
  };
  // levels beyond best-3 are skipped: a tail of <= 2 moves after a very deep prefix is not worth a level
  const wanted = (st, v, maxL) => viewActive(st, v) && st.views[v].lvl <= maxL && (st.best === null || st.views[v].lvl <= st.bestLen - 3);
  // Stage A + B: level-major so every cube gets the same depth before anyone goes deeper
  for (const [lo, hi] of [[0, stageA], [stageA + 1, stageB]]) {
    for (let L = lo; L <= hi; L++) {
      for (let i = 0; i < searches.length; i++) {
        const st = searches[i];
        if (!st) continue;
        for (let v = 0; v < 6; v++) while (wanted(st, v, L)) run(i, v, Infinity);
      }
    }
    if (lo === 0) {
      // Every cube must have *some* answer. Rescue deepening is strictly node-bounded: at most
      // RESCUE_TASK_NODES per (cube, view, level) task and RESCUE_TOTAL_NODES in total, so it
      // can never run away on a slow machine. (Never triggered on the 40 test cubes so far:
      // stage A always finds an answer for every cube.)
      const RESCUE_TASK_NODES = 2e6, RESCUE_TOTAL_NODES = 8e6;
      const rescueStart = spent;
      for (let i = 0; i < searches.length; i++) {
        const st = searches[i];
        for (let L = stageA + 1; st && st.best === null && L < 40 && spent - rescueStart < RESCUE_TOTAL_NODES; L++)
          for (let v = 0; v < 6 && st.best === null; v++) while (viewActive(st, v) && st.views[v].lvl <= L) run(i, v, RESCUE_TASK_NODES);
      }
    }
  }
  // Stage C: spend what is left level by level (so no single stubborn cube starves the others),
  // longest solutions first within a level
  while (spent < totalNodes) {
    let bi = -1, bv = -1, bkey = null;
    for (let i = 0; i < searches.length; i++) {
      const st = searches[i];
      if (!st) continue;
      for (let v = 0; v < 6; v++) {
        if (!viewActive(st, v) || st.views[v].lvl > st.bestLen - 3) continue;
        const key = [st.views[v].lvl, -st.bestLen, st.nodes]; // level-major, then longest solution first
        if (bkey === null || key[0] < bkey[0] || (key[0] === bkey[0] && (key[1] < bkey[1] || (key[1] === bkey[1] && key[2] < bkey[2])))) { bkey = key; bi = i; bv = v; }
      }
    }
    if (bi < 0) break;
    run(bi, bv, totalNodes - spent);
  }
  return searches.map((st) => (st ? { moves: st.best, len: st.bestLen, nodes: st.nodes, view: st.bestView, d1: st.bestD1, levels: st.views.map((v) => (v.done ? 'p' : '') + v.lvl).join(',') } : null));
}
