// Local move solver. Plain search, no Claude. It answers three questions:
//   fullyPlaceable: can every offered piece be placed, in some order?
//   bestPlan:       what is a good way to place the offered pieces?
//   evaluate:       how healthy is this board?
import { N, canPlace, step } from './board.js';
import { byId } from './pieces.js';

const pop8 = (x) => {
  let n = 0;
  while (x) { x &= x - 1; n++; }
  return n;
};

function fitsAnywhere(rows, piece) {
  for (let r = 0; r <= N - piece.h; r++) {
    for (let c = 0; c <= N - piece.w; c++) if (canPlace(rows, piece, r, c)) return true;
  }
  return false;
}

// Higher is better: open space, few pockets, smooth edges, room for big pieces.
export function evaluate(rows) {
  let empty = 0;
  let holes = 0;
  let rough = 0;
  for (let r = 0; r < N; r++) {
    const row = rows[r];
    const up = r > 0 ? rows[r - 1] : 0xff;
    const dn = r < N - 1 ? rows[r + 1] : 0xff;
    for (let c = 0; c < N; c++) {
      if ((row >> c) & 1) continue;
      empty++;
      let n = 0;
      if (c === 0 || (row >> (c - 1)) & 1) n++;
      if (c === N - 1 || (row >> (c + 1)) & 1) n++;
      if ((up >> c) & 1) n++;
      if ((dn >> c) & 1) n++;
      if (n === 4) holes += 3;
      else if (n === 3) holes += 1;
    }
    rough += pop8((row ^ (row >> 1)) & 0x7f);
    if (r < N - 1) rough += pop8(row ^ rows[r + 1]);
  }
  let room = 0;
  if (fitsAnywhere(rows, byId.sq3)) room += 10;
  if (fitsAnywhere(rows, byId.h5)) room += 4;
  if (fitsAnywhere(rows, byId.v5)) room += 4;
  return empty - holes * 3 - rough * 0.5 + room;
}

// Depth-first search over orderings and positions. Returns the first full
// sequence [{k, r, c}] found (k indexes into `pieces`), or null.
export function fullyPlaceable(rows, pieces) {
  const n = pieces.length;
  const seq = [];
  const dfs = (board, used) => {
    if (seq.length === n) return true;
    const tried = new Set();
    for (let k = 0; k < n; k++) {
      if (used & (1 << k)) continue;
      const p = pieces[k];
      if (tried.has(p.id)) continue;
      tried.add(p.id);
      for (let r = 0; r <= N - p.h; r++) {
        for (let c = 0; c <= N - p.w; c++) {
          if (!canPlace(board, p, r, c)) continue;
          seq.push({ k, r, c });
          if (dfs(step(board, p, r, c).rows, used | (1 << k))) return true;
          seq.pop();
        }
      }
    }
    return false;
  };
  return dfs(rows, 0) ? seq.slice() : null;
}

// Beam search over orderings. Returns { moves, complete }. If the beam
// fails to place everything but a full sequence exists, that sequence is
// returned so a hint never walks the player into a dead end.
export function bestPlan(rows, pieces, beam = 24) {
  const n = pieces.length;
  let states = [{ rows, used: 0, moves: [], gain: 0, val: 0 }];
  let deepest = states[0];
  for (let depth = 0; depth < n; depth++) {
    const next = [];
    for (const s of states) {
      const tried = new Set();
      for (let k = 0; k < n; k++) {
        if (s.used & (1 << k)) continue;
        const p = pieces[k];
        if (tried.has(p.id)) continue;
        tried.add(p.id);
        for (let r = 0; r <= N - p.h; r++) {
          for (let c = 0; c <= N - p.w; c++) {
            if (!canPlace(s.rows, p, r, c)) continue;
            const res = step(s.rows, p, r, c);
            const gain = s.gain + res.lines * res.lines * 10;
            next.push({
              rows: res.rows,
              used: s.used | (1 << k),
              moves: s.moves.concat({ k, r, c }),
              gain,
              val: evaluate(res.rows) + gain * 0.5,
            });
          }
        }
      }
    }
    if (!next.length) break;
    next.sort((a, b) => b.val - a.val);
    states = next.slice(0, beam);
    deepest = states[0];
  }
  if (deepest.moves.length < n) {
    const seq = fullyPlaceable(rows, pieces);
    if (seq) return { moves: seq, complete: true };
  }
  return { moves: deepest.moves, complete: deepest.moves.length === n };
}
