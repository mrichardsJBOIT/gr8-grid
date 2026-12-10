// Piece library. Pieces are fixed shapes; the player cannot rotate them,
// so each orientation is its own piece. `#` is a filled cell.
const DEFS = [
  // id, family, tier (1 easy .. 3 hard), rows
  ['dot', 'bar', 1, ['#']],
  ['h2', 'bar', 1, ['##']],
  ['v2', 'bar', 1, ['#', '#']],
  ['h3', 'bar', 1, ['###']],
  ['v3', 'bar', 1, ['#', '#', '#']],
  ['h4', 'bar', 2, ['####']],
  ['v4', 'bar', 2, ['#', '#', '#', '#']],
  ['h5', 'bar', 3, ['#####']],
  ['v5', 'bar', 3, ['#', '#', '#', '#', '#']],
  ['sq2', 'block', 2, ['##', '##']],
  ['r23', 'block', 3, ['###', '###']],
  ['r32', 'block', 3, ['##', '##', '##']],
  ['sq3', 'block', 3, ['###', '###', '###']],
  ['c2a', 'nook', 1, ['#.', '##']],
  ['c2b', 'nook', 1, ['.#', '##']],
  ['c2c', 'nook', 1, ['##', '#.']],
  ['c2d', 'nook', 1, ['##', '.#']],
  ['c3a', 'corner', 3, ['#..', '#..', '###']],
  ['c3b', 'corner', 3, ['..#', '..#', '###']],
  ['c3c', 'corner', 3, ['###', '#..', '#..']],
  ['c3d', 'corner', 3, ['###', '..#', '..#']],
  ['l4a', 'ell', 2, ['#.', '#.', '##']],
  ['l4b', 'ell', 2, ['.#', '.#', '##']],
  ['l4c', 'ell', 2, ['##', '#.', '#.']],
  ['l4d', 'ell', 2, ['##', '.#', '.#']],
  ['l4e', 'ell', 2, ['#..', '###']],
  ['l4f', 'ell', 2, ['..#', '###']],
  ['l4g', 'ell', 2, ['###', '#..']],
  ['l4h', 'ell', 2, ['###', '..#']],
  ['t4a', 'tee', 2, ['###', '.#.']],
  ['t4b', 'tee', 2, ['.#.', '###']],
  ['t4c', 'tee', 2, ['#.', '##', '#.']],
  ['t4d', 'tee', 2, ['.#', '##', '.#']],
  ['s4a', 'step', 2, ['.##', '##.']],
  ['s4b', 'step', 2, ['##.', '.##']],
  ['s4c', 'step', 2, ['#.', '##', '.#']],
  ['s4d', 'step', 2, ['.#', '##', '#.']],
];

export const FAMILIES = ['bar', 'block', 'nook', 'corner', 'ell', 'tee', 'step'];

function build([id, family, tier, rows]) {
  const h = rows.length;
  const w = rows[0].length;
  const cells = [];
  const masks = [];
  for (let r = 0; r < h; r++) {
    let m = 0;
    for (let c = 0; c < w; c++) {
      if (rows[r][c] === '#') {
        m |= 1 << c;
        cells.push([r, c]);
      }
    }
    masks.push(m);
  }
  return Object.freeze({
    id, family, tier, w, h, cells, masks,
    size: cells.length,
    colour: FAMILIES.indexOf(family) + 1, // 1..7, 0 means empty
  });
}

export const PIECES = DEFS.map(build);
export const byId = Object.fromEntries(PIECES.map((p) => [p.id, p]));
export const familySize = PIECES.reduce((acc, p) => {
  acc[p.family + p.tier] = (acc[p.family + p.tier] || 0) + 1;
  return acc;
}, {});
