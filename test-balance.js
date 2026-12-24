// Auditoría reproducible de Primera. Solo mide; no modifica ratings ni reglas del juego.
let seed=20261107;
Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const DATA=require('./public/data');
if(process.env.BALANCE_K)DATA.NORMAL.K=Number(process.env.BALANCE_K);
const ENG=require('./public/engine');

const clubs=DATA.DIVS.find(d=>d.id==='ar1').teams.map(t=>t.id);
if(clubs.length!==30)throw new Error('Primera debe tener 30 clubes; encontrados: '+clubs.length);

const seasons=Number(process.env.BALANCE_SEASONS||60);
const tournaments=seasons*2;
const stats=Object.fromEntries(clubs.map(id=>[id,{champ:0,top4:0,top8:0,pos:0}]));
const cmp=(a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.g-a.g;
// El fixture es el del motor (primFx27): Apertura y Clausura de 15 fechas, tabla única.
function primFixtures(){
 const fx=ENG.primFx27(clubs),T=[fx.slice(0,15),fx.slice(15)];
 T.forEach(t=>{const ap=Object.fromEntries(clubs.map(id=>[id,0]));t.flat().forEach(([a,b])=>{ap[a]++;ap[b]++});
  if(t.length!==15||t.flat().length!==225||clubs.some(id=>ap[id]!==15))throw new Error('Fixture de Primera inválido: debe tener 15 fechas y 15 partidos por club')});
 return T;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rates=Object.fromEntries(clubs.map(id=>[id,ENG.teamStrength(id,{mix:false})]));
const tacCache={};
function getTac(team,st=1,pr=1,formation){const key=team+'|'+st+'|'+pr+'|'+(formation==null?'best':formation);return tacCache[key]||(tacCache[key]=makeTac(team,st,pr,formation))}
function preGoals(lambda){const lim=Math.exp(-lambda);let p=1,k=0;do{k++;p*=Math.random()}while(p>lim&&k<9);return k-1}
function playStage(fx,zones){
 const T=Object.fromEntries(clubs.map(id=>[id,{id,pj:0,g:0,e:0,p:0,gf:0,ga:0,pts:0}]));
 for(const round of fx)for(const [home,away] of round){
  const match=ENG.simGame(home,away,{mix:false}),h=match.ga,a=match.gb,A=T[home],B=T[away];
  A.pj++;B.pj++;A.gf+=h;A.ga+=a;B.gf+=a;B.ga+=h;
  if(h>a){A.pts+=3;A.g++;B.p++}else if(h<a){B.pts+=3;B.g++;A.p++}else{A.pts++;B.pts++;A.e++;B.e++}
 }
 const orders=zones.map(z=>z.map(id=>T[id]).sort(cmp));
 orders.forEach(order=>order.forEach((q,i)=>{const x=stats[q.id];x.pos+=i+1;if(i<4)x.top4++;if(i<8)x.top8++}));
 return{map:T,rows:clubs.map(id=>T[id]),orders};
}
function addStages(A,B){
 const out={};
 clubs.forEach(id=>{const x=A.map[id],y=B.map[id];out[id]={id,pj:x.pj+y.pj,g:x.g+y.g,e:x.e+y.e,p:x.p+y.p,gf:x.gf+y.gf,ga:x.ga+y.ga,pts:x.pts+y.pts}});
 return out;
}
const champions=[];
for(let s=0;s<seasons;s++){
 const career=ENG.realNew({me:{club:'river'}}),zones=ENG.primZ(career);
 if(zones.length!==1||zones[0].length!==30||career.zones.ar1)throw new Error('La Primera realista no tiene una tabla única de 30 clubes');
 const [fxA,fxC]=primFixtures(),A=playStage(fxA,zones),B=playStage(fxC,zones),annual=addStages(A,B);
 for(const [name,stage,index] of [['Apertura',A,0],['Clausura',B,1]]){
  const seeds=ENG.poSeeds(zones,Object.values(annual),[A.map],index);
  if(!seeds||seeds.length!==16||new Set(seeds).size!==16)throw new Error('Clasificación inválida a playoffs de '+name);
  const champ=ENG.poSim(seeds,name).champ;
  if(!stats[champ])throw new Error('Campeón no pertenece a Primera: '+champ);
  stats[champ].champ++;champions.push(champ);
 }
}
const ranked=clubs.map(id=>({id,...stats[id],avgPos:+(stats[id].pos/tournaments).toFixed(2),
 champPct:+(stats[id].champ/tournaments*100).toFixed(1),top4Pct:+(stats[id].top4/tournaments*100).toFixed(1),
 top8Pct:+(stats[id].top8/tournaments*100).toFixed(1)})).sort((a,b)=>a.avgPos-b.avgPos);

function bestXI(team,fixedFormation){
 const sq=DATA.squad(team),formations=fixedFormation==null?DATA.FM.map((_,i)=>i):[fixedFormation];let best=null;
 for(const f of formations){const xi=DATA.autoXI(sq,f),sl=DATA.slots(f);
  const score=xi.reduce((v,i,k)=>v+(i>=0?DATA.roleOvr(sq[i],sl[k])*(sq[i].p===sl[k]?1:.8):0),0);
  if(!best||score>best.score)best={f,xi,score};
 }
 return best;
}
function makeTac(team,st=1,pr=1,formation){
 const sq=DATA.squad(team),b=bestXI(team,formation),xi=b.xi;
 const cap=xi.reduce((best,i)=>((sq[i].at?.lea||50)*.65+sq[i].r*.35)>
  ((sq[best].at?.lea||50)*.65+sq[best].r*.35)?i:best,xi[0]);
 const pk=xi.reduce((best,i)=>sq[i].p==='DEL'&&(best<0||(sq[i].at?.rem||0)>(sq[best].at?.rem||0))?i:best,-1);
 return{f:b.f,st,pr,wing:0,sal:0,mk:0,auto:0,xi,cap,pk,k1:DATA.TM[team].c1,k2:DATA.TM[team].c2};
}
const tacticalMatchups=[['rosario','godoycruz'],['river','riestra'],['boca','banfield'],['estudiantes','newells'],['belgrano','sarmiento'],['lanus','gimnasia'],['racing','gimnasiamza'],['independiente','huracan'],['velez','madryn'],['talleres','tigre'],['argentinos','barracas'],['centralcba','rivadavia'],['atletico','instituto'],['defensa','union'],['sanlorenzo','platense']];
const tacticalClubs=tacticalMatchups.flat();
if(tacticalClubs.length!==30||new Set(tacticalClubs).size!==30||clubs.some(id=>!tacticalClubs.includes(id)))throw new Error('La muestra táctica debe incluir exactamente los 30 clubes');
function tacticalSample(label,st,pr,formation,n=450){
 const out={w:0,d:0,l:0,gf:0,ga:0},perPair=n/tacticalMatchups.length;
 for(let i=0;i<n;i++){
  const [A,B]=tacticalMatchups[Math.floor(i/perPair)],tacticalTeam=i%2===0?A:B,other=tacticalTeam===A?B:A;
  const tacticHome=Math.floor(i/2)%2===0,home=tacticHome?tacticalTeam:other,away=tacticHome?other:tacticalTeam;
  const opts={mix:false},useCustom=!(st===1&&pr===1&&formation==null);
  if(useCustom){if(home===tacticalTeam)opts.tacA=getTac(home,st,pr,formation);else opts.tacB=getTac(away,st,pr,formation)}
  const match=ENG.simGame(home,away,opts);
  const gf=home===tacticalTeam?match.ga:match.gb,ga=home===tacticalTeam?match.gb:match.ga;out.gf+=gf;out.ga+=ga;
  if(gf>ga)out.w++;else if(gf===ga)out.d++;else out.l++;
 }
 return{configuration:label,matches:n,w:out.w,d:out.d,l:out.l,ppg:+((out.w*3+out.d)/n).toFixed(3),
  goalsFor:+(out.gf/n).toFixed(2),goalsAgainst:+(out.ga/n).toFixed(2),formation:formation==null?'mejor XI':DATA.FN[formation]};
}
const tactics=[
 tacticalSample('equilibrada',1,1,null),
 tacticalSample('defensiva',0,1,null),
 tacticalSample('ofensiva',2,1,null),
 tacticalSample('presion baja',1,0,null),
 tacticalSample('presion alta',1,2,null),
 tacticalSample('ofensiva + presion alta',2,2,null),
 tacticalSample('defensiva + presion baja',0,0,null),
 tacticalSample('4-3-3',1,1,1),
 tacticalSample('4-4-2',1,1,0),
 tacticalSample('4-5-1',1,1,3),
 tacticalSample('3-5-2',1,1,2),
 tacticalSample('4-2-3-1',1,1,5)
];
const strengthRanking=clubs.map(id=>({id,attack:+rates[id].a.toFixed(2),midfield:+rates[id].m.toFixed(2),defense:+rates[id].d.toFixed(2),overall:+((rates[id].a+rates[id].m+rates[id].d)/3).toFixed(2)})).sort((a,b)=>b.overall-a.overall);
const result={
 format:'Primera realista 2027: tabla única, Apertura y Clausura de 15 fechas (fixture del motor), los 16 primeros a playoffs. Liga, playoffs y muestra táctica simulados con simGame real.',
 seasons,tournaments,clubs:clubs.length,
 normalizationK:DATA.NORMAL.K,uniqueChampions:[...new Set(champions)].length,
 effectiveStrengthRange:+(strengthRanking[0].overall-strengthRanking[strengthRanking.length-1].overall).toFixed(2),
 strongestEffective:strengthRanking.slice(0,5),weakestEffective:strengthRanking.slice(-5).reverse(),
 avgPositionSpread:+(Math.max(...ranked.map(x=>x.avgPos))-Math.min(...ranked.map(x=>x.avgPos))).toFixed(2),
 titleDistribution:ranked.map(({id,champ,champPct,avgPos,top4Pct,top8Pct})=>({id,champ,champPct,avgPos,top4Pct,top8Pct})),
 strongestXI:clubs.map(id=>{const b=bestXI(id);return{id,xi:+(b.score/11).toFixed(2),formation:DATA.FN[b.f]}}).sort((a,b)=>b.xi-a.xi).slice(0,5),
 weakestXI:clubs.map(id=>{const b=bestXI(id);return{id,xi:+(b.score/11).toFixed(2),formation:DATA.FN[b.f]}}).sort((a,b)=>a.xi-b.xi).slice(0,5),
 tacticalMatchups,tacticalComparison:tactics
};
console.log(JSON.stringify(result,null,2));
