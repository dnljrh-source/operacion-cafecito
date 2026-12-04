// Top-down route replay canvas renderer (used on win screen and online leaderboards).
import { $, TAU, fmt2 } from "../core/utils.js";
import { BUILTIN } from "../core/maps.js";
import { layout } from "../core/geom.js";
import { sortedDocs, appState, mapById } from "../core/store.js";
import { SOLID_COL, FLOOR_COL } from "../core/colors.js";

export function createRoutes({ supa, netMsg }) {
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

  return {
    setLastMap(m) { lastMap = m; },
    getLastMap() { return lastMap; },
    showRoute,
    showRemoteRoute
  };
}
