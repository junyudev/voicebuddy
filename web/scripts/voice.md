# Hero voice bank

`public/voice/{zh,en}/*.mp3` and `public/voice/voice.json`. Synthetic speech, one invented character per language, no real person's voice.

## Models

| Use | Model (revision) | Licence |
| --- | --- | --- |
| All lines except the four below, and the breath in `ask` | `mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-bf16` (`7d3824abff`), from `Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign` | Apache 2.0 |
| zh `r1`, `r4`, words of `ask` (zh, en), cloned from this bank's own voices | `mlx-community/VoxCPM2-bf16` (`a7fb80d905`), from `openbmb/VoxCPM2` | Apache 2.0 |
| Checking words, timings | `mlx-community/whisper-large-v3-turbo`, from OpenAI | MIT |

Take selection also used Qwen3-TTS Base (speaker similarity) and `laion/clap-htsat-unfused` (does it sound like shouting). Neither is in the audio.

## Render

`uv pip install mlx-audio==0.6.13 mlx-whisper librosa pyloudnorm praat-parselmouth soundfile`, then `mx.random.seed(seed)` before each `model.generate(text=…, instruct=voice + direction, lang_code="chinese"|"english", max_tokens=300)`, default sampling. At least 8 takes per line. Seeds may not reproduce across mlx versions.

**zh voice:** 一位虚构的二十八岁女设计师，中音，音色清亮、带一点沙哑的颗粒感，普通话标准，像话剧演员一样有爆发力。
**zh voice for `r8`, `polite`:** 一位虚构的二十八岁女设计师，中高音，音色清亮、带一点沙哑的颗粒感，普通话标准，像话剧演员一样有爆发力。
**en voice:** A fictional 28-year-old woman, a designer. Warm mid-low alto voice, clear with a slight rasp, natural American accent, big acting range like a stage comedian.

| Line | Seed | Direction |
| --- | --- | --- |
| zh r1 | 4 | VoxCPM2, ref = zh polite: 小声，冷冷地，平静，不敢相信，慢速 |
| zh r2 | 13 | 疲惫无奈，叹着气说，前半句低沉慢，后半句音调往上扬，火气开始往上冒。 |
| zh r3 | 15 | 很不耐烦，抬高嗓门大声抱怨，语气又急又冲，但每个字都咬得清楚。 |
| zh r4 | 3 | VoxCPM2, ref = zh r3: 愤怒质问，阴阳怪气，大声 |
| zh r5 | 16 | 暴怒，难以置信，冲着对方大吼，咬牙切齿，每个字都砸出来。 |
| zh r6 | 14 | 怒吼，全程扯着嗓子大喊，一句比一句响，歇斯底里，最后几个字几乎喊破音。 Text: `Logo再大点！再大点！干脆把公司招牌扛过来得了！！` |
| zh r7 | 18 | 彻底崩溃，扯着嗓子尖叫着喊出来，声音劈裂、破音，近乎疯狂。 |
| zh r8 | 2 | 用尽全力的崩溃尖叫，撕心裂肺，声嘶力竭地长长大喊一声，破音。 |
| zh ask | 8 | VoxCPM2, ref = zh polite: 平静，温和，咬字清楚，自然语速，英文单词发音标准. Text: `Buddy, 把我刚刚说的话，改成客气的回复。` |
| zh polite | 3 | 突然变成客服，声音甜美温柔，面带微笑，语气平静礼貌，语速平稳，没有一丝火气。 |
| en r1 | 17 | Quiet, flat, dead-tired disbelief, almost a mutter, low pitch, slow, no intonation. |
| en r2 | 17 | Tired and fed up, sighing, low and slow at first, then rising with anger on the last word. |
| en r3 | 13 | Loud, annoyed, complaining, fast, voice rising, every word clear. |
| en r4 | 16 | Angry, mocking the quoted words in a silly sing-song impression, then exploding into loud furious questions. |
| en r5 | 14 | Shouting at the top of the voice, furious and incredulous, hammering every word, louder and louder. |
| en r6 | 14 | Completely unhinged, screaming, voice cracking and breaking, hysterical. |
| en r7 | 15 | A full-lung primal scream of rage, throat-shredding, three seconds long, voice breaking. Text: `Aaaaaaaaaaaaaah!!!` |
| en ask | 6 | VoxCPM2, ref = en polite after its edit below: suddenly composed after shouting, calm, clear, natural pace |
| breath in `ask` | 14 | en voice: First one long audible breath out, then suddenly perfectly calm: soft, relaxed, slow, soothing. Text: `Hoooo... Buddy... be nice.` |
| en polite | 1 | Sweet, dead-calm customer-service voice, smiling, gentle, medium-low pitch, polite, even pace. A short pause before the last two words, which are extra sweet through a slightly strained, gritted smile. Text ends `…Monday.\nKind... regards.`, `split_pattern=None` |

VoxCPM2 takes `ref_audio=` (the raw take) and the direction as `instruct`, `max_tokens=150`.

## Edits

- ask (zh, en): the first 0.6 s of the breath take, faded over its last 0.25 s and 3 dB under the words, then 0.1 s of silence, then the words. The pause after "Buddy" is shortened by 0.29 s (zh) and 0.13 s (en).
- en r7: starts 1.0 s into the take, so the groan leads straight into the gasp and scream. No pitch or distortion effects on either scream.
- en polite: "Hi!" comes from seed 2 of the same prompt, 3.5 dB down; seed 1 drops the h.

## Finish

Resample to 44.1 kHz, 75 Hz high-pass, trim to 20 ms before the first sound, 160–250 ms tail with a 120 ms fade, look-ahead peak limiter at −1.5 dBFS, then gain to target:

| | r1 | r2 | r3 | r4 | r5 | r6 | r7 | r8 | ask | polite |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| zh LUFS | −24 | −22 | −19.5 | −17.5 | −15.5 | −14 | −12.5 | −11 | −22 | −19 |
| en LUFS | −24 | −21.5 | −19 | −17 | −15 | −13 | −11 | | −22 | −19 |

`ffmpeg -i in.wav -map_metadata -1 -c:a libmp3lame -b:a 64k -ac 1 out.mp3`

Timings come from whisper's cross-attention alignment of the known text (`mlx_whisper.timing.find_alignment`), one unit per Chinese character or English word, punctuation attached. In `ask`, "Buddy" starts after the breath, at 0.7 s. Screams have nothing to align: their glyphs are spread over the first 35% of the clip.
