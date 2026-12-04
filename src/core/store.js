// Local/cloud map storage, shared daily/practice state, and modal dialog helper.
import { $, clone } from "./utils.js";
import { BUILTIN, PAGE, isBuiltin, sanitizeMap } from "./maps.js";

export const Store = { db: null, docs: new Map(), listeners: new Set() };
const LS_KEY = "cafecito-mapas";

export const DAILY_PFX = "Daily · ";
export const PRACT_PFX = "Práctica · ";

export const appState = {
  relojOff: 0,
  daily: null,
  pract: null,
  pdias: [],
  menuPick: PAGE === "daily" ? "daily" : "original",
  env: null
};

export function emitStore() {
  for (const f of Store.listeners) {
    try { f(); } catch (e) { console.error(e); }
  }
}

function cleanDoc(d) {
  if (!d || typeof d !== "object") return null;
  let map;
  try { map = sanitizeMap(d.map); } catch (e) { return null; }
  return {
    name: String(d.name || map.name || "Mapa").slice(0, 40),
    status: ["borrador", "para-afinar", "afinado"].includes(d.status) ? d.status : "borrador",
    notas: String(d.notas || "").slice(0, 1200),
    notaClaude: String(d.notaClaude || "").slice(0, 2000),
    by: d.by === "claude" ? "claude" : "daniel",
    parent: typeof d.parent === "string" ? d.parent.slice(0, 60) : "",
    updated: String(d.updated || ""),
    map
  };
}

try {
  const o = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  for (const id of Object.keys(o)) {
    const d = cleanDoc(o[id]);
    if (d && /^[\w.~:@+-]{1,60}$/.test(id)) Store.docs.set(id, d);
  }
} catch (e) {}

function saveLocal() {
  try {
    const o = {};
    for (const [id, d] of Store.docs) o[id] = d;
    localStorage.setItem(LS_KEY, JSON.stringify(o));
    return true;
  } catch (e) {
    return false;
  }
}

let writing = false;
let pendingW = null;

async function flushRemote() {
  if (writing || !pendingW) return;
  writing = true;
  const { id, doc, onState } = pendingW;
  pendingW = null;
  onState && onState("Guardando…");
  try {
    await Store.db.collection("maps").doc(id).set(doc);
    onState && onState("Guardado");
  } catch (e) {
    onState && onState(
      e && e.code === "quota_exceeded"
        ? "Sin espacio en línea; quedó en este navegador"
        : "Quedó guardado solo en este navegador"
    );
  }
  writing = false;
  if (pendingW) flushRemote();
}

export function persist(id, doc, onState) {
  Store.docs.set(id, doc);
  const local = saveLocal();
  if (!Store.db) {
    onState && onState(local ? "Guardado en este navegador" : "No se pudo guardar en este navegador");
    emitStore();
    return;
  }
  pendingW = { id, doc, onState };
  flushRemote();
  emitStore();
}

export function sortedDocs() {
  return [...Store.docs.entries()].sort((a, b) => String(b[1].updated).localeCompare(String(a[1].updated)));
}

async function connectDb() {
  try {
    if (!(window.claude && typeof window.claude.use === "function")) return false;
    const db = await window.claude.use("db");
    if (!db) return false;
    Store.db = db;
    db.collection("maps").onSnapshot(
      snap => {
        for (const ch of snap.docChanges()) {
          if (ch.type === "removed") {
            Store.docs.delete(ch.doc.id);
            continue;
          }
          const d = cleanDoc(ch.doc.data());
          if (d) Store.docs.set(ch.doc.id, d);
        }
        saveLocal();
        emitStore();
      },
      () => {
        Store.db = null;
        emitStore();
      }
    );
    return true;
  } catch (e) {
    return false;
  }
}

(function tryDb(n) {
  connectDb().then(ok => {
    if (!ok && n < 3) setTimeout(() => tryDb(n + 1), 1200 * (n + 1));
  });
})(0);

export const newId = () => "m" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);

export const hoyCLg = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date(Date.now() + appState.relojOff));

export function dailyMapFrom(dd) {
  if (!dd || !dd.config) return null;
  const c = dd.config;
  let m;
  if (c.alias) return BUILTIN[c.alias] ? clone(BUILTIN[c.alias]) : null;
  if (c.map && typeof c.map === "object") {
    m = clone(c.map);
  } else {
    if (!BUILTIN[dd.base]) return null;
    m = clone(BUILTIN[dd.base]);
    m.start = Object.assign({}, m.start, c.start || {});
    if (Array.isArray(c.bosses)) m.bosses = c.bosses;
  }
  const out = sanitizeMap(m);
  out.name = DAILY_PFX + dd.fecha;
  return out;
}

export const dailyOk = () => !!(appState.daily && dailyMapFrom(appState.daily.dd));

export function mapById(id) {
  if (id === "practica") {
    const m = appState.pract && dailyMapFrom(appState.pract.dd);
    const c = appState.pract && appState.pract.dd.config;
    if (!m) return null;
    m.name = PRACT_PFX + appState.pract.fecha;
    return {
      name: m.name,
      map: m,
      readonly: true,
      cafetera: c && Number.isInteger(Number(c.cafetera)) && !c.alias ? Number(c.cafetera) : undefined
    };
  }
  if (id === "daily") {
    const m = appState.daily && dailyMapFrom(appState.daily.dd);
    const c = appState.daily && appState.daily.dd.config;
    return m
      ? {
          name: m.name,
          map: m,
          readonly: true,
          cafetera: c && !c.alias && Number.isInteger(Number(c.cafetera)) ? Number(c.cafetera) : undefined
        }
      : null;
  }
  if (isBuiltin(id)) return { name: BUILTIN[id].name, map: BUILTIN[id], readonly: true };
  const d = Store.docs.get(id);
  return d ? { name: d.name, map: d.map, doc: d } : null;
}

let modalCb = null;

export function modal(title, text, value, okLabel, cb) {
  $("mTitle").textContent = title;
  $("mText").textContent = text;
  $("mArea").value = value || "";
  $("mArea").readOnly = !cb;
  $("mOk").textContent = okLabel || "Aceptar";
  $("mOk").hidden = !cb;
  $("mErr").hidden = true;
  modalCb = cb || null;
  $("modal").classList.add("show");
  setTimeout(() => {
    $("mArea").focus();
    if (!cb) $("mArea").select();
  }, 30);
}

export function initModal() {
  $("mCancel").addEventListener("click", () => $("modal").classList.remove("show"));
  $("mOk").addEventListener("click", () => {
    if (!modalCb) return;
    const err = modalCb($("mArea").value);
    if (err) {
      $("mErr").textContent = err;
      $("mErr").hidden = false;
    } else {
      $("modal").classList.remove("show");
    }
  });
}
