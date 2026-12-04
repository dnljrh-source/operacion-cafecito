// Procedural Three.js CanvasTextures (floors, walls, city skyline, monitor dashboards, particles, labels).
import { TAU } from "../core/utils.js";

export function createTextures(renderer, rnd) {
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
  function labelTex(ch,color){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
    g.fillStyle=color; g.beginPath(); g.arc(64,64,54,0,TAU); g.fill(); g.lineWidth=8; g.strokeStyle='#1a1a1a'; g.stroke();
    g.fillStyle='#1a1a1a'; g.font='800 84px Rubik, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(ch,64,70); return new THREE.CanvasTexture(c); }
  const TEX_Q=labelTex('?','#ffd54a'), TEX_X=labelTex('!','#ff4a3d');

  return {
    TEX,
    screenCanvas,
    screenTex,
    screenMat,
    codeMat,
    flameTex,
    ballTex,
    smokeTex,
    labelTex,
    TEX_Q,
    TEX_X
  };
}
