# gen.py spk seed exag cfg out.wav  frase...   (un archivo por frase: out_i.wav)
import sys,time,torch,numpy as np,soundfile as sf
torch.set_num_threads(int(__import__('os').environ.get('TH','4')))
from chatterbox.mtl_tts import ChatterboxMultilingualTTS as C
spk,seed,ex,cfg,out=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]),sys.argv[5]
t=time.time(); m=C.from_local('model','cpu'); m.prepare_conditionals(f'refs/{spk}.wav',exaggeration=ex); print('carga %.0fs'%(time.time()-t),flush=True)
for i,p in enumerate(sys.argv[6:]):
    t=time.time(); torch.manual_seed(seed+i); w=m.generate(p,'es',exaggeration=ex,cfg_weight=cfg,temperature=.75)[0].numpy()
    sf.write(f'{out}_{i}.wav',w,m.sr); print(spk,i,'%.1fs audio, %.0fs'%(len(w)/m.sr,time.time()-t),p,flush=True)
