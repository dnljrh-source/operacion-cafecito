// Procedural WebAudio sound effects and adaptive tension music synthesizer.

export function createAudio() {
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
  function tensUpdate(dt, gameState, isHot){ if(!TENS.on||!AC) return;
    if(gameState!=='play'){ tensStop(gameState!=='pause'); return; }
    TENS.calma=isHot?0:TENS.calma+dt; if(TENS.calma>4){ tensStop(false); return; }
    while(TENS.next<AC.currentTime+0.15){ tensPaso(TENS.step,TENS.next); TENS.next+=T_PASO; TENS.step=(TENS.step+1)%32; } }

  return { audioOn, tone, sfx, tensStart, tensStop, tensUpdate };
}
