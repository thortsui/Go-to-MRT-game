"""環境音第一步：用開源語音合成（Kokoro-82M-v1.1-zh，Apache-2.0，透過 sherpa-onnx）產生人聲，存成 24 kHz wav。
用法：python -X utf8 build_sound_voice.py <模型資料夾> <輸出資料夾> [第幾份 共幾份]
模型：https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2（不放進倉庫）
合成的聲音是模型內建的一般說話者，沒有模仿任何真實人物。文字用簡體餵，字典比較完整。"""
import sys, os, numpy as np, sherpa_onnx as so, soundfile as sf
# 名稱: (文字, 聲音編號, 語速)。3～57 女聲、58～102 男聲
NY = '新年快乐！'
LINES = {
    **{f'ny_{k}': (NY, s, v) for k, (s, v) in enumerate([(3, 1.0), (39, 1.05), (54, 1.1), (15, .95), (57, .9), (48, 1.0), (60, 1.1), (69, 1.0), (78, 1.05), (90, .95), (72, .85), (93, 1.0)])},
    'nya_0': ('新年快乐啊！', 27, 1.05), 'nya_1': ('新年快乐啊！', 84, 1.0), 'hny_0': ('Happy New Year!', 42, 1.0), 'hny_1': ('Happy New Year!', 63, 1.0),
    'go_0': ('快点啦，末班车要来了！', 30, 1.15), 'go_1': ('快点啦，末班车要来了！', 81, 1.15), 'jam_0': ('好挤喔！', 54, .85), 'jam_1': ('好挤喔！', 99, .95),
    **{f'grp_{k}': (NY, s, 1.0) for k, s in enumerate([6, 21, 33, 45, 51, 66, 75, 87, 96, 102])},
    'pa_last': ('各位旅客您好，蓝鳍线的末班车，将于凌晨一点整发车。请把握时间，前往月台搭车。', 15, .92),
    'pa_first': ('请先让车上旅客下车，再依序上车，谢谢您的配合。', 15, .92),
    'pa_run': ('站内人潮众多，请勿奔跑，请勿推挤。', 15, .92),
    'pa_hold': ('搭乘手扶梯时，请紧握扶手，站稳踏阶。', 15, .92),
    'pa_gap': ('上下车时，请小心月台间隙。', 15, .92),
    'pa_hello': ('欢迎来到鲸尾站，祝您新年快乐，平安回家。', 15, .92),
    'pa_hurry': ('末班车即将离站。还没上车的旅客，请尽快前往月台。', 15, .97),
    'pa_close': ('车门即将关闭，请勿强行进出。', 15, 1.0),
}
if __name__ == '__main__':
    D, OUT = sys.argv[1].rstrip('/\\') + '/', sys.argv[2]; a, n = (int(v) for v in sys.argv[3:5]) if len(sys.argv) > 4 else (0, 1); os.makedirs(OUT, exist_ok=True)
    K = so.OfflineTtsKokoroModelConfig(model=D + 'model.onnx', voices=D + 'voices.bin', tokens=D + 'tokens.txt', data_dir=D + 'espeak-ng-data', dict_dir=D + 'dict', lexicon=D + 'lexicon-us-en.txt,' + D + 'lexicon-zh.txt')
    T = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=K, num_threads=4)))
    for i, (k, (t, s, v)) in enumerate(LINES.items()):
        if i % n == a: r = T.generate(t, sid=s, speed=v); sf.write(f'{OUT}/{k}.wav', np.array(r.samples, np.float32), r.sample_rate); print(k)
