// Board maths. A board is an array of 8 row bitmasks; bit c of rows[r] is
// set when cell (r, c) is filled. Nothing here touches the DOM.
export const N = 8;
export const FULL = 0xff;

export const emptyRows = () => [0, 0, 0, 0, 0, 0, 0, 0];

export function canPlace(rows, piece, r, c) {
  if (r < 0 || c < 0 || r + piece.h > N || c + piece.w > N) return false;
  for (let i = 0; i < piece.h; i++) {
    if (rows[r + i] & (piece.masks[i] << c)) return false;
  }
  return true;
}

export function findClears(rows) {
  const fullRows = [];
  const fullCols = [];
  let colAnd = FULL;
  for (let r = 0; r < N; r++) {
    if (rows[r] === FULL) fullRows.push(r);
    colAnd &= rows[r];
  }
  for (let c = 0; c < N; c++) if ((colAnd >> c) & 1) fullCols.push(c);
  return { fullRows, fullCols };
}

// Place a piece and clear any full rows and columns. Assumes canPlace.
export function step(rows, piece, r, c) {
  const out = rows.slice();
  for (let i = 0; i < piece.h; i++) out[r + i] |= piece.masks[i] << c;
  const { fullRows, fullCols } = findClears(out);
  const lines = fullRows.length + fullCols.length;
  if (lines) {
    let colMask = 0;
    for (const col of fullCols) colMask |= 1 << col;
    for (const row of fullRows) out[row] = 0;
    for (let i = 0; i < N; i++) out[i] &= ~colMask & FULL;
  }
  return { rows: out, lines, fullRows, fullCols };
}

export function anyFit(rows, piece) {
  for (let r = 0; r <= N - piece.h; r++) {
    for (let c = 0; c <= N - piece.w; c++) {
      if (canPlace(rows, piece, r, c)) return true;
    }
  }
  return false;
}

export function countEmpty(rows) {
  let n = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) if (!((rows[r] >> c) & 1)) n++;
  }
  return n;
}
