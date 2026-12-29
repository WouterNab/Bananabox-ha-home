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

const beam = (id, p, more = {}) => ({ id, name: `Balk ${id}`, dir: "y", p, w: 7, h: 18, ...more });

test("hoge kast tussen of onder de balken", () => {
  const r = room({ beams: [beam(1, 100), beam(2, 160), beam(3, 300)] });
  assert.equal(F.check(r, "n", f(420, 40, 242)).fits, true); // onderkant balk op 242
  const k = F.check(r, "n", f(134, 40, 243));
  assert.equal(k.fits, false);
  assert.equal(k.widest, 133);
  assert.equal(k.above.length, 3);
  assert.equal(F.check(r, "n", f(133, 40, 243)).fits, true);
  assert.equal(F.check(r, "w", f(200, 100, 250)).fits, true); // evenwijdig aan de balk
  assert.equal(F.check(r, "w", f(200, 101, 250)).fits, false);
  assert.equal(F.check(r, "n", f(133, 40, 243)).walk, 520); // een balk staat niet in de loop
  assert.equal(F.underBeams(r), 242);
  assert.equal(F.underBeams(room()), null);
});
test("lamp boven een kast", () => {
  const r = room({ lamps: [{ id: 1, name: "Lamp", x: 210, y: 30, d: 40, h: 80 }, { id: 2, name: "Plafonnière", x: 50, y: 20, d: 40, h: 0 }] });
  assert.equal(F.check(r, "n", f(420, 40, 180)).fits, true);
  assert.equal(F.check(r, "n", f(191, 40, 181)).fits, false);
  assert.equal(F.check(r, "n", f(190, 40, 260)).fits, true);
});
test("ruimte tussen balken en balken herhalen", () => {
  const r = room({ beams: [beam(2, 160), beam(1, 100), beam(3, 50, { dir: "x" })] });
  assert.deepEqual(F.beamGaps(r, "y"), [{ from: 107, size: 53 }]);
  assert.deepEqual(F.beamGaps(r, "x"), []);
  assert.deepEqual(F.repeatBeam(r, beam(1, 100), 10, 93).map((b) => b.p), [200, 300, 400]);
  assert.equal(F.repeatBeam(r, beam(1, 100), 2, 93).length, 2);
});
test("inches: precies passend blijft passen", () => {
  const inch = (n) => F.r2(n * 2.54);
  for (let gap = 20; gap < 90; gap += 0.5) {
    const r = room({ W: inch(gap + 33), items: [{ id: 1, name: "Kast", x: F.r2(inch(gap + 33) - inch(33)), y: 0, w: inch(33), d: 40, h: 100 }] });
    assert.equal(F.check(r, "n", f(inch(gap), 40, 50)).fits, true, String(gap));
    assert.equal(F.check(r, "n", f(inch(gap), 40, 50)).hits.length, 0, String(gap));
    assert.equal(F.check(r, "n", f(inch(gap + 0.5), 40, 50)).fits, false, String(gap));
  }
});
test("kleinere kamer houdt balken en lampen binnen", () => {
  const r = room({ beams: [beam(1, 410)], lamps: [{ id: 1, name: "Lamp", x: 400, y: 100, d: 40, h: 50 }] });
  F.resizeRoom(r, "W", 300);
  assert.equal(r.beams[0].p, 293);
  assert.equal(r.lamps[0].x, 300);
});
