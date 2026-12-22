# mezcla.py: ubica las frases, baja la música mientras habla y arma el video.
# uso (desde scripts/voz): python mezcla.py musica.wav video-sin-voz.mp4 salida.mp4   (requiere numpy, soundfile y ffmpeg)
import sys,subprocess as sp,numpy as np,soundfile as sf
from elige import trim
SR=48000; N=25*SR
P=['0q1','1a2','2k','3n1','4n5','5z1']  # tomas elegidas de la voz 5
# inicio deseado y límite de cada frase
W=[(.3,4.0),(3.85,6.6),(6.7,14.02),(14.0,16.6),(16.6,21.0),(21.7,24.7)]
PA=[0,.12,.42,.16,.42,.3]
def cap(x,sr,mx=.22):   # recorta pausas internas largas
    h=sr//100;n=len(x)//h;e=np.sqrt((x[:n*h].reshape(n,h)**2).mean(1));q=e<e.max()*.02;keep=np.ones(n,bool);i=0
    while i<n:
        if q[i]:
            j=i
            while j<n and q[j]: j+=1
            m=int(mx*100)
            if j-i>m: keep[i+m//2:j-(m-m//2)]=False
            i=j
        else: i+=1
    out=[];k=0
    while k<n:                                    # une tramos con fundido corto
        if keep[k]:
            j=k
            while j<n and keep[j]: j+=1
            s=x[k*h:j*h].copy();f=int(.004*sr);s[:f]*=np.linspace(0,1,f);s[-f:]*=np.linspace(1,0,f);out.append(s);k=j
        else: k+=1
    return np.concatenate(out)
def ff(x,sr,af):
    r=sp.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af',af,'-ar',str(SR),'-f','f32le','-'],input=x.astype('<f4').tobytes(),capture_output=True,check=True)
    return np.frombuffer(r.stdout,'<f4').copy()
musica,video,out=sys.argv[1:4]; who='voz5'; tk=P; X=[]
for t in tk:
    x,sr=sf.read(f'tomas/{t}.wav'); X.append(cap(trim(x,sr),sr,.4 if t[0]=='4' else .22))
v=np.zeros(N); prev=0; marks=[]
for i,x in enumerate(X):
    st=max(W[i][0],prev+PA[i]); room=W[i][1]-st; d=len(x)/sr; tp=float(np.clip(d/room,1,1.08))
    y=ff(x,sr,f'atempo={tp:.4f},highpass=f=75,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=8:release=120')
    a=np.abs(y);y*=.13/np.sqrt((y[a>a.max()*.05]**2).mean()); s=int(st*SR); y=y[:N-s]; v[s:s+len(y)]+=y; prev=st+len(y)/SR; marks.append((tk[i],round(st,2),round(prev,2),round(tp,3)))
print(who,marks)
m,_=sf.read(musica,always_2d=True)
if _!=SR: m=np.stack([ff(m[:,c],_,'anull') for c in(0,1)],1)
m=np.pad(m,((0,max(0,N-len(m))),(0,0)))[:N]
act=np.zeros(N)
for _t,a,b,_p in marks: act[int(max(0,a-.08)*SR):int((b+.05)*SR)]=1
k=int(.18*SR); g=np.convolve(act,np.hanning(k)/np.hanning(k).sum(),'same'); duck=10**(-9*g/20)
mix=m*duck[:,None]*.62+v[:,None]*1.0
sp_=lambda s,e,z:20*np.log10(np.sqrt((z[int(s*SR):int(e*SR)]**2).mean())+1e-9)
for t,a,b,p in marks: print('  ',t,'voz-música %.1f dB'%(sp_(a,b,v)-sp_(a,b,(m*duck[:,None]*.62).mean(1))))
sf.write('mezcla-tmp.wav',mix/max(1,np.abs(mix).max()/.98),SR)
r=sp.run(['ffmpeg','-hide_banner','-i','mezcla-tmp.wav','-af','loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True).stderr
import json;j=json.loads(r[r.rindex('{'):])
af=f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}"
sp.run(['ffmpeg','-v','error','-y','-i',video,'-i','mezcla-tmp.wav','-map','0:v','-map','1:a','-c:v','copy','-af',af,'-ar','48000','-c:a','aac','-b:a','192k','-t','25','-movflags','+faststart',out],check=True)
