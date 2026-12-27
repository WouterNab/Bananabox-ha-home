// Rekenwerk van Bananabox Huis. Alles in centimeters, zonder scherm, zodat het los te testen is.
// Muren: n boven, e rechts, s onder, w links. u = afstand vanaf links als je recht op de muur kijkt.
export const WALLS = ["n", "e", "s", "w"];
export const OPPOSITE = { n: "s", s: "n", e: "w", w: "e" };
export const MIN_WALK = 70;

export const wallLength = (r, a) => (a === "n" || a === "s" ? r.W : r.L);
export const roomDepth = (r, a) => (a === "n" || a === "s" ? r.L : r.W);
export const isPoint = (o) => o.t !== "raam" && o.t !== "deur";
export const nextId = (list) => Math.max(0, ...list.map((i) => i.id)) + 1;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Van "tegen muur a, u van links" naar een plek op de plattegrond.
export function place(r, a, u, w, d) {
  if (a === "n") return { x: u, y: 0, w, d };
  if (a === "e") return { x: r.W - d, y: u, w: d, d: w };
  if (a === "s") return { x: r.W - u - w, y: r.L - d, w, d };
  return { x: 0, y: r.L - u - w, w: d, d: w };
}

// En terug: u langs de muur, v is de afstand tot de muur.
export function seenFrom(r, a, i) {
  if (a === "n") return { u: i.x, v: i.y, w: i.w, d: i.d };
  if (a === "e") return { u: i.y, v: r.W - i.x - i.w, w: i.d, d: i.w };
  if (a === "s") return { u: r.W - i.x - i.w, v: r.L - i.y - i.d, w: i.w, d: i.d };
  return { u: r.L - i.y - i.d, v: i.x, w: i.d, d: i.w };
}

export const overlaps = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

// Alles waar een meubel van deze hoogte niet mag staan.
export function obstacles(r, height, skip) {
  const out = r.items.filter((i) => i.id !== skip).map((i) => ({ ...i, kind: "item" }));
  for (const o of r.open) {
    if (o.t === "deur")
      out.push({ name: o.name, kind: o.out ? "opening" : "swing", ...place(r, o.wall, o.u, o.w, o.out ? 5 : o.w) });
    if (o.t === "knop" && height > o.lo)
      out.push({ name: o.name, kind: "switch", ...place(r, o.wall, o.u, o.w, 2) });
  }
  return out;
}

// Past een meubel f {w,d,h,rep,pos} tegen muur a? pos = null zoekt zelf de beste plek.
export function check(r, a, f) {
  const L = wallLength(r, a);
  const depth = roomDepth(r, a);
  const all = obstacles(r, f.h, f.rep);
  const seen = all.map((o) => ({ ...seenFrom(r, a, o), name: o.name, kind: o.kind }));
  const near = seen.filter((o) => o.v < f.d).sort((p, q) => p.u - q.u);
  const gaps = [];
  let cursor = 0;
  for (const o of near) {
    if (o.u > cursor) gaps.push([cursor, o.u]);
    cursor = Math.max(cursor, o.u + o.w);
  }
  if (cursor < L) gaps.push([cursor, L]);
  const widest = Math.max(0, ...gaps.map((g) => g[1] - g[0]));
  const usable = gaps.filter((g) => g[1] - g[0] >= f.w);
  const old = r.items.find((i) => i.id === f.rep) || null;
  const fits = usable.length > 0 && f.d <= depth && f.h <= r.H;

  let pos = f.pos;
  if (pos == null || pos > L - f.w) {
    const seenOld = old && seenFrom(r, a, old);
    const want = seenOld ? seenOld.u + seenOld.w / 2 - f.w / 2 : (L - f.w) / 2;
    let best = want;
    let miss = Infinity;
    for (const g of usable) {
      const p = clamp(want, g[0], g[1] - f.w);
      if (Math.abs(p - want) < miss) {
        miss = Math.abs(p - want);
        best = p;
      }
    }
    pos = Math.round(clamp(best, 0, Math.max(0, L - f.w)));
  }
  const box = place(r, a, pos, f.w, f.d);
  const end = pos + f.w;
  const spans = (o) => o.u < end && o.u + o.w > pos;
  const left = pos - Math.max(0, ...near.filter((o) => o.u + o.w <= pos).map((o) => o.u + o.w));
  const right = Math.min(L, ...near.filter((o) => o.u >= end).map((o) => o.u)) - end;
  const walk = Math.min(depth, ...seen.filter((o) => spans(o) && o.v >= f.d).map((o) => o.v)) - f.d;
  const onWall = r.open.filter((o) => o.wall === a && spans(o) && f.h > o.lo);
  return {
    L, pos, box, fits, widest, left, right, walk, old,
    tooHigh: Math.max(0, f.h - r.H),
    tooDeep: Math.max(0, f.d - depth),
    hits: all.filter((o) => overlaps(box, o)),
    switches: near.filter((o) => o.kind === "switch"),
    window: onWall.find((o) => o.t === "raam") || null,
    behind: onWall.filter((o) => o.t === "stop" || o.t === "tv"),
    doors: throughDoors(r, f),
  };
}

// Een doos gaat recht door een opening als de twee kleinste zijden erdoor passen.
export function throughDoors(r, f) {
  const [a, b] = [f.w, f.d, f.h].sort((p, q) => p - q);
  return r.open
    .filter((o) => o.t === "deur")
    .map((o) => ({ name: o.name, w: o.w, h: o.hi - o.lo, ok: a <= Math.min(o.w, o.hi - o.lo) && b <= Math.max(o.w, o.hi - o.lo) }));
}

// Muuroppervlak in m², zonder ramen en deuren.
export const wallArea = (r, a) =>
  Math.max(0, wallLength(r, a) * r.H - r.open.filter((o) => o.wall === a && !isPoint(o)).reduce((s, o) => s + o.w * (o.hi - o.lo), 0)) / 1e4;

export const paintLitres = (area, f) => (area * f.coats) / f.coverage;

// Aantal rollen: hele banen, 10 cm snijverlies, naar boven afgerond op de patroonherhaling. null = baan langer dan de rol.
export function rolls(r, walls, f) {
  let drop = r.H + 10;
  if (f.repeat > 0) drop = Math.ceil(drop / f.repeat) * f.repeat;
  const perRoll = Math.floor(f.roll_l / drop);
  const strips = walls.reduce((s, a) => s + Math.ceil(wallLength(r, a) / f.roll_w), 0);
  return perRoll ? Math.ceil(strips / perRoll) : null;
}

export function keepItem(r, i) {
  i.w = clamp(i.w, 1, r.W);
  i.d = clamp(i.d, 1, r.L);
  i.h = clamp(i.h, 1, r.H);
  i.x = clamp(Math.round(i.x), 0, r.W - i.w);
  i.y = clamp(Math.round(i.y), 0, r.L - i.d);
}

export function keepOpening(r, o) {
  const L = wallLength(r, o.wall);
  o.w = clamp(o.w, 1, L);
  const h = clamp(o.hi - o.lo, 1, r.H);
  o.u = clamp(Math.round(o.u), 0, L - o.w);
  o.lo = o.t === "deur" ? 0 : clamp(Math.round(o.lo), 0, r.H - h);
  o.hi = o.lo + h;
}

// Kamer groter of kleiner: wat tegen de rechter- of ondermuur staat, blijft daar staan.
export function resizeRoom(r, key, value) {
  const delta = value - r[key];
  for (const i of r.items) {
    if (key === "W" && i.x > 0 && i.x + i.w >= r.W - 15) i.x += delta;
    if (key === "L" && i.y > 0 && i.y + i.d >= r.L - 15) i.y += delta;
  }
  r[key] = value;
  for (const i of r.items) keepItem(r, i);
  for (const o of r.open) keepOpening(r, o);
}
