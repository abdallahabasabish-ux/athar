#!/usr/bin/env python3
"""
Generates the original ambient bed shipped with the app (public/audio/ambient/calm-pad.ogg).

This file is an original work created for this project by additive synthesis.
No third-party samples, recordings or compositions are used, so it carries no
external rights. It is deliberately instrument-free and percussion-free: a slow,
low-volume harmonic pad meant to sit under the dhikr voice.

Deterministic: running this script again produces the same audio.
"""
import numpy as np
import subprocess
import wave
import os

SR = 32000
LOOP = 64.0            # seconds of musical loop
TAIL = 4.0             # extra rendered for the reverb wrap-around
DUR = LOOP + TAIL
N = int(SR * DUR)
t = np.arange(N) / SR

# D minor, four chords of 16 s: Dm - Bb - F - Am (open voicings, no leading tone)
CHORDS = [
    [146.83, 174.61, 220.00, 293.66],   # D3 F3 A3 D4
    [116.54, 146.83, 174.61, 233.08],   # Bb2 D3 F3 Bb3
    [87.31, 130.81, 174.61, 220.00],    # F2 C3 F3 A3
    [110.00, 130.81, 164.81, 220.00],   # A2 C3 E3 A3
]
CHORD_LEN = 16.0
XFADE = 4.0

rng = np.random.default_rng(7)


def chord_gain(start):
    """Equal-power crossfade between consecutive chords over the whole loop."""
    g = np.zeros((len(CHORDS), N))
    seg = int(CHORD_LEN * SR)
    for i in range(len(CHORDS)):
        s = start + i * CHORD_LEN
        idx = np.arange(N)
        # position inside this chord's window, wrapped into the loop
        pos = ((t - s) % LOOP)
        inside = pos < CHORD_LEN
        fade_in = np.clip(pos / XFADE, 0, 1)
        fade_out = np.clip((CHORD_LEN - pos) / XFADE, 0, 1)
        env = np.where(inside, np.sin(0.5 * np.pi * fade_in) * np.sin(0.5 * np.pi * fade_out), 0.0)
        g[i] = env
    total = g.sum(axis=0)
    total[total < 1e-6] = 1.0
    return g / total


def note(freq, amp, lfo_hz, lfo_depth, phase):
    # three detuned partials + octave + sub, all sine, very slow amplitude motion
    lfo = 1.0 - lfo_depth + lfo_depth * np.sin(2 * np.pi * lfo_hz * t + phase)
    sig = (
        np.sin(2 * np.pi * freq * t + phase)
        + 0.35 * np.sin(2 * np.pi * (freq + 0.13) * t + phase * 1.7)
        + 0.35 * np.sin(2 * np.pi * (freq - 0.11) * t + phase * 2.3)
        + 0.12 * np.sin(2 * np.pi * freq * 2 * t + phase * 0.5)
        + 0.25 * np.sin(2 * np.pi * freq * 0.5 * t + phase * 1.1)
    )
    return amp * sig * lfo


gains = chord_gain(0.0)
pad = np.zeros(N)
for i, chord in enumerate(CHORDS):
    for j, f in enumerate(chord):
        # integer LFO cycles per loop -> seamless repeat
        lfo_hz = (2 + j) / LOOP
        pad += gains[i] * note(f, 0.22 / (j + 1.4), lfo_hz, 0.22, rng.uniform(0, 6.28))

# airy high shimmer, very quiet
pad += 0.035 * np.sin(2 * np.pi * 1174.66 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 3 / LOOP * t))

# one-pole lowpass to remove any harshness
a = 0.28
lp = np.zeros(N)
prev = 0.0
for n in range(0, N, 4096):
    chunk = pad[n:n + 4096]
    out = np.empty_like(chunk)
    for k in range(len(chunk)):
        prev = prev + a * (chunk[k] - prev)
        out[k] = prev
    lp[n:n + 4096] = out
pad = 0.6 * pad + 0.8 * lp

# simple convolution reverb (original synthetic impulse, decaying noise)
ir_len = int(2.4 * SR)
ir_t = np.arange(ir_len) / SR
ir = rng.normal(0, 1, ir_len) * np.exp(-ir_t * 3.2)
ir[: int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
ir /= np.sqrt((ir ** 2).sum())
wet = np.convolve(pad, ir, mode='full')[:N]
mix = 0.72 * pad + 0.55 * wet

# fold the reverb tail back into the head so the loop is seamless
loop_n = int(LOOP * SR)
body = mix[:loop_n].copy()
tail = mix[loop_n:]
body[:len(tail)] += tail

# gentle master shaping
body -= body.mean()
body /= np.max(np.abs(body)) + 1e-9
body *= 0.72

os.makedirs('public/audio/ambient', exist_ok=True)
wav_path = '/tmp/calm-pad.wav'
with wave.open(wav_path, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((body * 32767).astype('<i2').tobytes())

subprocess.run([
    'ffmpeg', '-y', '-loglevel', 'error', '-i', wav_path,
    '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000',
    'public/audio/ambient/calm-pad.ogg',
], check=True)
print('wrote public/audio/ambient/calm-pad.ogg', os.path.getsize('public/audio/ambient/calm-pad.ogg'), 'bytes')
