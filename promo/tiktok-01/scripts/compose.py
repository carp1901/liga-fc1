#!/usr/bin/env python3
"""Arma el master del TikTok: base (gameplay real recortado en el panel 15–21 s) + capa de motion graphics (PNG con alfa) + audio.
Uso: python3 compose.py config.json salida.mp4"""
import json, subprocess, sys

cfg = json.load(open(sys.argv[1]))
out = sys.argv[2]
segs = cfg['segments']  # [{src, from, dur(salida), speed, crop:[x,y,w,h]}]
srcs = sorted({s['src'] for s in segs}); SI = {v: i for i, v in enumerate(srcs)}
PX, PY, PW, PH = 40, 500, 1000, 1140
G0 = 15.0
total = sum(s['dur'] for s in segs)
assert abs(total - 6.0) < 1e-6, total

fc = []
for i, s in enumerate(segs):
    x, y, w, h = s['crop']
    sp = s.get('speed', 1.0); k = SI[s['src']]; sh = ',unsharp=5:5:0.7:5:5:0' if w < 800 else ''
    base = f"[{k}:v]trim=start={s['from']}:duration={s['dur'] * sp},setpts=(PTS-STARTPTS)/{sp},fps=30"
    fc.append(f"{base},crop={w}:{h}:{x}:{y},scale={PW}:{PH}:flags=lanczos{sh},setsar=1[p{i}]")
    fc.append(f"{base},crop={w}:{h}:{x}:{y},scale=1080:1920,boxblur=28:2,eq=brightness=-0.25:saturation=0.8,setsar=1[b{i}]")
n = len(segs)
fc.append(''.join(f"[p{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[pan]")
fc.append(''.join(f"[b{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[blr]")
# panel con esquinas redondeadas: máscara
fc.append(f"color=c=black:s={PW}x{PH}:d={total},format=gray,geq=lum='if(gt(pow(max(0,abs(X-{PW}/2)-({PW}/2-26)),2)+pow(max(0,abs(Y-{PH}/2)-({PH}/2-26)),2),26*26),0,255)'[msk]")
fc.append("[pan]format=yuva420p[pana];[pana][msk]alphamerge[panr]")
fc.append(f"[blr][panr]overlay={PX}:{PY}:shortest=1,format=yuv420p[gp]")
fc.append(f"[gp]tpad=start_duration={G0}:start_mode=add:color=black,tpad=stop_duration={25 - G0 - total}:stop_mode=add:color=black[base]")
fc.append(f"[{len(srcs)}:v]format=rgba[mg]")
fc.append("[base][mg]overlay=0:0:format=auto,format=yuv420p[v]")
ins = []
for v in srcs: ins += ['-i', v]
cmd = ['ffmpeg', '-v', 'error', '-y'] + ins + ['-framerate', '30', '-i', cfg['frames'] + '/%04d.png', '-i', cfg['audio'],
       '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', f'{len(srcs)+1}:a', '-t', '25',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', '30',
       '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]
print(' '.join(cmd[:12]), '...')
subprocess.run(cmd, check=True)
print('ok', out)
