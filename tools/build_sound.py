"""環境音第二步：把授權清單裡的實地錄音和合成人聲剪輯、混音、壓成 mp3，放進 assets/sound/。
用法：python -X utf8 build_sound.py <archive.org 錄音資料夾> <FSD50K 片段資料夾> <合成人聲資料夾> <輸出資料夾>　（需要 numpy、scipy、ffmpeg）
循環檔的做法：內容頭尾相接（交叉淡化），檔案前後再各多接 0.25 秒同樣的循環內容；播放時從 0.1 秒循環到 0.1+L 秒，
mp3 解碼不管前面多出幾毫秒空白，接點都是連續的。"""
import sys, glob, json, subprocess, numpy as np, scipy.signal as S
AR, FS, VO, OUT = (v.rstrip('/\\') + '/' for v in sys.argv[1:5]); R = 44100; rng = np.random.default_rng(7); META = {}
def load(f, a=0, d=None):
    f = glob.glob(f)[0]; c = ['ffmpeg', '-v', 'error', '-ss', str(a)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
ar = lambda i, a=0, d=None: load(f'{AR}aporee_{i}_*.[mw][pa][3v]', a, d)
fs = lambda i, a=0, d=None: load(f'{FS}{i}.wav', a, d)
def flt(x, lo=None, hi=None, n=2):
    if lo: x = S.sosfilt(S.butter(n, lo, 'high', fs=R, output='sos'), x)
    if hi: x = S.sosfilt(S.butter(n, hi, 'low', fs=R, output='sos'), x)
    return x
def notch(x, *f):
    for q in f: x = S.lfilter(*S.iirnotch(q, 25, R), x)
    return x
db = lambda v: 10 ** (v / 20); rms = lambda x: np.sqrt((x ** 2).mean()) + 1e-12
def level(x, to, peak=-3):  # 先對齊響度，再把尖峰柔和壓住
    x = x * db(to) / rms(x); p = db(peak); return np.where(np.abs(x) < p * .6, x, np.sign(x) * (p * .6 + p * .4 * np.tanh((np.abs(x) - p * .6) / (p * .4))))
def fade(x, a=.01, b=.05):
    x = x.copy(); n, m = int(a * R), int(b * R)
    if n: x[:n] *= np.linspace(0, 1, n)
    if m: x[-m:] *= np.linspace(1, 0, m)
    return x
def even(x, w=2., most=6):  # 把忽大忽小拉平一點
    e = np.sqrt(S.fftconvolve(x ** 2, np.ones(int(w * R)) / (w * R), 'same').clip(1e-12)); return x * np.clip(np.median(e) / e, db(-most), db(most))
def put(y, x, t, g=1.): a = int(t * R); n = min(len(x), len(y) - a); y[a:a + n] += x[:n] * g
def loop(x, c=2.):  # 尾巴 c 秒疊回開頭
    n = int(c * R); k = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = y[:n] * np.sqrt(k) + x[-n:] * np.sqrt(1 - k); return y
def save(name, x, rate, sr=R):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-ar', str(sr), '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-map_metadata', '-1', OUT + name + '.mp3'], input=x.astype(np.float32).tobytes(), check=True)
def bed(name, x, to, rate, sr=R): x = level(loop(x), to); p = int(.25 * R); save(name, np.concatenate([x[-p:], x, x[:p]]), rate, sr); META[name] = {'loop': round(len(x) / R, 4)}
def sprite(name, parts, rate, sr=R):
    y, o, t = [], {}, .1; y.append(np.zeros(int(.1 * R)))
    for k, x in parts.items(): o[k] = [round(t, 3), round(len(x) / R, 3)]; y += [x, np.zeros(int(.2 * R))]; t += (len(x) + int(.2 * R)) / R
    save(name, np.concatenate(y), rate, sr); META[name] = o
def room(x, sec=1.2, wet=.25, hi=3800):  # 車站殘響
    n = int(sec * R); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / R * 6.9 / sec); ir = flt(ir, 250, hi); ir /= np.sqrt((ir ** 2).sum()); w = S.fftconvolve(np.concatenate([x, np.zeros(n)]), ir)[:len(x) + n]; return np.concatenate([x, np.zeros(n)]) + w * wet
pitch = lambda x, k: S.resample(x, int(len(x) / k))  # k>1 變高變快
def trim(x, th=.015): i = np.where(np.abs(x) > th * np.abs(x).max())[0]; return x[max(0, i[0] - 800):i[-1] + 1600]
shelf = lambda x, g=1.2: x + flt(x, 1500) * g  # 補一點亮度，錄音偏悶

# ---- 人群：台灣實地錄音，幾段不同時間疊在一起，聽得出是中文閒聊、聽不出內容 ----
D = 32; mix = lambda *L: sum(even(level(flt(ar(i, a, D), lo), -24)) * g for i, a, lo, g in L)
bed('crowd_in', shelf(mix((28961, 1, 170, 1), (28961, 18, 170, .8), (29958, 30, 260, .7))), -21, 64, 32000)      # 新店餐廳＋瑞芳美食街（室內）
bed('crowd_out', shelf(mix((24224, 92, 170, 1), (24224, 125, 170, .9), (24224, 190, 170, .8))), -21, 64, 32000)  # 羅東夜市（室外）
# ---- 煙火：海牙跨年夜實錄 ----
bed('fireworks', even(shelf(flt(ar(73497, 138, 30), 45), .8), 3, 5), -20, 80)
bed('platform', notch(flt(ar(16093, 30, 29), 60, 3000), 1500), -27, 56, 32000)  # 中正紀念堂站月台
bed('escalator', flt(ar(15770, 47, 9.5), 60), -25, 56, 32000)                   # 松山機場站手扶梯

# ---- 路人喊話 ----
vo = lambda k: trim(load(f'{VO}{k}.wav')); V = {}; AGE = [1.0, 1.22, 1.06, .9, .84, 1.0, 1.05, .95, 1.1, .84, 1.0, .9]  # 小孩偏高、長輩偏低
shout = lambda x: level(np.tanh(flt(x, 160) / np.abs(x).max() * 2.2), -15, -2)
for k, q in enumerate(AGE): V[f'ny{k}'] = fade(shout(pitch(vo(f'ny_{k}'), q)))
for k in ('nya_0', 'nya_1', 'hny_0', 'hny_1', 'go_0', 'go_1', 'jam_0', 'jam_1'): V[k.replace('_', '')] = fade(shout(vo(k)))
cheer = flt(fs(268103), 200)
for g in range(3):  # 一群人一起喊，後面接真人歡呼
    y = np.zeros(int(3.6 * R))
    for j in range(7): x = pitch(vo(f'grp_{(j * 3 + g) % 10}'), rng.uniform(.9, 1.15)); put(y, x / rms(x), rng.uniform(0, .13), rng.uniform(.6, 1))
    c = level(cheer[int((1 + g * 4) * R):int((3.6 + g * 4) * R)], 0, 20); put(y, fade(c, .5, 1.2), 1.0, .8); V[f'grp{g}'] = fade(shout(y), .01, .5)
sprite('voices', V, 64, 32000)

# ---- 車站廣播：喇叭音色＋回音；提示音是自己編的四個音 ----
def bell(f, d=.9): t = np.arange(int(d * R)) / R; return (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6.02 * np.pi * f * t)) * np.exp(-t * 4.5) * np.minimum(1, t / .006)
ch = np.zeros(int(1.7 * R)); [put(ch, bell(f), i * .24, .5) for i, f in enumerate((622.3, 830.6, 740.0, 1108.7))]
horn = lambda x: np.tanh(flt(x, 380, 3900, 3) / np.abs(x).max() * 2.4); echo = lambda x: (lambda y: (put(y, x, 0), put(y, x, .085, .28), put(y, x, .19, .14), y)[-1])(np.zeros(len(x) + int(.25 * R)))
P = {'chime': fade(level(room(echo(flt(ch, 300, 4500)), 1.1, .3), -20, -5), .004, .3)}
for k in ('hello', 'last', 'first', 'run', 'hold', 'gap', 'hurry', 'close'): P[k] = fade(level(room(echo(horn(vo('pa_' + k))), 1.1, .3), -18, -3), .01, .3)
sprite('pa', P, 56, 32000)

# ---- 末班車離站（0 秒＝剩 5 秒）：警示音 → 關門 → 煞車釋放 → 加速駛離 ----
T = np.zeros(int(19 * R)); N = lambda x: x / np.abs(x).max()
put(T, fade(N(flt(ar(16032, 36.45, 1.75), 1300, 5200)), .02, .15), 0, .34)           # 古亭站實錄的關門警示音
put(T, fade(N(flt(fs(341200, .88, 1.5), 900)), .004, .7), 1.15, .30)                 # 電聯車氣壓門洩氣
put(T, fade(N(flt(fs(418498, 4.35, 1.5), 90)), .05, .5), 1.25, .85)                  # 地鐵車門滑動、碰合（碰合在 2.2 秒）
put(T, fade(N(flt(fs(378840, 4.75, 1.1), 700)), .05, .6), 2.6, .22)                  # 煞車釋放的氣聲
put(T, fade(N(flt(ar(31180, 245.4, 5.2), 1250)), .3, 1.5), 2.7, .30)                 # 公館站列車起步的變頻馬達聲（1.25 kHz 以下切掉，避開到站旋律）
put(T, fade(N(even(flt(fs(418498, 6.6, 7), 70), 1.5, 9)), .8, 2.5), 3.0, .42)        # 起步低頻
run = flt(ar(16093, 9.5, 15.5), 70); put(T, fade(N(even(run, 2, 8)), 1.6, 5), 3.3, .75)  # 中正紀念堂站列車加速離站
T = level(flt(T, 50), -19, -2); save('depart', fade(T, .01, 2), 80); META['depart'] = round(len(T) / R, 3)
# ---- 對向列車進站、近處煙火 ----
B = {'arrive': fade(level(flt(ar(16032, 67, 28), 60), -21, -4), 3, 4)}
for k, (i, a, d) in {'boom0': (394174, 0, 1.3), 'boom1': (434258, 0, 1.5), 'boom2': (434227, 0, 1.2), 'boom3': (394175, 0, 4.2), 'boom4': (394175, 4.8, 4.5)}.items(): B[k] = fade(level(room(flt(fs(i, a, d), 40), .9, .25, 2500), -19, -2), .003, .5)
t = np.arange(int(1.1 * R)) / R; f = 900 + 1500 * (t / 1.1) ** .7; w = np.sin(2 * np.pi * np.cumsum(f + 25 * np.sin(2 * np.pi * 17 * t)) / R) * .3 + flt(rng.standard_normal(len(t)), 1800, 5000) * .35
B['whiz'] = level(w * np.sin(np.pi * np.minimum(1, t / 1.1)) ** 1.5, -24, -8)  # 升空咻聲（合成：找不到授權合適又乾淨的）
sprite('fx', B, 72)

# ---- 多人模式道具 ----
n01 = lambda x: x / np.abs(x).max(); cv = lambda i, a, d, k=1.: pitch(fs(i, a, d), k); I = {}
y = np.zeros(int(1.75 * R)); put(y, fade(n01(flt(fs(250194, 3.1, .22), 2500)), .01, .04), 0, .35); put(y, fade(n01(fs(250194, 3.72, 1.45)), .01, .25), .24, .95); I['vend'] = y  # 真販賣機：按鍵嗶、罐子掉出
y = np.zeros(int(2.1 * R)); jet = flt(rng.standard_normal(int(1.1 * R)), 500, 6000) * np.minimum(1, np.arange(int(1.1 * R)) / (.12 * R)); put(y, fade(n01(jet), 0, .6), 0, .28)  # 噴出的底噪是合成
for k, (q, t, g) in enumerate(((.8, 0, .9), (1.0, .16, .8), (.65, .34, 1), (1.15, .6, .55))): put(y, fade(n01(cv(148317, .06 if k < 2 else .34, .84 if k > 1 else 1.12, q)), .004, .3), t, g)
I['water'] = y
y = np.zeros(int(1.7 * R)); put(y, fade(n01(fs(103421, 0, .7)), .01, .06), 0, .6); put(y, fade(n01(fs(103421, 1.55, .7)), .02, .1), .62, .45)
g = flt(cv(175356, 2.0, 1.5, 1.4), 70); put(y, fade(n01(g), .05, .15), .08, .9); put(y, fade(n01(cv(146977, .14, .4, .85)), .003, .15), .92, 1); I['boar'] = y
t = np.arange(int(.42 * R)) / R; f = 620 + 1250 * (t / .42) ** 1.6; w = np.sin(2 * np.pi * np.cumsum(f) / R) * np.minimum(1, t / .03); y = np.zeros(int(1.0 * R)); put(y, fade(w, 0, .05), 0, .3); put(y, fade(n01(cv(146983, .3, .42, .8)), .004, .15), .44, 1); I['slip'] = y  # 咻是合成
I['peel'] = fade(flt(cv(148972, .18, .27, .8), 90, 3200), .004, .06)
y = np.zeros(int(3.15 * R)); t = np.arange(int(.5 * R)) / R; sq = (np.sin(2 * np.pi * 2350 * t) + .5 * np.sin(2 * np.pi * 3130 * t)) * np.minimum(1, t / .2) ** 2; put(y, fade(sq, 0, .12), 0, .22)  # 回授尖音是合成
put(y, fade(n01(fs(169233, 0, 2.7)), .08, .6), .42, .8); put(y, fade(n01(flt(fs(268103, 1, 2.6), 200)), .1, .6), .45, .4)
def oh(f, d):  # 一個人唱「喔」：脈衝聲源過三個共振峰
    t = np.arange(int(d * R)) / R; ph = np.cumsum(f * (1 + .012 * np.sin(2 * np.pi * rng.uniform(4.8, 6) * t + rng.uniform(0, 6))) / R) * 2 * np.pi; x = sum(np.sin(k * ph) / k for k in range(1, 24)); return fade(sum(g * S.sosfilt(S.butter(2, [c * .86, c * 1.16], 'band', fs=R, output='sos'), x) for c, g in ((460, 1), (820, .7), (2700, .12))), .05, .1)
c = np.zeros(len(y)); [put(c, oh(f * o * rng.uniform(.985, 1.015), .6), .6 + i * .68 + rng.uniform(0, .05), rng.uniform(.5, 1)) for i, f in enumerate((196, 220, 174.6)) for o in (1, 1, 1, 2, 2, 2, 1, 2)]
put(y, n01(room(c, .8, .4)[:len(y)]), 0, .5); I['mic'] = y  # 「喔喔喔」是合成，三個音自己編的
for k, to_ in dict(vend=-17, water=-15, boar=-14, slip=-16, peel=-19, mic=-16).items(): I[k] = fade(level(I[k], to_, -2), .002, .04)
sprite('items', I, 80)
json.dump(META, open(OUT + 'sound.json', 'w'), separators=(',', ':'))
