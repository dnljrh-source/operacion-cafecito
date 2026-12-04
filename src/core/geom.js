// Pure 2D geometry, collision, raycasting, level layout, and map validation.
import { D2R, clamp, angDiff, dirToYaw, VIEW, hrand } from "./utils.js";
import { TYPES, isDiag, segDist } from "./maps.js";

function rectOf(it){ const x0=Math.min(it.x0,it.x1),x1=Math.max(it.x0,it.x1),z0=Math.min(it.z0,it.z1),z1=Math.max(it.z0,it.z1); return {x0,x1,z0,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0}; }
const fpOf=(w,d,r)=>((r/90)%2===0)?[w,d]:[d,w];
const LINE_T={muro:0.2,vidrio:0.1,tabique:0.1,ventana:0.25,puerta_vidrio:0.08};
function lineRect(it){ const t=LINE_T[it.t]||0.2; const alongX=Math.abs(it.x1-it.x0)>=Math.abs(it.z1-it.z0);
  if(alongX){ const x0=Math.min(it.x0,it.x1),x1=Math.max(it.x0,it.x1); return {x0,x1,z0:it.z0-t/2,z1:it.z0+t/2,cx:(x0+x1)/2,cz:it.z0,w:x1-x0,d:t,alongX}; }
  const z0=Math.min(it.z0,it.z1),z1=Math.max(it.z0,it.z1); return {x0:it.x0-t/2,x1:it.x0+t/2,z0,z1,cx:it.x0,cz:(z0+z1)/2,w:t,d:z1-z0,alongX}; }

function layout(map){
  const W=map.size.w,D=map.size.d,hx=W/2,hz=D/2,solids=[],props=[];
  const S=(x,z,w,d,h,c,blocks)=>{ solids.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,h,c,blocks:blocks!==false}); };
  S(0,-hz,W+0.3,0.3,3.2,'wall'); S(0,hz,W+0.3,0.3,3.2,'wall'); S(-hx,0,0.3,D+0.3,3.2,'wall'); S(hx,0,0.3,D+0.3,3.2,'wall');
  const deskP=map.start, loft=map.estilo==='loft'; let deskUsed=false;
  map.items.forEach((it,idx)=>{
    const T=TYPES[it.t]; if(!T) return;
    if(it.t==='puerta_vidrio'){ const L=lineRect(it), len=L.alongX?L.w:L.d; if(len<0.3) return;
      S(L.cx,L.cz,L.alongX?len:0.07,L.alongX?0.07:len,2.2,'glassdoor',false); const so=solids[solids.length-1]; so.door=true; so.glass=true; // el vidrio no tapa la vista
      props.push({k:'puerta_vidrio',x:L.cx,z:L.cz,len,yaw:L.alongX?0:Math.PI/2,sid:solids.length-1,abierta:!!it.abierta}); return; }
    if(T.kind==='line'&&isDiag(it)){
      const t=LINE_T[it.t]||0.2, r=t/2, len=Math.hypot(it.x1-it.x0,it.z1-it.z0); if(len<0.05) return;
      const h=it.t==='tabique'?1.32:3.2, c=it.t==='muro'?'wall':it.t==='vidrio'?'glass':it.t==='ventana'?'win':'part';
      solids.push({seg:true,ax:it.x0,az:it.z0,bx:it.x1,bz:it.z1,r,len,ux:(it.x1-it.x0)/len,uz:(it.z1-it.z0)/len,
        x0:Math.min(it.x0,it.x1)-r,x1:Math.max(it.x0,it.x1)+r,z0:Math.min(it.z0,it.z1)-r,z1:Math.max(it.z0,it.z1)+r,h,c,blocks:it.t!=='vidrio'});
      props.push({k:'diag',t:it.t,x:(it.x0+it.x1)/2,z:(it.z0+it.z1)/2,len,th:t,rot:Math.atan2(-(it.z1-it.z0),it.x1-it.x0),seed:idx});
      return;
    }
    if(T.kind==='line'){
      const L=lineRect(it); if(L.w<0.05||L.d<0.05) return;
      if(it.t==='muro'){ S(L.cx,L.cz,L.w,L.d,3.2,'wall'); props.push({k:'wall',x:L.cx,z:L.cz,w:L.w,d:L.d}); }
      else if(it.t==='ventana'){ S(L.cx,L.cz,L.w,L.d,3.2,'win'); props.push({k:'window',x:L.cx,z:L.cz,w:L.w,d:L.d,alongX:L.alongX,len:L.alongX?L.w:L.d,seed:idx}); }
      else if(it.t==='vidrio'){ S(L.cx,L.cz,L.w,L.d,3.2,'glass',false); props.push({k:'glass',x:L.cx,z:L.cz,w:L.w,d:L.d,alongX:L.alongX,len:L.alongX?L.w:L.d}); }
      else { S(L.cx,L.cz,L.w,L.d,1.32,'part'); props.push({k:'partition',x:L.cx,z:L.cz,w:L.alongX?L.w:0.08,d:L.alongX?0.08:L.d}); }
      return;
    }
    if(T.kind==='rect'){
      const R=rectOf(it);
      switch(it.t){
        case 'piso': props.push({k:'floor',x:R.cx,z:R.cz,w:R.w,d:R.d,mat:it.mat,order:idx}); break;
        case 'mesa': S(R.cx,R.cz,R.w,R.d,0.76,'low'); props.push({k:'table',x:R.cx,z:R.cz,w:R.w,d:R.d});
          { const alongX=R.w>=R.d, L=alongX?R.w:R.d, n=Math.max(1,Math.floor(L/0.9));
            for(let i=0;i<n;i++){ const t=-L/2+(i+0.5)*L/n; for(const s of [-1,1]){
              if(alongX) props.push({k:'chair',x:R.cx+t,z:R.cz+s*(R.d/2+0.3),yaw:s<0?0:Math.PI});
              else props.push({k:'chair',x:R.cx+s*(R.w/2+0.3),z:R.cz+t,yaw:s<0?Math.PI/2:-Math.PI/2}); } } }
          break;
        case 'archivo': S(R.cx,R.cz,R.w,R.d,1.2,'mid'); props.push({k:'lowcab',x:R.cx,z:R.cz,w:R.w,d:R.d}); break;
        case 'mueble': S(R.cx,R.cz,R.w,R.d,1.9,'tall'); props.push({k:'tallcab',x:R.cx,z:R.cz,w:R.w,d:R.d}); break;
        case 'estante': S(R.cx,R.cz,R.w,R.d,2.0,'tall'); props.push({k:'shelf',x:R.cx,z:R.cz,w:R.w,d:R.d,seed:idx}); break;
        case 'repisa': S(R.cx,R.cz,R.w,R.d,1.05,'low'); props.push({k:'shelfdesk',x:R.cx,z:R.cz,w:R.w,d:R.d}); break;
        case 'meson': S(R.cx,R.cz,R.w,R.d,0.92,'low'); props.push({k:'counter',x:R.cx,z:R.cz,w:R.w,d:R.d}); break;
        case 'zona_fuego': S(R.cx,R.cz,R.w,R.d,0.5,'fire',false); props.push({k:'fuego',x:R.cx,z:R.cz,w:R.w,d:R.d,seed:idx}); break; // no se pisa, pero no tapa la vista
        case 'sofa': S(R.cx,R.cz,R.w,R.d,0.85,'sofa'); props.push({k:'sofa',x:R.cx,z:R.cz,w:R.w,d:R.d}); break;
        case 'nucleo': S(R.cx,R.cz,R.w,R.d,3.2,'wall'); props.push({k:'core',x:R.cx,z:R.cz,w:R.w,d:R.d}); break;
        case 'cubiculos': {
          const alongX=R.w>=R.d, L=alongX?R.w:R.d, T2=alongX?R.d:R.w, PT=loft?1.2:2.4, CH=loft?1.05:1.15, n=Math.max(1,Math.floor((L+0.01)/PT)), len=n*PT, dbl=loft||T2>=3.5;
          const P=(u,v)=>alongX?[R.cx+u,R.cz+v]:[R.cx+v,R.cz+u];
          const SZ=(su,sv)=>alongX?[su,sv]:[sv,su];
          const YW=(du,dv)=>{ const d=alongX?[du,dv]:[dv,du]; return Math.atan2(d[0],d[1]); };
          const vs=dbl?0:-1, vmin=dbl?-2:-1, vmax=dbl?2:1;
          const part=(u,v,su,sv)=>{ const [x,z]=P(u,v),[w,d]=SZ(su,sv); S(x,z,Math.max(w,0.1),Math.max(d,0.1),1.32,'part'); props.push({k:'partition',x,z,w,d}); };
          if(loft){ // bancada abierta: solo el separador central, escritorios continuos
            const [x,z]=P(0,vs),[w,d]=SZ(len,0.06); S(x,z,w,d,1.25,'part'); props.push({k:'bench',x,z,w,d});
          } else {
          part(0,vs,len,0.08);
          for(let i=0;i<=n;i++) part(-len/2+i*2.4,(vmin+vmax)/2,0.08,vmax-vmin); }
          for(let i=0;i<n;i++) for(const s of (dbl?[-1,1]:[1])){
            const cu=-len/2+(i+0.5)*PT, [dx,dz]=P(cu,vs+s*0.42), [chx,chz]=P(cu,vs+s*CH);
            const mine=!deskUsed&&Math.hypot(dx-deskP.x,dz-deskP.z)<1.6; if(mine) deskUsed=true;
            const [dw,dd]=SZ(loft?PT-0.03:1.8,0.7); S(dx,dz,dw,dd,0.76,'low');
            props.push({k:'desk',x:dx,z:dz,yaw:YW(0,s),mine,w:loft?PT-0.03:1.8});
            const cx2=mine?(loft?P(cu+0.25,vs+s*1.25):P(cu+0.55,vs+s*1.3)):[chx,chz];
            props.push({k:'chair',x:cx2[0],z:cx2[1],yaw:YW(0,-s)});
            if(!mine&&Math.hypot(chx-deskP.x,chz-deskP.z)>0.95&&hrand(idx,i,s+2)<(it.gente===undefined?0.25:it.gente)){ S(chx,chz,0.6,0.6,1.3,'person'); props.push({k:'worker',x:chx,z:chz,yaw:YW(0,-s),seed:idx*31+i*3+s+2}); }
          }
          break; }
      }
      return;
    }
    // objetos puntuales
    const [w,d]=fpOf(T.w,T.d,it.r), yaw=dirToYaw(it.r);
    if(it.t==='puerta_real'||it.t==='salida'){ const [lw,ld]=fpOf(it.t==='salida'?1.2:0.92,0.07,it.r); S(it.x,it.z,lw,ld,2.2,it.t==='salida'?'exit':'door'); solids[solids.length-1].door=true;
      props.push({k:it.t,x:it.x,z:it.z,yaw,r:it.r,sid:solids.length-1,tiempo:it.tiempo,cierra:it.cierra,jefeCierra:it.jefeCierra===true,abierta:!!it.abierta}); return; }
    if(it.t==='pelota'){ props.push({k:'pelota',x:it.x,z:it.z}); return; } // sin sólido: rueda y rebota con física
    if(it.t==='aseo'){ props.push({k:'npc',rol:'aseo',x:it.x,z:it.z,yaw,anim:'barre',seed:idx,sexo:'m',tono:it.tono,pelo:it.pelo}); return; }
    if(it.t==='npc'){ props.push({k:'npc',x:it.x,z:it.z,yaw,anim:it.anim||'espera',seed:idx,sexo:it.sexo,tono:it.tono,pelo:it.pelo}); return; }
    if(it.t==='fuego'){ S(it.x,it.z,0.9,0.9,0.5,'fire',false); props.push({k:'fuego',x:it.x,z:it.z,w:0.9,d:0.9,seed:idx}); return; } // no se puede pisar, pero no tapa la vista
    if(it.t==='wc'||it.t==='lavamanos'||it.t==='basurero'){ S(it.x,it.z,w,d,T.h,'fixture'); props.push({k:it.t,x:it.x,z:it.z,yaw,r:it.r}); return; }
    if(T.h>0) S(it.x,it.z,w,d,T.h,it.t==='planta'||it.t==='planta_alta'?'plant':it.t==='persona'?'person':T.h>=1.8?'tall':T.h>=1.05?'mid':'low');
    props.push({k:it.t,x:it.x,z:it.z,yaw,r:it.r,text:it.text});
  });
  const o=map.obj;
  if(o.capsule){ const [w,d]=fpOf(0.8,0.45,o.capsule.r); S(o.capsule.x,o.capsule.z,w,d,0.9,'obj'); props.push({k:'capsule',x:o.capsule.x,z:o.capsule.z,yaw:dirToYaw(o.capsule.r)}); }
  o.machines.forEach((q,i)=>{ const [w,d]=fpOf(1.2,0.65,q.r); S(q.x,q.z,w,d,0.92,'obj'); props.push({k:'machine',x:q.x,z:q.z,yaw:dirToYaw(q.r),idx:i}); });
  // NPC: si está sobre (o junto a) una silla libre se sienta en ella, mirando al escritorio; si no, queda de pie
  { const chairs=props.filter(q=>q.k==='chair'), busy=props.filter(q=>q.k==='worker'), taken=new Set();
    for(const n of props.filter(q=>q.k==='npc')){ let best=null, bd=n.rol==='aseo'?0:0.75; // la de aseo siempre está de pie barriendo
      for(const c of chairs){ if(taken.has(c)) continue; if(busy.some(w=>Math.hypot(w.x-c.x,w.z-c.z)<0.15)) continue; const dd=Math.hypot(c.x-n.x,c.z-n.z); if(dd<bd){ bd=dd; best=c; } }
      if(best){ taken.add(best); n.seated=true; n.x=best.x; n.z=best.z; n.yaw=best.yaw; S(n.x,n.z,0.6,0.6,1.3,'person'); }
      else S(n.x,n.z,0.5,0.5,1.75,'person'); } }
  // el escritorio es el punto de inicio: no se arma un mueble aparte
  return {size:{w:W,d:D},solids,props,start:map.start,obj:map.obj,bosses:map.bosses,estilo:loft?'loft':'clasico'};
}

const R={t0:0,t1:1};
function slab(o,d,mn,mx){ if(Math.abs(d)<1e-9) return o>=mn&&o<=mx; let a=(mn-o)/d,b=(mx-o)/d; if(a>b){const t=a;a=b;b=t;} if(a>R.t0)R.t0=a; if(b<R.t1)R.t1=b; return R.t0<=R.t1; }
// para sólidos diagonales se pasa el rayo al sistema local de la pared (u a lo largo, v perpendicular)
function slab2(s,ox,oz,dx,dz){ if(!s.seg) return slab(ox,dx,s.x0,s.x1)&&slab(oz,dz,s.z0,s.z1);
  const rx=ox-s.ax, rz=oz-s.az, lu=rx*s.ux+rz*s.uz, lv=-rx*s.uz+rz*s.ux, du=dx*s.ux+dz*s.uz, dv=-dx*s.uz+dz*s.ux;
  return slab(lu,du,0,s.len)&&slab(lv,dv,-s.r,s.r); }
function segBlocked(solids,ax,ay,az,bx,by,bz){
  for(const s of solids){ if(!s.blocks) continue; R.t0=0; R.t1=1; if(slab(ay,by-ay,0,s.h)&&slab2(s,ax,az,bx-ax,bz-az)) return true; }
  return false;
}
function rayLen(list,ox,oz,dx,dz,max){ let best=max; for(const s of list){ if(s.off) continue; R.t0=0; R.t1=best; if(slab2(s,ox,oz,dx,dz)) best=Math.max(0,R.t0); } return best; }
function pointHits(solids,x,z,rad){ for(const s of solids){ if(s.off) continue;
  if(s.seg){ if(x<s.x0-rad||x>s.x1+rad||z<s.z0-rad||z>s.z1+rad) continue; if(segDist(x,z,s.ax,s.az,s.bx,s.bz).d<rad+s.r) return s; continue; }
  const cx=clamp(x,s.x0,s.x1),cz=clamp(z,s.z0,s.z1); if((x-cx)**2+(z-cz)**2<rad*rad) return s; } return null; }

/* grilla de muros para que el servidor valide los recorridos del ranking: celdas de 0,2 m; bloqueada si su centro queda a menos de 0,1 m de un sólido
   (las puertas cuentan como libres). Bit k = fila*nx+columna, byte k>>3, bit k&7 (el orden de get_bit de Postgres). */
function gridOf(map){ const L=layout(map), sol=L.solids.filter(s=>!s.door), c=0.2, W=L.size.w, D=L.size.d, nx=Math.ceil(W/c), nz=Math.ceil(D/c), x0=-W/2, z0=-D/2;
  const by=new Uint8Array(Math.ceil(nx*nz/8));
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ if(pointHits(sol,x0+(i+0.5)*c,z0+(j+0.5)*c,0.1)){ const k=j*nx+i; by[k>>3]|=1<<(k&7); } }
  let bin=''; for(let i=0;i<by.length;i++) bin+=String.fromCharCode(by[i]);
  return {c,x0,z0,nx,nz,b:btoa(bin)}; }
function validate(map,L){
  const out=[], W=map.size.w, D=map.size.d, hx=W/2, hz=D/2;
  const inMap=(p)=>Math.abs(p.x)<hx-0.2&&Math.abs(p.z)<hz-0.2;
  const st=map.start;
  if(!inMap(st)) out.push({lv:'err',msg:'El punto de inicio está fuera del mapa.',x:st.x,z:st.z});
  else if(pointHits(L.solids,st.x,st.z,0.3)) out.push({lv:'err',msg:'El punto de inicio quedó encima de un objeto.',x:st.x,z:st.z});
  const objs=[]; if(map.obj.capsule) objs.push([map.obj.capsule,'la cápsula']); map.obj.machines.forEach((q,i)=>objs.push([q,map.obj.machines.length>1?'la cafetera '+(i+1):'la cafetera'])); 
  for(const [p,lab] of objs){ if(!inMap(p)) out.push({lv:'err',msg:`${lab[0].toUpperCase()+lab.slice(1)} quedó fuera del mapa.`,x:p.x,z:p.z}); }
  // alcance desde el inicio
  const step=0.25, nx=Math.ceil(W/step), nz=Math.ceil(D/step), ok=new Uint8Array(nx*nz), seen=new Uint8Array(nx*nz);
  const X=i=>-hx+(i+0.5)*step, Z=j=>-hz+(j+0.5)*step;
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) ok[j*nx+i]=pointHits(L.solids,X(i),Z(j),0.3)?0:1;
  let si=clamp(Math.floor((st.x+hx)/step),0,nx-1), sj=clamp(Math.floor((st.z+hz)/step),0,nz-1);
  if(!ok[sj*nx+si]){ let best=null,bd=9; for(let j=Math.max(0,sj-5);j<=Math.min(nz-1,sj+5);j++) for(let i=Math.max(0,si-5);i<=Math.min(nx-1,si+5);i++){ if(ok[j*nx+i]){ const d=Math.hypot(i-si,j-sj); if(d<bd){bd=d;best=[i,j];} } } if(best){si=best[0];sj=best[1];} }
  if(ok[sj*nx+si]){ const q=[sj*nx+si]; seen[q[0]]=1; while(q.length){ const c=q.pop(), i=c%nx, j=(c/nx)|0;
      if(i>0&&ok[c-1]&&!seen[c-1]){seen[c-1]=1;q.push(c-1);} if(i<nx-1&&ok[c+1]&&!seen[c+1]){seen[c+1]=1;q.push(c+1);}
      if(j>0&&ok[c-nx]&&!seen[c-nx]){seen[c-nx]=1;q.push(c-nx);} if(j<nz-1&&ok[c+nx]&&!seen[c+nx]){seen[c+nx]=1;q.push(c+nx);} } }
  const reach=(p,rad)=>{ const i0=Math.max(0,Math.floor((p.x-rad+hx)/step)),i1=Math.min(nx-1,Math.floor((p.x+rad+hx)/step)),j0=Math.max(0,Math.floor((p.z-rad+hz)/step)),j1=Math.min(nz-1,Math.floor((p.z+rad+hz)/step));
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) if(seen[j*nx+i]&&Math.hypot(X(i)-p.x,Z(j)-p.z)<rad) return true; return false; };
  for(const [p,lab] of objs){ if(inMap(p)&&!reach(p,1.5)) out.push({lv:'err',msg:`No se puede llegar a ${lab} desde el inicio.`,x:p.x,z:p.z}); }
  // jefes
  if(!map.bosses.length) out.push({lv:'info',msg:'No hay jefes: no hay a quién esquivar.'});
  map.bosses.forEach(b=>{
    const P=b.path;
    if(!P.length){ out.push({lv:'warn',msg:`${b.name} no tiene paradas. Usa “Ruta de jefe” para dibujarle una.`}); return; }
    if(P.length===1) out.push({lv:'info',msg:`${b.name} tiene una sola parada: se quedará quieto ahí.`,x:P[0].x,z:P[0].z});
    P.forEach((w,i)=>{ if(pointHits(L.solids,w.x,w.z,0.28)) out.push({lv:'err',msg:`La parada ${i+1} de ${b.name} está encima de un objeto.`,x:w.x,z:w.z}); });
    const segs=[]; for(let i=0;i<P.length-1;i++) segs.push([i,i+1]); if(b.loop&&P.length>2) segs.push([P.length-1,0]);
    for(const [a,c] of segs){ const A=P[a],C=P[c], len=Math.hypot(C.x-A.x,C.z-A.z), n=Math.max(1,Math.ceil(len/0.2));
      for(let k=1;k<n;k++){ const t=k/n, x=A.x+(C.x-A.x)*t, z=A.z+(C.z-A.z)*t; if(pointHits(L.solids,x,z,0.26)){ out.push({lv:'err',msg:`La ruta de ${b.name} atraviesa algo entre las paradas ${a+1} y ${c+1}.`,x,z}); break; } } }
    const tall=L.solids;
    P.forEach((w,i)=>{ if(!(w.w>0)&&i!==0) return;
      const dx=st.x-w.x, dz=st.z-w.z, d=Math.hypot(dx,dz); if(d>VIEW.stand) return;
      const yaw=dirToYaw(w.face), a=Math.abs(angDiff(Math.atan2(dx,dz),yaw));
      if(a>VIEW.fov+(w.w>0?w.sweep*D2R:0)) return;
      if(!segBlocked(tall,w.x,1.68,w.z,st.x,1.6,st.z)) out.push({lv:'err',msg:`${b.name} te ve apenas empiezas (desde su parada ${i+1}).`,x:w.x,z:w.z});
    });
  });
  return out;
}

export {
  rectOf, fpOf, LINE_T, lineRect,
  layout, R, segBlocked, rayLen, pointHits,
  gridOf, validate
};
