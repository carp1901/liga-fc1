#!/usr/bin/env python3
"""Bandas sonoras originales de los dos videos previos de CLASH FUTBOL, sintetizada desde cero (sin samples de terceros).
Bombo, redoblante, platillos, silbato de árbitro, hinchada, riser, whoosh y golpes de metales.
Uso: python3 synth.py salida.wav 1|2|3"""
import sys, wave, numpy as np

SR = 44100
DUR = float(sys.argv[3]) if len(sys.argv) > 3 else 40.0
BPM = 120.0
BEAT = 60.0 / BPM
N = int(SR * DUR)
rng = np.random.default_rng(1901)
L = np.zeros(N); R = np.zeros(N)
V = int(sys.argv[2])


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



def latido():  # dos golpes sordos de corazon
    t = t_(.5); s = np.sin(2*np.pi*np.cumsum(38+34*np.exp(-t*30))/SR)*np.exp(-t*13); x = np.zeros(int(SR*.9)); x[:len(s)] += s; i = int(.24*SR); x[i:i+len(s)] += s*.65
    return norm(x)

def dron(d, fr=(36.7, 55, 73.4, 87.3), b=420):  # fondo grave en Re menor
    t = t_(d); s = sum(2*((f*k*t) % 1)-1 for f in fr for k in (.997, 1.004))
    return norm(band(s, 30, b))*np.minimum(1, t/1.2)*np.minimum(1, (d-t)/.25)*(.8+.2*np.sin(2*np.pi*.31*t))

def redoble(a, b, g0=.12, g1=.6):
    n = max(1, int(round((b-a)/(BEAT/8))))
    for i in range(n): add(redoblante(), a+i*BEAT/8, g0+(g1-g0)*i/n, pan=.15*(-1)**i)

def murga(a, b, g=.8, clap=True):
    for i, x in enumerate(np.arange(a, b-1e-6, BEAT)):
        add(K, x, g); add(K, x+.75*BEAT, g*.42)
        if clap and i % 2: add(SN, x, g*.6)
        add(tick(), x+BEAT/2, .12, pan=.3*(-1)**i)

def golpe(x, g=.9, st=.3):
    add(impacto(), x, g); add(KB, x, g); add(platillo(2.4), x, g*.4); add(stab(1.8), x, st)

K, KB, SN = bombo(), bombo(True), redoblante()
if V == 3:   # video 1 con el guion hablado: los golpes caen con cada tema (tiempos.json)
    import json; Q = json.load(open('tiempos.json')); B, C, D, E1, F1, G, Hh, E = [Q['cortes'][k] for k in 'bcdefghi']
    add(impacto(), 0, .7); add(dron(B), 0, .3); [add(latido(), x, .75) for x in np.arange(.9, B-.5, 1.)]; add(riser(1.3), B-1.3, .4)
    golpe(B, .95, .32); murga(B+.5, C, .6, False); add(metal(), Q['onl'], .2)
    golpe(C, .75, .2); murga(C+.5, D, .68); [add(whoosh(.35), Q[k]-.17, .3) or add(KB, Q[k], .6) for k in ('pers', 'barrio')]
    golpe(D, .8, .22); add(silbato(.3), D+.05, .2, pan=.2); murga(D+.5, E1, .72)
    golpe(E1, .75, .2); murga(E1+.5, F1, .72); add(dron(F1-E1), E1, .14)
    golpe(F1, .75, .2); murga(F1+.5, G, .78); [add(whoosh(.3), x-.15, .3) or add(KB, x, .6) for x in Q['pal'][1:]]; redoble(G-.75, G, .1, .4)
    add(KB, G, .8); d = Hh-G; add(dron(d, b=700), G, .26); [add(latido(), G+d*x, .8) for x in (.12, .36, .56, .73, .87)]
    add(hinchada_bed(d)*np.linspace(.35, 1, int(d*SR))**1.5, G, .32); add(riser(d), G, .5)
    i = int(Hh*SR); f = int(.03*SR); w = np.ones(N); w[i:] = 0; w[i-f:i] = np.linspace(1, 0, f); L *= w; R *= w
    add(latido(), Hh+.05, .6); add(riser(1.1), Q['vivi']-1.1, .35); golpe(Q['vivi']-.12, .42, .1); add(dron(E-Q['vivi']), Q['vivi'], .24)
elif V == 4:   # video 2 con guion hablado (tiempos2.json)
    import json; Q = json.load(open('tiempos2.json')); B, C, D, E1, F1, G, Hh, H2, E = [Q['cortes'][k] for k in ('b', 'c', 'd', 'e', 'f', 'g', 'h', 'h2', 'i')]
    golpe(0, .9, .3); add(dron(B), 0, .22); murga(.5, B, .55, False); add(riser(1.), B-1., .35)
    golpe(B, .85, .26); murga(B+.5, C, .7); [add(whoosh(.3), x-.15, .25) for x in np.linspace(Q['diario'], C, 5)[:-1]]
    golpe(C, .8, .2); add(dron(D-C), C, .16); murga(C+.5, D, .5, False); [add(tick(), x, .5) or add(metal(), x, .16) for x in (C+(D-C)*k for k in (.32, .56, .76))]
    golpe(D, .8, .24); murga(D+.5, E1, .76); add(whoosh(.35), Q['plantel']-.17, .3)
    golpe(E1, .85, .26); murga(E1+.5, F1, .8); [add(whoosh(.3), Q[k]-.15, .3) or add(KB, Q[k], .6) for k in ('lib', 'sud', 'uru')]
    add(impacto(), F1, .95); add(metal(), F1, .25); add(dron(G-F1, b=600), F1, .3); [add(latido(), F1+x, .75) for x in (.7, 1.5, 2.3)]
    golpe(G, .7, .15); g_ = Q['gol']; add(hinchada_bed(g_-G)*np.linspace(.35, 1, int((g_-G)*SR))**1.3, G, .32); add(riser(g_-G), G, .45); redoble(g_-1, g_-.05, .1, .55)
    add(impacto(), g_, 1); add(KB, g_, .9); add(platillo(3), g_, .5); x = t_(H2-g_); add(hinchada_bed(H2-g_, 300, 4000)*np.minimum(1, x/.08)*np.exp(-x*.22), g_, .7)
    murga(Hh, H2, .8); add(canto(H2-Hh)*np.minimum(1, t_(H2-Hh)/.4), Hh, .2)
    i = int(H2*SR); q_ = int(.03*SR); w = np.ones(N); w[i:] = 0; w[i-q_:i] = np.linspace(1, 0, q_); L *= w; R *= w
    add(dron(E-H2), H2, .26); add(latido(), H2+.05, .7); add(riser(.9), E-.9, .4)
elif V == 1:   # suspenso: oscuridad, se enciende, crece, silencio, logo
    add(impacto(), 0, .7); add(dron(5), 0, .3)
    for x in (.9, 1.9, 2.9, 3.7): add(latido(), x, .75)
    add(riser(1.6), 3.4, .4); golpe(5, .95, .3)
    add(dron(6), 5, .2); [add(K, x, .6) for x in np.arange(6, 11, 1.)]; [add(whoosh(.35), x-.17, .3) for x in (6.5, 8.6, 9.8)]
    golpe(11, .85, .25); add(dron(7), 11, .18); murga(12, 18, .62, False)
    [add(tick(), x, .4, pan=.2) for x in (15, 15.6, 16.2, 16.8, 17.4)]; add(metal(), 15, .25)
    golpe(18, .9, .28); murga(18.5, 25, .75); [add(whoosh(.3), x-.15, .28) for x in (19.2, 20, 20.8, 21.6, 22.4)]; redoble(24, 25)
    golpe(25, 1, .4); add(silbato(.35), 25.05, .28, pan=.2); murga(25.5, 28, .85); redoble(27, 28)
    add(KB, 28, .8); add(dron(5, b=700), 28, .26)
    for x in (28.6, 29.4, 30.1, 30.75, 31.3, 31.8, 32.25, 32.65): add(latido(), x, .8)
    add(hinchada_bed(5)*np.linspace(.35, 1, 5*SR)**1.5, 28, .3); add(riser(3), 30, .5)
    L[int(33*SR):int(34*SR)] *= 0; R[int(33*SR):int(34*SR)] *= 0
    L_, R_ = L.copy(), R.copy(); L[:] = 0; R[:] = 0; add(latido(), 33.3, .6); L += L_*(np.arange(N) < 33*SR); R += R_*(np.arange(N) < 33*SR)
    E = 34
else:        # una temporada: arranca arriba y no afloja
    golpe(0, .95, .35); murga(.5, 4, .75); redoble(3.4, 4)
    golpe(4, .8, .22); add(dron(6), 4, .15); murga(4.5, 10, .55, False); [add(tick(), x, .5) for x in (4.8, 5.8, 6.7, 7.5)]; add(metal(), 5.8, .22); add(metal(), 7.5, .22)
    golpe(10, .9, .28); murga(10.5, 16, .75); [add(whoosh(.35), x-.17, .3) for x in (12, 14.2)]; redoble(15.4, 16)
    golpe(16, .9, .28); murga(16.5, 20.4, .82); add(whoosh(.4), 18, .3); add(impacto(), 20.4, .9); add(dron(1.7, b=600), 20.4, .3); [add(latido(), x, .7) for x in (20.6, 21.3)]
    golpe(22, .9, .32); murga(22.5, 28, .82); [add(whoosh(.35), x-.17, .3) for x in (24.2, 26.2)]; redoble(27, 28)
    golpe(28, .8, .22); murga(28.5, 31.5, .7); add(hinchada_bed(4.6)*np.linspace(.4, 1, int(4.6*SR)), 28, .28); add(riser(1.9), 30.55, .5); redoble(31.4, 32.4, .1, .6)
    G = 32.5; add(impacto(), G, 1); add(KB, G, .9); add(platillo(3), G, .5); x = t_(3.4)
    add(hinchada_bed(3.4, 300, 4000)*np.minimum(1, x/.08)*np.exp(-x*.35), G, .75); add(canto(2.3)*np.minimum(1, t_(2.3)/.4), 32.8, .22)
    E = 35
add(impacto(), E, 1); add(KB, E, 1); add(platillo(3.5), E, .5); add(stab(3.2), E, .42); add(dron(39.9-E), E, .18)
M = Q['c8'][0] if V == 3 else Q['z'][0]+.85 if V == 4 else E+1.55
add(KB, M, .9); add(metal(), M, .3); add(impacto(), M, .6)
if V == 1: add(latido(), 38.2, .5); add(latido(), 39, .35)
x = np.stack([L, R], 1); fo = int(.5*SR); x[-fo:] *= np.linspace(1, 0, fo)[:, None]
x = np.tanh(x*.9); x = x/np.abs(x).max()*.89
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
