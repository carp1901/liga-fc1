import soundfile as sf,numpy as np,json,os,sys
sys.path.insert(0,'../tts/scripts')
from elige import trim
os.makedirs('voz8',exist_ok=True)
E1=sys.argv[1]; LG=float(sys.argv[2])   # toma de e1 y segundo en que dice «logros»
S=dict(g1='guion6/g1_2',g2='guion6/g2_3',a1='guion7/a1_0',a3='guion7/a3_2',a4='guion7/a4_1',b1='guion7/b1_1',b2='guion7/b2_1',b3='guion7/b3_0',d1='guion7/d1_1',d2='guion7/d2_2',d3='guion7/d3_0',e1=E1,e2='guion7/e2_1',f1a='guion7/f1_0',f1b='guion7/f1_1',z='guion6/z_2')
CUT=dict(b1=(0,1.1),d1=(0,5.27),b2=(0,5.36),f1a=(0,1.32),f1b=(1.5,9))   # tramo de la toma (s)
Y={}
for k,f in S.items():
    y,sr=sf.read(f'../tts/{f}.wav');y=trim(y,sr)
    if k in CUT:
        a,b=CUT[k];y=y[int(a*sr):int(b*sr)].copy();n=int(.03*sr);y[:n//2]*=np.linspace(0,1,n//2);y[-n:]*=np.linspace(1,0,n)
        if k=='f1b': y=trim(y,sr)
    sf.write(f'voz8/{k}.wav',y,sr);Y[k]=len(y)/sr
Q={};t=.45
def di(k,gap):
    global t;Q[k]=[round(t,2),round(t+Y[k],2)];t+=Y[k]+gap;return Q[k][0]
pre=.3   # cuánto antes de la frase cambia la imagen
di('g1',.75);b=di('g2',.45)-.35;Q['diario']=Q['g2'][0]+1.9
d=di('a1',.35)-pre;Q['plantel']=Q['a1'][0]+2.85
x=di('a3',.45)-.3;y_=Q['a3'][0]+2.95
f=di('a4',.4)-.35;s=di('b1',.4)-.25;c=di('b2',.35)-.2;Q['lib']=Q['b2'][0]+1.5;Q['sud']=Q['b2'][0]+2.6;Q['fmt']=Q['b2'][0]+3.75
Q['uru']=di('b3',.45)-.2;am=di('d1',.4)-.3;Q['am2']=Q['d1'][0]+1.4;Q['sal']=Q['d1'][0]+2.45
ch=di('d2',.35)-.25;sa=di('d3',.75)-.25;l=Q['d3'][0]+1.15;m=t;Q['golm']=m+2.37;p=m+4.5;t=p+.3
di('e1',.4);Q['logros']=Q['e1'][0]+LG
Q['rk']=di('e2',.55)-.25;Q['rkt']=Q['e2'][0]+1.95;Q['mas']=Q['e2'][0]+2.8
h=di('f1a',1.35)-.35;h2=di('f1b',.45)-.2;i=t-.2;t+=.45;di('z',2.2);Q['fin']=round(t,1);Q['inv']=Q['f1b'][0]-.05
Q['ficha']=None;Q.pop('ficha');Q['gol']=999;Q['g8']=Q['f1a']
Q['extra']=[Q['rk'],Q['rkt'],Q['mas']]
Q['cortes']={k:round(v,2) for k,v in dict(b=b,d=d,x=x,y=y_,f=f,s=s,c=c,am=am,ch=ch,sa=sa,l=l,m=m,p=p,g=h,h=h,h2=h2,i=i).items()}
Q={k:(round(v,2) if isinstance(v,float) else v) for k,v in Q.items()};Q['extra']=[round(v,2) for v in Q['extra']]
json.dump(Q,open('tiempos8.json','w'));open('tiempos8.js','w').write('window.TIEMPOS='+json.dumps(Q));json.dump([[k,Q[k][0],Q[k][0]+12,.1] for k in S],open('f11.json','w'));print(Q)
