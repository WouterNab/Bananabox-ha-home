// Bananabox Huis: de pagina in de zijbalk van Home Assistant.
import {
  WALLS, OPPOSITE, MIN_WALK, wallLength, isPoint, nextId, clamp, place, seenFrom, check,
  wallArea, paintLitres, rolls, keepItem, keepOpening, resizeRoom,
} from "./fit.js";

const DOMAIN = "bananabox_home";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nl = (n, d = 1) => n.toLocaleString("nl-NL", { maximumFractionDigits: d });
const cm = (n) => (n >= 100 ? `${nl(n / 100, 2)} m` : `${nl(n, 0)} cm`);
const copy = (o) => JSON.parse(JSON.stringify(o));
const low = (s) => esc(String(s).toLowerCase());

const PARTS = {
  raam: { label: "Raam", color: "#9fd3e6", w: 100, lo: 90, hi: 210 },
  deur: { label: "Deur", color: "#ffffff", w: 83, lo: 0, hi: 211 },
  knop: { label: "Lichtknop", color: "#ffd84d", w: 8, lo: 101, hi: 109 },
  stop: { label: "Stopcontact", color: "#ffffff", w: 8, lo: 26, hi: 34 },
  tv: { label: "Tv-aansluiting", color: "#c9b6f2", w: 8, lo: 26, hi: 34 },
};
const WALL_NAMES = { n: "Muur boven", e: "Muur rechts", s: "Muur onder", w: "Muur links" };
const PRESETS = [["Tv-meubel", 180, 40, 50], ["Boekenkast", 80, 30, 202], ["Dressoir", 180, 45, 80], ["Bank", 220, 95, 85]];
const TABS = [["fit", "Past het?"], ["room", "Kamer"], ["wall", "Muren"], ["find", "Zoeken"]];
const PLAIN = "#e8e8e4";

const CSS = `
:host{display:block;height:100%;overflow:auto;color-scheme:light;--bg:#fff;--ink:#14161f;--soft:#585c6b;--line:#dcdcd8;--field:#f3f3f1;--floor:#efe6d6;--item:#fff;--heat:#ffd9cc;--new:#d9431e;--deep:#14161f;--gold:#ffb733;background:var(--bg);color:var(--ink);font:16px/1.5 var(--ha-font-family-body,Roboto,system-ui,sans-serif)}
:host([dark]){color-scheme:dark;--bg:#14161f;--ink:#eef0f6;--soft:#a5abbe;--line:#343848;--field:#1e212d;--floor:#2a2a26;--item:#3c4a4e;--heat:#6a3a2c;--new:#ff8560}
*{box-sizing:border-box;min-width:0}h1,h2,h3,p{margin:0}h2{font-size:22px;line-height:1.2}h3{font-size:17px}[hidden]{display:none!important}
button,input,select,textarea{font:inherit;color:inherit;min-height:44px;border-radius:8px;border:1px solid var(--line);background:var(--field);padding:0 12px}
textarea{padding:10px 12px;resize:vertical}button{cursor:pointer;font-weight:500}button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:3px solid var(--new);outline-offset:2px}
label{display:grid;gap:4px;font-size:14px;color:var(--soft);align-content:start}label>*{color:var(--ink);font-size:16px;width:100%}
input[type=range]{padding:0;accent-color:var(--new)}input[type=color]{padding:4px}input[type=file]{padding:8px}
.s{color:var(--soft);font-size:14px}.main{background:var(--gold);border-color:var(--gold);color:#1b1405}
header{background:var(--deep);color:#fff;padding:14px max(4vw,16px) 0;border-bottom:1px solid #343848}
.in{max-width:1200px;margin:auto}.top{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;justify-content:space-between}
.brand{display:flex;gap:12px;align-items:center}.brand img{width:48px;height:48px;flex:none}h1{font-size:26px;line-height:1.05}
.menu{background:none;border:0;color:#fff;padding:0;width:44px;flex:none}.pick{display:flex;gap:8px;flex:1 1 220px;max-width:420px}
.pick select,.pick button{background:#1e212d;border-color:#4a5064;color:#fff}.pick select{flex:1}
nav{display:flex;margin-top:12px}nav button{flex:1 1 0;background:none;border:0;border-bottom:4px solid transparent;border-radius:0;color:#fff;padding:0 4px}nav [aria-selected=true]{border-color:var(--gold);font-weight:700}
main{padding:18px max(4vw,16px) 90px}main>.in{display:grid;gap:22px}
@media(min-width:760px){nav button{flex:none;padding:0 20px}main>.in.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:36px;align-items:start}}
.col{display:grid;gap:14px;align-content:start}.g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips [aria-pressed=true]{background:var(--gold);border-color:var(--gold);color:#1b1405}
.cap{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between;margin-bottom:8px;align-items:baseline}
svg{display:block;width:100%}svg text{font-family:inherit;fill:var(--ink)}#plan{max-height:60vh;touch-action:pan-y}.drag{cursor:grab;touch-action:none}
.ver{padding:14px 16px;border-radius:12px;color:#fff;background:#0b6b4f}.ver.no{background:#b3331a}.ver.mid{background:#7a5200}.ver b{display:block;font-size:26px;line-height:1.15;margin-bottom:4px}
ul{list-style:none;margin:0;padding:0}li{border-top:1px solid var(--line)}li>button{width:100%;border:0;background:none;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;padding:10px 0;border-radius:0}
.facts li{border:0;margin-bottom:4px}.sw{width:34px;height:34px;border-radius:6px;border:1px solid var(--line);flex:none;background-size:cover;background-position:center}.sw.big{width:64px;height:64px}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 18px;margin:0}dt{color:var(--soft)}dd{margin:0;font-weight:500;overflow-wrap:anywhere}
.photo{max-width:100%;max-height:320px;border-radius:10px;display:block}.row{display:flex;gap:14px;align-items:center}
.toast{position:fixed;left:16px;right:16px;bottom:18px;margin:auto;max-width:520px;background:#1e212d;color:#fff;border:1px solid #4a5064;border-radius:12px;padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:space-between;z-index:5}
.toast button{background:none;border:0;color:var(--gold)}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

// Werk een stuk pagina bij zonder het weg te gooien: velden, focus en toetsenbord blijven staan.
// keep = het veld waarin iemand bezig is; de waarde daarvan laten we met rust.
function morph(old, next, keep) {
  const now = [...old.childNodes], want = [...next.childNodes];
  want.forEach((n, i) => {
    const o = now[i];
    if (!o) return old.append(n);
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.id ?? "") !== (n.id ?? "")) return o.replaceWith(n);
    if (o.nodeType !== 1) {
      if (o.data !== n.data) o.data = n.data;
      return undefined;
    }
    const samePhoto = o.dataset.photo && o.dataset.photo === n.dataset.photo;
    if (!samePhoto) {
      for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
    }
    if (o.localName === "textarea") {
      if (o !== keep) o.value = n.value;
      return undefined;
    }
    morph(o, n, keep);
    if (o !== keep) {
      if (o.localName === "input") o.value = o.type === "file" ? "" : n.value;
      if (o.localName === "select") o.value = n.value;
    }
    return undefined;
  });
  now.slice(want.length).forEach((o) => o.remove());
}

function show(el, html, keep = null) {
  const box = document.createElement("div");
  box.innerHTML = html;
  morph(el, box, keep);
}

class BananaboxHuis extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.data = null; // { rooms, finishes }
    this.view = { tab: "fit", room: null, wall: "n", item: null, part: null, mode: null, q: "" };
    this.fit = { name: "Tv-meubel", w: 180, d: 40, h: 50, rep: null, pos: null };
    this.pending = new Map(); // kamers die nog bewaard moeten worden
    this.photos = new Map();
    this.drag = null;
  }

  set hass(hass) {
    const first = !this._hass;
    const again = this._hass && this._hass.connection !== hass.connection;
    this._hass = hass;
    this.toggleAttribute("dark", !!hass.themes?.darkMode);
    if ((first || again) && this.isConnected) this.start();
  }

  set narrow(value) {
    this._narrow = value;
    const menu = this.$("menu");
    if (menu) menu.hidden = !value;
  }

  connectedCallback() {
    if (!this.root.firstChild) this.frame();
    this._leave = () => this.flush();
    window.addEventListener("pagehide", this._leave);
    if (this._hass) this.start();
  }

  disconnectedCallback() {
    this.flush();
    window.removeEventListener("pagehide", this._leave);
    this._unsub?.then((stop) => stop()).catch(() => {});
    this._unsub = null;
  }

  $(id) {
    return this.root.getElementById(id);
  }

  async start() {
    if (this._unsub) return;
    this._unsub = this._hass.connection.subscribeMessage((data) => this.receive(data), { type: `${DOMAIN}/subscribe` });
    try {
      await this._unsub;
    } catch (err) {
      this._unsub = null;
      this.$("body").innerHTML = `<p>Bananabox Huis kan de gegevens niet laden: ${esc(err.message || err.code || err)}</p>`;
    }
  }

  // ---- gegevens -------------------------------------------------------

  receive(data) {
    // Bezig met typen of slepen? Dan pas verversen als dat klaar is.
    const active = this.root.activeElement;
    if (this.data && (this.drag || (active && /INPUT|TEXTAREA|SELECT/.test(active.tagName) && active.id !== "q"))) {
      this.waiting = data;
      return;
    }
    this.apply(data);
  }

  apply(data) {
    this.waiting = null;
    const mine = this.data ? new Map(this.data.rooms.map((r) => [r.id, r])) : new Map();
    // Kamers met eigen wijzigingen die nog onderweg zijn, laten we staan.
    data.rooms = data.rooms.map((r) => (this.pending.has(r.id) ? mine.get(r.id) : r));
    this.data = data;
    if (!this.room) {
      let last = null;
      try { last = localStorage.getItem(`${DOMAIN}_room`); } catch { /* geen opslag */ }
      this.openRoom(data.rooms.some((r) => r.id === last) ? last : data.rooms[0]?.id ?? null);
    }
    this.draw();
  }

  get room() {
    return this.data?.rooms.find((r) => r.id === this.view.room) ?? null;
  }

  finish(id) {
    return this.data.finishes.find((f) => f.id === id) ?? null;
  }

  openRoom(id) {
    Object.assign(this.view, { room: id, item: null, part: null, mode: null });
    const r = this.room;
    if (!r) return;
    try { localStorage.setItem(`${DOMAIN}_room`, id); } catch { /* geen opslag */ }
    const same = r.items.find((i) => i.name.toLowerCase() === this.fit.name.toLowerCase());
    this.fit.rep = same?.id ?? null;
    this.fit.pos = null;
  }

  // Wijziging in de kamer: meteen tonen, even later bewaren.
  changed(typing = false) {
    this.fit.pos = null;
    const r = this.room;
    const entry = this.pending.get(r.id) ?? { busy: false };
    entry.dirty = true;
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => this.saveRoom(r.id), 700);
    this.pending.set(r.id, entry);
    if (typing) this.settle();
    else this.draw();
  }

  // Na een ingevuld veld: wacht tot de focus op het volgende veld staat.
  settle() {
    setTimeout(() => this.draw(true), 0);
  }

  flush() {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      this.saveRoom(id);
    }
  }

  async saveRoom(id) {
    const entry = this.pending.get(id);
    const room = this.data.rooms.find((r) => r.id === id);
    if (!entry || !room || entry.busy) return;
    entry.busy = true;
    entry.dirty = false;
    try {
      const saved = await this._hass.callWS({ type: `${DOMAIN}/save`, room: copy(room) });
      room.rev = saved.rev;
      entry.busy = false;
      if (entry.dirty) this.saveRoom(id);
      else this.pending.delete(id);
    } catch (err) {
      entry.busy = false;
      if (err.code === "conflict" || err.code === "unknown_finish" || err.code === "invalid_format") {
        this.pending.delete(id);
        this.toast(err.code === "conflict" ? "Iemand anders heeft deze kamer net gewijzigd. Je laatste wijziging is niet bewaard." : "Deze wijziging kon niet worden bewaard.");
        this.reload();
      } else {
        entry.dirty = true;
        entry.timer = setTimeout(() => this.saveRoom(id), 5000);
        this.toast("Geen verbinding. Laat de pagina open, dan wordt het vanzelf opnieuw geprobeerd.");
      }
    }
  }

  reload() {
    this._unsub?.then((stop) => stop()).catch(() => {});
    this._unsub = null;
    this.start();
  }

  async photo(id) {
    if (!id) return null;
    if (!this.photos.has(id))
      this.photos.set(id, this._hass.callWS({ type: "auth/sign_path", path: `/api/${DOMAIN}/photo/${id}`, expires: 3600 }).then((r) => r.path));
    return this.photos.get(id);
  }

  fillPhotos() {
    for (const el of this.root.querySelectorAll("[data-photo]")) {
      if (el.shown === el.dataset.photo) continue;
      el.shown = el.dataset.photo;
      this.photo(el.dataset.photo).then((url) => {
        if (el.tagName === "IMG") {
          el.onerror = () => { el.onerror = null; this.photos.delete(el.dataset.photo); el.hidden = true; };
          el.src = url;
        } else el.style.backgroundImage = `url("${url}")`;
      }).catch(() => { this.photos.delete(el.dataset.photo); el.shown = null; });
    }
  }

  // Foto verkleinen op de telefoon; daarmee verdwijnt ook de gps-locatie uit het bestand.
  async upload(file) {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    const answer = await this._hass.fetchWithAuth(`/api/${DOMAIN}/photo`, { method: "POST", body: blob });
    if (!answer.ok) throw new Error((await answer.json().catch(() => ({}))).message || "Uploaden is mislukt");
    return (await answer.json()).id;
  }

  toast(text, label, action) {
    const el = this.$("toast");
    clearTimeout(this._toast);
    el.innerHTML = `<span>${esc(text)}</span>${label ? `<button type="button">${esc(label)}</button>` : ""}`;
    el.hidden = false;
    if (label) el.querySelector("button").onclick = () => { el.hidden = true; action(); };
    this._toast = setTimeout(() => { el.hidden = true; }, 8000);
  }

  // ---- opbouw ---------------------------------------------------------

  frame() {
    this.root.innerHTML = `<style>${CSS}</style>
<header><div class="in"><div class="top"><div class="brand"><button class="menu" id="menu" type="button" aria-label="Menu" ${this._narrow ? "" : "hidden"}><svg viewBox="0 0 24 24" width="24" height="24" style="width:24px;margin:auto"><path fill="currentColor" d="M3 6h18v2H3V6m0 5h18v2H3v-2m0 5h18v2H3v-2Z"/></svg></button><img src="${new URL("./icon.svg", import.meta.url)}" alt=""><h1>Bananabox Huis</h1></div>
<div class="pick" id="pick"></div></div><nav role="tablist" id="nav"></nav></div></header>
<main><div class="in" id="body"><p class="s">Laden…</p></div></main><div class="toast" id="toast" role="status" hidden></div>`;
    const root = this.root;
    this.$("menu").onclick = () => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-do]");
      this.pressing = false;
      if (b) this.act(b.dataset.do, b.dataset.v, b);
    });
    root.addEventListener("change", (e) => this.edit(e.target));
    root.addEventListener("input", (e) => this.typing(e.target));
    root.addEventListener("focusout", () => setTimeout(() => {
      if (this.waiting && !this.drag) this.receive(this.waiting);
    }, 50));
    // Een ingetypte maat verwerkt zichzelf zodra je op een knop drukt. Teken pas opnieuw na de klik,
    // anders verdwijnt de knop onder je vinger en gaat de tik verloren.
    root.addEventListener("pointerdown", (e) => { this.pressing = !!e.target.closest("button"); });
    for (const n of ["pointerup", "pointercancel"]) root.addEventListener(n, () => setTimeout(() => {
      this.pressing = false;
      if (this.late) this.draw();
    }, 120));
    root.addEventListener("pointerdown", (e) => this.dragStart(e));
    root.addEventListener("pointermove", (e) => this.dragMove(e));
    for (const n of ["pointerup", "pointercancel"]) root.addEventListener(n, () => this.dragEnd());
  }

  areaName(id) {
    return this._hass.areas?.[id]?.name ?? null;
  }

  draw(typing = false) {
    if (!this.data) return;
    this.late = !!this.pressing;
    if (this.late) return;
    const { view: v, room: r } = this;
    const keep = typing ? this.root.activeElement : null;
    show(this.$("pick"), this.data.rooms.length
      ? `<select id="room" aria-label="Kamer">${this.roomOptions()}</select><button type="button" data-do="new-room" aria-label="Kamer toevoegen">+ Kamer</button>` : "", keep);
    show(this.$("nav"), r && v.mode !== "new-room" ? TABS.map(([t, l]) => `<button type="button" role="tab" data-do="tab" data-v="${t}" aria-selected="${t === v.tab && !v.mode}">${l}</button>`).join("") : "", keep);
    const body = this.$("body");
    body.className = "in";
    let html;
    if (!r || v.mode === "new-room") html = this.newRoom();
    else if (v.mode === "finish") html = this.finishForm();
    else if (v.tab === "find") html = `<section class="col"><label>Zoek in het hele huis<input id="q" type="search" value="${esc(v.q)}" placeholder="Bijvoorbeeld: babykamer, RAL of stopcontact"></label><ul id="found">${this.found()}</ul></section>`;
    else {
      const k = v.tab === "fit" ? check(r, v.wall, this.fit) : null;
      if (k) this.fit.pos = k.pos;
      body.className = "in two";
      html = `<section><div class="cap"><h2>${esc(r.name)}</h2><span class="s">${nl((r.W * r.L) / 1e4)} m² vloer, plafond ${cm(r.H)}</span></div>${this.plan(k)}<p class="s">${v.tab === "fit" ? "Tik op een muur of sleep het nieuwe meubel. Oranje is verwarming, geel een lichtknop, wit een stopcontact." : v.tab === "room" ? "Tik op een meubel om het aan te passen, of sleep het naar de juiste plek." : "Tik op een muur en geef daaronder aan waar alles zit."}</p></section><section class="col">${v.tab === "fit" ? this.fitView(k) : v.tab === "room" ? this.roomView() : this.wallView()}</section>`;
    }
    show(body, html, keep);
    this.fillPhotos();
  }

  roomOptions() {
    const floors = new Map();
    for (const r of this.data.rooms) {
      const floor = this._hass.floors?.[this._hass.areas?.[r.area_id]?.floor_id];
      const key = floor?.name ?? "Overig";
      if (!floors.has(key)) floors.set(key, { level: floor?.level ?? 99, rooms: [] });
      floors.get(key).rooms.push(r);
    }
    const list = (rooms) => rooms.map((r) => `<option value="${r.id}"${r.id === this.view.room ? " selected" : ""}>${esc(r.name)}</option>`).join("");
    if (floors.size === 1) return list([...floors.values()][0].rooms);
    return [...floors].sort((a, b) => a[1].level - b[1].level).map(([name, f]) => `<optgroup label="${esc(name)}">${list(f.rooms)}</optgroup>`).join("");
  }

  newRoom() {
    const used = new Set(this.data.rooms.map((r) => r.area_id));
    const areas = Object.values(this._hass.areas ?? {}).filter((a) => !used.has(a.area_id)).sort((a, b) => a.name.localeCompare(b.name, "nl"));
    return `<section class="col" style="max-width:560px"><h2>Kamer toevoegen</h2><p>Meet de kamer op vloerhoogte. Zijn twee muren tegenover elkaar niet even breed, vul dan de kleinste maat in.</p>
<label>Ruimte uit Home Assistant<select id="nr-area"><option value="">Andere kamer</option>${areas.map((a, i) => `<option value="${esc(a.area_id)}"${i ? "" : " selected"}>${esc(a.name)}</option>`).join("")}</select></label>
<label id="nr-own" ${areas.length ? "hidden" : ""}>Naam<input id="nr-name" maxlength="60"></label>
<div class="g3">${this.num("nr-W", "Breedte (cm)", "")}${this.num("nr-L", "Lengte (cm)", "")}${this.num("nr-H", "Plafond (cm)", 260)}</div>
<p class="s">De breedte zie je op de plattegrond van links naar rechts, de lengte van boven naar beneden. Schuine wanden en L-vormen kunnen nog niet; verdeel zo'n kamer in rechthoeken.</p>
<div class="g2"><button type="button" class="main" data-do="create-room">Toevoegen</button>${this.data.rooms.length ? `<button type="button" data-do="cancel">Annuleren</button>` : ""}</div></section>`;
  }

  num(id, label, value, extra = "") {
    return `<label>${label}<input id="${id}" type="number" inputmode="numeric" min="0" max="5000" value="${value}" ${extra}></label>`;
  }

  // ---- plattegrond ----------------------------------------------------

  wallColor(r, a) {
    return this.finish(r.walls[a].finish)?.hex ?? PLAIN;
  }

  plan(k) {
    const { room: r, view: v } = this;
    const T = 9, p = 44, big = Math.max(r.W, r.L), fs = Math.max(r.W, r.L * 0.75) / 22;
    let h = `<rect width="${r.W}" height="${r.L}" fill="var(--floor)"/>`;
    for (const [a, x, y, w, d] of [["n", -T, -T, r.W + 2 * T, T], ["s", -T, r.L, r.W + 2 * T, T], ["e", r.W, -T, T, r.L + 2 * T], ["w", -T, -T, T, r.L + 2 * T]]) {
      const on = v.tab !== "room" && a === v.wall;
      h += `<rect data-wall="${a}" x="${x}" y="${y}" width="${w}" height="${d}" fill="${this.wallColor(r, a)}" stroke="${on ? "var(--new)" : "var(--ink)"}" stroke-width="${on ? 4 : 1.2}" style="cursor:pointer"/>`;
    }
    for (const o of r.open) {
      if (isPoint(o)) continue;
      const q = place(r, o.wall, o.u, o.w, 0), flat = o.wall === "n" || o.wall === "s", out = o.wall === "n" || o.wall === "w" ? -T : 0;
      h += `<rect x="${q.x + (flat ? 0 : out)}" y="${q.y + (flat ? out : 0)}" width="${flat ? o.w : T}" height="${flat ? T : o.w}" fill="${o.t === "raam" ? PARTS.raam.color : "var(--bg)"}" stroke="var(--ink)" pointer-events="none"/>`;
      if (o.t === "deur" && !o.out) {
        const z = place(r, o.wall, o.u, o.w, o.w);
        h += `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.d}" fill="none" stroke="var(--soft)" stroke-dasharray="5 5" pointer-events="none"/>`;
      }
    }
    const box = (i, c) => {
      const tall = i.d > i.w * 1.3, thin = Math.min(i.w, i.d) < fs * 1.3, len = Math.max(i.w, i.d);
      let tx = i.x + i.w / 2, ty = i.y + i.d / 2, size = Math.min(fs, len / (i.name.length * 0.56));
      if (thin) {
        size = fs * 0.8;
        if (tall) tx = i.x > r.W / 2 ? i.x - fs * 0.8 : i.x + i.w + fs * 0.8;
        else ty = i.y > r.L / 2 ? i.y - fs * 0.8 : i.y + i.d + fs * 0.8;
      }
      const dims = !thin && Math.min(i.w, i.d) > fs * 2.7 ? `<tspan x="${tx}" dy="${size * 1.2}" font-size="${size * 0.82}" font-weight="400">${tall ? `${i.d} × ${i.w}` : `${i.w} × ${i.d}`}</tspan>` : "";
      return `<g ${c.attr}><rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.d}" rx="3" fill="${c.fill}" stroke="${c.edge ?? "var(--ink)"}" stroke-width="${c.sw ?? 1.5}"/><text x="${tx}" y="${ty}" font-size="${size}" text-anchor="middle" dominant-baseline="central" ${tall ? `transform="rotate(-90 ${tx} ${ty})"` : ""} style="fill:${c.text ?? "var(--ink)"};font-weight:500" pointer-events="none">${esc(i.name)}${dims}</text></g>`;
    };
    for (const i of r.items) {
      if (k && i.id === this.fit.rep) continue;
      const on = v.tab === "room" && v.item === i.id;
      h += box(i, { fill: i.fix ? "var(--heat)" : "var(--item)", edge: on ? "var(--new)" : undefined, sw: on ? 4 : 1.5, attr: `data-item="${i.id}"${v.tab === "room" ? ' class="drag"' : ""}` });
    }
    if (k) h += box({ ...k.box, name: this.fit.name }, { fill: k.hits.length || !k.fits ? "#b3331a" : "#0b6b4f", sw: 2, text: "#fff", attr: 'data-new class="drag"' });
    for (const o of r.open.filter(isPoint)) {
      const m = place(r, o.wall, o.u + o.w / 2, 0, 0);
      h += `<circle cx="${m.x}" cy="${m.y}" r="6" fill="${PARTS[o.t].color}" stroke="var(--ink)" stroke-width="1.5" pointer-events="none"/>`;
    }
    h += `<text x="${r.W / 2}" y="-18" font-size="${fs}" text-anchor="middle">${cm(r.W)}</text><text x="-20" y="${r.L / 2}" font-size="${fs}" text-anchor="middle" transform="rotate(-90 -20 ${r.L / 2})">${cm(r.L)}</text>`;
    return `<svg id="plan" role="img" aria-label="Plattegrond van ${esc(r.name)}" viewBox="${-p} ${-p} ${r.W + p * 1.5} ${r.L + p * 1.5}" data-big="${big}">${h}</svg>`;
  }

  // ---- past het? ------------------------------------------------------

  verdict(k) {
    const { fit: f, room: r, view: v } = this;
    const wall = low(r.walls[v.wall].name);
    if (k.tooHigh) return ["no", "Past niet", `Het meubel is ${cm(k.tooHigh)} te hoog voor het plafond.`];
    if (k.tooDeep) return ["no", "Past niet", `Het meubel is ${cm(k.tooDeep)} te diep voor de kamer.`];
    if (!k.fits) return ["no", "Past niet", `Bij ${wall} is op deze diepte hooguit ${cm(k.widest)} vrij. Je komt ${cm(f.w - k.widest)} tekort.${k.switches.length ? ` Vrij moet blijven: ${k.switches.map((o) => low(o.name)).join(" en ")}.` : ""}`];
    if (k.hits.length) return ["mid", "Past, maar niet hier", `Botst nu met: ${k.hits.map((o) => esc(o.name) + (o.kind === "swing" ? " (draairuimte)" : o.kind === "switch" ? " (moet bereikbaar blijven)" : "")).join(", ")}. Verschuif het meubel.`];
    if (k.walk < MIN_WALK) return ["mid", "Past, maar krap", `Er blijft ${cm(k.walk)} loopruimte voor het meubel. Reken op minstens ${MIN_WALK} cm.`];
    return ["", "Past", `Links ${cm(k.left)} vrij, rechts ${cm(k.right)}.`];
  }

  facts(k) {
    const f = this.fit, blocked = k.doors.filter((d) => !d.ok), out = [`Grootste vrije breedte langs deze muur: <b>${cm(k.widest)}</b>`];
    if (k.fits && !k.hits.length) out.push(`Loopruimte ervoor: <b>${cm(k.walk)}</b>`);
    if (k.window) out.push(`Let op: het meubel komt ${cm(f.h - k.window.lo)} voor ${low(k.window.name)}.`);
    if (k.behind.length) out.push(`Komt achter het meubel: ${k.behind.map((o) => low(o.name)).join(" en ")}.`);
    if (k.doors.length) out.push(blocked.length ? `Gaat niet recht in één stuk door: ${blocked.map((d) => `${low(d.name)} (${d.w} × ${d.h})`).join(", ")}.` : "Gaat recht in één stuk door de deur. Bochten en de trap zijn niet meegerekend.");
    if (k.old) {
      const diff = f.w - Math.max(k.old.w, k.old.d);
      out.push(`Vergeleken met ${low(k.old.name)}: ${diff ? `${cm(Math.abs(diff))} ${diff > 0 ? "breder" : "smaller"}` : "even breed"}.`);
    }
    return out.map((t) => `<li>${t}</li>`).join("");
  }

  fitView(k) {
    const { fit: f, room: r, view: v } = this;
    const [cls, title, text] = this.verdict(k);
    return `<div class="ver ${cls}" id="ver" aria-live="polite"><b>${title}</b>${text}</div>
<div class="chips">${PRESETS.map((p, i) => `<button type="button" data-do="preset" data-v="${i}" aria-pressed="${p[0] === f.name}">${p[0]}</button>`).join("")}</div>
<label>Naam<input id="f-name" maxlength="60" value="${esc(f.name)}"></label>
<div class="g3">${this.num("f-w", "Breedte (cm)", f.w)}${this.num("f-d", "Diepte (cm)", f.d)}${this.num("f-h", "Hoogte (cm)", f.h)}</div>
<div class="g2"><label>Tegen welke muur<select id="f-wall">${WALLS.map((a) => `<option value="${a}"${a === v.wall ? " selected" : ""}>${esc(r.walls[a].name)}</option>`).join("")}</select></label>
<label>Vervangt<select id="f-rep"><option value="">Niets, komt erbij</option>${r.items.filter((i) => !i.fix).map((i) => `<option value="${i.id}"${i.id === f.rep ? " selected" : ""}>${esc(i.name)}</option>`).join("")}</select></label></div>
<label>Schuif langs de muur<input id="f-pos" type="range" min="0" step="1" max="${Math.max(0, k.L - f.w)}" value="${k.pos}"></label>
<ul class="facts" id="facts">${this.facts(k)}</ul>
<button type="button" id="put" data-do="put" ${k.fits && !k.hits.length ? "" : "disabled"}>${f.rep ? "Vervang in de kamer" : "Zet in de kamer"}</button>`;
  }

  // Tijdens typen en slepen alleen het nodige verversen, zodat het invoerveld blijft staan.
  refreshFit() {
    const k = check(this.room, this.view.wall, this.fit);
    this.fit.pos = k.pos;
    const [cls, title, text] = this.verdict(k);
    this.$("ver").className = `ver ${cls}`;
    this.$("ver").innerHTML = `<b>${title}</b>${text}`;
    this.$("facts").innerHTML = this.facts(k);
    this.$("f-pos").max = Math.max(0, k.L - this.fit.w);
    this.$("f-pos").value = k.pos;
    this.$("put").disabled = !k.fits || k.hits.length > 0;
    this.redrawPlan(k);
  }

  redrawPlan(k = null) {
    const box = document.createElement("div");
    box.innerHTML = this.plan(k);
    morph(this.$("plan"), box.firstChild);
  }

  // ---- kamer ----------------------------------------------------------

  photoField(photo, what) {
    return `${photo ? `<img class="photo" data-photo="${photo}" alt="Foto van ${esc(what)}">` : ""}<label>${photo ? "Andere foto" : "Foto"}<input id="photo" type="file" accept="image/*"></label>${photo ? `<button type="button" data-do="photo-off">Foto weghalen</button>` : ""}`;
  }

  roomView() {
    const { room: r, view: v } = this;
    const i = r.items.find((x) => x.id === v.item);
    return `${i ? `<div class="col" id="edit"><h3>${esc(i.name)} aanpassen</h3><label>Naam<input id="i-name" maxlength="60" value="${esc(i.name)}"></label>
<div class="g3">${this.num("i-w", "Breedte (cm)", i.w)}${this.num("i-d", "Diepte (cm)", i.d)}${this.num("i-h", "Hoogte (cm)", i.h)}</div><p class="s">Breedte en diepte zoals het op de plattegrond staat.</p>
<label>Notitie<textarea id="i-note" rows="2" maxlength="1000" placeholder="Merk, winkel, kleur…">${esc(i.note)}</textarea></label>${this.photoField(i.photo, i.name)}
<div class="g2"><button type="button" data-do="turn">Kwartslag draaien</button><button type="button" data-do="del-item">Verwijderen</button></div><button type="button" data-do="close">Klaar</button></div>` : ""}
<h3>In deze kamer</h3>${r.items.length ? `<ul>${r.items.map((x) => `<li><button type="button" data-do="item" data-v="${x.id}"><span class="sw" ${x.photo ? `data-photo="${x.photo}"` : `style="background:${x.fix ? "var(--heat)" : "var(--item)"}"`}></span><span>${esc(x.name)}</span><span class="s">${Math.max(x.w, x.d)} × ${Math.min(x.w, x.d)} × ${x.h}</span></button></li>`).join("")}</ul>` : `<p class="s">Nog leeg. Voeg de meubels en verwarmingen toe die er staan.</p>`}
<div class="g2"><button type="button" class="main" data-do="add-item">+ Meubel</button><button type="button" data-do="add-heat">+ Verwarming</button></div>
<h3>Kamer</h3><label>Naam<input id="r-name" maxlength="60" value="${esc(r.name)}"></label>
<div class="g3">${this.num("r-W", "Breedte (cm)", r.W)}${this.num("r-L", "Lengte (cm)", r.L)}${this.num("r-H", "Plafond (cm)", r.H)}</div>
<label>Notitie<textarea id="r-note" rows="2" maxlength="1000" placeholder="Vloer, plinten, plafondverf…">${esc(r.note)}</textarea></label>
<button type="button" data-do="del-room">${v.sure ? "Zeker weten? Tik nog eens om te verwijderen" : "Kamer verwijderen"}</button>`;
  }

  // ---- muren ----------------------------------------------------------

  elevation() {
    const { room: r, view: v } = this;
    const a = v.wall, L = wallLength(r, a), H = r.H, fs = Math.max(L, H) / 24, f = this.finish(r.walls[a].finish);
    let h = `<rect width="${L}" height="${H}" fill="${f?.hex ?? PLAIN}" stroke="var(--ink)" stroke-width="1.5"/>`;
    if (f?.kind === "behang") for (let x = f.roll_w; x < L; x += f.roll_w) h += `<path d="M${x} 0V${H}" stroke="#14161f" stroke-opacity=".25" stroke-dasharray="6 6"/>`;
    const parts = r.open.filter((o) => o.wall === a), sel = parts.find((o) => o.id === v.part);
    const show = (o) => {
      const on = o === sel, y = H - o.hi, hh = o.hi - o.lo;
      h += `<g data-part="${o.id}" class="drag">${isPoint(o) ? `<rect x="${o.u - 10}" y="${y - 10}" width="${o.w + 20}" height="${hh + 20}" fill="transparent"/>` : ""}<rect x="${o.u}" y="${y}" width="${o.w}" height="${hh}" fill="${PARTS[o.t].color}" stroke="${on ? "#d9431e" : "#14161f"}" stroke-width="${on ? 5 : 2}"/>${o.t === "raam" ? `<path d="M${o.u + o.w / 2} ${y}v${hh}" stroke="#14161f" stroke-width="2"/>` : ""}</g>`;
    };
    parts.filter((o) => !isPoint(o)).forEach(show);
    for (const i of r.items) {
      const q = seenFrom(r, a, i);
      if (q.v > 15) continue;
      const size = Math.min(fs, q.w / (i.name.length * 0.56)), x = q.u + q.w / 2;
      h += `<rect x="${q.u}" y="${H - i.h}" width="${q.w}" height="${i.h}" rx="3" fill="${i.fix ? "#ffd9cc" : "#fff"}" fill-opacity=".92" stroke="#14161f" stroke-width="1.5" pointer-events="none"/><text x="${x}" y="${H - i.h / 2 - size / 2}" font-size="${size}" text-anchor="middle" dominant-baseline="central" style="fill:#14161f;font-weight:500" pointer-events="none">${esc(i.name)}<tspan x="${x}" dy="${size * 1.2}" font-weight="400">${q.w} × ${i.h}</tspan></text>`;
    }
    parts.filter(isPoint).forEach(show);
    if (sel) {
      const y = H - sel.lo + (sel.lo > 14 ? 9 : -6);
      h += `<g stroke="#d9431e" stroke-width="2" pointer-events="none"><path d="M0 ${y}H${sel.u}"/>${sel.lo ? `<path d="M${sel.u + sel.w / 2} ${H - sel.lo}V${H}"/>` : ""}</g>`;
    }
    h += `<text x="${L / 2}" y="${H + fs * 1.5}" font-size="${fs}" text-anchor="middle">${cm(L)} breed, ${cm(H)} hoog</text>`;
    return `<svg id="elev" role="img" aria-label="Vooraanzicht van ${esc(r.walls[a].name)}" viewBox="-3 -3 ${L + 6} ${H + fs * 2.4}">${h}</svg>`;
  }

  partForm(o, L) {
    return `<div class="col"><h3>${esc(o.name)} aanpassen</h3><label>Naam<input id="p-name" maxlength="60" value="${esc(o.name)}"></label><div class="g2">${this.num("p-u", "Vanaf links (cm)", o.u)}
${o.t === "deur" ? `<label>Draait<select id="p-out"><option value="">De kamer in</option><option value="1"${o.out ? " selected" : ""}>De kamer uit of schuifdeur</option></select></label>` : this.num("p-lo", "Vanaf de vloer (cm)", o.lo)}${this.num("p-w", "Breedte (cm)", o.w)}${this.num("p-hh", "Hoogte (cm)", o.hi - o.lo)}</div>
<p class="s">Rechts blijft ${cm(L - o.u - o.w)} over.</p><div class="g2"><button type="button" data-do="close">Klaar</button><button type="button" data-do="del-part">Verwijderen</button></div></div>`;
  }

  wallView() {
    const { room: r, view: v } = this;
    const a = v.wall, L = wallLength(r, a), f = this.finish(r.walls[a].finish);
    const parts = r.open.filter((o) => o.wall === a), sel = parts.find((o) => o.id === v.part);
    return `<div class="chips">${WALLS.map((w) => `<button type="button" data-do="wall" data-v="${w}" aria-pressed="${w === a}">${esc(r.walls[w].name)}</button>`).join("")}</div>
${this.elevation()}<p class="s">Kijk recht op de muur. Tik op een onderdeel of sleep het naar de juiste plek.</p>
${sel ? this.partForm(sel, L) : `<h3>Op deze muur</h3>${parts.length ? `<ul>${parts.map((o) => `<li><button type="button" data-do="part" data-v="${o.id}"><span class="sw" style="background:${PARTS[o.t].color}"></span><span>${esc(o.name)}</span><span class="s">${cm(o.u)} van links</span></button></li>`).join("")}</ul>` : `<p class="s">Nog niets. Voeg hieronder toe wat er zit.</p>`}`}
<div class="chips">${Object.entries(PARTS).map(([t, x]) => `<button type="button" data-do="add-part" data-v="${t}">+ ${x.label}</button>`).join("")}<button type="button" data-do="add-heat">+ Verwarming</button></div>
<h3>Verf of behang</h3><label>Op deze muur<select id="w-finish"><option value="">Nog niet ingevuld</option>${this.data.finishes.map((x) => `<option value="${x.id}"${x.id === f?.id ? " selected" : ""}>${esc(this.finishName(x))}</option>`).join("")}<option value="new">Nieuwe verf of behang…</option></select></label>
${f ? this.finishInfo(f) : ""}
<h3>Naam en maten</h3><label>Naam van de muur<input id="w-name" maxlength="60" value="${esc(r.walls[a].name)}"></label><div class="g2">${this.num("w-len", "Breedte (cm)", L)}${this.num("w-H", "Hoogte (cm)", r.H)}</div><p class="s">${esc(r.walls[OPPOSITE[a]].name)}, ertegenover, krijgt dezelfde breedte. De hoogte geldt voor de hele kamer.</p>`;
  }

  finishName(f) {
    return [f.code, f.name].filter(Boolean).join(" ");
  }

  swatch(f, cls = "") {
    return `<span class="sw ${cls}" ${f.photo && cls ? `data-photo="${f.photo}"` : ""} style="background-color:${f.hex}"></span>`;
  }

  finishInfo(f) {
    const { room: r, view: v } = this;
    const walls = WALLS.filter((a) => r.walls[a].finish === f.id), one = wallArea(r, v.wall), all = walls.reduce((s, a) => s + wallArea(r, a), 0);
    const n1 = rolls(r, [v.wall], f), n2 = rolls(r, walls, f);
    const need = f.kind === "verf" ? `${nl(paintLitres(one, f))} liter${walls.length > 1 ? `, ${nl(paintLitres(all, f))} liter voor alle ${walls.length} muren in deze kleur` : ""}`
      : n1 == null ? "De rol is korter dan één baan" : `${n1} ${n1 === 1 ? "rol" : "rollen"}${walls.length > 1 ? `, ${n2} rollen voor alle ${walls.length} muren` : ""}`;
    const rows = [["Merk", f.brand], ["Kleurcode", f.code], [f.kind === "verf" ? "Glansgraad" : "Soort", f.gloss], ["Aangebracht", f.date], ["Partijnummer", f.lot], ["Oppervlak", `${nl(one)} m² zonder ramen en deuren`], ["Nodig", need], ["Notitie", f.note]];
    return `<div class="row">${this.swatch(f, "big")}<div><h2>${esc(f.name)}</h2><p class="s">${f.kind === "verf" ? `${f.coats} ${f.coats === 1 ? "laag" : "lagen"}, ${nl(f.coverage)} m² per liter` : `Rol van ${nl(f.roll_w)} cm × ${nl(f.roll_l / 100, 2)} m`}</p></div></div>
<dl>${rows.filter((x) => x[1]).map((x) => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl>
<p class="s">De kleur op een scherm wijkt af van de muur; de code is leidend.</p><button type="button" data-do="edit-finish" data-v="${f.id}">Verf of behang aanpassen</button>`;
  }

  // ---- verf en behang -------------------------------------------------

  finishForm() {
    const f = this.view.draft, verf = f.kind === "verf";
    const text = (id, label, ph = "") => `<label>${label}<input id="n-${id}" maxlength="${id === "name" ? 60 : 120}" value="${esc(f[id])}" placeholder="${ph}"></label>`;
    const used = this.data.rooms.flatMap((r) => WALLS.filter((a) => f.id && r.walls[a].finish === f.id).map((a) => `${r.name}, ${r.walls[a].name.toLowerCase()}`));
    return `<section class="col" style="max-width:640px"><h2>${f.id ? "Aanpassen" : "Nieuwe verf of behang"}</h2>
<div class="chips"><button type="button" data-do="kind" data-v="verf" aria-pressed="${verf}">Verf</button><button type="button" data-do="kind" data-v="behang" aria-pressed="${!verf}">Behang</button></div>
${text("name", "Naam", verf ? "Bijvoorbeeld: zuiver wit" : "Bijvoorbeeld: wolkjes")}<div class="g2">${text("brand", "Merk")}${text("code", verf ? "Kleurcode" : "Artikelnummer", verf ? "RAL 9010" : "")}</div>
<div class="g2"><label>Kleur ongeveer<input id="n-hex" type="color" value="${esc(f.hex)}"></label>${text("gloss", verf ? "Glansgraad" : "Soort", verf ? "Extra mat" : "Vliesbehang")}</div>
<div class="g2">${text("date", "Aangebracht", "Mei 2025")}${text("lot", "Partijnummer")}</div>
${verf ? `<div class="g2">${this.num("n-coverage", "m² per liter", f.coverage, 'step="0.1"')}${this.num("n-coats", "Aantal lagen", f.coats)}</div><p class="s">De m² per liter staan op het blik.</p>` : `<div class="g3">${this.num("n-roll_w", "Rolbreedte (cm)", f.roll_w, 'step="0.1"')}${this.num("n-roll_l", "Rollengte (cm)", f.roll_l)}${this.num("n-repeat", "Patroon (cm)", f.repeat)}</div><p class="s">Patroon is de hoogte waarna de tekening zich herhaalt. Vul 0 in als dat niet uitmaakt.</p>`}
<label>Notitie<textarea id="n-note" rows="3" maxlength="1000" placeholder="Winkel, mengcode, restje in de garage…">${esc(f.note)}</textarea></label>${this.photoField(f.photo, "de verf of het behang")}
<div class="g2"><button type="button" class="main" data-do="save-finish">Bewaren</button><button type="button" data-do="cancel">Annuleren</button></div>
${f.id ? used.length ? `<p class="s">Zit op: ${esc(used.join("; "))}. Haal het daar eerst weg als je het wilt verwijderen.</p>` : `<button type="button" data-do="del-finish">Verwijderen</button>` : ""}</section>`;
  }

  found() {
    const words = this.view.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const all = this.data.rooms.flatMap((r) => [
      ...WALLS.map((a) => [a, this.finish(r.walls[a].finish)]).filter((x) => x[1]).map(([a, f]) => ({ v: `${r.id}|wall|${a}`, t: this.finishName(f), s: `${r.name}, ${r.walls[a].name.toLowerCase()}`, x: `${f.kind} ${f.brand} ${f.gloss} ${f.lot} ${f.note} muur kleur`, i: this.swatch(f) })),
      ...r.open.map((o) => ({ v: `${r.id}|wall|${o.wall}|${o.id}`, t: o.name, s: `${r.name}, ${r.walls[o.wall].name.toLowerCase()}, ${cm(o.u)} van links`, x: PARTS[o.t].label, i: `<span class="sw" style="background:${PARTS[o.t].color}"></span>` })),
      ...r.items.map((i) => ({ v: `${r.id}|item|${i.id}`, t: i.name, s: `${r.name}, ${Math.max(i.w, i.d)} × ${Math.min(i.w, i.d)} × ${i.h} cm`, x: `${i.fix ? "verwarming radiator" : "meubel"} ${i.note}`, i: `<span class="sw" ${i.photo ? `data-photo="${i.photo}"` : `style="background:${i.fix ? "var(--heat)" : "var(--item)"}"`}></span>` })),
    ]).filter((o) => words.every((w) => `${o.t} ${o.s} ${o.x}`.toLowerCase().includes(w)));
    return all.slice(0, 200).map((o) => `<li><button type="button" data-do="found" data-v="${o.v}">${o.i}<span>${esc(o.t)}<br><span class="s">${esc(o.s)}</span></span><span aria-hidden="true">›</span></button></li>`).join("") || `<li style="padding:14px 0">Niets gevonden. Probeer een kamer, kleurcode of meubel.</li>`;
  }

  // ---- bediening ------------------------------------------------------

  async act(what, value, button) {
    const { view: v, room: r, fit: f } = this;
    const sure = v.sure;
    v.sure = false;
    const item = r?.items.find((i) => i.id === v.item), part = r?.open.find((o) => o.id === v.part);
    const removed = (list, x, text) => {
      const at = list.indexOf(x);
      list.splice(at, 1);
      v.item = v.part = null;
      if (x.id === f.rep && list === r.items) f.rep = null;
      this.changed();
      this.toast(text, "Ongedaan maken", () => {
        const now = this.data.rooms.find((q) => q.id === r.id), into = now && (list === r.items ? now.items : now.open);
        if (!into) return;
        into.splice(at, 0, { ...x, id: into.some((y) => y.id === x.id) ? nextId(into) : x.id });
        this.openRoom(r.id);
        this.changed();
      });
    };
    const addItem = (x) => {
      const i = { id: nextId(r.items), note: "", photo: null, fix: false, ...x };
      keepItem(r, i);
      r.items.push(i);
      Object.assign(v, { tab: "room", item: i.id });
      this.changed();
    };
    switch (what) {
      case "tab": Object.assign(v, { tab: value, mode: null, item: null, part: null }); this.draw(); break;
      case "new-room": v.mode = "new-room"; this.draw(); break;
      case "cancel": case "close": Object.assign(v, { mode: null, item: null, part: null, draft: null }); this.draw(); break;
      case "create-room": await this.createRoom(button); break;
      case "preset": { const p = PRESETS[value]; Object.assign(f, { name: p[0], w: p[1], d: p[2], h: p[3], pos: null, rep: r.items.find((i) => i.name.toLowerCase() === p[0].toLowerCase())?.id ?? null }); this.draw(); break; }
      case "put": {
        const k = check(r, v.wall, f), old = r.items.find((i) => i.id === f.rep);
        if (!k.fits || k.hits.length) break;
        const before = copy(r.items);
        if (old) r.items.splice(r.items.indexOf(old), 1);
        addItem({ name: f.name, h: f.h, ...k.box });
        f.rep = v.item;
        this.toast(old ? `${old.name} is vervangen.` : `${f.name} staat in de kamer.`, "Ongedaan maken", () => {
          const now = this.data.rooms.find((q) => q.id === r.id);
          if (now) { now.items = before; this.openRoom(r.id); this.changed(); }
        });
        break;
      }
      case "item": v.item = +value; this.draw(); this.$("edit")?.scrollIntoView({ block: "nearest" }); break;
      case "add-item": addItem({ name: "Nieuw meubel", x: r.W / 2 - 40, y: r.L / 2 - 20, w: 80, d: 40, h: 75 }); break;
      case "add-heat": { const w = Math.min(100, wallLength(r, v.wall)); addItem({ name: "Verwarming", fix: true, h: 60, ...place(r, v.wall, Math.round((wallLength(r, v.wall) - w) / 2), w, 10) }); break; }
      case "turn":
        if (item && item.d <= r.W && item.w <= r.L) {
          const cx = item.x + item.w / 2, cy = item.y + item.d / 2;
          [item.w, item.d] = [item.d, item.w];
          item.x = cx - item.w / 2; item.y = cy - item.d / 2;
          keepItem(r, item);
          this.changed();
        } else this.toast("Gedraaid past dit meubel niet in de kamer.");
        break;
      case "del-item": if (item) removed(r.items, item, `${item.name} is verwijderd.`); break;
      case "wall": Object.assign(v, { wall: value, part: null }); f.pos = null; this.draw(); break;
      case "part": v.part = +value; this.draw(); break;
      case "add-part": {
        const p = PARTS[value], o = { id: nextId(r.open), t: value, name: p.label, wall: v.wall, u: (wallLength(r, v.wall) - p.w) / 2, w: p.w, lo: p.lo, hi: p.hi, out: false };
        keepOpening(r, o);
        r.open.push(o);
        v.part = o.id;
        this.changed();
        break;
      }
      case "del-part": if (part) removed(r.open, part, `${part.name} is verwijderd.`); break;
      case "del-room": if (sure) await this.remove("rooms", r.id, `${r.name} is verwijderd.`); else { v.sure = true; this.draw(); } break;
      case "edit-finish": Object.assign(v, { mode: "finish", draft: copy(this.finish(value)) }); this.draw(); break;
      case "kind": this.readDraft(); v.draft.kind = value; this.draw(); break;
      case "photo-off": if (v.mode === "finish") { this.readDraft(); v.draft.photo = null; this.draw(); } else if (item) { item.photo = null; this.changed(); } break;
      case "save-finish": await this.saveFinish(button); break;
      case "del-finish": await this.remove("finishes", v.draft.id, "Verwijderd."); break;
      case "found": { const [id, kind, x, sub] = value.split("|"); this.openRoom(id); Object.assign(v, kind === "item" ? { tab: "room", item: +x } : { tab: "wall", wall: x, part: sub ? +sub : null }); this.draw(); this.scrollTo?.(0, 0); break; }
    }
  }

  async createRoom(button) {
    const area = this.$("nr-area").value, name = area ? this.areaName(area) : this.$("nr-name").value.trim();
    const [W, L, H] = ["W", "L", "H"].map((k) => Math.round(+this.$(`nr-${k}`).value));
    if (!name) return this.toast("Geef de kamer een naam.");
    if (![W, L, H].every((n) => n >= 50 && n <= 5000)) return this.toast("Vul alle maten in centimeters in, minstens 50.");
    button.disabled = true;
    const walls = Object.fromEntries(WALLS.map((a) => [a, { name: WALL_NAMES[a], finish: null }]));
    try {
      const room = await this._hass.callWS({ type: `${DOMAIN}/save`, room: { name: name.slice(0, 60), area_id: area || null, W, L, H, walls } });
      if (!this.data.rooms.some((r) => r.id === room.id)) this.data.rooms.push(room);
      this.openRoom(room.id);
      this.view.tab = "wall";
      this.draw();
    } catch (err) {
      button.disabled = false;
      this.toast(`Toevoegen is mislukt: ${err.message || err}`);
    }
  }

  readDraft() {
    const f = this.view.draft;
    for (const el of this.root.querySelectorAll('[id^="n-"]')) {
      const key = el.id.slice(2);
      f[key] = el.type === "number" ? +el.value : el.value;
    }
  }

  async saveFinish(button) {
    this.readDraft();
    const { view: v } = this, f = v.draft, assign = v.assign;
    f.name = f.name.trim();
    if (!f.name) return this.toast("Geef de verf of het behang een naam.");
    f.coats = Math.round(f.coats);
    if (!(f.coverage > 0 && f.coats > 0 && f.roll_w > 0 && f.roll_l > 0)) return this.toast("Controleer de getallen: ze moeten groter dan 0 zijn.");
    button.disabled = true;
    try {
      const saved = await this._hass.callWS({ type: `${DOMAIN}/save`, finish: f });
      this.data.finishes = [...this.data.finishes.filter((x) => x.id !== saved.id), saved];
      Object.assign(v, { mode: null, draft: null, assign: null });
      if (assign && this.room) { this.room.walls[assign].finish = saved.id; this.changed(); } else this.draw();
    } catch (err) {
      button.disabled = false;
      this.toast(err.code === "conflict" ? "Iemand anders heeft dit net gewijzigd. Annuleer en open het opnieuw." : `Bewaren is mislukt: ${err.message || err}`);
    }
  }

  async remove(kind, id, text) {
    try {
      const entry = this.pending.get(id);
      if (entry) { clearTimeout(entry.timer); this.pending.delete(id); }
      await this._hass.callWS({ type: `${DOMAIN}/delete`, kind, entry_id: id });
      this.data[kind] = this.data[kind].filter((x) => x.id !== id);
      Object.assign(this.view, { mode: null, draft: null });
      if (kind === "rooms") this.openRoom(this.data.rooms[0]?.id ?? null);
      this.draw();
      this.toast(text);
    } catch (err) {
      this.toast(err.code === "in_use" ? "Dit zit nog op een muur. Haal het daar eerst weg." : `Verwijderen is mislukt: ${err.message || err}`);
    }
  }

  typing(el) {
    const f = this.fit, key = { "f-w": "w", "f-d": "d", "f-h": "h" }[el.id];
    if (key) {
      const n = Math.round(+el.value);
      if (n > 0 && n <= 5000) { f[key] = n; f.pos = null; this.refreshFit(); }
    } else if (el.id === "f-pos") { f.pos = +el.value; this.refreshFit(); }
    else if (el.id === "q") { this.view.q = el.value; this.$("found").innerHTML = this.found(); this.fillPhotos(); }
  }

  async edit(el) {
    const { view: v, room: r, fit: f } = this, n = Math.round(+el.value), text = el.value.trim();
    const item = r?.items.find((i) => i.id === v.item), part = r?.open.find((o) => o.id === v.part);
    const [group, key] = [el.id[0], el.id.slice(2)];
    if (el.id === "photo") return this.pickPhoto(el, item);
    if (el.id === "room") { this.openRoom(el.value); return this.draw(); }
    if (el.id === "nr-area") { this.$("nr-own").hidden = !!el.value; return undefined; }
    if (el.id === "f-name") { f.name = text || f.name; return this.settle(); }
    if (el.id === "f-wall") { v.wall = el.value; f.pos = null; return this.draw(); }
    if (el.id === "f-rep") { f.rep = +el.value || null; f.pos = null; return this.draw(); }
    if (el.id === "w-finish") {
      if (el.value === "new") {
        Object.assign(v, { mode: "finish", assign: v.wall, draft: { kind: "verf", name: "", brand: "", code: "", hex: "#e8e8e4", gloss: "", date: "", lot: "", note: "", photo: null, coverage: 10, coats: 2, roll_w: 53, roll_l: 1005, repeat: 0 } });
        return this.draw();
      }
      r.walls[v.wall].finish = el.value || null;
      return this.changed(true);
    }
    const size = n >= 50 && n <= 5000;
    if (el.id === "w-name") { if (text) r.walls[v.wall].name = text; }
    else if (el.id === "w-len" || el.id === "w-H" || /^r-[WLH]$/.test(el.id)) {
      if (!size) { this.toast("Een kamer is minstens 50 cm."); return this.settle(); }
      resizeRoom(r, el.id === "w-len" ? (v.wall === "n" || v.wall === "s" ? "W" : "L") : key, n);
    } else if (el.id === "r-name") { if (text) r.name = text; }
    else if (el.id === "r-note") r.note = text;
    else if (group === "i" && item) {
      if (key === "name") item.name = text || item.name;
      else if (key === "note") item.note = text;
      else if (n > 0) item[key] = n;
      keepItem(r, item);
    } else if (group === "p" && part) {
      const h = part.hi - part.lo;
      if (key === "name") part.name = text || part.name;
      else if (key === "out") part.out = !!el.value;
      else if (n >= 0) {
        if (key === "u") part.u = n;
        if (key === "w") part.w = n;
        if (key === "lo") { part.lo = n; part.hi = n + h; }
        if (key === "hh") part.hi = part.lo + n;
      }
      keepOpening(r, part);
    } else return undefined;
    return this.changed(true);
  }

  async pickPhoto(el, item) {
    const file = el.files?.[0], { view: v, room: r } = this;
    if (!file) return;
    el.disabled = true;
    this.toast("Foto uploaden…");
    try {
      const id = await this.upload(file);
      this.$("toast").hidden = true;
      if (v.mode === "finish") { this.readDraft(); v.draft.photo = id; this.draw(); }
      else {
        const now = this.data.rooms.find((q) => q.id === r.id)?.items.find((i) => i.id === item?.id);
        if (now) { now.photo = id; this.changed(true); }
      }
    } catch (err) {
      el.disabled = false;
      this.toast(`De foto kon niet worden toegevoegd: ${err.message || err}`);
    }
  }

  // ---- slepen ---------------------------------------------------------

  point(e, svg) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }

  dragStart(e) {
    const { view: v, room: r } = this, plan = e.target.closest("#plan"), elev = e.target.closest("#elev");
    if (!r || (!plan && !elev) || e.button) return;
    if (elev) {
      const hit = e.target.closest("[data-part]");
      if (!hit) return;
      v.part = +hit.dataset.part;
      const o = r.open.find((x) => x.id === v.part);
      this.draw();
      this.drag = { svg: "elev", p: this.point(e, this.$("elev")), o, u: o.u, lo: o.lo };
    } else {
      const wall = e.target.closest("[data-wall]"), fresh = e.target.closest("[data-new]"), hit = e.target.closest("[data-item]");
      if (wall && v.tab !== "room") return this.act("wall", wall.dataset.wall);
      if (fresh && v.tab === "fit") this.drag = { svg: "plan", p: this.point(e, this.$("plan")), pos: this.fit.pos };
      else if (hit && v.tab === "room") {
        v.item = +hit.dataset.item;
        const i = r.items.find((x) => x.id === v.item);
        this.draw();
        this.drag = { svg: "plan", p: this.point(e, this.$("plan")), i, x: i.x, y: i.y };
      } else return undefined;
    }
    this.$(this.drag.svg).setPointerCapture(e.pointerId);
    e.preventDefault();
    return undefined;
  }

  dragMove(e) {
    const g = this.drag, r = this.room;
    if (!g) return;
    const p = this.point(e, this.$(g.svg)), dx = p.x - g.p.x, dy = p.y - g.p.y;
    if (!g.moved && Math.hypot(dx, dy) < 3) return;
    g.moved = true;
    if (g.o) {
      const h = g.o.hi - g.o.lo;
      g.o.u = g.u + dx; g.o.lo = g.lo - dy; g.o.hi = g.o.lo + h;
      keepOpening(r, g.o);
      const box = document.createElement("div");
      box.innerHTML = this.elevation();
      morph(this.$("elev"), box.firstChild);
    } else if (g.i) {
      g.i.x = g.x + dx; g.i.y = g.y + dy;
      keepItem(r, g.i);
      this.redrawPlan();
    } else {
      const along = { n: dx, e: dy, s: -dx, w: -dy }[this.view.wall];
      this.fit.pos = Math.round(clamp(g.pos + along, 0, Math.max(0, wallLength(r, this.view.wall) - this.fit.w)));
      this.refreshFit();
    }
  }

  dragEnd() {
    const g = this.drag;
    this.drag = null;
    if (g?.moved && (g.o || g.i)) this.changed();
    else if (this.waiting) this.receive(this.waiting);
  }
}

if (!customElements.get("bananabox-huis-panel")) customElements.define("bananabox-huis-panel", BananaboxHuis);
