"""Run from project root with piper-tts and a local Cem ONNX file + .onnx.json."""
import json
import sys
import wave
from pathlib import Path

import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

voice = PiperVoice.load(sys.argv[1])
config = SynthesisConfig(length_scale=1.09, noise_scale=.4, noise_w_scale=.45)
colors = 'siyah|beyaz|krem|gri|lacivert|mavi|kırmızı|sarı|yeşil|mor|pembe|turuncu|kahverengi|turkuaz|petrol mavisi|kehribar|fildişi|bordo|bej|altın'.split('|')
phrases = [
    'sıra', 'düğüm', 'sütun', 'düğüm kaldı', 'sıra tamamlandı', 'örme tamamlandı',
    'ileri', 'geri', 'önce ileri sonra geri', 'önce geri sonra ileri',
    'iki kez ileri bağla', 'iki kez geri bağla',
    'önce ileri, sonra geri bağla', 'önce geri, sonra ileri bağla',
    'ipler yer değiştirir', 'ipler aynı tarafta kalır',
    'sağdaki ipi gergin tut', 'soldaki ipi gergin tut',
    'soldan sağa ör', 'sağdan sola ör', 'duraklatıldı',
    'yeniden başlamak için onayla de', 'iptal edildi', 'yüz', 'bin',
]
for color in [''] + colors:
    prefix = color + ' ' if color else ''
    for side in ['soldaki', 'sağdaki']:
        phrases.append(f'{side} {prefix}ipi al')
    if color:
        phrases += [f'{color} ipi kullan', f'çözgü ipi {color}']

units = 'sıfır bir iki üç dört beş altı yedi sekiz dokuz'.split()
tens = 'sıfır on yirmi otuz kırk elli altmış yetmiş seksen doksan'.split()
def number(n):
    if n < 10:
        return units[n]
    return tens[n//10] + (' ' + units[n%10] if n%10 else '')

texts = {p:p for p in phrases}
texts.update({str(i):number(i) for i in [*range(21),*range(30,100,10)]})
for label, limit in [('sıra',20),('düğüm',24),('sütun',16)]:
    for n in range(1,limit+1):
        texts[f'{label} {n}'] = label + ' ' + number(n)

root = Path('public/voice')
index = {}
with wave.open(str(root/'tr.wav'), 'wb') as out:
    out.setparams((1,2,voice.config.sample_rate,0,'NONE',''))
    for key,text in texts.items():
        pcm = np.concatenate([c.audio_float_array for c in voice.synthesize(
            ('İ'+text[1:] if text.startswith('i') else text.capitalize()) + '.', syn_config=config)])
        voiced = np.flatnonzero(np.abs(pcm)>.006)
        pcm = pcm[max(0,voiced[0]-1200):voiced[-1]+2400]
        pcm = np.clip(pcm * min(.93/np.max(np.abs(pcm)), .155/np.sqrt(np.mean(pcm**2))),-1,1)
        index[key] = [out.tell(),len(pcm)]
        out.writeframes((pcm*32767).astype('<i2').tobytes())
        if len(index)%20==0: print(len(index),key,flush=True)
(root/'tr.json').write_text(json.dumps(index,ensure_ascii=False,indent=2))
