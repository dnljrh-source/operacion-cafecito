// Pure helpers, math/angle utilities, and shared DOM helpers.

export const $ = id => document.getElementById(id);

export const TAU = Math.PI * 2;
export const D2R = Math.PI / 180;
export const VIEW = { stand: 10, crouch: 6, fov: 38 * D2R, sense: 1.6 };

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const angDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const turnTo = (cur, target, step) => cur + clamp(angDiff(target, cur), -step, step);
export const dirToYaw = deg => {
  const r = deg * D2R;
  return Math.atan2(Math.sin(r), -Math.cos(r));
};
export const r2 = v => Math.round(v * 100) / 100;
export const clone = o => JSON.parse(JSON.stringify(o));

export function hrand(a, b, c) {
  let h = (Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663) ^ Math.imul(c + 13, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const fmt = t => {
  const s = Math.floor(t);
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
};

export const fmt2 = t => {
  const cs = Math.round((Number(t) || 0) * 100);
  return (
    String(Math.floor(cs / 6000)).padStart(2, "0") +
    ":" +
    String(Math.floor(cs / 100) % 60).padStart(2, "0") +
    "." +
    String(cs % 100).padStart(2, "0")
  );
};

let toastT = 0;

export function K(s) {
  if (!s || !document.body.classList.contains("touch")) return s;
  return s
    .replace("E o clic para lanzarla", "Toca la mano para lanzarla")
    .replace(/Mantén E para/g, "Mantén la mano para")
    .replace(/Clic o Espacio/g, "Toca la pantalla");
}

export function toast(msg, secs) {
  const t = $("toast");
  t.textContent = K(msg);
  t.classList.add("show");
  toastT = secs || 2.6;
}

setInterval(() => {
  if (toastT > 0) {
    toastT -= 0.1;
    if (toastT <= 0) $("toast").classList.remove("show");
  }
}, 100);

export function showScreen(id) {
  if (id) {
    $("toast").classList.remove("show");
    toastT = 0;
  }
  for (const s of ["menu", "pause", "caught", "win", "rank", "nameAsk"]) {
    $(s).classList.toggle("show", s === id);
  }
}

export function initTouchFullscreen() {
  const touch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0 && matchMedia("(pointer:coarse)").matches);
  if (touch) document.body.classList.add("touch");
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const btn = $("tFull");
  const root = document.documentElement;
  if (!(root.requestFullscreen || root.webkitRequestFullscreen)) {
    btn.remove();
    return;
  }
  btn.addEventListener("click", () => {
    if (fsEl()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const r = (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: "hide" });
      if (r && r.then) {
        r.then(() => {
          try { screen.orientation.lock("landscape").catch(() => {}); } catch (e) {}
        }).catch(() => {});
      }
    }
  });
  const upd = () => document.body.classList.toggle("fs", !!fsEl());
  document.addEventListener("fullscreenchange", upd);
  document.addEventListener("webkitfullscreenchange", upd);
}
