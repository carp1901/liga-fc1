// node portadas.js : genera portadas/portada-A.png … D.png (la elegida es la C). Va en la misma carpeta que promo.html, assets/, fonts/ y portada-gol.png
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERR',e));await p.goto('file://'+__dirname+'/promo.html');await p.evaluate(()=>READY);
await p.evaluate(()=>load('gol','portada-gol.png'));
for(const k of ['A','B','C','D']){await p.evaluate(k=>{
 const t=3.4;c.setTransform(1,0,0,1,0,0);f.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);f.clearRect(0,0,W,H);
 const red=()=>{c.fillStyle='#07090a';c.fillRect(0,0,W,H);smoke(t,'rgba(200,20,40,A)',9,.6,1);smoke(t,'rgba(235,235,235,A)',6,.18,40);beams(t,1);papelitos(t,46,1)};
 const glow=(x,y,r,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(255,215,110,${a})`);g.addColorStop(1,'rgba(255,215,110,0)');c.fillStyle=g;c.fillRect(0,0,W,H)};
 let h='';
 if(k=='A'){red();c.save();c.filter='blur(2px)';c.translate(0,205);tierBoard(8.6,.95);c.restore();
  f.save();f.translate(W/2+60,1330);f.rotate(-.2);f.fillStyle='rgba(12,6,8,.85)';roundRect(f,-350,-120,700,240,22);f.fill();f.strokeStyle='#e8293f';f.lineWidth=28;f.stroke();f.fillStyle='#e8293f';f.font='900 200px "Barlow Condensed"';f.textAlign='center';f.textBaseline='middle';f.fillText('MALA',0,14);f.restore();
  h=T('¿CANSADO DE VER',290,142,1)+T('<span class="hl">TIER LISTS MALAS</span>',455,140,1)+T('DEL ASCENSO?',650,150,1);vignette(.5)}
 if(k=='B'){red();glow(W/2,1010,620,.55);
  [['temperley',150,1330],['banfield',345,1400],['lanus',540,1430],['losandes',735,1400],['defensa',930,1330]].forEach(([n,x,y])=>crest(c,n,x,y+70,185));
  crest(c,'sanmartinburzaco',W/2,980,560);
  h=T('¿QUIÉN ES EL',300,170,1)+T('<span class="rd">CAPO DEL SUR?</span>',480,166,1);vignette(.5)}
 if(k=='C'){red();
  const L=['temperley','banfield','lanus','losandes','sanmartinburzaco','defensa','arsenal','talleresre','claypole','brownadrogue'];
  c.fillStyle='rgba(8,12,10,.85)';roundRect(c,60,745,960,310,24);c.fill();c.fillStyle='#e0393e';roundRect(c,76,761,240,278,16);c.fill();c.fillStyle='#111';c.font='900 230px "Barlow Condensed"';c.textAlign='center';c.textBaseline='middle';c.fillText('S',196,912);
  c.save();c.strokeStyle='#f2c230';c.lineWidth=9;c.setLineDash([26,18]);roundRect(c,350,778,640,244,20);c.stroke();c.restore();c.fillStyle='#f2c230';c.font='900 250px "Barlow Condensed"';c.fillText('?',670,914);
  L.forEach((n,i)=>crest(c,n,W/2+((i%5)-2)*196,1190+Math.floor(i/5)*225,n=='sanmartinburzaco'?186:172));
  h=T('¿A QUIÉN PONÉS',290,165,1)+T('<span class="rd">PRIMERO?</span>',460,215,1);vignette(.45)}
 if(k=='D'){c.fillStyle='#08130d';c.fillRect(0,0,W,H);c.save();c.filter='blur(40px) brightness(.45)';c.drawImage(IMG.gol,0,200,976,500,-300,-60,1700,2040);c.restore();beams(t,.8);papelitos(t,40,1);
  c.save();c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=50;c.fillStyle='#000';roundRect(c,40,740,1000,736,26);c.fill();c.restore();
  c.save();roundRect(c,40,740,1000,736,26);c.clip();c.drawImage(IMG.gol,40,740,1000,736);c.restore();c.strokeStyle='#f2c230';c.lineWidth=8;roundRect(c,40,740,1000,736,26);c.stroke();
  h=T('DEMOSTRÁ',285,205,1)+T('<span class="hl">QUIÉN MANDA</span>',500,180,1)+T('EN TU ZONA',1510,130,1);vignette(.4)}
 grain(t,.35);dom.innerHTML=h},k);
 await p.screenshot({path:`portadas/portada-${k}.png`})}
await b.close()})();
