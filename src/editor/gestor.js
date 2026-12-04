// /gestor daily calendar, schedule configuration, user management, and daily RPCs.
import { $, toast, clone } from "../core/utils.js";
import { BUILTIN, PAGE, sanitizeMap } from "../core/maps.js";
import { gridOf } from "../core/geom.js";
import { appState, hoyCLg, DAILY_PFX } from "../core/store.js";

export function createGestor({ E, ranking, loadIntoEditor, refreshEditorUI, recompute, fit, draw, changed, flushSave }) {
/* ---- gestor del daily (solo dev) ---- */
let DKEY=''; try{ localStorage.removeItem('cafecito-daily-clave'); }catch(e){} // la clave del gestor vive solo en memoria: al cerrar hay que escribirla de nuevo
const DCAL={y:0,m:0,list:new Map(),loaded:false,mode:'edit',allowed:new Set(),onPick:null};
const ymd=(y,m,d)=>`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const hoyCL=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date());
async function dailyRpc(fn,args){ try{ return await ranking.supa('rpc/'+fn,{method:'POST',body:JSON.stringify(Object.assign({p_clave:DKEY},args||{}))}); }
  catch(e){ if(/Clave/i.test(e.server||'')){ DKEY=''; if(PAGE==='gestor') gShow('login'); } throw e; } }
async function dailyLoadList(){ $('dMsg').textContent='Cargando…';
  try{ const rows=await dailyRpc('listar_daily')||[]; DCAL.list=new Map(rows.map(r=>[r.fecha,r.config])); DCAL.loaded=true; $('dKeyRow').hidden=true; $('dMsg').textContent=DCAL.list.size?`${DCAL.list.size} día${DCAL.list.size===1?'':'s'} programado${DCAL.list.size===1?'':'s'}.`:'Todavía no hay días programados.'; }
  catch(e){ DCAL.loaded=false; $('dKeyRow').hidden=false; $('dMsg').textContent=DKEY?ranking.netMsg(e):'Escribe la clave para ver y programar los días.'; }
  renderCal(); }
function renderCal(){ const g=$('dGrid'); g.textContent=''; const {y,m}=DCAL, first=new Date(y,m,1), days=new Date(y,m+1,0).getDate(), off=(first.getDay()+6)%7, hoy=hoyCLg();
  $('dMonth').textContent=first.toLocaleDateString('es-CL',{month:'long',year:'numeric'});
  for(const w of ['lu','ma','mi','ju','vi','sá','do']){ const d=document.createElement('div'); d.className='dw'; d.textContent=w; g.appendChild(d); }
  for(let i=0;i<off;i++) g.appendChild(document.createElement('div'));
  for(let d=1;d<=days;d++){ const f=ymd(y,m,d), b=document.createElement('button'); b.textContent=String(d);
    if(DCAL.mode==='copy'){ const ok=DCAL.list.has(f)&&f!==(E.daily&&E.daily.fecha); if(ok) b.classList.add('on'); if(f===hoy) b.classList.add('today'); if(f<hoy) b.classList.add('past');
      b.title=ok?'Copiar el mapa de este día':'Sin daily programado'; b.disabled=!ok; b.addEventListener('click',()=>{ $('dailyCal').hidden=true; copyDailyFrom(f); }); g.appendChild(b); continue; }
    if(DCAL.mode==='play'){ const ok=DCAL.allowed.has(f); if(ok) b.classList.add('on'); if(f===hoy) b.classList.add('today'); if(f<hoy) b.classList.add('past'); if(DCAL.sel&&f===DCAL.sel) b.classList.add('selday');
      b.title=ok?(DCAL.sel!=null&&DCAL.sel!==''?'Ver este día':'Jugar este día'):f>=hoy?'Todavía no':'Sin daily'; b.disabled=!ok; b.addEventListener('click',()=>{ $('dailyCal').hidden=true; if(DCAL.onPick) DCAL.onPick(f); }); g.appendChild(b); continue; }
    if(DCAL.list.has(f)) b.classList.add('on'); if(f===hoy) b.classList.add('today'); if(f<hoy) b.classList.add('past');
    b.title=DCAL.list.has(f)?'Programado':'Sin programar'; b.disabled=!DCAL.loaded; b.addEventListener('click',()=>enterDaily(f)); g.appendChild(b); } }
// el mismo calendario, para elegir un día anterior y jugarlo como práctica
function openPlayCal(dias,onPick,nota,sel){ DCAL.mode='play'; DCAL.allowed=new Set(dias.map(d=>d.fecha)); DCAL.onPick=onPick; DCAL.sel=sel||'';
  const [y,m]=(sel||(dias[0]?dias[0].fecha:hoyCL())).split('-').map(Number); DCAL.y=y; DCAL.m=m-1;
  $('dNote').textContent=nota||'Elige un día anterior para jugarlo como práctica. Los días en verde tienen daily; la marca se guarda pero no entra al ranking.';
  $('dKeyRow').hidden=true; $('dClose').hidden=false; $('dMsg').textContent=dias.length+(dias.length===1?' día disponible.':' días disponibles.'); $('dailyCal').hidden=false; renderCal(); }
function openDailyCal(){ DCAL.mode='edit'; $('dNote').textContent='Daily de la Etapa 3. Elige un día para programar el plano, el inicio, la cafetera con café y las rutas de los jefes. Los días sin programar usan uno de los programados al azar.'; $('dClose').hidden=!E.daily;
  const [y,m]=hoyCL().split('-').map(Number); if(!DCAL.y){ DCAL.y=y; DCAL.m=m-1; } $('dailyCal').hidden=false; $('dKey').value=''; renderCal(); dailyLoadList(); }
$('eDailyBtn').addEventListener('click',openDailyCal);
$('dClose').addEventListener('click',()=>{ $('dailyCal').hidden=true; });
$('dPrev').addEventListener('click',()=>{ DCAL.m--; if(DCAL.m<0){ DCAL.m=11; DCAL.y--; } renderCal(); });
$('dNext').addEventListener('click',()=>{ DCAL.m++; if(DCAL.m>11){ DCAL.m=0; DCAL.y++; } renderCal(); });
function gShow(w){ $('gHome').hidden=!w; for(const [id,k] of [['gLogin','login'],['gMenu','menu'],['gUsers','users'],['gCfg','cfg'],['gPass','pass']]) $(id).hidden=w!==k; if(w==='login'){ $('gKey').value=''; $('gMsg').textContent=''; setTimeout(()=>$('gKey').focus(),50); } }
$('gKeyOk').addEventListener('click',async()=>{ const k=$('gKey').value.trim(); if(!k) return; $('gMsg').textContent='Revisando…';
  try{ await ranking.supa('rpc/listar_usuarios',{method:'POST',body:JSON.stringify({p_clave:k})}); DKEY=k; gShow('menu'); }catch(e){ $('gMsg').textContent=/Clave/i.test(e.server||'')?'Contraseña incorrecta.':ranking.netMsg(e); } });
$('gKey').addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') $('gKeyOk').click(); });
$('gOut').addEventListener('click',e=>{ e.preventDefault(); DKEY=''; $('dailyCal').hidden=true; gShow('login'); });
$('gGoDaily').addEventListener('click',()=>{ gShow(null); openDailyCal(); });
$('gGoPass').addEventListener('click',()=>{ $('gP1').value=''; $('gP2').value=''; $('gPMsg').textContent=''; gShow('pass'); setTimeout(()=>$('gP1').focus(),50); });
$('gPBack').addEventListener('click',()=>gShow('menu'));
const GPW='abeja agua ancla antena arbol arena avion azul balde banco barco barril bigote bocina bosque bota botella brazo brocha burro cable cactus cafe caja calle cama camello campo canal canoa canto caracol carta casa cebolla cereza cerro chaleco cielo cinta ciruela clavo cobre codo cohete collar cometa conejo copa corcho cuchara cuerda cuervo dedo delfin diente disco dragon ducha duende eco elote enano escalera escoba espejo esquina estrella faro farol fideo flauta foca fogata fresa fuego gallo ganso gato gaviota globo gorro granja grillo guante guitarra hamaca helado hielo hilo hongo hormiga horno hueso humo iglu iman isla jabon jardin jarra jaula jirafa juego kiwi koala ladrillo lago lampara lana lapiz laurel leche lechuga leon libro limon llave lobo loro luna madera maleta mango manzana mapa mar martillo mesa miel mochila molino moneda mono moto muela naranja nariz nido niebla nogal nube nuez ola olivo oreja oro oso oveja paja palmera paloma palta pan panal pantalla papaya papel pastel pato pepino pera perla perro piano pincel pinguino pino pipa pizarra plancha plato pluma polvo poncho pozo puente pulga pulpo queso radio rana raton rayo regla reloj remo rio roca rodilla rosa rueda sal salmon salsa sandia sapo seda semilla sierra silla sobre sol sombra sopa tambor taza techo tela tetera tigre tijera tomate toro torta tortuga tren trigo trompo tubo tuerca tunel uva vaca vela ventana verde viento vino violin volcan yate yeso yogur zapato zorro'.split(' ');
$('gPGen').addEventListener('click',()=>{ const r=new Uint32Array(7); crypto.getRandomValues(r); // se genera en este navegador: no se envía a nadie hasta que aprietas Guardar
  const w=[...r.slice(0,6)].map(x=>GPW[x%GPW.length]); const pw=w.join('-')+'-'+(r[6]%90+10);
  $('gP1').value=pw; $('gP2').value=pw; $('gPShow').textContent=pw; $('gPMsg').textContent='Anótala o guárdala en tu gestor de contraseñas antes de guardar.'; });
for(const id of ['gP1','gP2']) $(id).addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') $('gPOk').click(); });
$('gPOk').addEventListener('click',async()=>{ const n=$('gP1').value, m=$('gP2').value, msg=$('gPMsg');
  if(n.length<16){ msg.textContent='Debe tener al menos 16 caracteres.'; return; } if(n!==m){ msg.textContent='No coinciden.'; return; }
  msg.textContent='Guardando…'; $('gPOk').disabled=true;
  try{ const r=await dailyRpc('cambiar_clave_gestor',{p_nueva:n}); if(r&&r.ok){ DKEY=n; $('gP1').value=''; $('gP2').value=''; $('gPShow').textContent=''; msg.textContent='Listo: la contraseña quedó cambiada.'; } else msg.textContent=(r&&r.error)||'No se pudo cambiar.'; }
  catch(e){ msg.textContent=/Clave/i.test(e.server||'')?'Tu sesión del gestor expiró: entra de nuevo.':ranking.netMsg(e); }
  finally{ $('gPOk').disabled=false; } });
$('dHome').addEventListener('click',()=>{ if(typeof flushSave==='function') flushSave(); $('dailyCal').hidden=true; gShow('menu'); });
$('gUBack').addEventListener('click',()=>gShow('menu'));
// ---- Horarios y puntos
const GDIAS=['Lunes','Martes','Miércoles','Jueves','Viernes'];
async function gCfgLoad(){ $('gCMsg').textContent='Cargando…';
  try{ const r=await ranking.supa('rpc/config_gestor',{method:'POST',body:JSON.stringify({p_clave:DKEY})}); const c=r.config||{}, box=$('gCHor'); box.textContent='';
    GDIAS.forEach((n,i)=>{ const k=String(i+1), h=c.horarios&&c.horarios[k], d=document.createElement('div'); d.className='gd';
      d.innerHTML=`<label><input type="checkbox" data-k="${k}"> ${n}</label><input type="time" data-a="${k}"> a <input type="time" data-c="${k}">`;
      const cb=d.querySelector('input[type=checkbox]'), a=d.querySelector('[data-a]'), z=d.querySelector('[data-c]'); cb.checked=!!h; a.value=h?h[0]:'08:30'; z.value=h?h[1]:'18:30';
      const sync=()=>{ a.disabled=z.disabled=!cb.checked; }; cb.addEventListener('change',sync); sync(); box.appendChild(d); });
    $('gCPts').value=(c.puntos||[]).join(', '); $('gCBonus').value=c.bonus??5; $('gCPart').value=c.participacion??1;
    const tb=$('gEBody'); tb.textContent='';
    for(const e of r.excepciones||[]){ const tr=document.createElement('tr'); const td=t=>{ const x=document.createElement('td'); x.textContent=t; tr.appendChild(x); return x; };
      td(new Date(e.fecha+'T12:00').toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short',year:'numeric'})); td(e.cerrado?'Cerrado':`${e.abre} a ${e.cierra}`); td(e.nota||'');
      const b=document.createElement('button'); b.className='sm ghost'; b.textContent='Quitar'; b.addEventListener('click',async()=>{ try{ await ranking.supa('rpc/borrar_excepcion',{method:'POST',body:JSON.stringify({p_clave:DKEY,p_fecha:e.fecha})}); gCfgLoad(); }catch(err){ $('gCMsg').textContent=ranking.netMsg(err); } }); td('').appendChild(b); tb.appendChild(tr); }
    if(!(r.excepciones||[]).length){ const tr=document.createElement('tr'); const x=document.createElement('td'); x.colSpan=4; x.className='note'; x.textContent='Sin excepciones.'; tr.appendChild(x); tb.appendChild(tr); }
    $('gCMsg').textContent=''; }catch(e){ $('gCMsg').textContent=ranking.netMsg(e); } }
$('gGoCfg').addEventListener('click',()=>{ gShow('cfg'); gCfgLoad(); });
$('gCBack').addEventListener('click',()=>gShow('menu'));
$('gECerr').addEventListener('change',()=>{ $('gEAbre').disabled=$('gECierra').disabled=$('gECerr').checked; });
$('gCSave').addEventListener('click',async()=>{ const horarios={};
  for(const cb of $('gCHor').querySelectorAll('input[type=checkbox]')){ if(!cb.checked) continue; const k=cb.dataset.k, a=$('gCHor').querySelector(`[data-a="${k}"]`).value, z=$('gCHor').querySelector(`[data-c="${k}"]`).value;
    if(!a||!z||a>=z){ $('gCMsg').textContent=`Revisa el horario del ${GDIAS[k-1].toLowerCase()}: la hora de cierre debe ser después de la de apertura.`; return; } horarios[k]=[a,z]; }
  const puntos=$('gCPts').value.split(/[,;\s]+/).filter(Boolean).map(Number); if(!puntos.length||puntos.some(n=>!Number.isFinite(n)||n<0)){ $('gCMsg').textContent='Los puntos deben ser números separados por coma.'; return; }
  $('gCMsg').textContent='Guardando…';
  try{ await ranking.supa('rpc/guardar_config_juego',{method:'POST',body:JSON.stringify({p_clave:DKEY,p_config:{horarios,puntos,bonus:Number($('gCBonus').value)||0,participacion:Number($('gCPart').value)||0}})}); $('gCMsg').textContent='Guardado ✓'; }
  catch(e){ $('gCMsg').textContent=ranking.netMsg(e); } });
$('gEAdd').addEventListener('click',async()=>{ const f=$('gEFecha').value; if(!f){ $('gCMsg').textContent='Elige una fecha para la excepción.'; return; } const cerr=$('gECerr').checked;
  if(!cerr&&$('gEAbre').value>=$('gECierra').value){ $('gCMsg').textContent='La hora de cierre debe ser después de la de apertura.'; return; }
  try{ await ranking.supa('rpc/guardar_excepcion',{method:'POST',body:JSON.stringify({p_clave:DKEY,p_fecha:f,p_cerrado:cerr,p_abre:$('gEAbre').value,p_cierra:$('gECierra').value,p_nota:$('gENota').value.trim()||null})}); $('gENota').value=''; gCfgLoad(); }
  catch(e){ $('gCMsg').textContent=ranking.netMsg(e); } });
for(const id of ['gCPts','gCBonus','gCPart','gENota']) $(id).addEventListener('keydown',e=>e.stopPropagation());
let GU=[];
function gURender(){ const f=$('gUFilter').value.trim().toLowerCase(), tb=$('gUBody'); tb.textContent='';
  const list=GU.filter(u=>!f||String(u.nombre).toLowerCase().includes(f)); $('gUCount').textContent=GU.length+' usuario'+(GU.length===1?'':'s');
  for(const u of list){ const tr=document.createElement('tr'), td=t=>{ const c=document.createElement('td'); if(t instanceof Node) c.append(t); else c.textContent=t; tr.append(c); return c; };
    td(String(u.nombre)); td(new Date(u.creado).toLocaleDateString('es-CL',{day:'numeric',month:'short',year:'numeric'})); td(String(u.marcas));
    const st=td(u.temporal?'Clave temporal':(u.sesiones>0?'Con sesión':'Sin sesión')); if(u.temporal) st.className='tmp';
    const box=document.createElement('div'); box.className='rst'; const inp=document.createElement('input'); inp.placeholder='Clave temporal'; inp.maxLength=40; const b=document.createElement('button'); b.className='sm ghost'; b.textContent='Resetear';
    inp.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') b.click(); });
    b.addEventListener('click',async()=>{ const t=inp.value.trim(); if(t.length<6){ $('gUMsg').textContent='La clave temporal debe tener al menos 6 caracteres.'; inp.focus(); return; }
      try{ const r=await dailyRpc('resetear_clave',{p_nombre:u.nombre,p_temporal:t}); $('gUMsg').textContent=r&&r.ok?`Listo: ${u.nombre} ahora entra con «${t}» y se le pedirá crear una contraseña nueva.`:(r&&r.error)||'No se pudo.'; if(r&&r.ok) gULoad(); }catch(e){ $('gUMsg').textContent=ranking.netMsg(e); } });
    box.append(inp,b); td(box); tb.append(tr); }
  if(!list.length){ const tr=document.createElement('tr'), c=document.createElement('td'); c.colSpan=5; c.textContent=GU.length?'Nadie coincide con la búsqueda.':'Todavía no hay usuarios.'; tr.append(c); tb.append(tr); } }
async function gULoad(){ try{ GU=await dailyRpc('listar_usuarios')||[]; gURender(); }catch(e){ $('gUMsg').textContent=ranking.netMsg(e); } }
$('gUFilter').addEventListener('input',gURender); $('gUFilter').addEventListener('keydown',e=>e.stopPropagation());
$('gGoUsers').addEventListener('click',()=>{ gShow('users'); $('gUMsg').textContent='Para resetear: escribe una clave temporal y dísela a la persona. Al entrar se le pide crear una nueva.'; gULoad(); });
$('dKeyOk').addEventListener('click',()=>{ DKEY=$('dKey').value.trim(); dailyLoadList(); });
$('dKey').addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') $('dKeyOk').click(); });
function cfgMap(cfg){ if(cfg&&cfg.alias&&BUILTIN[cfg.alias]) return clone(BUILTIN[cfg.alias]); if(cfg&&cfg.map) return sanitizeMap(clone(cfg.map)); const m=clone(BUILTIN.etapa3); if(cfg){ m.start=Object.assign({},m.start,cfg.start||{}); if(Array.isArray(cfg.bosses)) m.bosses=clone(cfg.bosses); } return m; }
function enterDaily(f){ flushSave(); let cfg=DCAL.list.get(f), from=null;
  if(!cfg){ const prev=[...DCAL.list.keys()].filter(k=>k<f).sort().pop(); if(prev){ from=prev; } }
  const src=cfg||(from?DCAL.list.get(from):null), map=cfgMap(src);
  E.daily={fecha:f,cafetera:src?Math.min(Number(src.cafetera)||0,map.obj.machines.length-1):0,nuevo:!cfg};
  E.id='daily:'+f; E.map=map; E.undo=[]; E.redo=[]; E.sel=null; E.multi=null; E.boss=0; E.fitted=false; E.dailyState='';
  E.meta={name:DAILY_PFX+f,status:'original',notas:'',notaClaude:'',by:'daniel',parent:''};
  $('dailyCal').hidden=true; setTool('sel'); recompute(); refreshEditorUI(); resizeCanvas(); fit(); E.fitted=cw>=10; draw();
  toast(cfg?'Daily del '+f+'. Lo que cambies se guarda solo para ese día.':from?'Día nuevo: parte como copia del '+from+'. Lo que cambies se guarda para el '+f+'.':'Día nuevo: parte como la Etapa 3. Lo que cambies se guarda para el '+f+'.',4); }
function saveDailyNow(){ const d=E.daily; if(!d) return; const map=clone(E.map); map.name=DAILY_PFX+d.fecha; map.obj.desk={x:map.start.x,z:map.start.z,r:map.start.r}; const cfg={map,cafetera:Math.min(d.cafetera,map.obj.machines.length-1),grid:gridOf(map)};
  const say=t=>{ E.dailyState=t; if(E.daily===d) $('eSave').textContent=t; }; say('Guardando el daily…');
  dailyRpc('guardar_daily',{p_fecha:d.fecha,p_config:cfg}).then(()=>{ DCAL.list.set(d.fecha,cfg); d.nuevo=false; delete ranking.dailyCache[d.fecha]; delete ranking.dailyCache.hoy; if(!appState.daily||appState.daily.fecha===d.fecha||d.fecha===hoyCL()){ appState.daily=null; ranking.loadDaily(); } say('Daily guardado'); })
    .catch(e=>{ say(/Clave/i.test(e.server||'')?'Clave incorrecta: abre «Daily» y escríbela de nuevo':'No se pudo guardar el daily: '+ranking.netMsg(e)); }); }
$('eDailyCaf').addEventListener('change',()=>{ if(!E.daily) return; E.daily.cafetera=Number($('eDailyCaf').value)||0; E.dirty=true; flushSave(); draw(); });
function copyDailyFrom(f){ const d=E.daily, src=DCAL.list.get(f); if(!d||!src) return;
  const s0=JSON.stringify(E.map); if(E.undo[E.undo.length-1]!==s0){ E.undo.push(s0); if(E.undo.length>120) E.undo.shift(); } E.redo=[];
  const map=cfgMap(src); E.map=map; E.sel=null; E.multi=null; E.boss=0; d.cafetera=Math.min(Number(src.cafetera)||0,map.obj.machines.length-1);
  E.dirty=true; changed(); refreshEditorUI(); fit(); draw(); flushSave();
  toast(`Copiado el mapa del ${ranking.fechaCorta(f)} (plano, inicio, cafetera y jefes). Se guardó para el ${ranking.fechaCorta(d.fecha)}; puedes deshacer con Ctrl+Z.`,5); }
$('eDailyCopy').addEventListener('click',()=>{ if(!E.daily) return; flushSave(); DCAL.mode='copy';
  $('dNote').textContent=`Elige el día cuyo mapa quieres copiar al ${ranking.fechaCorta(E.daily.fecha)}. Se reemplaza el plano, el inicio, la cafetera con café y las rutas de los jefes.`;
  $('dKeyRow').hidden=true; $('dClose').hidden=false; $('dMsg').textContent='Días en verde: programados.'; $('dailyCal').hidden=false; renderCal(); });
$('eDailyOut').addEventListener('click',()=>{ flushSave(); E.daily=null; loadIntoEditor('etapa3'); });

  return { openPlayCal, openDailyCal, gShow, saveDailyNow };
}
