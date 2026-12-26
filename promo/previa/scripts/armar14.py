# tiempos del video «La liga ideal»: python armar9.py l1 l2 l3 [carpeta-gol cuadro-gol tabla]
import soundfile as sf,json,os,sys
sys.path.insert(0,'../tts/scripts')
from elige import trim
os.makedirs('voz14',exist_ok=True);Y={}
S=dict(i1=os.environ['I1'],n1=os.environ['N1'],l1=f'guion12/l1_{sys.argv[1]}',l2=f'guion12/l2_{sys.argv[2]}',l3=f'guion12/l3_{sys.argv[3]}',k1=os.environ['K1'],k2=os.environ['K2'],z='guion6/z_2')
for k,f in S.items():
    if not os.path.exists(f'../tts/{f}.wav'): Y[k]=dict(i1=2.7,n1=3.6,k1=6,k2=2.8,l1=2.6,l2=3.4,l3=2.6,z=2.5)[k];continue
    y,sr=sf.read(f'../tts/{f}.wav');y=trim(y,sr);sf.write(f'voz14/{k}.wav',y,sr);Y[k]=len(y)/sr
L=json.load(open('liga/sala2/log.json'));P=[[x[0],x[1],x[2],x[3]] for x in L if len(x)==5];fe=[x for x in L if x[0]=='ferro'][0]
gd,gf,tb=(sys.argv[4],int(sys.argv[5]),sys.argv[6]) if len(sys.argv)>4 else ('liga/s3',2400,'liga/s3/fin1.png')
r=lambda x:round(x,2);Q={}
I=.3+Y['i1']+.35;Q['i1']=[.3,r(.3+Y['i1'])];b=I+max(2.4,.2+Y['l1']+.25);Q['l1']=[r(I+.2),r(I+.2+Y['l1'])]
Q['l2']=[r(b+.3),r(b+.3+Y['l2'])]
tr=[[b,b+1.7,18,82],[b+1.7,b+1.7+175/30,82,257],[b+1.7+175/30,b+1.7+175/30+1.9,257,325]];g=tr[-1][1]
pre=float(os.environ.get('PRE','5'));gol=g+pre;N=gol+2.3;t=N+.15+Y['n1']+.35
Q['l3']=[r(t+.35),r(t+.35+Y['l3'])];Q['n1']=[r(N+.15),r(N+.15+Y['n1'])];h=t+.35+Y['l3']+.35;Q['k1']=[r(h+.2),r(h+.2+Y['k1'])];u=h+.2+Y['k1']+.35;Q['k2']=[r(u+.1),r(u+.1+Y['k2'])];v=u+1.9;w=max(v+1.8,u+.1+Y['k2']+.2);z=w+3.3;Q['z']=[r(z+.25),r(z+.25+Y['z'])];fin=z+.25+Y['z']+1.3
Q['nn']=[r(N+.15+Y['n1']*float(os.environ.get('F1','.42'))),r(N+.15+Y['n1']*float(os.environ.get('F2','.68')))]
Q.update(cortes=dict(n=r(N),i=r(I),m=r(h+1.6),b=r(b),g=r(g),t=r(t),h=r(h),u=r(u),v=r(v),w=r(w),z=r(z)),tr=[[r(a),r(c),x,y] for a,c,x,y in tr],log=P,ferro=fe[1:],gd=gd,g0=round(gf-pre*30),gol=r(gol),falta=r(t+.3),fin=round(fin,1),tabla=tb,ty=600,th=1000,tc=[[540,0,1080],[540,0,1080]])
if os.path.exists('tabla13.json'): Q.update(json.load(open('tabla13.json')))
json.dump(Q,open('tiempos14.json','w'));open('tiempos14.js','w').write('window.TIEMPOS='+json.dumps(Q));json.dump([[k,Q[k][0],Q[k][0]+12,.1] for k in sorted(S,key=lambda k:Q[k][0])],open('f14.json','w'));print({k:Q[k] for k in Q if k!='log'})
