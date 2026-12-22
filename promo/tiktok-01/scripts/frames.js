// node frames.js out_dir t1 t2 ...   (o: node frames.js out_dir --all fps)
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const out=process.argv[2];fs.mkdirSync(out,{recursive:true});const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
 p.on('console',m=>console.log('console:',m.text()));p.on('pageerror',e=>console.log('ERR',e));
 await p.goto('file://'+__dirname+'/promo.html'+(process.env.NOTEXT?'?notext':''));await p.evaluate(()=>READY);
 let ts=process.argv.slice(3);
 if(ts[0]=='--all'){const fps=+ts[1]||30,a=+ts[2]||0,z=+ts[3]||25;ts=[];for(let i=Math.round(a*fps);i<Math.round(z*fps);i++)ts.push(i)} else ts=ts.map(Number);
 const all=process.argv[3]=='--all',fps=+process.argv[4]||30;
 for(const x of ts){const t=all?x/fps:x;await p.evaluate(t=>render(t),t);const fn=all?String(x).padStart(4,'0')+'.png':'f_'+t+'.png';await p.screenshot({path:out+'/'+fn,omitBackground:true});}
 await b.close()})();
