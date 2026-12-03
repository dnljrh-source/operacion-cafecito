// Background menu music ("Bossa del ascensor") and mute toggle.

export function initMusic() {
  let on = true;
  try { on = localStorage.getItem("cafecito-musica") !== "no"; } catch (e) {}

  const au = document.createElement("audio");
  au.loop = true;
  au.preload = "auto";
  au.volume = 0.5;
  const base = /^https?:/.test(location.protocol) ? "/musica/" : "musica/";
  for (const [src, type] of [[base + "bossa-del-ascensor.m4a", "audio/mp4"], [base + "bossa-del-ascensor.mp3", "audio/mpeg"]]) {
    const so = document.createElement("source");
    so.src = src;
    so.type = type;
    au.appendChild(so);
  }
  document.body.appendChild(au);

  let bloq = false;
  const btn = document.createElement("button");
  btn.id = "musicBtn";
  btn.type = "button";
  document.body.appendChild(btn);

  const pinta = () => {
    const b = on && bloq;
    btn.textContent = on ? "🎵" : "🔇";
    btn.classList.toggle("bloq", b);
    btn.title = b
      ? "Haz clic en cualquier parte para escuchar la música"
      : on ? "Silenciar música" : "Activar música";
    btn.setAttribute("aria-label", btn.title);
  };

  const enMenu = () => {
    const b = document.body.classList;
    return (
      !b.contains("playing") &&
      !b.contains("editing") &&
      (document.getElementById("menu").classList.contains("show") ||
        document.getElementById("rank").classList.contains("show"))
    );
  };

  function tick() {
    const m = enMenu();
    btn.hidden = !m;
    if (on && m) {
      if (au.paused) {
        const pr = au.play();
        if (pr && pr.then) pr.then(() => { bloq = false; pinta(); }, () => { bloq = true; pinta(); });
      }
    } else if (!au.paused) {
      au.pause();
    }
  }

  btn.addEventListener("click", e => {
    e.stopPropagation();
    on = !on;
    try { localStorage.setItem("cafecito-musica", on ? "si" : "no"); } catch (err) {}
    pinta();
    tick();
  });
  for (const ev of ["pointerdown", "keydown", "touchstart"]) {
    window.addEventListener(ev, () => { if (bloq) tick(); }, true);
  }

  pinta();
  tick();
  setInterval(tick, 400);
  window.__musica = {
    estado: () => ({ on, sonando: !au.paused, bloqueada: bloq, tiempo: au.currentTime, boton: !btn.hidden })
  };
}
