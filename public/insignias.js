/* Insignias de nivel: una por escalón, con color, forma y dibujo propios (escudo = torneos, hexágono = mano a mano). Cuanto más alto, más adornos: laureles, alas y corona.
   Cada una: [claro, medio, oscuro, borde claro, borde oscuro, cinta]. nvIns(tipo, escalón, número, clase) */
const NV_C={dt:[['#e08a5b','#b0502c','#5c2111','#f0b795','#7a3a20','#6d2a15'],['#58c98a','#1f8a55','#0b3f29','#c9e6d2','#2f6b4b','#0f5236'],['#6fa8ff','#2a62d6','#102a74','#dfe8f6','#5b7199','#173a96'],['#ff7a86','#cc2140','#5e0a22','#ffe3e0','#9a4a55','#8c1230'],['#ffffff','#8fd0f5','#2d7fc0','#ffffff','#5f8fb8','#1f4f8f']],
 mm:[['#c9a07a','#8a5d3b','#43291a','#e2c8ae','#6b4a30','#553420'],['#8fd66a','#4a9a35','#1d4a19','#dff0cf','#4c7a3a','#2a6120'],['#4fd6d0','#14898f','#07414a','#d4f5f2','#2f757b','#0b565f'],['#c08bff','#7a35d8','#341070','#ecdcff','#6a4a9c','#4c1a9a'],['#ff9a5c','#e0402a','#6b1010','#ffe0cc','#9c4632','#981d14'],['#ff7ad9','#6a3df0','#0f1440','#ffffff','#7d6fc0','#2a1a7a']]};
const NV_BALL=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#1b2430" stroke-width="1.6"/><path d="M${x} ${y-r*.42}l${r*.4} ${r*.29}-${r*.15} ${r*.47}h-${r*.5}l-${r*.15}-${r*.47}z" fill="#1b2430"/><path d="M${x} ${y-r*.42}V${y-r}M${x+r*.4} ${y-r*.13}l${r*.53}-${r*.2}M${x+r*.25} ${y+r*.34}l${r*.34} ${r*.46}M${x-r*.25} ${y+r*.34}l-${r*.34} ${r*.46}M${x-r*.4} ${y-r*.13}l-${r*.53}-${r*.2}" stroke="#1b2430" stroke-width="1.5"/>`;
const NV_STAR=(x,y,r,f,s)=>{let p='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;p+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(1)+' '+(y+q*Math.sin(a)).toFixed(1)}return`<path d="${p}z" fill="${f}" stroke="${s}" stroke-width="1.6" stroke-linejoin="round"/>`};
const NV_D={dt:[
 // Barrio: pelota contra la medianera
 c=>`<path d="M26 58h44M26 50h44M26 42h44M36 42v8M52 42v8M66 42v8M30 50v8M44 50v8M58 50v8" stroke="${c[2]}" stroke-width="1.8" opacity=".55"/>`+NV_BALL(48,42,14),
 // Regional: ruta que se pierde entre las sierras, con el sol detrás
 c=>`<circle cx="48" cy="36" r="10" fill="#ffb27a"/><path d="M22 58l13-20 9 11 9-15 21 24z" fill="${c[2]}"/><path d="M35 38l4.5 5.5-4 2-3.5-1.5zM53 34l5 6-4 3-4-3z" fill="#fff"/><path d="M44 62l3-13h2.5l5 13z" fill="#e9eef2"/><path d="M48.3 52v3M48.7 57v4" stroke="${c[2]}" stroke-width="1.2"/>`,
 // Ascenso: flechas que suben
 c=>`<path d="M48 22l17 15v9L48 31 31 46v-9z" fill="#fff" stroke="${c[2]}" stroke-width="1.8" stroke-linejoin="round"/><path d="M48 36l17 15v9L48 45 31 60v-9z" fill="#bcd4ff" stroke="${c[2]}" stroke-width="1.8" stroke-linejoin="round"/>`,
 // Primera: copa
 c=>`<path d="M35 26h26v10c0 9-5 14-13 14s-13-5-13-14z" fill="#fff" stroke="${c[2]}" stroke-width="2"/><path d="M35 29h-7c0 8 3 12 9 13M61 29h7c0 8-3 12-9 13" fill="none" stroke="#fff" stroke-width="3.2"/><path d="M45 50h6v5h6v5H39v-5h6z" fill="#fff" stroke="${c[2]}" stroke-width="1.8"/><path d="M40 29v7c0 4 1.5 7 4 9" stroke="${c[0]}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
 // Selección: bastones y pelota con laureles
 c=>`<path d="M30 14v52M42 12v64M54 12v64M66 14v52" stroke="#3f9bdc" stroke-width="6" opacity=".75"/>`+NV_BALL(48,40,15)],
mm:[
 // Potrero: dos buzos de arco y la pelota
 c=>`<path d="M24 60h48" stroke="${c[2]}" stroke-width="3" stroke-linecap="round"/><path d="M27 59V32M69 59V32" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M27 32h42" stroke="#fff" stroke-width="2" stroke-dasharray="4 3"/>`+NV_BALL(48,49,10),
 // Amateur: botín
 c=>`<path d="M27 32l13-3 6 11c8 4 21 5 24 10 1.5 3 0 7-3 7H31c-4 0-5-3-5-7z" fill="#fff" stroke="${c[2]}" stroke-width="2" stroke-linejoin="round"/><path d="M47 40l-4 4M52 42l-4 4M57 44l-3 4" stroke="${c[1]}" stroke-width="2.4" stroke-linecap="round"/><path d="M27 51h43" stroke="${c[1]}" stroke-width="2.4"/><path d="M32 57v4M41 57v4M55 57v4M64 57v4" stroke="${c[2]}" stroke-width="3.2" stroke-linecap="round"/>`,
 // Titular: camiseta con el 1 a 11 de siempre
 c=>`<path d="M38 24l-14 7 5 11 6-2v21h26V40l6 2 5-11-14-7c-3 5-17 5-20 0z" fill="#fff" stroke="${c[2]}" stroke-width="2" stroke-linejoin="round"/><path d="M42 32v28M54 32v28" stroke="${c[0]}" stroke-width="5"/><text x="48" y="54" text-anchor="middle" font-family="'Lilita One',sans-serif" font-size="19" fill="${c[2]}" stroke="#fff" stroke-width="3.5" paint-order="stroke">9</text>`,
 // Figura: estrella
 c=>NV_STAR(48,42,20,'#fff',c[2])+NV_STAR(48,42,11,c[0],'none'),
 // Crack: rayo sobre llamas
 c=>`<path d="M48 18c3 9 17 14 17 29a17 17 0 0 1-34 0c0-7 4-11 7-15 1 4 3 6 5 6 1-7 0-13 5-20z" fill="#ffd9b8" stroke="${c[2]}" stroke-width="2" stroke-linejoin="round"/><path d="M52 31L39 48h8l-3 13 14-18h-8z" fill="${c[1]}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>`,
 // Leyenda: diamante
 c=>`<path d="M34 26h28l10 12-24 25-24-25z" fill="#fff" stroke="${c[2]}" stroke-width="2" stroke-linejoin="round"/><path d="M34 26l5 12h18l5-12z" fill="#a8ecff"/><path d="M24 38h15l9 25z" fill="#ffb8ec"/><path d="M39 38h18l-9 25z" fill="#d9c4ff"/><path d="M57 38h15L48 63z" fill="#8fb4ff"/><path d="M34 26l5 12 9-12 9 12 5-12M24 38h48M39 38l9 25 9-25" fill="none" stroke="${c[2]}" stroke-width="1.4" stroke-linejoin="round"/>`]};
let NVN=0;
function nvIns(t,i,v,cl){const c=NV_C[t][i],n='nv'+(++NVN),L=NV_C[t].length-1,sh=t=='dt'?'M48 7l33 9v30c0 21-13 34-33 43C28 80 15 67 15 46V16z':'M48 6l33 18v40L48 84 15 64V24z',in1=t=='dt'?'M48 13l27 7.5V46c0 17-10 28-27 36-17-8-27-19-27-36V20.5z':'M48 13l27 14.5v33L48 77 21 60.5v-33z',
 al=i>=L-1,lau=i>=2&&!al||i==L-1&&t=='dt',st=i+1,hoja=(x,y,a)=>`<ellipse cx="${x}" cy="${y}" rx="3" ry="7" transform="rotate(${a} ${x} ${y})"/>`,H=[[10,66,-38],[6,55,-22],[4.5,43,-8],[6,31,8]];
 return`<svg class="nvi${cl?' '+cl:''}" viewBox="-8 -14 112 124" aria-hidden="true"><defs><linearGradient id="${n}a" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".52" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient><linearGradient id="${n}b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c[3]}"/><stop offset=".48" stop-color="${c[4]}"/><stop offset=".55" stop-color="${c[3]}"/><stop offset="1" stop-color="${c[4]}"/></linearGradient><clipPath id="${n}c"><path d="${in1}"/></clipPath></defs>`
 +(lau?`<g fill="${c[0]}" stroke="${c[2]}" stroke-width="1">${H.map(h=>hoja(...h)+hoja(96-h[0],h[1],-h[2])).join('')}</g>`:'')
 +(al&&!lau?`<g fill="${c[3]}" stroke="${c[4]}" stroke-width="1.5" stroke-linejoin="round">${['M17 26C6 24-3 16-6 6c-2 18 6 30 23 34z','M17 40C7 39 0 34-4 26c0 16 7 25 21 28z','M17 53C10 53 4 50 0 44c1 13 7 20 18 22z'].map(d=>`<path d="${d}"/><path d="${d}" transform="matrix(-1 0 0 1 96 0)"/>`).join('')}</g>`:'')
 +`<path d="${sh}" fill="url(#${n}b)" stroke="${c[2]}" stroke-width="2" stroke-linejoin="round"/><path d="${in1}" fill="url(#${n}a)" stroke="${c[2]}" stroke-width="1.5" stroke-linejoin="round"/><g clip-path="url(#${n}c)">${NV_D[t][i](c)}<path d="M8 6h80v18C64 26 34 34 8 52z" fill="#fff" opacity=".16"/></g>`
 +(i==L?`<path d="M32 9l-4-15 10 7L48-7l10 8 10-7-4 15z" fill="${t=='dt'?'#ff8fa0':'#ff9be6'}" stroke="${c[2]}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="28" cy="-5" r="2.6" fill="#fff"/><circle cx="48" cy="-6" r="2.8" fill="#fff"/><circle cx="68" cy="-5" r="2.6" fill="#fff"/>`:'')
 +(v!=null?`<path d="M12 80l-9 3 5 8-5 9 17-2V82zM84 80l9 3-5 8 5 9-17-2V82z" fill="${c[2]}"/><path d="M12 76q36 9 72 0v20q-36 9-72 0z" fill="${c[5]}" stroke="${c[3]}" stroke-width="1.6" stroke-linejoin="round"/><text x="48" y="98" text-anchor="middle" font-family="'Lilita One','Barlow Condensed',sans-serif" font-size="21" fill="#fff">${v}</text>`
  :Array.from({length:st},(_,k)=>NV_STAR(48+(k-(st-1)/2)*13,95,6,c[0],c[2])).join(''))+'</svg>'}
// Tira con todos los niveles y desde cuánto se entra; los que faltan van apagados. v: tu nivel (sin v, todos encendidos).
const nvTira=(t,v)=>{const L=t=='mm'?DTP.RANGOS:DTP.NIVELES,i=v==null?-1:L.reduce((a,x,j)=>v>=x[0]?j:a,0);return`<div class="nvs${v==null?'':' con'}">${L.map((x,j)=>`<div class="${j==i?'on':v!=null&&j>i?'no':''}">${nvIns(t,j)}<b>${x[1]}</b><small>${j?x[0]:'hasta '+(L[1][0]-1)}</small></div>`).join('')}</div>`};
const nvIdx=(t,v)=>(t=='mm'?DTP.RANGOS:DTP.NIVELES).reduce((a,x,j)=>v>=x[0]?j:a,0);
