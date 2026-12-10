// Browser storage for best scores and settings only. Storage can be
// missing or throw inside an artifact frame, so every access is guarded.
const KEY = 'gr8grid.v1';
let mem = {};

export const store = {
  load() {
    try {
      mem = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      mem = {};
    }
    return mem;
  },
  get(k, fallback) {
    return k in mem ? mem[k] : fallback;
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem(KEY, JSON.stringify(mem));
    } catch {
      /* play on without saved data */
    }
  },
};
