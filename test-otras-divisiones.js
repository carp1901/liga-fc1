// Regresión: «Otras divisiones» (ovHtml) con Primera vista desde otra categoría. node test-otras-divisiones.js
// En la carrera personalizada la Primera guarda pre={z} (sin Apertura/Clausura) y ovHtml lanzaba
// «Cannot read properties of undefined (reading 'length')». La realista (pre={a,c}) debe seguir igual.
const vm=require('vm'),fs=require('fs'),assert=require('assert');const els={};
const ctxProxy=()=>new Proxy({},{get:(t,k)=>k=='measureText'?()=>({width:10}):/Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{},set:()=>true});
const cls=()=>{const c=new Set();return{add:(...k)=>k.forEach(x=>c.add(x)),remove:(...k)=>k.forEach(x=>c.delete(x)),contains:k=>c.has(k),toggle:(k,f)=>{const on=f===undefined?!c.has(k):!!f;on?c.add(k):c.delete(k);return on}}};
const el=()=>new Proxy({style:{},dataset:{},classList:cls(),childNodes:[],firstChild:{textContent:"",nextSibling:null},insertBefore(n){if(n&&n.__h!=null)this.innerHTML=n.__h},querySelector:()=>el(),querySelectorAll:()=>[],hidden:false,innerHTML:'',value:'',textContent:'',scrollTop:0,clientHeight:0,scrollHeight:0,getContext:ctxProxy},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
const ctx={console,setInterval,setTimeout,clearInterval,Math,Date,JSON,Object,Array,Set,Number,String,Promise,localStorage:{},performance:{now:()=>Date.now()},requestAnimationFrame:()=>{},location:{reload(){}},fetch:()=>Promise.reject('x'),
 document:{querySelector:s=>els[s]||(els[s]=el()),getElementById:id=>els['#'+id]||(els['#'+id]=el()),body:el(),documentElement:el(),createElement:tag=>tag=='template'?{set innerHTML(h){this.content={childNodes:[{nodeType:1,nodeName:'#html',__h:h,cloneNode(){return this}}]}}}:el(),querySelectorAll:()=>[],addEventListener:()=>{}}};ctx.window=ctx;ctx.addEventListener=()=>{};vm.createContext(ctx);
const html=fs.readFileSync('public/index.html','utf8'),sc=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
for(const f of ['data.js','dt.js','insignias.js','engine.js'])vm.runInContext(fs.readFileSync('public/'+f,'utf8'),ctx);vm.runInContext('ENG.CFG.fastWaits=true',ctx);vm.runInContext(fs.readFileSync('public/sim2d.js','utf8'),ctx);vm.runInContext(fs.readFileSync('public/iconos.js','utf8'),ctx);vm.runInContext(fs.readFileSync('public/historicos.js','utf8'),ctx);vm.runInContext(sc,ctx);
ctx.__o=null;const ver=(car,oc,ot)=>{ctx.__o={car,oc,ot};return vm.runInContext('CAR=__o.car;OC=__o.oc;OZ=0;OT=__o.ot||"a";ovHtml("o")',ctx)};
const nombres=(car,ix)=>car.cats[ix].teams.map(id=>vm.runInContext('TM',ctx)[id].name);
let ok=0;const caso=(n,f)=>{f();ok++;console.log('OK',n)};

const pers=vm.runInContext('ENG.careerNew({k:4,n:6,ud:1,fmt:"liga2",me:{club:"sanmartintuc",cat:1}})',ctx);
assert.ok(!pers.error,pers.error);assert.equal(pers.cats[0].div,'ar1');assert.ok(pers.pre[0]&&pers.pre[0].z&&!pers.pre[0].a,'la personalizada guarda Primera como {z}');
caso('personalizada: Primera vista desde la categoría 2',()=>{const h=ver(pers,0);assert.equal(typeof h,'string');for(const n of nombres(pers,0))assert.ok(h.includes(n),'falta '+n)});
caso('personalizada: otra categoría de abajo',()=>{const ix=Object.keys(pers.pre).map(Number).find(i=>i>1);const h=ver(pers,ix);for(const n of nombres(pers,ix))assert.ok(h.includes(n),'falta '+n)});

const club='sanmartintuc';
const r=vm.runInContext('ENG.realNew({lg:"ar",me:{club:"'+club+'"},spd:1})',ctx);assert.ok(!r.error,r.error);
vm.runInContext('ENG.preparePre(__r)',Object.assign(ctx,{__r:r}));assert.ok(r.cats[r.me.cat].div!='ar1','el club de ascenso no está en Primera');assert.ok(r.pre[0]&&r.pre[0].a,'la realista guarda Primera con Apertura');
caso('realista: Primera conserva Apertura, Clausura y Tabla anual',()=>{const h=ver(r,0);for(const t of ['Apertura','Clausura','Tabla anual'])assert.ok(h.includes(t),'falta '+t)});
console.log(ok+'/3 OK');process.exit(ok==3?0:1);
