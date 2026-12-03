// 2D canvas map editor and /gestor daily scheduler.
import { $, TAU, D2R, clamp, dirToYaw, r2, VIEW, toast, showScreen, clone } from "./utils.js";
import {
  LOOKS, LOOK_BY, TYPES, OBJ_LABEL, PAGE, EDITOR_ON, BUILTIN, isBuiltin,
  num, lineSnap, isDiag, segDist, cafeLimpio, cafeEsDef, sanitizeMap
} from "./maps.js";
import { rectOf, fpOf, lineRect, layout, R, rayLen, gridOf, validate } from "./geom.js";
import { appState, Store, persist, sortedDocs, newId, hoyCLg, DAILY_PFX, mapById, modal } from "./store.js";
import { SOLID_COL, FLOOR_COL } from "./colors.js";

export function createEditor(deps) {
  const { engine, ranking, fillMapSelect, refreshMenu, showMenu } = deps;
const TOOLS=[
  {g:'Edición',id:'sel',label:'Seleccionar',kind:'select',c:'#ffffff'},{g:'Edición',id:'del',label:'Borrar',kind:'erase',c:'#ff4a3d'},
  {g:'Estructura',id:'muro',label:'Muro',kind:'line',t:'muro',c:'#3f4855'},{g:'Estructura',id:'vidrio',label:'Vidrio',kind:'line',t:'vidrio',c:'#9fd8ff'},
  {g:'Estructura',id:'tabique',label:'Tabique bajo',kind:'line',t:'tabique',c:'#8fa3b8'},{g:'Estructura',id:'ventana',label:'Ventanal',kind:'line',t:'ventana',c:'#7fb6d6'},{g:'Estructura',id:'pilar',label:'Pilar',kind:'point',t:'pilar',c:'#3f4855'},
  {g:'Estructura',id:'baldosa',label:'Piso baldosa',kind:'rect',t:'piso',mat:'baldosa',c:'#e6dfcf'},{g:'Estructura',id:'madera',label:'Piso madera',kind:'rect',t:'piso',mat:'madera',c:'#b5825a'},
  {g:'Estructura',id:'cemento',label:'Piso cemento',kind:'rect',t:'piso',mat:'cemento',c:'#a9a59c'},{g:'Estructura',id:'alfombra',label:'Piso alfombra',kind:'rect',t:'piso',mat:'alfombra',c:'#77716a'},{g:'Estructura',id:'nucleo',label:'Núcleo (pared gruesa)',kind:'rect',t:'nucleo',c:'#3f4855'},
  {g:'Muebles',id:'sofa',label:'Sofá',kind:'rect',t:'sofa',c:'#7a4b2a'},{g:'Muebles',id:'cubiculos',label:'Cubículos',kind:'rect',t:'cubiculos',c:'#8fa3b8'},{g:'Muebles',id:'mesa',label:'Mesa',kind:'rect',t:'mesa',c:'#c9a77a'},
  {g:'Muebles',id:'archivo',label:'Archivador bajo',kind:'rect',t:'archivo',c:'#8fa3b8'},{g:'Muebles',id:'mueble',label:'Mueble alto',kind:'rect',t:'mueble',c:'#3f4855'},
  {g:'Muebles',id:'estante',label:'Estante',kind:'rect',t:'estante',c:'#3f4855'},{g:'Muebles',id:'repisa',label:'Mesa flotante',kind:'rect',t:'repisa',c:'#e8dcc8'},{g:'Muebles',id:'meson',label:'Mesón',kind:'rect',t:'meson',c:'#c9a77a'},
  {g:'Objetos',id:'planta',label:'Planta',kind:'point',t:'planta',c:'#4f9a58'},{g:'Objetos',id:'planta_alta',label:'Planta alta',kind:'point',t:'planta_alta',c:'#3f8a4d'},
  {g:'Objetos',id:'dispensador',label:'Dispensador',kind:'point',t:'dispensador',c:'#8fa3b8'},{g:'Objetos',id:'maquina',label:'Máquina de snacks',kind:'point',t:'maquina',c:'#3f4855'},
  {g:'Objetos',id:'refri',label:'Refri',kind:'point',t:'refri',c:'#3f4855'},{g:'Objetos',id:'fotocopiadora',label:'Fotocopiadora',kind:'point',t:'fotocopiadora',c:'#8fa3b8'},
  {g:'Objetos',id:'impresora',label:'Impresora',kind:'point',t:'impresora',c:'#8fa3b8'},{g:'Objetos',id:'cajas',label:'Cajas',kind:'point',t:'cajas',c:'#8fa3b8'},
  {g:'Objetos',id:'tele',label:'Tele',kind:'point',t:'tele',c:'#5aa7d8'},{g:'Objetos',id:'persona',label:'Persona sentada',kind:'point',t:'persona',c:'#d98e5f'},{g:'Objetos',id:'npc',label:'NPC',kind:'point',t:'npc',c:'#e8a05c'},{g:'Objetos',id:'aseo',label:'Asistente de aseo',kind:'point',t:'aseo',c:'#2f6fb8'},{g:'Objetos',id:'pelota',label:'Pelota',kind:'point',t:'pelota',c:'#7ccff5'},{g:'Objetos',id:'puerta',label:'Puerta',kind:'point',t:'puerta',c:'#b98a5e'},{g:'Objetos',id:'pizarra',label:'Pizarra',kind:'point',t:'pizarra',c:'#e9edf0'},{g:'Objetos',id:'extintor',label:'Extintor',kind:'point',t:'extintor',c:'#d0312d'},{g:'Objetos',id:'fuego',label:'Fuego',kind:'point',t:'fuego',c:'#ff7a1a'},{g:'Objetos',id:'zona_fuego',label:'Zona de fuego',kind:'rect',t:'zona_fuego',c:'#ff5a1f'},{g:'Objetos',id:'letrero',label:'Letrero',kind:'point',t:'letrero',c:'#2b3442'},
  {g:'Puertas y baño',id:'puerta_real',label:'Puerta (se abre)',kind:'point',t:'puerta_real',c:'#b98a5e'},{g:'Puertas y baño',id:'puerta_vidrio',label:'Puerta de vidrio',kind:'line',t:'puerta_vidrio',c:'#9fd8ff'},{g:'Puertas y baño',id:'salida',label:'Puerta de emergencia',kind:'point',t:'salida',c:'#2e9e5b'},
  {g:'Puertas y baño',id:'wc',label:'WC',kind:'point',t:'wc',c:'#e9eef2'},{g:'Puertas y baño',id:'lavamanos',label:'Lavamanos',kind:'point',t:'lavamanos',c:'#e9eef2'},{g:'Puertas y baño',id:'basurero',label:'Basurero',kind:'point',t:'basurero',c:'#8a929b'},
  {g:'Objetivos',id:'o_start',label:'Inicio y tu escritorio',kind:'obj',key:'start',c:'#5fd3c3'},{g:'Objetivos',id:'o_cap',label:'Cápsula',kind:'obj',key:'capsule',c:'#5fd3c3'},
  {g:'Objetivos',id:'o_mach',label:'Cafetera (agregar)',kind:'obj',key:'machine',c:'#5fd3c3'},
  {g:'Jefes',id:'ruta',label:'Ruta de jefe',kind:'route',c:'#ff7a59'}
];
const TOOL_BY=Object.fromEntries(TOOLS.map(t=>[t.id,t]));
const HINTS={select:'Haz clic para seleccionar y arrastra para mover. Arrastra los puntos blancos para cambiar el tamaño. Arrastra los bordes del mapa para agrandarlo o achicarlo.',erase:'Haz clic en algo para borrarlo.',
  line:'Arrastra para dibujar. Sale recta si vas casi derecho; en cualquier otro ángulo queda diagonal. Deja huecos para las puertas.',rect:'Arrastra para dibujar el rectángulo.',point:'Haz clic para ponerlo. R lo gira.',
  obj:'Haz clic donde quieres este objetivo. Cada clic con Cafetera agrega una nueva. R lo gira.',route:'Clic agrega una parada después de la seleccionada. Arrastra las paradas para moverlas.'};
const E={map:null,id:'original',meta:null,tool:'sel',sel:null,boss:0,view:{s:20,ox:0,oy:0},drag:null,hover:null,undo:[],redo:[],L:null,warns:[],focus:null,space:false,dirty:false,dismissed:new Set(),saveT:0,valT:0,fitted:false};
const ecan=$('ecan'), ectx=ecan.getContext('2d');
let cw=0, ch=0;

(function buildTools(){ const box=$('tools'); let g='', head=null;
  // buscador: filtra las herramientas por nombre (sin importar tildes ni mayúsculas)
  const norm=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const q=document.createElement('input'); q.type='search'; q.id='toolSearch'; q.placeholder='Buscar objeto…'; q.setAttribute('aria-label','Buscar objeto'); q.autocomplete='off'; box.appendChild(q);
  q.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Escape'){ q.value=''; q.dispatchEvent(new Event('input')); q.blur(); }
    if(e.key==='Enter'){ const first=[...box.querySelectorAll('.tool')].find(b=>!b.hidden); if(first){ first.click(); q.blur(); } } });
  q.addEventListener('input',()=>{ const v=norm(q.value.trim()); let curH=null, any=false;
    for(const el of box.children){ if(el===q) continue; if(el.tagName==='H3'){ if(curH) curH.hidden=!any; curH=el; any=false; continue; }
      const ok=!v||norm(el.textContent).includes(v); el.hidden=!ok; if(ok) any=true; }
    if(curH) curH.hidden=!any; });
  for(const t of TOOLS){ if(t.g!==g){ g=t.g; const h=document.createElement('h3'); h.textContent=g; box.appendChild(h); }
    const b=document.createElement('button'); b.className='tool'; b.dataset.grp=t.g; b.dataset.tool=t.id; const i=document.createElement('i'); i.style.background=t.c; b.append(i,document.createTextNode(t.label));
    b.addEventListener('click',()=>setTool(t.id)); box.appendChild(b); } })();
function setTool(id){
  E.tool=id; for(const b of document.querySelectorAll('.tool')) b.classList.toggle('on',b.dataset.tool===id); updateHint(); draw(); }

function openEditor(id){
  if(id==='daily') id='etapa3'; // el daily se programa desde la Etapa 3
  if(!EDITOR_ON){ try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){} showScreen('menu'); return; }
  if(engine) engine.suspend(true);
  showScreen(null); document.body.classList.add('editing'); document.body.classList.remove('playing');
  if(!E.map||(id&&id!==E.id)) loadIntoEditor(id&&mapById(id)?id:(E.id||'original'));
  setTool(E.tool); resizeCanvas(); if(!E.fitted){ fit(); E.fitted=cw>=10; } refreshEditorUI(); draw();
}
function closeEditor(){ flushSave(); showMenu(); }
$('eBack').addEventListener('click',()=>{ if(PAGE==='gestor'){ flushSave(); openDailyCal(); return; } try{ history.replaceState(null,'','#'); }catch(e){} closeEditor(); });
function loadIntoEditor(id){
  const m=mapById(id)||mapById('original'); id=mapById(id)?id:'original';
  E.daily=null; E.id=id; E.map=clone(m.map); E.undo=[]; E.redo=[]; E.sel=null; E.multi=null; E.boss=0; E.fitted=false;
  E.meta=m.doc?{name:m.doc.name,status:m.doc.status,notas:m.doc.notas,notaClaude:m.doc.notaClaude,by:m.doc.by,parent:m.doc.parent}:{name:m.name,status:'original',notas:'',notaClaude:'',by:'daniel',parent:''};
  recompute(); refreshEditorUI(); if(document.body.classList.contains('editing')){ resizeCanvas(); fit(); E.fitted=cw>=10; draw(); }
}
function refreshEditorUI(){
  fillMapSelect($('eMap'),E.id,true);
  $('eName').value=E.meta.name; $('eName').disabled=isBuiltin(E.id);
  const st=$('eStatus'); st.className='badge'+(E.meta.status==='afinado'?' afinado':E.meta.status==='para-afinar'?' para':'');
  st.textContent=isBuiltin(E.id)?(ranking.cloudEdit()?(ranking.ENV==='prod'?'Oficial · prod':'Oficial · dev'):'Original'):E.meta.status==='afinado'?'Afinado por Claude':E.meta.status==='para-afinar'?'Para afinar':'Borrador';
  $('eNotes').value=E.meta.notas||''; $('claudeNote').hidden=!E.meta.notaClaude; $('claudeNoteText').textContent=E.meta.notaClaude||'';
  $('eW').value=E.map.size.w; $('eD').value=E.map.size.d; cafeUI();
  $('ePlay').disabled=!engine; if(!engine) $('ePlay').title='El juego 3D no está disponible en este navegador';
  $('eUndo').disabled=!E.undo.length; $('eRedo').disabled=!E.redo.length;
  if(isBuiltin(E.id)) $('eSave').textContent=ranking.cloudEdit()?(E.cloudState||'Etapa oficial de '+ranking.ENV+' · se guarda en la nube'):'Al editar se crea tu copia';
  $('eDailyBtn').hidden=PAGE!=='gestor'; $('eDailyBtn').textContent='Calendario'; $('eDailyCtl').hidden=!E.daily; $('eDailyOut').hidden=PAGE==='gestor';
  if(E.daily){ $('eName').value=DAILY_PFX+E.daily.fecha; $('eName').disabled=true; st.className='badge afinado'; st.textContent='Daily';
    const sel=$('eDailyCaf'); sel.textContent=''; E.map.obj.machines.forEach((q,i)=>{ const o=document.createElement('option'); o.value=i; o.textContent=String(i+1); sel.appendChild(o); }); sel.value=String(E.daily.cafetera);
    $('eSave').textContent=E.dailyState||(E.daily.nuevo?'Día sin programar: se guarda al primer cambio':'Daily · se guarda solo'); }
  updateBanner(); buildPanel();
}
function updateBanner(){
  const kids=sortedDocs().filter(([id,d])=>d.by==='claude'&&d.parent===E.id&&!E.dismissed.has(id));
  const b=$('eBanner'); if(!kids.length){ b.hidden=true; return; }
  const [id,d]=kids[0]; b.hidden=false; $('eBannerText').textContent=`Claude dejó una versión afinada de este mapa: «${d.name}».`;
  $('eBannerBtn').onclick=()=>{ flushSave(); loadIntoEditor(id); };
}
Store.listeners.add(()=>{ refreshMenu(); if(document.body.classList.contains('editing')){ fillMapSelect($('eMap'),E.id,true); updateBanner(); } });
$('eMap').addEventListener('change',()=>{ flushSave(); loadIntoEditor($('eMap').value); });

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
function recompute(){ E.L=layout(E.map); clearTimeout(E.valT); E.valT=setTimeout(runValidate,250); }
function runValidate(){ try{ E.warns=validate(E.map,E.L); }catch(e){ console.error(e); E.warns=[]; } renderWarns(); draw(); }
function renderWarns(){
  const ul=$('warns'); ul.textContent='';
  const col={err:'#ff4a3d',warn:'#ffb03a',info:'#8fb7ff'};
  if(!E.warns.length){ const li=document.createElement('li'); const i=document.createElement('i'); i.style.background='#7fd48a'; li.append(i,document.createTextNode('Todo cuadra. Igual pruébalo en 3D.')); li.style.cursor='default'; ul.appendChild(li); return; }
  for(const w of E.warns){ const li=document.createElement('li'); const i=document.createElement('i'); i.style.background=col[w.lv]||col.info; li.append(i,document.createTextNode(w.msg));
    li.addEventListener('click',()=>{ if(w.x===undefined) return; E.focus={x:w.x,z:w.z,t:performance.now()}; E.view.ox=cw/2-w.x*E.view.s; E.view.oy=ch/2-w.z*E.view.s; draw(); }); ul.appendChild(li); }
}

/* cambios, deshacer y guardado */
function snapshot(){
  if(isBuiltin(E.id)&&ranking.cloudEdit()&&!E.cloudToast){ E.cloudToast=true; toast('Estás editando la etapa oficial de '+ranking.ENV+': los cambios se guardan en la nube de '+ranking.ENV+'.',3.2); }
  if(isBuiltin(E.id)&&!ranking.cloudEdit()){ // primera edición: crear copia
    const base=BUILTIN[E.id].name.split(' · ')[0].toLowerCase(); E.id=newId(); E.meta={name:'Mi versión de la '+base,status:'borrador',notas:'',notaClaude:'',by:'daniel',parent:''}; E.map.name=E.meta.name;
    toast('Creé una copia tuya para editar. El original queda intacto.',3.2);
    setTimeout(()=>{ E.dirty=true; flushSave(); refreshEditorUI(); },0);
  }
  const s=JSON.stringify(E.map); if(E.undo[E.undo.length-1]!==s){ E.undo.push(s); if(E.undo.length>120) E.undo.shift(); } E.redo=[];
  $('eUndo').disabled=false; $('eRedo').disabled=true;
}
/* el área de construcción crece sola para contener todo lo que se dibuje fuera del borde */
function contentBox(m){ let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity; const add=(x,z,r)=>{ x0=Math.min(x0,x-r); x1=Math.max(x1,x+r); z0=Math.min(z0,z-r); z1=Math.max(z1,z+r); };
  for(const it of m.items){ const T=TYPES[it.t]; if(!T) continue;
    if(T.kind==='line'){ add(it.x0,it.z0,0); add(it.x1,it.z1,0); }
    else if(T.kind==='rect'){ add(it.x0,it.z0,0); add(it.x1,it.z1,0); }
    else { const [w,d]=fpOf(T.w,T.d,it.r); x0=Math.min(x0,it.x-w/2); x1=Math.max(x1,it.x+w/2); z0=Math.min(z0,it.z-d/2); z1=Math.max(z1,it.z+d/2); } }
  const o=m.obj; add(m.start.x,m.start.z,0.4); if(o.capsule) add(o.capsule.x,o.capsule.z,0.6); o.machines.forEach(q=>add(q.x,q.z,0.7));
  m.bosses.forEach(b=>b.path.forEach(w=>add(w.x,w.z,0.4))); return {x0,x1,z0,z1}; }
function growToFit(){ const m=E.map; if(!m) return false; const W=m.size.w, D=m.size.d, b=contentBox(m), eps=0.01;
  if(b.x0>=-W/2-eps&&b.x1<=W/2+eps&&b.z0>=-D/2-eps&&b.z1<=D/2+eps) return false;
  // borde nuevo: unión del área actual y el contenido, en metros enteros y medidas pares
  let nx0=Math.floor(Math.min(-W/2,b.x0)), nx1=Math.ceil(Math.max(W/2,b.x1)), nz0=Math.floor(Math.min(-D/2,b.z0)), nz1=Math.ceil(Math.max(D/2,b.z1));
  if((nx1-nx0)%2) { if(b.x0<-W/2) nx0--; else nx1++; } if((nz1-nz0)%2) { if(b.z0<-D/2) nz0--; else nz1++; }
  if(nx1-nx0>60||nz1-nz0>60){ toast('El mapa ya está en su tamaño máximo (60 m): no puede crecer más.'); return false; }
  applyBounds(nx0,nx1,nz0,nz1);
  toast(`El área creció a ${m.size.w} × ${m.size.d} m para que entre todo.`); return true; }
function applyBounds(nx0,nx1,nz0,nz1){ const m=E.map;
  const cx=(nx0+nx1)/2, cz=(nz0+nz1)/2, sx=v=>r2(v-cx), sz=v=>r2(v-cz);
  for(const it of m.items){ if('x0' in it){ it.x0=sx(it.x0); it.x1=sx(it.x1); it.z0=sz(it.z0); it.z1=sz(it.z1); } else { it.x=sx(it.x); it.z=sz(it.z); } }
  const mv=q=>{ if(q){ q.x=sx(q.x); q.z=sz(q.z); } }; mv(m.start); mv(m.obj.capsule); m.obj.machines.forEach(mv); mv(m.obj.desk); m.bosses.forEach(bb=>bb.path.forEach(mv));
  m.size={w:nx1-nx0,d:nz1-nz0}; E.view.ox+=cx*E.view.s; E.view.oy+=cz*E.view.s; $('eW').value=m.size.w; $('eD').value=m.size.d; }
/* bordes del mapa arrastrables */
function borderHit(p){ if(!E.map) return null; const W=E.map.size.w, D=E.map.size.d, tol=Math.max(0.3,7/E.view.s);
  const inX=p.x>-W/2-tol&&p.x<W/2+tol, inZ=p.z>-D/2-tol&&p.z<D/2+tol;
  if(inZ&&Math.abs(p.x+W/2)<tol) return 'l'; if(inZ&&Math.abs(p.x-W/2)<tol) return 'r';
  if(inX&&Math.abs(p.z+D/2)<tol) return 't'; if(inX&&Math.abs(p.z-D/2)<tol) return 'b'; return null; }
function borderLimits(side){ const m=E.map, W=m.size.w, D=m.size.d, b=contentBox(m), x0=-W/2, x1=W/2, z0=-D/2, z1=D/2;
  if(side==='l') return [x1-60, Math.min(Math.floor(b.x0+1e-6), x1-16)]; if(side==='r') return [Math.max(Math.ceil(b.x1-1e-6), x0+16), x0+60];
  if(side==='t') return [z1-60, Math.min(Math.floor(b.z0+1e-6), z1-12)]; return [Math.max(Math.ceil(b.z1-1e-6), z0+12), z0+60]; }
function borderBounds(d){ const W=E.map.size.w, D=E.map.size.d; let x0=-W/2,x1=W/2,z0=-D/2,z1=D/2;
  if(d.side==='l') x0=d.v; if(d.side==='r') x1=d.v; if(d.side==='t') z0=d.v; if(d.side==='b') z1=d.v;
  if((x1-x0)%2){ if(d.side==='l') x0--; else x1++; } if((z1-z0)%2){ if(d.side==='t') z0--; else z1++; } return [x0,x1,z0,z1]; }
function changed(panel){ recompute(); scheduleSave(); if(panel!==false) buildPanel(); $('eUndo').disabled=!E.undo.length; $('eRedo').disabled=!E.redo.length; draw(); }
function scheduleSave(){ E.dirty=true; if(E.meta.status==='afinado'&&E.meta.by==='claude'){ E.meta.by='daniel'; } $('eSave').textContent='Cambios sin guardar…'; clearTimeout(E.saveT); E.saveT=setTimeout(flushSave,900); }
function flushSave(){
  clearTimeout(E.saveT); if(!E.dirty) return;
  if(E.daily){ E.dirty=false; saveDailyNow(); return; }
  if(isBuiltin(E.id)){ if(!ranking.cloudEdit()) return; E.dirty=false; ranking.cloudSave(E.id,clone(E.map)); return; }
  E.dirty=false;
  E.map.name=E.meta.name;
  const doc={name:E.meta.name,status:E.meta.status==='original'?'borrador':E.meta.status,notas:E.meta.notas||'',notaClaude:E.meta.notaClaude||'',by:E.meta.by||'daniel',parent:E.meta.parent||'',updated:new Date().toISOString(),map:clone(E.map)};
  persist(E.id,doc,s=>{ $('eSave').textContent=s; });
}
function undo(){ if(!E.undo.length) return; E.redo.push(JSON.stringify(E.map)); E.map=JSON.parse(E.undo.pop()); E.sel=null; E.multi=null; clampBoss(); changed(); refreshEditorUI(); }
function redo(){ if(!E.redo.length) return; E.undo.push(JSON.stringify(E.map)); E.map=JSON.parse(E.redo.pop()); E.sel=null; E.multi=null; clampBoss(); changed(); refreshEditorUI(); }
function clampBoss(){ E.boss=clamp(E.boss,0,Math.max(0,E.map.bosses.length-1)); }
$('eUndo').addEventListener('click',undo); $('eRedo').addEventListener('click',redo);
$('eName').addEventListener('input',()=>{ if(isBuiltin(E.id)) return; E.meta.name=$('eName').value.slice(0,40)||'Sin nombre'; scheduleSave(); });
$('eName').addEventListener('change',()=>{ flushSave(); fillMapSelect($('eMap'),E.id,true); });
$('eNotes').addEventListener('input',()=>{ if(isBuiltin(E.id)){ snapshot(); } E.meta.notas=$('eNotes').value.slice(0,1200); scheduleSave(); });
const CAFE_UI={eCafeT:'tiempo',eCafeB:'bono',eCafeM:'max',eCafeZ:'zona',eCafeG:'giro',eCafeS:'pausa',eCafeI:'primero'};
function cafeUI(){ const c=cafeLimpio(E.map.obj.cafe); for(const [id,k] of Object.entries(CAFE_UI)){ $(id).value=c[k]; if(id!=='eCafeT') $(id).disabled=!c.pulsos; } $('eCafeP').checked=c.pulsos;
  // cuándo aparece cada pulso y cuántos alcanzan a salir si aciertas todos (cada acierto acorta el café)
  let info=''; if(c.pulsos){ const per=c.giro+c.pausa, ts=[]; let fin=c.tiempo, n=0; for(let k=0;k<c.max;k++){ const t0=c.primero+k*per; if(t0>=fin-0.05) break; ts.push(t0.toFixed(2).replace('.',',')); n++; fin-=c.bono; }
    info='Pulsos a los '+(ts.join(' · ')||'—')+' s. Acertando todo salen '+n+' de '+c.max+': el café queda en '+String(Math.round((c.tiempo-n*c.bono)*100)/100).replace('.',',')+' s.'; }
  $('eCafeInfo').textContent=info;
  $('eCafeRes').textContent=fmtSeg(c.tiempo)+' de café · '+(c.pulsos?'minijuego activo (−'+fmtSeg(c.bono)+' × '+c.max+')':'sin minijuego'); }
const fmtSeg=v=>String(Math.round(v*100)/100).replace('.',',')+' s';
$('eCafeOpen').addEventListener('click',()=>{ cafeUI(); $('cafeModal').classList.add('show'); setTimeout(()=>$('eCafeT').focus(),30); });
$('eCafeOk').addEventListener('click',()=>$('cafeModal').classList.remove('show'));
$('cafeModal').addEventListener('click',e=>{ if(e.target.id==='cafeModal') $('cafeModal').classList.remove('show'); });
$('cafeModal').addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Escape') $('cafeModal').classList.remove('show'); });
function cafeSet(){ const c={pulsos:$('eCafeP').checked}; for(const [id,k] of Object.entries(CAFE_UI)) c[k]=Number($(id).value); const l=cafeLimpio(c); snapshot();
  if(cafeEsDef(l)) delete E.map.obj.cafe; else E.map.obj.cafe=l; cafeUI(); changed(); }
for(const id of ['eCafeP',...Object.keys(CAFE_UI)]) $(id).addEventListener('change',cafeSet);
for(const id of Object.keys(CAFE_UI)) $(id).addEventListener('keydown',e=>e.stopPropagation());
for(const [id,k] of [['eW','w'],['eD','d']]) $(id).addEventListener('change',()=>{ const v=Math.round(num($(id).value,E.map.size[k],k==='w'?16:12,60)/2)*2; snapshot(); E.map.size[k]=v; $(id).value=v; changed(); fit(); });
$('eNew').addEventListener('click',()=>{ flushSave(); const id=newId(); const m={v:1,name:'Mapa nuevo',size:{w:28,d:20},start:{x:-11,z:7,r:0},obj:{capsule:{x:-11,z:-7,r:90},machines:[{x:11,z:-7,r:270}],desk:{x:-11,z:5.5,r:180}},items:[],bosses:[]};
  persist(id,{name:'Mapa nuevo',status:'borrador',notas:'',notaClaude:'',by:'daniel',parent:'',updated:new Date().toISOString(),map:m},s=>{ $('eSave').textContent=s; }); loadIntoEditor(id); toast('Mapa en blanco listo. Empieza por los muros.'); });
function exportPayload(){ return JSON.stringify({cafecito:1,id:E.id,name:E.meta.name,notas:E.meta.notas||'',map:E.map}); }
$('eCopy').addEventListener('click',()=>{ flushSave(); const txt=exportPayload();
  const fallback=()=>modal('Copia este código','Selecciónalo todo, cópialo y pégalo en el chat para que lo afine.',txt,null,null);
  try{ if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(()=>toast('Código copiado. Pégalo en el chat.'),fallback); else fallback(); }catch(e){ fallback(); } });
$('eImport').addEventListener('click',()=>{ modal('Importar mapa','Pega aquí el código del mapa (por ejemplo, el que te devuelva Claude).','','Importar',txt=>{
  let o; try{ o=JSON.parse(txt.trim()); }catch(e){ return 'Ese texto no es un código de mapa válido.'; }
  let map; try{ map=sanitizeMap(o&&o.map?o.map:o); }catch(e){ return 'No encontré un mapa dentro del código.'; }
  flushSave(); const id=newId(); const by=o&&o.by==='claude'?'claude':'daniel';
  const name=String((o&&o.name)||map.name||'Mapa importado').slice(0,40);
  persist(id,{name,status:by==='claude'?'afinado':'borrador',notas:String(o&&o.notas||'').slice(0,1200),notaClaude:String(o&&o.notaClaude||'').slice(0,2000),by,parent:String(o&&o.parent||'').slice(0,60),updated:new Date().toISOString(),map},s=>{ $('eSave').textContent=s; });
  loadIntoEditor(id); toast(by==='claude'?'Versión afinada importada.':'Mapa importado.'); return null; }); });
$('ePlay').addEventListener('click',()=>{ if(!engine) return; flushSave(); const id=E.id, name=E.meta.name;
  document.body.classList.remove('editing'); engine.suspend(false);
  engine.start(clone(E.map),id,{name,fromEditor:true,cafetera:E.daily?E.daily.cafetera:undefined,onExit:w=>{ if(w==='editor') openEditor(E.id); else { try{ history.replaceState(null,'','#'); }catch(e){} showMenu(); } }}); });

/* vista */
function resizeCanvas(){ const r=$('eStage').getBoundingClientRect(); cw=Math.max(1,r.width); ch=Math.max(1,r.height); const dpr=Math.min(2,window.devicePixelRatio||1);
  ecan.width=Math.round(cw*dpr); ecan.height=Math.round(ch*dpr); ectx.setTransform(dpr,0,0,dpr,0,0); draw(); }
new ResizeObserver(()=>{ if(document.body.classList.contains('editing')){ resizeCanvas(); if(!E.fitted&&cw>=10){ fit(); E.fitted=true; } } }).observe($('eStage'));
function fit(){ if(!E.map||cw<10) return; const W=E.map.size.w+2, D=E.map.size.d+2; E.view.s=Math.max(4,Math.min((cw-30)/W,(ch-30)/D)); E.view.ox=cw/2; E.view.oy=ch/2; draw(); }
function zoomAt(f,sx,sy){ const v=E.view, wx=(sx-v.ox)/v.s, wz=(sy-v.oy)/v.s; v.s=clamp(v.s*f,4,120); v.ox=sx-wx*v.s; v.oy=sy-wz*v.s; draw(); }
$('zIn').addEventListener('click',()=>zoomAt(1.25,cw/2,ch/2)); $('zOut').addEventListener('click',()=>zoomAt(0.8,cw/2,ch/2)); $('zFit').addEventListener('click',fit);
const toS=(x,z)=>[x*E.view.s+E.view.ox,z*E.view.s+E.view.oy];
function mouseW(e){ const r=ecan.getBoundingClientRect(); const sx=e.clientX-r.left, sy=e.clientY-r.top; return {x:(sx-E.view.ox)/E.view.s,z:(sy-E.view.oy)/E.view.s,sx,sy}; }
let GRID=0.1; try{ GRID=+localStorage.getItem('cafecito-grilla')||0.1; }catch(e){}
const snap=(p,free)=>{ const g=free?0.01:GRID; return {x:r2(Math.round(p.x/g)*g),z:r2(Math.round(p.z/g)*g)}; };
$('eGrid').value=String(GRID); $('eGrid').addEventListener('change',()=>{ GRID=+$('eGrid').value||0.1; try{ localStorage.setItem('cafecito-grilla',String(GRID)); }catch(e){} toast('Grilla de '+String(GRID).replace('.',',')+' m'); });

/* selección */
function itemBounds(it){ const T=TYPES[it.t]; if(T.kind==='line'&&isDiag(it)) return {x0:Math.min(it.x0,it.x1)-0.25,x1:Math.max(it.x0,it.x1)+0.25,z0:Math.min(it.z0,it.z1)-0.25,z1:Math.max(it.z0,it.z1)+0.25};
  if(T.kind==='line'){ const L=lineRect(it); return {x0:L.x0-0.1,x1:L.x1+0.1,z0:L.z0-0.1,z1:L.z1+0.1}; }
  if(T.kind==='rect') return rectOf(it); const [w,d]=fpOf(Math.max(T.w,0.4),Math.max(T.d,0.4),it.r); return {x0:it.x-w/2,x1:it.x+w/2,z0:it.z-d/2,z1:it.z+d/2}; }
function hitTest(p){
  const bo=[E.boss,...E.map.bosses.map((b,i)=>i).filter(i=>i!==E.boss)];
  for(const bi of bo){ const b=E.map.bosses[bi]; if(!b) continue; for(let i=b.path.length-1;i>=0;i--){ const w=b.path[i]; if(Math.hypot(w.x-p.x,w.z-p.z)<Math.max(0.35,9/E.view.s)) return {kind:'wp',b:bi,i}; } }
  const st=E.map.start; if(Math.hypot(st.x-p.x,st.z-p.z)<0.6) return {kind:'obj',key:'start'};
  const ob=E.map.obj; if(ob.capsule&&Math.hypot(ob.capsule.x-p.x,ob.capsule.z-p.z)<0.65) return {kind:'obj',key:'capsule'};
  for(let i=0;i<ob.machines.length;i++){ const o=ob.machines[i]; if(Math.hypot(o.x-p.x,o.z-p.z)<0.65) return {kind:'obj',key:'machine',i}; }
  let best=null, ba=1e9;
  for(let i=E.map.items.length-1;i>=0;i--){ const it=E.map.items[i], T=TYPES[it.t], b=itemBounds(it);
    if(p.x<b.x0||p.x>b.x1||p.z<b.z0||p.z>b.z1) continue;
    if(T.kind==='line'&&isDiag(it)&&segDist(p.x,p.z,it.x0,it.z0,it.x1,it.z1).d>Math.max(0.25,6/E.view.s)) continue;
    const area=T.kind==='point'?0.01:T.kind==='line'?0.02:(it.t==='piso'?1e6:(b.x1-b.x0)*(b.z1-b.z0));
    if(area<ba){ ba=area; best={kind:'item',i}; } }
  return best;
}
function handlesOf(sel){
  if(!sel) return [];
  if(sel.kind==='item'){ const it=E.map.items[sel.i]; if(!it) return []; const T=TYPES[it.t];
    if(T.kind==='line') return [{h:'end0',x:it.x0,z:it.z0},{h:'end1',x:it.x1,z:it.z1}];
    if(T.kind==='rect'){ const r=rectOf(it); return [{h:'c0',x:r.x0,z:r.z0},{h:'c1',x:r.x1,z:r.z0},{h:'c2',x:r.x1,z:r.z1},{h:'c3',x:r.x0,z:r.z1}]; } }
  if(sel.kind==='wp'){ const w=E.map.bosses[sel.b]&&E.map.bosses[sel.b].path[sel.i]; if(!w) return []; const a=w.face*D2R; return [{h:'face',x:w.x+Math.sin(a)*1.6,z:w.z-Math.cos(a)*1.6}]; }
  return [];
}
function hitHandle(p){ for(const h of handlesOf(E.sel)) if(Math.hypot(h.x-p.x,h.z-p.z)<Math.max(0.3,8/E.view.s)) return h; return null; }
function selRef(sel){ if(!sel) return null; if(sel.kind==='item') return E.map.items[sel.i]; if(sel.kind==='obj') return sel.key==='start'?E.map.start:sel.key==='machine'?E.map.obj.machines[sel.i]:E.map.obj[sel.key]; if(sel.kind==='wp'){ const b=E.map.bosses[sel.b]; return b&&b.path[sel.i]; } return null; }
const sameSel=(a,b)=>a&&b&&a.kind===b.kind&&a.i===b.i&&a.key===b.key&&a.b===b.b;
const selList=()=>E.multi||(E.sel?[E.sel]:[]);
const inMulti=h=>selList().some(q=>sameSel(q,h));
function toggleMulti(h){ const L=selList().slice(), k=L.findIndex(q=>sameSel(q,h)); if(k>=0) L.splice(k,1); else L.push(h); E.multi=L.length>1?L:null; E.sel=L[L.length-1]||null; }
function boxSelect(a,b){ const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),z0=Math.min(a.z,b.z),z1=Math.max(a.z,b.z), inP=(x,z)=>x>=x0&&x<=x1&&z>=z0&&z<=z1, out=[];
  E.map.items.forEach((it,i)=>{ if(it.t==='piso') return; const q=itemBounds(it); if(q.x0>=x0&&q.x1<=x1&&q.z0>=z0&&q.z1<=z1) out.push({kind:'item',i}); });
  const ob=E.map.obj; if(ob.capsule&&inP(ob.capsule.x,ob.capsule.z)) out.push({kind:'obj',key:'capsule'}); ob.machines.forEach((q,i)=>{ if(inP(q.x,q.z)) out.push({kind:'obj',key:'machine',i}); });
  if(inP(E.map.start.x,E.map.start.z)) out.push({kind:'obj',key:'start'});
  E.map.bosses.forEach((bb,bi)=>bb.path.forEach((w,i)=>{ if(inP(w.x,w.z)) out.push({kind:'wp',b:bi,i}); }));
  return out; }
function deleteMulti(){ const L=selList().slice().sort((a,b)=>(b.i||0)-(a.i||0)); let any=false; for(const q of L) if(deleteSel(q)) any=true; E.sel=null; E.multi=null; return any; }
function moveSel(dx,dz){ if(E.multi){ for(const q of E.multi) moveOne(q,dx,dz); return; } moveOne(E.sel,dx,dz); }
function moveOne(s,dx,dz){ const o=selRef(s); if(!o) return; if(s.kind==='item'&&'x0' in o){ o.x0=r2(o.x0+dx); o.x1=r2(o.x1+dx); o.z0=r2(o.z0+dz); o.z1=r2(o.z1+dz); } else { o.x=r2(o.x+dx); o.z=r2(o.z+dz); } }
function deleteSel(sel){ sel=sel||E.sel; if(!sel) return false;
  if(sel.kind==='item'){ E.map.items.splice(sel.i,1); }
  else if(sel.kind==='wp'){ const b=E.map.bosses[sel.b]; if(b) b.path.splice(sel.i,1); }
  else if(sel.kind==='obj'&&sel.key==='machine'){ if(E.map.obj.machines.length<2){ toast('Tiene que quedar al menos una cafetera.'); return false; } E.map.obj.machines.splice(sel.i,1); }
  else if(sel.kind==='obj'&&sel.key==='capsule'){ E.map.obj.capsule=null; toast('Sin cápsula: se parte directo a buscar la cafetera.'); }
  else { toast('El inicio y tu escritorio no se borran: muévelos.'); return false; }
  E.sel=null; E.multi=null; return true; }
function rotateSel(dir){ const o=selRef(E.sel); if(!o||E.sel.kind==='wp') return; if(E.sel.kind==='item'&&TYPES[o.t].kind!=='point'){ toast('Ese elemento no se gira: redibújalo.'); return; }
  snapshot(); o.r=((o.r||0)+(dir<0?270:90))%360; E.lastR=o.r; changed(); }

/* ratón */
ecan.addEventListener('contextmenu',e=>e.preventDefault());
ecan.addEventListener('wheel',e=>{ e.preventDefault(); const p=mouseW(e); zoomAt(e.deltaY<0?1.12:1/1.12,p.sx,p.sy); },{passive:false});
ecan.addEventListener('pointerdown',e=>{
  try{ ecan.setPointerCapture(e.pointerId); }catch(err){}
  const p=mouseW(e);
  if(e.button===1||e.button===2||E.space){ E.drag={type:'pan',sx:e.clientX,sy:e.clientY,ox:E.view.ox,oy:E.view.oy}; return; }
  if(e.button!==0) return;
  const tool=TOOL_BY[E.tool];
  if(tool.kind==='select'){
    const h=!E.multi&&hitHandle(p); if(h){ E.drag={type:'handle',h:h.h,snapped:false}; return; }
    const bs=borderHit(p); if(bs){ const W=E.map.size.w, D=E.map.size.d; E.drag={type:'border',side:bs,v:bs==='l'?-W/2:bs==='r'?W/2:bs==='t'?-D/2:D/2}; draw(); return; }
    const hit=hitTest(p);
    if(e.shiftKey||e.ctrlKey||e.metaKey){ if(hit) toggleMulti(hit); buildPanel(); draw(); return; } // Shift/Ctrl + clic: agrega o quita de la selección
    if(hit&&E.multi&&inMulti(hit)){ E.drag={type:'move',last:snap(p,false),snapped:false}; draw(); return; } // arrastrar uno del grupo mueve todo
    E.multi=null; E.sel=hit; buildPanel(); E.drag=hit?{type:'move',last:snap(p,e.shiftKey),snapped:false}:{type:'box',a:p,b:p}; draw(); return;
  }
  if(tool.kind==='erase'){ const hit=hitTest(p); if(hit){ snapshot(); if(deleteSel(hit)) changed(); else E.undo.pop(); } return; }
  if(tool.kind==='line'||tool.kind==='rect'){ const a=snap(p,e.shiftKey); E.drag={type:'create',tool,a,b:a}; draw(); return; }
  if(tool.kind==='point'){ snapshot(); const q=snap(p,e.shiftKey); const it={t:tool.t,x:q.x,z:q.z,r:E.lastR||0}; if(tool.t==='letrero') it.text='COCINA'; E.map.items.push(it); E.sel={kind:'item',i:E.map.items.length-1}; changed(); return; }
  if(tool.kind==='obj'){ const q=snap(p,e.shiftKey), ob=E.map.obj;
    if(tool.key==='machine'){ if(ob.machines.length>=6){ toast('Máximo 6 cafeteras por mapa.'); return; } snapshot(); ob.machines.push({x:q.x,z:q.z,r:E.lastR||0}); E.sel={kind:'obj',key:'machine',i:ob.machines.length-1}; }
    else if(tool.key==='capsule'){ snapshot(); if(!ob.capsule) ob.capsule={x:q.x,z:q.z,r:0}; else { ob.capsule.x=q.x; ob.capsule.z=q.z; } E.sel={kind:'obj',key:'capsule'}; }
    else { snapshot(); const o=tool.key==='start'?E.map.start:ob[tool.key]; o.x=q.x; o.z=q.z; E.sel={kind:'obj',key:tool.key}; }
    E.drag={type:'move',last:q,snapped:true}; changed(); return; }
  if(tool.kind==='route'){
    if(!E.map.bosses.length){ snapshot(); addBoss(); }
    const hit=hitTest(p);
    if(hit&&hit.kind==='wp'){ E.boss=hit.b; E.sel=hit; E.drag={type:'move',last:snap(p,e.shiftKey),snapped:false}; buildPanel(); draw(); return; }
    snapshot(); const b=E.map.bosses[E.boss], q=snap(p,e.shiftKey);
    let at=b.path.length; if(E.sel&&E.sel.kind==='wp'&&E.sel.b===E.boss) at=E.sel.i+1;
    const prev=b.path[at-1]; const face=prev?((Math.round(Math.atan2(q.x-prev.x,-(q.z-prev.z))/D2R/15)*15)%360+360)%360:0;
    b.path.splice(at,0,{x:q.x,z:q.z,w:b.path.length?0:2,face,sweep:30}); E.sel={kind:'wp',b:E.boss,i:at}; E.drag={type:'move',last:q,snapped:true}; changed();
  }
});
ecan.addEventListener('pointermove',e=>{
  const p=mouseW(e); E.hover=p; const d=E.drag;
  if(!d){ const bh=TOOL_BY[E.tool].kind==='select'&&borderHit(p); ecan.style.cursor=bh?(bh==='l'||bh==='r'?'ew-resize':'ns-resize'):''; updateHint(p); draw(); return; }
  if(d.type==='border'){ const [lo,hi]=borderLimits(d.side); d.v=clamp(Math.round(d.side==='l'||d.side==='r'?p.x:p.z),lo,hi); draw(); return; }
  if(d.type==='pan'){ E.view.ox=d.ox+(e.clientX-d.sx); E.view.oy=d.oy+(e.clientY-d.sy); draw(); return; }
  if(d.type==='create'){ d.b=snap(p,e.shiftKey); draw(); updateHint(p); return; }
  if(d.type==='box'){ d.b=p; draw(); return; }
  if(d.type==='move'){ const q=snap(p,e.shiftKey), dx=q.x-d.last.x, dz=q.z-d.last.z; if(dx||dz){ if(!d.snapped){ snapshot(); d.snapped=true; } moveSel(dx,dz); d.last=q; recompute(); scheduleSave(); draw(); } return; }
  if(d.type==='handle'){ const o=selRef(E.sel); if(!o) return; if(!d.snapped){ snapshot(); d.snapped=true; }
    if(d.h==='face'){ let a=Math.atan2(p.x-o.x,-(p.z-o.z))/D2R; a=e.shiftKey?Math.round(a):Math.round(a/15)*15; o.face=((a%360)+360)%360; }
    else { const q=snap(p,e.shiftKey);
      if(d.h==='end0'||d.h==='end1'){ const k=d.h==='end0'?'0':'1', ok=k==='0'?'1':'0', r=lineSnap({x:o['x'+ok],z:o['z'+ok]},q); o['x'+k]=r.x; o['z'+k]=r.z; }
      else { const c=+d.h[1]; if(c===0){o.x0=q.x;o.z0=q.z;} if(c===1){o.x1=q.x;o.z0=q.z;} if(c===2){o.x1=q.x;o.z1=q.z;} if(c===3){o.x0=q.x;o.z1=q.z;} } }
    recompute(); scheduleSave(); draw(); }
});
function endDrag(e){
  const d=E.drag; E.drag=null; if(!d) return;
  if(d.type==='box'){ if(Math.hypot(d.b.x-d.a.x,d.b.z-d.a.z)>0.2){ const L=boxSelect(d.a,d.b); E.multi=L.length>1?L:null; E.sel=L[0]||null; buildPanel(); } draw(); return; }
  if(d.type==='border'){ const [x0,x1,z0,z1]=borderBounds(d), W=E.map.size.w, D=E.map.size.d; if(x0===-W/2&&x1===W/2&&z0===-D/2&&z1===D/2){ draw(); return; }
    snapshot(); applyBounds(x0,x1,z0,z1); toast(`Área del mapa: ${E.map.size.w} × ${E.map.size.d} m`); changed(); return; }
  if(d.type==='create'){ const a=d.a,b=d.b,t=d.tool;
    if(t.kind==='line'){ const q=lineSnap(a,b), L=Math.hypot(q.x-a.x,q.z-a.z);
      if(L>=0.1){ snapshot(); E.map.items.push({t:t.t,x0:a.x,z0:a.z,x1:q.x,z1:q.z}); E.sel={kind:'item',i:E.map.items.length-1}; growToFit(); changed(); } else draw(); }
    else { if(Math.abs(b.x-a.x)>=0.1&&Math.abs(b.z-a.z)>=0.1){ snapshot(); const it={t:t.t,x0:Math.min(a.x,b.x),z0:Math.min(a.z,b.z),x1:Math.max(a.x,b.x),z1:Math.max(a.z,b.z)};
        if(t.mat) it.mat=t.mat; if(t.t==='cubiculos') it.gente=0.25; E.map.items.push(it); E.sel={kind:'item',i:E.map.items.length-1}; growToFit(); changed(); } else draw(); } }
  else if(d.type==='handle'){ const o=selRef(E.sel); if(o&&'x0' in o&&TYPES[o.t].kind==='rect'){ const r=rectOf(o); Object.assign(o,{x0:r.x0,x1:r.x1,z0:r.z0,z1:r.z1}); if(r.w<0.05) o.x1=r2(o.x0+0.05); if(r.d<0.05) o.z1=r2(o.z0+0.05); } growToFit(); changed(); }
  else if(d.type==='move'&&d.snapped) growToFit(); changed();
}
ecan.addEventListener('pointerup',endDrag); ecan.addEventListener('pointercancel',endDrag);
ecan.addEventListener('pointerleave',()=>{ E.hover=null; if(!E.drag) draw(); });
window.addEventListener('keydown',e=>{
  if(!document.body.classList.contains('editing')||$('modal').classList.contains('show')) return;
  const tag=(e.target&&e.target.tagName)||''; if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT') return;
  const mod=e.ctrlKey||e.metaKey;
  if(mod&&e.code==='KeyZ'){ e.preventDefault(); if(e.shiftKey) redo(); else undo(); return; }
  if(mod&&e.code==='KeyY'){ e.preventDefault(); redo(); return; }
  if(e.code==='Delete'||e.code==='Backspace'){ if(E.multi){ e.preventDefault(); snapshot(); if(deleteMulti()) changed(); else E.undo.pop(); buildPanel(); return; } if(E.sel){ e.preventDefault(); snapshot(); if(deleteSel()) changed(); else E.undo.pop(); } return; }
  if(e.code==='KeyR'&&!mod){ if(E.multi){ toast('Para girar, selecciona un solo elemento.'); return; } rotateSel(e.shiftKey?-1:1); return; }
  if(e.code==='Escape'){ E.sel=null; E.multi=null; E.drag=null; setTool('sel'); buildPanel(); draw(); return; } // vuelve altiro a Seleccionar
  if(e.code==='Space'){ E.space=true; e.preventDefault(); return; }
  if(e.code==='KeyV'&&!mod) setTool('sel');
});
window.addEventListener('keyup',e=>{ if(e.code==='Space') E.space=false; });

function updateHint(p){ const t=TOOL_BY[E.tool]; let s=t.label+': '+HINTS[t.kind]; if(p) s=`x ${p.x.toFixed(1)} · z ${p.z.toFixed(1)}   ·   `+s;
  if(E.drag&&E.drag.type==='create'){ const a=E.drag.a,b=E.drag.b; s=`${Math.abs(b.x-a.x).toFixed(1)} × ${Math.abs(b.z-a.z).toFixed(1)} m`; } $('eHint').textContent=s; }

/* panel lateral */
function el(tag,attrs,kids){ const n=document.createElement(tag); if(attrs) for(const k in attrs){ if(k==='text') n.textContent=attrs[k]; else if(k.startsWith('on')) n.addEventListener(k.slice(2),attrs[k]); else n.setAttribute(k,attrs[k]); }
  for(const c of (kids||[])) n.append(c); return n; }
const DIRS=[['N',0],['NE',45],['E',90],['SE',135],['S',180],['SO',225],['O',270],['NO',315]];
const dirName=r=>({0:'norte',90:'este',180:'sur',270:'oeste'})[r]||(r+'°');
function rangeField(label,min,max,step,val,fmtv,onInput){ const out=el('span',{class:'val',text:fmtv(val)}); const inp=el('input',{type:'range',min,max,step,value:val});
  inp.addEventListener('pointerdown',()=>snapshot()); inp.addEventListener('keydown',()=>snapshot());
  inp.addEventListener('input',()=>{ const v=+inp.value; out.textContent=fmtv(v); onInput(v); recompute(); scheduleSave(); draw(); });
  return el('label',{class:'f'},[el('span',{},[label+' ',out]),inp]); }
/* campos numéricos con decimales para posición y medidas */
function numRow(defs){ const row=el('div',{class:'nums'});
  for(const [lab,get,set] of defs){ const inp=el('input',{type:'number',step:'0.1',value:String(r2(get()))});
    inp.addEventListener('focus',()=>snapshot());
    inp.addEventListener('change',()=>{ const v=Number(String(inp.value).replace(',','.')); if(!isFinite(v)){ inp.value=String(r2(get())); return; } set(r2(v)); growToFit(); changed(); });
    inp.addEventListener('keydown',e=>{ if(e.key==='Enter') inp.blur(); });
    row.append(el('label',{class:'f'},[lab,inp])); }
  return row; }
function posFields(o){ return numRow([['X (m)',()=>o.x,v=>{ o.x=v; }],['Z (m)',()=>o.z,v=>{ o.z=v; }]]); }
function rectFields(o){ const R=()=>rectOf(o);
  return numRow([['Centro X',()=>R().cx,v=>{ const r=R(); o.x0=r2(v-r.w/2); o.x1=r2(v+r.w/2); }],['Centro Z',()=>R().cz,v=>{ const r=R(); o.z0=r2(v-r.d/2); o.z1=r2(v+r.d/2); }],
    ['Ancho (X)',()=>R().w,v=>{ const r=R(), w=Math.max(0.05,v); o.x0=r2(r.cx-w/2); o.x1=r2(r.cx+w/2); }],['Largo (Z)',()=>R().d,v=>{ const r=R(), d=Math.max(0.05,v); o.z0=r2(r.cz-d/2); o.z1=r2(r.cz+d/2); }]]); }
function lineFields(o){ const len=()=>Math.hypot(o.x1-o.x0,o.z1-o.z0);
  return numRow([['Inicio X',()=>o.x0,v=>{ o.x0=v; }],['Inicio Z',()=>o.z0,v=>{ o.z0=v; }],['Fin X',()=>o.x1,v=>{ o.x1=v; }],['Fin Z',()=>o.z1,v=>{ o.z1=v; }],
    ['Largo (m)',len,v=>{ const L=len()||1, k=Math.max(0.05,v)/L; o.x1=r2(o.x0+(o.x1-o.x0)*k); o.z1=r2(o.z0+(o.z1-o.z0)*k); }]]); }
function buildPanel(){
  const sec=$('secSel'); sec.textContent=''; const s=E.sel, o=selRef(s);
  if(!o){ sec.append(el('h4',{text:'Selección'}),el('p',{text:'Nada seleccionado. Elige una herramienta a la izquierda o haz clic en algo del plano.'})); }
  else if(s.kind==='item'){ const T=TYPES[o.t];
    sec.append(el('h4',{text:o.t==='piso'?'Piso de '+o.mat:T.label}));
    if(T.kind==='rect'){ const r=rectOf(o); sec.append(el('p',{text:`${r.w.toFixed(1)} × ${r.d.toFixed(1)} m`})); }
    if(T.kind==='line'){ const len=Math.hypot(o.x1-o.x0,o.z1-o.z0), ang=isDiag(o)?Math.round(Math.abs(Math.atan2(o.z1-o.z0,o.x1-o.x0))/D2R):null; sec.append(el('p',{text:`${len.toFixed(1)} m de largo`+(ang!==null?` · diagonal (${ang>90?180-ang:ang}°)`:'')})); }
    if(o.t==='cubiculos'){ const r=rectOf(o), L2=Math.max(r.w,r.d), T2=Math.min(r.w,r.d), n=Math.max(1,Math.floor((L2+0.01)/2.4)), tot=n*(T2>=3.5?2:1);
      sec.append(el('p',{text:`${tot} cubículos (${T2>=3.5?'doble fila':'una fila'}). Cada uno mide 2,4 m; con 4 m de fondo salen dos filas.`}));
      sec.append(rangeField('Compañeros sentados',0,1,0.05,o.gente??0.25,v=>Math.round(v*100)+'%',v=>{ o.gente=v; })); }
    if(o.t==='letrero'){ const inp=el('input',{maxlength:'22',value:o.text||''}); inp.addEventListener('focus',()=>snapshot()); inp.addEventListener('input',()=>{ o.text=inp.value.toUpperCase().slice(0,22); recompute(); scheduleSave(); draw(); });
      sec.append(el('label',{class:'f'},['Texto',inp])); }
    if(o.t==='salida'){ const inp=el('input',{type:'number',min:'0.5',max:'30',step:'0.5',value:String(o.tiempo||2)});
      inp.addEventListener('change',()=>{ const v=Math.round(Math.min(30,Math.max(0.5,Number(inp.value)||2))*10)/10; inp.value=v; snapshot(); if(v===2) delete o.tiempo; else o.tiempo=v; changed(); });
      sec.append(el('label',{class:'f'},['Segundos para abrirla (mantener E)',inp]));
      const ic=el('input',{type:'number',min:'0',max:'120',step:'0.5',value:String(o.cierra||0)});
      ic.addEventListener('change',()=>{ let v=Math.round(Math.min(120,Math.max(0,Number(ic.value)||0))*10)/10; if(v>0&&v<1) v=1; ic.value=v; snapshot(); if(v>0) o.cierra=v; else delete o.cierra; changed(); });
      sec.append(el('label',{class:'f'},['Se cierra sola tras (segundos, 0 = nunca)',ic]));
      const jc=el('input',{type:'checkbox'}); jc.checked=o.jefeCierra===true;
      jc.addEventListener('change',()=>{ snapshot(); if(jc.checked) o.jefeCierra=true; else delete o.jefeCierra; changed(); });
      sec.append(el('label',{class:'chk',style:'margin:6px 0'},[jc,' El jefe que revisa la alarma la cierra y vuelve a su recorrido'])); }
    if(o.t==='puerta_real'||o.t==='salida'||o.t==='puerta_vidrio'){ const cb=el('input',{type:'checkbox'}); cb.checked=!!o.abierta;
      cb.addEventListener('change',()=>{ snapshot(); if(cb.checked) o.abierta=true; else delete o.abierta; changed(); });
      sec.append(el('label',{class:'chk',style:'margin:6px 0'},[cb,o.t==='salida'?' Empieza abierta (sin alarma)':' Empieza abierta'])); }
    if(o.t==='aseo'){ const opt=(lab,key,list)=>{ const q=el('select',{}); for(const [v,t] of list){ const op=el('option',{value:v,text:t}); if((o[key]||'')===v) op.selected=true; q.append(op); }
        q.addEventListener('change',()=>{ snapshot(); if(q.value) o[key]=q.value; else delete o[key]; changed(); }); sec.append(el('label',{class:'f'},[lab,q])); };
      opt('Tipo','tono',[['','Al azar'],['rubio','Rubio'],['moreno','Moreno'],['negro','Negro']]);
      opt('Peinado','pelo',[['','Moño alto'],['long','Pelo largo'],['cola','Cola de caballo']]); }
    if(o.t==='npc'){ const L=E.L&&E.L.props.find(q=>q.k==='npc'&&q.seed===s.i), sel=el('select',{}); for(const [v,t] of [['espera','Esperando'],['conversa','Conversando'],['baila','Bailando']]){ const op=el('option',{value:v,text:t}); if((o.anim||'espera')===v) op.selected=true; sel.append(op); }
      sel.addEventListener('change',()=>{ snapshot(); o.anim=sel.value; changed(); });
      sec.append(el('p',{text:L&&L.seated?'Está sentado en una silla: mira hacia su escritorio (flecha en el plano). Muévelo lejos de las sillas para que quede de pie.':'Está de pie. La flecha del plano muestra hacia dónde mira; gíralo con R o «Girar 90°». Si lo pones sobre una silla se sienta solo.'}));
      if(!(L&&L.seated)) sec.append(el('label',{class:'f'},['Qué hace de pie',sel]));
      const opt=(lab,key,list)=>{ const q=el('select',{}); for(const [v,t] of list){ const op=el('option',{value:v,text:t}); if((o[key]||'')===v) op.selected=true; q.append(op); }
        q.addEventListener('change',()=>{ snapshot(); if(q.value) o[key]=q.value; else delete o[key]; if(key==='sexo') delete o.pelo; changed(); if(key==='sexo') buildPanel(); }); sec.append(el('label',{class:'f'},[lab,q])); };
      opt('Sexo','sexo',[['','Al azar'],['h','Hombre'],['m','Mujer']]);
      opt('Tipo','tono',[['','Al azar'],['rubio','Rubio'],['moreno','Moreno'],['negro','Negro']]);
      const PH=[['top','Corto'],['bald','Pelado'],['jopo','Con jopo']], PM=[['bun','Moño alto'],['long','Pelo largo'],['cola','Cola de caballo']];
      opt('Peinado','pelo',[['','Al azar']].concat(o.sexo==='h'?PH:o.sexo==='m'?PM:PH.concat(PM))); }
    if(T.kind==='point') sec.append(posFields(o)); if(T.kind==='rect') sec.append(rectFields(o)); if(T.kind==='line') sec.append(lineFields(o));
    if(T.kind==='point') sec.append(el('div',{class:'row'},[el('span',{text:(o.t==='salida'?'El letrero SALIDA mira hacia el ':'Mira hacia el ')+dirName(o.r),style:'font-size:14px;color:#c3cad4'}),el('button',{class:'ghost sm',text:'Girar 90°',onclick:()=>rotateSel(1)})]));
    if(o.t==='tele'||o.t==='letrero') sec.append(el('p',{text:'Se pega solo al muro que tenga detrás. Que mire hacia donde estará quien lo lea.'}));
    sec.append(el('div',{class:'row'},[el('button',{class:'danger sm',text:'Eliminar',onclick:()=>{ snapshot(); deleteSel(); changed(); }})]));
  }
  else if(s.kind==='obj'){
    const nM=E.map.obj.machines.length;
    sec.append(el('h4',{text:s.key==='machine'&&nM>1?'Cafetera '+(s.i+1):OBJ_LABEL[s.key]}));
    const help={start:'Tu escritorio: aquí partes y aquí vuelves con el café. La flecha indica hacia dónde miras al partir.',capsule:'Un mueble con la caja de cápsulas. El frente es por donde la tomas. Si la quitas, se parte directo a buscar la cafetera.',
      machine:nM>1?`Hay ${nM} cafeteras: en cada partida se elige al azar cuál tiene café. El frente es por donde preparas el café.`:'Un mesón con la cafetera. Si agregas más, en cada partida solo una tendrá café.',
      desk:'Si lo pones dentro de un cubículo, usa ese escritorio. Si no, se arma uno suelto con su silla.'};
    sec.append(el('p',{text:help[s.key]})); sec.append(posFields(o));
    if(s.key==='capsule') sec.append(el('div',{class:'row'},[el('button',{class:'danger sm',text:'Quitar cápsula',onclick:()=>{ snapshot(); deleteSel(); changed(); }})]));
    if(s.key==='machine'&&nM>1) sec.append(el('div',{class:'row'},[el('button',{class:'danger sm',text:'Eliminar esta cafetera',onclick:()=>{ snapshot(); deleteSel(); changed(); }})]));
    sec.append(el('div',{class:'row'},[el('span',{text:(s.key==='start'?'Mira hacia el ':'Frente hacia el ')+dirName(o.r),style:'font-size:14px;color:#c3cad4'}),el('button',{class:'ghost sm',text:'Girar 90°',onclick:()=>rotateSel(1)})]));
  }
  else if(s.kind==='wp'){ const b=E.map.bosses[s.b];
    sec.append(el('h4',{text:`${b.name} · parada ${s.i+1} de ${b.path.length}`})); sec.append(posFields(o));
    const wIn=el('input',{type:'number',min:'0',max:'20',step:'0.5',value:o.w}); wIn.addEventListener('focus',()=>snapshot());
    wIn.addEventListener('input',()=>{ o.w=num(wIn.value,0,0,20); recompute(); scheduleSave(); draw(); buildFaceRow(); });
    sec.append(el('label',{class:'f'},['Espera aquí (segundos). Con 0 solo pasa caminando.',wIn]));
    const faceBox=el('div',{}); sec.append(faceBox);
    function buildFaceRow(){ faceBox.textContent=''; if(!(o.w>0)){ faceBox.append(el('p',{text:'Si espera, aquí eliges hacia dónde mira y cuánto barre con la vista.'})); return; }
      const grid=el('div',{class:'compass'}); for(const [n,a] of DIRS) grid.append(el('button',{class:'ghost sm'+(o.face===a?' on':''),text:n,onclick:()=>{ snapshot(); o.face=a; recompute(); scheduleSave(); draw(); buildFaceRow(); }}));
      faceBox.append(el('p',{text:'Mira hacia'}),grid,rangeField('Ángulo exacto',0,345,15,o.face,v=>v+'°',v=>{ o.face=v; for(const bt of grid.children) bt.classList.toggle('on',DIRS.some(([n,a])=>a===v&&bt.textContent===n)); }),
        rangeField('Barrido a cada lado',0,90,5,o.sweep,v=>'±'+v+'°',v=>{ o.sweep=v; })); }
    buildFaceRow();
    sec.append(el('div',{class:'row'},[el('button',{class:'danger sm',text:'Eliminar parada',onclick:()=>{ snapshot(); deleteSel(); changed(); }})]));
  }
  buildBossPanel();
}
function addBoss(){ if(E.map.bosses.length>=4){ toast('Máximo 4 jefes por mapa.'); return; } const used=new Set(E.map.bosses.map(b=>b.look)); const L=LOOKS.find(l=>!used.has(l.id))||LOOKS[0];
  E.map.bosses.push({name:L.id[0].toUpperCase()+L.id.slice(1),look:L.id,speed:1.3,loop:true,path:[]}); E.boss=E.map.bosses.length-1; }
function bossColor(b){ return (LOOK_BY[b.look]||LOOKS[0]).color; }
function buildBossPanel(){
  const sec=$('secBoss'); sec.textContent=''; sec.append(el('h4',{text:'Jefes'}));
  const chips=el('div',{class:'bosses'});
  E.map.bosses.forEach((b,i)=>{ const dot=el('i'); dot.style.background=bossColor(b); chips.append(el('button',{class:'bchip'+(i===E.boss?' on':''),onclick:()=>{ E.boss=i; if(E.sel&&E.sel.kind==='wp'&&E.sel.b!==i) E.sel=null; E.multi=null; buildPanel(); draw(); }},[dot,document.createTextNode(b.name)])); });
  if(E.map.bosses.length<4) chips.append(el('button',{class:'bchip',text:'+ Agregar jefe',onclick:()=>{ snapshot(); addBoss(); setTool('ruta'); changed(); toast('Ahora haz clic en el plano para marcar sus paradas.'); }}));
  sec.append(chips);
  const b=E.map.bosses[E.boss]; if(!b){ sec.append(el('p',{text:'Agrega un jefe y dibuja su ruta con la herramienta “Ruta de jefe”.'})); return; }
  const name=el('input',{maxlength:'18',value:b.name}); name.addEventListener('focus',()=>snapshot()); name.addEventListener('input',()=>{ b.name=name.value.slice(0,18)||'Jefe'; scheduleSave(); draw(); recompute(); });
  name.addEventListener('change',()=>buildBossPanel());
  const look=el('select',{}); for(const L of LOOKS){ const op=el('option',{value:L.id,text:L.label}); look.append(op); } look.value=b.look;
  look.addEventListener('change',()=>{ snapshot(); b.look=look.value; changed(); });
  const loop=el('select',{}); loop.append(el('option',{value:'1',text:'Da la vuelta y vuelve al inicio'}),el('option',{value:'0',text:'Va y vuelve por el mismo camino'})); loop.value=b.loop?'1':'0';
  loop.addEventListener('change',()=>{ snapshot(); b.loop=loop.value==='1'; changed(); });
  sec.append(el('div',{class:'two'},[el('label',{class:'f'},['Nombre',name]),el('label',{class:'f'},['Aspecto',look])]),
    rangeField('Velocidad al caminar',0.6,2.5,0.1,b.speed,v=>v.toFixed(1)+' m/s',v=>{ b.speed=v; }),
    el('label',{class:'f'},['Recorrido',loop]),
    el('p',{text:b.path.length?`${b.path.length} paradas. Parte en la parada 1. Con “Ruta de jefe” agregas más.`:'Sin paradas aún: elige “Ruta de jefe” y haz clic en el plano.'}),
    el('div',{class:'row'},[el('button',{class:'ghost sm',text:'Dibujar ruta',onclick:()=>setTool('ruta')}),el('button',{class:'danger sm',text:'Eliminar jefe',onclick:()=>{ snapshot(); E.map.bosses.splice(E.boss,1); E.sel=null; E.multi=null; clampBoss(); changed(); }})]));
}

/* dibujo del plano */


let drawQ=false;
function draw(){ if(drawQ) return; drawQ=true; requestAnimationFrame(()=>{ drawQ=false; try{ paint(); }catch(e){ console.error(e); } }); }
function paint(){
  if(!E.map||!document.body.classList.contains('editing')) return;
  const c=ectx, v=E.view, s=v.s, W=E.map.size.w, D=E.map.size.d, L=E.L;
  c.clearRect(0,0,cw,ch); c.fillStyle='#13161c'; c.fillRect(0,0,cw,ch);
  const [fx,fy]=toS(-W/2,-D/2); c.fillStyle='#5d6e80'; c.fillRect(fx,fy,W*s,D*s);
  for(const p of L.props) if(p.k==='floor'){ c.fillStyle=FLOOR_COL[p.mat]||'#ccc'; const [x,y]=toS(p.x-p.w/2,p.z-p.d/2); c.fillRect(x,y,p.w*s,p.d*s); }
  if(s>7){ c.lineWidth=1; for(let x=Math.ceil(-W/2);x<=W/2;x++){ c.strokeStyle=x%4===0?'rgba(255,255,255,.13)':'rgba(255,255,255,.05)'; const [a,b]=toS(x,-D/2); c.beginPath(); c.moveTo(a+.5,b); c.lineTo(a+.5,b+D*s); c.stroke(); }
    for(let z=Math.ceil(-D/2);z<=D/2;z++){ c.strokeStyle=z%4===0?'rgba(255,255,255,.13)':'rgba(255,255,255,.05)'; const [a,b]=toS(-W/2,z); c.beginPath(); c.moveTo(a,b+.5); c.lineTo(a+W*s,b+.5); c.stroke(); } }
  const sorted=[...L.solids].sort((a,b)=>a.h-b.h);
  for(const so of sorted){ if(so.seg){ const [ax,ay]=toS(so.ax,so.az), [bx,by]=toS(so.bx,so.bz); c.strokeStyle=SOLID_COL[so.c]||'#888'; c.lineCap='butt'; c.lineWidth=Math.max(2,so.r*2*s); c.beginPath(); c.moveTo(ax,ay); c.lineTo(bx,by); c.stroke(); continue; }
    const [x,y]=toS(so.x0,so.z0), w=(so.x1-so.x0)*s, h=(so.z1-so.z0)*s; c.fillStyle=SOLID_COL[so.c]||'#888';
    if(so.c==='plant'||so.c==='person'){ c.beginPath(); c.arc(x+w/2,y+h/2,Math.max(2,Math.min(w,h)/2),0,TAU); c.fill(); continue; }
    c.fillRect(x,y,Math.max(1.5,w),Math.max(1.5,h)); if(so.h>=1.8&&so.c!=='glass'){ c.strokeStyle='#6b7686'; c.lineWidth=1; c.strokeRect(x+.5,y+.5,Math.max(1,w-1),Math.max(1,h-1)); } }
  // props sin bloque: letreros, teles, sillas, escritorios
  for(const p of L.props){
    if(p.k==='pelota'){ const [x,y]=toS(p.x,p.z), r=Math.max(4,0.17*s); c.fillStyle='#bfe2da'; c.strokeStyle='#2c87cf'; c.lineWidth=1.5; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill(); c.stroke(); }
    if(p.k==='chair'){ const [x,y]=toS(p.x,p.z); c.fillStyle='rgba(30,34,41,.7)'; c.fillRect(x-0.22*s,y-0.22*s,0.44*s,0.44*s); }
    if(p.k==='desk'&&p.mine){ const [x,y]=toS(p.x,p.z); c.strokeStyle='#5fd3c3'; c.lineWidth=2; c.strokeRect(x-0.5*s,y-0.5*s,s,s); }
    if(p.k==='letrero'||p.k==='tele'){ const [x,y]=toS(p.x,p.z); c.save(); c.translate(x,y); c.rotate(p.r*D2R); c.fillStyle=p.k==='tele'?'#5aa7d8':'#ffffff'; c.fillRect(-0.7*s,-0.06*s-2,1.4*s,0.12*s+4);
      c.fillStyle=p.k==='tele'?'#5aa7d8':'#ffcf3f'; c.beginPath(); c.moveTo(-5,-0.06*s-4); c.lineTo(5,-0.06*s-4); c.lineTo(0,-0.06*s-11); c.closePath(); c.fill(); c.restore();
      if(p.k==='letrero'&&s>14&&p.text){ c.fillStyle='#fff'; c.font='600 11px Rubik, sans-serif'; c.textAlign='center'; c.fillText(p.text,x,y+0.4*s+10); } }
  }
  // NPC: flecha hacia donde mira (sentado: hacia su escritorio)
  for(const q of (E.L?E.L.props:[])){ if(q.k!=='npc') continue; const fx=Math.sin(q.yaw), fz=Math.cos(q.yaw), [cx,cy]=toS(q.x,q.z), [ax,ay]=toS(q.x+fx*0.6,q.z+fz*0.6), px=-fz, pz=fx, w=Math.max(5,0.2*s);
    c.strokeStyle=q.seated?'#c9a77a':'#ffb35c'; c.fillStyle=c.strokeStyle; c.lineWidth=2.5; c.beginPath(); c.moveTo(cx,cy); c.lineTo(ax,ay); c.stroke();
    c.beginPath(); c.moveTo(ax+fx*w,ay+fz*w); c.lineTo(ax+px*w*0.8,ay+pz*w*0.8); c.lineTo(ax-px*w*0.8,ay-pz*w*0.8); c.closePath(); c.fill(); }
  // puertas de emergencia: marca del lado que dice SALIDA
  for(const it of E.map.items){ if(it.t!=='salida') continue; const yaw=dirToYaw(it.r), fx=Math.sin(yaw), fz=Math.cos(yaw), [cx,cy]=toS(it.x,it.z), [ax,ay]=toS(it.x+fx*0.55,it.z+fz*0.55), px=-fz, pz=fx, w=Math.max(6,0.28*s);
    c.fillStyle='#1f9d55'; c.beginPath(); c.moveTo(ax+fx*w,ay+fz*w); c.lineTo(ax+px*w,ay+pz*w); c.lineTo(ax-px*w,ay-pz*w); c.closePath(); c.fill();
    c.strokeStyle='#1f9d55'; c.lineWidth=2; c.beginPath(); c.moveTo(cx,cy); c.lineTo(ax,ay); c.stroke();
    if(s>9){ c.fillStyle='#e9fff2'; c.font='700 11px Rubik, sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('SALIDA',ax+fx*(w+12),ay+fz*(w+12)); c.textBaseline='alphabetic'; } }
  // objetivos
  const st=E.map.start, [sx,sy]=toS(st.x,st.z); c.save(); c.translate(sx,sy); c.rotate(st.r*D2R); c.fillStyle='#5fd3c3'; c.beginPath(); c.moveTo(0,-0.6*s); c.lineTo(0.38*s,0.4*s); c.lineTo(0,0.2*s); c.lineTo(-0.38*s,0.4*s); c.closePath(); c.fill(); c.restore();
  const ob=E.map.obj, ol=[]; if(ob.capsule) ol.push([ob.capsule,'C','Cápsula']);
  ob.machines.forEach((q,i)=>ol.push([q,String(i+1),ob.machines.length>1?'Cafetera '+(i+1):'Cafetera']));
  for(const [o,n,lab] of ol){ const [x,y]=toS(o.x,o.z), rr=Math.max(9,0.38*s); c.fillStyle='#5fd3c3'; c.beginPath(); c.arc(x,y,rr,0,TAU); c.fill();
    c.fillStyle='#0b2b28'; c.font=`800 ${Math.round(rr*1.1)}px Rubik, sans-serif`; c.textAlign='center'; c.textBaseline='middle'; c.fillText(n,x,y+1);
    const a=o.r*D2R; c.strokeStyle='#5fd3c3'; c.lineWidth=2; c.beginPath(); c.moveTo(x+Math.sin(a)*rr,y-Math.cos(a)*rr); c.lineTo(x+Math.sin(a)*(rr+8),y-Math.cos(a)*(rr+8)); c.stroke();
    if(s>12){ c.fillStyle='#e6fffb'; c.font='600 12px Rubik, sans-serif'; c.textBaseline='alphabetic'; c.fillText(lab,x,y-rr-6); } }
  c.textBaseline='alphabetic';
  if(E.daily&&$('eDailyCaf').options.length!==ob.machines.length) setTimeout(refreshEditorUI,0);
  if(E.daily){ const q=ob.machines[E.daily.cafetera]; if(q){ const [x,y]=toS(q.x,q.z), rr=Math.max(9,0.38*s)+6; c.strokeStyle='#ffcf3f'; c.lineWidth=3; c.beginPath(); c.arc(x,y,rr,0,TAU); c.stroke();
    c.fillStyle='#ffcf3f'; c.font='700 12px Rubik, sans-serif'; c.textAlign='center'; c.fillText('☕ con café',x,y+rr+14); } }
  // jefes
  const tallS=L.solids.filter(q=>q.blocks&&q.h>=1.8), lowS=L.solids.filter(q=>q.blocks&&q.h>=1.1);
  E.map.bosses.forEach((b,bi)=>{ const col=bossColor(b), act=bi===E.boss, P=b.path; if(!P.length) return;
    c.globalAlpha=act?1:0.4;
    for(const w of P){ if(!(w.w>0)) continue; const yaw=dirToYaw(w.face), sw=(w.sweep||0)*D2R;
      for(const [list,R2,al] of [[tallS,VIEW.stand,0.10],[lowS,VIEW.crouch,0.16]]){ c.fillStyle=hexA(col,al); c.beginPath(); const [ox,oy]=toS(w.x,w.z); c.moveTo(ox,oy);
        const a0=yaw-VIEW.fov-sw, a1=yaw+VIEW.fov+sw, n=36; for(let k=0;k<=n;k++){ const a=a0+(a1-a0)*k/n, dx=Math.sin(a), dz=Math.cos(a); let len=rayLen(tallS,w.x,w.z,dx,dz,VIEW.stand); if(list===lowS) len=rayLen(lowS,w.x,w.z,dx,dz,Math.min(len,R2)); const [px,py]=toS(w.x+dx*len,w.z+dz*len); c.lineTo(px,py); }
        c.closePath(); c.fill(); } }
    c.strokeStyle=col; c.lineWidth=act?2.5:1.5; c.setLineDash(b.loop?[8,5]:[3,4]); c.beginPath(); P.forEach((w,i)=>{ const [x,y]=toS(w.x,w.z); if(i) c.lineTo(x,y); else c.moveTo(x,y); }); if(b.loop&&P.length>2){ const [x,y]=toS(P[0].x,P[0].z); c.lineTo(x,y); } c.stroke(); c.setLineDash([]);
    P.forEach((w,i)=>{ const [x,y]=toS(w.x,w.z), rr=Math.max(7,0.28*s), sel=E.sel&&E.sel.kind==='wp'&&E.sel.b===bi&&E.sel.i===i;
      c.fillStyle=sel?'#ffffff':col; c.beginPath(); c.arc(x,y,rr,0,TAU); c.fill(); if(w.w>0){ c.strokeStyle='#ffffff'; c.lineWidth=1.5; c.stroke(); }
      c.fillStyle='#1b1f27'; c.font=`700 ${Math.round(rr*1.15)}px Rubik, sans-serif`; c.textAlign='center'; c.textBaseline='middle'; c.fillText(String(i+1),x,y+1); });
    const [nx,ny]=toS(P[0].x,P[0].z); c.textBaseline='alphabetic'; c.fillStyle=col; c.font='700 13px Rubik, sans-serif'; c.textAlign='left'; c.fillText(b.name,nx+Math.max(9,0.3*s)+3,ny-Math.max(9,0.3*s));
    c.globalAlpha=1; });
  // selección
  if(E.drag&&E.drag.type==='box'){ const [ax,ay]=toS(E.drag.a.x,E.drag.a.z), [bx,by]=toS(E.drag.b.x,E.drag.b.z); c.save(); c.fillStyle='rgba(255,207,63,.08)'; c.fillRect(Math.min(ax,bx),Math.min(ay,by),Math.abs(bx-ax),Math.abs(by-ay)); c.setLineDash([6,4]); c.strokeStyle='#ffcf3f'; c.lineWidth=1.5; c.strokeRect(Math.min(ax,bx),Math.min(ay,by),Math.abs(bx-ax),Math.abs(by-ay)); c.restore(); }
  if(E.multi) for(const q of E.multi){ const o=selRef(q); if(!o) continue;
    if(q.kind==='item'){ const b=itemBounds(o), [x,y]=toS(b.x0,b.z0); c.strokeStyle='#ffcf3f'; c.lineWidth=2; c.setLineDash([5,3]); c.strokeRect(x-2,y-2,(b.x1-b.x0)*s+4,(b.z1-b.z0)*s+4); c.setLineDash([]); }
    else { const [x,y]=toS(o.x,o.z); c.strokeStyle='#ffcf3f'; c.lineWidth=2; c.beginPath(); c.arc(x,y,Math.max(11,0.5*s),0,TAU); c.stroke(); } }
  const so=E.multi?null:selRef(E.sel);
  if(so&&E.sel.kind==='item'){ const b=itemBounds(so), [x,y]=toS(b.x0,b.z0); c.strokeStyle='#ffcf3f'; c.lineWidth=2; c.setLineDash([5,3]); c.strokeRect(x-2,y-2,(b.x1-b.x0)*s+4,(b.z1-b.z0)*s+4); c.setLineDash([]); }
  if(so&&E.sel.kind==='obj'&&so){ const [x,y]=toS(so.x,so.z); c.strokeStyle='#ffcf3f'; c.lineWidth=2; c.beginPath(); c.arc(x,y,Math.max(13,0.6*s),0,TAU); c.stroke(); }
  if(so&&E.sel.kind==='wp'){ const [x,y]=toS(so.x,so.z), a=so.face*D2R, [hx2,hy2]=toS(so.x+Math.sin(a)*1.6,so.z-Math.cos(a)*1.6); c.strokeStyle='#ffffff'; c.lineWidth=1.5; c.beginPath(); c.moveTo(x,y); c.lineTo(hx2,hy2); c.stroke(); }
  for(const h of (E.multi?[]:handlesOf(E.sel))){ const [x,y]=toS(h.x,h.z); c.fillStyle='#ffffff'; c.strokeStyle='#1b1f27'; c.lineWidth=2; c.beginPath(); c.arc(x,y,6,0,TAU); c.fill(); c.stroke(); }
  // bordes del mapa: manillas y vista previa al arrastrar
  if(TOOL_BY[E.tool].kind==='select'){ const W=E.map.size.w, D=E.map.size.d, dg=E.drag&&E.drag.type==='border'?E.drag:null;
    const [bx0,bx1,bz0,bz1]=dg?borderBounds(dg):[-W/2,W/2,-D/2,D/2], [px0,py0]=toS(bx0,bz0), [px1,py1]=toS(bx1,bz1);
    if(dg){ c.save(); c.setLineDash([8,6]); c.strokeStyle='#ffcf3f'; c.lineWidth=2; c.strokeRect(px0,py0,px1-px0,py1-py0); c.restore();
      c.fillStyle='#ffcf3f'; c.font='700 13px Rubik, sans-serif'; c.textAlign='center'; c.fillText(`${bx1-bx0} × ${bz1-bz0} m`,(px0+px1)/2,py0-10); }
    const mx=(px0+px1)/2, my=(py0+py1)/2; c.fillStyle='#ffffff'; c.strokeStyle='#1b1f27'; c.lineWidth=2;
    for(const [x,y,w,h] of [[px0-4,my-18,8,36],[px1-4,my-18,8,36],[mx-18,py0-4,36,8],[mx-18,py1-4,36,8]]){ c.beginPath(); c.roundRect?c.roundRect(x,y,w,h,4):c.rect(x,y,w,h); c.fill(); c.stroke(); } }
  // vista previa de creación
  if(E.drag&&E.drag.type==='create'){ const a=E.drag.a,b=E.drag.b,t=E.drag.tool; c.strokeStyle='#ffcf3f'; c.fillStyle='rgba(255,207,63,.18)'; c.lineWidth=2;
    if(t.kind==='line'){ const q=lineSnap(a,b), [x0,y0]=toS(a.x,a.z), [x1,y1]=toS(q.x,q.z); c.lineWidth=Math.max(3,0.2*s); c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke(); }
    else { const [x0,y0]=toS(Math.min(a.x,b.x),Math.min(a.z,b.z)); const w=Math.abs(b.x-a.x)*s, h=Math.abs(b.z-a.z)*s; c.fillRect(x0,y0,w,h); c.strokeRect(x0,y0,w,h); } }
  // marcas de revisión
  for(const w of E.warns){ if(w.x===undefined||w.lv==='info') continue; const [x,y]=toS(w.x,w.z); c.strokeStyle=w.lv==='err'?'#ff4a3d':'#ffb03a'; c.lineWidth=2; c.beginPath(); c.arc(x,y,Math.max(10,0.45*s),0,TAU); c.stroke(); }
  if(E.focus&&performance.now()-E.focus.t<1600){ const [x,y]=toS(E.focus.x,E.focus.z), k=(performance.now()-E.focus.t)/1600; c.strokeStyle=`rgba(255,255,255,${1-k})`; c.lineWidth=3; c.beginPath(); c.arc(x,y,12+k*30,0,TAU); c.stroke(); draw(); }
  // cursor de herramienta
  if(E.hover&&!E.drag){ const t=TOOL_BY[E.tool]; if(t.kind!=='select'&&t.kind!=='erase'){ const q=snap(E.hover,false), [x,y]=toS(q.x,q.z); c.strokeStyle='rgba(255,255,255,.7)'; c.lineWidth=1; c.beginPath(); c.moveTo(x-6,y); c.lineTo(x+6,y); c.moveTo(x,y-6); c.lineTo(x,y+6); c.stroke(); } }
}
function hexA(hex,a){ const n=parseInt(hex.slice(1),16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; }


  return {
    E,
    openEditor,
    closeEditor,
    loadIntoEditor,
    openPlayCal,
    gShow
  };
}
