import soundfile as sf,numpy as np,json
from elige import trim
T0=dict(g1=('g1_2',.45),g2=('g2_3',3.2),g3=('g3_3',7.9),g4=('g4_2',11.8),g5=('g5_3',16.0),g6=('g6_0',21.7),g7=('g7_3',30.2),g8=('g8_3',34.75),z=('z_2',36.9))
Q={};F=[]
for k,(f,s) in T0.items():
    y,sr=sf.read(f'../tts/guion6/{f}.wav');y=trim(y,sr)
    if k=='g8': y=y[:int(.85*sr)].copy();n=int(.08*sr);y[-n:]*=np.linspace(1,0,n)
    sf.write(f'voz2/{k}.wav',y,sr);Q[k]=[s,round(s+len(y)/sr,2)];F.append([k,s,s+7])
Q.update(diario=5.1,plantel=14.25,lib=17.25,sud=18.65,uru=19.75,gol2d=24.6,gol=27.4,fin=41)
Q['cortes']=dict(b=2.75,c=7.6,d=11.5,e=15.7,f=21.35,g=24.6,h=29.8,h2=34.4,i=36.2)
json.dump(Q,open('tiempos2.json','w'));open('tiempos2.js','w').write('window.TIEMPOS='+json.dumps(Q));json.dump(F,open('f5.json','w'));print(Q)
