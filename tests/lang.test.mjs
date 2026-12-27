import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const base = new URL("../custom_components/bananabox_home/frontend/", import.meta.url);
const read = (name) => readFileSync(new URL(name, base), "utf8");
const code = read("panel.js");
const files = Object.fromEntries(readdirSync(new URL("lang/", base)).map((f) => [f, JSON.parse(read(`lang/${f}`))]));
const holes = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();

test("elke taal heeft dezelfde teksten en invulplekken", () => {
  for (const [name, texts] of Object.entries(files))
    for (const [key, value] of Object.entries(files["en.json"])) {
      assert.ok(texts[key]?.trim(), `${name}: ${key} ontbreekt`);
      assert.equal(holes(texts[key]), holes(value), `${name}: ${key}`);
      assert.equal(Object.keys(texts).length, Object.keys(files["en.json"]).length, name);
    }
});
test("elke gebruikte tekst bestaat, en elke tekst wordt gebruikt", () => {
  const used = new Set([...code.matchAll(/"([a-z_]+(?:\.[a-z_]+)?)"/g)].map((m) => m[1]));
  const dynamic = /^(part|wall|preset|tab|hit)\./;
  for (const [, key] of code.matchAll(/\bt\("([^"]+)"/g)) assert.ok(files["en.json"][key], key);
  for (const key of Object.keys(files["en.json"])) assert.ok(used.has(key) || dynamic.test(key), `ongebruikt: ${key}`);
});
test("geen losse Nederlandse tekst meer in de code", () => {
  const plain = code.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const word of ["Muur", "Kamer", "meubel", "Verwijder", "Voeg ", "Naam", "Breedte", "niet ", " van "])
    assert.ok(!plain.includes(word), word);
});
