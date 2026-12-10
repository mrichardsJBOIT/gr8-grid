// Seeded piece generator with a rule-based difficulty curve and the
// fairness guarantee: every set it deals can be fully placed, in some
// order, on the board it was dealt for.
import { PIECES, byId, familySize } from './pieces.js';
import { countEmpty, anyFit } from './board.js';
import { mulberry32, mix } from './rng.js';
import { fullyPlaceable } from './solver.js';

export const difficultyAt = (round) => Math.min(1, Math.max(0, (round - 1) / 45));

const lerp = (a, b, t) => a + (b - a) * t;

function weightOf(piece, d, relief, smallOnly) {
  if (smallOnly && piece.size > 3) return 0;
  let w;
  if (piece.tier === 1) w = lerp(1.0, 0.55, d);
  else if (piece.tier === 2) w = 1.0;
  else w = lerp(0.35, 1.0, d);
  if (relief) w *= piece.tier === 1 ? 2.5 : piece.tier === 3 ? 0.3 : 1;
  if (piece.id === 'dot') w *= 0.5;
  // Spread a family's weight across its orientations.
  return w / familySize[piece.family + piece.tier];
}

function pick(rng, weights, total) {
  let x = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    x -= weights[i];
    if (x <= 0) return PIECES[i];
  }
  return PIECES[PIECES.length - 1];
}

// Returns { ids: [id, id, id], attempts, relief }.
export function dealSet(rows, seed, round) {
  const rng = mulberry32(mix(seed, round));
  const d = difficultyAt(round);
  const tight = countEmpty(rows) < 22;
  for (let attempt = 0; attempt < 24; attempt++) {
    const relief = tight || attempt >= 8;
    const smallOnly = attempt >= 16;
    const weights = PIECES.map((p) => weightOf(p, d, relief, smallOnly));
    const total = weights.reduce((a, b) => a + b, 0);
    const set = [pick(rng, weights, total), pick(rng, weights, total), pick(rng, weights, total)];
    if (fullyPlaceable(rows, set)) {
      return { ids: set.map((p) => p.id), attempts: attempt + 1, relief };
    }
  }
  // Three single cells always fit: a board with one empty cell clears when it is filled.
  return { ids: ['dot', 'dot', 'dot'], attempts: 25, relief: true };
}

// A replacement for a swapped piece. It is chosen so the pieces still on
// offer, plus the new one, can all be placed in some order. If the other
// pieces cannot be placed whatever arrives, the new one at least fits.
// `n` is how many swaps this game has used, which keeps the choice seeded.
export function dealSwap(rows, seed, round, n, others, avoidId) {
  const rng = mulberry32(mix(seed ^ 0x5bd1e995, round * 64 + n));
  const d = difficultyAt(round);
  const tight = countEmpty(rows) < 22;
  let fitsOnly = null;
  for (let attempt = 0; attempt < 30; attempt++) {
    const weights = PIECES.map((p) => weightOf(p, d, tight || attempt >= 6, attempt >= 18));
    const total = weights.reduce((a, b) => a + b, 0);
    const p = pick(rng, weights, total);
    if (p.id === avoidId) continue;
    if (fullyPlaceable(rows, [...others, p])) return p.id;
    if (!fitsOnly && anyFit(rows, p)) fitsOnly = p.id;
  }
  return fitsOnly || 'dot';
}

export const piecesOf = (ids) => ids.map((id) => byId[id]);
