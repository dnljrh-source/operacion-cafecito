// Application entry point: wires engine, ranking, editor, menu, music, and route boot.
import { $, showScreen, initTouchFullscreen } from "./core/utils.js";
import { ORIGINAL, ETAPA2, ETAPA3, BUILTIN, PAGE, EDITOR_ON, lineSnap, sanitizeMap } from "./core/maps.js";
import { layout, segBlocked, rayLen, pointHits, gridOf, validate } from "./core/geom.js";
import { Store, appState, sortedDocs, hoyCLg, dailyOk, mapById, initModal } from "./core/store.js";
import { createEngine } from "./game/engine.js";
import { createRanking } from "./ranking/ranking.js";
import { createEditor } from "./editor/editor.js";
import { initMusic } from "./audio/music.js";

initTouchFullscreen();
initModal();

const engine = window.THREE ? createEngine() : null;
if (!window.THREE) {
  $("err").textContent = "No se pudo cargar el motor 3D. El editor funciona igual; recarga para jugar.";
  $("err").hidden = false;
}

let ranking = null;
let editor = null;

function fillMapSelect(sel, selected, includeOriginal) {
  sel.textContent = "";
  const add = (v, t) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    sel.appendChild(o);
  };
  if (sel.id === "mapPick" && PAGE === "daily") {
    if (dailyOk()) add("daily", "☀ Daily de hoy");
    sel.value = "daily";
    return;
  }
  if (includeOriginal) {
    for (const k of Object.keys(BUILTIN)) {
      add(k, BUILTIN[k].name + (sel.id === "eMap" ? (ranking.cloudEdit() ? " (oficial)" : " (solo lectura)") : ""));
    }
  }
  if (EDITOR_ON) {
    for (const [id, d] of sortedDocs()) {
      add(id, d.name + (d.status === "afinado" ? " · afinado" : d.status === "para-afinar" ? " · para afinar" : ""));
    }
  }
  if ([...sel.options].some(o => o.value === selected)) sel.value = selected;
}

function refreshMenu() {
  if (PAGE === "daily" && appState.menuPick === "practica" && appState.pract) {
    try { ranking.practiceUI(); } catch (e) {}
    return;
  }
  fillMapSelect($("mapPick"), appState.menuPick, true);
  appState.menuPick = $("mapPick").value;
  if (PAGE === "daily") {
    try { ranking.dailyMenu(); } catch (e) {}
  }
}

function showMenu() {
  document.body.classList.remove("editing");
  if (engine) {
    engine.suspend(false);
    engine.toMenu();
  }
  refreshMenu();
  const m = mapById(appState.menuPick) || mapById("original");
  if (engine) engine.load(m.map, appState.menuPick, m.name);
  showScreen("menu");
  if (PAGE === "daily" && ranking.rankingOn && (!appState.daily || appState.daily.fecha !== hoyCLg())) {
    delete ranking.dailyCache.hoy;
    ranking.loadDaily();
  }
}

const rankingDeps = { engine, showMenu, editor: null };
ranking = createRanking(rankingDeps);
editor = createEditor({ engine, ranking, fillMapSelect, refreshMenu, showMenu });
rankingDeps.editor = editor;

$("mapPick").addEventListener("change", () => {
  appState.menuPick = $("mapPick").value;
  const m = mapById(appState.menuPick);
  if (m && engine) engine.load(m.map, appState.menuPick, m.name);
});

let startSkip = false;
$("startBtn").addEventListener("click", () => {
  if (!engine) return;
  if (ranking.rankingOn && !ranking.hasToken() && !startSkip) {
    const go = () => {
      if (go.skip) startSkip = true;
      $("startBtn").click();
    };
    ranking.askAuth(go, "in", true);
    return;
  }
  const m = mapById(appState.menuPick) || mapById("original");
  engine.start(m.map, appState.menuPick, {
    name: m.name,
    cafetera: m.cafetera,
    onExit: w => {
      if (w === "editor") editor.openEditor(appState.menuPick);
      else showMenu();
    }
  });
});

if (!engine) $("startBtn").disabled = true;

$("editBtn").addEventListener("click", () => {
  try { history.replaceState(null, "", "#editor"); } catch (e) {}
  editor.openEditor(appState.menuPick);
});

window.addEventListener("hashchange", () => {
  if (location.hash === "#editor") {
    if (!document.body.classList.contains("editing")) editor.openEditor(appState.menuPick);
  } else if (document.body.classList.contains("editing")) {
    editor.closeEditor();
  }
});

// Boot
refreshMenu();
if (engine) engine.load(ORIGINAL, "original", ORIGINAL.name);
if (!EDITOR_ON) $("editBtn").remove();
if (location.hash === "#editor" && EDITOR_ON) editor.openEditor("original");
else showScreen("menu");

const AVISOS = {
  "2026-12-03":
    "📢 <b>Aviso (12:05 hrs):</b> agregamos nuevas mecánicas (minijuego al preparar el café y puertas de emergencia que se cierran) y reiniciamos el ranking de hoy. Disculpa las molestias."
};
try {
  const av = AVISOS[hoyCLg()];
  if (av) {
    $("dailyAviso").innerHTML = av;
    $("dailyAviso").hidden = false;
  }
} catch (e) {}

if (PAGE === "daily") {
  document.body.classList.add("page-daily");
  document.title = "Daily · " + document.title;
  $("startBtn").disabled = true;
  $("startBtn").textContent = "Jugar el daily";
}

if (PAGE === "gestor") {
  document.body.classList.add("page-gestor");
  document.title = "Gestor del daily · " + document.title.replace("[DEV] ", "");
  if (!EDITOR_ON) {
    $("dailyHead").hidden = false;
    showScreen("menu");
    $("menu").querySelector(".card").innerHTML =
      '<h2 class="big">Gestor del daily</h2><p class="brief">El gestor funciona en el ambiente de pruebas: <a href="https://dev.operacion-cafecito.pages.dev/gestor" style="color:#ffcf3f">dev.operacion-cafecito.pages.dev/gestor</a></p>';
  } else {
    setTimeout(() => {
      editor.openEditor("etapa3");
      $("eBack").textContent = "← Calendario";
      $("dHome").hidden = false;
      editor.gShow("login");
    }, 0);
  }
}

window.__cafe = {
  engine,
  E: editor.E,
  layout,
  validate,
  sanitizeMap,
  gridOf,
  ORIGINAL,
  ETAPA2,
  ETAPA3,
  Store,
  openEditor: editor.openEditor,
  loadIntoEditor: editor.loadIntoEditor,
  geo: { pointHits, segBlocked, rayLen, lineSnap }
};

initMusic();
