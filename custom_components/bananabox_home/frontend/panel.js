// Bananabox Huis: de pagina in de zijbalk van Home Assistant.
import {
  WALLS, OPPOSITE, MIN_WALK, wallLength, isPoint, nextId, clamp, place, seenFrom, check,
  wallArea, paintLitres, rolls, keepItem, keepOpening, keepBeam, keepLamp, resizeRoom,
  r2, beamSpan, beamBox, beamGaps, repeatBeam, lampBox, underBeams,
} from "./fit.js";

const DOMAIN = "bananabox_home";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Teksten staan in lang/<taal>.json; ontbreekt een taal, dan wordt het Engels.
let language = "en";
let texts = {};
const t = (key, values = {}) => (texts[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? (name === "unit" ? unit : ""));
async function loadLanguage(wanted) {
  for (const code of [wanted, String(wanted).split("-")[0], "en"]) {
    if (!/^[a-zA-Z-]{2,10}$/.test(code)) continue;
    const answer = await fetch(new URL(`./lang/${code}.json`, import.meta.url)).catch(() => null);
    if (!answer?.ok) continue;
    texts = await answer.json();
    language = code;
    return;
  }
}
const num = (n, d = 1) => n.toLocaleString(language, { maximumFractionDigits: d });

// Alles wordt in centimeters bewaard. Alleen wat je ziet en intypt gaat naar inches.
let unit = "cm";
const INCH = 2.54, FT2 = 10.7639, GALLON = 0.264172, COVER = FT2 / GALLON;
const inches = () => unit === "in";
const EIGHTHS = ["", "⅛", "¼", "⅜", "½", "⅝", "¾", "⅞"];
const inch = (eighths) => {
  const whole = Math.floor(eighths / 8), part = EIGHTHS[eighths % 8];
  return `${whole || !part ? whole : ""}${part}`;
};
const cm = (n) => {
  if (!inches()) return n >= 100 ? `${num(n / 100, 3)} m` : `${num(n)} cm`;
  const e = Math.round((n / INCH) * 8);
  if (e < 960) return `${inch(e)} in`;
  return `${Math.floor(e / 96)} ft${e % 96 ? ` ${inch(e % 96)} in` : ""}`;
};
const dim = (n) => (inches() ? inch(Math.round((n / INCH) * 8)) : num(n));
const field = (n) => (n === "" ? "" : inches() ? r2(n / INCH) : r2(n));
const toCm = (value) => (inches() ? r2(+value * INCH) : Math.round(+value * 10) / 10);
const snap = (n) => (inches() ? r2((Math.round((n / INCH) * 2) / 2) * INCH) : Math.round(n));
const area = (n) => (inches() ? t("area.ft", { size: num(n * FT2, 0) }) : t("area.m", { size: num(n) }));
const volume = (n) => (inches() ? t("vol.gallon", { size: num(n * GALLON) }) : t("vol.litre", { size: num(n) }));
const copy = (o) => JSON.parse(JSON.stringify(o));
const names = (list) => list.map((o) => low(o.name)).join(t("and"));
const low = (s) => esc(String(s).toLowerCase());

const PARTS = {
  raam: { color: "#9fd3e6", w: 100, lo: 90, hi: 210 },
  deur: { color: "#ffffff", w: 83, lo: 0, hi: 211 },
  knop: { color: "#ffd84d", w: 8, lo: 101, hi: 109 },
  stop: { color: "#ffffff", w: 8, lo: 26, hi: 34 },
  tv: { color: "#c9b6f2", w: 8, lo: 26, hi: 34 },
};
const PRESETS = [["tv", 180, 40, 50], ["bookcase", 80, 30, 202], ["sideboard", 180, 45, 80], ["sofa", 220, 95, 85]];
const TABS = ["fit", "room", "wall", "ceil", "find"];
const COG = "M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.500a3.500 3.500 0 0 1 3.500 3.500 3.500 3.500 0 0 1-3.500 3.500m7.430-2.530c.040-.320.070-.640.070-.970s-.030-.660-.070-1l2.110-1.630c.190-.150.240-.420.120-.640l-2-3.460c-.120-.220-.390-.310-.610-.220l-2.490 1c-.520-.390-1.060-.730-1.690-.980l-.370-2.650A.506.506 0 0 0 14 2h-4c-.250 0-.460.180-.500.420l-.370 2.650c-.630.250-1.170.590-1.690.980l-2.490-1c-.220-.090-.490 0-.610.220l-2 3.460c-.130.220-.070.490.120.640L4.570 11c-.040.340-.070.670-.070 1s.030.650.070.970l-2.110 1.660c-.190.150-.250.420-.120.640l2 3.460c.120.220.390.300.610.220l2.490-1.010c.520.400 1.060.740 1.690.990l.370 2.650c.040.240.250.420.500.420h4c.250 0 .460-.180.500-.420l.370-2.650c.630-.260 1.170-.590 1.690-.990l2.490 1.010c.220.080.490 0 .610-.220l2-3.460c.120-.220.070-.490-.120-.640z";
const PLAIN = "#e8e8e4";

const CSS = `
:host{display:block;height:100%;overflow:auto;color-scheme:light;--bg:#fff;--ink:#14161f;--soft:#585c6b;--line:#dcdcd8;--field:#f3f3f1;--floor:#efe6d6;--item:#fff;--heat:#ffd9cc;--new:#d9431e;--beam:#8a6338;--deep:#14161f;--gold:#ffb733;background:var(--bg);color:var(--ink);font:16px/1.5 var(--ha-font-family-body,Roboto,system-ui,sans-serif)}
:host([dark]){color-scheme:dark;--bg:#14161f;--ink:#eef0f6;--soft:#a5abbe;--line:#343848;--field:#1e212d;--floor:#2a2a26;--item:#3c4a4e;--heat:#6a3a2c;--new:#ff8560;--beam:#b98a55}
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
.pick select,.pick button{background:#1e212d;border-color:#4a5064;color:#fff}.pick select{flex:1}.pick .cog{padding:0;width:44px;flex:none;margin-left:auto}.cog svg{width:22px;margin:auto}
nav{display:flex;margin-top:12px}nav button{flex:1 1 0;background:none;border:0;border-bottom:4px solid transparent;border-radius:0;color:#fff;padding:0 2px;font-size:clamp(13px,3.7vw,16px)}nav [aria-selected=true]{border-color:var(--gold);font-weight:700}
main{padding:18px max(4vw,16px) 90px}main>.in{display:grid;gap:22px}
@media(min-width:760px){nav button{flex:none;padding:0 20px;font-size:16px}main>.in.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:36px;align-items:start}}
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
    this.view = { tab: "fit", room: null, wall: "n", item: null, part: null, mode: null, q: "", ceil: null };
    this.settings = { unit: "auto" }; // per gebruiker, bewaard door Home Assistant
    this.fit = { name: "", w: 180, d: 40, h: 50, rep: null, pos: null };
    this.pending = new Map(); // kamers die nog bewaard moeten worden
    this.photos = new Map();
    this.drag = null;
  }

  set hass(hass) {
    const first = !this._hass;
    const again = this._hass && this._hass.connection !== hass.connection;
    this._hass = hass;
    this.toggleAttribute("dark", !!hass.themes?.darkMode);
    const wanted = hass.locale?.language ?? hass.language ?? "en";
    if (wanted !== this.wanted) {
      this.wanted = wanted;
      this.ready = loadLanguage(wanted).then(() => {
        this.fit.name ||= t("preset.tv");
        this.draw();
      });
    }
    this.useUnit();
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

  useUnit() {
    const wanted = this.settings.unit;
    unit = wanted === "auto" ? (this._hass.config?.unit_system?.length === "mi" ? "in" : "cm") : wanted;
  }

  async loadSettings() {
    try {
      const { value } = await this._hass.callWS({ type: "frontend/get_user_data", key: DOMAIN });
      if (["auto", "cm", "in"].includes(value?.unit)) this.settings = { ...value };
    } catch { /* dan de keuze van Home Assistant */ }
    this.useUnit();
    for (const key of ["w", "d", "h"]) this.fit[key] = snap(this.fit[key]);
  }

  async start() {
    if (this._unsub) return;
    this.ready = Promise.all([this.ready, this.loadSettings()]);
    this._unsub = this._hass.connection.subscribeMessage(async (data) => { await this.ready; this.receive(data); }, { type: `${DOMAIN}/subscribe` });
    try {
      await Promise.all([this._unsub, this.ready]);
    } catch (err) {
      this._unsub = null;
      this.$("body").innerHTML = `<p>${t("err.load", { error: esc(err.message || err.code || err) })}</p>`;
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
    Object.assign(this.view, { room: id, item: null, part: null, ceil: null, mode: null });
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
        this.toast(err.code === "conflict" ? t("err.conflict") : t("err.rejected"));
        this.reload();
      } else {
        entry.dirty = true;
        entry.timer = setTimeout(() => this.saveRoom(id), 5000);
        this.toast(t("err.offline"));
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
    if (!answer.ok) throw new Error(t(answer.status === 413 ? "err.too_big" : "err.upload"));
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
<main><div class="in" id="body"><p class="s">…</p></div></main><div class="toast" id="toast" role="status" hidden></div>`;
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
    show(this.$("pick"), (this.data.rooms.length
      ? `<select id="room" aria-label="${t("room.pick")}">${this.roomOptions()}</select><button type="button" data-do="new-room" aria-label="${t("room.add")}">${t("room.add_short")}</button>` : "") + `<button type="button" class="cog" data-do="settings" aria-label="${t("settings")}"><svg viewBox="0 0 24 24"><path fill="currentColor" d="${COG}"/></svg></button>`, keep);
    show(this.$("nav"), r && v.mode !== "new-room" ? TABS.map((tab) => `<button type="button" role="tab" data-do="tab" data-v="${tab}" aria-selected="${tab === v.tab && !v.mode}">${t(`tab.${tab}`)}</button>`).join("") : "", keep);
    const body = this.$("body");
    body.className = "in";
    let html;
    if (v.mode === "settings") html = this.settingsForm();
    else if (!r || v.mode === "new-room") html = this.newRoom();
    else if (v.mode === "finish") html = this.finishForm();
    else if (v.tab === "find") html = `<section class="col"><label>${t("find.label")}<input id="q" type="search" value="${esc(v.q)}" placeholder="${t("find.hint")}"></label><ul id="found">${this.found()}</ul></section>`;
    else {
      const k = v.tab === "fit" ? check(r, v.wall, this.fit) : null;
      if (k) this.fit.pos = k.pos;
      body.className = "in two";
      html = `<section><div class="cap"><h2>${esc(r.name)}</h2><span class="s">${t("room.summary", { area: area((r.W * r.L) / 1e4), height: cm(r.H) })}</span></div>${this.plan(k)}<p class="s">${{ fit: t("hint.fit"), room: t("hint.room"), wall: t("hint.wall"), ceil: t("hint.ceil") }[v.tab]}</p></section><section class="col">${v.tab === "fit" ? this.fitView(k) : v.tab === "room" ? this.roomView() : v.tab === "ceil" ? this.ceilView() : this.wallView()}</section>`;
    }
    show(body, html, keep);
    this.fillPhotos();
  }

  roomOptions() {
    const floors = new Map();
    for (const r of this.data.rooms) {
      const key = r.group || this.floorName(r.area_id) || t("floor.other");
      // Eerst de verdiepingen op volgorde, dan eigen groepen, en als laatste de rest.
      const floor = Object.values(this._hass.floors ?? {}).find((f) => f.name === key);
      if (!floors.has(key)) floors.set(key, { level: floor ? floor.level ?? 90 : key === t("floor.other") ? 999 : 99, rooms: [] });
      floors.get(key).rooms.push(r);
    }
    const list = (rooms) => rooms.map((r) => `<option value="${r.id}"${r.id === this.view.room ? " selected" : ""}>${esc(r.name)}</option>`).join("");
    if (floors.size === 1) return list([...floors.values()][0].rooms);
    return [...floors].sort((a, b) => a[1].level - b[1].level || a[0].localeCompare(b[0], language)).map(([name, f]) => `<optgroup label="${esc(name)}">${list(f.rooms)}</optgroup>`).join("");
  }

  floorName(areaId) {
    return this._hass.floors?.[this._hass.areas?.[areaId]?.floor_id]?.name ?? "";
  }

  groupField(id, value, placeholder = "") {
    const known = new Set([...Object.values(this._hass.floors ?? {}).map((f) => f.name), ...this.data.rooms.map((r) => r.group)].filter(Boolean));
    return `<label>${t("group")}<input id="${id}" maxlength="60" list="groups" value="${esc(value)}" placeholder="${esc(placeholder || t("group.hint"))}"></label><datalist id="groups">${[...known].map((name) => `<option value="${esc(name)}"></option>`).join("")}</datalist>`;
  }

  settingsForm() {
    const now = this.settings.unit, usual = this._hass.config?.unit_system?.length === "mi" ? t("unit.in") : t("unit.cm");
    return `<section class="col" style="max-width:560px"><h2>${t("settings")}</h2><h3>${t("unit.title")}</h3>
<div class="chips">${[["auto", t("unit.auto", { usual })], ["cm", t("unit.cm")], ["in", t("unit.in")]].map(([value, label]) => `<button type="button" data-do="unit" data-v="${value}" aria-pressed="${value === now}">${label}</button>`).join("")}</div>
<p class="s">${t("unit.help")}</p><button type="button" data-do="cancel">${t("done")}</button></section>`;
  }

  newRoom() {
    const used = new Set(this.data.rooms.map((r) => r.area_id));
    const areas = Object.values(this._hass.areas ?? {}).filter((a) => !used.has(a.area_id)).sort((a, b) => a.name.localeCompare(b.name, language));
    const floors = Object.values(this._hass.floors ?? {}).sort((a, b) => (a.level ?? 90) - (b.level ?? 90));
    const option = (a) => `<option value="${esc(a.area_id)}"${a === first ? " selected" : ""}>${esc(a.name)}</option>`;
    const byFloor = floors.map((f) => [f, areas.filter((a) => a.floor_id === f.floor_id)]).filter((x) => x[1].length);
    const loose = areas.filter((a) => !floors.some((f) => f.floor_id === a.floor_id)), first = byFloor[0]?.[1][0] ?? loose[0];
    return `<section class="col" style="max-width:560px"><h2>${t("room.add")}</h2><p>${t("new.help")}</p>
<label>${t("new.area")}<select id="nr-area"><option value="">${t("new.other")}</option>${byFloor.map(([f, list]) => `<optgroup label="${esc(f.name)}">${list.map(option).join("")}</optgroup>`).join("")}${loose.map(option).join("")}</select></label>
<div class="col" id="nr-own" ${areas.length ? "hidden" : ""}><label>${t("name")}<input id="nr-name" maxlength="60"></label>${this.groupField("nr-group", "")}</div>
<div class="g3">${this.len("nr-W", t("width"), "")}${this.len("nr-L", t("length"), "")}${this.len("nr-H", t("ceiling"), snap(260))}</div>
<p class="s">${t("new.note")}</p>
<div class="g2"><button type="button" class="main" data-do="create-room">${t("add")}</button>${this.data.rooms.length ? `<button type="button" data-do="cancel">${t("cancel")}</button>` : ""}</div></section>`;
  }

  // Een maat: in beeld in de eenheid van de gebruiker.
  len(id, label, value) {
    return this.num(id, label, field(value));
  }

  num(id, label, value, extra = "") {
    return `<label>${label}<input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${value}" ${extra}></label>`;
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
      const on = (v.tab === "fit" || v.tab === "wall") && a === v.wall;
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
      const dims = !thin && Math.min(i.w, i.d) > fs * 2.7 ? `<tspan x="${tx}" dy="${size * 1.2}" font-size="${size * 0.82}" font-weight="400">${tall ? `${dim(i.d)} × ${dim(i.w)}` : `${dim(i.w)} × ${dim(i.d)}`}</tspan>` : "";
      return `<g ${c.attr}><rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.d}" rx="3" fill="${c.fill}" stroke="${c.edge ?? "var(--ink)"}" stroke-width="${c.sw ?? 1.5}"/><text x="${tx}" y="${ty}" font-size="${size}" text-anchor="middle" dominant-baseline="central" ${tall ? `transform="rotate(-90 ${tx} ${ty})"` : ""} style="fill:${c.text ?? "var(--ink)"};font-weight:500" pointer-events="none">${esc(i.name)}${dims}</text></g>`;
    };
    for (const i of r.items) {
      if (k && i.id === this.fit.rep) continue;
      const on = v.tab === "room" && v.item === i.id;
      h += box(i, { fill: i.fix ? "var(--heat)" : "var(--item)", edge: on ? "var(--new)" : undefined, sw: on ? 4 : 1.5, attr: `data-item="${i.id}"${v.tab === "room" ? ' class="drag"' : ""}${v.tab === "ceil" ? ' opacity=".4"' : ""}` });
    }
    if (k) h += box({ ...k.box, name: this.fit.name }, { fill: k.hits.length || !k.fits ? "#b3331a" : "#0b6b4f", sw: 2, text: "#fff", attr: 'data-new class="drag"' });
    for (const o of r.open.filter(isPoint)) {
      const m = place(r, o.wall, o.u + o.w / 2, 0, 0);
      h += `<circle cx="${m.x}" cy="${m.y}" r="6" fill="${PARTS[o.t].color}" stroke="var(--ink)" stroke-width="1.5" pointer-events="none"/>`;
    }
    h += this.ceiling(fs);
    h += `<text x="${r.W / 2}" y="-18" font-size="${fs}" text-anchor="middle">${cm(r.W)}</text><text x="-20" y="${r.L / 2}" font-size="${fs}" text-anchor="middle" transform="rotate(-90 -20 ${r.L / 2})">${cm(r.L)}</text>`;
    return `<svg id="plan" role="img" aria-label="${t("aria.plan", { name: esc(r.name) })}" viewBox="${-p} ${-p} ${r.W + p * 1.5} ${r.L + p * 1.5}" data-big="${big}">${h}</svg>`;
  }

  // Balken en lampen op de plattegrond; alleen bij Plafond kun je ze pakken.
  ceiling(fs) {
    const { room: r, view: v } = this, edit = v.tab === "ceil";
    let h = "";
    for (const b of r.beams) {
      const q = beamBox(r, b), on = edit && v.ceil === `b${b.id}`, wide = Math.max(0, 24 - b.w) / 2;
      const grab = b.dir === "x" ? { x: 0, y: b.p - wide, w: r.W, d: b.w + 2 * wide } : { x: b.p - wide, y: 0, w: b.w + 2 * wide, d: r.L };
      h += `<g ${edit ? `data-ceil="b${b.id}" class="drag"` : 'pointer-events="none"'}>${edit ? `<rect x="${grab.x}" y="${grab.y}" width="${grab.w}" height="${grab.d}" fill="transparent"/>` : ""}<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.d}" fill="var(--beam)" fill-opacity="${edit ? 0.85 : 0.22}" stroke="${on ? "var(--new)" : "var(--beam)"}" stroke-width="${on ? 4 : 1}" ${edit ? "" : 'stroke-dasharray="7 5"'}/></g>`;
    }
    if (edit) for (const dir of ["x", "y"]) for (const g of beamGaps(r, dir)) {
      if (g.size < fs) continue;
      const m = g.from + g.size / 2;
      h += `<text x="${dir === "x" ? r.W - 8 : m}" y="${dir === "x" ? m : r.L - fs}" font-size="${fs * 0.85}" text-anchor="${dir === "x" ? "end" : "middle"}" dominant-baseline="central" pointer-events="none">${dim(g.size)}</text>`;
    }
    for (const l of r.lamps) {
      const size = Math.max(l.d / 2, fs * 0.5), c = size * 0.7, on = edit && v.ceil === `l${l.id}`;
      h += `<g ${edit ? `data-ceil="l${l.id}" class="drag"` : 'pointer-events="none"'}><circle cx="${l.x}" cy="${l.y}" r="${size}" fill="#ffd84d" fill-opacity="${edit ? 0.95 : 0.15}" stroke="${on ? "var(--new)" : "var(--ink)"}" stroke-width="${on ? 4 : 1.5}" ${edit ? "" : 'stroke-dasharray="5 4"'}/>${edit ? `<path d="M${l.x - c} ${l.y - c}L${l.x + c} ${l.y + c}M${l.x + c} ${l.y - c}L${l.x - c} ${l.y + c}" stroke="#14161f" stroke-width="1.5"/><text x="${l.x}" y="${l.y + size + fs * 0.8}" font-size="${fs * 0.85}" text-anchor="middle" dominant-baseline="central" style="font-weight:500">${esc(l.name)}</text>` : ""}</g>`;
    }
    return h;
  }

  // ---- past het? ------------------------------------------------------

  verdict(k) {
    const { fit: f, room: r, view: v } = this;
    const wall = low(r.walls[v.wall].name);
    if (k.tooHigh) return ["no", t("no"), t("no.high", { size: cm(k.tooHigh) })];
    if (k.tooDeep) return ["no", t("no"), t("no.deep", { size: cm(k.tooDeep) })];
    if (!k.fits) return ["no", t("no"), t("no.wide", { wall, free: cm(k.widest), short: cm(f.w - k.widest) }) + (k.switches.length ? ` ${t("no.switch", { names: names(k.switches) })}` : "") + this.above(k)];
    if (k.hits.length) return ["mid", t("hit"), t("hit.text", { names: k.hits.map((o) => (o.kind === "item" || o.kind === "opening" ? esc(o.name) : t(`hit.${o.kind}`, { name: esc(o.name), size: cm(o.under ?? 0) }))).join(", ") })];
    if (k.walk < MIN_WALK) return ["mid", t("tight"), t("tight.text", { size: cm(k.walk), min: cm(MIN_WALK) })];
    return ["", t("yes"), t("yes.text", { left: cm(k.left), right: cm(k.right) })];
  }

  // Waarom het boven niet past: balken of lampen die te laag hangen.
  above(k) {
    const beams = k.above.filter((o) => o.kind === "beam"), lamps = k.above.filter((o) => o.kind === "lamp");
    return (beams.length ? ` ${t("no.beam", { size: cm(Math.min(...beams.map((o) => o.under))) })}` : "") + (lamps.length ? ` ${t("no.lamp", { names: names(lamps) })}` : "");
  }

  facts(k) {
    const f = this.fit, blocked = k.doors.filter((d) => !d.ok), out = [t("fact.widest", { size: cm(k.widest) })];
    if (k.fits && !k.hits.length) out.push(t("fact.walk", { size: cm(k.walk) }));
    const under = underBeams(this.room);
    if (under != null) out.push(t("fact.beam", { size: cm(under) }));
    if (under != null && f.h > under && k.fits && !k.hits.length) out.push(t("fact.between"));
    if (k.window) out.push(t("fact.window", { size: cm(f.h - k.window.lo), name: low(k.window.name) }));
    if (k.behind.length) out.push(t("fact.behind", { names: names(k.behind) }));
    if (k.doors.length) out.push(blocked.length ? t("fact.door_no", { names: blocked.map((d) => `${low(d.name)} (${dim(d.w)} × ${dim(d.h)})`).join(", ") }) : t("fact.door_yes"));
    if (k.old) {
      const diff = f.w - Math.max(k.old.w, k.old.d);
      out.push(t(diff ? (diff > 0 ? "fact.wider" : "fact.narrower") : "fact.same", { name: low(k.old.name), size: cm(Math.abs(diff)) }));
    }
    return out.map((t) => `<li>${t}</li>`).join("");
  }

  fitView(k) {
    const { fit: f, room: r, view: v } = this;
    const [cls, title, text] = this.verdict(k);
    return `<div class="ver ${cls}" id="ver" aria-live="polite"><b>${title}</b>${text}</div>
<div class="chips">${PRESETS.map((p, i) => `<button type="button" data-do="preset" data-v="${i}" aria-pressed="${t(`preset.${p[0]}`) === f.name}">${t(`preset.${p[0]}`)}</button>`).join("")}</div>
<label>${t("name")}<input id="f-name" maxlength="60" value="${esc(f.name)}"></label>
<div class="g3">${this.len("f-w", t("width"), f.w)}${this.len("f-d", t("depth"), f.d)}${this.len("f-h", t("height"), f.h)}</div>
<div class="g2"><label>${t("fit.wall")}<select id="f-wall">${WALLS.map((a) => `<option value="${a}"${a === v.wall ? " selected" : ""}>${esc(r.walls[a].name)}</option>`).join("")}</select></label>
<label>${t("fit.replaces")}<select id="f-rep"><option value="">${t("fit.nothing")}</option>${r.items.filter((i) => !i.fix).map((i) => `<option value="${i.id}"${i.id === f.rep ? " selected" : ""}>${esc(i.name)}</option>`).join("")}</select></label></div>
<label>${t("fit.slide")}<input id="f-pos" type="range" min="0" step="any" max="${Math.max(0, k.L - f.w)}" value="${k.pos}"></label>
<ul class="facts" id="facts">${this.facts(k)}</ul>
<button type="button" id="put" data-do="put" ${k.fits && !k.hits.length ? "" : "disabled"}>${f.rep ? t("fit.swap") : t("fit.put")}</button>`;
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
    return `${photo ? `<img class="photo" data-photo="${photo}" alt="${t("photo.alt", { name: esc(what) })}">` : ""}<label>${photo ? t("photo.other") : t("photo")}<input id="photo" type="file" accept="image/*"></label>${photo ? `<button type="button" data-do="photo-off">${t("photo.remove")}</button>` : ""}`;
  }

  roomView() {
    const { room: r, view: v } = this;
    const i = r.items.find((x) => x.id === v.item);
    return `${i ? `<div class="col" id="edit"><h3>${t("edit", { name: esc(i.name) })}</h3><label>${t("name")}<input id="i-name" maxlength="60" value="${esc(i.name)}"></label>
<div class="g3">${this.len("i-w", t("width"), i.w)}${this.len("i-d", t("depth"), i.d)}${this.len("i-h", t("height"), i.h)}</div><p class="s">${t("item.dims")}</p>${this.lampsFor(i)}
<label>${t("note")}<textarea id="i-note" rows="2" maxlength="1000" placeholder="${t("item.note_hint")}">${esc(i.note)}</textarea></label>${this.photoField(i.photo, i.name)}
<div class="g2"><button type="button" data-do="turn">${t("item.turn")}</button><button type="button" data-do="del-item">${t("delete")}</button></div><button type="button" data-do="close">${t("done")}</button></div>` : ""}
<h3>${t("room.contents")}</h3>${r.items.length ? `<ul>${r.items.map((x) => `<li><button type="button" data-do="item" data-v="${x.id}"><span class="sw" ${x.photo ? `data-photo="${x.photo}"` : `style="background:${x.fix ? "var(--heat)" : "var(--item)"}"`}></span><span>${esc(x.name)}</span><span class="s">${dim(Math.max(x.w, x.d))} × ${dim(Math.min(x.w, x.d))} × ${dim(x.h)}</span></button></li>`).join("")}</ul>` : `<p class="s">${t("room.empty")}</p>`}
<div class="g2"><button type="button" class="main" data-do="add-item">${t("item.add")}</button><button type="button" data-do="add-heat">${t("heat.add")}</button></div>
<h3>${t("tab.room")}</h3><label>${t("name")}<input id="r-name" maxlength="60" value="${esc(r.name)}"></label>${this.groupField("r-group", r.group, this.floorName(r.area_id))}
<div class="g3">${this.len("r-W", t("width"), r.W)}${this.len("r-L", t("length"), r.L)}${this.len("r-H", t("ceiling"), r.H)}</div>
<label>${t("note")}<textarea id="r-note" rows="2" maxlength="1000" placeholder="${t("room.note_hint")}">${esc(r.note)}</textarea></label>
<button type="button" data-do="del-room">${v.sure ? t("room.sure") : t("room.delete")}</button>`;
  }

  // Een tafel midden onder de lamp zetten, en laten zien hoeveel ruimte ertussen zit.
  lampsFor(i) {
    const r = this.room;
    if (i.fix || !r.lamps.length) return "";
    const over = r.lamps.filter((l) => l.x > i.x && l.x < i.x + i.w && l.y > i.y && l.y < i.y + i.d && r.H - l.h > i.h);
    return `${over.map((l) => `<p>${t("lamp.over", { name: esc(l.name), size: cm(r.H - l.h - i.h) })}</p>`).join("")}<div class="chips">${r.lamps.map((l) => `<button type="button" data-do="under" data-v="${l.id}">${t("lamp.under", { name: esc(l.name) })}</button>`).join("")}</div>`;
  }

  // ---- plafond --------------------------------------------------------

  ceilView() {
    const { room: r, view: v } = this, wall = (a) => esc(r.walls[a].name);
    const beam = r.beams.find((b) => v.ceil === `b${b.id}`), lamp = r.lamps.find((l) => v.ceil === `l${l.id}`);
    const under = underBeams(r);
    let form = "";
    if (beam) {
      const span = beamSpan(r, beam), from = beam.dir === "x" ? "n" : "w";
      const next = r.beams.filter((b) => b.dir === beam.dir && b.p > beam.p).sort((a, b) => a.p - b.p)[0];
      const gap = beamGaps(r, beam.dir)[0]?.size ?? snap(60), room = Math.max(0, Math.floor((span - beam.p - beam.w) / (beam.w + gap) + 1e-3));
      form = `<div class="col" id="edit"><h3>${t("edit", { name: esc(beam.name) })}</h3><label>${t("name")}<input id="b-name" maxlength="60" value="${esc(beam.name)}"></label>
<label>${t("beam.dir")}<select id="b-dir">${[["y", "n", "s"], ["x", "w", "e"]].map(([dir, a, b]) => `<option value="${dir}"${dir === beam.dir ? " selected" : ""}>${t("beam.way", { a: wall(a), b: wall(b) })}</option>`).join("")}</select></label>
<div class="g3">${this.len("b-p", t("from_wall", { wall: wall(from) }), beam.p)}${this.len("b-w", t("width"), beam.w)}${this.len("b-h", t("beam.down"), beam.h)}</div>
<p class="s">${t("beam.under", { size: cm(r.H - beam.h) })}${next ? ` ${t("beam.next", { name: esc(next.name), size: cm(Math.max(0, next.p - beam.p - beam.w)) })}` : ""}</p>
<div class="g2"><button type="button" data-do="close">${t("done")}</button><button type="button" data-do="del-ceil">${t("delete")}</button></div>
<h3>${t("beam.repeat")}</h3><div class="g2">${this.num("x-n", t("beam.count"), Math.max(1, room))}${this.len("x-gap", t("beam.gap"), gap)}</div><button type="button" data-do="repeat">${t("beam.copy")}</button></div>`;
    }
    if (lamp) form = `<div class="col" id="edit"><h3>${t("edit", { name: esc(lamp.name) })}</h3><label>${t("name")}<input id="l-name" maxlength="60" value="${esc(lamp.name)}"></label>
<div class="g2">${this.len("l-x", t("from_wall", { wall: wall("w") }), lamp.x)}${this.len("l-y", t("from_wall", { wall: wall("n") }), lamp.y)}${this.len("l-d", t("lamp.size"), lamp.d)}${this.len("l-h", t("lamp.down"), lamp.h)}</div>
<p class="s">${t("lamp.help", { size: cm(r.H - lamp.h) })}</p>
<div class="g2"><button type="button" data-do="close">${t("done")}</button><button type="button" data-do="del-ceil">${t("delete")}</button></div></div>`;
    const all = [...[...r.beams].sort((a, b) => a.dir.localeCompare(b.dir) || a.p - b.p).map((b) => ({ v: `b${b.id}`, name: b.name, s: this.beamPlace(b), c: "var(--beam)" })), ...r.lamps.map((l) => ({ v: `l${l.id}`, name: l.name, s: this.lampPlace(l), c: "#ffd84d" }))];
    return `${form}<h3>${t("ceil.contents")}</h3>${all.length ? `<ul>${all.map((x) => `<li><button type="button" data-do="ceil" data-v="${x.v}"><span class="sw" style="background:${x.c}"></span><span>${esc(x.name)}</span><span class="s">${x.s}</span></button></li>`).join("")}</ul>` : `<p class="s">${t("ceil.empty")}</p>`}
<div class="g2"><button type="button" class="main" data-do="add-beam">${t("beam.add")}</button><button type="button" class="main" data-do="add-lamp">${t("lamp.add")}</button></div>
<p class="s">${t("ceil.help", { size: cm(r.H) })}${under == null ? "" : ` ${t("fact.beam", { size: cm(under) })}`}</p>`;
  }

  beamPlace(b, r = this.room) {
    return t("ceil.from", { size: cm(b.p), wall: low(r.walls[b.dir === "x" ? "n" : "w"].name) });
  }

  lampPlace(l, r = this.room) {
    return `${t("ceil.from", { size: cm(l.x), wall: low(r.walls.w.name) })}, ${t("ceil.from", { size: cm(l.y), wall: low(r.walls.n.name) })}`;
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
      h += `<rect x="${q.u}" y="${H - i.h}" width="${q.w}" height="${i.h}" rx="3" fill="${i.fix ? "#ffd9cc" : "#fff"}" fill-opacity=".92" stroke="#14161f" stroke-width="1.5" pointer-events="none"/><text x="${x}" y="${H - i.h / 2 - size / 2}" font-size="${size}" text-anchor="middle" dominant-baseline="central" style="fill:#14161f;font-weight:500" pointer-events="none">${esc(i.name)}<tspan x="${x}" dy="${size * 1.2}" font-weight="400">${dim(q.w)} × ${dim(i.h)}</tspan></text>`;
    }
    for (const b of r.beams) {
      const q = seenFrom(r, a, beamBox(r, b));
      if (q.v <= 15) h += `<rect x="${q.u}" y="0" width="${q.w}" height="${b.h}" fill="#8a6338" stroke="#14161f" pointer-events="none"/>`;
    }
    parts.filter(isPoint).forEach(show);
    if (sel) {
      const y = H - sel.lo + (sel.lo > 14 ? 9 : -6);
      h += `<g stroke="#d9431e" stroke-width="2" pointer-events="none"><path d="M0 ${y}H${sel.u}"/>${sel.lo ? `<path d="M${sel.u + sel.w / 2} ${H - sel.lo}V${H}"/>` : ""}</g>`;
    }
    h += `<text x="${L / 2}" y="${H + fs * 1.5}" font-size="${fs}" text-anchor="middle">${t("wall.dims", { width: cm(L), height: cm(H) })}</text>`;
    return `<svg id="elev" role="img" aria-label="${t("aria.wall", { name: esc(r.walls[a].name) })}" viewBox="-3 -3 ${L + 6} ${H + fs * 2.4}">${h}</svg>`;
  }

  partForm(o, L) {
    return `<div class="col"><h3>${t("edit", { name: esc(o.name) })}</h3><label>${t("name")}<input id="p-name" maxlength="60" value="${esc(o.name)}"></label><div class="g2">${this.len("p-u", t("from_left"), o.u)}
${o.t === "deur" ? `<label>${t("door.swing")}<select id="p-out"><option value="">${t("door.in")}</option><option value="1"${o.out ? " selected" : ""}>${t("door.out")}</option></select></label>` : this.len("p-lo", t("from_floor"), o.lo)}${this.len("p-w", t("width"), o.w)}${this.len("p-hh", t("height"), o.hi - o.lo)}</div>
<p class="s">${t("part.right", { size: cm(L - o.u - o.w) })}</p><div class="g2"><button type="button" data-do="close">${t("done")}</button><button type="button" data-do="del-part">${t("delete")}</button></div></div>`;
  }

  wallView() {
    const { room: r, view: v } = this;
    const a = v.wall, L = wallLength(r, a), f = this.finish(r.walls[a].finish);
    const parts = r.open.filter((o) => o.wall === a), sel = parts.find((o) => o.id === v.part);
    return `<div class="chips">${WALLS.map((w) => `<button type="button" data-do="wall" data-v="${w}" aria-pressed="${w === a}">${esc(r.walls[w].name)}</button>`).join("")}</div>
${this.elevation()}<p class="s">${t("wall.help")}</p>
${sel ? this.partForm(sel, L) : `<h3>${t("wall.contents")}</h3>${parts.length ? `<ul>${parts.map((o) => `<li><button type="button" data-do="part" data-v="${o.id}"><span class="sw" style="background:${PARTS[o.t].color}"></span><span>${esc(o.name)}</span><span class="s">${t("part.left", { size: cm(o.u) })}</span></button></li>`).join("")}</ul>` : `<p class="s">${t("wall.empty")}</p>`}`}
<div class="chips">${Object.keys(PARTS).map((kind) => `<button type="button" data-do="add-part" data-v="${kind}">+ ${t(`part.${kind}`)}</button>`).join("")}<button type="button" data-do="add-heat">${t("heat.add")}</button></div>
<h3>${t("finish.title")}</h3><label>${t("wall.contents")}<select id="w-finish"><option value="">${t("finish.none")}</option>${this.data.finishes.map((x) => `<option value="${x.id}"${x.id === f?.id ? " selected" : ""}>${esc(this.finishName(x))}</option>`).join("")}<option value="new">${t("finish.new")}</option></select></label>
${f ? this.finishInfo(f) : ""}
<h3>${t("wall.sizes")}</h3><label>${t("wall.name")}<input id="w-name" maxlength="60" value="${esc(r.walls[a].name)}"></label><div class="g2">${this.len("w-len", t("width"), L)}${this.len("w-H", t("height"), r.H)}</div><p class="s">${t("wall.opposite", { name: esc(r.walls[OPPOSITE[a]].name) })}</p>`;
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
    const several = walls.length > 1;
    const need = f.kind === "verf"
      ? several ? t("need.paint_all", { size: volume(paintLitres(one, f)), all: volume(paintLitres(all, f)), count: walls.length }) : volume(paintLitres(one, f))
      : n1 == null ? t("need.short") : t(several ? "need.roll_all" : n1 === 1 ? "need.roll" : "need.rolls", { size: n1, all: n2, count: walls.length });
    const rows = [[t("f.brand"), f.brand], [t("f.code"), f.code], [f.kind === "verf" ? t("f.gloss") : t("f.kind"), f.gloss], [t("f.date"), f.date], [t("f.lot"), f.lot], [t("f.area"), t("area.net", { area: area(one) })], [t("f.need"), need], [t("note"), f.note]];
    return `<div class="row">${this.swatch(f, "big")}<div><h2>${esc(f.name)}</h2><p class="s">${f.kind === "verf" ? t("paint.info", { coats: f.coats, coverage: inches() ? t("cover.ft", { size: num(f.coverage * COVER, 0) }) : t("cover.m", { size: num(f.coverage) }) }) : t("roll.info", { width: cm(f.roll_w), length: cm(f.roll_l) })}</p></div></div>
<dl>${rows.filter((x) => x[1]).map((x) => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl>
<p class="s">${t("finish.screen")}</p><button type="button" data-do="edit-finish" data-v="${f.id}">${t("finish.edit")}</button>`;
  }

  // ---- verf en behang -------------------------------------------------

  finishForm() {
    const f = this.view.draft, verf = f.kind === "verf";
    const text = (id, label, ph = "") => `<label>${label}<input id="n-${id}" maxlength="${id === "name" ? 60 : 120}" value="${esc(f[id])}" placeholder="${ph}"></label>`;
    const used = this.data.rooms.flatMap((r) => WALLS.filter((a) => f.id && r.walls[a].finish === f.id).map((a) => `${r.name}, ${r.walls[a].name.toLowerCase()}`));
    return `<section class="col" style="max-width:640px"><h2>${f.id ? t("finish.change") : t("finish.create")}</h2>
<div class="chips"><button type="button" data-do="kind" data-v="verf" aria-pressed="${verf}">${t("paint")}</button><button type="button" data-do="kind" data-v="behang" aria-pressed="${!verf}">${t("wallpaper")}</button></div>
${text("name", t("name"), verf ? t("ph.paint") : t("ph.wallpaper"))}<div class="g2">${text("brand", t("f.brand"))}${text("code", verf ? t("f.code") : t("f.article"), verf ? "RAL 9010" : "")}</div>
<div class="g2"><label>${t("f.color")}<input id="n-hex" type="color" value="${esc(f.hex)}"></label>${text("gloss", verf ? t("f.gloss") : t("f.kind"), verf ? t("ph.gloss") : t("ph.kind"))}</div>
<div class="g2">${text("date", t("f.date"), t("ph.date"))}${text("lot", t("f.lot"))}</div>
${verf ? `<div class="g2">${this.num("n-coverage", inches() ? t("f.coverage_ft") : t("f.coverage"), inches() ? r2(f.coverage * COVER) : f.coverage)}${this.num("n-coats", t("f.coats"), f.coats)}</div><p class="s">${t("f.coverage_help")}</p>` : `<div class="g3">${this.len("n-roll_w", t("f.roll_w"), f.roll_w)}${this.len("n-roll_l", t("f.roll_l"), f.roll_l)}${this.len("n-repeat", t("f.repeat"), f.repeat)}</div><p class="s">${t("f.repeat_help")}</p>`}
<label>${t("note")}<textarea id="n-note" rows="3" maxlength="1000" placeholder="${t("f.note_hint")}">${esc(f.note)}</textarea></label>${this.photoField(f.photo, t("finish.photo"))}
<div class="g2"><button type="button" class="main" data-do="save-finish">${t("save")}</button><button type="button" data-do="cancel">${t("cancel")}</button></div>
${f.id ? used.length ? `<p class="s">${t("finish.used", { places: esc(used.join("; ")) })}</p>` : `<button type="button" data-do="del-finish">${t("delete")}</button>` : ""}</section>`;
  }

  found() {
    const words = this.view.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const all = this.data.rooms.flatMap((r) => [
      ...WALLS.map((a) => [a, this.finish(r.walls[a].finish)]).filter((x) => x[1]).map(([a, f]) => ({ v: `${r.id}|wall|${a}`, title: this.finishName(f), s: `${r.name}, ${r.walls[a].name.toLowerCase()}`, x: `${t(f.kind === "verf" ? "search.paint" : "search.wallpaper")} ${f.brand} ${f.gloss} ${f.lot} ${f.note}`, i: this.swatch(f) })),
      ...r.open.map((o) => ({ v: `${r.id}|wall|${o.wall}|${o.id}`, title: o.name, s: `${r.name}, ${r.walls[o.wall].name.toLowerCase()}, ${t("part.left", { size: cm(o.u) })}`, x: t(`part.${o.t}`), i: `<span class="sw" style="background:${PARTS[o.t].color}"></span>` })),
      ...r.items.map((i) => ({ v: `${r.id}|item|${i.id}`, title: i.name, s: `${r.name}, ${dim(Math.max(i.w, i.d))} × ${dim(Math.min(i.w, i.d))} × ${dim(i.h)} ${unit}`, x: `${t(i.fix ? "search.heat" : "search.item")} ${i.note}`, i: `<span class="sw" ${i.photo ? `data-photo="${i.photo}"` : `style="background:${i.fix ? "var(--heat)" : "var(--item)"}"`}></span>` })),
      ...r.beams.map((b) => ({ v: `${r.id}|ceil|b${b.id}`, title: b.name, s: `${r.name}, ${this.beamPlace(b, r)}`, x: t("search.beam"), i: '<span class="sw" style="background:var(--beam)"></span>' })),
      ...r.lamps.map((l) => ({ v: `${r.id}|ceil|l${l.id}`, title: l.name, s: `${r.name}, ${this.lampPlace(l, r)}`, x: t("search.lamp"), i: '<span class="sw" style="background:#ffd84d"></span>' })),
    ]).filter((o) => words.every((w) => `${o.title} ${o.s} ${o.x}`.toLowerCase().includes(w)));
    return all.slice(0, 200).map((o) => `<li><button type="button" data-do="found" data-v="${o.v}">${o.i}<span>${esc(o.title)}<br><span class="s">${esc(o.s)}</span></span><span aria-hidden="true">›</span></button></li>`).join("") || `<li style="padding:14px 0">${t("find.none")}</li>`;
  }

  // ---- bediening ------------------------------------------------------

  async act(what, value, button) {
    const { view: v, room: r, fit: f } = this;
    const sure = v.sure;
    v.sure = false;
    const item = r?.items.find((i) => i.id === v.item), part = r?.open.find((o) => o.id === v.part);
    const removed = (list, x, text) => {
      const at = list.indexOf(x), kind = ["items", "open", "beams", "lamps"].find((key) => r[key] === list);
      list.splice(at, 1);
      v.item = v.part = v.ceil = null;
      if (x.id === f.rep && list === r.items) f.rep = null;
      this.changed();
      this.toast(text, t("undo"), () => {
        const now = this.data.rooms.find((q) => q.id === r.id), into = now?.[kind];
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
      case "tab": Object.assign(v, { tab: value, mode: null, item: null, part: null, ceil: null }); this.draw(); break;
      case "settings": Object.assign(v, { mode: "settings", draft: null }); this.draw(); break;
      case "unit":
        this.settings = { ...this.settings, unit: value };
        this.useUnit();
        for (const key of ["w", "d", "h"]) f[key] = snap(f[key]);
        f.pos = null;
        this.draw();
        this._hass.callWS({ type: "frontend/set_user_data", key: DOMAIN, value: this.settings }).catch((err) => this.toast(t("err.save", { error: err.message || err })));
        break;
      case "ceil": v.ceil = value; this.draw(); this.$("edit")?.scrollIntoView({ block: "nearest" }); break;
      case "add-beam": case "add-lamp": {
        const list = what === "add-beam" ? r.beams : r.lamps, id = nextId(list), name = what === "add-beam" ? t("beam.name", { n: id }) : t("lamp.name", { n: id });
        const last = r.beams.at(-1);
        const x = what === "add-beam" ? { id, name, dir: last?.dir ?? "y", p: 0, w: last?.w ?? snap(7), h: last?.h ?? snap(18) } : { id, name, x: snap(r.W / 2), y: snap(r.L / 2), d: snap(40), h: snap(80) };
        if (what === "add-beam") { x.p = last ? last.p + last.w + snap(60) : 0; keepBeam(r, x); } else keepLamp(r, x);
        list.push(x);
        v.ceil = what === "add-beam" ? `b${id}` : `l${id}`;
        this.changed();
        break;
      }
      case "repeat": {
        const b = r.beams.find((x) => v.ceil === `b${x.id}`), count = Math.min(60, Math.round(+this.$("x-n").value)), gap = toCm(this.$("x-gap").value);
        if (!b || !(count > 0) || !(gap >= 0)) { this.toast(t("toast.numbers")); break; }
        const fresh = repeatBeam(r, b, count, gap), before = copy(r.beams);
        if (!fresh.length) { this.toast(t("beam.full")); break; }
        for (const x of fresh) { x.id = nextId(r.beams); x.name = t("beam.name", { n: x.id }); r.beams.push(x); }
        v.ceil = null;
        this.changed();
        this.toast(t("beam.added", { count: fresh.length }), t("undo"), () => {
          const now = this.data.rooms.find((q) => q.id === r.id);
          if (now) { now.beams = before; this.changed(); }
        });
        break;
      }
      case "del-ceil": { const list = v.ceil?.[0] === "b" ? r.beams : r.lamps, x = list.find((y) => y.id === +v.ceil?.slice(1)); if (x) removed(list, x, t("toast.deleted", { name: x.name })); break; }
      case "under": {
        const l = r.lamps.find((x) => x.id === +value);
        if (!item || !l) break;
        item.x = l.x - item.w / 2; item.y = l.y - item.d / 2;
        keepItem(r, item);
        this.changed();
        break;
      }
      case "new-room": v.mode = "new-room"; this.draw(); break;
      case "cancel": case "close": Object.assign(v, { mode: null, item: null, part: null, ceil: null, draft: null }); this.draw(); break;
      case "create-room": await this.createRoom(button); break;
      case "preset": { const p = PRESETS[value], name = t(`preset.${p[0]}`); Object.assign(f, { name, w: snap(p[1]), d: snap(p[2]), h: snap(p[3]), pos: null, rep: r.items.find((i) => i.name.toLowerCase() === name.toLowerCase())?.id ?? null }); this.draw(); break; }
      case "put": {
        const k = check(r, v.wall, f), old = r.items.find((i) => i.id === f.rep);
        if (!k.fits || k.hits.length) break;
        const before = copy(r.items);
        if (old) r.items.splice(r.items.indexOf(old), 1);
        addItem({ name: f.name, h: f.h, ...k.box });
        f.rep = v.item;
        this.toast(old ? t("toast.replaced", { name: old.name }) : t("toast.placed", { name: f.name }), t("undo"), () => {
          const now = this.data.rooms.find((q) => q.id === r.id);
          if (now) { now.items = before; this.openRoom(r.id); this.changed(); }
        });
        break;
      }
      case "item": v.item = +value; this.draw(); this.$("edit")?.scrollIntoView({ block: "nearest" }); break;
      case "add-item": addItem({ name: t("item.new"), x: snap(r.W / 2 - 40), y: snap(r.L / 2 - 20), w: snap(80), d: snap(40), h: snap(75) }); break;
      case "add-heat": { const w = Math.min(snap(100), wallLength(r, v.wall)); addItem({ name: t("heat"), fix: true, h: snap(60), ...place(r, v.wall, snap((wallLength(r, v.wall) - w) / 2), w, snap(10)) }); break; }
      case "turn":
        if (item && item.d <= r.W && item.w <= r.L) {
          const cx = item.x + item.w / 2, cy = item.y + item.d / 2;
          [item.w, item.d] = [item.d, item.w];
          item.x = cx - item.w / 2; item.y = cy - item.d / 2;
          keepItem(r, item);
          this.changed();
        } else this.toast(t("toast.turn"));
        break;
      case "del-item": if (item) removed(r.items, item, t("toast.deleted", { name: item.name })); break;
      case "wall": Object.assign(v, { wall: value, part: null }); f.pos = null; this.draw(); break;
      case "part": v.part = +value; this.draw(); break;
      case "add-part": {
        const p = PARTS[value], o = { id: nextId(r.open), t: value, name: t(`part.${value}`), wall: v.wall, u: snap((wallLength(r, v.wall) - p.w) / 2), w: snap(p.w), lo: snap(p.lo), hi: snap(p.hi), out: false };
        keepOpening(r, o);
        r.open.push(o);
        v.part = o.id;
        this.changed();
        break;
      }
      case "del-part": if (part) removed(r.open, part, t("toast.deleted", { name: part.name })); break;
      case "del-room": if (sure) await this.remove("rooms", r.id, t("toast.deleted", { name: r.name })); else { v.sure = true; this.draw(); } break;
      case "edit-finish": Object.assign(v, { mode: "finish", draft: copy(this.finish(value)) }); this.draw(); break;
      case "kind": this.readDraft(); v.draft.kind = value; this.draw(); break;
      case "photo-off": if (v.mode === "finish") { this.readDraft(); v.draft.photo = null; this.draw(); } else if (item) { item.photo = null; this.changed(); } break;
      case "save-finish": await this.saveFinish(button); break;
      case "del-finish": await this.remove("finishes", v.draft.id, t("toast.deleted", { name: v.draft.name })); break;
      case "found": { const [id, kind, x, sub] = value.split("|"); this.openRoom(id); Object.assign(v, kind === "ceil" ? { tab: "ceil", ceil: x } : kind === "item" ? { tab: "room", item: +x } : { tab: "wall", wall: x, part: sub ? +sub : null }); this.draw(); this.scrollTo?.(0, 0); break; }
    }
  }

  async createRoom(button) {
    const area = this.$("nr-area").value, name = area ? this.areaName(area) : this.$("nr-name").value.trim();
    const [W, L, H] = ["W", "L", "H"].map((k) => toCm(this.$(`nr-${k}`).value));
    if (!name) return this.toast(t("toast.name"));
    if (![W, L, H].every((n) => n >= 50 && n <= 5000)) return this.toast(t("toast.sizes", { min: cm(50) }));
    button.disabled = true;
    const walls = Object.fromEntries(WALLS.map((a) => [a, { name: t(`wall.${a}`), finish: null }]));
    try {
      const room = await this._hass.callWS({ type: `${DOMAIN}/save`, room: { name: name.slice(0, 60), area_id: area || null, group: area ? "" : this.$("nr-group").value.trim(), W, L, H, walls } });
      if (!this.data.rooms.some((r) => r.id === room.id)) this.data.rooms.push(room);
      this.openRoom(room.id);
      this.view.tab = "wall";
      this.draw();
    } catch (err) {
      button.disabled = false;
      this.toast(t("err.add", { error: err.message || err }));
    }
  }

  readDraft() {
    const f = this.view.draft;
    for (const el of this.root.querySelectorAll('[id^="n-"]')) {
      const key = el.id.slice(2);
      f[key] = ["roll_w", "roll_l", "repeat"].includes(key) ? toCm(el.value) : key === "coverage" && inches() ? r2(+el.value / COVER) : el.type === "number" ? +el.value : el.value;
    }
  }

  async saveFinish(button) {
    this.readDraft();
    const { view: v } = this, f = v.draft, assign = v.assign;
    f.name = f.name.trim();
    if (!f.name) return this.toast(t("toast.finish_name"));
    f.coats = Math.round(f.coats);
    if (!(f.coverage > 0 && f.coats > 0 && f.roll_w > 0 && f.roll_l > 0)) return this.toast(t("toast.numbers"));
    button.disabled = true;
    try {
      const saved = await this._hass.callWS({ type: `${DOMAIN}/save`, finish: f });
      this.data.finishes = [...this.data.finishes.filter((x) => x.id !== saved.id), saved];
      Object.assign(v, { mode: null, draft: null, assign: null });
      if (assign && this.room) { this.room.walls[assign].finish = saved.id; this.changed(); } else this.draw();
    } catch (err) {
      button.disabled = false;
      this.toast(err.code === "conflict" ? t("err.finish_conflict") : t("err.save", { error: err.message || err }));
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
      this.toast(err.code === "in_use" ? t("err.in_use") : t("err.delete", { error: err.message || err }));
    }
  }

  typing(el) {
    const f = this.fit, key = { "f-w": "w", "f-d": "d", "f-h": "h" }[el.id];
    if (key) {
      const n = toCm(el.value);
      if (n > 0 && n <= 5000) { f[key] = n; f.pos = null; this.refreshFit(); }
    } else if (el.id === "f-pos") { f.pos = clamp(snap(+el.value), 0, Math.max(0, r2(wallLength(this.room, this.view.wall) - f.w))); this.refreshFit(); }
    else if (el.id === "q") { this.view.q = el.value; this.$("found").innerHTML = this.found(); this.fillPhotos(); }
  }

  async edit(el) {
    const { view: v, room: r, fit: f } = this, n = toCm(el.value), text = el.value.trim();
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
      if (!size) { this.toast(t("toast.min", { min: cm(50) })); return this.settle(); }
      resizeRoom(r, el.id === "w-len" ? (v.wall === "n" || v.wall === "s" ? "W" : "L") : key, n);
    } else if (el.id === "r-name") { if (text) r.name = text; }
    else if (el.id === "r-group") r.group = text === this.floorName(r.area_id) ? "" : text;
    else if (el.id === "r-note") r.note = text;
    else if ((group === "b" || group === "l") && v.ceil?.[0] === group) {
      const beam = group === "b", x = (beam ? r.beams : r.lamps).find((y) => y.id === +v.ceil.slice(1));
      if (!x) return undefined;
      if (key === "name") x.name = text || x.name;
      else if (key === "dir") x.dir = el.value;
      else if (n > 0 || (n === 0 && el.value !== "" && key !== "w" && key !== "d")) x[key] = n;
      (beam ? keepBeam : keepLamp)(r, x);
    }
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
    this.toast(t("toast.uploading"));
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
      this.toast(t("err.photo", { error: err.message || err }));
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
      const wall = e.target.closest("[data-wall]"), fresh = e.target.closest("[data-new]"), hit = e.target.closest("[data-item]"), up = e.target.closest("[data-ceil]");
      if (wall && (v.tab === "fit" || v.tab === "wall")) return this.act("wall", wall.dataset.wall);
      if (fresh && v.tab === "fit") this.drag = { svg: "plan", p: this.point(e, this.$("plan")), pos: this.fit.pos };
      else if (hit && v.tab === "room") {
        v.item = +hit.dataset.item;
        const i = r.items.find((x) => x.id === v.item);
        this.draw();
        this.drag = { svg: "plan", p: this.point(e, this.$("plan")), i, x: i.x, y: i.y };
      } else if (up && v.tab === "ceil") {
        v.ceil = up.dataset.ceil;
        const beam = v.ceil[0] === "b", c = (beam ? r.beams : r.lamps).find((x) => x.id === +v.ceil.slice(1));
        this.draw();
        this.drag = { svg: "plan", p: this.point(e, this.$("plan")), c, beam, at: { ...c } };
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
      g.o.u = snap(g.u + dx); g.o.lo = snap(g.lo - dy); g.o.hi = g.o.lo + h;
      keepOpening(r, g.o);
      const box = document.createElement("div");
      box.innerHTML = this.elevation();
      morph(this.$("elev"), box.firstChild);
    } else if (g.i) {
      g.i.x = snap(g.x + dx); g.i.y = snap(g.y + dy);
      keepItem(r, g.i);
      this.redrawPlan();
    } else if (g.c) {
      if (g.beam) g.c.p = snap(g.at.p + (g.c.dir === "x" ? dy : dx));
      else { g.c.x = snap(g.at.x + dx); g.c.y = snap(g.at.y + dy); }
      (g.beam ? keepBeam : keepLamp)(r, g.c);
      this.redrawPlan();
    } else {
      const along = { n: dx, e: dy, s: -dx, w: -dy }[this.view.wall];
      this.fit.pos = clamp(snap(g.pos + along), 0, Math.max(0, r2(wallLength(r, this.view.wall) - this.fit.w)));
      this.refreshFit();
    }
  }

  dragEnd() {
    const g = this.drag;
    this.drag = null;
    if (g?.moved && (g.o || g.i || g.c)) this.changed();
    else if (this.waiting) this.receive(this.waiting);
  }
}

if (!customElements.get("bananabox-huis-panel")) customElements.define("bananabox-huis-panel", BananaboxHuis);
