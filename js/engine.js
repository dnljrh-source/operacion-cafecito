// 3D Three.js engine, level builder, WebAudio SFX/tension synth, physics, HUD, and controls.
import { $, TAU, D2R, clamp, angDiff, turnTo, dirToYaw, VIEW, hrand, fmt, fmt2, K, toast, showScreen } from "./utils.js";
import { LOOKS, LOOK_BY, ORIGINAL, PAGE, segDist, CAFE_DEF, cafeLimpio } from "./maps.js";
import { layout, segBlocked, rayLen, pointHits } from "./geom.js";
import { appState } from "./store.js";

export function createEngine(){
  let renderer;
  try{ renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true}); }catch(e){ $('err').textContent='Tu navegador no tiene WebGL activado: el juego no puede dibujarse, pero el editor sí funciona.'; $('err').hidden=false; return null; }
  const STAND_EYE=1.6, CROUCH_EYE=0.92, CAFE=Object.assign({},CAFE_DEF), SPEED={walk:3.1,run:5.3,crouch:1.7}, SENS=0.0022;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.autoClear=false;
  const scene=new THREE.Scene(); scene.background=new THREE.Color(0xdfe5ea); scene.fog=new THREE.Fog(0xdfe5ea,20,46);
  const camera=new THREE.PerspectiveCamera(72,1,0.05,90); camera.rotation.order='YXZ';
  scene.add(new THREE.HemisphereLight(0xfff6ea,0x7c8492,0.78));
  const sun=new THREE.DirectionalLight(0xfff0d8,0.62); sun.position.set(-8,22,7); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-0.0006; scene.add(sun,sun.target);
  const grad=new THREE.DataTexture(new Uint8Array([105,105,105,255,185,185,185,255,255,255,255,255]),3,1,THREE.RGBAFormat);
  grad.minFilter=grad.magFilter=THREE.NearestFilter; grad.generateMipmaps=false; grad.needsUpdate=true;
  const matCache=new Map(), basicCache=new Map();
  const M=c=>{ if(!matCache.has(c)) matCache.set(c,new THREE.MeshToonMaterial({color:c,gradientMap:grad})); return matCache.get(c); };
  const MB=c=>{ if(!basicCache.has(c)) basicCache.set(c,new THREE.MeshBasicMaterial({color:c})); return basicCache.get(c); };
  const own=m=>{ m.userData.own=true; return m; };
  const BOX=new THREE.BoxGeometry(1,1,1), CYL=new THREE.CylinderGeometry(0.5,0.5,1,12), CONE=new THREE.ConeGeometry(0.5,1,10,1,true), SPHERE=new THREE.SphereGeometry(1,20,14), shared=new Set([BOX,CYL,CONE,SPHERE]);
  let FLAME_TX=null; function flameTex(){ if(FLAME_TX) return FLAME_TX; const c=document.createElement('canvas'); c.width=64; c.height=128; const q=c.getContext('2d');
    const g=q.createRadialGradient(32,92,2,32,80,44); g.addColorStop(0,'rgba(255,255,230,1)'); g.addColorStop(0.35,'rgba(255,200,80,.95)'); g.addColorStop(0.7,'rgba(255,100,20,.55)'); g.addColorStop(1,'rgba(255,60,0,0)');
    q.fillStyle=g; q.beginPath(); q.moveTo(32,4); q.bezierCurveTo(52,40,62,70,58,96); q.bezierCurveTo(54,120,10,120,6,96); q.bezierCurveTo(2,70,12,40,32,4); q.fill(); FLAME_TX=new THREE.CanvasTexture(c); return FLAME_TX; }
  let BALL_TX=null; function ballTex(){ if(BALL_TX) return BALL_TX; // pelota menta con costuras de paneles y parches azules a rayas punteadas
    BALL_TX=canvasTex(1024,512,(q,W,H)=>{ q.fillStyle='#9fd3c6'; q.fillRect(0,0,W,H);
      q.fillStyle='rgba(255,255,255,.28)'; for(let y=3;y<H;y+=7) for(let x=(y/7%2)*3.5;x<W;x+=7){ q.beginPath(); q.arc(x,y,1.3,0,7); q.fill(); }
      const R=46, hx=R*Math.sqrt(3), seam=(x,y)=>{ q.beginPath(); for(let k=0;k<6;k++){ const a=Math.PI/6+k*Math.PI/3; q.lineTo(x+R*Math.cos(a),y+R*Math.sin(a)); } q.closePath(); q.stroke(); };
      q.strokeStyle='#d4efe8'; q.lineWidth=4; for(let r=0,y=0;y<H+R;r++,y+=R*1.5) for(let x=(r%2)*hx/2;x<W+hx;x+=hx) seam(x,y);
      q.strokeStyle='rgba(120,170,160,.35)'; q.lineWidth=1; for(let r=0,y=0;y<H+R;r++,y+=R*1.5) for(let x=(r%2)*hx/2;x<W+hx;x+=hx) seam(x+1.5,y+1.5);
      const parche=(cx,cy,sc)=>{ q.save(); q.beginPath(); q.ellipse(cx,cy,115*sc,85*sc,-0.15,0,7); q.clip();
        for(let i=-8;i<9;i++){ const y=cy+i*11*sc; for(let x=cx-110*sc;x<cx+110*sc;x+=4){ const f=(x-(cx-110*sc))/(220*sc); if(Math.random()>f*1.6) continue; // borde izquierdo deshilachado
          q.fillStyle=Math.random()<0.8?'#1f6fb8':'#2f8fd8'; q.fillRect(x,y-(f>0.45?4.5:2),3.6,f>0.45?9:4); } }
        q.restore(); };
      [[120,140,1],[420,330,1.1],[690,120,0.95],[900,360,1],[260,430,0.8],[560,40,0.7],[60,330,0.8],[1000,110,0.7]].forEach(a=>parche(...a));
    },1,1); return BALL_TX; }
  let SMOKE_TX=null; function smokeTex(){ if(SMOKE_TX) return SMOKE_TX; const c=document.createElement('canvas'); c.width=c.height=64; const q=c.getContext('2d'), g=q.createRadialGradient(32,32,2,32,32,30); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(1,'rgba(255,255,255,0)'); q.fillStyle=g; q.fillRect(0,0,64,64); SMOKE_TX=new THREE.CanvasTexture(c); return SMOKE_TX; }
  let root=null;
  function mk(geo,mat,w,h,d,x,y,z,parent,ns){ const m=new THREE.Mesh(geo,mat); m.scale.set(w,h,d); m.position.set(x,y,z); m.castShadow=!ns; m.receiveShadow=true; (parent||root).add(m); return m; }
  const box=(c,w,h,d,x,y,z,p,ns)=>mk(BOX,typeof c==='number'?M(c):c,w,h,d,x,y,z,p,ns);
  const cyl=(c,w,h,d,x,y,z,p,ns)=>mk(CYL,typeof c==='number'?M(c):c,w,h,d,x,y,z,p,ns);
  const group=(x,z,yaw)=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw||0; root.add(g); return g; };
  let seed=11; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  function canvasTex(w,h,draw,rx,ry){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx||1,ry||1); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; }
  const TEX={
    carpet:canvasTex(256,256,(g,w)=>{ const s=w/2, cols=['#76889b','#6f8195','#7a8c9f','#718397']; for(let i=0;i<2;i++)for(let j=0;j<2;j++){ g.fillStyle=cols[i*2+j]; g.fillRect(i*s,j*s,s,s); }
      for(let k=0;k<900;k++){ g.fillStyle=k%2?'rgba(255,255,255,.05)':'rgba(0,0,0,.06)'; g.fillRect(rnd()*w,rnd()*w,2,2); }
      g.strokeStyle='rgba(0,0,0,.12)'; g.lineWidth=2; g.strokeRect(0,0,w,w); g.beginPath(); g.moveTo(s,0); g.lineTo(s,w); g.moveTo(0,s); g.lineTo(w,s); g.stroke(); }),
    baldosa:canvasTex(128,128,(g,w)=>{ const s=w/2; g.fillStyle='#ebe5d6'; g.fillRect(0,0,w,w); g.fillStyle='#d6ccb8'; g.fillRect(0,0,s,s); g.fillRect(s,s,s,s); g.strokeStyle='rgba(0,0,0,.12)'; g.strokeRect(0,0,w,w); }),
    cemento:canvasTex(128,128,(g,w)=>{ g.fillStyle='#a9a59c'; g.fillRect(0,0,w,w); for(let k=0;k<500;k++){ g.fillStyle=`rgba(0,0,0,${rnd()*.08})`; g.fillRect(rnd()*w,rnd()*w,3,3);} }),
    madera:canvasTex(256,128,(g,w,h)=>{ for(let i=0;i<8;i++){ g.fillStyle=i%2?'#a9764c':'#b5825a'; g.fillRect(0,i*h/8,w,h/8);} g.fillStyle='rgba(0,0,0,.1)'; for(let i=0;i<8;i++) g.fillRect((i*73)%w,i*h/8,2,h/8); }),
    alfombra:canvasTex(512,512,(g,w)=>{ const rows=8, rh=w/rows; for(let r=0;r<rows;r++){ let x=-(r%3)*w/3*0.6;
        while(x<w){ const pw=w*0.55+rnd()*w*0.25, v=Math.round(rnd()*14); g.fillStyle=`rgb(${104+v},${99+v},${93+v})`; g.fillRect(x,r*rh,pw,rh);
          for(let k=0;k<26;k++){ g.fillStyle=rnd()<.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.08)'; g.fillRect(x+rnd()*pw,r*rh+rnd()*rh,8+rnd()*40,1.5); }
          g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(x,r*rh,1.5,rh); x+=pw; }
        g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,r*rh,w,1.5); } }),
    hormigon:canvasTex(256,256,(g,w)=>{ g.fillStyle='#a3a39e'; g.fillRect(0,0,w,w); for(let k=0;k<1400;k++){ const c=rnd(); g.fillStyle=c<.5?`rgba(0,0,0,${rnd()*.07})`:`rgba(255,255,255,${rnd()*.06})`; g.fillRect(rnd()*w,rnd()*w,2+rnd()*5,2+rnd()*3); }
      g.strokeStyle='rgba(60,60,58,.22)'; g.lineWidth=2; g.strokeRect(1,1,w-2,w-2); g.beginPath(); g.moveTo(w/2,0); g.lineTo(w/2,w); g.stroke();
      g.fillStyle='rgba(50,50,48,.25)'; for(const [x,y] of [[20,20],[w-20,20],[20,w-20],[w-20,w-20],[w/2-20,w/2],[w/2+20,w/2]]){ g.beginPath(); g.arc(x,y,3,0,TAU); g.fill(); } }),
    code:canvasTex(512,292,(g,w,h)=>{ g.fillStyle='#1e232c'; g.fillRect(0,0,w,h); g.fillStyle='#262c37'; g.fillRect(0,0,90,h); g.fillStyle='#2f3644'; g.fillRect(0,0,w,18);
      const cols=['#c678dd','#61afef','#98c379','#e5c07b','#abb2bf','#56b6c2']; for(let i=0;i<14;i++){ g.fillStyle='rgba(255,255,255,.18)'; g.fillRect(10,26+i*12,40+rnd()*30,4); }
      for(let i=0;i<22;i++){ let x=104+(i%5===0?0:(1+Math.floor(rnd()*3))*14); const y=28+i*11.5; const n=1+Math.floor(rnd()*4); for(let k=0;k<n;k++){ const ww=18+rnd()*70; g.fillStyle=cols[Math.floor(rnd()*cols.length)]; g.fillRect(x,y,ww,5); x+=ww+7; if(x>w-20) break; } } }),
    city:canvasTex(512,256,(g,w,h)=>{ const sky=g.createLinearGradient(0,0,0,h); sky.addColorStop(0,'#8ccbee'); sky.addColorStop(1,'#e6f3fa'); g.fillStyle=sky; g.fillRect(0,0,w,h);
      let x=0; while(x<w){ const bw=30+rnd()*60, bh=60+rnd()*150; g.fillStyle=rnd()>.5?'#b4c5d3':'#a2b4c4'; g.fillRect(x,h-bh,bw,bh);
        g.fillStyle='rgba(255,255,255,.45)'; for(let yy=h-bh+8;yy<h-6;yy+=14) for(let xx=x+6;xx<x+bw-6;xx+=12) g.fillRect(xx,yy,5,7); x+=bw+4; } })
  };
  /* pantalla de los computadores: tablero tipo Evol */
  function rr(g,x,y,w,h,r,fill,stroke){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=1; g.stroke(); } }
  function drawDashboard(g,W,H){
    const F=(w,sz)=>`${w} ${sz}px Rubik, Arial, sans-serif`;
    g.textBaseline='alphabetic'; g.textAlign='left'; g.lineCap='round'; g.lineJoin='round';
    g.fillStyle='#f1f2f6'; g.fillRect(0,0,W,H);
    g.fillStyle='#2b8fe0'; g.font=F(800,40); g.fillText('Love',30,52);
    const items=['Home','Framework','Herramientas','Administración','Cargas','Reportes','Contratos','Histórico','Análisis proyección','Gestor de Clientes','Cuadros de pago'];
    items.forEach((t,i)=>{ const y=80+i*27; if(i===0) rr(g,6,y-3,140,23,6,'#e3e6ed');
      g.strokeStyle='#3a3f47'; g.lineWidth=1.4; rr(g,14,y+3,12,12,2,null,'#3a3f47');
      g.fillStyle='#2a2f37'; g.font=F(400,11); g.fillText(t,33,y+14);
      if(i>0&&i!==9){ g.beginPath(); g.moveTo(136,y+5); g.lineTo(140,y+9); g.lineTo(136,y+13); g.stroke(); } });
    g.strokeStyle='#d8dbe2'; g.lineWidth=1; g.beginPath(); g.moveTo(0,H-48); g.lineTo(150,H-48); g.stroke();
    g.fillStyle='#1f3a5f'; g.beginPath(); g.arc(22,H-23,14,0,TAU); g.fill();
    g.fillStyle='#ffffff'; g.beginPath(); g.arc(22,H-28,5.5,0,TAU); g.fill(); g.beginPath(); g.ellipse(22,H-14,9,6,0,Math.PI,TAU); g.fill();
    g.fillStyle='#1d2228'; g.font=F(700,12); g.fillText('Aquiles Baeza',41,H-26);
    g.strokeStyle='#5d636d'; g.lineWidth=1.4; g.strokeRect(133,H-30,6,10); g.beginPath(); g.moveTo(136,H-25); g.lineTo(146,H-25); g.moveTo(143,H-28); g.lineTo(146,H-25); g.lineTo(143,H-22); g.stroke();
    rr(g,156,6,W-162,H-44,12,'#ffffff');
    g.strokeStyle='#3a3f47'; g.lineWidth=1.5; rr(g,176,20,14,14,2,null,'#3a3f47'); g.beginPath(); g.moveTo(181,20); g.lineTo(181,34); g.stroke();
    g.beginPath(); g.moveTo(W-62,34); g.lineTo(W-48,34); g.moveTo(W-60,34); g.quadraticCurveTo(W-60,20,W-55,20); g.quadraticCurveTo(W-50,20,W-50,34); g.stroke();
    rr(g,W-60,10,22,11,5,'#e53935'); g.fillStyle='#fff'; g.font=F(700,8); g.fillText('+99',W-57,19);
    g.beginPath(); g.arc(W-28,27,6,0.7,5.6); g.stroke();
    g.strokeStyle='#eceef2'; g.beginPath(); g.moveTo(156,48); g.lineTo(W-6,48); g.stroke();
    const cards=[['Mediciones Cargadas','0 de 397 (0%)','#7eaee3','#ffffff','bars'],['Facturas Suministradoras','0 de 394 (0%)','#8a8a8a','#ffffff','$'],['Facturas Distribuidoras','0 de 397 (0%)','#ffffff','#2a2f37','$'],['Reportes Enviados','0 de 394 (0%)','#7eaee3','#ffffff','doc']];
    const x0=172, gap=14, cwid=(W-x0-16-gap*3)/4;
    cards.forEach(([t,v,bg,fg,ic],i)=>{ const x=x0+i*(cwid+gap), y=60;
      rr(g,x,y,cwid,82,4,bg,bg==='#ffffff'?'#e1e4ea':null);
      g.fillStyle=fg; g.font=F(400,13.5); g.fillText(t,x+12,y+25); g.font=F(700,19); g.fillText(v,x+12,y+61);
      const ix=x+cwid-30, iy=y+58;
      if(ic==='bars'){ for(let k=0;k<3;k++) rr(g,ix-6+k*10,iy-(k===1?24:16),7,k===1?24:16,3,fg); }
      else if(ic==='$'){ g.font=F(700,30); g.fillText('$',ix-4,iy+4); }
      else { g.fillStyle=fg; g.beginPath(); g.moveTo(ix-8,iy-24); g.lineTo(ix+4,iy-24); g.lineTo(ix+10,iy-18); g.lineTo(ix+10,iy+2); g.lineTo(ix-8,iy+2); g.closePath(); g.fill();
        g.beginPath(); g.arc(ix+10,iy,7,0,TAU); g.fill(); g.strokeStyle=bg; g.lineWidth=2; g.beginPath(); g.moveTo(ix+6,iy); g.lineTo(ix+9,iy+3); g.lineTo(ix+14,iy-3); g.stroke(); } });
    rr(g,172,154,330,24,4,'#ffffff','#c7cbd2'); g.fillStyle='#2a2f37'; g.font=F(400,11.5); g.fillText('Todos',180,170);
    g.strokeStyle='#3a3f47'; g.lineWidth=1.4; g.beginPath(); g.moveTo(486,163); g.lineTo(490,167); g.lineTo(494,163); g.stroke();
    g.fillStyle='#3a3f47'; g.font=F(400,12.5); g.fillText('Fecha',516,171);
    rr(g,562,152,130,28,4,'#ffffff','#d4d8de'); g.fillStyle='#2a2f37'; g.textAlign='center'; g.fillText('octubre 2026',627,171); g.textAlign='left';
    rr(g,W-108,152,90,24,4,'#2f95e6'); g.fillStyle='#ffffff'; g.font=F(700,11); g.fillText('Detalles',W-86,168); g.strokeStyle='#fff'; g.lineWidth=1; g.strokeRect(W-100,159,8,9);
    const pw=(W-x0-16-14)/2, py=192, ph=H-44-py-8;
    [['Reportes Preliminares'],['Reportes Definitivos']].forEach(([t],i)=>{ const x=x0+i*(pw+14);
      rr(g,x,py,pw,ph,4,'#ffffff','#e3e5ea'); g.fillStyle='#f7cf00'; g.fillRect(x,py,pw,32);
      g.fillStyle='#ffffff'; g.font=F(800,15.5); g.fillText(t,x+14,py+22);
      rr(g,x+pw-40,py+5,30,22,4,'#2f95e6'); g.fillStyle='#fff'; for(let k=0;k<3;k++){ g.fillRect(x+pw-31,py+11+k*4,2,2); g.fillRect(x+pw-27,py+11+k*4,9,2); }
      g.fillStyle='#4a4f57'; g.font=F(700,10); g.textAlign='center'; g.fillText(t,x+pw/2,py+56);
      const leg=[['Firmados','#2f8fe0'],['Enviados','#7eaee3'],['Pendientes','#8a8a8a']]; let lx=x+pw/2-120;
      g.textAlign='left'; g.font=F(400,10); for(const [n,c] of leg){ g.fillStyle=c; g.fillRect(lx,py+66,26,8); g.fillStyle='#5a5f67'; g.fillText(n,lx+30,py+74); lx+=30+g.measureText(n).width+14; }
      const L=x+44, Rr=x+pw-14, T=py+88, B=py+ph-30;
      g.font=F(400,9.5); g.textAlign='right';
      for(let v=0;v<=400;v+=50){ const yy=B-(B-T)*v/400; g.strokeStyle='#ececec'; g.lineWidth=1; g.beginPath(); g.moveTo(L,yy); g.lineTo(Rr,yy); g.stroke(); g.fillStyle='#6a6f77'; g.fillText(String(v),L-6,yy+3); }
      g.strokeStyle='#cfd2d8'; g.beginPath(); g.moveTo(L,T); g.lineTo(L,B); g.stroke();
      const bx=L+(Rr-L)*0.65, bw=(Rr-L)*0.24, bt=B-(B-T)*397/400; g.fillStyle='#8a8a8a'; g.fillRect(bx,bt,bw,B-bt);
      g.fillStyle='#5a5f67'; g.textAlign='center'; g.fillText('octubre 2026',(L+Rr)/2,B+16); g.textAlign='left'; });
  }
  const screenCanvas=document.createElement('canvas'); screenCanvas.width=1024; screenCanvas.height=585;
  drawDashboard(screenCanvas.getContext('2d'),1024,585);
  const screenTex=new THREE.CanvasTexture(screenCanvas); screenTex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const screenMat=new THREE.MeshBasicMaterial({map:screenTex}), codeMat=new THREE.MeshBasicMaterial({map:TEX.code});
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ drawDashboard(screenCanvas.getContext('2d'),1024,585); screenTex.needsUpdate=true; }).catch(()=>{});
  const FLOOR_SCALE={carpet:2,baldosa:1,cemento:1.7,madera:2.2,alfombra:4.8};
  function floorPlane(key,w,d,x,z,y){ const t=TEX[key].clone(); t.needsUpdate=true; const s=FLOOR_SCALE[key]; t.repeat.set(w/s,d/s);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),own(new THREE.MeshToonMaterial({color:0xffffff,map:t,gradientMap:grad})));
    m.rotation.x=-Math.PI/2; m.position.set(x,y,z); m.receiveShadow=true; root.add(m); return m; }
  const signs=[];
  function signMesh(text,x,y,z,yaw,w,bg){
    const c=document.createElement('canvas'); c.width=512; c.height=128;
    const draw=()=>{ const g=c.getContext('2d'); g.fillStyle=bg||'#2b3442'; g.fillRect(0,0,512,128); g.fillStyle='#fff';
      let fs=60; g.font=`800 ${fs}px Rubik, Arial, sans-serif`; while(g.measureText(text).width>470&&fs>24){ fs-=4; g.font=`800 ${fs}px Rubik, Arial, sans-serif`; }
      g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,256,68); };
    draw(); const t=new THREE.CanvasTexture(c);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),own(new THREE.MeshBasicMaterial({map:t}))); m.position.set(x,y,z); m.rotation.y=yaw; root.add(m); signs.push({draw,t});
  }
  function snapWall(x,z,yaw,solids,off){
    const bx=-Math.sin(yaw), bz=-Math.cos(yaw); const list=solids.filter(s=>s.h>=2.5);
    const t=rayLen(list,x+Math.sin(yaw)*0.4,z+Math.cos(yaw)*0.4,bx,bz,1.6);
    if(t<1.6) return [x+Math.sin(yaw)*0.4+bx*(t-off),z+Math.cos(yaw)*0.4+bz*(t-off)];
    return [x,z];
  }

  /* personajes */
  function person(o,parent){
    const g=new THREE.Group(), inner=new THREE.Group(); g.add(inner);
    const legL=new THREE.Group(), legR=new THREE.Group(); legL.position.set(-0.12,0.9,0); legR.position.set(0.12,0.9,0); inner.add(legL,legR);
    for(const L of [legL,legR]){ box(o.pants,0.2,0.84,0.24,0,-0.42,0,L); box(o.shoes||0x2a2522,0.22,0.1,0.32,0,-0.86,0.04,L); }
    box(o.pants,0.5,0.14,0.28,0,0.92,0,inner);
    const tw=o.wide?0.62:0.54; box(o.top,tw,0.62,0.32,0,1.27,0,inner);
    if(o.shirt) box(o.shirt,0.17,0.34,0.02,0,1.4,0.16,inner,true);
    if(o.tie) box(o.tie,0.07,0.34,0.03,0,1.34,0.175,inner,true);
    const armL=new THREE.Group(), armR=new THREE.Group(); armL.position.set(-(tw/2+0.08),1.54,0); armR.position.set(tw/2+0.08,1.54,0); inner.add(armL,armR);
    for(const A of [armL,armR]){ box(o.top,0.16,0.58,0.18,0,-0.28,0,A); box(o.skin,0.13,0.12,0.15,0,-0.62,0,A); }
    const head=new THREE.Group(); head.position.set(0,1.58,0); inner.add(head);
    const dark=new THREE.Color(o.skin).multiplyScalar(0.86).getHex();
    box(o.skin,0.15,0.1,0.15,0,0.04,0,head); box(o.skin,0.42,0.44,0.4,0,0.3,0,head); box(dark,0.07,0.09,0.07,0,0.26,0.22,head,true);
    for(const s of [-1,1]){ box(0x1d1d1f,0.06,0.07,0.02,s*0.1,0.33,0.205,head,true); const b=box(o.hairC,0.12,0.03,0.02,s*0.1,0.41,0.208,head,true); b.rotation.z=o.angry?s*0.32:-s*0.05; }
    box(0x7a3b30,0.13,0.03,0.02,0,0.16,0.205,head,true);
    if(o.hair==='bald'){ for(const s of [-1,1]) box(o.hairC,0.04,0.18,0.3,s*0.215,0.33,-0.04,head); box(o.hairC,0.44,0.16,0.05,0,0.31,-0.205,head); }
    else { const hl=o.hair==='long'; box(o.hairC,0.45,0.12,0.43,0,0.56,-0.01,head); box(o.hairC,0.45,hl?0.62:0.28,0.08,0,hl?0.2:0.38,-0.19,head);
      if(hl) for(const s of [-1,1]) box(o.hairC,0.05,0.5,0.22,s*0.225,0.26,-0.08,head); // pelo largo hasta los hombros
      if(o.hair==='bun'){ box(o.hairC,0.22,0.3,0.2,0,0.72,-0.16,head); box(o.hairC,0.16,0.12,0.15,0,0.9,-0.16,head); } // moño alto
      if(o.hair==='cola'){ box(o.hairC,0.1,0.06,0.1,0,0.46,-0.25,head); box(o.hairC,0.13,0.46,0.1,0,0.2,-0.28,head); } // cola de caballo
      if(o.hair==='jopo'){ box(o.hairC,0.36,0.14,0.2,0,0.66,0.1,head); box(o.hairC,0.3,0.1,0.15,0,0.74,0.04,head); } }
    if(o.mustache) box(o.hairC,0.22,0.05,0.03,0,0.21,0.212,head,true);
    if(o.beard){ box(o.hairC,0.4,0.11,0.05,0,0.12,0.19,head,true); box(o.hairC,0.18,0.05,0.03,0,0.21,0.212,head,true); for(const s of [-1,1]) box(o.hairC,0.04,0.2,0.3,s*0.215,0.2,-0.02,head,true); }
    if(o.glasses) for(const s of [-1,1]){ box(0x15161a,0.14,0.11,0.01,s*0.1,0.33,0.212,head,true); box(MB(0xcfeaf8),0.1,0.07,0.01,s*0.1,0.33,0.218,head,true); }
    (parent||root).add(g);
    return {g,inner,legL,legR,armL,armR,head};
  }

  /* objetos del nivel */
  let WALL=0xebe5d9, CORE=0xebe5d9, loft=false; const PART=0x7f93a8, TOPC=0xd9dde2;
  /* cielo loft adaptado al plano: ductos, cañerías y lámparas solo donde hay espacio libre, separados de muros y vidrios */
  function buildCeiling(W,D,hx,hz){
    const tall=LV.solids.filter(s=>s.h>=2.5), walls=tall.filter(s=>s.blocks), G=0.5, nx=Math.ceil(W/G), nz=Math.ceil(D/G);
    // zona interior del edificio: se inunda desde el inicio pasando por vidrios (así entra el hall de ascensores) pero no por muros
    const inside=new Uint8Array(nx*nz), idx=(i,j)=>j*nx+i, cx=i=>-hx+(i+0.5)*G, cz=j=>-hz+(j+0.5)*G;
    const free=(i,j)=>!pointHits(walls,cx(i),cz(j),0.12);
    const si=clamp(Math.floor((LV.start.x+hx)/G),0,nx-1), sj=clamp(Math.floor((LV.start.z+hz)/G),0,nz-1), q=[[si,sj]]; inside[idx(si,sj)]=1;
    while(q.length){ const [i,j]=q.pop(); for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const u=i+a,v=j+b; if(u<0||v<0||u>=nx||v>=nz||inside[idx(u,v)]||!free(u,v)) continue; inside[idx(u,v)]=1; q.push([u,v]); } }
    const isIn=(x,z)=>{ const i=Math.floor((x+hx)/G), j=Math.floor((z+hz)/G); return i>=0&&j>=0&&i<nx&&j<nz&&inside[idx(i,j)]===1; };
    const ok=(x,z,clr)=>isIn(x,z)&&!pointHits(tall,x,z,clr);
    // tramos libres a lo largo de x (o de z) con cierta holgura
    function runs(along,fixed,clr,minLen){ const out=[]; let a=null; const lim=along==='x'?hx:hz, step=0.25;
      for(let t=-lim+0.3;t<=lim-0.3+1e-6;t+=step){ const good=along==='x'?ok(t,fixed,clr):ok(fixed,t,clr);
        if(good&&a===null) a=t; if((!good||t+step>lim-0.3)&&a!==null){ const b=good?t:t-step; if(b-a>=minLen) out.push([a,b]); a=null; } } return out; }
    const total=r=>r.reduce((s,[a,b])=>s+b-a,0);
    // ductos: hasta 2 filas con más recorrido libre, separadas al menos 5 m
    const cand=[]; for(let z=-hz+1;z<=hz-1;z+=0.5) cand.push([z,runs('x',z,0.8,2.5)]);
    cand.sort((A,B)=>total(B[1])-total(A[1])); const ductZ=[];
    for(const [z,r] of cand){ if(ductZ.length>=2||total(r)<6) break; if(ductZ.some(d=>Math.abs(d.z-z)<5)) continue; ductZ.push({z,r}); }
    for(const {z,r} of ductZ) for(const [a,b] of r){ const L=b-a+0.3, m=(a+b)/2; box(0xb9bdc1,L,0.42,0.75,m,2.92,z,null,true);
      for(let x=a;x<=b;x+=1.5) box(0x9ea3a8,0.04,0.44,0.77,x,2.92,z,null,true); for(const e of [a-0.15,b+0.15]) box(0xa7acb1,0.05,0.46,0.79,e,2.92,z,null,true);
      for(let x=a+1.2;x<b-0.6;x+=4.5) box(0x7e848a,0.5,0.03,0.3,x,2.695,z,null,true); }
    const nearDuct=(z,m)=>ductZ.some(d=>Math.abs(d.z-z)<m);
    // cañerías rojas: filas principales a lo largo de x y ramales a lo largo de z
    const pc=[]; for(let z=-hz+1.2;z<=hz-1.2;z+=0.5){ if(nearDuct(z,0.9)) continue; pc.push([z,runs('x',z,0.35,3)]); }
    pc.sort((A,B)=>total(B[1])-total(A[1])); const pipeZ=[];
    for(const [z,r] of pc){ if(pipeZ.length>=3||total(r)<6) break; if(pipeZ.some(p=>Math.abs(p.z-z)<3.5)) continue; pipeZ.push({z,r}); }
    for(const {z,r} of pipeZ) for(const [a,b] of r){ const m=cyl(0xb52a33,0.12,b-a,0.12,(a+b)/2,3.0,z,null,true); m.rotation.z=Math.PI/2; }
    for(let x=-hx+3;x<hx-1;x+=6.5) for(const [a,b] of runs('z',x,0.35,2.5)){ const m=cyl(0xb52a33,0.08,b-a,0.08,x,2.94,(a+b)/2,null,true); m.rotation.x=Math.PI/2;
      for(let z=a+0.8;z<b-0.4;z+=3.5) cyl(0xb52a33,0.05,0.18,0.05,x,2.83,z,null,true); }
    // lámparas lineales: grilla regular; si no cabe, se corre un poco o se omite
    const fits=(x,z)=>{ if(nearDuct(z,0.75)) return false; for(let u=-1.15;u<=1.151;u+=0.575) if(!ok(x+u,z,0.4)) return false; return true; };
    for(let z=-hz+1.6;z<hz-0.8;z+=3.2) for(let x=-hx+2.2;x<hx-1;x+=3.4){
      let pz=null; for(const dz of [0,0.6,-0.6,1.2,-1.2]) if(fits(x,z+dz)){ pz=z+dz; break; } if(pz===null) continue;
      box(0x1b1c1f,2.3,0.07,0.12,x,2.55,pz,null,true); box(MB(0xfffaf0),2.26,0.012,0.08,x,2.512,pz,null,true);
      for(const sd of [-1,1]) box(0x222326,0.012,0.6,0.012,x+sd*0.95,2.88,pz,null,true); }
  }
  function winFace(cx,cz,len,yaw,sd){ // ventanal visto desde un lado: ciudad, cortinas blancas, perfiles
    const g=new THREE.Group(); g.position.set(cx,0,cz); g.rotation.y=yaw; root.add(g);
    const t=TEX.city.clone(); t.needsUpdate=true; t.repeat.set(Math.max(0.3,len/6),1);
    const city=new THREE.Mesh(new THREE.PlaneGeometry(len,2.55),own(new THREE.MeshBasicMaterial({map:t}))); city.position.set(0,1.6,0); g.add(city);
    const n=Math.max(1,Math.round(len/1.5)), pw=len/n;
    for(let i=0;i<n;i++){ const bh=0.55+hrand(sd,i,5)*0.95; box(MB(0xf3f2ec),pw-0.04,bh,0.01,-len/2+(i+0.5)*pw,2.87-bh/2,0.02,g,true); box(0xdad8d0,pw-0.04,0.05,0.04,-len/2+(i+0.5)*pw,2.87-bh,0.03,g,true); }
    for(let i=0;i<=n;i++) box(0x4c5158,0.06,2.6,0.05,-len/2+i*pw,1.6,0.03,g,true);
    box(0x4c5158,len,0.06,0.06,0,0.32,0.03,g,true); box(0x4c5158,len,0.06,0.06,0,2.9,0.03,g,true); box(0xe9e7e1,len,0.32,0.06,0,0.16,0.01,g,true); }

  function shelfBoxes(g,len,alongZ,sd){ let k=0; for(let i=0;i<len*2;i++) for(const y of [0.07,0.72,1.37]){ k++; if(hrand(sd,i,k)<0.35) continue;
      const off=-len/2+0.3+i*0.5; if(off>len/2-0.2) continue; const bw=0.3+hrand(sd,k,1)*0.12, bh=0.25+hrand(sd,k,2)*0.25;
      box([0xc9a46b,0xb88d55,0xdedad0,0x8fb3c9][i%4],alongZ?0.36:bw,bh,alongZ?bw:0.36,alongZ?0:off,y+bh/2,alongZ?off:0,g); } }
  let machineLeds=[], doors=[], alarm=null, navG=null, fires=[], npcs=[], balls=[], heldBall=null;
  function buildProp(p,L){
    switch(p.k){
      case 'floor': floorPlane(p.mat,p.w,p.d,p.x,p.z,0.006+Math.min(p.order,200)*0.00005); break;
      case 'wall': box(WALL,p.w,3.2,p.d,p.x,1.6,p.z); break;
      case 'diag': { const g=new THREE.Group(); g.position.set(p.x,0,p.z); g.rotation.y=p.rot; root.add(g); const len=p.len, t=p.th;
        if(p.t==='muro') box(WALL,len,3.2,t,0,1.6,0,g);
        else if(p.t==='tabique'){ box(PART,len,1.28,t,0,0.64,0,g); box(TOPC,len+0.02,0.04,t+0.02,0,1.3,0,g); }
        else if(p.t==='vidrio'){ const m=new THREE.Mesh(BOX,own(new THREE.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0.2,depthWrite:false}))); m.scale.set(len,3.1,0.04); m.position.set(0,1.55,0); m.renderOrder=3; g.add(m);
          const n=Math.max(1,Math.round(len/1.75)); for(let i=0;i<=n;i++) box(0x5c6570,0.07,3.2,0.07,-len/2+i*len/n,1.6,0,g,true); for(const y of [0.04,3.12]) box(0x5c6570,len,0.07,0.07,0,y,0,g,true); }
        else if(p.t==='ventana'){ box(0xeeede8,len,3.2,t,0,1.6,0,g); const off=t/2+0.012;
          const ux=Math.cos(p.rot), uz=-Math.sin(p.rot), n1x=uz, n1z=-ux; // normales a cada lado
          winFace(p.x+n1x*off,p.z+n1z*off,len,Math.atan2(n1x,n1z),p.seed); winFace(p.x-n1x*off,p.z-n1z*off,len,Math.atan2(-n1x,-n1z),p.seed+1); }
        break; }
      case 'glass': { const mat=own(new THREE.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0.2,depthWrite:false}));
        const m=new THREE.Mesh(BOX,mat); m.scale.set(p.alongX?p.len:0.04,3.1,p.alongX?0.04:p.len); m.position.set(p.x,1.55,p.z); m.renderOrder=3; root.add(m);
        const n=Math.max(1,Math.round(p.len/1.75)); for(let i=0;i<=n;i++){ const t=-p.len/2+i*p.len/n; box(0x5c6570,0.07,3.2,0.07,p.x+(p.alongX?t:0),1.6,p.z+(p.alongX?0:t),null,true); }
        for(const y of [0.04,3.12]) box(0x5c6570,p.alongX?p.len:0.07,0.07,p.alongX?0.07:p.len,p.x,y,p.z,null,true); break; }
      case 'partition': box(PART,p.w,1.28,p.d,p.x,0.64,p.z); box(TOPC,p.w+0.02,0.04,p.d+0.02,p.x,1.3,p.z); break;
      case 'bench': box(0xe8eded,p.w,0.5,p.d,p.x,1.0,p.z); box(0xbfc5ca,p.w+0.02,0.025,p.d+0.02,p.x,1.26,p.z,null,true); box(0xf1f1ef,p.w,0.72,0.04,p.x,0.36,p.z,null,true); break;
      case 'window': { box(0xeeede8,p.w,3.2,p.d,p.x,1.6,p.z); const off=(p.alongX?p.d:p.w)/2+0.012;
        if(p.alongX){ winFace(p.x,p.z+off,p.len,0,p.seed); winFace(p.x,p.z-off,p.len,Math.PI,p.seed+1); } else { winFace(p.x+off,p.z,p.len,Math.PI/2,p.seed); winFace(p.x-off,p.z,p.len,-Math.PI/2,p.seed+1); } break; }
      case 'pizarra': { const g=group(p.x,p.z,p.yaw); for(const s of [-1,1]){ box(0xdfe2e5,0.05,1.8,0.05,s*0.8,0.9,0,g); box(0xbfc4c9,0.06,0.04,0.55,s*0.8,0.03,0,g); }
        box(0xf7f8f8,1.5,1.05,0.03,0,1.3,0,g); box(0xc7ccd1,1.56,0.04,0.05,0,0.76,0.03,g,true); box(0xdde3ea,1.56,0.04,0.05,0,1.83,0,g,true);
        for(let i=0;i<7;i++) box(MB([0x2a4fb0,0x2a4fb0,0x1f3b8a,0xb03a3a][i%4]),0.25+hrand(i,3,1)*0.45,0.018,0.005,-0.45+hrand(i,2,2)*0.25+(i>3?0.55:0),1.7-(i%4)*0.18,0.02,g,true);
        box(MB(0xe53935),0.04,0.04,0.01,-0.62,1.76,0.02,g,true); box(MB(0xfbc02d),0.04,0.04,0.01,-0.2,1.76,0.02,g,true); box(MB(0x1e63d6),0.04,0.04,0.01,0.1,1.76,0.02,g,true); box(0x2a55c8,0.1,0.04,0.05,0.35,0.8,0.05,g,true); break; }
      case 'puerta': { const [x,z]=snapWall(p.x,p.z,p.yaw,L.solids,0.03); const g=group(x,z,p.yaw), wc=/^WC/i.test(p.text||'');
        if(/^ASCENSOR$/i.test(p.text||'')){ box(0x5d636a,1.4,2.35,0.06,0,1.175,0,g,true); for(const sd of [-1,1]) box(0xc3c9cf,0.58,2.15,0.04,sd*0.295,1.075,0.03,g,true); box(0x30353b,0.012,2.15,0.05,0,1.075,0.03,g,true);
          box(MB(0x15171a),0.36,0.14,0.02,0,2.5,0.03,g,true); box(MB(0xff9a1f),0.08,0.07,0.01,-0.08,2.5,0.045,g,true); box(0x9aa1a8,0.1,0.22,0.02,0.85,1.15,0.02,g,true); box(MB(0xe9f2ff),0.04,0.04,0.01,0.85,1.2,0.035,g,true); break; }
        box(0x4c5158,1.05,2.2,0.05,0,1.1,0,g,true); box(wc?0x8d939b:0xc49a6c,0.92,2.1,0.05,0,1.05,0.02,g,true); box(0xd6d9dc,0.04,0.04,0.14,0.36,1.0,0.07,g,true);
        if(p.text){ const c=document.createElement('canvas'); c.width=128; c.height=128; const q=c.getContext('2d'); q.fillStyle=wc?'#2b3442':'#ffffff'; q.fillRect(0,0,128,128);
          q.fillStyle=wc?'#ffffff':'#2b3442'; let fs=wc?54:30; q.font=`800 ${fs}px Rubik, Arial, sans-serif`; while(q.measureText(p.text).width>116&&fs>12){ fs-=2; q.font=`800 ${fs}px Rubik, Arial, sans-serif`; } q.textAlign='center'; q.textBaseline='middle'; q.fillText(p.text,64,66);
          const tx=new THREE.CanvasTexture(c), m=new THREE.Mesh(new THREE.PlaneGeometry(0.3,0.3),own(new THREE.MeshBasicMaterial({map:tx}))); m.position.set(0,1.62,0.05); g.add(m);
          if(wc){ const c2=document.createElement('canvas'); c2.width=128; c2.height=192; const q2=c2.getContext('2d'); q2.fillStyle='#2b3442'; q2.fillRect(0,0,128,192); q2.strokeStyle='#ffffff'; q2.lineWidth=6; q2.strokeRect(8,8,112,176);
            q2.fillStyle='#ffffff'; q2.font='800 50px Rubik, Arial, sans-serif'; q2.textAlign='center'; q2.textBaseline='middle'; q2.fillText('W',64,62); q2.fillText('C',64,124);
            const bm=own(new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c2)})); for(const sd of [1,-1]){ const bl=new THREE.Mesh(new THREE.PlaneGeometry(0.28,0.42),bm); bl.position.set(-0.35+sd*0.004,2.5,0.19); bl.rotation.y=sd*Math.PI/2; g.add(bl); }
            box(0x3a3f47,0.03,0.03,0.36,-0.35,2.73,0.18,g,true); } }
        break; }
      case 'sofa': { const alongX=p.w>=p.d, len=alongX?p.w:p.d, dep=alongX?p.d:p.w, walls=L.solids.filter(q=>q.h>=2.5);
        const nx=alongX?0:1, nz=alongX?1:0, dp=rayLen(walls,p.x,p.z,nx,nz,6), dn=rayLen(walls,p.x,p.z,-nx,-nz,6), back=dp<dn?1:-1; // respaldo hacia el muro más cercano
        const g=group(p.x,p.z,alongX?(back>0?Math.PI:0):(back>0?-Math.PI/2:Math.PI/2)); // en el grupo: largo en x, frente hacia +z
        const BASE=0x6b4226, CUSH=0x8b5a33, BACK=0x5e3a21, arm=Math.min(0.2,len*0.12), inner=len-2*arm;
        box(BASE,len,0.28,dep,0,0.18,0,g); box(0x2b1d14,len-0.1,0.06,dep-0.1,0,0.03,0,g,true);
        const n=Math.max(1,Math.round(inner/0.75)); for(let i=0;i<n;i++){ const cw=inner/n; box(CUSH,cw-0.03,0.14,dep*0.72,-inner/2+cw*(i+0.5),0.39,dep*0.1,g); box(CUSH,cw-0.03,0.42,0.16,-inner/2+cw*(i+0.5),0.67,-dep/2+0.26,g); }
        box(BACK,len,0.62,0.18,0,0.58,-dep/2+0.09,g); for(const sd of [-1,1]) box(BACK,arm,0.58,dep,sd*(len/2-arm/2),0.37,0,g);
        for(const sx of [-1,1]) for(const sz of [-1,1]) cyl(0x2b1d14,0.06,0.06,0.06,sx*(len/2-0.08),0.03,sz*(dep/2-0.08),g,true); break; }
      case 'puerta_real': case 'salida': { const ex=p.k==='salida', DW=ex?1.2:0.92, g=group(p.x,p.z,p.yaw), FR=ex?0x5a6068:0x4c5158;
        for(const sd of [-1,1]) box(FR,0.06,2.26,0.16,sd*(DW/2+0.03),1.13,0,g); box(FR,DW+0.12,0.08,0.16,0,2.24,0,g);
        const piv=new THREE.Group(); piv.position.set(-DW/2,0,0); g.add(piv);
        box(ex?0xa9b1b8:0xc49a6c,DW-0.01,2.17,0.05,DW/2,1.09,0,piv);
        if(ex){ for(const sz of [1]){ box(0xd32f2f,DW*0.78,0.07,0.06,DW/2,1.02,sz*0.06,piv,true); box(0x8a9096,0.05,0.12,0.06,DW*0.14,1.02,sz*0.05,piv,true); box(0x8a9096,0.05,0.12,0.06,DW*0.86,1.02,sz*0.05,piv,true); }
          const c=document.createElement('canvas'); c.width=256; c.height=96; const q=c.getContext('2d'); q.fillStyle='#1f9d55'; q.fillRect(0,0,256,96); q.fillStyle='#fff'; q.font='800 52px Rubik, Arial, sans-serif'; q.textAlign='center'; q.textBaseline='middle'; q.fillText('SALIDA',128,50);
          const tx=new THREE.CanvasTexture(c), m=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.23),own(new THREE.MeshBasicMaterial({map:tx}))); m.position.set(0,2.5,0.155); g.add(m); // letrero solo por el frente (hacia donde mira en el editor)
          box(0x30353b,0.66,0.27,0.05,0,2.5,0.125,g,true);
          box(WALL,DW+0.12,0.94,0.22,0,2.73,0,g); } // muro sobre la puerta de emergencia hasta el cielo
        else { for(const sz of [-1,1]) box(0xd6d9dc,0.04,0.04,0.12,DW-0.1,1.0,sz*0.06,piv,true); }
        if(!ex){ // vidrio fijo sobre la puerta hasta el cielo
          const gm=new THREE.Mesh(BOX,own(new THREE.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0.22,depthWrite:false}))); gm.scale.set(DW+0.12,0.92,0.03); gm.position.set(0,2.74,0); gm.renderOrder=3; g.add(gm);
          for(const sd of [-1,1]) box(FR,0.06,0.96,0.12,sd*(DW/2+0.03),2.72,0,g,true); box(FR,DW+0.12,0.05,0.12,0,3.175,0,g,true); }
        doors.push({piv,ex,sid:p.sid,x:p.x,z:p.z,yaw:p.yaw,ang:0,target:0,open:false,hold:0,tiempo:p.tiempo>0?p.tiempo:2,cierra:p.cierra>0?p.cierra:0,jefeCierra:!!p.jefeCierra,openT:0,abierta:!!p.abierta}); break; }
      case 'puerta_vidrio': { const len=p.len, g=group(p.x,p.z,p.yaw), FR=0x5c6570, two=len>=1.5, lw=two?len/2:len;
        const glass=()=>own(new THREE.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0.24,depthWrite:false}));
        for(const sd of [-1,1]) box(FR,0.06,3.2,0.12,sd*(len/2+0.03),1.6,0,g); box(FR,len+0.12,0.06,0.12,0,2.25,0,g,true); box(FR,len+0.12,0.05,0.12,0,3.175,0,g,true);
        { const m=new THREE.Mesh(BOX,glass()); m.scale.set(len,0.9,0.03); m.position.set(0,2.73,0); m.renderOrder=3; g.add(m); } // vidrio fijo arriba
        const pivs=[]; for(const sd of (two?[-1,1]:[-1])){ const piv=new THREE.Group(); piv.position.set(sd*len/2,0,0); g.add(piv); const cx=-sd*lw/2;
          const m=new THREE.Mesh(BOX,glass()); m.scale.set(lw-0.03,2.12,0.025); m.position.set(cx,1.1,0); m.renderOrder=3; piv.add(m);
          for(const y of [0.06,2.16]) box(FR,lw-0.02,0.05,0.04,cx,y,0,piv,true); box(FR,0.04,2.15,0.04,-sd*0.02,1.1,0,piv,true); box(FR,0.04,2.15,0.04,-sd*(lw-0.03),1.1,0,piv,true);
          for(const sz of [-1,1]) box(0xd6d9dc,0.03,0.5,0.03,-sd*(lw-0.12),1.05,sz*0.05,piv,true);
          pivs.push({p:piv,s:-sd}); }
        doors.push({pivs,ex:false,glass:true,sid:p.sid,x:p.x,z:p.z,yaw:p.yaw,len,ang:0,target:0,open:false,hold:0,abierta:!!p.abierta}); break; }
      case 'fuego': { const g=group(p.x,p.z,0), W=Math.max(0.4,p.w), D=Math.max(0.4,p.d), area=W*D;
        const glow=new THREE.Mesh(BOX,own(new THREE.MeshBasicMaterial({color:0xff5a1f,transparent:true,opacity:0.55,depthWrite:false,blending:THREE.AdditiveBlending}))); glow.scale.set(W,0.01,D); glow.position.set(0,0.012,0); glow.renderOrder=3; g.add(glow);
        const parts=[], n=Math.round(Math.min(90,Math.max(12,area*14)));
        for(let i=0;i<n;i++){ const sp=new THREE.Sprite(own(new THREE.SpriteMaterial({map:flameTex(),color:0xffd27a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))); sp.material.userData.keepMap=true; sp.renderOrder=4; g.add(sp);
          parts.push({sp,t:Math.random(),v:0.55+Math.random()*0.5,x:(Math.random()-0.5)*W*0.92,z:(Math.random()-0.5)*D*0.92,s:0.55+Math.random()*0.5,ph:Math.random()*6.3}); }
        const smoke=[], ns=Math.round(Math.min(18,Math.max(6,area*2.5)));
        for(let i=0;i<ns;i++){ const sp=new THREE.Sprite(own(new THREE.SpriteMaterial({map:smokeTex(),color:0x3a3a3a,transparent:true,opacity:0,depthWrite:false}))); sp.material.userData.keepMap=true; g.add(sp); smoke.push({sp,t:i/ns,x:(Math.random()-0.5)*W*0.7,z:(Math.random()-0.5)*D*0.7}); }
        const light=new THREE.PointLight(0xff8a3a,0.7,4+Math.sqrt(area)*1.5,2); light.position.set(0,0.8,0); g.add(light);
        fires.push({glow,parts,smoke,light,W,D,seed:p.seed}); break; }
      case 'wc': { const g=group(p.x,p.z,p.yaw), W=0xf4f6f7;
        cyl(W,0.3,0.36,0.34,0,0.18,0.08,g); cyl(W,0.4,0.06,0.48,0,0.39,0.1,g); box(0xe7eaec,0.38,0.03,0.44,0,0.43,0.1,g,true);
        box(W,0.44,0.4,0.2,0,0.62,-0.24,g); box(0xe7eaec,0.47,0.04,0.22,0,0.84,-0.24,g,true); box(0xb8c0c7,0.07,0.025,0.03,0.12,0.87,-0.2,g,true); break; }
      case 'lavamanos': { const g=group(p.x,p.z,p.yaw), W=0xf4f6f7;
        cyl(W,0.16,0.72,0.16,0,0.36,-0.05,g); box(W,0.56,0.16,0.44,0,0.8,0.02,g); box(0xdfe6ea,0.44,0.03,0.3,0,0.885,0.05,g,true);
        cyl(0xb8c0c7,0.04,0.2,0.04,0,0.98,-0.14,g,true); box(0xb8c0c7,0.03,0.03,0.12,0,1.07,-0.09,g,true);
        box(MB(0xcfe3ee),0.5,0.66,0.02,0,1.5,-0.24,g,true); box(0x9aa3ab,0.54,0.7,0.015,0,1.5,-0.25,g,true); break; }
      case 'basurero': { const g=group(p.x,p.z,p.yaw); cyl(0x6f7780,0.34,0.52,0.34,0,0.26,0,g); cyl(0x4a5058,0.36,0.04,0.36,0,0.53,0,g,true); cyl(0x30353b,0.3,0.01,0.3,0,0.551,0,g,true); box(0x30353b,0.12,0.03,0.08,0,0.03,0.2,g,true); break; }
      case 'extintor': { const g=group(p.x,p.z,p.yaw); cyl(0xc62828,0.18,0.55,0.18,0,0.3,0,g); cyl(0x2a2d33,0.08,0.08,0.08,0,0.62,0,g); box(0x2a2d33,0.14,0.03,0.03,0.05,0.66,0,g); box(MB(0xffffff),0.1,0.12,0.005,0,0.32,0.091,g,true); break; }
      case 'desk': { const g=group(p.x,p.z,p.yaw);
        if(loft){ const w=p.w||1.8;
          box(0xe8dcc8,w-0.04,0.04,0.72,0,0.74,0,g); for(const s of [-1,1]){ box(0xf4f4f2,0.05,0.72,0.05,s*(w/2-0.1),0.36,0.3,g); box(0xf4f4f2,0.05,0.04,0.64,s*(w/2-0.1),0.02,0,g); }
          const side=1; box(0xf1f1ef,0.42,0.6,0.56,side*(w/2-0.27),0.31,0.02,g); for(const y of [0.15,0.33,0.5]) box(0xc4c8cc,0.28,0.015,0.01,side*(w/2-0.27),y,0.305,g,true);
          const mw=w<1.5?0.5:0.6, mo=w<1.5?0.26:0.34; box(0x2a2d33,0.05,0.26,0.05,0,0.88,-0.3,g); box(0x2a2d33,mo*2+0.04,0.03,0.04,0,1.0,-0.26,g,true);
          for(const [mx,mat] of [[-mo,screenMat],[mo,codeMat]]){ box(0x16181c,mw,mw*0.6,0.035,mx,1.1,-0.21,g); box(mat,mw-0.04,mw*0.6-0.05,0.006,mx,1.105,-0.19,g,true); }
          box(0x2b2e33,0.4,0.02,0.14,0,0.77,0.1,g); box(0x2b2e33,0.07,0.02,0.1,0.28,0.77,0.12,g,true);
          if(p.mine){ box(MB(0xffe066),0.08,0.08,0.006,-0.08,1.22,-0.188,g,true); box(MB(0xff9fb0),0.07,0.07,0.006,-mo-0.2,0.98,-0.188,g,true); box(0xf4f1ea,0.2,0.02,0.1,-w/2+0.18,0.78,0.15,g); }
          else { if(rnd()<0.55) cyl(rnd()<.5?0xf4f1ea:0x5d8aa8,0.08,0.1,0.08,w/2-0.14,0.81,0.14,g); if(rnd()<0.35) cyl(MB(0xcfe6f2),0.08,0.24,0.08,-w/2+0.12,0.88,-0.05,g); }
          break; }
        box(0xcfae84,1.8,0.05,0.7,0,0.74,0,g); box(0xaeb7c0,0.05,0.72,0.66,-0.86,0.36,0,g); box(0xaeb7c0,0.05,0.72,0.66,0.86,0.36,0,g); box(0xa3acb5,1.7,0.42,0.03,0,0.5,-0.32,g);
        box(0x2a2d33,0.62,0.38,0.04,0,1.08,-0.18,g); box(0x2a2d33,0.06,0.2,0.06,0,0.86,-0.19,g); box(0x2a2d33,0.26,0.02,0.18,0,0.77,-0.18,g);
        box(screenMat,0.56,0.32,0.006,0,1.08,-0.158,g,true); box(0xe9ebee,0.45,0.02,0.15,0,0.775,0.12,g);
        if(p.mine){ box(MB(0xffe066),0.08,0.08,0.006,0.33,1.25,-0.154,g,true); box(MB(0xff9fb0),0.07,0.07,0.006,-0.335,0.95,-0.154,g,true); box(0xf4f1ea,0.24,0.02,0.1,-0.6,0.78,0.15,g); }
        else { if(rnd()<0.6) cyl(rnd()<.5?0xf4f1ea:0x5d8aa8,0.08,0.1,0.08,0.55,0.82,0.1,g); if(rnd()<0.6) box(0xf7f7f2,0.3,0.03,0.22,-0.55,0.78,0.05,g); }
        break; }
      case 'chair': { const g=group(p.x,p.z,p.yaw);
        if(loft){ box(0x1c1e22,0.52,0.08,0.5,0,0.48,0,g); box(0x26292e,0.48,0.62,0.05,0,0.86,-0.24,g); box(0x1c1e22,0.3,0.14,0.07,0,1.3,-0.25,g); box(0x1c1e22,0.03,0.4,0.03,0,1.12,-0.27,g);
          for(const s of [-1,1]) box(0x1c1e22,0.05,0.04,0.28,s*0.27,0.66,0.02,g); cyl(0x8c9097,0.06,0.4,0.06,0,0.24,0,g);
          for(let k=0;k<5;k++){ const b=box(0x2a2c30,0.06,0.04,0.32,Math.sin(k*1.2566)*0.16,0.04,Math.cos(k*1.2566)*0.16,g); b.rotation.y=k*1.2566; } break; }
        box(0x30343b,0.5,0.08,0.5,0,0.48,0,g); box(0x30343b,0.5,0.55,0.07,0,0.82,-0.24,g);
        cyl(0x7d8590,0.06,0.42,0.06,0,0.24,0,g); box(0x50565f,0.5,0.04,0.08,0,0.03,0,g); box(0x50565f,0.08,0.04,0.5,0,0.03,0,g); break; }
      case 'persona': { buildProp({k:'chair',x:p.x,z:p.z,yaw:p.yaw},L); const w=person({skin:0xe7b994,top:0xa8456a,pants:0x2f3340,hairC:0x3b2418,hair:'long',shirt:0xf3ece6});
        w.g.position.set(p.x,0.5-0.9*0.92,p.z); w.inner.scale.setScalar(0.92); w.g.rotation.y=p.yaw; w.legL.rotation.x=w.legR.rotation.x=-Math.PI/2; w.armL.rotation.x=w.armR.rotation.x=-1.1; workers.push(w); break; }
      case 'pelota': { const BR=0.17, mat=own(new THREE.MeshToonMaterial({map:ballTex(),gradientMap:grad})); mat.userData.keepMap=true;
        const m=new THREE.Mesh(new THREE.SphereGeometry(1,28,20),mat); m.scale.setScalar(BR); m.castShadow=true; m.receiveShadow=true; root.add(m);
        balls.push({m,x0:p.x,z0:p.z,x:p.x,y:BR,z:p.z,vx:0,vy:0,vz:0,R:BR,held:false,cd:0}); m.position.set(p.x,BR,p.z); break; }
      case 'npc': { const i=p.seed||0, TONO={rubio:[0xf3cfae,0xd9b25a],moreno:[0xc68e62,0x3b2a20],negro:[0x6b4630,0x161414]}[p.tono], muj=p.sexo==='m', hom=p.sexo==='h';
        const aseo=p.rol==='aseo', w=person(aseo?{skin:TONO?TONO[0]:[0xf1c9a5,0xc68e62,0x8d5a3b][i%3],top:0x2f6fb8,pants:0x24569a,shirt:0x2f6fb8,hairC:TONO?TONO[1]:[0x3b2a20,0x1c1b1f,0x8a5a2b][i%3],hair:p.pelo||'bun'}:{skin:TONO?TONO[0]:[0xf1c9a5,0xd9a37e,0xb07c57,0x8d5a3b][i%4],top:[0x4a90b8,0xc0504d,0x6aa86d,0xe2b93b,0x8e6ac8,0x2f6f73][i%6],pants:[0x3d4452,0x2a2f3a,0x6b5a45][i%3],
          hairC:TONO?TONO[1]:[0x3b2a20,0x1c1b1f,0x8a5a2b,0xc8a15a][i%4],hair:p.pelo?p.pelo:muj?'bun':hom?['top','bald','top'][i%3]:['top','long','bun','bald'][i%4],glasses:i%5===2,beard:!muj&&i%7===3});
        if(p.seated){ w.g.position.set(p.x,0.5-0.9*0.92,p.z); w.inner.scale.setScalar(0.92); w.g.rotation.y=p.yaw; w.legL.rotation.x=w.legR.rotation.x=-Math.PI/2; w.armL.rotation.x=w.armR.rotation.x=-1.1; workers.push(w); }
        else { w.g.position.set(p.x,0,p.z); w.g.rotation.y=p.yaw; const n={w,anim:p.anim,ph:i*1.37,yaw:p.yaw,x:p.x,z:p.z};
          if(aseo){ const br=new THREE.Group(); br.position.set(0,1.05,0.32); w.inner.add(br); // escoba: palo de madera + cabezal con cerdas
            const palo=box(0xb07a45,0.035,1.14,0.035,0,-0.5,0.273,br,true); palo.rotation.x=-0.5; box(0x6b4a2a,0.3,0.06,0.1,0,-0.97,0.53,br,true); box(0xd8b04a,0.42,0.1,0.11,0,-1.0,0.56,br,true); n.broom=br; }
          npcs.push(n); }
        break; }
      case 'worker': { const i=workers.length, w=person({skin:[0xf1c9a5,0xd9a37e,0xb07c57][i%3],top:[0x5aa469,0xd17a3f,0x6d6aa8,0xe2b93b,0x4a90b8][i%5],pants:0x3d4452,hairC:[0x3b2a20,0x1c1b1f,0x8a5a2b][i%3],hair:i%2?'top':'long'});
        w.g.position.set(p.x,0.5-0.9*0.92,p.z); w.inner.scale.setScalar(0.92); w.g.rotation.y=p.yaw; w.legL.rotation.x=w.legR.rotation.x=-Math.PI/2; w.armL.rotation.x=w.armR.rotation.x=-1.1; workers.push(w); break; }
      case 'table': box(0xcfae84,p.w,0.05,p.d,p.x,0.74,p.z); for(const sx of [-1,1]) for(const sz of [-1,1]) box(0x6b5440,0.07,0.72,0.07,p.x+sx*(p.w/2-0.1),0.36,p.z+sz*(p.d/2-0.1)); break;
      case 'lowcab': box(0x9aa5b1,p.w,1.2,p.d,p.x,0.6,p.z); box(0xb7c0ca,p.w+0.02,0.04,p.d+0.02,p.x,1.2,p.z,null,true); break;
      case 'tallcab': box(0x9aa5b1,p.w,1.9,p.d,p.x,0.95,p.z); box(0x7d8794,p.w*0.9,0.04,p.d+0.01,p.x,1.6,p.z,null,true); break;
      case 'shelf': { const alongZ=p.d>p.w, len=alongZ?p.d:p.w, g=group(p.x,p.z,0);
        for(const y of [0.05,0.7,1.35,1.98]) box(0x6b7480,p.w,0.04,p.d,0,y,0,g);
        for(const s of [-1,1]) box(0x59616c,alongZ?p.w:0.05,2.0,alongZ?0.05:p.d,alongZ?0:s*len/2,1.0,alongZ?s*len/2:0,g);
        shelfBoxes(g,len,alongZ,p.seed); break; }
      case 'shelfdesk': box(0xe8dcc8,p.w,0.04,p.d,p.x,1.04,p.z); box(0x3a3f47,p.w*0.9,0.02,p.d*0.9,p.x,1.01,p.z,null,true); break;
      case 'counter': box(0xdedad0,p.w,0.9,p.d,p.x,0.45,p.z); box(0x3a3f47,p.w+0.04,0.05,p.d+0.04,p.x,0.93,p.z); break;
      case 'planta': case 'planta_alta': { const tall=p.k==='planta_alta', h=tall?1.25:0.65; cyl(0xc56a3f,0.5,0.45,0.5,p.x,0.22,p.z);
        for(let i=0;i<5;i++){ const l=box(i%2?0x4f9a58:0x3f8a4d,0.18,h*(0.7+rnd()*0.3),0.18,p.x+(rnd()-.5)*0.3,0.45+h*0.4,p.z+(rnd()-.5)*0.3); l.rotation.set((rnd()-.5)*0.7,rnd()*3,(rnd()-.5)*0.7); } break; }
      case 'pilar': box(loft?0xb5b2ab:0xd9d3c7,0.6,3.2,0.6,p.x,1.6,p.z); break;
      case 'dispensador': box(0xe6e8eb,0.4,1.0,0.4,p.x,0.5,p.z); box(MB(0xbfe3f5),0.3,0.38,0.3,p.x,1.2,p.z,null,true); break;
      case 'maquina': { const g=group(p.x,p.z,p.yaw); box(0xc0392b,1.1,1.95,0.75,0,0.975,0,g); box(MB(0xfff4c7),0.7,1.1,0.02,-0.12,1.25,0.38,g,true); box(0x2a2d33,0.2,0.5,0.02,0.4,1.1,0.38,g,true); break; }
      case 'refri': { const g=group(p.x,p.z,p.yaw); box(0xe9edf0,0.75,1.95,0.8,0,0.975,0,g); box(0x3a3f47,0.03,0.8,0.02,0.3,1.3,0.41,g,true); box(0xc9cfd5,0.75,0.02,0.01,0,1.3,0.405,g,true); break; }
      case 'fotocopiadora': { const g=group(p.x,p.z,p.yaw); box(0xe3e3e0,1.0,1.0,0.8,0,0.5,0,g); box(0xcfd2d6,0.9,0.2,0.7,0,1.1,0,g); box(0x2a2d33,0.25,0.03,0.15,0.3,1.21,0.2,g,true); break; }
      case 'impresora': { const g=group(p.x,p.z,p.yaw); box(0xcfae84,1.6,0.05,0.7,0,0.74,0,g); for(const s of [-1,1]) box(0xaeb7c0,0.05,0.72,0.66,s*0.76,0.36,0,g);
        box(0xe9ebee,0.6,0.35,0.5,-0.3,0.93,0,g); box(0x3a3f47,0.5,0.02,0.4,-0.3,1.11,0,g,true); break; }
      case 'cajas': box(0xb88d55,0.9,0.8,0.9,p.x,0.4,p.z); box(0xc9a46b,0.7,0.4,0.7,p.x,1.0,p.z); break;
      case 'tele': { const [x,z]=snapWall(p.x,p.z,p.yaw,L.solids,0.05); const g=group(x,z,p.yaw); box(0x2a2d33,2.0,1.2,0.06,0,1.7,0,g,true); box(MB(0x5aa7d8),1.84,1.05,0.01,0,1.7,0.035,g,true); box(MB(0xffffff),0.6,0.08,0.01,-0.4,1.9,0.042,g,true); break; }
      case 'letrero': { // se pega al muro de atrás solo si está cerca; si no (p. ej. sobre una puerta) cuelga del cielo
        const bx=-Math.sin(p.yaw), bz=-Math.cos(p.yaw), near=rayLen(L.solids.filter(s=>s.h>=2.5),p.x+Math.sin(p.yaw)*0.4,p.z+Math.cos(p.yaw)*0.4,bx,bz,1.6)<1.0;
        const [x,z]=near?snapWall(p.x,p.z,p.yaw,L.solids,0.04):[p.x,p.z]; const t=String(p.text||'');
        if(!near){ const w=Math.min(2.4,Math.max(1.2,t.length*0.13)), ux=Math.cos(p.yaw), uz=-Math.sin(p.yaw); for(const sd of [-1,1]) box(0x2a2d33,0.012,0.55,0.012,x+ux*sd*w*0.4,2.93,z+uz*sd*w*0.4,null,true); } const sw=Math.min(2.4,Math.max(1.2,t.length*0.13)); signMesh(t||' ',x,2.7-sw/8,z,p.yaw,sw,/COCINA/i.test(t)?'#8a3b2f':/^LOVE$/i.test(t)?'#2b8fe0':/EVACUACI|SALIDA/i.test(t)?'#1f8a4c':'#2b3442'); break; }
      case 'capsule': { const g=group(p.x,p.z,p.yaw); box(0x8d97a3,0.8,0.9,0.45,0,0.45,0,g); box(0xd8452f,0.42,0.26,0.32,0,1.03,0.02,g); box(0xfff1d6,0.24,0.12,0.02,0,1.04,0.185,g,true);
        for(let i=0;i<3;i++) cyl(0xd8452f,0.06,0.04,0.06,-0.1+i*0.1,1.18,0.08,g); break; }
      case 'machine': { const g=group(p.x,p.z,p.yaw); box(loft?0xf3f3f1:0xdedad0,1.2,0.9,0.65,0,0.45,0,g); box(loft?0xe0cfb2:0x3a3f47,1.24,0.05,0.69,0,0.93,0,g);
        box(0x2d2f36,0.42,0.55,0.42,0,1.23,-0.05,g); box(0x44474f,0.3,0.18,0.12,0,1.28,0.17,g); box(0x9aa0a8,0.3,0.03,0.25,0,0.97,0.15,g);
        machineLeds[p.idx||0]=box(MB(0xffb020),0.05,0.05,0.02,0.12,1.46,0.165,g,true); box(0xe0533d,0.3,0.08,0.02,0,1.08,0.165,g,true); break; }
      case 'core': box(CORE,p.w,3.2,p.d,p.x,1.6,p.z); break;
      case 'exterior': break;
    }
  }

  /* jefes y conos */
  function labelTex(ch,color){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
    g.fillStyle=color; g.beginPath(); g.arc(64,64,54,0,TAU); g.fill(); g.lineWidth=8; g.strokeStyle='#1a1a1a'; g.stroke();
    g.fillStyle='#1a1a1a'; g.font='800 84px Rubik, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(ch,64,70); return new THREE.CanvasTexture(c); }
  const TEX_Q=labelTex('?','#ffd54a'), TEX_X=labelTex('!','#ff4a3d');
  const CN=28;
  function makeCone(op){ const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array((CN+2)*3),3));
    const idx=[]; for(let i=1;i<=CN;i++) idx.push(0,i,i+1); geo.setIndex(idx);
    const m=new THREE.Mesh(geo,own(new THREE.MeshBasicMaterial({color:0xffd54a,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide}))); m.frustumCulled=false; m.renderOrder=2; root.add(m); return m; }

  /* estado */
  let LV=null, solids=[], tall=[], low=[], bosses=[], workers=[], inter=[], OBJP=null, STEPS=[], found=-1, working=0, checked=new Set(), levelKey=null, levelJSON='';
  let current={key:'original',name:ORIGINAL.name,fromEditor:false,onExit:null};
  const REINICIOS={'2026-12-03':'-r1'}; // días en que se reinició el ranking: la mejor marca guardada en el navegador vuelve a cero
  const P={x:0,z:0,yaw:0,pitch:0,eye:STAND_EYE,crouch:false,running:false,moving:false,noisy:false,capsule:false,coffee:false,brew:0,brewing:false,bob:0,warned:false};
  const game={state:'menu',time:0,catcher:null,overlay:false,spotted:0,maxS:0,seen:false};
  const keys={};
  let run={ruta:[],next:0,seq:0}, runSeq=0; // recorrido para validar el puntaje en el servidor
  const R2=v=>Math.round(v*100)/100;
  function rec(){ const s=[R2(game.time),R2(P.x),R2(P.z),(P.capsule?1:0)|(P.coffee?2:0)], l=run.ruta[run.ruta.length-1];
    if(l&&l[0]>=s[0]) run.ruta[run.ruta.length-1]=s; else run.ruta.push(s); }
  let ghost=false, ghostUsed=false, ghostInit=false; // modo fantasma: solo en dev, tecla G
  function setGhost(v){ ghost=v; if(v) ghostUsed=true; const el=document.getElementById('ghostBadge'); if(el){ el.hidden=!v; } }
  const markerGeo=new THREE.OctahedronGeometry(0.16,0), markerMat=new THREE.MeshBasicMaterial({color:0xffcf3f,depthTest:false,transparent:true,opacity:0.95});
  const markers=[0,1,2,3,4,5].map(()=>{ const m=new THREE.Mesh(markerGeo,markerMat); m.renderOrder=20; m.scale.y=1.4; m.visible=false; scene.add(m); return m; });

  /* rendimiento: fusiona todo lo que no se mueve en unas pocas mallas (una por material y tipo de sombra).
     Pasa de miles de órdenes de dibujo por cuadro a unas decenas. Quedan aparte: jefes, gente, NPC, pelotas, puertas, fuego, luces de cafetera y vidrios. */
  function batchStatic(){ if(!root) return;
    const dyn=new Set(), add=o=>{ if(o) dyn.add(o); };
    bosses.forEach(b=>add(b.g)); workers.forEach(w=>add(w.g)); npcs.forEach(n=>add(n.w&&n.w.g)); balls.forEach(b=>add(b.m));
    fires.forEach(f=>{ add(f.glow); add(f.glow&&f.glow.parent); add(f.light); });
    doors.forEach(d=>{ add(d.piv); (d.pivs||[]).forEach(x=>add(x&&x.p||x)); }); // las hojas de vidrio vienen envueltas: {p:grupo,s} machineLeds.forEach(add);
    root.updateMatrixWorld(true);
    const grupos=new Map();
    (function walk(o){ if(dyn.has(o)) return; for(const c of o.children) walk(c);
      if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||Array.isArray(o.material)||!o.visible||o.renderOrder) return;
      const mt=o.material, g=o.geometry; if(!mt||mt.transparent||!g||!g.isBufferGeometry) return; // con un solo material, los grupos de caras (cajas, cilindros) no importan
      const sig=Object.keys(g.attributes).sort().join(','); if(sig!=='normal,position,uv'&&sig!=='normal,position') return;
      if(g.attributes.position.isInterleavedBufferAttribute||g.attributes.normal.isInterleavedBufferAttribute) return;
      const k=mt.uuid+'|'+o.castShadow+'|'+o.receiveShadow+'|'+sig;
      let G=grupos.get(k); if(!G){ G={mt,cs:o.castShadow,rs:o.receiveShadow,uv:sig.includes('uv'),list:[]}; grupos.set(k,G); } G.list.push(o); })(root);
    const v=new THREE.Vector3(), nm=new THREE.Matrix3(); let antes=0, despues=0;
    for(const G of grupos.values()){ antes+=G.list.length; if(G.list.length<2){ despues+=G.list.length; continue; }
      let nv=0, ni=0; for(const o of G.list){ const g=o.geometry; nv+=g.attributes.position.count; ni+=g.index?g.index.count:g.attributes.position.count; }
      const pos=new Float32Array(nv*3), nor=new Float32Array(nv*3), uv=G.uv?new Float32Array(nv*2):null, idx=new Uint32Array(ni); let vo=0, io=0;
      for(const o of G.list){ const g=o.geometry, P=g.attributes.position, N=g.attributes.normal, U=g.attributes.uv, m=o.matrixWorld, flip=m.determinant()<0; nm.getNormalMatrix(m);
        for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(m); pos[(vo+i)*3]=v.x; pos[(vo+i)*3+1]=v.y; pos[(vo+i)*3+2]=v.z;
          v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize(); nor[(vo+i)*3]=v.x; nor[(vo+i)*3+1]=v.y; nor[(vo+i)*3+2]=v.z;
          if(uv){ uv[(vo+i)*2]=U.getX(i); uv[(vo+i)*2+1]=U.getY(i); } }
        const n=g.index?g.index.count:P.count;
        for(let t=0;t<n;t+=3){ const a=g.index?g.index.getX(t):t, b=g.index?g.index.getX(t+1):t+1, c=g.index?g.index.getX(t+2):t+2;
          idx[io++]=vo+a; if(flip){ idx[io++]=vo+c; idx[io++]=vo+b; } else { idx[io++]=vo+b; idx[io++]=vo+c; } }
        vo+=P.count; o.parent.remove(o); }
      const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nor,3)); if(uv) geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      geo.setIndex(new THREE.BufferAttribute(idx,1)); geo.computeBoundingSphere();
      const mm=new THREE.Mesh(geo,G.mt); mm.castShadow=G.cs; mm.receiveShadow=G.rs; mm.matrixAutoUpdate=false; root.add(mm); despues++; }
    workers.forEach(w=>w.g.traverse(o=>{ if(o.isMesh) o.castShadow=false; })); // la gente sentada casi no proyecta sombra visible bajo el escritorio
    root.updateMatrixWorld(true);
    // desglose de lo que queda por dibujar (diagnóstico de rendimiento)
    const cuenta={}; let tot=0; const cat=o=>{ for(let p=o;p;p=p.parent){ if(bosses.some(b=>b.g===p)) return 'jefes'; if(workers.some(w=>w.g===p)) return 'gente sentada'; if(npcs.some(n=>n.w&&n.w.g===p)) return 'npc'; if(doors.some(d=>d.piv===p||(d.pivs||[]).includes(p))) return 'puertas'; } return 'resto'; };
    root.traverse(o=>{ if(o.isMesh||o.isSprite||o.isPoints||o.isLine){ tot++; const k=cat(o)+(o.isMesh?(o.material&&o.material.transparent?' (transparente)':''):' ('+o.type+')'); cuenta[k]=(cuenta[k]||0)+1; } });
    return {antes,despues,objetos:tot,cuenta,personas:{jefes:bosses.length,sentados:workers.length,npc:npcs.length}}; }
  function clearLevel(){ if(!root) return; scene.remove(root);
    root.traverse(o=>{ if(o.geometry&&!shared.has(o.geometry)) o.geometry.dispose(); const m=o.material; if(m&&m.userData&&m.userData.own){ if(m.map&&!m.userData.keepMap) m.map.dispose(); m.dispose(); } });
    root=null; }
  function buildLevel(map){
    clearLevel(); root=new THREE.Group(); scene.add(root); signs.length=0; workers=[]; machineLeds=[]; doors=[]; alarm=null; navG=null; fires=[]; npcs=[]; balls=[]; heldBall=null; seed=11;
    LV=layout(map); Object.assign(CAFE,cafeLimpio(map.obj&&map.obj.cafe)); solids=LV.solids; tall=solids.filter(s=>s.blocks&&s.h>=1.8); low=solids.filter(s=>s.blocks&&s.h>=1.1);
    const W=LV.size.w, D=LV.size.d, hx=W/2, hz=D/2, big=Math.max(W,D);
    loft=LV.estilo==='loft'; WALL=loft?0xf0efeb:0xebe5d9; CORE=loft?0x76797c:WALL;
    scene.background.setHex(loft?0xd9dde0:0xdfe5ea); scene.fog.color.setHex(loft?0xd9dde0:0xdfe5ea);
    floorPlane(loft?'alfombra':'carpet',W,D,0,0,0);
    box(WALL,W+0.3,3.2,0.3,0,1.6,-hz); box(WALL,W+0.3,3.2,0.3,0,1.6,hz); box(WALL,0.3,3.2,D+0.3,-hx,1.6,0); box(WALL,0.3,3.2,D+0.3,hx,1.6,0);
    if(loft){
      const ct=TEX.hormigon.clone(); ct.needsUpdate=true; ct.repeat.set(W/3,D/3);
      const ceil=new THREE.Mesh(new THREE.PlaneGeometry(W+0.4,D+0.4),own(new THREE.MeshToonMaterial({color:0xffffff,map:ct,gradientMap:grad}))); ceil.rotation.x=Math.PI/2; ceil.position.set(0,3.2,0); root.add(ceil);
      buildCeiling(W,D,hx,hz);
      for(const [cx,cz,len,ry] of [[0,-hz+0.16,W-0.4,0],[0,hz-0.16,W-0.4,Math.PI],[-hx+0.16,0,D-0.4,Math.PI/2],[hx-0.16,0,D-0.4,-Math.PI/2]]) winFace(cx,cz,len,ry,(cx+cz)*3|0);
    } else {
    const ceil=new THREE.Mesh(new THREE.PlaneGeometry(W+0.4,D+0.4),M(0xf2f1ec)); ceil.rotation.x=Math.PI/2; ceil.position.set(0,3.2,0); root.add(ceil);
    for(let x=-hx+2;x<=hx-1.5;x+=4) for(let z=-hz+2;z<=hz-1.5;z+=4.5) box(MB(0xfffbef),1.2,0.03,0.6,x,3.18,z,null,true);
    for(const [zz,ry] of [[-hz+0.16,0],[hz-0.16,Math.PI]]){ const x0=-hx+0.4,x1=hx-0.4,w=x1-x0,t=TEX.city.clone(); t.needsUpdate=true; t.repeat.set(w/5,1);
      const m=new THREE.Mesh(new THREE.PlaneGeometry(w,1.6),own(new THREE.MeshBasicMaterial({map:t}))); m.position.set(0,1.85,zz); m.rotation.y=ry; root.add(m);
      const dz=ry===0?0.03:-0.03; for(let x=x0;x<=x1+0.01;x+=1.6) box(0xd7d1c5,0.07,1.6,0.05,x,1.85,zz+dz,null,true);
      box(0xd7d1c5,w,0.08,0.18,0,1.03,zz+dz*2,null,true); box(0xd7d1c5,w,0.06,0.05,0,2.66,zz+dz,null,true); }
    }
    for(const p of LV.props) buildProp(p,LV);
    Object.assign(sun.shadow.camera,{left:-big*0.8,right:big*0.8,top:big*0.7,bottom:-big*0.7,near:1,far:70}); sun.shadow.camera.updateProjectionMatrix();
    scene.fog.far=Math.max(46,big*1.5);
    bosses=LV.bosses.filter(b=>b.path.length).map(def=>{
      const L=LOOK_BY[def.look]||LOOKS[0], p=person(L.look); p.inner.scale.setScalar(0.95);
      const spr=new THREE.Sprite(own(new THREE.SpriteMaterial({map:TEX_Q,depthTest:false,transparent:true}))); spr.material.userData.keepMap=true;
      spr.scale.set(0.45,0.45,1); spr.position.set(0,2.45,0); spr.renderOrder=10; spr.visible=false; p.g.add(spr);
      const path=def.path.map(w=>({x:w.x,z:w.z,w:w.w,yaw:dirToYaw(w.face),sweep:(w.sweep||0)*D2R}));
      return Object.assign({},p,{name:def.name,role:L.role,lines:L.lines,speed:def.speed,loop:def.loop,path,spr,cone:makeCone(0.12),coneIn:makeCone(0.2),
        x:0,z:0,yaw:0,i:0,dir:1,state:'walk',t:0,ph:0,wph:0,base:0,susp:0,lost:9,lx:0,lz:0,seeing:false,cd:0});
    });
    const o=LV.obj;
    const ms=o.machines;
    OBJP={capsule:o.capsule?{x:o.capsule.x,y:1.85,z:o.capsule.z}:null,machines:ms.map(q=>({x:q.x,y:2.1,z:q.z})),desk:{x:LV.start.x,y:1.75,z:LV.start.z}};
    inter=[];
    for(const b of balls) inter.push({get x(){ return b.x; },get z(){ return b.z; },r:1.5,prompt:()=>heldBall||b.y>1.7?null:'Agarrar la pelota',ready:()=>!heldBall,act(){ heldBall=b; b.held=true; b.vx=b.vy=b.vz=0; sfx.pick(); toast('E o clic para lanzarla',1.6); }});
    for(const d of doors){ d.solid=solids[d.sid];
      if(!d.ex) inter.push({x:d.x,z:d.z,r:Math.max(1.7,(d.len||0)/2+0.9),prompt:()=>d.open?'Cerrar la puerta':'Abrir la puerta',ready:()=>true,act(){ setDoor(d,!d.open,P.x,P.z); }});
      else { const front=()=>((P.x-d.x)*Math.sin(d.yaw)+(P.z-d.z)*Math.cos(d.yaw))>0; // solo se abre desde el lado del letrero SALIDA
        inter.push({x:d.x,z:d.z,r:1.7,hold:true,prompt:()=>d.open?null:front()?'Mantén E para abrir la puerta de emergencia (suena la alarma)':'Esta puerta solo se abre desde el otro lado',ready:()=>!d.open&&front(),
        holdStep(dt){ const T=d.tiempo||2; d.held=true; d.hold=Math.min(1,d.hold+dt/T); if(Math.floor((d.hold-dt/T)*6)!==Math.floor(d.hold*6)) sfx.brew(); if(d.hold>=1) openExit(d); },progress:()=>d.hold}); } }
    if(o.capsule) inter.push({x:o.capsule.x,z:o.capsule.z,r:1.9,prompt:()=>P.capsule||P.coffee?null:'Tomar una cápsula de café',ready:()=>!P.capsule&&!P.coffee,
      act(){ P.capsule=true; rec(); sfx.pick(); toast(ms.length>1&&found<0?'Cápsula en mano. Ahora, encuentra la cafetera con café.':'Cápsula en mano. Ahora, a la cafetera.'); }});
    ms.forEach((q,i)=>inter.push({x:q.x,z:q.z,r:1.9,get hold(){ return found===i; },
      prompt:()=>{ if(P.coffee) return null; if(found===i) return o.capsule&&!P.capsule?'Tiene café, pero te falta la cápsula':'Mantén E para preparar el café'; if(checked.has(i)) return 'Esta cafetera no tiene café'; return 'Revisar si esta cafetera tiene café'; },
      ready:()=>{ if(P.coffee) return false; if(found===i) return !o.capsule||P.capsule; return !checked.has(i); },
      act(){ if(found===i||checked.has(i)) return; if(i===working){ found=i; sfx.pick(); toast(o.capsule&&!P.capsule?'¡Esta tiene café! Ahora te falta la cápsula.':'¡Esta tiene café! Mantén E para prepararlo.'); }
        else { checked.add(i); sfx.empty(); toast('Sin café. Prueba otra cafetera.'); } }}));
    inter.push({x:LV.start.x,z:LV.start.z,r:1.7,prompt:()=>P.coffee?'Dejar el café en tu escritorio':'Tu escritorio. Falta el café…',ready:()=>P.coffee,act(){ win(); }});
    hud.cap.hidden=!o.capsule;
    STEPS=[];
    if(o.capsule) STEPS.push({label:'Saca una cápsula de café',done:()=>P.capsule||P.coffee,targets:()=>[OBJP.capsule]});
    if(ms.length>1) STEPS.push({label:'Encuentra la cafetera que tiene café',done:()=>found>=0||P.coffee,targets:()=>OBJP.machines.filter((q,i)=>!checked.has(i))});
    STEPS.push({label:'Prepara el café',done:()=>P.coffee,targets:()=>[OBJP.machines[Math.max(0,found)]]});
    STEPS.push({label:'Vuelve a tu escritorio',done:()=>false,targets:()=>[OBJP.desk]});
    const ol=$('obj').querySelector('ol'); ol.textContent=''; hud.obj=STEPS.map((st,i)=>{ const li=document.createElement('li'); li.textContent=st.label; li.appendChild(document.createElement('span')); ol.appendChild(li); delete cache['d'+i]; return li; });
    hud.ind.textContent=''; arrows=bosses.map(()=>{ const d=document.createElement('div'); d.className='arr';
      d.innerHTML='<svg viewBox="0 0 30 30" width="30" height="30"><path d="M4 22 15 8l11 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; hud.ind.appendChild(d); return d; });
    if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ for(const s of signs){ s.draw(); s.t.needsUpdate=true; } }).catch(()=>{});
  }
  function load(map,key,name){ const js=JSON.stringify(map); if(js!==levelJSON){ buildLevel(map); try{ window.__lote=batchStatic(); }catch(e){ console.error('batchStatic',e); window.__lote={error:String(e)}; } levelJSON=js; } levelKey=key; current.key=key; current.name=name||map.name||''; resetLevel(); }

  /* vista en primera persona */
  const vmScene=new THREE.Scene(), vmCam=new THREE.PerspectiveCamera(55,1,0.01,10);
  vmScene.add(new THREE.HemisphereLight(0xffffff,0x6c7480,0.95)); const vl=new THREE.DirectionalLight(0xffffff,0.45); vl.position.set(1,2,1); vmScene.add(vl);
  const mug=new THREE.Group(); vmScene.add(mug);
  function vbox(c,w,h,d,x,y,z,p){ return mk(CYL,M(c),w,h,d,x,y,z,p,true); }
  vbox(0xf4f1ea,0.11,0.12,0.11,0,0,0,mug); vbox(0xe0533d,0.112,0.025,0.112,0,0.01,0,mug);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.009,6,12),M(0xf4f1ea)); handle.position.set(0.062,0,0); mug.add(handle);
  const coffee=vbox(0x4a2c1a,0.098,0.005,0.098,0,0.055,0,mug);
  const steam=[]; for(let i=0;i<3;i++){ const s=new THREE.Mesh(new THREE.SphereGeometry(0.012,6,5),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.5})); mug.add(s); steam.push(s); }
  const capHand=new THREE.Group(); vmScene.add(capHand); vbox(0xd8452f,0.05,0.035,0.05,0,0,0,capHand); vbox(0xc9ccd1,0.056,0.006,0.056,0,0.02,0,capHand);

  /* sonido */
  let AC=null;
  function audioOn(){ try{ if(!AC){ const C=window.AudioContext||window.webkitAudioContext; if(C) AC=new C(); } if(AC&&AC.state==='suspended') AC.resume().catch(()=>{}); }catch(e){ AC=null; } }
  function tone(f,dur,type,vol,slide,delay){ if(!AC) return;
    try{ const t=AC.currentTime+(delay||0), o=AC.createOscillator(), g=AC.createGain(); o.type=type||'sine'; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.linearRampToValueAtTime(Math.max(30,f+slide),t+dur);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol||0.1,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t+dur+0.05); }catch(e){} }
  const sfx={pick(){ tone(660,0.08,'square',0.06); tone(990,0.12,'square',0.06,0,0.08); },notice(){ tone(520,0.16,'triangle',0.08,140); },
    alert(){ /* sonido de alerta propio cuando un jefe te ve: golpe grave + dos chirridos que suben + campanilla de escritorio */ tone(130,0.14,'sine',0.22,-70); tone(740,0.07,'square',0.07,0,0.03); tone(1110,0.08,'square',0.07,0,0.1); tone(1760,0.35,'triangle',0.09,0,0.17); tone(2640,0.25,'sine',0.04,0,0.17); },caught(){ tone(320,0.6,'sawtooth',0.1,-200); tone(160,0.6,'square',0.05,-60,0.05); },
    win(){ [523,659,784,1046].forEach((f,i)=>tone(f,0.22,'triangle',0.1,0,i*0.12)); },brew(){ tone(85+Math.random()*35,0.12,'sawtooth',0.025); },empty(){ tone(240,0.2,'square',0.05,-80); },done(){ tone(784,0.12,'sine',0.1); tone(1175,0.2,'sine',0.1,0,0.1); },door(){ tone(150,0.18,'triangle',0.06,-40); tone(260,0.08,'square',0.025,0,0.05); },
    siren(hi){ tone(hi?980:700,0.42,'square',0.045,hi?-120:160); }};
  /* música de tensión (composición propia, sintetizada): parte con la alerta y se apaga con fundido
     cuando ningún jefe te busca por 4 s, o al terminar la partida. 2 compases en semicorcheas a 138 bpm. */
  const TENS={g:null,on:false,next:0,step:0,calma:0}, T_PASO=60/138/4;
  function tv(f,dur,type,vol,t,slide,corte){ try{ const o=AC.createOscillator(), g=AC.createGain(); o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+dur);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+Math.min(0.01,dur/4)); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      let n=o; if(corte){ const lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=corte; o.connect(lp); n=lp; } n.connect(g); g.connect(TENS.g); o.start(t); o.stop(t+dur+0.05); }catch(e){} }
  function tensPaso(st,t){
    if(st%8===0||st===22) tv(95,0.2,'sine',0.38,t,-50);                                   // bombo
    if(st%2===0){ const f=(st>=28&&st%4===0)?58.27:55; tv(f,0.1,'sawtooth',0.13,t,0,420); tv(f*2,0.08,'square',0.025,t,0,900); } // bajo ostinato (La, con Si bemol al final)
    tv(st%4===2?5200:4200,0.025,'square',st%4===2?0.022:0.01,t);                         // tic
    if(st===0){ for(const f of [110,155.56]) tv(f,T_PASO*15,'sawtooth',0.022,t,0,700); }   // colchón: La + Mi bemol (tritono)
    if(st===16){ for(const f of [110,174.61]) tv(f,T_PASO*15,'sawtooth',0.022,t,0,700); }  // colchón: La + Fa
    if(st===14||st===30) tv(1320,0.06,'square',0.03,t,-220);                              // destello
  }
  function tensStart(){ if(!AC) return; try{
      if(!TENS.g){ TENS.g=AC.createGain(); TENS.g.gain.value=0.0001; TENS.g.connect(AC.destination); }
      TENS.calma=0; if(TENS.on) return; TENS.on=true; TENS.next=AC.currentTime+0.35; TENS.step=0; // parte justo después del golpe de la alerta
      const g=TENS.g.gain; g.cancelScheduledValues(AC.currentTime); g.setValueAtTime(Math.max(0.0001,g.value),AC.currentTime); g.exponentialRampToValueAtTime(1,AC.currentTime+0.5); }catch(e){} }
  function tensStop(rapido){ if(!TENS.on||!AC) return; TENS.on=false; try{ const g=TENS.g.gain; g.cancelScheduledValues(AC.currentTime); g.setValueAtTime(Math.max(0.0001,g.value),AC.currentTime); g.exponentialRampToValueAtTime(0.0001,AC.currentTime+(rapido?0.4:1.8)); }catch(e){} }
  function tensUpdate(dt){ if(!TENS.on||!AC) return;
    if(game.state!=='play'){ tensStop(game.state!=='pause'); return; }
    const caliente=bosses.some(b=>b.state==='alert'||b.state==='search'||b.susp>0.3); TENS.calma=caliente?0:TENS.calma+dt; if(TENS.calma>4){ tensStop(false); return; }
    while(TENS.next<AC.currentTime+0.15){ tensPaso(TENS.step,TENS.next); TENS.next+=T_PASO; TENS.step=(TENS.step+1)%32; } }


  /* HUD */
  const hud={fill:$('fill'),seen:$('seen'),timer:$('timer'),prompt:$('prompt'),ptext:$('ptext'),bar:$('bar'),barI:$('bar').firstElementChild,brewT:$('brewT'),vig:$('vig'),post:$('cPost'),cap:$('cCap'),mug:$('cMug'),pupil:$('pupil'),obj:[$('o0'),$('o1'),$('o2')],ind:$('ind')};
  let arrows=[];
  const cache={}; function setText(el,key,v){ if(cache[key]!==v){ cache[key]=v; el.textContent=v; } }

  /* control */
  const canvas=renderer.domElement;
  let dragMode=false, dragging=false, lockTimer=0, suspended=false;
  function setDrag(v){ dragMode=v; document.body.classList.toggle('drag',v&&game.state==='play'); }
  function plainLock(){ try{ const q=canvas.requestPointerLock(); if(q&&typeof q.catch==='function') q.catch(()=>setDrag(true)); }catch(e){ setDrag(true); } }
  function requestLock(){ if(TOUCH){ setDrag(true); document.body.classList.remove('drag'); return; } if(!canvas.requestPointerLock){ setDrag(true); return; }
    // movimiento "crudo" del mouse (sin aceleración del sistema): evita los saltos de cámara en Chrome/Windows
    let p=null; try{ p=canvas.requestPointerLock({unadjustedMovement:true}); }catch(e){ p=null; }
    if(p&&typeof p.catch==='function') p.catch(()=>plainLock()); else if(p===null) plainLock();
    clearTimeout(lockTimer); lockTimer=setTimeout(()=>{ if(document.pointerLockElement!==canvas&&game.state==='play') setDrag(true); },800); }
  function releaseLock(){ try{ if(document.pointerLockElement===canvas) document.exitPointerLock(); }catch(e){} }
  let lookDX=0, lookDY=0, skipMoves=0;
  // sensibilidad de cámara (se guarda en este dispositivo; distinta para táctil y mouse)
  const SENS_KEY=document.body.classList.contains('touch')?'oc_sens_touch':'oc_sens'; let sensMul=1;
  try{ const v=parseFloat(localStorage.getItem(SENS_KEY)); if(v>=0.3&&v<=3) sensMul=v; }catch(e){}
  { const r=$('sensR'), lab=$('sensV'), show=()=>{ lab.textContent=sensMul.toFixed(1).replace('.',',')+'×'; }; r.value=sensMul; show();
    r.addEventListener('input',()=>{ sensMul=parseFloat(r.value)||1; show(); try{ localStorage.setItem(SENS_KEY,sensMul); }catch(e){} }); }
  document.addEventListener('pointerlockchange',()=>{ lookDX=lookDY=0; if(document.pointerLockElement===canvas){ setDrag(false); skipMoves=2; } else if(game.state==='play'&&!dragMode) pause(); });
  document.addEventListener('pointerlockerror',()=>setDrag(true));
  document.addEventListener('mousemove',e=>{ if(game.state!=='play') return;
    if(document.pointerLockElement===canvas||(dragMode&&dragging)){
      const dx=e.movementX||0, dy=e.movementY||0;
      if(skipMoves>0){ skipMoves--; return; }            // el primer evento tras capturar el mouse suele traer un salto
      if(Math.abs(dx)>250||Math.abs(dy)>250) return;      // descarta picos falsos del navegador
      lookDX+=dx; lookDY+=dy; } });
  canvas.addEventListener('mousedown',e=>{ if(game.state!=='play') return; if(e.button===0&&scTry()){ e.preventDefault(); return; } if(heldBall&&e.button===0&&(document.pointerLockElement===canvas||dragMode)){ throwBall(); if(!dragMode) return; } if(dragMode){ dragging=true; e.preventDefault(); } else if(document.pointerLockElement!==canvas) requestLock(); });
  window.addEventListener('mouseup',()=>{ dragging=false; });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  function clearKeys(){ for(const k in keys) keys[k]=false; }
  // ---- controles táctiles (celular): joystick izquierdo, arrastrar a la derecha para mirar, botones de acción
  const TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches;
  const tMove={f:0,s:0,run:false}; let joyId=null, lookId=null, lookX=0, lookY=0;
  if(TOUCH){ document.body.classList.add('touch'); const joy=$('tJoy'), knob=$('tKnob'), R=65;
    const joySet=(t)=>{ const r=joy.getBoundingClientRect(); let dx=t.clientX-(r.left+R), dy=t.clientY-(r.top+R); const d=Math.hypot(dx,dy), m=Math.min(d,R); if(d>0){ dx=dx/d*m; dy=dy/d*m; }
      knob.style.transform=`translate(${dx}px,${dy}px)`; const k=m/R; tMove.f=k<0.15?0:-dy/R; tMove.s=k<0.15?0:dx/R; tMove.run=k>0.9; joy.classList.toggle('run',tMove.run); };
    const joyEnd=()=>{ joyId=null; tMove.f=tMove.s=0; tMove.run=false; knob.style.transform=''; joy.classList.remove('run'); };
    joy.addEventListener('touchstart',e=>{ e.preventDefault(); const t=e.changedTouches[0]; joyId=t.identifier; joySet(t); },{passive:false});
    joy.addEventListener('touchmove',e=>{ e.preventDefault(); for(const t of e.changedTouches) if(t.identifier===joyId) joySet(t); },{passive:false});
    joy.addEventListener('touchend',e=>{ for(const t of e.changedTouches) if(t.identifier===joyId) joyEnd(); }); joy.addEventListener('touchcancel',joyEnd);
    canvas.addEventListener('touchstart',e=>{ if(game.state!=='play') return; e.preventDefault(); if(lookId===null){ const t=e.changedTouches[0]; lookId=t.identifier; lookX=t.clientX; lookY=t.clientY; } },{passive:false});
    canvas.addEventListener('touchmove',e=>{ if(game.state!=='play') return; e.preventDefault(); for(const t of e.changedTouches) if(t.identifier===lookId){ lookDX+=(t.clientX-lookX)*1.6; lookDY+=(t.clientY-lookY)*1.6; lookX=t.clientX; lookY=t.clientY; } },{passive:false});
    const lookEnd=e=>{ for(const t of e.changedTouches) if(t.identifier===lookId) lookId=null; }; canvas.addEventListener('touchend',lookEnd); canvas.addEventListener('touchcancel',lookEnd);
    const act=$('tAct');
    canvas.addEventListener('touchstart',()=>{ scTry(); },{passive:true});
    act.addEventListener('touchstart',e=>{ e.preventDefault(); if(game.state!=='play') return; act.classList.add('on'); keys.KeyE=true; P.needE=false;
      if(heldBall){ throwBall(); return; } const it=currentTarget; if(it&&!it.hold&&it.ready()) it.act(); },{passive:false});
    const actEnd=e=>{ e&&e.preventDefault(); keys.KeyE=false; act.classList.remove('on'); }; act.addEventListener('touchend',actEnd); act.addEventListener('touchcancel',actEnd);
    $('tCrouch').addEventListener('touchstart',e=>{ e.preventDefault(); if(game.state!=='play') return; P.crouch=!P.crouch; },{passive:false});
    $('tPause').addEventListener('touchstart',e=>{ e.preventDefault(); if(game.state==='play') pause(); },{passive:false}); }
  function touchUI(){ if(!TOUCH) return; const on=game.state==='play'; $('touchUI').hidden=!on; if(!on){ keys.KeyE=false; tMove.f=tMove.s=0; tMove.run=false; } $('tCrouch').classList.toggle('on',!!P.crouch); }
  function exitTo(where){ game.state='menu'; releaseLock(); clearKeys(); document.body.classList.remove('playing','drag','crouch'); showScreen(null); if(current.onExit) current.onExit(where); }
  document.querySelectorAll('.toEditor').forEach(b=>b.addEventListener('click',()=>exitTo('editor')));
  document.querySelectorAll('.toMenu').forEach(b=>b.addEventListener('click',()=>exitTo('menu')));

  function resetLevel(){
    const st=LV.start;
    Object.assign(P,{x:st.x,z:st.z,yaw:-st.r*D2R,pitch:-0.12,eye:STAND_EYE,crouch:false,running:false,moving:false,noisy:false,capsule:false,coffee:false,brew:0,brewing:false,bob:0,warned:false});
    const nm=LV.obj.machines.length; working=(current.cafetera!=null&&current.cafetera>=0&&current.cafetera<nm)?current.cafetera:nm>1?Math.floor(Math.random()*nm):0; // daily: la cafetera programada desde el primer momento found=nm>1?-1:0; checked=new Set();
    for(const b of bosses){ b.stunT=0; unstun(b); const w=b.path[0]; Object.assign(b,{x:w.x,z:w.z,i:0,dir:1,state:'walk',t:0,ph:0,susp:0,lost:9,seeing:false,cd:0,yaw:w.yaw,route:null,goal:null,alarmDoor:null,door:null,needReturn:false,hurry:1}); }
    heldBall=null; P.px=P.x; P.pz=P.z; for(const b of balls) Object.assign(b,{x:b.x0,y:b.R,z:b.z0,vx:0,vy:0,vz:0,held:false,cd:0});
    scReset(); tensStop(true); for(const d of doors){ const ab=!!d.abierta; d.open=ab; d.openT=0; d.ang=d.target=ab?1.5:0; d.hold=ab&&d.ex?1:0; if(d.piv) d.piv.rotation.y=d.ang; if(d.pivs) for(const q of d.pivs) q.p.rotation.y=d.ang*q.s; if(d.solid){ d.solid.off=ab; d.solid.blocks=!ab&&!d.glass; } } alarm=null; // estado inicial de cada puerta (abierta o cerrada, según el mapa)
    Object.assign(game,{time:0,catcher:null,overlay:false,spotted:0,maxS:0,seen:false});
  }
  function start(map,key,opts){
    opts=opts||{}; current.cafetera=Number.isInteger(opts.cafetera)?opts.cafetera:null; audioOn(); load(map,key,opts.name); current.fromEditor=!!opts.fromEditor; current.onExit=opts.onExit||null;
    document.querySelectorAll('.toEditor').forEach(b=>b.hidden=!current.fromEditor);
    $('mapTitle').textContent=current.name||'Objetivos';
    if(((appState.env==='dev')||PAGE==='gestor')&&!ghostInit){ ghostInit=true; setGhost(true); } ghostUsed=ghost;
    clearKeys(); game.state='play'; showScreen(null); document.body.classList.add('playing'); suspended=false;
    run={ruta:[],next:0.25,seq:++runSeq}; rec();
    document.dispatchEvent(new CustomEvent('cafe-start',{detail:{m:current.name||'Mapa',fromEditor:current.fromEditor,seq:run.seq}}));
    setDrag(dragMode); requestLock(); try{ canvas.focus({preventScroll:true}); }catch(e){}
    const hint=LV.obj.capsule?'Primero, la cápsula. Sigue el rombo amarillo.':LV.obj.machines.length>1?'Hoy solo una cafetera tiene café. Revisa las marcadas con rombo.':'Ve a la cafetera. Sigue el rombo amarillo.';
    setTimeout(()=>{ if(game.state==='play') toast(hint,3.2); },400);
  }
  function restart(){ start(JSON.parse(levelJSON),current.key,{name:current.name,fromEditor:current.fromEditor,onExit:current.onExit,cafetera:current.cafetera??undefined}); }
  function pause(){ if(game.state!=='play') return; game.state='pause'; if(TOUCH) $('touchUI').hidden=true; clearKeys(); dragging=false; releaseLock(); showScreen('pause'); document.body.classList.remove('drag'); }
  function resume(){ if(game.state!=='pause') return; audioOn(); game.state='play'; showScreen(null); setDrag(dragMode); requestLock(); }
  function caught(b){ if(game.state!=='play') return; game.state='caught'; game.catcher=b; b.susp=1; clearKeys(); sfx.caught(); releaseLock(); document.body.classList.remove('drag','crouch');
    $('cQuote').textContent='“'+b.lines[Math.floor(Math.random()*b.lines.length)]+'”'; $('cWho').textContent=b.name+', '+b.role.toLowerCase();
    setTimeout(()=>{ if(game.state==='caught'){ game.overlay=true; showScreen('caught'); document.body.classList.remove('playing'); } },1100); }
  function win(){ if(game.state!=='play') return; rec(); game.state='win'; clearKeys(); sfx.win(); releaseLock(); document.body.classList.remove('drag','crouch','playing');
    const t=game.time, dia=(/(\d{4}-\d{2}-\d{2})/.exec(current.name||'')||[])[1], key='cafecito-best-'+current.key+((current.key==='daily'||current.key==='practica')&&dia?'-'+dia+(REINICIOS[dia]||''):''); let best=null, isBest=false; try{ best=parseFloat(localStorage.getItem(key))||null; }catch(e){}
    if(!best||t<best){ best=t; isBest=true; try{ localStorage.setItem(key,String(t)); }catch(e){} }
    $('wTime').textContent=fmt2(t); $('wSpot').textContent=String(game.spotted); $('wBest').textContent=fmt2(best)+(isBest?' ★':'');
    $('wRank').textContent=game.spotted===0&&game.maxS<0.3?'★★★ Fantasma de oficina':game.spotted===0?'★★ Ninja del café':'★ Sobreviviente con taza';
    game.overlay=true; showScreen('win');
    try{ const o=LV.obj, sp=LV.start, hy=(a,b)=>Math.max(0,Math.hypot(a.x-b.x,a.z-b.z)-1.9);
      const lb=Math.min(...o.machines.map(m=>((o.capsule?hy(sp,o.capsule)+hy(o.capsule,m):hy(sp,m))/SPEED.run)+CAFE.tiempo-(CAFE.pulsos?CAFE.max*CAFE.bono:0)+hy(m,LV.start)/SPEED.walk));
      document.dispatchEvent(new CustomEvent('cafe-win',{detail:{m:current.name||'Mapa',t,s:game.spotted,st:game.spotted===0&&game.maxS<0.3?3:game.spotted===0?2:1,lb,fromEditor:current.fromEditor,ghost:ghostUsed,seq:run.seq,ruta:run.ruta.slice(),map:LV}})); }catch(e){ console.error(e); } }
  $('retryBtn').addEventListener('click',restart); $('againBtn').addEventListener('click',restart); $('restartBtn').addEventListener('click',restart); $('resumeBtn').addEventListener('click',resume);
  let currentTarget=null;
  window.addEventListener('keydown',e=>{
    if(suspended||$('modal').classList.contains('show')) return;
    const tg=(e.target&&e.target.tagName)||''; if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT') return;
    if(game.state==='play'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    keys[e.code]=true;
    if(game.state==='play'){
      if(e.code==='Space'&&!e.repeat&&scTry()) return;
      if(e.code==='KeyC'&&!e.repeat) P.crouch=!P.crouch;
      if(e.code==='KeyE'&&!e.repeat){ P.needE=false; if(heldBall){ throwBall(); return; } const it=currentTarget; if(it&&!it.hold&&it.ready()) it.act(); }
      if(e.code==='KeyR'&&!e.repeat){ restart(); return; }
      if(e.code==='KeyG'&&!e.repeat&&((appState.env==='dev')||PAGE==='gestor')){ setGhost(!ghost); toast(ghost?'Modo fantasma activado: los jefes no te ven (G para quitarlo)':'Modo fantasma desactivado',2.2); }
      if((e.code==='Escape'&&dragMode)||e.code==='KeyP') pause();
    } else if(game.state==='pause'){ if(e.code==='KeyP'&&!e.repeat) resume(); else if(e.code==='KeyR'&&!e.repeat) restart(); }
    else if((game.state==='caught'||game.state==='win')&&game.overlay){ if(e.code==='KeyR'&&!e.repeat) restart(); }
  });
  window.addEventListener('keyup',e=>{ keys[e.code]=false; });
  window.addEventListener('blur',()=>{ clearKeys(); dragging=false; });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });

  function collide(){ const r=0.3; for(const s of solids){ if(s.off) continue;
      if(s.seg){ if(P.x<s.x0-r||P.x>s.x1+r||P.z<s.z0-r||P.z>s.z1+r) continue; const q=segDist(P.x,P.z,s.ax,s.az,s.bx,s.bz), need=r+s.r; if(q.d>=need) continue;
        if(q.d>1e-6){ P.x=q.cx+(P.x-q.cx)/q.d*need; P.z=q.cz+(P.z-q.cz)/q.d*need; } else { P.x=q.cx-s.uz*need; P.z=q.cz+s.ux*need; } continue; }
      const cx=clamp(P.x,s.x0,s.x1), cz=clamp(P.z,s.z0,s.z1), ex=P.x-cx, ez=P.z-cz, d2=ex*ex+ez*ez; if(d2>=r*r) continue;
      if(d2>1e-10){ const d=Math.sqrt(d2); P.x=cx+ex/d*r; P.z=cz+ez/d*r; }
      else { const l=P.x-s.x0, rr=s.x1-P.x, t=P.z-s.z0, b=s.z1-P.z, m=Math.min(l,rr,t,b); if(m===l)P.x=s.x0-r; else if(m===rr)P.x=s.x1+r; else if(m===t)P.z=s.z0-r; else P.z=s.z1+r; } } }
  function updatePlayer(dt){
    if(lookDX||lookDY){ const S=SENS*sensMul; P.yaw-=clamp(lookDX,-600,600)*S; P.pitch=clamp(P.pitch-clamp(lookDY,-600,600)*S,-1.35,1.35); lookDX=lookDY=0; }
    if(keys.ArrowLeft) P.yaw+=2.2*dt; if(keys.ArrowRight) P.yaw-=2.2*dt;
    let f=0,s=0; if(keys.KeyW||keys.ArrowUp) f+=1; if(keys.KeyS||keys.ArrowDown) f-=1; if(keys.KeyD) s+=1; if(keys.KeyA) s-=1; f+=tMove.f; s+=tMove.s; touchUI();
    const shift=keys.ShiftLeft||keys.ShiftRight||tMove.run, len=Math.hypot(f,s);
    if(shift&&len&&P.coffee&&!P.warned){ toast('Con el café lleno no puedes correr'); P.warned=true; }
    if(shift&&len&&!P.coffee&&P.crouch) P.crouch=false;
    P.running=!!(shift&&len&&!P.coffee); P.moving=len>0; P.noisy=P.running;
    const sp=P.crouch?SPEED.crouch:P.running?SPEED.run:SPEED.walk;
    if(len){ f/=len; s/=len; const sy=Math.sin(P.yaw), cy=Math.cos(P.yaw); P.x+=(-sy*f+cy*s)*sp*dt; collide(); P.z+=(-cy*f-sy*s)*sp*dt; collide(); collide(); P.bob+=dt*sp*2.4; }
    P.eye+=((P.crouch?CROUCH_EYE:STAND_EYE)-P.eye)*Math.min(1,dt*10);
    document.body.classList.toggle('crouch',P.crouch);
    const fx=-Math.sin(P.yaw), fz=-Math.cos(P.yaw); let best=null, bd=1e9;
    for(const it of inter){ const dx=it.x-P.x, dz=it.z-P.z, d=Math.hypot(dx,dz); if(d>it.r||!it.prompt()) continue; if(d>0.35&&(dx*fx+dz*fz)/d<0.55) continue; if(d<bd){bd=d;best=it;} }
    currentTarget=best; P.brewing=false;
    for(const d of doors) d.held=false;
    if(best&&best.hold&&best.ready()&&keys.KeyE&&best.holdStep){ best.holdStep(dt); }
    else if(best&&best.hold&&best.ready()&&keys.KeyE&&!P.needE){ P.brewing=true; const before=P.brew; P.brew=Math.min(1,P.brew+dt/CAFE.tiempo);
      if(Math.floor(before*16)!==Math.floor(P.brew*16)) sfx.brew();
      if(P.brew>=1){ P.coffee=true; P.capsule=false; rec(); sfx.done(); toast('¡Café listo! Vuelve a tu escritorio, sin correr.'); } }
    scUpdate(dt);
  }
  /* pulsos al preparar el café (estilo Dead by Daylight): una aguja gira y, si haces clic o Espacio cuando pasa por la zona blanca, el café queda antes.
     Ritmo fijo: el pulso n aparece siempre al segundo primero + n × (giro + pausa) de preparación (valores del mapa, obj.cafe), aciertes, falles el momento o no hagas nada.
     Fallar el clic reinicia el café (hay que volver a apretar E); no hacer nada no castiga. Máximo de aciertos por café: CAFE.max. */
  const SC={on:false,t:0,zone:0,ok:0,k:0,reloj:0,hecho:false,flash:0,flashOk:false,seen:false};
  const scBox=document.createElement('div'); scBox.id='sc'; scBox.hidden=true;
  scBox.innerHTML='<svg viewBox="-50 -50 100 100"><circle r="38" class="trk"/><path class="zone"/><line x1="0" y1="0" x2="0" y2="-44"/></svg><small>Clic o Espacio</small>';
  document.body.appendChild(scBox); const scZone=scBox.querySelector('.zone'), scNeedle=scBox.querySelector('line');
  const scPt=a=>`${(38*Math.sin(a*2*Math.PI)).toFixed(2)} ${(-38*Math.cos(a*2*Math.PI)).toFixed(2)}`;
  function scReset(){ SC.on=false; SC.t=0; SC.ok=0; SC.k=0; SC.reloj=0; SC.hecho=false; SC.flash=0; scBox.hidden=true; P.needE=false; }
  const fmtS=v=>String(Math.round(v*100)/100).replace('.',',')+' s';
  // texto que sube desde la barra (−0,2 s / café reiniciado)
  function brewFloat(txt,cls){ const r=hud.bar.getBoundingClientRect(), pr=hud.prompt.getBoundingClientRect(), f=document.createElement('div'); f.className='brewFloat'+(cls?' '+cls:''); f.textContent=txt;
    f.style.left=((r.width?r.left+r.width/2:pr.left+pr.width/2))+'px'; f.style.top=((r.height?r.top:pr.top)-8)+'px'; document.body.appendChild(f); setTimeout(()=>f.remove(),1000); }
  function reanim(el,cls){ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function scUpdate(dt){
    if(CAFE.pulsos&&P.brewing&&!P.coffee&&game.state==='play'){
      SC.reloj+=dt; const ini=CAFE.primero+SC.k*(CAFE.giro+CAFE.pausa);
      if(SC.reloj>=ini+CAFE.giro){ SC.on=false; SC.hecho=false; SC.k++; }           // terminó la ventana del pulso: el siguiente sale a la hora fija
      else if(SC.reloj>=ini){ if(!SC.on&&!SC.hecho&&SC.ok<CAFE.max){ SC.on=true; SC.zone=0.3+Math.random()*Math.max(0,0.65-CAFE.zona/100); tone(760,0.05,'sine',0.05);
          if(!SC.seen){ SC.seen=true; toast('Clic o Espacio cuando la aguja pase por la zona blanca: el café sale '+fmtS(CAFE.bono)+' antes. Si fallas, se reinicia',3.2); } }
        if(SC.on) SC.t=(SC.reloj-ini)/CAFE.giro; } }
    SC.flash=Math.max(0,SC.flash-dt);
    scBox.hidden=!((SC.on&&P.brewing)||SC.flash>0); if(scBox.hidden) return;
    scZone.setAttribute('d',`M ${scPt(SC.zone)} A 38 38 0 ${CAFE.zona>50?1:0} 1 ${scPt(SC.zone+CAFE.zona/100)}`);
    scNeedle.setAttribute('transform',`rotate(${(SC.t*360).toFixed(1)})`);
    scBox.classList.toggle('ok',SC.flash>0&&SC.flashOk); scBox.classList.toggle('bad',SC.flash>0&&!SC.flashOk); }
  function scTry(){ if(!SC.on||!P.brewing||game.state!=='play') return false; const hit=SC.t>=SC.zone&&SC.t<=SC.zone+CAFE.zona/100; SC.on=false; SC.hecho=true; SC.flash=0.35; SC.flashOk=hit;
    if(hit){ SC.ok++; const antes=P.brew; P.brew=Math.min(1,P.brew+CAFE.bono/CAFE.tiempo);
      // la barra muestra el trozo ganado en dorado, salta y aparece −0,2 s
      const g=hud.bar.querySelector('u'); g.style.left=(antes*100).toFixed(1)+'%'; g.style.width=((P.brew-antes)*100).toFixed(1)+'%'; reanim(g,'fl'); reanim(hud.bar,'gain'); reanim(hud.brewT,'gain');
      brewFloat('−'+fmtS(CAFE.bono)); tone(880,0.07,'square',0.05); tone(1320,0.1,'square',0.05,0,0.06); }
    else { // falló: se pierde lo preparado, se quita el pulso y hay que soltar y volver a apretar E
      SC.flash=0; SC.ok=0; SC.k=0; SC.reloj=0; SC.hecho=false; scBox.hidden=true; P.brew=0; P.brewing=false; P.needE=true; tone(150,0.18,'sawtooth',0.05); tone(110,0.25,'sawtooth',0.04,0,0.1);
      brewFloat('¡Café reiniciado!','bad'); toast('¡Fallaste! El café se reinició: vuelve a apretar E',2.4); }
    return true; }
  function setDoor(d,open,fx,fz){
    if(!open&&d.solid&&pointHits([d.solid],P.x,P.z,0.32)){ toast('Sal del marco para cerrar la puerta'); return; }
    d.open=open; if(d.solid){ d.solid.off=open; d.solid.blocks=!open&&!d.glass; }
    if(open){ const nx=Math.sin(d.yaw), nz=Math.cos(d.yaw), side=((fx-d.x)*nx+(fz-d.z)*nz)>=0?1:-1; d.target=side*1.5; } else d.target=0; // abre hacia el lado contrario a quien empuja
    sfx.door();
  }
  // puertas de emergencia que se cierran solas: esperan a que nadie esté en el marco; cerrada, hay que volver a mantener E
  // ¿hay alguien parado en el marco? (la puerta abierta no cuenta como sólido: se mide su marco a mano)
  function marcoOcupado(d){ const so=d.solid, en=(x,z,r)=>so&&Math.hypot(x-clamp(x,so.x0,so.x1),z-clamp(z,so.z0,so.z1))<r; return en(P.x,P.z,0.45)||bosses.some(b=>en(b.x,b.z,0.55)); }
  function updateExits(dt){ for(const d of doors){ if(!d.ex||!(d.cierra>0)||!d.open) continue; d.openT+=dt; if(d.openT<d.cierra) continue;
      if(marcoOcupado(d)) continue;
      setDoor(d,false,P.x,P.z); d.hold=0; d.openT=0; if(Math.hypot(P.x-d.x,P.z-d.z)<12) toast('Se cerró la puerta de emergencia',1.6); } }
  function openExit(d){
    setDoor(d,true,P.x,P.z); d.hold=1; d.openT=0;
    const nx=Math.sin(d.yaw), nz=Math.cos(d.yaw), side=((P.x-d.x)*nx+(P.z-d.z)*nz)>=0?1:-1, gx=d.x+nx*side*1.1, gz=d.z+nz*side*1.1;
    alarm={t:0,x:d.x,z:d.z,next:0,hi:false};
    let best=null, bl=1e9, bp=null;
    for(const b of bosses){ const path=navPath(b.x,b.z,gx,gz); let len=0, px=b.x, pz=b.z; if(path){ for(const q of path){ len+=Math.hypot(q.x-px,q.z-pz); px=q.x; pz=q.z; } } else len=1e6+Math.hypot(gx-b.x,gz-b.z);
      if(len<bl){ bl=len; best=b; bp=path; } }
    if(best){ best.route=bp&&bp.length?bp:[{x:gx,z:gz}]; best.goal='alarm'; best.alarmDoor=d; best.hurry=1.4; best.needReturn=false; if(best.state!=='alert') best.state='walk'; toast('¡Sonó la alarma! '+best.name+' va a revisar la puerta de emergencia',3.2); }
    else toast('¡Sonó la alarma!',2.5);
  }
  // caminos para los jefes: grilla de 0,25 m sobre el plano, A* y luego se recorta en líneas rectas
  function buildNav(){ const G=0.25, W=LV.size.w, D=LV.size.d, nx=Math.ceil(W/G), nz=Math.ceil(D/G), ok=new Uint8Array(nx*nz), list=solids.filter(s=>!s.door); // las puertas no cuentan: los jefes las abren
    for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ const x=-W/2+(i+0.5)*G, z=-D/2+(j+0.5)*G; ok[j*nx+i]=pointHits(list,x,z,0.32)?0:1; }
    return {G,W,D,nx,nz,ok}; }
  function navPath(sx,sz,tx,tz){
    if(!navG) navG=buildNav(); const {G,W,D,nx,nz,ok}=navG;
    const cell=(x,z)=>[clamp(Math.floor((x+W/2)/G),0,nx-1),clamp(Math.floor((z+D/2)/G),0,nz-1)], ctr=(i,j)=>({x:-W/2+(i+0.5)*G,z:-D/2+(j+0.5)*G});
    const free=(i,j)=>{ if(ok[j*nx+i]) return [i,j]; for(let r=1;r<10;r++) for(let dj=-r;dj<=r;dj++) for(let di=-r;di<=r;di++){ const a=i+di,b=j+dj; if(a>=0&&b>=0&&a<nx&&b<nz&&ok[b*nx+a]) return [a,b]; } return null; };
    const s0=free(...cell(sx,sz)), t0=free(...cell(tx,tz)); if(!s0||!t0) return null;
    const N=nx*nz, g=new Float32Array(N).fill(1e9), from=new Int32Array(N).fill(-1), closed=new Uint8Array(N), si=s0[1]*nx+s0[0], ti=t0[1]*nx+t0[0];
    const open=[si], h=k=>Math.hypot(k%nx-t0[0],Math.floor(k/nx)-t0[1]); g[si]=0; const f=new Float32Array(N).fill(1e9); f[si]=h(si);
    let it=0; while(open.length&&it++<N){ let bi=0; for(let k=1;k<open.length;k++) if(f[open[k]]<f[open[bi]]) bi=k; const cur=open[bi]; open[bi]=open[open.length-1]; open.pop();
      if(cur===ti) break; if(closed[cur]) continue; closed[cur]=1; const ci=cur%nx, cj=Math.floor(cur/nx);
      for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ if(!di&&!dj) continue; const a=ci+di,b=cj+dj; if(a<0||b<0||a>=nx||b>=nz) continue; const k=b*nx+a; if(!ok[k]||closed[k]) continue;
        if(di&&dj&&(!ok[cj*nx+a]||!ok[b*nx+ci])) continue; const ng=g[cur]+(di&&dj?1.4142:1); if(ng<g[k]){ g[k]=ng; f[k]=ng+h(k); from[k]=cur; open.push(k); } } }
    if(from[ti]<0&&ti!==si) return null;
    const cells=[]; for(let k=ti;k!==-1&&k!==si;k=from[k]) cells.push(k); cells.reverse();
    const pts=cells.map(k=>ctr(k%nx,Math.floor(k/nx))); if(ok[cell(tx,tz)[1]*nx+cell(tx,tz)[0]]) pts.push({x:tx,z:tz});
    const clear=(a,b)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z), n=Math.ceil(L/0.1); for(let i=1;i<n;i++){ const [ci,cj]=cell(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n); if(!ok[cj*nx+ci]) return false; } return true; };
    const out=[]; let a={x:sx,z:sz}, i=0; while(i<pts.length){ let j=pts.length-1; while(j>i&&!clear(a,pts[j])) j--; out.push(pts[j]); a=pts[j]; i=j+1; }
    return out;
  }
  /* pelotas: gravedad, rebotes contra el piso, muebles y muros, se pueden patear, agarrar y lanzar */
  function throwBall(){ const b=heldBall; if(!b) return; heldBall=null; b.held=false; const cp=Math.cos(P.pitch), sp=10;
    b.vx=-Math.sin(P.yaw)*cp*sp; b.vz=-Math.cos(P.yaw)*cp*sp; b.vy=Math.sin(P.pitch)*sp+2.2; b.cd=0.25; tone(320,0.06,'triangle',0.05); }
  function stunBoss(k){ const was=k.stunT>0; k.stunT=3; k.seeing=false; k.susp=Math.min(k.susp,0.3); k.route=k.route||null;
    tone(520,0.08,'square',0.06); tone(260,0.25,'triangle',0.06,-180,0.06); if(!was) toast('¡Pelotazo en la cabeza! '+k.name+' quedó aturdido',2.2);
    if(!k.stars){ const g=new THREE.Group(); for(let i=0;i<4;i++){ const st=new THREE.Mesh(BOX,own(new THREE.MeshBasicMaterial({color:i%2?0xffe066:0xfff3b0}))); st.scale.set(0.09,0.09,0.09); st.rotation.set(0.6,i,0.8); const a=i/4*Math.PI*2; st.position.set(Math.cos(a)*0.3,0,Math.sin(a)*0.3); g.add(st); } g.position.set(0,0.78,0); k.head.add(g); k.stars=g; } }
  function unstun(k){ if(k.stars){ k.head.remove(k.stars); k.stars=null; } k.inner.rotation.z=0; k.head.rotation.z=0; }
  function ballNoise(b,s){ tone(180+Math.min(s,10)*25,0.07,'sine',Math.min(0.09,s*0.012));
    if(s<3.5) return; for(const k of bosses){ if(k.state==='alert'||Math.hypot(k.x-b.x,k.z-b.z)>7) continue; if(k.state!=='search') toast(k.name+' escuchó un golpe'); k.state='search'; k.t=2.5; k.lx=b.x; k.lz=b.z; } }
  function updateBalls(dt){ const pvx=(P.x-(P.px??P.x))/Math.max(dt,1e-3), pvz=(P.z-(P.pz??P.z))/Math.max(dt,1e-3); P.px=P.x; P.pz=P.z;
    for(const b of balls){ if(b.held) continue; b.cd=Math.max(0,b.cd-dt); const steps=Math.ceil(dt/0.008), h=dt/steps;
      for(let n=0;n<steps;n++){ const py=b.y; b.vy-=9.8*h; b.x+=b.vx*h; b.y+=b.vy*h; b.z+=b.vz*h; const R=b.R;
        if(b.y<R){ b.y=R; if(b.vy<-0.8) ballNoise(b,-b.vy); b.vy=Math.abs(b.vy)<0.6?0:-b.vy*0.62; const fr=Math.max(0,1-h*1.1); b.vx*=fr; b.vz*=fr; }
        if(b.y>3.15-R){ b.y=3.15-R; b.vy=-Math.abs(b.vy)*0.5; }
        for(const so of solids){ if(so.off) continue; if(b.y-R>=so.h) continue;
          let cx,cz,rr=R;
          if(so.seg){ const ax=so.ax,az=so.az,dx=so.bx-ax,dz=so.bz-az,L2=dx*dx+dz*dz||1e-9; let t=((b.x-ax)*dx+(b.z-az)*dz)/L2; t=Math.max(0,Math.min(1,t)); cx=ax+dx*t; cz=az+dz*t; rr=R+so.r; }
          else { cx=Math.max(so.x0,Math.min(so.x1,b.x)); cz=Math.max(so.z0,Math.min(so.z1,b.z)); }
          let nx=b.x-cx, nz=b.z-cz, d=Math.hypot(nx,nz); if(d>=rr) continue;
          if(py-R>=so.h-0.04&&b.vy<=0){ b.y=so.h+R; if(b.vy<-0.8) ballNoise(b,-b.vy); b.vy=Math.abs(b.vy)<0.6?0:-b.vy*0.6; const fr=Math.max(0,1-h*1.1); b.vx*=fr; b.vz*=fr; continue; } // cae encima del mueble
          if(d<1e-6){ if(so.seg){ nx=-(so.bz-so.az); nz=so.bx-so.ax; } else { const l=b.x-so.x0,r=so.x1-b.x,u=b.z-so.z0,w=so.z1-b.z,m=Math.min(l,r,u,w); nx=m===l?-1:m===r?1:0; nz=m===u?-1:m===w?1:0; } d=Math.hypot(nx,nz)||1; nx/=d; nz/=d; d=0; }
          else { nx/=d; nz/=d; }
          b.x=cx+nx*rr; b.z=cz+nz*rr; const vn=b.vx*nx+b.vz*nz; if(vn<0){ if(vn<-1.2) ballNoise(b,-vn); b.vx-=1.65*vn*nx; b.vz-=1.65*vn*nz; } }
        // los jefes también son cuerpos: la pelota rebota en ellos (y se dan cuenta)
        for(const k of bosses){ if(b.y-R>1.85) continue; let dx=b.x-k.x, dz=b.z-k.z, d=Math.hypot(dx,dz), rr=0.34+R; if(d>=rr) continue;
          if(d<1e-6){ dx=1; dz=0; d=1; } dx/=d; dz/=d; b.x=k.x+dx*rr; b.z=k.z+dz*rr; const vn=b.vx*dx+b.vz*dz;
          if(vn<0){ const hit=-vn, cabeza=b.y>=1.42&&b.y<=2.25; b.vx-=1.6*vn*dx; b.vz-=1.6*vn*dz;
            if(hit>1.5&&cabeza) stunBoss(k); // pelotazo en la cabeza: aturdido 3 s
            else if(hit>1.5&&k.state!=='alert'&&!(k.stunT>0)){ tone(140,0.09,'square',0.05); toast('¡Le llegó un pelotazo a '+k.name+'!',1.8); k.state='search'; k.t=3; k.lx=b.x-b.vx*0.6; k.lz=b.z-b.vz*0.6; } } }
      }
      // el jugador la empuja al caminar contra ella
      if(b.cd<=0&&b.y<1.1){ let dx=b.x-P.x, dz=b.z-P.z, d=Math.hypot(dx,dz), rr=0.3+b.R; if(d<rr){ if(d<1e-6){ dx=-Math.sin(P.yaw); dz=-Math.cos(P.yaw); d=1; } dx/=d; dz/=d; b.x=P.x+dx*rr; b.z=P.z+dz*rr;
        const ps=Math.hypot(pvx,pvz), vn=b.vx*dx+b.vz*dz, want=Math.max(1.2,ps*1.35); if(vn<want){ b.vx+=dx*(want-vn); b.vz+=dz*(want-vn); if(ps>4) b.vy=Math.max(b.vy,1.6); } } }
      b.m.position.set(b.x,b.y,b.z); b.m.rotation.x+=b.vz*dt/b.R; b.m.rotation.z-=b.vx*dt/b.R; } }
  function canSee(b){ const dx=P.x-b.x, dz=P.z-b.z, d=Math.hypot(dx,dz), range=P.crouch?VIEW.crouch:VIEW.stand;
    if(d>range) return -1; if(d>VIEW.sense&&Math.abs(angDiff(Math.atan2(dx,dz),b.yaw))>VIEW.fov) return -1;
    if(segBlocked(solids,b.x,1.68,b.z,P.x,P.eye,P.z)) return -1; return d; }
  function nextWP(b){ const n=b.path.length; if(n<2){ b.state='walk'; return; }
    if(b.loop) b.i=(b.i+1)%n; else { if(b.i+b.dir<0||b.i+b.dir>=n) b.dir*=-1; b.i+=b.dir; } b.state='walk'; }
  function updateBoss(b,dt,perceive){
    b.seeing=false; b.cd=Math.max(0,b.cd-dt);
    if(b.stunT>0){ b.stunT-=dt; b.seeing=false; b.susp=Math.max(0,b.susp-0.3*dt); const w=Math.sin((3-b.stunT)*7);
      b.inner.rotation.z=w*0.12; b.head.rotation.z=-w*0.18; if(b.stars){ b.stars.rotation.y+=dt*5; }
      b.legL.rotation.x=b.legR.rotation.x=0; b.armL.rotation.x=-0.25+w*0.2; b.armR.rotation.x=-0.25-w*0.2;
      if(b.stunT<=0){ b.stunT=0; unstun(b); if(b.state!=='alert'){ b.state='search'; b.t=1.5; b.lx=b.x+Math.sin(b.yaw); b.lz=b.z+Math.cos(b.yaw); } }
      return; } // aturdido: no se mueve, no ve ni te puede pillar
    if(perceive&&ghost){ b.susp=Math.max(0,b.susp-0.5*dt); }
    if(perceive&&!ghost){
      const d=canSee(b);
      if(d>=0){ b.seeing=true; b.lost=0; b.lx=P.x; b.lz=P.z; const range=P.crouch?VIEW.crouch:VIEW.stand, near=clamp(1-d/range,0,1);
        let rate=0.35+1.3*Math.pow(near,1.5); if(P.running) rate*=1.4; if(d<VIEW.sense) rate=Math.max(rate,2.2);
        const before=b.susp; b.susp=Math.min(1,b.susp+rate*dt);
        if(before<0.5&&b.susp>=0.5){ game.spotted++; sfx.alert(); tensStart(); } else if(before<0.02&&b.cd<=0){ sfx.notice(); b.cd=2; }
        b.state='alert';
      } else { b.lost+=dt; if(b.lost>0.9) b.susp=Math.max(0,b.susp-0.28*dt); }
      if(Math.hypot(P.x-b.x,P.z-b.z)<0.65) b.susp=1;
      if(b.susp>=1){ caught(b); return; }
      if(!b.seeing&&P.noisy&&b.state!=='alert'&&Math.hypot(P.x-b.x,P.z-b.z)<7){ if(b.state!=='search') toast(b.name+' escuchó tus pasos'); b.state='search'; b.t=2.5; b.lx=P.x; b.lz=P.z; b.susp=Math.max(b.susp,0.12); }
    }
    let target=b.yaw, moving=false;
    if(b.state==='alert'){ target=Math.atan2(b.lx-b.x,b.lz-b.z); if(!b.seeing&&b.lost>1){ b.state='search'; b.t=3; } }
    else if(b.state==='search'){ b.t-=dt; target=Math.atan2(b.lx-b.x,b.lz-b.z)+Math.sin(b.t*2.2)*0.5; if(b.t<=0) b.state='walk'; }
    else if(b.state==='cierra'){ // mira la puerta, la cierra en cuanto el marco está libre (espera hasta 6 s) y vuelve a su recorrido
      const d=b.door; target=Math.atan2(d.x-b.x,d.z-b.z); b.t-=dt;
      if(b.t<=0){ if(!d.open){ b.door=null; b.state='walk'; }
        else if(!marcoOcupado(d)){ setDoor(d,false,b.x,b.z); d.hold=0; d.openT=0; b.door=null; b.state='search'; b.t=1; b.lx=d.x; b.lz=d.z;
          if(Math.hypot(P.x-d.x,P.z-d.z)<14) toast(b.name+' cerró la puerta de emergencia',2); }
        else { b.wait+=dt; if(b.wait>6){ b.door=null; b.state='search'; b.t=2; } } } }
    else if(b.state==='wait'){ const w=b.path[b.i]; b.t-=dt; b.wph+=dt; target=b.base+Math.sin(b.wph*1.1)*(w.sweep||0); if(b.t<=0) nextWP(b); }
    else if(b.needReturn||(b.route&&b.route.length)){
      if(!(b.route&&b.route.length)){ const w=b.path[b.i]; const r=navPath(b.x,b.z,w.x,w.z); b.route=r&&r.length?r:[{x:w.x,z:w.z}]; b.needReturn=false; }
      const w=b.route[0], dx=w.x-b.x, dz=w.z-b.z, d=Math.hypot(dx,dz);
      if(d<0.06){ b.route.shift(); if(!b.route.length&&b.goal==='alarm'){ const ad=b.alarmDoor; b.alarmDoor=null; b.goal=null; b.hurry=1; b.lx=alarm?alarm.x:b.x; b.lz=alarm?alarm.z:b.z; b.needReturn=true;
        if(ad&&ad.jefeCierra&&ad.open){ b.state='cierra'; b.door=ad; b.t=0.6; b.wait=0; b.lx=ad.x; b.lz=ad.z; } else { b.state='search'; b.t=4.5; } } }
      else { const st=Math.min(d,b.speed*(b.hurry||1)*dt); b.x+=dx/d*st; b.z+=dz/d*st; target=Math.atan2(dx,dz); moving=true; } }
    else { const w=b.path[b.i], dx=w.x-b.x, dz=w.z-b.z, d=Math.hypot(dx,dz);
      if(d<0.05){ b.x=w.x; b.z=w.z; const wt=w.w>0?w.w:(b.path.length<2?3:0); if(wt>0){ b.state='wait'; b.t=wt; b.wph=0; b.base=w.yaw; } else nextWP(b); }
      else { const st=Math.min(d,b.speed*dt); b.x+=dx/d*st; b.z+=dz/d*st; target=Math.atan2(dx,dz); moving=true; } }
    if(moving) for(const d of doors) if(!d.open&&!d.ex&&Math.hypot(d.x-b.x,d.z-b.z)<Math.max(1.15,(d.len||0)/2+0.6)) setDoor(d,true,b.x,b.z); // los jefes abren las puertas al pasar
    b.yaw=turnTo(b.yaw,target,(b.state==='alert'?4.5:3.2)*dt);
    b.ph=moving?b.ph+dt*b.speed*4.2:b.ph*0.9; const sw=moving?Math.sin(b.ph):0;
    b.legL.rotation.x=sw*0.55; b.legR.rotation.x=-sw*0.55; b.armL.rotation.x=-sw*0.45; b.armR.rotation.x=sw*0.45;
  }
  function drawBoss(b,now){
    b.g.position.set(b.x,0,b.z); b.g.rotation.y=b.yaw;
    const o=b.cone.geometry.attributes.position, n=b.coneIn.geometry.attributes.position; o.setXYZ(0,b.x,0.03,b.z); n.setXYZ(0,b.x,0.04,b.z);
    for(let k=0;k<=CN;k++){ const a=b.yaw-VIEW.fov+2*VIEW.fov*k/CN, dx=Math.sin(a), dz=Math.cos(a);
      const L=rayLen(tall,b.x,b.z,dx,dz,VIEW.stand), Li=rayLen(low,b.x,b.z,dx,dz,Math.min(L,VIEW.crouch));
      o.setXYZ(k+1,b.x+dx*L,0.03,b.z+dz*L); n.setXYZ(k+1,b.x+dx*Li,0.04,b.z+dz*Li); }
    o.needsUpdate=true; n.needsUpdate=true;
    const col=b.stunT>0?0x9aa3ab:b.seeing?0xff3b30:(b.susp>0.01||b.state==='search')?0xff8c2a:0xffd54a; b.cone.material.color.setHex(col); b.coneIn.material.color.setHex(col);
    const show=b.susp>0.01||b.state==='search'||b.state==='alert'; b.spr.visible=show;
    if(show){ const ex=b.susp>0.6; if(b.spr.material.map!==(ex?TEX_X:TEX_Q)){ b.spr.material.map=ex?TEX_X:TEX_Q; b.spr.material.needsUpdate=true; } const s=0.42+(b.seeing?Math.sin(now*0.02)*0.04:0); b.spr.scale.set(s,s,1); }
  }
  function updateHUD(){
    let maxS=0, seen=false;
    bosses.forEach((b,i)=>{ maxS=Math.max(maxS,b.susp); seen=seen||b.seeing; const a=arrows[i]; if(!a) return;
      if(b.susp>0.02&&game.state==='play'){ const rel=angDiff(Math.atan2(b.x-P.x,b.z-P.z),P.yaw+Math.PI); a.style.transform=`rotate(${-rel}rad) translateY(-118px)`; a.style.opacity=String(0.35+b.susp*0.65); a.style.color=b.susp>0.6?'#ff4a3d':'#ffd54a'; }
      else a.style.opacity='0'; });
    game.maxS=Math.max(game.maxS,maxS); game.seen=seen;
    hud.fill.style.width=(maxS*100).toFixed(1)+'%'; hud.fill.style.background=maxS>0.6?'#ff4a3d':maxS>0.02?'#ff9a2a':'#ffcf3f';
    hud.vig.style.opacity=String(Math.min(1,maxS*1.1));
    setText(hud.seen,'seen',seen?'Te están viendo':maxS>0.02?'Sospechan…':'Despejado'); hud.seen.style.color=seen?'#ff7a70':maxS>0.02?'#ffc46b':'#cfe9d3';
    hud.pupil.setAttribute('r',seen?'5':'3.5'); setText(hud.timer,'timer',fmt(game.time));
    setText(hud.post,'post',P.running?'Corriendo · haces ruido':P.crouch?'Agachado':'De pie'); hud.cap.classList.toggle('off',!P.capsule);
    setText(hud.mug,'mug',P.coffee?'Café caliente':P.brew>0?'Preparando…':'Taza vacía');
    const step=curStep();
    hud.obj.forEach((li,i)=>{ li.className=STEPS[i].done()?'done':i===step?'now':''; const sp=li.lastElementChild; let v='';
      if(i===step){ const ts=STEPS[i].targets(); if(ts.length){ const d=Math.min(...ts.map(t=>Math.hypot(t.x-P.x,t.z-P.z))); v=Math.round(d)+' m'; } } setText(sp,'d'+i,v); });
    const it=currentTarget;
    if(it&&game.state==='play'){ hud.prompt.classList.add('show'); hud.prompt.classList.toggle('dim',!it.ready()); setText(hud.ptext,'p',K(it.prompt()||''));
      const pr=it.progress?it.progress():P.brew, showBar=!!(it.hold&&it.ready()&&pr>0); hud.bar.style.display=showBar?'block':'none'; if(showBar) hud.barI.style.width=(pr*100).toFixed(1)+'%';
        const esCafe=showBar&&!it.progress; hud.brewT.style.display=esCafe?'inline-block':'none'; if(esCafe) hud.brewT.textContent=((1-pr)*CAFE.tiempo).toFixed(1).replace('.',',')+' s'; }
    else hud.prompt.classList.remove('show');
  }
  function curStep(){ for(let i=0;i<STEPS.length;i++) if(!STEPS[i].done()) return i; return STEPS.length-1; }
  function resize(){ const w=window.innerWidth||1, h=window.innerHeight||1; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); vmCam.aspect=w/h; vmCam.updateProjectionMatrix(); }
  window.addEventListener('resize',resize); resize();
  let last=performance.now();
  function frame(now){
    touchUI(); requestAnimationFrame(frame);
    const dt=Math.min(0.066,Math.max(0,(now-last)/1000)); last=now;
    if(suspended||!root) return;
    try{
      { const t=now/1000; for(const f of fires){
        f.glow.material.opacity=0.45+0.15*Math.sin(t*7+f.seed)+0.08*Math.sin(t*19);
        for(const q of f.parts){ q.t+=dt*q.v; if(q.t>=1){ q.t-=1; q.x=(Math.random()-0.5)*f.W*0.92; q.z=(Math.random()-0.5)*f.D*0.92; q.v=0.55+Math.random()*0.5; }
          const u=q.t, sz=q.s*(1-u*0.55)*(0.85+0.15*Math.sin(t*14+q.ph)); q.sp.position.set(q.x+Math.sin(t*3+q.ph)*0.08*u,0.05+u*1.1+sz*0.7,q.z+Math.cos(t*2.5+q.ph)*0.06*u);
          q.sp.scale.set(sz*0.55,sz*1.45,1); q.sp.material.opacity=Math.pow(Math.sin(Math.PI*u),0.6); q.sp.material.color.setRGB(1,0.85-u*0.55,0.5-u*0.45); } // de amarillo a rojo al subir
        f.light.intensity=0.6+0.22*Math.sin(t*13+f.seed)+0.1*Math.sin(t*31);
        for(const s of f.smoke){ s.t=(s.t+dt*0.25)%1; const u=s.t; s.sp.position.set(s.x+Math.sin(u*6+s.x*3)*0.2*u,1.2+u*1.9,s.z+Math.cos(u*5)*0.15*u); const sc=0.5+u*1.6; s.sp.scale.set(sc,sc,1); s.sp.material.opacity=Math.min(1,u*4)*(1-u)*0.8; } } }
      for(const d of doors){ if(!d.held&&!d.open&&d.hold>0) d.hold=Math.max(0,d.hold-dt*1.5); d.ang+=(d.target-d.ang)*Math.min(1,dt*7); if(d.piv) d.piv.rotation.y=d.ang; if(d.pivs) for(const q of d.pivs) q.p.rotation.y=d.ang*q.s; }
      if(alarm&&game.state==='play'){ alarm.t+=dt; if(alarm.t<8&&alarm.t>=alarm.next){ alarm.hi=!alarm.hi; sfx.siren(alarm.hi); alarm.next=alarm.t+0.45; } document.body.classList.toggle('alarm',alarm.t<8&&Math.floor(alarm.t*2.2)%2===0); } else document.body.classList.remove('alarm');
      tensUpdate(dt);
      if(game.state==='play'){ updatePlayer(dt); updateBalls(dt); updateExits(dt); game.time+=dt; if(game.time>=run.next){ rec(); run.next=game.time+0.25; } }
      if(game.state==='play'||game.state==='menu') for(const b of bosses) updateBoss(b,dt,game.state==='play');
      for(const b of bosses) drawBoss(b,now);
      for(const n of npcs){ const t=now/1000+n.ph, w=n.w;
        if(n.anim==='barre'){ const b=Math.sin(t*3.4); if(n.broom){ n.broom.rotation.y=b*0.55; n.broom.position.x=b*0.12; }
          w.armL.rotation.x=w.armR.rotation.x=-0.75; w.armL.rotation.z=-0.25+b*0.2; w.armR.rotation.z=0.25+b*0.2; w.inner.rotation.y=b*0.18; w.head.rotation.x=0.3; w.head.rotation.y=-b*0.15; w.inner.position.y=Math.abs(b)*0.01; }
        else if(n.anim==='baila'){ const b=t*6.2; w.g.position.y=Math.abs(Math.sin(b))*0.12; w.inner.rotation.y=Math.sin(b*0.5)*0.35; w.inner.rotation.z=Math.sin(b)*0.06;
          w.armL.rotation.x=-2.6+Math.sin(b)*0.5; w.armR.rotation.x=-2.6-Math.sin(b)*0.5; w.armL.rotation.z=-0.3; w.armR.rotation.z=0.3; w.legL.rotation.x=Math.max(0,Math.sin(b))*-0.5; w.legR.rotation.x=Math.max(0,-Math.sin(b))*-0.5; w.head.rotation.x=Math.sin(b)*0.15; }
        else if(n.anim==='conversa'){ w.armR.rotation.x=-0.5-0.45*(0.5+0.5*Math.sin(t*3.1)); w.armR.rotation.z=0.15+0.15*Math.sin(t*2.3); w.armL.rotation.x=-0.25-0.2*(0.5+0.5*Math.sin(t*2.2+1)); w.head.rotation.x=Math.sin(t*4.4)*0.08; w.head.rotation.y=Math.sin(t*0.9)*0.3; w.inner.rotation.y=Math.sin(t*0.7)*0.1; }
        else { w.inner.rotation.z=Math.sin(t*0.9)*0.035; w.head.rotation.y=Math.sin(t*0.45)*0.6; w.head.rotation.x=0.05+Math.sin(t*0.3)*0.05; w.armL.rotation.x=Math.sin(t*0.9)*0.05; w.armR.rotation.x=-0.1+Math.sin(t*0.9+1)*0.05; w.armR.rotation.z=0.06; w.inner.position.y=Math.sin(t*1.8)*0.008; } } // espera: balanceo y mira alrededor
      workers.forEach((w,i)=>{ const t=now*0.012+i*1.7; w.armL.rotation.x=-1.1+Math.sin(t)*0.08; w.armR.rotation.x=-1.1+Math.cos(t*1.3)*0.08; w.head.rotation.y=Math.sin(now*0.0004+i)*0.25; });
      const tg=STEPS.length?STEPS[curStep()].targets():[], showM=game.state==='play'||game.state==='pause';
      markers.forEach((m,i)=>{ const ob=tg[i]; if(!ob||!showM){ m.visible=false; return; } m.position.set(ob.x,ob.y+Math.sin(now*0.004+i)*0.08,ob.z); m.rotation.y=now*0.002; m.visible=Math.hypot(ob.x-P.x,ob.z-P.z)>2.2; });
      machineLeds.forEach((led,i)=>{ if(!led) return; led.material=found===i?((P.brewing&&Math.floor(now/180)%2)?MB(0x1a5a2a):MB(0x3ddc63)):checked.has(i)?MB(0xff3b30):MB(0xffb020); });
      if(game.state==='menu'){ const st=LV.start, yaw0=-st.r*D2R; camera.position.set(st.x+Math.sin(yaw0)*0.6,2.75,st.z+Math.cos(yaw0)*0.6); camera.rotation.set(-0.32,yaw0+Math.sin(now*0.00025)*0.7,0); }
      else {
        if(game.state==='caught'&&game.catcher){ const b=game.catcher; P.yaw=turnTo(P.yaw,Math.atan2(-(b.x-P.x),-(b.z-P.z)),dt*5); const pd=Math.hypot(b.x-P.x,b.z-P.z); P.pitch+=(Math.atan2(1.6-P.eye,Math.max(0.5,pd))-P.pitch)*Math.min(1,dt*5); }
        const bobA=P.moving&&game.state==='play'?(P.crouch?0.018:0.034):0; camera.position.set(P.x,P.eye+Math.sin(P.bob)*bobA,P.z); camera.rotation.set(P.pitch,P.yaw,0);
        if(heldBall){ const b=heldBall, v=new THREE.Vector3(0.22,-0.24,-0.62).applyEuler(camera.rotation); b.x=camera.position.x+v.x; b.y=camera.position.y+v.y; b.z=camera.position.z+v.z; b.m.position.set(b.x,b.y,b.z); }
      }
      const showVM=game.state==='play'||game.state==='pause', k=P.brewing?1:0, bx=Math.cos(P.bob*0.5)*(P.moving?0.006:0), by=Math.abs(Math.sin(P.bob*0.5))*(P.moving?0.008:0);
      mug.position.set(0.2-0.12*k+bx,-0.16+0.03*k-by,-0.38); mug.rotation.set(0,-0.5,0);
      const lvl=P.coffee?1:P.brew; coffee.visible=lvl>0; coffee.position.y=-0.055+0.105*lvl;
      steam.forEach((s,i)=>{ s.visible=P.coffee; const ph=(now*0.0006+i/3)%1; s.position.set(Math.sin(ph*9+i)*0.01,0.07+ph*0.09,0); s.material.opacity=0.5*(1-ph); });
      capHand.visible=P.capsule; capHand.position.set(-0.2+bx,-0.17-by,-0.4); capHand.rotation.set(0.3,0,0.2);
      updateHUD();
      renderer.clear(); renderer.render(scene,camera); if(showVM){ renderer.clearDepth(); renderer.render(vmScene,vmCam); }
    }catch(err){ console.error(err); }
  }
  requestAnimationFrame(frame);
  const api={load,start,state:()=>game.state,
    setWorking(seq,i){ if(seq===run.seq&&game.state==='play'&&LV&&found<0&&Number.isInteger(i)&&i>=0&&i<LV.obj.machines.length) working=i; },suspend(v){ suspended=v; if(v){ releaseLock(); clearKeys(); } else last=performance.now(); },
    toMenu(){ game.state='menu'; releaseLock(); document.body.classList.remove('playing','drag','crouch'); },
    debug:{screen:screenCanvas,P,game,get bosses(){return bosses;},get solids(){return solids;},canSee,get working(){return working;},get balls(){return balls;}}};
  return api;
}
