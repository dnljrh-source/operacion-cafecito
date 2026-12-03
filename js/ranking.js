// Supabase client, user auth, daily/practice UI, online leaderboards, route preview, and version check.
import { $, TAU, clamp, fmt2, toast, showScreen } from "./utils.js";
import { PAGE, BUILTIN, isBuiltin, sanitizeMap } from "./maps.js";
import { layout, gridOf } from "./geom.js";
import { appState, sortedDocs, hoyCLg, DAILY_PFX, dailyOk, mapById } from "./store.js";
import { SOLID_COL, FLOOR_COL } from "./colors.js";

export function createRanking(deps) {
  const { engine } = deps;
/* Ambientes: producción solo en las direcciones públicas; todo lo demás (dev.*, vistas previas) es pruebas */
const PROD_HOSTS=['operacion-cafecito.pages.dev','dnljrh-source.github.io'];
const ENV=PROD_HOSTS.includes(location.hostname)?'prod':'dev';
const SUPA={url:'https://mczzzznhddyevvfydloh.supabase.co',key:'sb_publishable_vDIwcp-c0JRwkVa772J5RQ_k5h0_YVZ',table:ENV==='prod'?'puntajes':'puntajes_dev'};
setTimeout(cloudLoad,0); // cada ambiente lee sus etapas editadas: dev → mapas_dev, prod → mapas_prod
if(ENV==='dev'){ document.title='[DEV] '+document.title; const b=document.createElement('div'); b.id='envBadge'; b.textContent='DEV · ambiente de pruebas'; document.body.appendChild(b);
}
if(ENV==='dev'||PAGE==='gestor'){ const g=document.createElement('div'); g.id='ghostBadge'; g.hidden=true; g.textContent='👻 Modo fantasma · G para quitarlo'; document.body.appendChild(g); }
const rankingOn=!!(SUPA.url&&SUPA.key);
const dailyCache={};
async function fetchDaily(fecha){ const k=fecha||'hoy'; if(dailyCache[k]) return dailyCache[k];
  const q=()=>supa('rpc/obtener_daily_e',{method:'POST',body:JSON.stringify(fecha?{p_entorno:ENV,p_fecha:fecha}:{p_entorno:ENV})});
  let dd; try{ dd=await q(); }catch(e){ if(!/reservado/i.test(e.server||'')) throw e; // dev adelantado: el daily de mañana es solo para el gestor
    const k=window.prompt('Dev muestra el daily de mañana. Para verlo escribe la clave del gestor:'); if(!k||!k.trim()) return null; try{ sessionStorage.setItem('cafecito-gk',k.trim()); }catch(_){} dd=await q(); }
  if(!dd||!dd.config) return null;
  const mm=dailyMapFrom(dd), r={fecha:dd.fecha,dd,name:(mm&&mm.name)||DAILY_PFX+dd.fecha}; dailyCache[k]=r; dailyCache[dd.fecha]=r; return r; }
async function loadDaily(){ try{ appState.daily=await fetchDaily(null); }catch(e){ console.error(e); appState.daily=null; } if(PAGE==='daily'&&!document.body.classList.contains('playing')){ try{ dailyMenu(); }catch(e){ console.error(e); } } }
if(rankingOn&&PAGE!=='juego') setTimeout(loadDaily,0);
// página /daily: el menú muestra solo el daily de hoy
function fechaCorta(f){ return new Date(f+'T12:00').toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'}); }
async function dailyBest(){ if(appState.menuPick==='practica'&&appState.pract) return practiceBest(); const box=$('dailyBest'); if(!dailyOk()){ box.hidden=true; return; } return renderBest(appState.daily.name,'Mejor marca de hoy','Nadie ha marcado todavía. ¡Sé el primero!'); }
function practiceBest(){ const d=appState.pdias.find(x=>x.fecha===appState.pract.fecha); if(!d||!d.mapa){ $('dailyBest').hidden=true; return; } return renderBest(d.mapa,'Ganador del '+fechaCorta(d.fecha),'Nadie marcó tiempo ese día.',appState.pract.fecha); }
async function renderBest(mapa,label,vacio,tag){ const box=$('dailyBest'); box.dataset.tag=tag||'';
  try{ const list=await bestList(mapa); if((box.dataset.tag||'')!==(tag||'')) return; box.hidden=false; box.textContent='';
    const ic=document.createElement('div'); ic.className='tro'; ic.textContent='🏆'; const t=document.createElement('div'); const sm=document.createElement('small'); sm.textContent=label; t.appendChild(sm);
    if(list.length){ const b=document.createElement('b'); b.textContent=fmt2(Number(list[0].tiempo)); const sp=document.createElement('span'); sp.textContent='  ·  '+String(list[0].nombre); t.appendChild(b); t.appendChild(sp); }
    else { const sp=document.createElement('span'); sp.textContent=vacio; t.appendChild(sp); }
    box.appendChild(ic); box.appendChild(t); }catch(e){ box.hidden=true; } }
function practiceUI(){ const on=appState.menuPick==='practica'&&appState.pract; $('dToday').hidden=!on; if(on) document.body.classList.remove('finde'); $('dailyBest').style.display='';
  if(on){ $('dailyHead').textContent='Práctica · '+fechaCorta(appState.pract.fecha)+' (no entra al ranking)'; $('startBtn').textContent='Jugar práctica'; $('startBtn').disabled=!engine; practiceBest(); }
  else { $('startBtn').textContent='Jugar el daily'; } }
$('dPastBtn').addEventListener('click',async()=>{
  try{ const dias=await supa('rpc/daily_anteriores',{method:'POST',body:'{}'})||[]; if(!dias.length){ toast('Todavía no hay días anteriores.'); return; } appState.pdias=dias; deps.editor.openPlayCal(dias,pickPractice); }catch(e){ toast(netMsg(e)); } });
async function pickPractice(f){
  try{ const r=await fetchDaily(f); if(!r){ toast('Ese día no tiene daily.'); return; } appState.pract={fecha:f,dd:r.dd}; appState.menuPick='practica'; const m=mapById('practica'); if(m&&engine) engine.load(m.map,'practica',m.name); practiceUI(); }catch(e){ toast(netMsg(e)); } }
$('dToday').addEventListener('click',e=>{ e.preventDefault(); appState.pract=null; appState.menuPick='daily'; practiceUI(); dailyMenu(); });
const esFinde=()=>{ const d=new Date(hoyCLg()+'T12:00').getDay(); return d===0||d===6; };
async function menuExtras(){ if(PAGE!=='daily'||!rankingOn) return; const wk=$('dailyWeek'), hr=$('dailyHora'); await loadEstado();
  const h=ESTADO&&ESTADO.horario; if(appState.menuPick==='practica'&&appState.pract){ hr.hidden=true; } else if(h){ hr.hidden=false; hr.classList.toggle('off',!ESTADO.abierto);
    const ahora=new Date(Date.now()+appState.relojOff), ab=new Date(h.abre); hr.textContent=(ESTADO.simulado?'🧪 Fecha simulada: '+new Date(ESTADO.hoy+'T12:00').toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'})+'. ':'')+(ESTADO.abierto?`🕘 El daily suma puntos hasta las ${h.cierra_txt}.`:ahora<ab?`🕘 El daily abre a las ${h.abre_txt}. Puedes jugarlo antes, pero la marca no entra al ranking.`:`🕘 El daily de hoy ya cerró (${h.cierra_txt}). Puedes jugarlo, pero la marca no entra al ranking.`); }
  else hr.hidden=true;
  try{ let w=await supa('rpc/ranking_semana',{method:'POST',body:JSON.stringify({p_entorno:ENV})}), pasada=false;
    if(!(w&&w.filas&&w.filas.length)&&w&&w.lunes){ const l=new Date(w.lunes+'T12:00'); l.setDate(l.getDate()-7); const lp=l.toISOString().slice(0,10);
      const w2=await supa('rpc/ranking_semana',{method:'POST',body:JSON.stringify({p_entorno:ENV,p_lunes:lp})}); if(w2&&w2.cerrada&&w2.filas&&w2.filas.length){ w=w2; pasada=true; } }
    const f=w&&w.filas&&w.filas[0];
    if(f){ wk.hidden=false; wk.textContent=''; wk.append(w.cerrada?(pasada?'👑 Mejor empleado de la semana pasada: ':'👑 Mejor empleado de la semana: '):'👑 Va ganando la semana: '); const b=document.createElement('b'); b.textContent=String(f.nombre); wk.append(b,` · ${f.total} pts`); } else wk.hidden=true; }catch(e){ wk.hidden=true; } }
function dailyMenu(){ if(appState.menuPick==='practica'&&appState.pract){ practiceUI(); menuExtras(); return; } menuExtras(); const ok=dailyOk(); document.body.classList.toggle('finde',!ok&&esFinde()); $('startBtn').disabled=!ok||!engine; dailyBest(); practiceUI();
  $('dailyHead').textContent=ok?'Daily de hoy · '+new Date(appState.daily.fecha+'T12:00').toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'}):esFinde()?'Hoy no hay daily':'Hoy no hay daily programado. Vuelve más tarde.';
  if(ok&&engine&&document.body.classList.contains('page-daily')&&!document.body.classList.contains('playing')){ appState.menuPick='daily'; const m=mapById('daily'); engine.load(m.map,'daily',m.name); } }
/* Etapas oficiales editadas en la nube, separadas por ambiente: dev → mapas_dev (libre), prod → mapas_prod (solo con la clave del gestor). */
const MAPAS_TABLA=()=>ENV==='prod'?'mapas_prod':'mapas_dev';
const BUILTIN_NAME=Object.fromEntries(Object.entries(BUILTIN).map(([k,m])=>[k,m.name]));
function cloudEdit(){ if(typeof ENV==='undefined') return false; if(ENV==='dev') return true; try{ return !!DKEY; }catch(e){ return false; } }
let cloudBusy=false, cloudNext=null;
async function cloudSave(id,map){
  map.name=BUILTIN_NAME[id]; map.obj.desk={x:map.start.x,z:map.start.z,r:map.start.r}; BUILTIN[id]=map; cloudNext={id,map};
  const say=t=>{ deps.editor.E.cloudState=t; if(deps.editor.E.id===id&&document.body.classList.contains('editing')) $('eSave').textContent=t; };
  if(cloudBusy) return; cloudBusy=true;
  while(cloudNext){ const job=cloudNext; cloudNext=null; say('Guardando en la nube…');
    try{ // guardar en la nube exige la clave del gestor en ambos ambientes (la base ya no acepta escrituras directas)
      if(!DKEY){ const k=window.prompt('Para guardar la etapa en la nube escribe la clave del gestor:'); if(!k||!k.trim()) throw Object.assign(new Error('sin clave'),{sinClave:true}); DKEY=k.trim(); }
      await dailyRpc(ENV==='prod'?'guardar_mapa_prod':'guardar_mapa_dev',{p_id:job.id,p_doc:Object.assign({},job.map,{grid:gridOf(job.map)})});
      try{ localStorage.removeItem('cafecito-dev-pend-'+job.id); }catch(e){} say('Guardado en la nube'); }
    catch(e){ console.error(e); try{ localStorage.setItem('cafecito-dev-pend-'+job.id,JSON.stringify(job.map)); }catch(err){}
      say(e.sinClave?'Sin la clave del gestor: quedó solo en este navegador':/Clave/i.test(e.server||e.message||'')?'Clave incorrecta: quedó solo en este navegador':'Sin conexión: quedó en este navegador y se sube al volver'); } }
  cloudBusy=false; }
async function cloudLoad(){
  let rows=[]; try{ rows=await supa(MAPAS_TABLA()+'?select=id,doc,actualizado')||[]; }catch(e){ console.error(e); }
  for(const r of rows){ if(!isBuiltin(r.id)) continue; try{ const m=sanitizeMap(r.doc); m.name=BUILTIN_NAME[r.id]; BUILTIN[r.id]=m; }catch(e){ console.error(e); } }
  // cambios que no alcanzaron a subir
  for(const id of Object.keys(BUILTIN)){ let pend=null; try{ pend=JSON.parse(localStorage.getItem('cafecito-dev-pend-'+id)||'null'); }catch(e){}
    if(pend&&cloudEdit()){ try{ const m=sanitizeMap(pend); cloudSave(id,m); }catch(e){} } }
  if(document.body.classList.contains('editing')){ if(isBuiltin(deps.editor.E.id)&&!deps.editor.E.dirty) deps.editor.loadIntoEditor(deps.editor.E.id); }
  else if(!document.body.classList.contains('playing')) deps.showMenu();
}
/* versión del juego: en cada actualización de prod se sube CLIENTE_REV y el número de /version.txt.
   Si la página abierta es más antigua, se recarga sola apenas el jugador está en el menú (en medio de una partida avisa y espera). */
const CLIENTE_REV=4;
let versionNueva=false;
function versionAplicar(){ if(!versionNueva) return; const b=document.body.classList, enMenu=$('menu').classList.contains('show')&&!b.contains('playing')&&!b.contains('editing');
  if(enMenu){ location.reload(); return; }
  if(!$('verNueva')){ const d=document.createElement('div'); d.id='verNueva'; d.textContent='Hay una versión nueva del juego: se cargará al terminar esta partida.'; document.body.appendChild(d); } }
async function versionRevisar(){ try{ const r=await fetch('/version.txt?x='+Date.now(),{cache:'no-store'}); if(r.ok){ const v=parseInt((await r.text()).trim(),10); if(v>CLIENTE_REV) versionNueva=true; } }catch(e){} versionAplicar(); }
setTimeout(versionRevisar,4000); setInterval(versionRevisar,60000); setInterval(versionAplicar,2000);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) versionRevisar(); });
async function supa(path,opts){
  const o=opts||{}; let gk=''; try{ gk=(typeof DKEY!=='undefined'&&DKEY)||sessionStorage.getItem('cafecito-gk')||''; }catch(e){} // en dev, la clave del gestor abre los dailys que aún no llegan
  const r=await fetch(SUPA.url+'/rest/v1/'+path,{method:o.method||'GET',body:o.body,headers:Object.assign({apikey:SUPA.key,'Content-Type':'application/json','x-cliente':String(CLIENTE_REV)},gk&&ENV==='dev'?{'x-gestor':gk}:{},o.headers||{})});
  if(!r.ok){ let m=''; try{ m=(await r.json()).message||''; }catch(e){} const err=new Error('HTTP '+r.status+' '+m); err.status=r.status; err.server=m; throw err; }
  const txt=await r.text(); return txt?JSON.parse(txt):null;
}
async function dailyList(fecha){ const rows=await supa('rpc/ranking_dia',{method:'POST',body:JSON.stringify({p_entorno:ENV,p_fecha:fecha})}); return Array.isArray(rows)?rows:[]; }
let ESTADO=null; async function loadEstado(){ try{ ESTADO=await supa('rpc/estado_juego',{method:'POST',body:JSON.stringify({p_entorno:ENV})}); appState.relojOff=ESTADO&&ESTADO.simulado?Date.parse(ESTADO.ahora)-Date.now():0; }catch(e){ ESTADO=null; } return ESTADO; }
async function bestList(mapa){
  const rows=await supa(SUPA.table+'?select=id,nombre,tiempo,visto,estrellas,creado&mapa=eq.'+encodeURIComponent(mapa)+'&order=tiempo.asc,estrellas.desc,visto.asc,creado.asc&limit=1000');
  const seen=new Set(), out=[]; for(const r of (Array.isArray(rows)?rows:[])){ const k=String(r.nombre||'').trim().toLowerCase(); if(!k||seen.has(k)) continue; seen.add(k); out.push(r); } return out;
}
const netMsg=e=>e&&e.status>=400&&e.status<500?(e.server||'El ranking rechazó el puntaje.'):'No se pudo conectar con el ranking. Revisa tu conexión e intenta de nuevo.';
function fillRows(tbody,rows,me,withDate,onPick){
  tbody.textContent='';
  rows.forEach((r,i)=>{ const tr=document.createElement('tr');
    if(onPick&&r.id!=null){ tr.classList.add('pick'); tr.tabIndex=0; const go=()=>{ [...tbody.children].forEach(x=>x.classList.remove('sel')); tr.classList.add('sel'); onPick(r); };
      tr.addEventListener('click',go); tr.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } }); } if(me&&String(r.nombre).trim().toLowerCase()===me.n.toLowerCase()&&Math.abs(Number(r.tiempo)-me.t)<0.011) tr.classList.add('me');
    const td=(t,c)=>{ const x=document.createElement('td'); if(c) x.className=c; x.textContent=t; tr.appendChild(x); };
    td(String(r.pos||i+1),'n'); td(String(r.nombre||'')); td(fmt2(Number(r.tiempo)||0),'n'); td(String(r.visto??0),'n'); td('★'.repeat(clamp(Number(r.estrellas)||1,1,3)));
    if(r.puntos!=null){ const x=document.createElement('td'); x.className='n pts'; x.textContent=String(r.puntos); if(r.bonus>0){ const b=document.createElement('span'); b.className='bon'; b.textContent='+'+r.bonus+'★'; b.title='Bonus por podio sin ser visto'; x.appendChild(b); } tr.appendChild(x); }
    else if(tbody.id==='rBody'){ const x=document.createElement('td'); x.className='n pts'; tr.appendChild(x); }
    if(withDate) td(r.creado?new Date(r.creado).toLocaleString('es-CL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'America/Santiago'}).replace(',',''):'','n');
    tbody.appendChild(tr); });
}
/* ---- recorridos: plano del mapa + camino ---- */
const ROUTE_COL=['#ffcf3f','#ffcf3f','#ff7a59'], ROUTE_COL_CAP='#ffa63f';
let lastMap=null;
function routeMapByName(n){ for(const m of Object.values(BUILTIN)) if(m&&m.name===n) return m; for(const [,d] of sortedDocs()) if(d.name===n) return d.map; return null; }
function routeColor(f,hasCap){ return (f&2)?ROUTE_COL[2]:(hasCap&&(f&1))?ROUTE_COL_CAP:ROUTE_COL[0]; }
function drawRoute(cv,map,ruta){
  const tok={}; cv._tok=tok;
  const L=map&&map.solids?map:layout(map), W=L.size.w, D=L.size.d, dpr=Math.min(2,window.devicePixelRatio||1); // acepta el mapa o su layout ya armado
  const cssW=cv.clientWidth||cv.parentNode.clientWidth||520, cssH=Math.round(Math.min(cssW*D/W,340));
  cv.style.height=cssH+'px'; cv.width=Math.round(cssW*dpr); cv.height=Math.round(cssH*dpr);
  const pad=6, s=Math.min((cssW-2*pad)/W,(cssH-2*pad)/D), ox=cssW/2, oy=cssH/2, T=(x,z)=>[ox+x*s,oy+z*s];
  // plano (se dibuja una vez)
  const bg=document.createElement('canvas'); bg.width=cv.width; bg.height=cv.height; const b=bg.getContext('2d'); b.scale(dpr,dpr);
  b.fillStyle='#13161c'; b.fillRect(0,0,cssW,cssH);
  const [fx,fy]=T(-W/2,-D/2); b.fillStyle='#5d6e80'; b.fillRect(fx,fy,W*s,D*s);
  for(const p of L.props) if(p.k==='floor'){ b.fillStyle=FLOOR_COL[p.mat]||'#ccc'; const [x,y]=T(p.x-p.w/2,p.z-p.d/2); b.fillRect(x,y,p.w*s,p.d*s); }
  for(const so of [...L.solids].sort((a,c)=>a.h-c.h)){
    if(so.seg){ const [ax,ay]=T(so.ax,so.az), [bx,by]=T(so.bx,so.bz); b.strokeStyle=SOLID_COL[so.c]||'#888'; b.lineWidth=Math.max(1.5,so.r*2*s); b.beginPath(); b.moveTo(ax,ay); b.lineTo(bx,by); b.stroke(); continue; }
    if(so.c==='person') continue;
    const [x,y]=T(so.x0,so.z0), w=(so.x1-so.x0)*s, h=(so.z1-so.z0)*s; b.fillStyle=SOLID_COL[so.c]||'#888';
    if(so.c==='plant'){ b.beginPath(); b.arc(x+w/2,y+h/2,Math.max(1.5,Math.min(w,h)/2),0,TAU); b.fill(); continue; }
    b.fillRect(x,y,Math.max(1,w),Math.max(1,h)); }
  const o=map.obj, mk=(q,txt)=>{ const [x,y]=T(q.x,q.z), r=Math.max(7,0.36*s); b.fillStyle='#5fd3c3'; b.beginPath(); b.arc(x,y,r,0,TAU); b.fill();
    b.fillStyle='#0b2b28'; b.font=`800 ${Math.round(r*1.1)}px Rubik, sans-serif`; b.textAlign='center'; b.textBaseline='middle'; b.fillText(txt,x,y+1); };
  if(o.capsule) mk(o.capsule,'C'); o.machines.forEach((q,i)=>mk(q,o.machines.length>1?String(i+1):'☕'));
  { const [x,y]=T(map.start.x,map.start.z), r=Math.max(7,0.36*s); b.strokeStyle='#5fd3c3'; b.lineWidth=2.5; b.strokeRect(x-r,y-r,2*r,2*r); }
  const ctx=cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
  const R=(Array.isArray(ruta)?ruta:[]).filter(p=>Array.isArray(p)&&p.length>=3&&isFinite(p[0])&&isFinite(p[1])&&isFinite(p[2]));
  const hasCap=!!o.capsule, end=R.length?R[R.length-1][0]:0, speed=Math.max(3,end/7);
  function frameAt(tNow){
    ctx.clearRect(0,0,cssW,cssH); ctx.drawImage(bg,0,0,cssW,cssH);
    if(R.length<2) return;
    ctx.lineCap='round'; ctx.lineJoin='round'; ctx.lineWidth=Math.max(2,0.14*s);
    let head=null;
    for(let i=1;i<R.length;i++){ const a=R[i-1], c=R[i]; if(a[0]>tNow) break;
      let [x1,y1]=T(c[1],c[2]); if(c[0]>tNow){ const k=(tNow-a[0])/Math.max(1e-6,c[0]-a[0]); [x1,y1]=T(a[1]+(c[1]-a[1])*k,a[2]+(c[2]-a[2])*k); }
      const [x0,y0]=T(a[1],a[2]); ctx.strokeStyle=routeColor(c[3]|0,hasCap); ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke(); head=[x1,y1]; }
    if(head){ ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(head[0],head[1],Math.max(4,0.22*s),0,TAU); ctx.fill(); ctx.strokeStyle='#13161c'; ctx.lineWidth=2; ctx.stroke(); }
  }
  function play(){ const t0=performance.now(); const my={}; cv._tok=my;
    (function step(now){ if(cv._tok!==my) return; const tNow=Math.min(end,(now-t0)/1000*speed); frameAt(tNow); if(tNow<end) requestAnimationFrame(step); })(t0); }
  cv.onclick=play; play();
  return R.length>=2;
}
function routeLegend(hasCap){ return `<span><i style="background:${ROUTE_COL[0]}"></i>${hasCap?'buscando la cápsula':'yendo por el café'}</span>`+(hasCap?`<span><i style="background:${ROUTE_COL_CAP}"></i>con la cápsula</span>`:'')+`<span><i style="background:${ROUTE_COL[2]}"></i>con el café</span><span>· toca el plano para repetir</span>`; }
function showRoute(w,map,ruta,title){
  const box=$(w+'RouteBox'), cap=$(w+'RouteCap');
  if(!map||!Array.isArray(ruta)||ruta.length<2){ box.hidden=true; return; }
  box.hidden=false; cap.innerHTML='';
  const t=document.createElement('b'); t.textContent=title; cap.appendChild(t); cap.insertAdjacentHTML('beforeend',routeLegend(!!map.obj.capsule));
  requestAnimationFrame(()=>{ drawRoute($(w+'Route'),map,ruta); if(w==='r'||title!=='Tu recorrido') try{ box.scrollIntoView({block:'nearest',behavior:'smooth'}); }catch(e){} });
}
async function showRemoteRoute(r,mapName,w){
  let map=(w==='w'&&lastMap&&lastMap.name===mapName)?lastMap:routeMapByName(mapName);
  if(!map&&String(mapName).startsWith(DAILY_PFX)){ try{ const r=await fetchDaily(mapName.slice(DAILY_PFX.length)); map=r&&dailyMapFrom(r.dd); }catch(e){} }
  const box=$(w+'RouteBox'), cap=$(w+'RouteCap'); box.hidden=false; cap.textContent='Cargando recorrido…';
  try{ const res=await supa('rpc/ruta_puntaje',{method:'POST',body:JSON.stringify({p_entorno:ENV,p_id:r.id,p_token:myToken||null})});
    if(res&&res.bloqueado){ cap.textContent=`🔒 El recorrido de ${String(r.nombre||'')} se podrá ver cuando cierre el daily${res.cierra?' ('+res.cierra+')':''}.`; $(w+'Route').style.height='0px'; return; }
    const ruta=res&&res.ruta;
    const title=`Recorrido de ${String(r.nombre||'')} · ${fmt2(Number(r.tiempo)||0)}`;
    if(!map){ cap.textContent='Este mapa no está disponible en este navegador.'; $(w+'Route').style.height='0px'; return; }
    if(!Array.isArray(ruta)||ruta.length<2){ cap.textContent=`${String(r.nombre||'')}: este puntaje es de antes de que se guardaran los recorridos.`; $(w+'Route').style.height='0px'; return; }
    showRoute(w,map,ruta,title);
  }catch(e){ cap.textContent=netMsg(e); }
}
let myName='', myToken='', myTemp=false, lastTyped=''; try{ myToken=localStorage.getItem('cafecito-sesion')||''; myName=myToken?(localStorage.getItem('cafecito-nombre')||''):''; lastTyped=localStorage.getItem('cafecito-nombre')||''; }catch(e){}
function setSession(tok,nombre,temp){ myToken=tok||''; myName=myToken?String(nombre||''):''; myTemp=!!temp; try{ if(myToken){ localStorage.setItem('cafecito-sesion',myToken); localStorage.setItem('cafecito-nombre',myName); } else localStorage.removeItem('cafecito-sesion'); }catch(e){} refreshWho(); }
function refreshWho(){ $('whoLine').hidden=!rankingOn; $('whoIn').hidden=!myToken; $('whoAnon').hidden=!!myToken; $('whoName').textContent=myName; }
async function rpcU(fn,args){ return await supa('rpc/'+fn,{method:'POST',body:JSON.stringify(args)}); }
if(myToken) rpcU('sesion_usuario',{p_token:myToken}).then(r=>{ if(r&&r.ok){ setSession(myToken,r.nombre,r.temporal); if(r.temporal) askAuth(null,'temp'); } else setSession('',''); }).catch(()=>{});
let nameNext=null, aMode='in', aSkipOk=false;
function aSetMode(m){ aMode=m; const nw=m==='new', tp=m==='temp';
  $('aTabs').hidden=tp; $('aTabIn').classList.toggle('ghost',m!=='in'); $('aTabNew').classList.toggle('ghost',!nw);
  $('aTitle').textContent=tp?'Crea tu nueva contraseña':nw?'Crea tu usuario':'Entra con tu usuario';
  $('aBrief').textContent=tp?'Entraste con una clave temporal. Elige una contraseña nueva que solo tú sepas.':nw?'Elige un nombre (es el que sale en el ranking) y una contraseña. No se pide correo: guarda bien tu contraseña.':'Para guardar marcas en el ranking necesitas tu usuario y contraseña. La sesión queda iniciada en este navegador hasta que la cierres.';
  $('aNameRow').hidden=tp; $('aPass2Row').hidden=!(nw||tp); $('aPassLbl').textContent=tp?'Contraseña nueva':'Contraseña';
  $('aPass').autocomplete=nw||tp?'new-password':'current-password'; $('nOk').textContent=tp?'Guardar contraseña':nw?'Crear usuario':'Entrar'; $('nMsg').textContent=''; $('aSkipRow').hidden=!aSkipOk||tp; }
function askAuth(next,mode,skip){ nameNext=next||null; aSkipOk=!!skip; $('nName').value=myName||lastTyped; $('aPass').value=''; $('aPass2').value=''; aSetMode(mode||'in'); showScreen('nameAsk'); setTimeout(()=>($('nName').value&&mode!=='new'?$('aPass'):$('nName')).focus(),50); }
function askName(next){ askAuth(next,'in',true); }
$('aTabIn').addEventListener('click',()=>aSetMode('in')); $('aTabNew').addEventListener('click',()=>aSetMode('new'));
$('nOk').addEventListener('click',async()=>{ const n=$('nName').value.trim(), p1=$('aPass').value, p2=$('aPass2').value, msg=t=>$('nMsg').textContent=t;
  if(aMode!=='temp'&&!n){ msg('Escribe tu nombre de usuario.'); $('nName').focus(); return; }
  if(!p1){ msg('Escribe la contraseña.'); $('aPass').focus(); return; }
  if(aMode!=='in'){ if(p1.length<6){ msg('La contraseña debe tener al menos 6 caracteres.'); return; } if(p1!==p2){ msg('Las contraseñas no coinciden.'); $('aPass2').focus(); return; } }
  $('nOk').disabled=true; msg('Un momento…');
  try{ let r;
    if(aMode==='temp'){ r=await rpcU('cambiar_clave',{p_token:myToken,p_nueva:p1}); if(r&&r.ok) setSession(myToken,myName,false); }
    else { r=await rpcU(aMode==='new'?'crear_usuario':'iniciar_sesion',{p_nombre:n,p_clave:p1}); if(r&&r.ok){ lastTyped=r.nombre; setSession(r.token,r.nombre,r.temporal); } }
    $('nOk').disabled=false;
    if(!r||!r.ok){ msg((r&&r.error)||'No se pudo.'); return; }
    if(myTemp){ aSetMode('temp'); $('aPass').value=''; $('aPass2').value=''; $('aPass').focus(); return; }
    toast(aMode==='new'?'¡Usuario creado! Ya puedes guardar marcas.':'Sesión iniciada como '+myName,2.4);
    const go=nameNext; nameNext=null; showScreen(go&&go.screen?go.screen:'menu'); if(go) go(); }
  catch(e){ $('nOk').disabled=false; msg(netMsg(e)); } });
for(const id of ['nName','aPass','aPass2']) $(id).addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') $('nOk').click(); });
$('nBack').addEventListener('click',()=>{ const go=nameNext; nameNext=null; showScreen(go&&go.screen?go.screen:'menu'); });
$('aSkip').addEventListener('click',e=>{ e.preventDefault(); const go=nameNext; nameNext=null; showScreen('menu'); if(go){ go.skip=true; go(); } });
$('whoOut').addEventListener('click',e=>{ e.preventDefault(); const t=myToken; setSession('',''); if(t) rpcU('cerrar_sesion',{p_token:t}).catch(()=>{}); toast('Sesión cerrada',1.6); });
$('whoLogin').addEventListener('click',e=>{ e.preventDefault(); askAuth(null,'in'); });
setTimeout(refreshWho,0);
let lastRun=null, saving=false;
// Cada partida se registra en el servidor al empezar: anota la hora y sortea la cafetera con café.
let curRun={seq:0,id:null,wait:null,err:''};
document.addEventListener('cafe-start',ev=>{
  const d=ev.detail; curRun={seq:d.seq,id:null,wait:null,err:''};
  if(!rankingOn||d.fromEditor) return;
  const r=curRun;
  r.wait=supa('rpc/iniciar_partida',{method:'POST',body:JSON.stringify({p_entorno:ENV,p_mapa:d.m})})
    .then(res=>{ if(res&&res.id){ r.id=res.id; if(engine) engine.setWorking(d.seq,Number(res.cafetera)); } else r.err='No se pudo registrar la partida.'; })
    .catch(e=>{ console.error(e); if(/versión nueva/i.test(e&&e.server||'')){ location.reload(); return; } r.err=e&&e.status>=400&&e.status<500?(e.server||'No se pudo registrar la partida.'):'Sin conexión al empezar: esta partida no se puede guardar.'; });
});
document.addEventListener('cafe-win',ev=>{
  const d=ev.detail; lastMap=d.map||null; showRoute('w',lastMap,d.ruta,'Tu recorrido');
  lastRun={m:d.m,t:Math.round(d.t*100)/100,s:d.s,st:d.st,lb:d.lb,seq:d.seq,ruta:d.ruta,saved:false};
  const box=$('saveBox'); box.hidden=!rankingOn||d.fromEditor||d.ghost; if(box.hidden) return;
  $('wSave').disabled=false; $('wTopBox').hidden=true; $('wSave').hidden=!!myToken&&!myTemp; $('wSave').textContent=myToken?'Guardar en el ranking':'Entrar y guardar mi marca';
  if(lastRun.t<Math.max(8,lastRun.lb*0.97)){ $('wMsg').textContent='Ese tiempo es más rápido de lo que permite el mapa, así que no se puede guardar.'; $('wSave').disabled=true; $('wSave').hidden=true; return; }
  if(myToken&&!myTemp){ $('wMsg').textContent=`Guardando como ${myName}…`; setTimeout(()=>$('wSave').click(),0); }
  else $('wMsg').textContent='Inicia sesión para guardar tu marca en el ranking.';
});
$('wSave').addEventListener('click',async()=>{
  if(!lastRun||lastRun.saved||saving) return;
  if(!myToken||myTemp){ const go=()=>{ if(myToken&&!myTemp) $('wSave').click(); }; go.screen='win'; askAuth(go,myTemp?'temp':'in'); return; }
  const n=myName;
  saving=true; $('wSave').disabled=true; $('wMsg').textContent='Guardando…';
  try{
    const r=curRun; if(r.seq!==lastRun.seq) throw Object.assign(new Error('partida'),{status:400,server:'Esta partida ya no se puede guardar.'});
    if(!r.id&&r.wait) await r.wait;
    if(!r.id){ lastRun.saved=true; $('wMsg').textContent=r.err||'Esta partida no quedó registrada, así que no se puede guardar.'; saving=false; return; }
    const res=await supa('rpc/guardar_puntaje_sesion',{method:'POST',body:JSON.stringify({p_partida:r.id,p_token:myToken,p_tiempo:lastRun.t,p_visto:lastRun.s,p_estrellas:lastRun.st,p_ruta:lastRun.ruta})});
    if(!res||res.ok!==true){ const msg=(res&&res.error)||'El ranking rechazó el puntaje.';
      if(res&&res.reintentar){ const lr=lastRun; $('wMsg').textContent='Guardaste otra marca hace poco: se guarda sola en unos segundos…'; saving=false; setTimeout(()=>{ if(lastRun===lr&&!lr.saved){ $('wSave').disabled=false; $('wSave').click(); } },10500); return; }
      $('wMsg').textContent=msg; if(res&&res.sesion){ setSession('',''); $('wSave').textContent='Entrar y guardar mi marca'; $('wSave').hidden=false; $('wSave').disabled=false; } else lastRun.saved=true; saving=false; return; }
    lastRun.saved=true;
    if(String(lastRun.m).startsWith(PRACT_PFX)){ $('wMsg').textContent='Práctica guardada. Las prácticas no entran al ranking.'; saving=false; return; }
    const list=await bestList(lastRun.m); const pos=list.findIndex(r=>String(r.nombre).trim().toLowerCase()===n.toLowerCase())+1;
    const mine=list[pos-1]; const improved=mine&&Math.abs(Number(mine.tiempo)-lastRun.t)<0.011;
    $('wMsg').textContent=improved?`¡Guardado! Quedaste en el lugar ${pos} de ${list.length}.`:`Guardado. Tu mejor marca sigue siendo ${fmt2(Number(mine?mine.tiempo:lastRun.t))} (lugar ${pos}).`;
    const top=list.slice(0,10).map((r,i)=>Object.assign({pos:i+1},r)); if(pos>10&&mine) top.push(Object.assign({pos},mine));
    fillRows($('wTop'),top,{n,t:Number(mine?mine.tiempo:lastRun.t)},true,r=>showRemoteRoute(r,lastRun.m,'w')); $('wTopBox').hidden=false;
  }catch(e){ $('wMsg').textContent=netMsg(e); $('wSave').hidden=false; $('wSave').disabled=false; }
  saving=false;
});
const RK={past:false,mapa:'',fecha:'',dias:[]};
async function loadShame(mapa){ const box=$('shameBox'), ul=$('shameList');
  try{ if(!mapa){ box.hidden=true; return; } // cada día tiene su propio muro
    const rows=await supa('tramposos?select=nombre,mapa,tiempo,motivo,creado&mapa=eq.'+encodeURIComponent(mapa)+'&order=creado.desc&limit=30')||[]; ul.textContent=''; box.hidden=!rows.length;
    for(const r of rows){ const li=document.createElement('li'), poo=document.createElement('span'), t=document.createElement('div'), b=document.createElement('b'), sm=document.createElement('small');
      poo.className='poo'; poo.textContent='💩'; b.textContent=String(r.nombre); const donde=String(r.mapa).startsWith(DAILY_PFX)?'Daily del '+new Date(r.mapa.slice(DAILY_PFX.length)+'T12:00').toLocaleDateString('es-CL',{day:'numeric',month:'short'}):String(r.mapa);
      sm.textContent=' · '+donde+(r.tiempo!=null?' · '+fmt2(Number(r.tiempo)):'')+' — '+String(r.motivo); t.append(b,sm); li.append(poo,t); ul.appendChild(li); } }catch(e){ box.hidden=true; } }
async function loadRank(){
  const m=PAGE==='daily'?RK.mapa:$('rMap').value; loadShame(m); if(!m){ $('rBody').textContent=''; $('rMsg').textContent='Hoy no hay daily programado.'; return; } $('rMsg').textContent='Cargando…'; $('rBody').textContent='';
  try{ const isD=PAGE==='daily'&&(m.startsWith(DAILY_PFX)||(RK.past&&RK.fecha)); const list=isD?await dailyList(m.startsWith(DAILY_PFX)?m.slice(DAILY_PFX.length):RK.fecha):await bestList(m); fillRows($('rBody'),isD?list:list.slice(0,10),myName?{n:myName,t:-1}:null,true,r=>showRemoteRoute(r,m,'r')); $('rRouteBox').hidden=true;
    if(myName){ const pos=list.findIndex(r=>String(r.nombre).trim().toLowerCase()===myName.toLowerCase())+1; [...$('rBody').children].forEach((tr,i)=>{ if(i===pos-1) tr.classList.add('me'); }); }
    $('rMsg').textContent=list.length?`${list.length} jugador${list.length===1?'':'es'} en este mapa.`:'Todavía nadie se anota en este mapa. ¡Sé el primero!'; }
  catch(e){ $('rMsg').textContent=netMsg(e); }
}
if(rankingOn){
  $('rankBtn').hidden=false;
  $('rankBtn').addEventListener('click',()=>{
    if(PAGE==='daily'){
      if(appState.menuPick==='practica'&&appState.pract){ const d=appState.pdias.find(x=>x.fecha===appState.pract.fecha); if(d){ fillPastSel(appState.pdias,d.fecha); RK.past=true; RK.fecha=d.fecha; RK.mapa=d.mapa; $('rTabs').hidden=false; RKV.semanas=null; showScreen('rank'); loadEstado().then(()=>rkTab('hoy')); return; } }
      $('rTabs').hidden=false; RKV.semanas=null; RK.past=false; RK.mapa=dailyOk()?appState.daily.name:''; showScreen('rank'); loadEstado().then(()=>{ rkTab('hoy'); if(!dailyOk()) $('rPast').click(); }); return; }
    const sel=$('rMap'), names=[...new Set([...Object.values(BUILTIN).map(b=>b.name),...sortedDocs().map(([,d])=>d.name)])];
    sel.textContent=''; for(const n of names){ const o=document.createElement('option'); o.value=n; o.textContent=n; sel.appendChild(o); }
    const cur=mapById(appState.menuPick); if(cur&&names.includes(cur.name)) sel.value=cur.name; showScreen('rank'); loadRank(); });
  // daily: ranking de hoy y, con un botón, el de días anteriores
  const fechaLarga=f=>new Date(f+'T12:00').toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'});
  function fillPastSel(dias,fecha){ RK.dias=dias; const sel=$('rPastSel'); sel.textContent=''; dias.forEach((d,i)=>{ const o=document.createElement('option'); o.value=String(i); o.textContent=fechaLarga(d.fecha); sel.appendChild(o); }); const k=dias.findIndex(d=>d.fecha===fecha); if(k>=0) sel.value=String(k); $('rPastTxt').textContent=fechaLarga(fecha); }
  $('rPastCal').addEventListener('click',()=>{ const cur=RK.fecha; deps.editor.openPlayCal(RK.dias,f=>{ const k=RK.dias.findIndex(d=>d.fecha===f); if(k<0) return; $('rPastSel').value=String(k); $('rPastTxt').textContent=fechaLarga(f); $('rPastSel').dispatchEvent(new Event('change')); }, 'Elige el día cuyo ranking quieres ver. Los días en verde tienen daily.', cur); });
  function dailyRankUI(){ $('rMapRow').hidden=true; $('rPastRow').hidden=false; $('rPastPick').hidden=!RK.past; $('rPast').textContent=RK.past?'← Volver a hoy':'Ver días anteriores'; $('rPast').hidden=RK.past&&!dailyOk();
    $('rTitle').textContent=RK.past?'Ranking del '+fechaLarga(RK.fecha||''):'Ranking de hoy';
    const h=ESTADO&&ESTADO.horario, cierre=!RK.past&&h?` Se puede jugar hasta las ${h.cierra_txt}; los recorridos de los demás se ven al cierre.`:'';
    $('rBrief').textContent=(RK.past?'Ranking de ese día con los puntos que repartió.':'Ranking del daily de hoy con los puntos que lleva cada uno.')+' Cuenta solo el mejor de cada persona. Toca una fila para ver su recorrido.'+cierre; }
  // cuenta regresiva al cierre del daily (pestaña Hoy)
  let rCountT=0;
  function rCountTick(){ const el=$('rCount'), h=ESTADO&&ESTADO.horario, on=$('rank').classList.contains('show')&&RKV.t==='hoy'&&!RK.past&&!!h;
    if(!on){ el.hidden=true; clearInterval(rCountT); rCountT=0; return; }
    const now=Date.now()+appState.relojOff, ab=Date.parse(h.abre), ci=Date.parse(h.cierra), hms=ms=>{ const t=Math.max(0,Math.floor(ms/1000)), H=Math.floor(t/3600), M=Math.floor(t%3600/60), S=t%60; return (H?H+'h ':'')+String(M).padStart(H?2:1,'0')+'m '+String(S).padStart(2,'0')+'s'; };
    el.hidden=false; el.textContent=''; el.classList.toggle('off',now>=ci);
    if(now<ab){ el.append('⏳ Abre en '); const b=document.createElement('b'); b.textContent=hms(ab-now); el.append(b,` (a las ${h.abre_txt})`); }
    else if(now<ci){ el.append('⏳ Los resultados se cierran en '); const b=document.createElement('b'); b.textContent=hms(ci-now); el.append(b,` (a las ${h.cierra_txt})`); }
    else { el.append(`🔒 Resultados cerrados a las ${h.cierra_txt}. Ya se pueden ver todos los recorridos.`); clearInterval(rCountT); rCountT=0; } }
  function rCountStart(){ clearInterval(rCountT); rCountT=setInterval(rCountTick,1000); rCountTick(); }
  // pestañas Hoy / Semana / Salón de la Fama
  const RKV={t:'hoy',semanas:null};
  function rkTab(t){ RKV.t=t; for(const b of $('rTabs').children) b.classList.toggle('on',b.dataset.t===t);
    const hoy=t==='hoy'; for(const id of ['rPastRow']) $(id).hidden=!hoy; $('rBody').closest('.rscroll').hidden=!hoy; $('rWeek').hidden=t!=='semana'; $('rFame').hidden=t!=='salon'; $('rRouteBox').hidden=true; $('shameBox').hidden=!hoy||$('shameBox').hidden;
    rCountStart(); if(hoy){ dailyRankUI(); loadRank(); } else if(t==='semana') loadWeek(); else loadFame(); }
  for(const b of $('rTabs').children) b.addEventListener('click',()=>{ if(b.dataset.t==='hoy'&&RKV.t==='hoy'&&RK.past&&dailyOk()){ RK.past=false; RK.mapa=appState.daily.name; } rkTab(b.dataset.t); });
  const semTxt=l=>{ const a=new Date(l+'T12:00'), b=new Date(a); b.setDate(a.getDate()+4); const f=d=>d.toLocaleDateString('es-CL',{day:'numeric',month:'short'}); return `${f(a)} al ${f(b)}`; };
  async function loadWeek(lunes){ $('rTitle').textContent='Ranking semanal'; $('rMsg').textContent='Cargando…'; $('rWeekBody').textContent='';
    try{ if(!RKV.semanas){ const ant=await supa('rpc/semanas_anteriores',{method:'POST',body:JSON.stringify({p_entorno:ENV})})||[]; const l0=ESTADO&&ESTADO.lunes; RKV.semanas=(l0?[l0]:[]).concat(ant.filter(x=>x!==l0));
        const sel=$('rWeekSel'); sel.textContent=''; RKV.semanas.forEach((l,i)=>{ const o=document.createElement('option'); o.value=l; o.textContent=(i===0&&l===(ESTADO&&ESTADO.lunes)?'Esta semana · ':'')+semTxt(l); sel.appendChild(o); }); }
      const l=lunes||$('rWeekSel').value||null; const w=await supa('rpc/ranking_semana',{method:'POST',body:JSON.stringify(l?{p_entorno:ENV,p_lunes:l}:{p_entorno:ENV})});
      const cierre=w.cierre?new Date(w.cierre).toLocaleString('es-CL',{weekday:'long',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'America/Santiago'}):'';
      $('rBrief').textContent=w.cerrada?`Semana del ${semTxt(w.lunes)} · cerrada.`:`Semana del ${semTxt(w.lunes)} · en curso, cierra el ${cierre}. Los puntos del día se van actualizando con cada marca.`;
      const ab=new Set((w.abiertos||[]).map(Number)); for(const th of $('rWeekBody').closest('table').querySelectorAll('th[data-d]')){ const d=Number(th.dataset.d); th.classList.toggle('prov',ab.has(d)); th.textContent=['','L','M','M','J','V'][d]+(ab.has(d)?' ⏳':''); }
      $('rWeekTot').textContent=ab.size?'Total (preliminar)':'Total';
      const tb=$('rWeekBody'), me=(myName||'').trim().toLowerCase();
      for(const r of w.filas){ const tr=document.createElement('tr'); if(me&&String(r.nombre).trim().toLowerCase()===me) tr.classList.add('me');
        const td=(t,c)=>{ const x=document.createElement('td'); if(c) x.className=c; x.textContent=t; tr.appendChild(x); return x; };
        td(String(r.pos)+(w.cerrada&&r.pos===1?' 👑':''),'n'); td(String(r.nombre));
        for(let d=1;d<=5;d++){ const v=r.dias&&r.dias[String(d)], x=td('','n wk'+(ab.has(d)?' prov':'')); if(v){ const b=document.createElement('b'); b.textContent=String(v.puntos); x.appendChild(b); x.title=`${v.pos}° lugar`+(ab.has(d)?' (preliminar: el día sigue abierto)':''); if(v.bonus>0){ const s=document.createElement('span'); s.className='bon'; s.textContent='★'; x.appendChild(s); } } else x.textContent='–'; }
        td(String(r.total),'n tot'); tb.appendChild(tr); }
      $('rMsg').textContent=w.filas.length?'★ = bonus por quedar en el podio sin ser visto.'+(ab.size?' ⏳ = día en curso: puntos preliminares según el ranking del daily, pueden cambiar hasta el cierre.':''):'Todavía nadie suma puntos esta semana.'; }
    catch(e){ $('rMsg').textContent=netMsg(e); } }
  $('rWeekSel').addEventListener('change',()=>loadWeek($('rWeekSel').value));
  async function loadFame(){ $('rTitle').textContent='Salón de la Fama'; $('rBrief').textContent='Ganadores de cada semana cerrada, ordenados por cuántas semanas han ganado.'; $('rMsg').textContent='Cargando…'; const tb=$('rFameBody'); tb.textContent='';
    try{ const rows=await supa('rpc/salon_fama',{method:'POST',body:JSON.stringify({p_entorno:ENV})})||[];
      for(const r of rows){ const tr=document.createElement('tr'); const td=(t,c)=>{ const x=document.createElement('td'); if(c) x.className=c; x.textContent=t; tr.appendChild(x); return x; };
        td(String(r.pos)+(r.pos===1?' 👑':''),'n'); td(String(r.nombre)); td(String(r.veces),'n'); td(r.semanas.map(x=>semTxt(x.lunes)+' ('+x.total+' pts)').join(' · '),'fw'); tb.appendChild(tr); }
      $('rMsg').textContent=rows.length?'':'Todavía no termina ninguna semana.'; }
    catch(e){ $('rMsg').textContent=netMsg(e); } }
  $('rPast').addEventListener('click',async()=>{
    if(RK.past){ RK.past=false; RK.mapa=dailyOk()?appState.daily.name:''; dailyRankUI(); loadRank(); rCountStart(); return; }
    let dias=[]; try{ dias=await supa('rpc/daily_anteriores',{method:'POST',body:'{}'})||[]; }catch(e){ $('rMsg').textContent=netMsg(e); return; }
    if(!dias.length){ $('rMsg').textContent='Todavía no hay días anteriores.'; return; }
    fillPastSel(dias,dias[0].fecha);
    RK.past=true; RK.fecha=dias[0].fecha; RK.mapa=dias[0].mapa; dailyRankUI(); loadRank(); rCountTick(); });
  $('rPastSel').addEventListener('change',()=>{ setTimeout(rCountTick,0); const d=RK.dias[Number($('rPastSel').value)]; if(!d) return; RK.fecha=d.fecha; RK.mapa=d.mapa; dailyRankUI(); loadRank(); });
  $('rMap').addEventListener('change',loadRank); $('rRefresh').addEventListener('click',()=>{ if(PAGE==='daily'&&RKV.t==='semana') loadWeek($('rWeekSel').value); else if(PAGE==='daily'&&RKV.t==='salon') loadFame(); else loadRank(); }); $('rBack').addEventListener('click',()=>showScreen('menu'));
}

  appState.env = ENV;

  return {
    ENV,
    rankingOn,
    dailyCache,
    loadDaily,
    dailyMenu,
    practiceUI,
    cloudEdit,
    cloudSave,
    supa,
    netMsg,
    fechaCorta,
    askAuth,
    hasToken: () => !!myToken
  };
}
