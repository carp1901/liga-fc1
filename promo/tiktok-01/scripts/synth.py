#!/usr/bin/env python3
"""Banda sonora original del TikTok de CLASH FUTBOL, sintetizada desde cero (sin samples de terceros).
Bombo, redoblante, platillos, silbato de árbitro, hinchada, riser, whoosh y golpes de metales.
Uso: python3 synth.py salida.wav [goal_t]"""
import sys, wave, numpy as np

SR = 44100
DUR = 25.0
BPM = 120.0
BEAT = 60.0 / BPM
N = int(SR * DUR)
rng = np.random.default_rng(1901)
L = np.zeros(N); R = np.zeros(N)
GOAL_T = float(sys.argv[2]) if len(sys.argv) > 2 else 18.6


def t_(d):
    return np.arange(int(SR * d)) / SR


def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    m = ((f >= lo) & (f <= hi)).astype(float)
    # bordes suaves
    m = np.convolve(m, np.hanning(41) / np.hanning(41).sum(), 'same')
    return np.fft.irfft(X * m, len(x))


def add(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    s = sig[: N - i] * gain
    L[i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.414
    R[i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.414


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-9)


# ---------- instrumentos ----------
def bombo(big=False):
    d = 0.9 if big else 0.55; t = t_(d)
    f = 42 + (130 if big else 95) * np.exp(-t * 28)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (4.5 if big else 7))
    skin = band(rng.standard_normal(len(t)), 80, 900) * np.exp(-t * 35) * 0.5   # parche de bombo murguero
    click = band(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 180) * 0.25
    return norm(body + skin + click)


def redoblante(g=1.0):
    t = t_(0.28)
    n = band(rng.standard_normal(len(t)), 900, 9000) * np.exp(-t * 18)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.6
    return norm(n + tone) * g


def platillo(d=2.2):
    t = t_(d)
    n = band(rng.standard_normal(len(t)), 4000, 16000) * np.exp(-t * (2.2 / d * 1.5))
    return norm(n)


def metal():  # golpe metálico inarmónico (chapa / clang)
    t = t_(1.4); s = np.zeros(len(t))
    for fr, a in [(523, 1), (1187, .7), (1789, .5), (2493, .35), (3311, .25)]:
        s += a * np.sin(2 * np.pi * fr * t) * np.exp(-t * (3 + fr / 900))
    return norm(s + band(rng.standard_normal(len(t)), 2000, 8000) * np.exp(-t * 40) * .4)


def impacto():  # boom grave de tráiler
    t = t_(2.6)
    f = 32 + 70 * np.exp(-t * 6)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    s += band(rng.standard_normal(len(t)), 40, 400) * np.exp(-t * 5) * .6
    return norm(s)


def silbato(d=0.45):  # silbato de árbitro (pea whistle): portadora ~2.9 kHz con trino de la bolita
    t = t_(d)
    trill = 0.5 + 0.5 * np.sin(2 * np.pi * 34 * t)
    fm = 2900 + 120 * np.sin(2 * np.pi * 34 * t)
    s = np.sin(2 * np.pi * np.cumsum(fm) / SR) * (0.55 + 0.45 * trill)
    s += 0.25 * np.sin(2 * np.pi * 2 * np.cumsum(fm) / SR) * trill
    s += band(rng.standard_normal(len(t)), 2500, 6000) * 0.15
    env = np.minimum(1, t / 0.015) * np.minimum(1, (d - t) / 0.04)
    return norm(s * env)


def hinchada_bed(d, lo=250, hi=3200):  # rumor de tribuna: ruido rosa filtrado con "olas"
    n = int(SR * d)
    w = rng.standard_normal(n)
    X = np.fft.rfft(w); f = np.fft.rfftfreq(n, 1 / SR); f[0] = 1
    X = X / np.sqrt(f); w = np.fft.irfft(X, n)
    w = band(w, lo, hi)
    t = np.arange(n) / SR
    ola = 0.75 + 0.25 * np.sin(2 * np.pi * 0.23 * t + 1) * np.sin(2 * np.pi * 0.11 * t)
    return norm(w) * ola


def canto(d, bpm=BPM):  # "oh-oh" de tribuna: muchas voces desafinadas con formantes, al pulso
    t = np.arange(int(SR * d)) / SR; s = np.zeros(len(t))
    notas = [220, 220, 247, 196]  # motivo simple, original
    for v in range(14):
        det = 1 + rng.normal(0, 0.012); ph = rng.uniform(0, 1)
        idx = ((t / (BEAT * 2)) % len(notas)).astype(int)
        f0 = np.array(notas)[idx] * det * (0.5 if v % 3 == 0 else 1)
        saw = 2 * ((np.cumsum(f0) / SR + ph) % 1) - 1
        s += saw
    s = band(s, 300, 1100) * 0.7 + band(s, 2200, 3000) * 0.3   # formantes tipo "o"
    pulse = 0.55 + 0.45 * np.clip(np.sin(np.pi * ((t / BEAT) % 1)) ** 0.6, 0, 1)
    return norm(s * pulse)


def riser(d):
    t = t_(d); n = rng.standard_normal(len(t)); out = np.zeros(len(t))
    seg = int(SR * 0.05)
    for i in range(0, len(t), seg):
        c = 400 + 7000 * (i / len(t)) ** 2
        out[i:i + seg] = band(n[i:i + seg], c * 0.7, c * 1.3) if len(n[i:i + seg]) > 64 else 0
    sweep = np.sin(2 * np.pi * np.cumsum(110 + 700 * (t / d) ** 2) / SR) * 0.3
    return norm(out + sweep) * (t / d) ** 1.6


def whoosh(d=0.5):
    t = t_(d); n = rng.standard_normal(len(t)); out = np.zeros(len(t)); seg = int(SR * 0.02)
    for i in range(0, len(t), seg):
        x = i / len(t); c = 300 + 5000 * np.sin(np.pi * x)
        out[i:i + seg] = band(n[i:i + seg], c * .6, c * 1.4) if len(n[i:i + seg]) > 64 else 0
    return norm(out) * np.sin(np.pi * t / d) ** 2


def stab(d=2.5, freqs=(73.4, 110, 146.8, 174.6, 220)):  # acorde de metales en Re menor
    t = t_(d); s = np.zeros(len(t))
    for fr in freqs:
        for det in (0.995, 1.0, 1.006):
            s += 2 * ((fr * det * t) % 1) - 1
    s = band(s, 40, 1800) * np.exp(-t * 1.1) * np.minimum(1, t / 0.01)
    return norm(s)


def tick():
    t = t_(0.08)
    return norm(band(rng.standard_normal(len(t)), 2000, 7000) * np.exp(-t * 90) + np.sin(2 * np.pi * 1600 * t) * np.exp(-t * 60))


# ---------- partitura ----------
K, KB, SN = bombo(), bombo(True), redoblante()
# 0: gancho
add(impacto(), 0.0, 1.0); add(KB, 0.0, 0.9); add(platillo(2.6), 0.0, 0.35)
add(hinchada_bed(25.0), 0.0, 0.0)  # placeholder (se agrega abajo con envolvente)
# bombo murguero 0.5–4.0 (patrón de tribuna: 1, 1.5&, 2)
for b in np.arange(0.5, 4.0, 2 * BEAT):
    for off, g in [(0, .9), (0.75 * BEAT, .6), (BEAT, .85), (1.5 * BEAT, .55)]:
        add(K, b + off, g)
# redoble creciente 3.0–4.0
for i, tt in enumerate(np.arange(3.0, 4.0, BEAT / 8)):
    add(redoblante(), tt, 0.15 + 0.55 * i / 16, pan=0.15 * (-1) ** i)

# 4: tier list del Sur
add(impacto(), 4.0, 0.9); add(KB, 4.0, 1.0); add(platillo(), 4.0, 0.4); add(silbato(0.35), 4.02, 0.32, pan=0.2)
for b in np.arange(4.0, 10.0, BEAT):
    add(K, b, 0.85)
    if int(round((b - 4.0) / BEAT)) % 2 == 1: add(SN, b, 0.55)
    add(K, b + 0.75 * BEAT, 0.35)
for b in np.arange(4.5, 9.0, BEAT):  # clac de cada escudo que entra
    add(tick(), b, 0.35, pan=0.3 * np.sin(b * 3))
for i, tt in enumerate(np.arange(8.5, 9.0, BEAT / 8)):
    add(redoblante(), tt, 0.25 + 0.5 * i / 4)
add(impacto(), 9.0, 1.0); add(KB, 9.0, 1.0); add(platillo(2.8), 9.0, 0.5); add(stab(1.6), 9.0, 0.35)  # San Martín de Burzaco al tope

# 10: ¿Sur o Norte?  12.5: ¿Barrio o regional?
for tt in (10.0, 12.5):
    add(impacto(), tt, 0.85); add(KB, tt, 0.95); add(metal(), tt, 0.45, pan=-0.2); add(platillo(1.6), tt, 0.3)
for b in np.arange(10.0, 15.0, BEAT):
    add(K, b, 0.8); add(K, b + BEAT / 2, 0.45)
    if int(round((b - 10.0) / BEAT)) % 2 == 1: add(SN, b, 0.6)
for b in np.arange(12.5, 15.0, BEAT / 2):
    add(tick(), b, 0.25, pan=0.4 * np.sin(b * 5))
for i, tt in enumerate(np.arange(13.5, 15.0, BEAT / 8)):
    add(redoblante(), tt, 0.12 + 0.55 * i / 24, pan=0.15 * (-1) ** i)
add(riser(2.5), 12.5, 0.45)
add(whoosh(0.5), 14.85, 0.55)

# 15.5–21: gameplay, doble tiempo
add(KB, 15.5, 1.0); add(platillo(), 15.5, 0.35); add(stab(2.0), 15.5, 0.25)
for b in np.arange(15.5, 21.0, BEAT):
    add(K, b, 0.85); add(K, b + BEAT / 2, 0.55)
    if int(round((b - 15.5) / BEAT)) % 2 == 1: add(SN, b, 0.6)
    add(tick(), b + BEAT / 4, 0.12); add(tick(), b + 3 * BEAT / 4, 0.12)
# gol: explota la tribuna
add(impacto(), GOAL_T, 0.7); add(platillo(3.0), GOAL_T, 0.45)
add(hinchada_bed(4.5, 300, 4000) * np.minimum(1, t_(4.5) / 0.08) * np.exp(-t_(4.5) * 0.45), GOAL_T, 0.55)

# 21: logo y cierre
add(impacto(), 21.0, 1.0); add(KB, 21.0, 1.0); add(platillo(3.5), 21.0, 0.5); add(stab(3.2), 21.0, 0.45)
for b in np.arange(21.0, 23.0, BEAT):
    add(K, b, 0.7 * (1 - (b - 21) / 2.5))
add(KB, 23.0, 0.9); add(metal(), 23.0, 0.3)
add(silbato(0.9), 23.6, 0.35, pan=0.2)
add(impacto(), 24.0, 0.6)

# ---------- camas de hinchada y canto con envolvente ----------
tt = np.arange(N) / SR
crowd_env = np.interp(tt, [0, 0.4, 4, 9.9, 10, 15, 15.4, 15.5, 21, 23.5, 25], [0.05, .22, .3, .35, .4, .45, .1, .35, .45, .4, 0])
cr = hinchada_bed(DUR) * crowd_env
L += cr * 0.9; R += np.roll(cr, 331) * 0.9
chant_env = np.interp(tt, [0, 0.5, 4, 10, 15, 15.4, 15.5, 21, 22, 25], [0, .12, .18, .22, .28, 0, .22, .3, .2, 0])
ch = canto(DUR) * chant_env
L += ch; R += np.roll(ch, 220)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 0.9) / np.tanh(0.9)      # saturación suave tipo bus de tráiler
fade = np.minimum(1, (DUR - tt) / 0.35)[:, None]
mix *= fade
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
pcm = (mix * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', sys.argv[1], DUR, 's goal', GOAL_T)
