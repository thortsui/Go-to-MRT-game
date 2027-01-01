# 玩家的四套服裝（使用者指定的四套服裝；臉、體型、髮型都是通用卡通款）。
# 人體和基本衣服函式沿用模型庫 cats/people_modern.py 的前半段（只讀取，不改模型庫），這個檔案只寫新的衣服。
# 執行方式見 tools/build_outfits_run.py（透過 Blender MCP 送到 DGX 建模）。
from mathutils.bvhtree import BVHTree as _BV
from mathutils import Vector as _Ve
OUT={}
def hit(p,parts,a,z,far=.3):
    """衣服真正的表面離身體標準面多遠。肩膀以上從外往內照；肩膀以下從身體裡面往外照，才不會照到垂著的手臂"""
    q,n=p.tf(a,z);b=-.02
    for t in parts:
        if z>.95:
            r=t.ray_cast(_Ve(q+n*far*p.k),_Ve(-n),far*p.k+.05)
            if r[0] is not None:b=max(b,far*p.k-r[3])
        else:
            d=-.02*p.k;fr=abs((a+180)%360-180);fr=fr<50 or fr>130
            for _ in range(8):
                r=t.ray_cast(_Ve(q+n*d),_Ve(n),(.085 if _==0 else .055 if fr else .021)*p.k)
                if r[0] is None:break
                d+=r[3];b=max(b,d);d+=.0006
                if d>.13*p.k:break
    return b/p.k
def bvh(*ps):return [_BV.FromPolygons(x.V.tolist(),[list(f) for f in x.F]) for x in ps]
def lay(p,T,pts,w,t,col,mat='cloth',n=40,up=.003,skin=('hips','spine','chest'),smooth=4,nv=3,env=4):
    """貼著衣服表面走的帶子：每一格都量真正的表面，不會陷進去也不會浮起來"""
    Q=pline(pts,n);O=[max(hit(p,T,a,z) for a,z in((q[0],q[1]),(q[0]-4,q[1]),(q[0]+4,q[1]),(q[0],q[1]+w*.4),(q[0],q[1]-w*.4))) for q in Q]
    for _ in range(smooth):O=[max(O[i],(O[max(0,i-1)]+O[i]+O[min(n,i+1)])/3) for i in range(n+1)]
    O=[max([O[i]]+[lerp(O[i-a],O[i+b],a/(a+b)) for a in range(1,env+1) for b in range(1,env+1) if i-a>=0 and i+b<=n]) for i in range(n+1)] # 布帶是繃緊的：凹下去的地方直接跨過
    L=[(q[0],q[1],o+up) for q,o in zip(Q,O)];p.band=(L,t);return p.strip(L,w,t,col,mat,off=0,skin=skin,n=n,nv=nv)
def onband(p,part,a,up=.001):
    """把扣具貼在剛做好的背帶上（a：繞身體的角度）"""
    L,t=p.band;q=min(L,key=lambda q:abs(q[0]-a));return p.tstick(part,q[0],q[1],q[2]+t+up,'chest')
def stick(p,T,part,a,z,up=.002,skin='chest'):return p.tstick(part,a,z,hit(p,T,a,z)+up,skin)
CROSS=[(-170,.795),(-150,.745),(-128,.705),(-84,.67),(-50,.71),(-18,.79),(8,.865),(30,.935),(50,.99),(78,1.022),(112,1.0),(140,.94),(165,.87),(184,.81),(190,.795)]
def word(p,T,s,z,size,col,gap=12,a0=0,up=.001):
    """胸前一排字：一個字母一片，貼著胸口彎"""
    W={'I':.55,' ':.6,'M':1.25,'W':1.3};x=-sum(W.get(c,1) for c in s)/2
    for c in s:
        w=W.get(c,1);x+=w/2
        if c!=' ':q=text(c,size,.006,col,'cloth',bev=0);q.keep=1;stick(p,T,q,a0+x*gap,z,up)
        x+=w/2
def buckle(col,w=.05,h=.05,mat='metal'):return cut(prism(rrect2(w,h,.008),.012,.003,col,mat),prism(rrect2(w*.58,h*.5,.003),.05).at(0,0,-.015))
def loosebody(p,col,hem,th,sl=.95,off=.02,cuff=None,ribbed=True):
    """落肩寬鬆上衣：身體放寬、袖子粗、袖口和下襬束起來"""
    d=shade(col,-.045);x=p.top(col,sl=sl,hem=hem,th=th,off=off);cuffs(p,cuff or d,sl-.03,1.07,.05,.043)
    if ribbed:p.tpatch(0,360,hem+.03,hem-.022,.016,d,'cloth',44,3,loop=True,off=off-.004,skin=('hips',),ev=.2)
    return x
def cuffs(p,col,a,b,r0,r1,skin='lowerArm.',mat='cloth'):
    """袖口：一圈束起來的羅紋，包住手腕"""
    for g in 'LR':p.put(tube([p.arm(g,t) for t in(a,lerp(a,b,.18),lerp(a,b,.5),lerp(a,b,.85),b)],[r0*.9*p.k,r0*p.k,lerp(r0,r1,.5)*p.k,r1*p.k,r1*.86*p.k],14,col,mat,sm=1),skin+g)
def trimshoes(p):
    for g in p.g.a[-2:]:
        if isinstance(g,G) and len(g.a)>6:g.a=[x for i,x in enumerate(g.a) if i not in(2,5,6)]
def rings(p,f,S,n=16,mat='cloth',skin=('lowerArm.L',),y=1.0):
    """一根管子上直接換顏色（袖口、膝帶）：S=[(位置,半徑,顏色)]，f(位置)->中心點。同一個零件，彎曲時不會分開，精簡後邊緣也不會鋸齒"""
    V,C,F=[],[],[];a=unit(v3(f(S[-1][0]))-v3(f(S[0][0])));x=unit(np.cross(a,(0,1,0)));w=np.cross(a,x);m=len(S)
    for t,r,c in S:
        o=v3(f(t))
        for j in range(n):b=TAU*j/n;V.append(o+(x*cos(b)+w*sin(b)*y)*r*p.k);C.append(rgb(c))
    for i in range(m-1):
        for j in range(n):F.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    V=np.array(V);f0=F[0];c0=V[:n].mean(0)
    if np.dot(np.cross(V[f0[1]]-V[f0[0]],V[f0[2]]-V[f0[0]]),V[f0[0]]-c0)<0:F=[g[::-1] for g in F]
    q=Part(V,F,'#888',mat,crease=75);q.C=np.array(C);q.keep=1;p.put(q,*skin);return q
# ---------------------------------------------------------------- 臉：畫在貼圖上，眼睛小、沒有眼眶圈
def myface(p,brow='#3a2c27',bw=1.0,bt=0,ey=1.0,blush=.5,iris='#3b2a22',ms=1.0,nose=.8,ear=True,lash=0):
    H,sk=p.H,p.sk;p.face(None,brow=None,mouth='none',nose=0,blush=0,ear=False);x=Cv(512,sk);h=256;r=math.radians;Q=lambda a,e:(h+cos(r(e))*sin(r(a))*h*.98,h-sin(r(e))*h*.98);LN='#33231f'
    for sd in(1,-1):
        X,Y=Q(sd*37,-22)
        for i in range(9,0,-1):x.ell(X,Y,i*6.6,i*5.2,'#f0705c',.034*blush*2)
        X,Y=Q(sd*22.5,-8);W,Ht=23*ey,29*ey
        x.ell(X,Y,W,Ht,'#fffdfa');x.clip_ell(X,Y,W,Ht);cx=X-sd*1.5;x.ell(cx,Y+1,19.5*ey,25*ey,mix(iris,'#120c0b',.45));x.ell(cx,Y+5*ey,14*ey,17*ey,iris);x.ell(cx,Y,10.5*ey,14*ey,'#150f0e');x.ell(cx-6*ey,Y-10*ey,6*ey,6.6*ey,'#ffffff');x.ell(cx+6*ey,Y+11*ey,3*ey,3*ey,'#ffffff',.75);x.cl=None
        # 上眼線：中間粗、兩端細；上方一條很淡的雙眼皮
        x.line(_qd2((X-sd*W*1.02,Y-Ht*.38),(X-sd*W*.1,Y-Ht*1.5),(X+sd*W*1.12,Y-Ht*.3)),np.interp(np.linspace(0,1,14),[0,.45,1],[3,7.5,4.5]),LN)
        x.line(_qd2((X-sd*W*.7,Y-Ht*1.12),(X,Y-Ht*1.62),(X+sd*W*.95,Y-Ht*1.0)),3.2,mix(sk,'#9a5f4c',.55),.55)
        if lash:
            for a_,b_ in((.98,.42),(.74,.78)):x.line([(X+sd*W*a_,Y-Ht*b_),(X+sd*W*(a_+.3),Y-Ht*(b_+.26))],[4,2],LN)
        by=Y-Ht*2.05;t=bt*6;x.line(_qd2((X-sd*W*1.15,by+1+t),(X+sd*W*.25,by-9),(X+sd*W*1.5,by+6-t)),np.interp(np.linspace(0,1,14),[0,.3,.7,1],[7*bw,12*bw,10*bw,3.5]),brow,.92)
    mx,my=Q(0,-32);m=34*ms;x.line(_qd2((mx-m,my-5),(mx,my+15),(mx+m,my-5)),np.interp(np.linspace(0,1,14),[0,.5,1],[4.5,7.5,4.5]),mix(sk,'#8f3a34',.8));x.line(_qd2((mx-m*.38,my+17),(mx,my+21),(mx+m*.38,my+17)),5,mix(sk,'#d07a68',.5),.55)
    p.fp.tex=p.cv=x;K=[ball(1,shade(sk,-.008),SKIN_,10).sc((.0175*nose,.0165*nose,.0155*nose)).at(*H(0,-16,.004))]
    if ear:
        for sd in(1,-1):K+=[ball(1,sk,SKIN_,9).sc((.015,.03,.04)).rot(0,0,sd*-20).at(sd*(H.A+.004),.014,-.022),ball(1,mix(sk,'#d98c78',.3),SKIN_,7).sc((.008,.017,.025)).rot(0,0,sd*-20).at(sd*(H.A+.0135),.004,-.021)]
    for q in K:q.keep=1
    p.hg.add(K)
def _qd2(a,b,c,n=14):
    a,b,c=(np.array(x,float) for x in(a,b,c));return[tuple(a*(1-t)**2+b*2*t*(1-t)+c*t*t) for t in np.linspace(0,1,n)]
# ---------------------------------------------------------------- 頭髮：底層薄髮＋一束一束的髮片
def _dir(a,e):a,e=math.radians(a),math.radians(e);return v3(cos(e)*sin(a),-cos(e)*cos(a),sin(e))
def strandpart(P,N_,W,th,col,hi):
    """一束頭髮：P 中心線、N_ 朝外方向、W 寬；截面是扁的三角，尾端收尖"""
    P=[v3(q) for q in P];n=len(P);V,C,F=[],[],[]
    for i in range(n-1):
        t=unit(P[min(n-1,i+1)]-P[max(0,i-1)]);m=unit(v3(N_[i])-t*np.dot(N_[i],t));s_=np.cross(t,m);w=W[i]/2;h=th*min(1,W[i]/max(W)+.25);u=i/(n-1);c=rgb(mix(col,hi,max(0,1-abs(u-.38)/.3)));d=rgb(shade(col,-.02))
        V+=[P[i]-s_*w-m*.006,P[i]-s_*w*.42+m*h*.85,P[i]+s_*w*.42+m*h,P[i]+s_*w-m*.006];C+=[d,c,c,d]
    V.append(P[-1]);C.append(rgb(shade(col,-.015)));e=len(V)-1
    for i in range(n-2):
        for j in range(3):a,b=i*4+j,i*4+j+1;F.append((a,b,b+4,a+4))
    for j in range(3):F.append(((n-2)*4+j,(n-2)*4+j+1,e))
    V=np.array(V);f=F[1];q=np.cross(V[f[1]]-V[f[0]],V[f[2]]-V[f[0]])
    if np.dot(q,N_[0])<0:F=[g[::-1] for g in F]
    y=Part(V,F,col,'fur',crease=70);y.C=np.array(C);y.keep=1;return y
def H_(s,a):return s.H(a,-10,.006)
class Hair:
    def __init__(s,p,col,seed=1):s.p,s.H,s.col=p,p.H,col;s.r=random.Random(seed)
    def cap(s,low,t=.02,vol=None):
        f=tab(low);g=f if low[0][0]<0 else (lambda a:f(abs(a)))
        x=s.H.cap(g,t,s.col,'fur',nu=40,nv=7,strand=0,vol=vol);x.grad(shade(s.col,-.03),shade(s.col,.015));s.p.hg.add(x)
        # 頭髮底下的頭皮往內縮，精簡後才不會從頭髮裡透出來
        fp=s.p.fp;fp.V=np.array([v*(.86 if e>g((a+180)%360-180)+9 else 1) for v,a,e in((v,math.degrees(atan2(v[0]/HA,-v[1]/HB)),math.degrees(math.asin(max(-1,min(1,v[2]/s.H.C))))) for v in fp.V)]);return x
    def far(s,low,t=.034,vol=None,zig=0,back=0):
        """中、遠距離用的整塊頭髮：瀏海的鋸齒直接做在髮際線上"""
        f=tab(low);g=f if low[0][0]<0 else (lambda a:f(abs(a)))
        x=s.H.cap(lambda a:g(a)+(zig*(1 if int(round((a+180)/12))%2 else -1) if abs(a)<56 else 0),t,s.col,'cloth',nu=30,nv=6,strand=0,vol=vol);x.grad(shade(s.col,-.02),shade(s.col,.03));A=[x]
        if back:
            def bk(u,v):a=lerp(58,302,u);q=H_(s,a);d=unit(v3(q[0],q[1],0));return tuple(v3(q)+d*(.012-.03*v)+v3(0,0,-back*v*(1-.12*abs(u-.5)*2)))
            A.append(sheet(bk,16,3,.034,shade(s.col,-.01),'cloth'))
        s.p.hg.a=A;s.p.g.a=[];s.p.phys=[];return s.p.done()
    def lock(s,a0,e0,a1,e1,w,th=.02,base=.014,lift=.014,tip=.006,bend=0,n=6,hang=0,inw=0):
        """從 (a0,e0) 沿頭皮梳到 (a1,e1)；hang＝離開頭之後再往下垂多長；bend＝往旁邊彎"""
        d0,d1=_dir(a0,e0),_dir(a1,e1);o=math.acos(max(-1,min(1,float(d0@d1))));P,M=[],[];sd=unit(np.cross(d0,d1))
        for i in range(n):
            t=i/(n-1);d=unit((d0*math.sin((1-t)*o)+d1*math.sin(t*o))/max(1e-6,math.sin(o))+sd*bend*sin(pi*t*.5)**2);a=math.degrees(atan2(d[0],-d[1]));e=math.degrees(math.asin(max(-1,min(1,d[2]))));f=base+lift*sin(pi*min(1,t*1.1))+tip*t**3;P.append(v3(s.H(a,e,f)));M.append(s.H.f(a,e)[1])
        W=[w*x for x in np.interp(np.linspace(0,1,n),[0,.25,.6,.85,1],[.55,1,1,.7,.2])]
        if hang:
            q,m=P[-1],unit(v3(M[-1][0],M[-1][1],0));k=5;W=[w*.6]+[w]*(n-1)
            for i in range(1,k+1):t=i/k;P.append(q+v3(0,0,-hang*t)+m*(-inw*t+.01*sin(pi*t)));M.append(m);W.append(w*(1.05-.2*t if t<.75 else .62 if t<1 else .2))
        v=s.r.uniform(-.012,.014);c=shade(s.col,v);s.p.hg.add(strandpart(P,M,W,th,c,shade(s.col,.055+v)))
    def j(s,a):return s.r.uniform(-a,a)
# ---------------------------------------------------------------- 1 格紋圍巾
@M('mrt_scarf','格紋圍巾','玩家')
def scarf(far=False):
    p=Q('#fbdcc8',k=.97,hd=.95,w=.97,fem=.35,L='down',R='down',cheek=.05);H=p.H;k=p.k;GR='#d3d1cc';CR='#e6dfcf'
    p.pants('#c3cad4',th=1.24,flare=.28);p.shoes('#eceae4','kick','#f5f3ee',trim='#ffffff',acc='#b9bfc8');trimshoes(p)
    x=loosebody(p,GR,.535,1.52,.97,.024);x.noise(.035,freq=60,seed=3);p.arms();T=bvh(x)
    word(p,T,'LAST TRAIN',.715,.044,'#33363f',8.6,a0=19)
    b=lay(p,T,CROSS,.034,.009,CR,n=46);T2=bvh(x,b);stick(p,T2,buckle('#cfc8b6',.05,.042,'plastic'),26,.925,.001)
    # 斜背小包在右邊腰側
    g=G(loft([(-.125,.075,.018),(-.11,.1,.032),(-.05,.112,.04),(-.008,.105,.034),(.004,.09,.02)],22,CR,'cloth',sm=3,sq=2.6),tube([(-.085,-.036,-.03),(0,-.043,-.034),(.085,-.036,-.03)],.0045,6,shade(CR,-.16),'cloth',sm=3),box(.012,.008,.026,.003,'#b8b2a2','metal').at(.07,-.043,-.045));a=-128;z=.655;q,n=p.tf(a,z);o=hit(p,T2,a,.62)+.034
    p.put(g.rot(0,0,math.degrees(atan2(n[0],-n[1]))).sc(k).at(*(q+n*o*k)),'hips')
    # 圍巾：大格紋，兩圈疊在一起，一端垂在胸前
    A=['#e4ded1','#8d8f93','#2f3138','#8d8f93'];cell=lambda i:A[int(i)%4]
    def tart(s,t):return mix(cell(math.floor(s)),cell(math.floor(t)+1),.5)
    c=v3(0,.004,p.Z(1.03)/k)
    for i,(R,r,dz,tl,ph) in enumerate(((.112,.05,-.034,.03,0),(.094,.045,.022,-.012,1.3))):
        def f(u,v,R=R,r=r,dz=dz,tl=tl,ph=ph):
            a=u*TAU;b=v*TAU;w=1+.10*sin(3*a+ph+2*sin(b));rr=r*(1+.07*sin(5*b+2*a+ph));d=v3(sin(a),-cos(a)*.95,0);return v3(c+d*(R+rr*cos(b)*.86*w)+v3(0,0,dz-tl*cos(a)+rr*sin(b)*w))*k
        nu,nv=56,16;V=[f(i_/nu,j/nv) for i_ in range(nu) for j in range(nv)];F=[(i_*nv+j,((i_+1)%nu)*nv+j,((i_+1)%nu)*nv+(j+1)%nv,i_*nv+(j+1)%nv) for i_ in range(nu) for j in range(nv)];y=Part(V,F,'#888','knit',crease=70)
        y.C=np.array([rgb(tart(i_/nu*12+.5+i,((j/nv+.1)%1)*4+i)) for i_ in range(nu) for j in range(nv)]);y.skin('chest');p.g.add(y)
    T3=bvh(x,b);a0=-38;n=26;m=12;W=.108
    def tail(u,v,o=0):
        z=lerp(1.0,.69,v);a=a0+lerp(-2,4,v);q,nn=p.tf(a,z);h=max(hit(p,T3,a+e,min(z,.95)) for e in(-27,-18,-9,0,9,18,27))+.014+.03*max(0,1-v*3.2)+o;w=W*lerp(.72,1.06,min(1,v*2));s_=(u-.5)*w;q=q+nn*h*k+v3(s_*cos(math.radians(a)),s_*sin(math.radians(a)),0)*k+nn*(.008*sin(u*9+v*3))*k;return q
    HS=[[tail(i/m,j/n) for j in range(n+1)] for i in range(m+1)];back=[[tail(i/m,j/n,-.011) for j in range(n+1)] for i in range(m+1)];V=[q for r in HS for q in r]+[q for r in back for q in r];N_=(m+1)*(n+1);I=lambda i,j,b=0:b*N_+i*(n+1)+j;F=[]
    for i in range(m):
        for j in range(n):F+=[(I(i,j),I(i,j+1),I(i+1,j+1),I(i+1,j)),(I(i,j,1),I(i+1,j,1),I(i+1,j+1,1),I(i,j+1,1))]
    for j in range(n):F+=[(I(0,j),I(0,j,1),I(0,j+1,1),I(0,j+1)),(I(m,j),I(m,j+1),I(m,j+1,1),I(m,j,1))]
    for i in range(m):F+=[(I(i,0),I(i+1,0),I(i+1,0,1),I(i,0,1)),(I(i,n),I(i,n,1),I(i+1,n,1),I(i+1,n))]
    y=Part(V,F,'#888','knit',crease=60);col=[rgb(tart(i/m*2.98+.01,j/n*6.5)) for i in range(m+1) for j in range(n+1)];y.C=np.array(col+col);y.skin('scarf_*');p.g.add(y)
    for i in range(13):
        u=(i+.5)/13;q=v3(tail(u,.985));nn=p.tf(a0,.69)[1];l=.085+.012*sin(i*2.3);e=q+v3(.006*sin(i*1.7),0,-l)*k;e=e+nn*.004*k;p.put(tube([q+nn*-.004*k,(q+e)/2+v3(.004*sin(i*3.1),0,0)*k,e],[.0052*k,.0048*k,.0036*k],6,mix(cell(math.floor(u*2.98)),'#8d8f93',.25),'knit',sm=2),'scarf_*')
    pt=[v3(tail(.5,v)) for v in(.05,.35,.7,1)];p.phys.append(lambda R:R.chain('scarf',pt,'chest','cloth',r=.03*k))
    # 及肩長髮：薄薄的空氣瀏海、兩側修飾臉型的長束、後面層次
    myface(p,'#4b3830',.8,-.15,1.12,.62,'#4a3226',.92,.72,ear=False,lash=1);h=Hair(p,'#30241f',3)
    if far:return h.far([(0,12),(34,12),(46,4),(60,-24),(90,-34),(180,-36)],0.034,lambda a,e:.45*max(0,(e-20)/70),1.5,0.19)
    h.cap([(0,32),(30,28),(48,8),(62,-22),(90,-30),(180,-32)],.022,lambda a,e:1.1*max(0,min(1,(e-14)/30)))
    def bk(u,v):
        a=lerp(66,294,u);q=H(a,-12,.006);d=unit(v3(q[0],q[1],0));return tuple(v3(q)+d*(.004-.03*v)+v3(0,0,-.2*v))
    y=sheet(bk,24,4,.03,'#2c211d','fur');p.hg.add(y)
    for i in range(13):a=72+i*18;h.lock(180+(a-180)*.5,74,a,-8,.078,.02,.018,.012,0,hang=.185+h.j(.014)-(.03 if i in(0,12) else 0),inw=.022)
    for i in range(10):a=90+i*20;h.lock(180+(a-180)*.3,80,a+h.j(4),-14+h.j(5),.085,.019,.032,.012,.0,bend=h.j(.05),hang=.075+h.j(.02),inw=.014)
    for sd in(1,-1):
        h.lock(sd*8,70,sd*60,0,.06,.02,.024,.014,0,hang=.19,inw=.004);h.lock(sd*6,66,sd*49,2,.034,.015,.02,.012,0,hang=.085,inw=-.004);h.lock(sd*12,78,sd*82,0,.085,.02,.03,.012,0,hang=.16,inw=.016)
        h.lock(sd*5,72,sd*42,13,.05,.014,.02,.016,.004,bend=-sd*.06)
    for a,e,w in((-31,11,.034),(-21,8,.03),(-12,11,.034),(-3,8,.028),(6,10,.034),(15,8,.03),(24,11,.032),(33,10,.03)):h.lock(a*.45,62,a,e,w,.011,.016,.014,.003,bend=h.j(.05))
    for i in range(7):a=-75+i*25;h.lock(a*.5,86,a,38+h.j(4),.085,.016,.026,.01,-.006)
    return p.done()
# ---------------------------------------------------------------- 2 黑色連帽外套
@M('mrt_hoodie','黑色連帽外套','玩家')
def hoodie(far=False):
    p=Q('#f5cfb4',k=1.0,hd=.925,w=1.04,L='down',R='down',cheek=.02);H=p.H;k=p.k;BK='#34363a';CR='#e8e2d5';HEM=.555
    p.pants('#3b3c42',th=1.16,flare=.12);p.shoes('#4a4c52','kick','#e9e6df',trim='#e9e6df',acc='#2c2d31');trimshoes(p)
    # 內搭：先做完整的身體，外套是外面一層
    p.tpatch(0,360,1.005,HEM+.01,.012,CR,'cloth',44,10,loop=True,off=.012);i=p.g.parts()[-1];p.tpatch(-70,70,HEM+.03,HEM-.012,.016,shade(CR,-.05),'cloth',20,3,off=.014,skin=('hips',),ev=.2);rings(p,lambda z:v3(0,.004*p.k,p.Z(z)),[(.97,.1,CR),(1.0,.088,CR),(1.02,.072,CR),(1.05,.062,shade(CR,-.05))],20,skin=('chest',));p.collar(shade(CR,-.05),'round');I=bvh(i)
    st=lay(p,I,CROSS,.046,.008,'#1f2024',n=46,up=.002)
    x=p.top(BK,sl=.96,hem=HEM,th=1.4,off=.006);cuffs(p,shade(BK,-.05),.93,1.07,.053,.044)
    a,v=27,10;A=lambda q:a+v*max(0,1-q*2.2)+3*q;y=p.tpatch(lambda q:A(q),lambda q:360-A(q),1.0,HEM,.019,BK,'cloth',46,10,off=.03)
    # 拿掉上衣在前面開口處的那片，露出內搭
    def front(c):
        an=abs(math.degrees(atan2(c[0],-(c[1]/k-.0)*1.25*k)));return an<A(np.clip((1.0-p.zi(c[2]))/(1.0-HEM),0,1))+(34 if p.zi(c[2])>.995 else 5) and c[1]<.01*k and c[2]<p.Z(1.05) and abs(c[0])<.105*k
    V=x.V;x.F=[f for f in x.F if not front(V[list(f)].mean(0))];T=bvh(x,y)
    p.tpatch(lambda q:A(q)+2,lambda q:358-A(q),HEM+.032,HEM-.02,.02,shade(BK,-.05),'cloth',46,3,off=.03,skin=('hips',),ev=.2)
    for sd in(1,-1):
        p.tpath([(sd*(A(q)+.6),lerp(.995,HEM-.01,q)) for q in(0,.15,.3,.45,.7,1)],.0068,'#aeb2b8','metal',n=6,off=.05)
        lay(p,T,[(sd*44,.72),(sd*52,.665),(sd*58,.61)],.02,.007,shade(BK,-.08),n=8,up=.001,skin=('spine','hips'))
    # 帽子：領口兩邊往後堆
    HB,HV,HF=[],[],[];nu,nv=44,14
    for i_ in range(nu+1):
        an=lerp(27,333,i_/nu);e=math.exp(-((an-180)/62)**2);end=min(1,min(i_,nu-i_)/5)**.6;q,n_=p.tf(an,1.0);c=v3(p.tp(an,lerp(.985,1.035,min(1,min(i_,nu-i_)/8)),.012));w=(.026+.05*e)*end+.004;up=(.026+.016*e)*end+.004;dn=(.03+.15*e*(1-.25*abs(an-180)/180))*end+.004;h_=unit(v3(n_[0],n_[1],0))
        for j in range(nv):
            b=TAU*j/nv;sb=sin(b);cb=cos(b);HV.append(c+(h_*(w*(cb*(1 if sb>=0 else (1-.35*sb*sb))+.55))+v3(0,0,up*sb if sb>=0 else dn*sb))*k)
    HF=[(i*nv+j,(i+1)*nv+j,(i+1)*nv+(j+1)%nv,i*nv+(j+1)%nv) for i in range(nu) for j in range(nv)]+[tuple(range(nv)),tuple(nu*nv+j for j in range(nv))[::-1]]
    y=Part(HV,HF,BK,'cloth',crease=75);cc=y.V.mean(0);f=HF[nu//2*nv];vv=y.V
    if np.dot(np.cross(vv[f[1]]-vv[f[0]],vv[f[2]]-vv[f[0]]),v3(0,1,0))<0:y.F=[g_[::-1] for g_ in y.F]
    p.put(y,'chest');c=p.tp(180,1.045,.05);p.put(ball(1,shade(BK,-.1),'cloth',18).sc((.075*k,.032*k,.016*k)).at(c[0],c[1],c[2]+.03*k),'chest')
    # 胸口小圖案：自創的鯨魚尾巴
    W='#f2f1ec';g=G(*[prism([(0,-.006),(sd*.014,.001),(sd*.03,.004),(sd*.036,.013),(sd*.022,.014),(sd*.008,.011),(0,.005)][::sd],.005,.001,W,'cloth') for sd in(1,-1)],prism([(-.005,0),(-.009,-.02),(.009,-.02),(.005,0)],.005,.001,W,'cloth'),tube([(-.03,-.024,.002),(-.015,-.019,.002),(0,-.025,.002),(.015,-.019,.002),(.03,-.024,.002)],.0028,6,W,'cloth',sm=3))
    for q in g.parts():q.keep=1
    stick(p,T,g.sc(1.15),52,.865,.002)
    Ts=bvh(i,st);stick(p,Ts,buckle('#c4c8ce',.062,.05),21,.902,.001)
    p.arms();myface(p,'#2c2320',1.0,-.1,1.04,.36,'#33251f',1.0,.9);h=Hair(p,'#211c1b',5)
    if far:return h.far([(0,10),(46,12),(60,8),(84,9),(98,2),(112,-20),(180,-27)],0.036,lambda a,e:.45*max(0,(e-20)/70),3,0)
    # 瀏海放下的蓬鬆短髮，側邊剪短
    h.cap([(0,30),(38,26),(58,16),(72,8),(84,10),(98,6),(112,-10),(150,-16),(180,-18)],.018,lambda a,e:1.3*max(0,min(1,(e-14)/30)))
    for i in range(11):a=100+i*16;h.lock(180+(a-180)*.5,62,a,-24+h.j(6)+(14 if i in(0,10) else 0),.07,.016,.014,.012,.0,bend=h.j(.05))
    for i in range(12):a=70+i*20;h.lock(a*.9+18,80,a+h.j(5),2+h.j(5)+(10 if abs(a-180)>75 else 0),.085,.022,.026,.02,.006,bend=h.j(.08))
    for sd in(1,-1):
        for a,e in((58,10),(70,6),(82,11)):h.lock(sd*a*.6,58,sd*a,e,.05,.016,.018,.014,.002)
    for a,e,w in((-46,13,.055),(-33,9,.055),(-20,12,.058),(-7,8,.056),(7,11,.058),(20,8,.056),(33,12,.055),(46,11,.055)):h.lock(a*.5+4,66,a,e,w,.021,.022,.024,.006,bend=.07+h.j(.04))
    for i in range(7):a=-84+i*28;h.lock(a*.6,88,a+6,36+h.j(4),.09,.02,.034,.014,-.004,bend=.05)
    return p.done()
# ---------------------------------------------------------------- 3 橘色 POLO
@M('mrt_polo','橘色 POLO','玩家')
def polo(far=False):
    p=Q('#f0c6a8',k=1.0,hd=.92,w=1.0,L='down',R='down',cheek=.0);H=p.H;k=p.k;OR='#ee5b22';BK='#26272b'
    PT=BK;p.pants(PT,th=1.1,flare=.14);p.shoes('#2f3035','kick','#eceae4',trim='#eceae4',acc='#26272b');trimshoes(p)
    RD,WH='#cf2f2b','#f0eee8'
    for sd,g in((1,'L'),(-1,'R')):rings(p,lambda t:p.legpt(sd,t),[(.512,.07,RD),(.515,.0765,RD),(.545,.077,RD),(.547,.077,WH),(.588,.0765,WH),(.59,.0765,RD),(.617,.076,RD),(.62,.069,RD)],18,skin=('lowerLeg.'+g,))
    x=p.top(OR,sl=.93,hem=.55,th=1.2,off=.016);T=bvh(x);p.arms()
    for g in 'LR':rings(p,lambda t:p.arm(g,t),[(.895,.043,BK),(.91,.0495,BK),(.938,.0495,BK),(.94,.05,OR),(.954,.05,OR),(.956,.049,BK),(.992,.047,BK),(.994,.0475,OR),(1.008,.047,OR),(1.01,.046,BK),(1.045,.044,BK),(1.05,.037,BK)],16,skin=('lowerArm.'+g,))
    # 內搭白 T 露在領口
    def vn(u,v):
        z=lerp(1.035,.897,v);a=lerp(-1,1,u)*np.interp(z,[.897,.945,1.0,1.03],[2.5,8,9,10]);q,nn=p.tf(a,z);return tuple(q+nn*(max(hit(p,T,a,min(z,.995)),hit(p,T,a,z))+.004)*k)
    p.put(sheet(vn,10,8,.005*k,'#f4f2ec','cloth'),'chest');p.collar('#f4f2ec','round')
    # 前襟（兩片，上面敞開）和鈕釦
    for sd in(1,-1):lay(p,T,[(sd*11.5,.958),(sd*8.5,.935),(sd*4.2,.9),(sd*3.6,.855)],.03,.011,BK,n=14,up=.003,skin=('chest',))
    lay(p,T,[(0,.905),(0,.82)],.046,.011,BK,n=8,up=.005,skin=('chest',))
    T1=bvh(*p.g.parts()[-3:]);[stick(p,T1,cyl(.0065,.005,n=10,col='#4a4b50',mat='gloss'),0,z,.001) for z in(.885,.845)]
    # 領子：黑色翻領，邊緣橘黑滾邊
    def cf(u,v,sd,o=0):
        a=math.radians(lerp(10,182,u));R=lerp(.063,.102+.03*math.exp(-((u-.05)/.16)**2),v)+.007*sin(pi*v)+o;z=lerp(1.064,1.004-.045*math.exp(-((u-.06)/.16)**2),v)-.02*math.exp(-(u/.2)**2);return(sd*sin(a)*R*k,(-cos(a)*R*(1+.12*v)+.006)*k,p.Z(z))
    for sd in(1,-1):
        p.put(sheet(lambda u,v:cf(u,v,sd),22,6,.011*k,BK,'cloth'),'chest');p.put(tube([cf(u,.9,sd,.0075) for u in np.linspace(.02,1,24)],.0032*k,5,OR,'cloth',sm=1),'chest')
    # 肩線滾邊：從領子到袖子上緣
    for g,sd in(('L',1),('R',-1)):
        P0=[]
        for s_ in np.linspace(0,1,12):
            q=v3(sd*lerp(.07,.15,s_)*k,.006*k,p.Z(1.2));r=T[0].ray_cast(_Ve(q),_Ve((0,0,-1)),.6)
            if r[0] is not None:P0.append(v3(*r[0])+v3(*r[1])*.002)
        for o,c,r in((-.0065,BK,.0052),(.0065,OR,.0),(.005,BK,.0045)):
            if r:p.put(tube([q+v3(0,o,.0015) for q in P0],r*k,6,c,'cloth',sm=1,flat=.7),'chest','shoulder.'+g,'upperArm.'+g)
    stick(p,T,box(.075,.082,.007,.004,shade(OR,-.035),'cloth'),52,.835,.002);stick(p,T,box(.078,.014,.009,.004,shade(OR,-.08),'cloth'),52,.872,.003)
    lay(p,bvh(x,*p.g.parts()[-4:]),CROSS,.04,.009,'#1d1e21',n=46)
    myface(p,'#2a211e',1.08,0,1.02,.32,'#2f221c',1.06,.95);h=Hair(p,'#251f1d',8)
    if far:return h.far([(-180,-25),(-112,-18),(-98,2),(-84,9),(-64,14),(-40,16),(-13,22),(10,32),(28,40),(46,27),(60,17),(84,9),(98,2),(112,-18),(180,-25)],0.034,lambda a,e:.45*max(0,(e-20)/70),0,0)
    # 側分短髮：分線在左前方，大束往右梳，兩側推短
    h.cap([(-180,-17),(-150,-15),(-112,-9),(-98,4),(-84,8),(-72,8),(-58,18),(-36,28),(0,35),(28,40),(46,30),(60,16),(72,8),(84,8),(98,4),(112,-9),(150,-15),(180,-17)],.015,lambda a,e:1.5*max(0,min(1,(e-26)/30)))
    for i in range(10):a=104+i*17;h.lock(180+(a-180)*.5,58,a,-23+h.j(5)+(12 if i in(0,9) else 0),.07,.013,.01,.008,.0)
    for i in range(9):a=100+i*20;h.lock(180+(a-180)*.5,82,a,12+h.j(4),.09,.02,.022,.016,.002,bend=h.j(.05))
    for a,e,w in((-64,14,.06),(-52,15,.062),(-40,15,.064),(-27,18,.064),(-13,22,.06),(2,28,.055)):h.lock(27,50+(a+64)*.16,a,e,w,.024,.022,.034,.01,bend=-.1)
    for a in(-84,-72):h.lock(10,72,a,14,.08,.02,.022,.02,.002)
    for a,e in((46,27),(56,19),(68,12),(80,12)):h.lock(30,56+(a-46)*.4,a,e,.062,.018,.018,.018,.004)
    for a,e in((-95,40),(-60,44),(-25,50),(60,42),(95,40)):h.lock(24 if a<0 else 32,68,a,e,.09,.02,.034,.016,-.004)
    return p.done()
# ---------------------------------------------------------------- 4 淺藍丹寧
@M('mrt_denim','淺藍丹寧','玩家')
def denim(far=False):
    p=Q('#f8d6c0',k=.99,hd=.93,w=1.02,L='down',R='down',cheek=.03);H=p.H;k=p.k;DN='#a6c0d4';W='#f3f3f0';HEM=.555;lo=shade(DN,-.06)
    p.jean(DN,th=1.24,stitch='#dfe8ee',flare=.25,tide=False);p.shoes('#eeece6','kick','#f5f3ee',trim='#ffffff',acc='#8fa9bd');trimshoes(p)
    p.tpatch(0,360,1.005,HEM+.01,.012,W,'cloth',44,10,loop=True,off=.012);i=p.g.parts()[-1];p.collar(shade(W,-.05),'round')
    x=p.top(DN,sl=.95,hem=HEM,th=1.44,off=.006);cuffs(p,lo,.92,1.07,.055,.049);x.noise(.05,freq=16,seed=5)
    a,v=14,13;A=lambda q:a+v*max(0,1-q*2.1)+3*q;y=p.tpatch(lambda q:A(q),lambda q:360-A(q),1.0,HEM-.01,.018,DN,'cloth',46,10,off=.03);y.noise(.05,freq=16,seed=6)
    def front(c):
        an=abs(math.degrees(atan2(c[0],-c[1]*1.25)));return an<A(np.clip((1.0-p.zi(c[2]))/(1.0-HEM),0,1))+(34 if p.zi(c[2])>.995 else 5) and c[1]<.01*k and c[2]<p.Z(1.05) and abs(c[0])<.105*k
    V=x.V;x.F=[f for f in x.F if not front(V[list(f)].mean(0))];T=bvh(x,y)
    p.tpatch(lambda q:A(q)+1,lambda q:359-A(q),HEM+.03,HEM-.016,.021,lo,'cloth',46,3,off=.03,skin=('hips',),ev=.2)
    for sd in(1,-1):p.strip([(sd*(A(q)+1.5),lerp(.985,HEM-.01,q)) for q in(0,.15,.3,.45,.7,1)],.0085,.006,W,'cloth',off=.047,n=20,skin=('hips','spine','chest'));p.tpath([(sd*(A(q)-.6),lerp(.985,HEM-.01,q)) for q in(0,.15,.3,.45,.7,1)],.0052,'#dfe3e6','plastic',n=6,off=.046)
    # 胸前口袋
    for sd in(1,-1):
        stick(p,T,box(.085,.09,.01,.006,shade(DN,-.02),'cloth'),sd*43,.815,.003);stick(p,T,box(.092,.03,.011,.006,lo,'cloth'),sd*43,.855,.01);stick(p,T,cyl(.006,.005,n=10,col='#c9ced2',mat='metal'),sd*43,.85,.021)
        lay(p,T,[(sd*40,.7),(sd*48,.655),(sd*54,.61)],.022,.007,lo,n=8,up=.001,skin=('spine','hips'))
    # 翻領
    def cf(u,v,sd):
        a_=math.radians(lerp(13,182,u));R=lerp(.072,.128+.016*math.exp(-((u-.08)/.16)**2),v)+.01*sin(pi*v);z=lerp(1.062,.998-.05*math.exp(-((u-.08)/.17)**2),v)-.022*math.exp(-(u/.2)**2);return(sd*sin(a_)*R*k,(-cos(a_)*R*(1+.06*v)+.004)*k,p.Z(z))
    for sd in(1,-1):p.put(sheet(lambda u,v:cf(u,v,sd),22,7,.013*k,DN,'cloth'),'chest');p.put(tube([cf(u,.9,sd) for u in np.linspace(.03,1,20)],.0021*k,4,'#dfe8ee','cloth',sm=1).at(0,0,.0075*k),'chest')
    # 肩膀到袖子：一寬一細兩條白線（不是三條平行）
    for g,sd in(('L',1),('R',-1)):
        for o,w in((-.008,.021),(.0225,.0075)):
            def sf(u,v):
                t=lerp(-.05,.9,u);c=p.arm(g,max(0,t));d=unit(p.arm(g,min(1,max(0,t)+.06))-p.arm(g,max(0,max(0,t)-.06)))
                up=unit(v3(sd*.75,0,1) if t<.16 else v3(sd,0,lerp(.9,.1,min(1,(t-.16)/.2))));up=unit(up-d*np.dot(up,d)*(1 if t>.1 else .3));s_=np.cross(up,d);s_=unit(s_)*(1 if s_[1]>0 else -1);c=c+(v3(-sd*.9,0,.15)*(-t)*2.2*.35*k if t<0 else 0)
                q=c+up*.2*k+s_*(o+(v-.5)*w)*k;r=T[0].ray_cast(_Ve(q),_Ve(-up),.3*k);return tuple((v3(*r[0]) if r[0] is not None else c+up*.06*k)+up*.0035*k)
            p.put(sheet(sf,34,2,.005*k,W,'cloth'),'shoulder.'+g,'upperArm.'+g,'lowerArm.'+g)
    b=lay(p,bvh(x,y,*p.g.parts()[-14:-4]),CROSS,.042,.009,'#222327',n=46,up=.004,env=11);onband(p,G(box(.05,.062,.014,.005,'#17181a','plastic'),box(.03,.014,.018,.003,'#3a3b40','plastic')),14,-.003)
    p.arms();myface(p,'#352a25',.95,-.2,1.08,.45,'#402d24',.96,.84);h=Hair(p,'#2b221f',12)
    if far:return h.far([(0,24),(40,24),(56,18),(78,10),(98,4),(112,-18),(180,-26)],0.04,lambda a,e:.45*max(0,(e-20)/70),3,0)
    # 微蓬的短瀏海：露出額頭，頂部有往上蓬的髮束
    h.cap([(0,38),(36,34),(56,20),(72,8),(84,10),(98,6),(112,-9),(150,-15),(180,-17)],.018,lambda a,e:1.5*max(0,min(1,(e-14)/30)))
    for i in range(10):a=104+i*17;h.lock(180+(a-180)*.5,58,a,-23+h.j(6)+(12 if i in(0,9) else 0),.068,.015,.012,.01,.002,bend=h.j(.06))
    for i in range(12):a=74+i*19.5;h.lock(180+(a-180)*.5,80,a+h.j(6),12+h.j(6),.078,.022,.026,.024,.018,bend=h.j(.14))
    for sd in(1,-1):
        for a,e in((54,20),(66,11),(78,12)):h.lock(sd*a*.6,60,sd*a,e,.052,.017,.02,.018,.006,bend=sd*.04)
    for i,a in enumerate((-42,-30,-18,-6,6,18,30,42)):h.lock(a*.5-5,70,a+(-4 if i%2 else 5),22+(i%3)*3,.056,.022,.024,.03,.016,bend=(-.13 if i%2 else .1))
    for i in range(11):a=i*33;h.lock(a+40,84,a+h.j(8),50+h.j(7),.07,.024,.036,.02,.022,bend=h.j(.2))
    return p.done()
# 中、遠距離專用的整塊頭髮（只有頭髮，打包時接到身體上）
for _n,_f in(('scarf',scarf),('hoodie',hoodie),('polo',polo),('denim',denim)):M('mrt_'+_n+'_far',_n+' 遠看頭髮','玩家')(lambda _f=_f:_f(True))
_FT26=face2d_on(globals())
