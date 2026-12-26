import sys,torch,soundfile as sf
torch.set_num_threads(2)
from chatterbox.mtl_tts import ChatterboxMultilingualTTS as C
F={'n1':"Y la podés armar de diez, de veinte, o hasta de treinta equipos.",'i1':"Les mostramos algunas de las modalidades del juego.",
'l1':"Esta es la liga ideal de veinte equipos.",
'l2':"Con los más históricos del fútbol argentino, elegidos a dedo.",
'l3':"Si falta alguno, dejalo en los comentarios.",
'k1':"También tenemos el modo historia. Cinco campeonatos, con los planteles de cada época.",
'k2':"Elegís tu club y cambiás la historia."}
m=C.from_local('model','cpu')
for k in map(int,sys.argv[2].split(',')):
    ex,tmp=[(.55,.65),(.65,.7),(.5,.75),(.7,.6)][k%4]
    m.prepare_conditionals('refs/7049.wav',exaggeration=ex)
    for n in sys.argv[1].split(','):
        torch.manual_seed(12100+k*43+sum(map(ord,n))); w=m.generate(F[n],'es',exaggeration=ex,cfg_weight=[.4,.35,.45,.4][k%4],temperature=tmp)[0].numpy()
        sf.write(f'guion12/{n}_{k}.wav',w,m.sr); print(n,k,round(len(w)/m.sr,2),flush=True)
print('FIN',flush=True)
