// Rekenwerk van Bananabox Huis. Alles in centimeters, zonder scherm, zodat het los te testen is.
// Muren: n boven, e rechts, s onder, w links. u = afstand vanaf links als je recht op de muur kijkt.
export const WALLS = ["n", "e", "s", "w"];
export const OPPOSITE = { n: "s", s: "n", e: "w", w: "e" };
export const MIN_WALK = 70;
// Maten in inches worden centimeters met decimalen; kleiner dan dit telt niet als verschil.
const EPS = 0.05;
export const r2 = (n) => Math.round(n * 100) / 100;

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
  a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.d - EPS && b.y < a.y + a.d - EPS;

// Balken lopen over de hele kamer: "x" van links naar rechts, "y" van boven naar beneden.
export const beamSpan = (r, b) => (b.dir === "x" ? r.L : r.W);
export const beamBox = (r, b) => (b.dir === "x" ? { x: 0, y: b.p, w: r.W, d: b.w } : { x: b.p, y: 0, w: b.w, d: r.L });
export const lampBox = (l) => ({ x: l.x - l.d / 2, y: l.y - l.d / 2, w: l.d, d: l.d });
// Hoogte onder de laagste balk, of null zonder balken.
export const underBeams = (r) => (r.beams?.length ? r.H - Math.max(...r.beams.map((b) => b.h)) : null);

// De ruimte tussen balken die dezelfde kant op lopen.
export function beamGaps(r, dir) {
  const list = (r.beams ?? []).filter((b) => b.dir === dir).sort((a, b) => a.p - b.p);
  return list.slice(1).map((b, i) => ({ from: list[i].p + list[i].w, size: b.p - list[i].p - list[i].w })).filter((g) => g.size > EPS);
}

// Dezelfde balk nog een paar keer, met steeds dezelfde tussenruimte, zolang het past.
export function repeatBeam(r, b, count, gap) {
  const out = [];
  for (let k = 1; k <= count && b.p + k * (b.w + gap) + b.w <= beamSpan(r, b) + EPS; k++) out.push({ ...b, p: r2(b.p + k * (b.w + gap)) });
  return out;
}

// Alles waar een meubel van deze hoogte niet mag staan.
export function obstacles(r, height, skip) {
  const out = r.items.filter((i) => i.id !== skip).map((i) => ({ ...i, kind: "item" }));
  for (const o of r.open) {
    if (o.t === "deur")
      out.push({ name: o.name, kind: o.out ? "opening" : "swing", ...place(r, o.wall, o.u, o.w, o.out ? 5 : o.w) });
    if (o.t === "knop" && height > o.lo + EPS)
      out.push({ name: o.name, kind: "switch", ...place(r, o.wall, o.u, o.w, 2) });
  }
  for (const b of r.beams ?? []) if (height > r.H - b.h + EPS) out.push({ name: b.name, kind: "beam", under: r.H - b.h, ...beamBox(r, b) });
  for (const l of r.lamps ?? []) if (height > r.H - l.h + EPS) out.push({ name: l.name, kind: "lamp", under: r.H - l.h, ...lampBox(l) });
  return out;
}

// Past een meubel f {w,d,h,rep,pos} tegen muur a? pos = null zoekt zelf de beste plek.
export function check(r, a, f) {
  const L = wallLength(r, a);
  const depth = roomDepth(r, a);
  const all = obstacles(r, f.h, f.rep);
  const seen = all.map((o) => ({ ...seenFrom(r, a, o), name: o.name, kind: o.kind, under: o.under }));
  const near = seen.filter((o) => o.v < f.d - EPS && o.v + o.d > EPS).sort((p, q) => p.u - q.u);
  const gaps = [];
  let cursor = 0;
  for (const o of near) {
    if (o.u > cursor) gaps.push([cursor, o.u]);
    cursor = Math.max(cursor, o.u + o.w);
  }
  if (cursor < L) gaps.push([cursor, L]);
  const widest = Math.max(0, ...gaps.map((g) => g[1] - g[0]));
  const usable = gaps.filter((g) => g[1] - g[0] >= f.w - EPS);
  const old = r.items.find((i) => i.id === f.rep) || null;
  const fits = usable.length > 0 && f.d <= depth + EPS && f.h <= r.H + EPS;

  let pos = f.pos;
  if (pos == null || pos > L - f.w + EPS) {
    const seenOld = old && seenFrom(r, a, old);
    const want = seenOld ? seenOld.u + seenOld.w / 2 - f.w / 2 : (L - f.w) / 2;
    let best = want;
    let miss = Infinity;
    for (const g of usable) {
      const p = clamp(want, g[0], Math.max(g[0], g[1] - f.w));
      if (Math.abs(p - want) < miss) {
        miss = Math.abs(p - want);
        best = p;
      }
    }
    pos = r2(clamp(best, 0, Math.max(0, L - f.w)));
  }
  const box = place(r, a, pos, f.w, f.d);
  const end = pos + f.w;
  const spans = (o) => o.u < end - EPS && o.u + o.w > pos + EPS;
  const left = pos - Math.max(0, ...near.filter((o) => o.u + o.w <= pos + EPS).map((o) => o.u + o.w));
  const right = Math.min(L, ...near.filter((o) => o.u >= end - EPS).map((o) => o.u)) - end;
  const walk = Math.min(depth, ...seen.filter((o) => o.under == null && spans(o) && o.v >= f.d - EPS).map((o) => o.v)) - f.d;
  const onWall = r.open.filter((o) => o.wall === a && spans(o) && f.h > o.lo + EPS);
  return {
    L, pos, box, fits, widest, left, right, walk, old,
    tooHigh: f.h > r.H + EPS ? f.h - r.H : 0,
    tooDeep: f.d > depth + EPS ? f.d - depth : 0,
    hits: all.filter((o) => overlaps(box, o)),
    above: near.filter((o) => o.under != null),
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
    .map((o) => ({ name: o.name, w: o.w, h: o.hi - o.lo, ok: a <= Math.min(o.w, o.hi - o.lo) + EPS && b <= Math.max(o.w, o.hi - o.lo) + EPS }));
}

// Muuroppervlak in m², zonder ramen en deuren.
export const wallArea = (r, a) =>
  Math.max(0, wallLength(r, a) * r.H - r.open.filter((o) => o.wall === a && !isPoint(o)).reduce((s, o) => s + o.w * (o.hi - o.lo), 0)) / 1e4;

export const paintLitres = (area, f) => (area * f.coats) / f.coverage;

// Aantal rollen: hele banen, 10 cm snijverlies, naar boven afgerond op de patroonherhaling. null = baan langer dan de rol.
export function rolls(r, walls, f) {
  let drop = r.H + 10;
  if (f.repeat > 0) drop = Math.ceil(drop / f.repeat - 1e-3) * f.repeat;
  const perRoll = Math.floor(f.roll_l / drop + 1e-3);
  const strips = walls.reduce((s, a) => s + Math.ceil(wallLength(r, a) / f.roll_w - 1e-3), 0);
  return perRoll ? Math.ceil(strips / perRoll) : null;
}

export function keepItem(r, i) {
  i.w = clamp(i.w, 0.1, r.W);
  i.d = clamp(i.d, 0.1, r.L);
  i.h = clamp(i.h, 0.1, r.H);
  i.x = clamp(r2(i.x), 0, r.W - i.w);
  i.y = clamp(r2(i.y), 0, r.L - i.d);
}

export function keepOpening(r, o) {
  const L = wallLength(r, o.wall);
  o.w = clamp(o.w, 0.1, L);
  const h = clamp(o.hi - o.lo, 0.1, r.H);
  o.u = clamp(r2(o.u), 0, L - o.w);
  o.lo = o.t === "deur" ? 0 : clamp(r2(o.lo), 0, r.H - h);
  o.hi = r2(o.lo + h);
}

export function keepBeam(r, b) {
  const span = beamSpan(r, b);
  b.w = clamp(b.w, 0.1, span);
  b.h = clamp(b.h, 0.1, r.H - 1);
  b.p = clamp(r2(b.p), 0, r2(span - b.w));
}

export function keepLamp(r, l) {
  l.d = clamp(l.d, 0.1, Math.min(r.W, r.L));
  l.h = clamp(l.h, 0, r.H - 1);
  l.x = clamp(r2(l.x), 0, r.W);
  l.y = clamp(r2(l.y), 0, r.L);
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
  for (const b of r.beams ?? []) keepBeam(r, b);
  for (const l of r.lamps ?? []) keepLamp(r, l);
}
