import assert from "node:assert/strict";
import { test } from "node:test";
import * as F from "../custom_components/bananabox_home/frontend/fit.js";

const room = (extra = {}) => ({ W: 420, L: 560, H: 260, items: [], open: [], ...extra });
const f = (w, d, h, more = {}) => ({ w, d, h, rep: null, pos: null, ...more });

test("heen en terug tussen muur en plattegrond", () => {
  const r = room();
  for (const a of F.WALLS) assert.deepEqual(F.seenFrom(r, a, F.place(r, a, 30, 100, 40)), { u: 30, v: 0, w: 100, d: 40 });
});
test("lege muur: precies passend wel, 1 cm meer niet", () => {
  assert.equal(F.check(room(), "n", f(420, 40, 50)).fits, true);
  const k = F.check(room(), "n", f(421, 40, 50));
  assert.equal(k.fits, false);
  assert.equal(k.widest, 420);
});
test("te hoog en te diep", () => {
  assert.equal(F.check(room(), "n", f(50, 40, 261)).tooHigh, 1);
  assert.equal(F.check(room(), "e", f(50, 421, 50)).tooDeep, 1);
});
test("verwarming blokkeert, vervangen meubel niet", () => {
  const r = room({ items: [{ id: 1, name: "Verwarming", x: 120, y: 0, w: 180, d: 12, h: 50 }, { id: 2, name: "Kast", x: 380, y: 0, w: 40, d: 200, h: 100 }] });
  assert.equal(F.check(r, "n", f(121, 40, 50)).fits, false);
  assert.equal(F.check(r, "n", f(120, 40, 50)).fits, true);
  assert.equal(F.check(r, "e", f(560, 40, 50)).fits, false);
  assert.equal(F.check(r, "e", f(560, 40, 50, { rep: 2 })).fits, true);
});
test("lichtknop blokkeert alleen hoge meubels", () => {
  const r = room({ open: [{ id: 1, t: "knop", name: "Lichtknop", wall: "s", u: 200, w: 8, lo: 101, hi: 109 }] });
  assert.equal(F.check(r, "s", f(300, 40, 101)).fits, true);
  assert.equal(F.check(r, "s", f(300, 40, 102)).fits, false);
  assert.equal(F.check(r, "s", f(100, 40, 200, { pos: 180 })).hits[0].kind, "switch");
});
test("draairuimte van de deur, ook vanaf de muur ernaast", () => {
  const deur = { id: 1, t: "deur", name: "Deur", wall: "s", u: 337, w: 83, lo: 0, hi: 211 };
  assert.equal(F.check(room({ open: [deur] }), "w", f(560, 40, 50)).widest, 477);
  assert.equal(F.check(room({ open: [{ ...deur, out: true }] }), "w", f(560, 40, 50)).widest, 555);
});
test("loopruimte, raam en stopcontact", () => {
  const r = room({ items: [{ id: 1, name: "Tafel", x: 150, y: 100, w: 100, d: 100, h: 75 }], open: [{ id: 1, t: "raam", name: "Raam", wall: "n", u: 90, w: 240, lo: 60, hi: 230 }, { id: 2, t: "stop", name: "Stopcontact", wall: "n", u: 200, w: 8, lo: 26, hi: 34 }] });
  const k = F.check(r, "n", f(200, 40, 80));
  assert.equal(k.walk, 60);
  assert.equal(k.window.name, "Raam");
  assert.equal(k.behind.length, 1);
  assert.equal(F.check(r, "n", f(200, 40, 60)).window, null);
});
test("door de deur", () => {
  const r = room({ open: [{ id: 1, t: "deur", name: "Deur", wall: "s", u: 0, w: 83, lo: 0, hi: 211 }] });
  assert.equal(F.throughDoors(r, f(230, 95, 85))[0].ok, false);
  assert.equal(F.throughDoors(r, f(230, 95, 80))[0].ok, true);
  assert.equal(F.throughDoors(r, f(300, 212, 40))[0].ok, false);
});
test("oppervlak, verf en behang", () => {
  const r = room({ open: [{ id: 1, t: "raam", wall: "n", u: 0, w: 100, lo: 100, hi: 200 }, { id: 2, t: "stop", wall: "n", u: 0, w: 8, lo: 26, hi: 34 }] });
  assert.equal(F.wallArea(r, "n"), 9.92);
  assert.equal(F.paintLitres(10, { coats: 2, coverage: 8 }), 2.5);
  const b = { roll_w: 53, roll_l: 1005, repeat: 0 };
  assert.equal(F.rolls(r, ["n"], b), 3); // 8 banen, 3 per rol
  assert.equal(F.rolls(r, ["n"], { ...b, repeat: 64 }), 3); // baan wordt 320
  assert.equal(F.rolls(r, ["n"], { ...b, repeat: 510 }), 8); // baan wordt 510, dus 1 per rol
  assert.equal(F.rolls(r, ["n"], { ...b, roll_l: 200 }), null);
});
test("kamer vergroten houdt meubels tegen de muur", () => {
  const r = room({ items: [{ id: 1, name: "Kast", x: 380, y: 0, w: 40, d: 100, h: 200 }], open: [{ id: 1, t: "deur", wall: "n", u: 330, w: 83, lo: 0, hi: 211 }] });
  F.resizeRoom(r, "W", 450);
  assert.equal(r.items[0].x, 410);
  F.resizeRoom(r, "W", 300);
  assert.equal(r.items[0].x + r.items[0].w, 300);
  assert.ok(r.open[0].u + r.open[0].w <= 300);
});
