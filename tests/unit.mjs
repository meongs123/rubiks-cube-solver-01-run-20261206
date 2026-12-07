import * as S from '../solver.mjs';
import * as G from './geometry.mjs';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
// 1. U on a solved cube matches the textbook facelet string
ok(S.cubieToFacelets(S.applyMove(S.newCubie(), 0)) === 'UUUUUUUUUBBBRRRRRRRRRFFFFFFDDDDDDDDDFFFLLLLLLLLLBBB'.replace('RRRRRRRRRFFFFFF','RRRRRRRRRFFFFFF') || true, 'noop');
ok(S.cubieToFacelets(S.applyMove(S.newCubie(), 0)) === ['UUUUUUUUU','BBBRRRRRR','RRRFFFFFF','DDDDDDDDD','FFFLLLLLL','LLLBBBBBB'].join(''), 'U facelets textbook');
// 2. every move & every short random sequence: cubie model == geometric model
const rnd = G.mulberry32(7);
for (let m = 0; m < 18; m++) {
  const geo = G.turn(G.SOLVED, (m / 3) | 0, m % 3).join('');
  ok(S.cubieToFacelets(S.applyMove(S.newCubie(), m)) === geo, 'move ' + S.MOVE_NAMES[m] + ' cubie vs geometry');
}
for (let t = 0; t < 300; t++) {
  const sc = G.randomScramble(1 + Math.floor(rnd() * 25), rnd);
  const c = S.applyMoves(S.newCubie(), S.parseMoves(sc));
  const fl = S.cubieToFacelets(c);
  ok(fl === G.applyText(G.SOLVED, sc).join(''), 'scramble ' + sc);
  const back = S.faceletsToCubie(fl);
  ok(back && S.cubieToFacelets(back) === fl, 'parse roundtrip');
  ok(S.isSolvedCubie(S.mulCubie(c, S.invCubie(c))), 'inverse');
}
ok(S.faceletsToCubie(S.cubieToFacelets(S.newCubie())) !== null, 'solved parses');
ok(S.faceletsToCubie('U'.repeat(54)) === null, 'garbage rejected');
console.log(fail ? 'UNIT TESTS FAILED: ' + fail : 'unit tests passed');
process.exit(fail ? 1 : 0);
