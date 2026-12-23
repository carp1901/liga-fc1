# mide duracion, tono mediano y subida final (semitonos) de cada toma
import soundfile as sf,numpy as np,glob,sys
def trim(x,sr):
    h=sr//100;e=np.sqrt(np.add.reduceat(x**2,np.arange(0,len(x),h))/h);k=np.where(e>e.max()*.02)[0];return x[max(0,k[0]-3)*h:(k[-1]+8)*h]
def track(y,sr):
    n=1200;h=240;F=np.lib.stride_tricks.sliding_window_view(y,n)[::h];e=(F**2).mean(1)**.5;W=np.hanning(n)
    A=np.fft.irfft(abs(np.fft.rfft((F-F.mean(1,keepdims=True))*W,2*n))**2)[:,:n];w=np.fft.irfft(abs(np.fft.rfft(W,2*n))**2)[:n];A=A/(A[:,:1]+1e-9)/(w/w[0]+1e-3)
    a,b=sr//300,sr//65;i=A[:,a:b].argmax(1);ok=(A[np.arange(len(A)),i+a]>.6)&(e>e.max()*.08);return np.where(ok)[0]*h/sr,(sr/(i+a))[ok]
if __name__=='__main__':
  for f in sorted(glob.glob('fin/*.wav')):
    x,sr=sf.read(f);x=trim(x,sr);t,f0=track(x,sr);m=np.median(f0);s=12*np.log2(f0/m);end=s[t>t[-1]-.45]
    print(f[4:-4],'%.2fs med %.0f max(p95) %+.1f final %+.1f'%(len(x)/sr,m,np.percentile(s,95),np.percentile(end,85)))
