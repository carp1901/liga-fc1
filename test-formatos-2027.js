// Formatos AFA 2027 en la carrera realista: Primera en tabla única (15 + 15 fechas, playoffs de 16, descenso por anual y por promedio),
// zonas reales o sorteadas e interzonales en Primera Nacional y Primera C, y pase de las carreras guardadas con el formato anterior.
const E=require('./public/engine'),D=require('./public/data');let mal=0;const ok=(c,t)=>{console.log((c?'  ok ':'  FALLA ')+t);if(!c)mal++};
E.CFG.offline=true;const DIV=id=>D.DIVS.find(d=>d.id==id).teams.map(t=>t.id),k2=(a,b)=>[a,b].sort().join('|'),ord=(a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.g-a.g;
// los planteles no cambian estas reglas y son lo que más tarda: solo la primera carrera de «Varias temporadas» los lleva
const nueva=o=>{const c=E.realNew(o);if(c.rosters)c.rosters=null;return c};
const pares=t=>t.split(',').map(x=>x.split('-'));
// sala real creada con la configuración de la carrera: devuelve el fixture que arma el motor
let nS=0;function sala(car){const code='f27'+(++nS),cf=E.careerCfg(car);let e=E.act({pid:'p'+nS,a:'create',off:1,speed:1,room:code,name:'DT',cfg:cf});if(!e)e=E.act({pid:'p'+nS,a:'pick',room:code,team:car.me.club});const r=E.rooms[code];if(e||!r)throw new Error('sala: '+e);clearInterval(r.timer);delete E.rooms[code];return{cf,r}}
// tabla y tabla del Apertura a partir de un fixture jugado al azar
function jugar(fx,ids,seg,f){const T={};ids.forEach(id=>T[id]={id,pj:0,g:0,e:0,p:0,gf:0,ga:0,pts:0});let S0=null;fx.forEach((R,i)=>{R.forEach(([a,b])=>{if(!a||!b)return;const x=f?f(a,b):Math.floor(Math.random()*4),y=f?f(b,a):Math.floor(Math.random()*4),A=T[a],B=T[b];A.pj++;B.pj++;A.gf+=x;A.ga+=y;B.gf+=y;B.ga+=x;if(x>y){A.pts+=3;A.g++;B.p++}else if(y>x){B.pts+=3;B.g++;A.p++}else{A.pts++;B.pts++;A.e++;B.e++}});if(seg&&i+1==seg)S0=JSON.parse(JSON.stringify(T))});return{table:Object.values(T).sort(ord),segT:S0?[S0,T]:undefined}}
const temporada=(car,f)=>{const{cf,r}=sala(car);return{cf,r,...jugar(r.fx,cf.teams,cf.seg&&cf.seg[0],f)}};

// en dos partes para que corran en paralelo: test-formatos-2027-temporadas.js pide la segunda
if(process.env.F27_PARTE!='temporadas'){
console.log('Datos 2027');
{const Z=D.AR27.zonas;['ar2','ar4'].forEach(d=>{const z=Z[d].map(x=>x.split(',')),ids=DIV(d);ok(z.flat().length==ids.length&&new Set(z.flat()).size==ids.length&&z.flat().every(i=>ids.includes(i))&&z[0].length==z[1].length,d+': las dos zonas tienen exactamente los '+ids.length+' clubes de la división');
  D.AR27.iz[d].forEach((f,i)=>{const p=pares(f);ok(p.flat().length==ids.length&&new Set(p.flat()).size==ids.length&&p.every(([a,b])=>z[0].includes(a)!=z[0].includes(b)),d+': interzonal '+(i+1)+' con todos los clubes una vez y siempre de zonas distintas')});
  const all=D.AR27.iz[d].flatMap(pares).map(q=>k2(...q));ok(new Set(all).size==all.length,d+': ningún interzonal repetido en la rueda')});
 const p=pares(D.AR27.prim),a1=DIV('ar1');ok(p.length==15&&new Set(p.flat()).size==30&&p.flat().every(i=>a1.includes(i)),'Primera: 15 cruces con los 30 clubes');
 const H=D.AR_PROM_PREV;ok(Object.keys(H).length==28&&Object.keys(H).every(i=>a1.includes(i))&&!H.madryn&&!H.godoycruz,'promedios: 28 clubes con puntos; los dos ascendidos sin arrastre')}

console.log('Primera: fixture');
{let bien=true,cl=true,loc=true,rep=true,rach=0,fch=0,t=0;const base=pares(D.AR27.prim).map(q=>k2(...q)),ids=DIV('ar1');
 for(let k=0;k<40;k++){const t0=Date.now(),F=E.primFx27(ids);t=Math.max(t,Date.now()-t0);if(F.length!=30||F.some(f=>f.length!=15||new Set(f.flat()).size!=30))bien=false;
  const cu={},L={},seq={};ids.forEach(i=>{L[i]=[0,0];seq[i]=[]});F.forEach((f,i)=>f.forEach(([a,b])=>{(cu[k2(a,b)]=cu[k2(a,b)]||[]).push([i,a]);L[a][i<15?0:1]++;seq[a].push(1);seq[b].push(0)}));
  if(Object.keys(cu).length!=435)bien=false;Object.entries(cu).forEach(([q,x])=>{const c=base.includes(q);if(x.length!=(c?2:1))rep=false;if(c&&!(x[0][0]<15&&x[1][0]>=15&&x[0][1]!=x[1][1]))cl=false});
  ids.forEach(i=>{if(L[i].some(n=>n<7||n>8)||L[i][0]+L[i][1]!=15)loc=false;let r=1;for(let j=1;j<30;j++){r=seq[i][j]==seq[i][j-1]?r+1:1;rach=Math.max(rach,r)}});
  fch+=new Set(base.map(q=>cu[q][0][0])).size}
 ok(bien,'30 fechas de 15 partidos y los 435 cruces posibles');ok(rep,'29 rivales una vez y solo el clásico dos veces');ok(cl,'el clásico cae una vez en cada torneo, con la localía invertida');ok(loc,'localías parejas: 7 u 8 por torneo y 15 en el año');ok(rach<=4,'rachas de local o visitante cortas (máximo '+rach+')');ok(fch/40>=5,'los clásicos quedan repartidos ('+(fch/40).toFixed(1)+' fechas distintas por torneo)');ok(t<400,'el fixture se arma rápido ('+t+' ms el peor)')}

console.log('Primera: temporada');
let carA=nueva({me:{club:'tigre'}});
{ok(!carA.zones.ar1&&carA.f27==1&&carA.zr.ar2&&carA.zr.ar4,'sin zonas en Primera; el Nacional y la C usan las reales');
 const s=temporada(carA);ok(s.cf.prim==2&&s.cf.seg.join()=='15,15'&&!s.r.cfg.zones&&s.r.cfg.seg.join()=='15,15'&&s.r.total==30,'sala de 30 clubes en tabla única, dos torneos de 15 fechas');
 const Z=E.primZ(carA),sd=[0,1].map(i=>E.poSeeds(Z,s.table,s.segT,i)),ap=Object.values(s.segT[0]).sort(ord).map(q=>q.id);ok(sd[0].join()==ap.slice(0,16).join()&&sd[1].length==16,'a los playoffs van los 16 primeros');
 const b=E.poBracket(sd[0]).teams;ok(b[0]==ap[0]&&b[1]==ap[15]&&b.indexOf(ap[1])>=8,'1.º contra 16.º, y el 1.º y el 2.º solo se cruzan en la final');
 const r=E.careerClose(carA,s.table,s.segT);ok(!r.error,'cierra la temporada '+(r.error||''));const d=r.summary.cats[0],an=s.table.map(q=>q.id),x=E.primDesc(s.table,carA.prom);
 ok(d.down.length==2&&d.down.includes(an[29])&&d.down.every(i=>x.desc.includes(i)),'bajan dos: el último de la anual y el del promedio');ok(d.champ==an[0],'el 1.º de la anual es el Campeón de Liga');ok(d.po.tor.length==2&&d.po.tor.every(t=>t.rds[0].m.length==8)&&d.po.desc.length==2,'los dos playoffs y el motivo de cada descenso, en el resumen');
 ok(Object.keys(r.car.prom).length==30&&d.up.length==0&&r.car.cats[0].teams.filter(i=>!r.car.prom[i].length).length==2,'los dos ascendidos arrancan el promedio de cero');
 const q=an.find(i=>r.car.cats[0].teams.includes(i)&&(D.AR_PROM_PREV[i]||[]).filter(Boolean).length==2);ok(r.car.prom[q].length==2&&r.car.prom[q][0][0]==D.AR_PROM_PREV[q][1]&&r.car.prom[q][1][0]==s.table.find(z=>z.id==q).pts&&r.car.prom[q][1][1]==30,'el promedio guarda la temporada anterior y la que termina')}

console.log('Descensos');
{const an=['a','b','c','d'].map((id,i)=>({id,pj:30,pts:60-10*i,g:0,gf:0,ga:0}));
 let x=E.primDesc(an,{a:[[10,32]],b:[[60,32]],c:[[60,32]],d:[[60,32]]});ok(x.desc.join()=='a,d','caso normal: el peor promedio y el último de la anual');
 x=E.primDesc(an,{a:[[60,32]],b:[[60,32]],c:[[60,32]],d:[[20,32]]});ok(x.desc.join()=='c,d','mismo club último en las dos tablas: baja también el penúltimo de la anual');
 x=E.primDesc(an,{a:[[20,32],[20,32]],b:[],c:[[60,32]],d:[[60,32]]});ok(Math.abs(x.prom.find(p=>p.id=='b').v-50/30)<1e-9&&x.prom.find(p=>p.id=='a').pj==94,'el ascendido promedia solo lo jugado en Primera')
 // campeón de la anual que baja por promedio: el título no se pierde
 const s=temporada(carA),t=s.table.map(q=>({...q})),c={...carA,prom:Object.fromEntries(t.map((q,i)=>[q.id,i?[[60,32]]:[[0,32],[0,32]]]))},r=E.careerClose(c,t,s.segT);ok(!r.error&&r.summary.cats[0].champ==t[0].id&&r.summary.cats[0].down.includes(t[0].id),'un campeón que baja por promedio conserva el título')}

console.log('Primera Nacional y Primera C');
[['ar2','quilmes',36,[7,25],1],['ar4','alem',32,[4,8,12,20,24,28],3]].forEach(([d,club,F,fe,n])=>{['real','azar'].forEach(z=>{
 const car=nueva({me:{club},zonas:z}),s=temporada(car),zs=car.zones[d],inter=s.r.fx.map((f,i)=>f.every(([a,b])=>zs[0].includes(a)!=zs[0].includes(b))?i+1:0).filter(Boolean),t=d+' '+(z=='real'?'zonas reales':'sorteo')+': ';
 ok(s.r.total==F&&s.r.fx.every(f=>new Set(f.flat()).size==s.cf.n),t+F+' fechas, todos juegan en todas');ok(inter.join()==fe.join(),t+'interzonales en las fechas '+fe.join(', '));
 const cu={};s.r.fx.flat().forEach(([a,b])=>cu[a+'>'+b]=(cu[a+'>'+b]||0)+1);ok(Object.entries(cu).every(([q,c])=>c==1&&cu[q.split('>').reverse().join('>')]==1),t+'cada cruce, una vez de local y otra de visitante');
 if(z=='real'){ok(car.zr[d]==1&&zs.map(x=>x.join()).join('/')==D.AR27.zonas[d].join('/'),t+'son las del sorteo de AFA');ok(car.izp[d].every((f,i)=>f.map(q=>q.join('-')).join()==D.AR27.iz[d][i]),t+'interzonales reales')}
 else{ok(!car.zr[d]&&car.zr[d=='ar2'?'ar4':'ar2']==1,t+'solo se sortea la división elegida');ok(zs[0].length==zs[1].length&&car.izp[d].length==n,t+'zonas parejas y '+n+' interzonal(es) por rueda')}
 const r=E.careerClose(car,s.table,s.segT);ok(!r.error,t+'cierra la temporada '+(r.error||''))})});
{let sep=true,cruz=true;const cl=[['chacarita','atlanta'],['losandes','temperley'],['colon','patronato'],['centralnorte','gimnasiatiro'],['almirantebrown','moron']],cc=[['alem','atlas'],['argentinorosario','centralcordobarosario']];
 const base=nueva({me:{club:'quilmes'}}).cats;for(let k=0;k<200;k++){const c=E.zonas27(base,()=>false);[['ar2',cl],['ar4',cc]].forEach(([d,L])=>{const Z=c.zones[d];L.forEach(([a,b])=>{if(Z[0].includes(a)==Z[0].includes(b))sep=false;if(!c.izp[d].flat().some(q=>q.includes(a)&&q.includes(b)))cruz=false})})}
 ok(sep,'sorteo: los clásicos quedan siempre en zonas distintas (200 sorteos)');ok(cruz,'sorteo: y se cruzan en los interzonales')}

console.log('Reducido de la C');
{const car=nueva({me:{club:'tigre'}}),s=temporada(car),r=E.careerClose(car,s.table,s.segT),p=r.summary.cats[4].po,L=p.final.w==p.final.a?p.final.b:p.final.a;ok(p.red.map(x=>x.m.length).join()=='6,3,2,1','1.ª fase, 2.ª fase, semifinales y final');ok(p.red[2].m.some(m=>m.a==L||m.b==L)&&!p.red[0].m.some(m=>m.a==L||m.b==L),'el que pierde la final entra en semifinales')}

console.log('Otras divisiones');
{const car=nueva({me:{club:'tigre'}});E.preparePre(car);const z=car.pre[1].z,t=E.preTab(z[0],car.zones.ar2[0]);ok(z[0].length==36&&t.length==18&&t.every(q=>q.pj==36),'el Nacional simulado también juega los interzonales (36 partidos)');ok(E.preTab(car.pre[4].z[1],car.zones.ar4[1]).every(q=>q.pj==32),'la C simulada, 32 partidos');
 const c2=nueva({me:{club:'quilmes'}});E.preparePre(c2);const a=E.preTab(c2.pre[0].a[0],c2.cats[0].teams);ok(c2.pre[0].a.length==1&&a.length==30&&a.every(q=>q.pj==15),'la Primera simulada, en tabla única')}
}else{
console.log('Varias temporadas');
['tigre','quilmes','merlo','alem'].forEach(q=>{let car=(q=='tigre'?E.realNew:nueva)({me:{club:q}});if(car.error){car=nueva({me:{club:DIV('ar3')[0]}})}let err='',n0=JSON.stringify(car.cats.map(c=>c.teams.length));
 for(let y=0;y<3&&!err;y++){const s=temporada(car),r=E.careerClose(car,s.table,s.segT);if(r.error){err=r.error;break}car=r.car;if(JSON.stringify(car.cats.map(c=>c.teams.length))!=n0||car.zones.ar1||Object.keys(car.zr).length||Object.keys(car.prom).length!=30)err='estructura en '+car.season;if(car.cats.map(c=>c.teams).flat().length!=new Set(car.cats.flatMap(c=>c.teams)).size)err='clubes repetidos'}
 ok(!err,'tres temporadas seguidas desde '+car.cats[car.me.cat].name+(err?': '+err:''))});

console.log('Carrera guardada con el formato anterior');
{const car=nueva({me:{club:'tigre'}}),t=car.cats[0].teams;delete car.f27;delete car.izp;delete car.zr;delete car.prom;car.zones={...car.zones,ar1:[t.slice(0,15),t.slice(15)]};delete car.pre;
 const s=temporada(car);ok(s.cf.seg.join()=='16,16'&&s.r.cfg.zones.length==2&&s.r.total==32&&!s.r.cfg.prim,'sigue con sus dos zonas y sus 32 fechas');const po=E.poSeeds(E.primZ(car),s.table,s.segT,0);ok(po.length==16&&po.filter(i=>car.zones.ar1[0].includes(i)).length==8,'playoffs de 8 por zona');
 const r=E.careerClose(car,s.table,s.segT);ok(!r.error&&r.summary.cats[0].down.join()==s.table.slice(-2).map(q=>q.id).join(),'bajan los dos últimos de la anual, como antes');
 ok(r.car.f27==1&&!r.car.zones.ar1&&r.car.izp.ar4.length==3,'la temporada siguiente ya usa el formato nuevo');ok(r.car.cats[0].teams.filter(i=>r.car.prom[i].length==1&&r.car.prom[i][0][1]==32).length==28,'los promedios arrancan con la temporada que terminó');
 const s2=temporada(r.car),r2=E.careerClose(r.car,s2.table,s2.segT);ok(!r2.error&&s2.r.total==[30,36][r.car.me.cat],'y esa temporada también se cierra bien'+(r.car.me.cat?' (en la Nacional: Tigre descendió)':''));
 const c2=nueva({me:{club:'quilmes'}});delete c2.f27;delete c2.izp;delete c2.zr;const cf=E.careerCfg(c2);ok(cf.iz==1&&!cf.izp,'el Nacional guardado conserva sus interzonales al final')}

console.log('Torneo suelto');
[['ar1','tigre'],['ar2','quilmes'],['ar4','alem']].forEach(([div,club])=>{const car=E.realSingleNew({div,me:{club},zonas:'azar'}),s=temporada(car),r=E.realSingleClose(car,s.table,s.segT);ok(!car.error&&!r.error&&r.summary.me.club==club,div+': se juega y se cierra '+(r.error||car.error||''))});

console.log('Fases finales con resultado');
['tigre','quilmes','alem'].forEach(club=>{const car=nueva({me:{club}}),x=temporada(car),r=E.careerClose(car,x.table,x.segT),M=r.summary.cats.flatMap(c=>{const p=c.po||{};return[...(p.tor||[]).flatMap(t=>t.rds.flatMap(q=>q.m)),...(p.red||[]).flatMap(q=>q.m),p.final,p.last,p.promo].filter(Boolean)});
 ok(M.length>80&&M.every(m=>m.g&&(m.g[0]==m.g[1]?!!m.t:m.w==(m.g[0]>m.g[1]?m.a:m.b))),club+': los '+M.length+' cruces tienen resultado y coincide con quien pasó')});

console.log('Configuraciones inválidas');
{const c=E.careerCfg(nueva({me:{club:'quilmes'}})),r=(x,i)=>{const code='inv'+i;E.act({pid:'q'+i,a:'create',off:1,speed:1,room:code,name:'DT',cfg:{...c,...x}});const q=E.rooms[code];if(q){clearInterval(q.timer);delete E.rooms[code]}return q&&q.cfg};
 const a=r({izp:[[['quilmes','ferro']]]},1),b=r({iz:2,izp:undefined},2);ok(a&&a.iz==1&&!a.izp,'interzonales incompletos: se descartan');ok(b&&b.iz==1&&!b.izp,'sin lista: formato de siempre')}
}
console.log(mal?'\n'+mal+' FALLAS':'\nTodo ok');process.exit(mal?1:0);
