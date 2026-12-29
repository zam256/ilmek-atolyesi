"""Rebuild the offline Turkish narration with espeak-ng -v tr from the project root."""
import subprocess, wave, io, json, array
words = """sıra|düğüm|kaldı|tamamlandı|örme tamamlandı|aktif|sabit|sol|sağ|soldan sağa|sağdan sola|atkı|çözgü|ileri|geri|ileri geri|geri ileri|iki ileri bağ at|iki geri bağ at|bir ileri ardından bir geri bağ at|bir geri ardından bir ileri bağ at|ipler yer değiştirir|ipler aynı tarafta kalır|sabit ipi gergin tut|sütun|duraklatıldı|yeniden başlamak için onayla de|iptal edildi|siyah|beyaz|krem|gri|lacivert|mavi|kırmızı|sarı|yeşil|mor|pembe|turuncu|kahverengi|turkuaz|petrol mavisi|kehribar|fildişi|bordo|bej|altın|bin|yüz|devam|ilmek|tamam|tekrar|sırayı bitir""".split('|')
words += [str(i) for i in range(21)] + [str(i) for i in range(30,100,10)]
idx = {}
with wave.open('public/voice/tr.wav','wb') as out:
    out.setparams((1,2,22050,0,'NONE',''))
    for word in words:
        wav = subprocess.check_output(['espeak-ng','-v','tr','-s','152','--stdout',word])
        with wave.open(io.BytesIO(wav)) as src:
            pcm=array.array('h',src.readframes(500000))
        end = max(i for i,v in enumerate(pcm) if abs(v)>100)+1700
        idx[word]=[out.tell(),len(pcm[:end])]
        out.writeframes(pcm[:end].tobytes())
with open('public/voice/tr.json','w') as f: json.dump(idx,f,ensure_ascii=False)
