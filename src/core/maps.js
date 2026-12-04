// Built-in maps, object/boss catalogs, environment flags, and map sanitization.
import { D2R, clamp, r2 } from "./utils.js";

const LOOKS=[
  {id:'gonzalo',label:'Gerente pelado con bigote',role:'Gerente general',color:'#ff7a59',
   look:{skin:0xe8b996,top:0x3b3f4a,pants:0x30333b,shirt:0xf4f4f4,tie:0xc0392b,hairC:0x9a9a9a,hair:'bald',mustache:true,angry:true,wide:true},
   lines:['¿Café a esta hora? Pasa a mi oficina, tenemos que hablar de tus KPI.','Justo a ti te buscaba. ¿Viste el correo que te mandé hace dos minutos?']},
  {id:'ricardo',label:'Jefe de proyectos con lentes',role:'Jefe de proyectos',color:'#ffc23f',
   look:{skin:0xd9a37e,top:0x2c3e66,pants:0x252f45,shirt:0xf4f4f4,tie:0xf1c40f,hairC:0x4a3020,hair:'top',glasses:true,angry:true},
   lines:['¿Tienes cinco minutos? Son cuarenta y cinco, pero te los cobro como cinco.','¿Paseando? Perfecto, entonces tienes tiempo para el informe semanal.']},
  {id:'patricia',label:'Directora con moño',role:'Directora del área',color:'#ff7ab8',
   look:{skin:0xf1c9a5,top:0x7a2e3a,pants:0x2b2b33,shirt:0xf0e6e0,hairC:0x2a1c18,hair:'bun',angry:true},
   lines:['Te vi desde la sala. Agendé una reunión para conversar sobre tus pausas.','Qué bueno que pasas. Necesito voluntarios para el comité de convivencia.']},
  {id:'mauricio',label:'Subgerente de chaleco',role:'Subgerente comercial',color:'#b18cff',
   look:{skin:0xc68e64,top:0x55663a,pants:0x2f3a4a,shirt:0xdfe8f2,tie:0x2c5d9a,hairC:0x151515,hair:'top',angry:true,wide:true},
   lines:['Ah, justo. Necesito que me ayudes con una planilla, son dos minutitos.','¿Y ese café? En mis tiempos trabajábamos con agua de la llave.']},
  {id:'alexandro',label:'Gerente comercial con barba',role:'Gerente comercial',color:'#4fc3a1',
   look:{skin:0xd1a07a,top:0x1f4e5f,pants:0x24282f,shirt:0xf4f4f4,tie:0xb03a48,hairC:0x2b1d16,hair:'top',beard:true,angry:true},
   lines:['Pasa, pasa. Justo estamos viendo las metas del trimestre y faltaba tu opinión.','¿Café? Perfecto, me traes uno a mí también y de paso revisamos el forecast.']}
];
const LOOK_BY=Object.fromEntries(LOOKS.map(l=>[l.id,l]));
const TYPES={
  muro:{kind:'line',label:'Muro'}, vidrio:{kind:'line',label:'Vidrio'}, tabique:{kind:'line',label:'Tabique bajo'}, ventana:{kind:'line',label:'Ventanal'},
  piso:{kind:'rect',label:'Piso'}, nucleo:{kind:'rect',label:'Núcleo (pared gruesa)'}, cubiculos:{kind:'rect',label:'Cubículos'}, mesa:{kind:'rect',label:'Mesa'},
  archivo:{kind:'rect',label:'Archivador bajo'}, mueble:{kind:'rect',label:'Mueble alto'}, estante:{kind:'rect',label:'Estante'}, meson:{kind:'rect',label:'Mesón'}, repisa:{kind:'rect',label:'Mesa flotante'},
  planta:{kind:'point',label:'Planta',w:.55,d:.55,h:1.1}, planta_alta:{kind:'point',label:'Planta alta',w:.55,d:.55,h:1.7},
  pilar:{kind:'point',label:'Pilar',w:.6,d:.6,h:3.2}, dispensador:{kind:'point',label:'Dispensador de agua',w:.4,d:.4,h:1.25},
  maquina:{kind:'point',label:'Máquina de snacks',w:1.1,d:.75,h:1.95}, refri:{kind:'point',label:'Refri',w:.75,d:.8,h:1.95},
  fotocopiadora:{kind:'point',label:'Fotocopiadora',w:1,d:.8,h:1.2}, impresora:{kind:'point',label:'Impresora',w:1.6,d:.7,h:1.1},
  cajas:{kind:'point',label:'Cajas',w:.9,d:.9,h:1.2}, tele:{kind:'point',label:'Tele',w:1.6,d:.1,h:0}, letrero:{kind:'point',label:'Letrero',w:1.4,d:.1,h:0},
  pizarra:{kind:'point',label:'Pizarra',w:1.7,d:.6,h:1.9}, puerta:{kind:'point',label:'Puerta',w:.95,d:.06,h:0}, persona:{kind:'point',label:'Persona sentada',w:.5,d:.5,h:1.3}, npc:{kind:'point',label:'NPC',w:.5,d:.5,h:0}, aseo:{kind:'point',label:'Asistente de aseo',w:.5,d:.5,h:0}, pelota:{kind:'point',label:'Pelota',w:.36,d:.36,h:0}, extintor:{kind:'point',label:'Extintor',w:.3,d:.3,h:.75},
  sofa:{kind:'rect',label:'Sofá'}, puerta_vidrio:{kind:'line',label:'Puerta de vidrio'}, puerta_real:{kind:'point',label:'Puerta (se abre)',w:1.04,d:.16,h:0}, salida:{kind:'point',label:'Puerta de emergencia',w:1.32,d:.16,h:0},
  fuego:{kind:'point',label:'Fuego',w:.9,d:.9,h:0}, zona_fuego:{kind:'rect',label:'Zona de fuego'}, wc:{kind:'point',label:'WC',w:.45,d:.72,h:.8}, lavamanos:{kind:'point',label:'Lavamanos',w:.6,d:.5,h:.9}, basurero:{kind:'point',label:'Basurero',w:.4,d:.4,h:.6}
};
const OBJ_LABEL={start:'Inicio y tu escritorio',capsule:'Cápsula',machine:'Cafetera',desk:'Tu escritorio'};

const ORIGINAL={v:1,name:'Etapa 1 · original',size:{w:32,d:22},
  start:{x:-10.8,z:8.6,r:0},
  obj:{capsule:{x:-15.4,z:-8.6,r:90},machines:[{x:15.6,z:7,r:270}],desk:{x:-10.8,z:8.6,r:0}},
  items:[
    {t:'piso',mat:'baldosa',x0:9,z0:3,x1:16,z1:11},{t:'piso',mat:'cemento',x0:-16,z0:-11,x1:-11,z1:-6},{t:'piso',mat:'madera',x0:9,z0:-11,x1:16,z1:-3},
    {t:'muro',x0:-16,z0:-6,x1:-11,z1:-6},{t:'muro',x0:-11,z0:-11,x1:-11,z1:-9.5},{t:'muro',x0:-11,z0:-8,x1:-11,z1:-6},
    {t:'muro',x0:9,z0:3,x1:9,z1:6},{t:'muro',x0:9,z0:7.5,x1:9,z1:11},{t:'muro',x0:9,z0:3,x1:11,z1:3},{t:'muro',x0:12.5,z0:3,x1:16,z1:3},
    {t:'vidrio',x0:9,z0:-11,x1:9,z1:-3},{t:'vidrio',x0:9,z0:-3,x1:16,z1:-3},
    {t:'estante',x0:-15.8,z0:-10.7,x1:-15.3,z1:-9.2},{t:'estante',x0:-15.8,z0:-8,x1:-15.3,z1:-6.3},{t:'estante',x0:-15.3,z0:-10.85,x1:-11.9,z1:-10.35},
    {t:'cajas',x:-12.3,z:-6.9,r:0},
    {t:'mesa',x0:11,z0:-7.7,x1:14,z1:-6.3},{t:'tele',x:15.8,z:-7,r:270},
    {t:'meson',x0:15.3,z0:4.6,x1:15.95,z1:6.4},{t:'meson',x0:15.3,z0:7.6,x1:15.95,z1:10.2},
    {t:'refri',x:15.5,z:3.6,r:270},{t:'maquina',x:13.4,z:10.5,r:0},{t:'mueble',x0:9.6,z0:10.4,x1:10.8,z1:10.9},
    {t:'mesa',x0:10.75,z0:8.4,x1:12.45,z1:9.4},{t:'dispensador',x:9.4,z:4,r:0},
    {t:'pilar',x:6.2,z:-7.5,r:0},{t:'pilar',x:6.2,z:7.5,r:0},{t:'pilar',x:-8.6,z:-0.5,r:0},
    {t:'mueble',x0:-8.55,z0:4.5,x1:-8.05,z1:9.5},{t:'mueble',x0:-8.85,z0:-7.8,x1:-8.35,z1:-5},{t:'mueble',x0:7,z0:9.4,x1:8.6,z1:9.85},
    {t:'archivo',x0:-11.8,z0:-2.45,x1:-9.2,z1:-1.95},
    {t:'fotocopiadora',x:-15.2,z:-4,r:90},{t:'impresora',x:-13,z:2.6,r:0},{t:'dispensador',x:-15.5,z:1.5,r:0},
    {t:'planta_alta',x:-12.6,z:-4.6,r:0},{t:'planta',x:-15.4,z:10.4,r:0},{t:'planta_alta',x:8.4,z:5.2,r:0},{t:'planta',x:-15.3,z:-5.3,r:0},
    {t:'planta',x:4.4,z:10.4,r:0},{t:'planta_alta',x:15.4,z:-10.3,r:0},{t:'planta',x:15.5,z:10.4,r:0},
    {t:'cubiculos',x0:-14.4,z0:5,x1:-9.6,z1:9,gente:0.25},{t:'cubiculos',x0:-6,z0:-9.5,x1:3.6,z1:-5.5,gente:0.25},
    {t:'cubiculos',x0:-6,z0:-2,x1:3.6,z1:2,gente:0.25},{t:'cubiculos',x0:-6,z0:5.5,x1:3.6,z1:9.5,gente:0.25},
    {t:'letrero',x:-10.85,z:-8.75,r:90,text:'BODEGA'},{t:'letrero',x:8.85,z:6.75,r:270,text:'COCINA'},{t:'letrero',x:11.75,z:2.85,r:0,text:'COCINA'},{t:'letrero',x:12.5,z:-2.9,r:180,text:'SALA DE REUNIONES'}
  ],
  bosses:[
    {name:'Daniel Jara',look:'gonzalo',speed:1.5,loop:true,path:[{x:5.3,z:-3.7,w:2,face:90,sweep:40},{x:5.3,z:3.7,w:2.5,face:180,sweep:34},{x:-7,z:3.7,w:2,face:0,sweep:29},{x:-7,z:-3.7,w:2.5,face:270,sweep:34}]},
    {name:'Martin Lion',look:'ricardo',speed:1.35,loop:false,path:[{x:13.9,z:6.8,w:5,face:90,sweep:14},{x:11.7,z:4.3,w:0,face:0,sweep:0},{x:11.7,z:0,w:1.5,face:270,sweep:34},{x:7.5,z:0,w:0,face:0,sweep:0},{x:7.5,z:-10.2,w:0,face:0,sweep:0},{x:-9.5,z:-10.2,w:3,face:225,sweep:34}]},
    {name:'Claudius Hurtado',look:'mauricio',speed:1.1,loop:true,path:[{x:10,z:-4.2,w:3,face:270,sweep:40},{x:15,z:-4.2,w:3,face:180,sweep:34},{x:15,z:-9.6,w:1.5,face:270,sweep:17},{x:10,z:-9.6,w:2,face:270,sweep:29}]}
  ]};


const ETAPA2={v:1,name:'Etapa 2 · La U',size:{w:40,d:28},
  start:{x:-18.1,z:0.2,r:90},
  obj:{capsule:null,machines:[{x:19.5,z:4,r:270},{x:-19.5,z:9,r:90},{x:0,z:-13.45,r:180}],desk:{x:-18.1,z:0.2,r:90}},
  items:[
    {t:'piso',mat:'baldosa',x0:-20,z0:4,x1:-11,z1:14},{t:'piso',mat:'madera',x0:11,z0:-14,x1:20,z1:-6},{t:'piso',mat:'madera',x0:11,z0:6,x1:20,z1:14},
    {t:'nucleo',x0:-11,z0:-4,x1:11,z1:14},
    {t:'letrero',x:0,z:-4.1,r:0,text:'ASCENSORES'},{t:'letrero',x:-11.1,z:-1,r:270,text:'ESCALERAS'},{t:'letrero',x:11.1,z:-1,r:90,text:'ESCALERAS'},
    {t:'muro',x0:-20,z0:4,x1:-14.5,z1:4},{t:'letrero',x:-17.25,z:3.9,r:0,text:'COCINA'},
    {t:'meson',x0:-19.85,z0:5.2,x1:-19.2,z1:8.4},{t:'meson',x0:-19.85,z0:9.6,x1:-19.2,z1:13.5},{t:'refri',x:-19.4,z:4.6,r:90},
    {t:'mesa',x0:-16.5,z0:5.2,x1:-14.5,z1:6.2},{t:'mesa',x0:-16.5,z0:11.2,x1:-14.5,z1:12.4},
    {t:'maquina',x:-12.2,z:13.4,r:0},{t:'dispensador',x:-11.5,z:4.6,r:0},{t:'planta',x:-12,z:9,r:0},
    {t:'cubiculos',x0:-18.6,z0:-3.4,x1:-14.6,z1:1.4,gente:0.3},{t:'mueble',x0:-14.55,z0:-4,x1:-14.1,z1:1.4},{t:'planta',x:-11.5,z:2.5,r:0},
    {t:'fotocopiadora',x:-19.3,z:-6.5,r:90},
    {t:'cubiculos',x0:-18,z0:-12.5,x1:-8.4,z1:-8.5,gente:0.3},{t:'cubiculos',x0:-6.4,z0:-12.5,x1:-1.6,z1:-8.5,gente:0.3},{t:'cubiculos',x0:1.6,z0:-12.5,x1:6.4,z1:-8.5,gente:0.3},
    {t:'planta',x:-1.2,z:-13.45,r:0},{t:'planta',x:1.2,z:-13.45,r:0},
    {t:'mueble',x0:8,z0:-13.8,x1:10.6,z1:-13.35},{t:'impresora',x:8.8,z:-10.5,r:0},
    {t:'archivo',x0:-9,z0:-4.55,x1:-6.5,z1:-4.05},{t:'archivo',x0:3.5,z0:-4.55,x1:6,z1:-4.05},{t:'planta_alta',x:-2,z:-4.4,r:0},{t:'planta_alta',x:2,z:-4.4,r:0},
    {t:'vidrio',x0:11,z0:-14,x1:11,z1:-6},{t:'vidrio',x0:11,z0:-6,x1:20,z1:-6},
    {t:'mesa',x0:14.5,z0:-12,x1:17,z1:-10.8},{t:'tele',x:19.8,z:-10,r:270},{t:'planta_alta',x:19.4,z:-13.4,r:0},{t:'letrero',x:15.5,z:-5.9,r:180,text:'GERENCIA'},
    {t:'cubiculos',x0:12.5,z0:-4.5,x1:16.5,z1:0.3,gente:0.3},{t:'dispensador',x:11.5,z:-1,r:0},{t:'planta',x:12,z:2.5,r:0},
    {t:'meson',x0:19.2,z0:1.6,x1:19.85,z1:3.4},{t:'mueble',x0:17.6,z0:4.9,x1:19.85,z1:5.4},
    {t:'vidrio',x0:11,z0:6,x1:20,z1:6},
    {t:'mesa',x0:14.5,z0:9.5,x1:17,z1:10.7},{t:'tele',x:19.8,z:10,r:270},{t:'planta_alta',x:19.4,z:13.4,r:0},{t:'letrero',x:15.5,z:5.9,r:0,text:'GERENCIA COMERCIAL'}
  ],
  bosses:[
    {name:'Daniel Jara',look:'gonzalo',speed:1.0,loop:true,path:[{x:12.2,z:-7.2,w:3,face:225,sweep:30},{x:18.8,z:-7.2,w:3,face:180,sweep:35},{x:18.8,z:-12.8,w:1.5,face:270,sweep:20},{x:12.2,z:-12.8,w:2.5,face:270,sweep:35}]},
    {name:'Edison Flaco',look:'alexandro',speed:1.0,loop:true,path:[{x:12.5,z:7.2,w:3,face:0,sweep:35},{x:18.5,z:7.2,w:3,face:0,sweep:30},{x:18.5,z:12.6,w:1.5,face:270,sweep:20},{x:12.5,z:12.6,w:2,face:0,sweep:20}]},
    {name:'Martin Lion',look:'ricardo',speed:1.4,loop:false,path:[{x:-10,z:-6.6,w:2,face:270,sweep:30},{x:9.5,z:-6.6,w:0,face:90,sweep:0},{x:10.5,z:-5.2,w:0,face:90,sweep:0},{x:18,z:-5.2,w:0,face:90,sweep:0},{x:18,z:2.5,w:3,face:0,sweep:30}]},
    {name:'Claudius Hurtado',look:'mauricio',speed:1.25,loop:false,path:[{x:-13,z:-6.5,w:2,face:90,sweep:30},{x:-12.8,z:3,w:0,face:180,sweep:0},{x:-13,z:5.5,w:0,face:180,sweep:0},{x:-18,z:9,w:4,face:270,sweep:20}]}
  ]};
/* Etapa 3 · Piso 9 — mapa afinado por Daniel en el editor (26-11-2026) */
const ETAPA3={"v":1,"name":"Etapa 3 · Piso 9","estilo":"loft","size":{"w":46,"d":24},"start":{"x":-0.7,"z":6.9,"r":90},"obj":{"capsule":null,"machines":[{"x":-15.1,"z":5.58,"r":180},{"x":-14.92,"z":-2.9,"r":90},{"x":10.1,"z":1.74,"r":180}],"desk":{"x":-0.7,"z":6.9,"r":90}},"items":[{"t":"piso","mat":"madera","x0":-13.5,"z0":-12,"x1":3,"z1":-2.5},{"t":"piso","mat":"baldosa","x0":-15.25,"z0":-4.5,"x1":-9.5,"z1":0},{"t":"nucleo","x0":-23,"z0":-12,"x1":-15.5,"z1":3},{"t":"nucleo","x0":-15.25,"z0":-12,"x1":-13,"z1":-4.5},{"t":"nucleo","x0":-15.25,"z0":0,"x1":-11.5,"z1":3.75},{"t":"nucleo","x0":-11.5,"z0":0,"x1":-9.5,"z1":3.5},{"t":"nucleo","x0":-9.5,"z0":-2.75,"x1":-9.25,"z1":5.75},{"t":"nucleo","x0":-9.25,"z0":-2.75,"x1":3,"z1":-2.4},{"t":"nucleo","x0":-9.25,"z0":1.75,"x1":4.5,"z1":5.75},{"t":"piso","mat":"baldosa","x0":-9.25,"z0":-2.4,"x1":3,"z1":1.75},{"t":"vidrio","x0":3,"z0":-2.4,"x1":3,"z1":1.75},{"t":"puerta","x":-7.6,"z":-2.35,"r":180,"text":"ASCENSOR"},{"t":"puerta","x":-5.4,"z":-2.35,"r":180,"text":"ASCENSOR"},{"t":"puerta","x":-3.2,"z":-2.35,"r":180,"text":"ASCENSOR"},{"t":"puerta","x":-1,"z":-2.35,"r":180,"text":"ASCENSOR"},{"t":"puerta","x":1.2,"z":-2.35,"r":180,"text":"ASCENSOR"},{"t":"letrero","x":-9.7,"z":-0.8,"r":270,"text":"Love"},{"t":"planta_alta","x":2.55,"z":1.35,"r":0},{"t":"planta_alta","x":-8.8,"z":1.35,"r":0},{"t":"nucleo","x0":-19,"z0":3,"x1":-9.5,"z1":5},{"t":"nucleo","x0":4.5,"z0":1.75,"x1":7,"z1":5.75},{"t":"muro","x0":7,"z0":0.25,"x1":7,"z1":1.75},{"t":"nucleo","x0":8.6,"z0":2.6,"x1":15,"z1":5.75},{"t":"muro","x0":8.7,"z0":0.4,"x1":8.7,"z1":2.6},{"t":"muro","x0":7,"z0":0.5,"x1":8.6,"z1":0.5},{"t":"puerta","x":7.05,"z":2.4,"r":90,"text":"WC"},{"t":"puerta","x":7.05,"z":3.6,"r":90,"text":"WC"},{"t":"puerta","x":7.05,"z":4.8,"r":90,"text":"WC"},{"t":"puerta","x":8.55,"z":2.4,"r":270,"text":"WC"},{"t":"puerta","x":8.55,"z":3.6,"r":270,"text":"WC"},{"t":"puerta","x":8.55,"z":4.8,"r":270,"text":"WC"},{"t":"letrero","x":7.8,"z":0.55,"r":180,"text":"BAÑOS"},{"t":"vidrio","x0":-19,"z0":5,"x1":-19,"z1":6},{"t":"muro","x0":-23,"z0":7.25,"x1":-18.75,"z1":7.25},{"t":"mesa","x0":-21.7,"z0":4,"x1":-20.5,"z1":6},{"t":"tele","x":-20.85,"z":7,"r":0},{"t":"vidrio","x0":-18.75,"z0":8.1,"x1":-18.75,"z1":12},{"t":"mesa","x0":-22.5,"z0":8.8,"x1":-20.5,"z1":10},{"t":"tele","x":-20.85,"z":7.6,"r":180},{"t":"planta_alta","x":-22.55,"z":7.7,"r":0},{"t":"archivo","x0":-21.3,"z0":11.45,"x1":-19.6,"z1":11.85},{"t":"cubiculos","x0":-16.7,"z0":8.15,"x1":-15.1,"z1":11.75,"gente":0.3},{"t":"cubiculos","x0":-12.8,"z0":8.15,"x1":-11.2,"z1":11.75,"gente":0.3},{"t":"cubiculos","x0":-8.9,"z0":8.15,"x1":-7.3,"z1":11.75,"gente":0.3},{"t":"cubiculos","x0":-4.9,"z0":9.15,"x1":-3.3,"z1":11.55,"gente":0.3},{"t":"cubiculos","x0":-1.5,"z0":9.15,"x1":0.1,"z1":11.55,"gente":0.3},{"t":"cubiculos","x0":1.9,"z0":9.15,"x1":3.5,"z1":11.55,"gente":0.3},{"t":"cubiculos","x0":8.9,"z0":8.15,"x1":10.5,"z1":11.75,"gente":0.3},{"t":"cubiculos","x0":12.3,"z0":8.15,"x1":13.9,"z1":11.75,"gente":0.3},{"t":"cubiculos","x0":15.7,"z0":8.15,"x1":17.3,"z1":11.75,"gente":0.3},{"t":"pilar","x":-5.8,"z":11.5,"r":0},{"t":"pilar","x":0.9,"z":11.5,"r":0},{"t":"pizarra","x":-16.4,"z":5.1,"r":180},{"t":"extintor","x":-14,"z":5.45,"r":180},{"t":"planta_alta","x":-9.9,"z":5.6,"r":0},{"t":"letrero","x":-17.8,"z":4.8,"r":180,"text":"SALA 5 · CHISPA"},{"t":"letrero","x":-12.7,"z":4.8,"r":180,"text":"SALA 4 · CLARIDAD"},{"t":"letrero","x":-10.4,"z":4.8,"r":180,"text":"SALA 6"},{"t":"letrero","x":-2,"z":5.8,"r":180,"text":"LOVE"},{"t":"letrero","x":-18.7,"z":9.6,"r":90,"text":"GERENCIA"},{"t":"letrero","x":11.8,"z":5.8,"r":180,"text":"SALA GABO"},{"t":"letrero","x":11.8,"z":2.55,"r":0,"text":"IMPRESIÓN"},{"t":"impresora","x":-7.8,"z":6.25,"r":0},{"t":"dispensador","x":16.2,"z":0.4,"r":0},{"t":"vidrio","x0":15.9,"z0":2.6,"x1":15.9,"z1":2.95},{"t":"vidrio","x0":15.9,"z0":3.8,"x1":15.9,"z1":4.5},{"t":"vidrio","x0":15.9,"z0":5.35,"x1":15.9,"z1":5.75},{"t":"muro","x0":15,"z0":2.6,"x1":15.9,"z1":2.6},{"t":"muro","x0":15,"z0":4.15,"x1":15.9,"z1":4.15},{"t":"vidrio","x0":15,"z0":5.75,"x1":15.9,"z1":5.75},{"t":"repisa","x0":15.1,"z0":2.8,"x1":15.5,"z1":3.95},{"t":"repisa","x0":15.1,"z0":4.35,"x1":15.5,"z1":5.55},{"t":"letrero","x":15.95,"z":3.4,"r":90,"text":"SALA 2"},{"t":"letrero","x":15.95,"z":4.9,"r":90,"text":"SALA 1"},{"t":"vidrio","x0":19.25,"z0":-4,"x1":19.25,"z1":1},{"t":"vidrio","x0":19.25,"z0":2.1,"x1":19.25,"z1":5.75},{"t":"muro","x0":19.25,"z0":5.75,"x1":23,"z1":5.75},{"t":"mesa","x0":20.3,"z0":-2,"x1":21.5,"z1":4.9},{"t":"tele","x":22.85,"z":2.8,"r":270},{"t":"letrero","x":19.2,"z":3.9,"r":270,"text":"SALA 11 "},{"t":"vidrio","x0":19.25,"z0":6.95,"x1":19.25,"z1":12},{"t":"mesa","x0":20.5,"z0":7,"x1":22.6,"z1":8.1},{"t":"planta_alta","x":22.5,"z":6.3,"r":0},{"t":"archivo","x0":0.2,"z0":5.95,"x1":1.9,"z1":6.35},{"t":"letrero","x":19.2,"z":9,"r":270,"text":"GERENCIA GENERAL"},{"t":"vidrio","x0":11,"z0":-6,"x1":11,"z1":-1},{"t":"vidrio","x0":11,"z0":-0.9,"x1":14,"z1":-0.9},{"t":"vidrio","x0":15.6,"z0":-5,"x1":15.6,"z1":-1},{"t":"mesa","x0":11.6,"z0":-3.55,"x1":15,"z1":-2.5},{"t":"letrero","x":12,"z":-0.85,"r":180,"text":"SALA 10"},{"t":"vidrio","x0":15.6,"z0":-0.9,"x1":17,"z1":-0.9},{"t":"vidrio","x0":17.9,"z0":0.1,"x1":19.25,"z1":0.1},{"t":"mesa","x0":16.4,"z0":-2.85,"x1":18.5,"z1":-2},{"t":"letrero","x":18.6,"z":0.15,"r":180,"text":"SALA 8 "},{"t":"mesa","x0":9.9,"z0":-1.3,"x1":10.7,"z1":-0.8},{"t":"planta_alta","x":10.6,"z":-2.6,"r":0},{"t":"meson","x0":4.2,"z0":0.6,"x1":6.2,"z1":1.2},{"t":"persona","x":5.2,"z":1.48,"r":0},{"t":"letrero","x":5.2,"z":1.7,"r":0,"text":"RECEPCIÓN"},{"t":"planta_alta","x":3.35,"z":-1.9,"r":0},{"t":"planta_alta","x":9.9,"z":-5.91,"r":0},{"t":"mesa","x0":-11.1,"z0":-10,"x1":-10.5,"z1":-5.5},{"t":"mesa","x0":-8,"z0":-7,"x1":-2.5,"z1":-5.5},{"t":"mesa","x0":-0.7,"z0":-4.1,"x1":0.5,"z1":-3.5},{"t":"planta","x":-6,"z":-2.97,"r":0},{"t":"planta_alta","x":-5.9,"z":-9.47,"r":0},{"t":"planta_alta","x":-12.3,"z":-8.36,"r":0},{"t":"tele","x":-4,"z":-2.8,"r":0},{"t":"letrero","x":-8,"z":-2.8,"r":0,"text":"LOUNGE"},{"t":"meson","x0":-15.25,"z0":-4.4,"x1":-14.6,"z1":-3.6},{"t":"meson","x0":-15.25,"z0":-2.2,"x1":-14.6,"z1":-1.1},{"t":"refri","x":-14.85,"z":-0.45,"r":90},{"t":"maquina","x":-12.2,"z":-0.55,"r":0},{"t":"dispensador","x":-12,"z":-4.1,"r":0},{"t":"mesa","x0":-14,"z0":-2.5,"x1":-13,"z1":-1.8},{"t":"letrero","x":-14,"z":-4.45,"r":180,"text":"COCINA"},{"t":"ventana","x0":-13.25,"z0":-12,"x1":22.5,"z1":-3},{"t":"meson","x0":21,"z0":10.5,"x1":21.5,"z1":12}],"bosses":[{"name":"Daniel Jara","look":"gonzalo","speed":1,"loop":false,"path":[{"x":20,"z":7.2,"w":3,"face":270,"sweep":30},{"x":20,"z":11.2,"w":3,"face":270,"sweep":30}]},{"name":"Edison Flaco","look":"alexandro","speed":1,"loop":false,"path":[{"x":-19.6,"z":10.6,"w":4,"face":90,"sweep":25},{"x":-19.6,"z":8.0,"w":3,"face":90,"sweep":30}]},{"name":"Martin Lion","look":"ricardo","speed":1.3,"loop":false,"path":[{"x":-17.6,"z":6.95,"w":3,"face":90,"sweep":30},{"x":7.8,"z":6.95,"w":2,"face":0,"sweep":20},{"x":18.4,"z":6.95,"w":3,"face":270,"sweep":30}]},{"name":"Claudius Hurtado","look":"mauricio","speed":1.2,"loop":false,"path":[{"x":-12.2,"z":-2.6,"w":3,"face":270,"sweep":30},{"x":-11.3,"z":-3.0,"w":0,"face":90,"sweep":0},{"x":-11.3,"z":-4.6,"w":0,"face":90,"sweep":0},{"x":3.6,"z":-4.5,"w":2,"face":180,"sweep":30},{"x":4.3,"z":-2.95,"w":0,"face":90,"sweep":0},{"x":7,"z":-2.7,"w":0,"face":90,"sweep":0},{"x":9.3,"z":-2.6,"w":0,"face":180,"sweep":0},{"x":9.3,"z":0.8,"w":0,"face":90,"sweep":0},{"x":14.5,"z":1.3,"w":3,"face":0,"sweep":30}]}]};
// Etapas en prueba: solo aparecen en dev. Para publicar una, sácala de esta lista.
const SOLO_DEV={etapa3:ETAPA3};
const ES_PROD=['operacion-cafecito.pages.dev','dnljrh-source.github.io'].includes(location.hostname);
// páginas: / (solo el daily y su historial), /etapas (juego con las etapas), /gestor (programar los días; solo dev)
const PAGE=(()=>{ const p=location.pathname.replace(/\/+$/,'').toLowerCase(); return p.endsWith('/gestor')?'gestor':p.endsWith('/etapas')?'juego':'daily'; })(); // la dirección principal es el daily
const EDITOR_ON=!ES_PROD||PAGE==='gestor'; // en prod solo existe dentro del gestor // el editor de mapas no existe en prod
const BUILTIN=Object.assign({original:ORIGINAL,etapa2:ETAPA2},ES_PROD&&PAGE!=='gestor'?{}:SOLO_DEV); // el gestor necesita la Etapa 3 como plantilla
const isBuiltin=id=>Object.prototype.hasOwnProperty.call(BUILTIN,id);

function num(v,def,min,max){ v=Number(v); if(!isFinite(v)) v=def; return clamp(v,min,max); }
function normR(v){ return ((Math.round(num(v,0,-3600,3600)/90)*90)%360+360)%360; }
/* líneas: rectas o diagonales. lineSnap endereza si el ángulo está a menos de tol grados de un eje */
function lineSnap(a,b,tol){ const dx=b.x-a.x, dz=b.z-a.z; if(!dx&&!dz) return {x:b.x,z:b.z};
  const ang=Math.abs(Math.atan2(dz,dx))/D2R, t=tol===undefined?8:tol;
  if(ang<t||ang>180-t) return {x:b.x,z:a.z}; if(Math.abs(ang-90)<t) return {x:a.x,z:b.z}; return {x:b.x,z:b.z}; }
const isDiag=it=>Math.abs(it.x1-it.x0)>1e-6&&Math.abs(it.z1-it.z0)>1e-6;
function segDist(px,pz,ax,az,bx,bz){ const dx=bx-ax, dz=bz-az, L2=dx*dx+dz*dz; let t=L2?((px-ax)*dx+(pz-az)*dz)/L2:0; t=clamp(t,0,1); const cx=ax+dx*t, cz=az+dz*t; return {d:Math.hypot(px-cx,pz-cz),cx,cz}; }
const CAFE_DEF={tiempo:4,pulsos:false,bono:0.2,giro:1.1,pausa:0.5,primero:0.6,max:3,zona:13};
const CAFE_RANGO={tiempo:[1,15,0.1],bono:[0.05,1,0.01],giro:[0.4,3,0.05],pausa:[0,3,0.05],primero:[0,5,0.05],max:[1,6,1],zona:[4,40,1]};
function cafeLimpio(c){ c=c||{}; const o={pulsos:c.pulsos===true}; for(const [k,[a,b,st]] of Object.entries(CAFE_RANGO)){ o[k]=Math.round(num(c[k],CAFE_DEF[k],a,b)/st)*st; o[k]=Math.round(o[k]*100)/100; } return o; }
function cafeEsDef(o){ return Object.keys(CAFE_DEF).every(k=>o[k]===CAFE_DEF[k]); }
function sanitizeMap(m){
  if(!m||typeof m!=='object') throw new Error('no es un mapa');
  const W=Math.round(num(m.size&&m.size.w,32,16,60)), D=Math.round(num(m.size&&m.size.d,22,12,60)), hx=W/2+2, hz=D/2+2;
  const X=v=>r2(num(v,0,-hx,hx)), Z=v=>r2(num(v,0,-hz,hz));
  const pt=(o,d)=>({x:X(o&&o.x!==undefined?o.x:d.x),z:Z(o&&o.z!==undefined?o.z:d.z),r:normR(o&&o.r!==undefined?o.r:d.r)});
  const ob=m.obj||{};
  const out={v:1,name:String(m.name||'Mapa').slice(0,40),size:{w:W,d:D},start:pt(m.start,ORIGINAL.start),
    estilo:m.estilo==='loft'?'loft':'clasico',
    obj:{capsule:('capsule' in ob)?(ob.capsule?pt(ob.capsule,ORIGINAL.obj.capsule):null):pt(null,ORIGINAL.obj.capsule),
      machines:(Array.isArray(ob.machines)?ob.machines:(ob.machine?[ob.machine]:[])).slice(0,6).map(q=>pt(q,ORIGINAL.obj.machines[0])),desk:pt(ob.desk,ORIGINAL.obj.desk)},items:[],bosses:[]};
  if(!out.obj.machines.length) out.obj.machines=[pt(null,ORIGINAL.obj.machines[0])];
  { const c=cafeLimpio(ob.cafe); if(!cafeEsDef(c)) out.obj.cafe=c; }
  out.obj.desk={x:out.start.x,z:out.start.z,r:out.start.r};
  for(const it of (Array.isArray(m.items)?m.items:[]).slice(0,900)){
    if(!it||typeof it!=='object'||!Object.prototype.hasOwnProperty.call(TYPES,it.t)) continue;
    const T=TYPES[it.t];
    if(T.kind==='point'){ const o={t:it.t,x:X(it.x),z:Z(it.z),r:normR(it.r)}; if(it.t==='letrero') o.text=String(it.text||'LETRERO').slice(0,22); if(it.t==='puerta'&&it.text) o.text=String(it.text).slice(0,12); if(it.t==='salida'){ const tt=Number(it.tiempo); if(isFinite(tt)&&tt>0) o.tiempo=Math.round(Math.min(30,Math.max(0.5,tt))*10)/10; const tc=Number(it.cierra); if(isFinite(tc)&&tc>0) o.cierra=Math.round(Math.min(120,Math.max(1,tc))*10)/10; if(it.jefeCierra===true) o.jefeCierra=true; } if((it.t==='puerta_real'||it.t==='salida')&&it.abierta===true) o.abierta=true;
    if(it.t==='aseo'){ if(['rubio','moreno','negro'].includes(it.tono)) o.tono=it.tono; if(['bun','long','cola'].includes(it.pelo)) o.pelo=it.pelo; }
    if(it.t==='npc'){ o.anim=['espera','conversa','baila'].includes(it.anim)?it.anim:'espera'; if(['h','m'].includes(it.sexo)) o.sexo=it.sexo; if(['rubio','moreno','negro'].includes(it.tono)) o.tono=it.tono; if(['top','bald','jopo','bun','long','cola'].includes(it.pelo)) o.pelo=it.pelo; } out.items.push(o); continue; }
    const o={t:it.t,x0:X(it.x0),z0:Z(it.z0),x1:X(it.x1),z1:Z(it.z1)};
    if(T.kind==='line'){ const q=lineSnap({x:o.x0,z:o.z0},{x:o.x1,z:o.z1},2); o.x1=q.x; o.z1=q.z; if(it.t==='puerta_vidrio'){ if(Math.abs(o.x1-o.x0)>=Math.abs(o.z1-o.z0)) o.z1=o.z0; else o.x1=o.x0; } if(Math.hypot(o.x1-o.x0,o.z1-o.z0)<0.05){ o.x1=r2(o.x0+(o.x1>=o.x0?0.05:-0.05)); o.z1=o.z0; } }
    else { if(Math.abs(o.x1-o.x0)<0.05) o.x1=r2(Math.min(o.x0,o.x1)+0.05); if(Math.abs(o.z1-o.z0)<0.05) o.z1=r2(Math.min(o.z0,o.z1)+0.05); }
    if(it.t==='piso') o.mat=['baldosa','madera','cemento','alfombra'].includes(it.mat)?it.mat:'baldosa';
    if(it.t==='cubiculos') o.gente=r2(num(it.gente,0.25,0,1));
    if(it.t==='puerta_vidrio'&&it.abierta===true) o.abierta=true;
    out.items.push(o);
  }
  for(const b of (Array.isArray(m.bosses)?m.bosses:[]).slice(0,4)){
    if(!b||typeof b!=='object') continue;
    out.bosses.push({name:String(b.name||'Jefe').slice(0,18),look:LOOK_BY[b.look]?b.look:'gonzalo',speed:r2(num(b.speed,1.3,0.5,3)),loop:b.loop!==false,
      path:(Array.isArray(b.path)?b.path:[]).slice(0,30).map(w=>({x:X(w&&w.x),z:Z(w&&w.z),w:r2(num(w&&w.w,0,0,20)),face:((Math.round(num(w&&w.face,0,-720,720))%360)+360)%360,sweep:Math.round(num(w&&w.sweep,30,0,90))}))});
  }
  return out;
}

export {
  LOOKS, LOOK_BY, TYPES, OBJ_LABEL,
  ORIGINAL, ETAPA2, ETAPA3, SOLO_DEV,
  ES_PROD, PAGE, EDITOR_ON, BUILTIN, isBuiltin,
  num, normR, lineSnap, isDiag, segDist,
  CAFE_DEF, CAFE_RANGO, cafeLimpio, cafeEsDef,
  sanitizeMap
};
