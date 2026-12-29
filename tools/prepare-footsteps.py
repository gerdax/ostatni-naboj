#!/usr/bin/env python3
"""Trim the generated Foley sheet to small PCM samples embedded for offline play."""
import array
import base64
import json
import math
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
with wave.open(str(source), 'rb') as wav:
    assert wav.getsampwidth() == 2 and wav.getnchannels() == 1
    rate = wav.getframerate()
    assert rate == 24000
    signal = array.array('h', wav.readframes(wav.getnframes()))
if sys.byteorder != 'little':
    signal.byteswap()

regions = {
    'asphalt': [(0.105, 0.39)],
    'concrete': [(5.145, 5.42), (6.185, 6.46)],
    'grass': [(10.155, 10.51), (11.325, 11.68)],
    'wood': [(15.205, 15.53), (16.515, 16.84)],
}
samples = {}
review = []
for surface, cuts in regions.items():
    samples[surface] = []
    for start, end in cuts:
        raw = signal[round(start * rate):round(end * rate)]
        # Remove DC and low rumble, retaining the natural impact and sole rub.
        filtered = []
        previous = state = 0.0
        coefficient = math.exp(-2 * math.pi * 55 / rate)
        for value in raw:
            state = coefficient * (state + value - previous)
            previous = value
            filtered.append(state)
        peak = max(abs(value) for value in filtered)
        gain = 0.72 * 32767 / peak
        pcm = array.array('h')
        for i, value in enumerate(filtered):
            fade = min(1, i / (rate * .003), (len(filtered) - 1 - i) / (rate * .035))
            pcm.append(round(max(-32767, min(32767, value * gain * fade))))
        encoded = pcm.tobytes() if sys.byteorder == 'little' else pcm.byteswap() or pcm.tobytes()
        samples[surface].append(base64.b64encode(encoded).decode('ascii'))
        review.extend(pcm)
        review.extend([0] * round(rate * .42))

data = {'rate': rate, 'samples': samples}
destination = ROOT / 'royale-footstep-samples.js'
destination.write_text("'use strict';\n(function(root){\nconst samples=" + json.dumps(data, separators=(',', ':')) + ";\nif(typeof module!=='undefined'&&module.exports)module.exports=samples;else root.RoyaleFootstepSamples=samples;\n})(typeof window!=='undefined'?window:globalThis);\n")
with wave.open(str(ROOT / '.sound-sources/footsteps-1.9.1/footsteps-edited-review.wav'), 'wb') as wav:
    wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
    wav.writeframes(array.array('h', review).tobytes())
print(json.dumps({'samples': sum(map(len, samples.values())), 'bytes': destination.stat().st_size}))
