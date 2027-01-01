# 在 Blender MCP 裡呼叫：先設 GAME＝這個專案的資料夾，再 exec 這個檔案、執行 send()；輸出位置用 out= 或環境變數 MRT_OUT 指定
# 本機 Blender 只負責轉送，不會動到開著的場景；建模在 DGX 的無頭 Blender，做完把 GLB 拿回暫存夾。模型庫只讀。
import os,io,re,uuid,tarfile,subprocess
def send(ids=(),out=None,limit=100,wait=1500,game=None,lib=None):
    game=game or GAME;lib=lib or os.path.join(os.path.dirname(game),'3D Model');out=out or os.environ.get('MRT_OUT') or os.path.join(game,'assets','outfits','raw');J='mrt'+uuid.uuid4().hex[:8];b=io.BytesIO();base=open(lib+'/cats/people_modern.py',encoding='utf8').read().split('# ==================== 模型 ====')[0];src=(base+'\n'+open(game+'/tools/build_outfits.py',encoding='utf8').read()).encode()
    with tarfile.open(fileobj=b,mode='w:gz') as t:
        for f in('kit.py','job.py'):t.add(lib+'/tools/'+f,'tools/'+f)
        for n,d in(('cats/mrt_outfits.py',src),('skip.json',b'[]')):i=tarfile.TarInfo(n);i.size=len(d);t.addfile(i,io.BytesIO(d))
    a=' '.join(re.sub(r'[^\w-]','',x) for x in ids);r=subprocess.run(['ssh','-o','BatchMode=yes','-o','ConnectTimeout=10','dgx',f'mkdir -p ~/model3d/jobs/{J} && cd ~/model3d/jobs/{J} && tar -xzf - && bash ~/model3d/worker.sh {J} mrt_outfits {limit} {a}'],input=b.getvalue(),capture_output=True,creationflags=0x08000000 if os.name=='nt' else 0,timeout=limit+wait)
    if not r.stdout:print('失敗',r.stderr.decode('utf8','replace')[-600:]);return
    os.makedirs(out,exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(r.stdout)) as t:
        for m in t.getmembers():
            if not m.isfile():continue
            d=t.extractfile(m).read()
            if m.name.endswith('.glb'):open(out+'/'+os.path.basename(m.name),'wb').write(d);print(os.path.basename(m.name),len(d)//1024,'KB')
            elif m.name.endswith('.log'):print('\n'.join(x for x in d.decode('utf8','replace').split('\n') if 'mrt_' in x or '✗' in x or 'Error' in x)[:1500])
def bg(*a,log='run.log',**k):
    """在背景執行緒送出：DGX 排隊時不會卡住 Blender 畫面，結果寫到 log"""
    import threading,builtins
    def f():
        L=[];g=dict(globals());g['print']=lambda *x:L.append(' '.join(map(str,x)))
        try:exec(compile(SRC,'run','exec'),g);g['send'](*a,**k)
        except Exception as e:L.append('失敗 '+repr(e))
        open(log,'w',encoding='utf8').write('\n'.join(L)+'\n完成')
    threading.Thread(target=f,daemon=True).start()
