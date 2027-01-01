// 實景材質庫：玻璃牆後的金光、金框、車站金黃烤漆板、石材地板、空白燈箱、門……全部用 shader 畫，不載任何圖片。
//
// 【材質】 mat(name, opt?) → 共用、會快取的材質（同一組參數永遠回傳同一個，不要改它、不要 dispose）
//   玻璃與金色：goldGlass 玻璃牆後打金光（自發光）　goldDeep 前面是玻璃、後面隔 0.5 公尺才是有花紋的金色面（自發光，opt.motif 選花紋）
// 　　　　　　 　clearGlass 透明玻璃　goldFrame 金屬金框　goldCeil 金光格子天花（自發光）
//   車站：stationWall 金黃烤漆板　stationBand 藍色橫帶　stoneFloor 灰石材　stoneDark 深灰石材（動線帶）　stationCeil 灰色金屬條板　platformDoor 半高月台門
//   百貨：mallFloor 米色亮面石材　mallWall 米色石材牆
//   騎樓走廊：darkStone 深灰褐拋光石材（映出燈線）　bronzeSlat 亮金格柵細條　slatGlow 格柵縫的金光　creamCeil 奶油天花　lineLight 燈線　greyPanelCeil 灰金屬板天花　steelBeam 灰鋼樑　darkBronze 深古銅
// 　　　　　　 　whiteGloss 暖灰白亮板　whiteSign 暖白燈箱　goldWindow 金光櫥窗　screenGrad 抽象漸層螢幕　arcadeFloor 亮面地板　storeGlass 店面玻璃
//   3 號出口和地下：whiteGlossCool 冷灰白亮板　whiteSignCool 冷白燈箱　granite 近黑花崗石　blueSign 寶藍招牌　ledString 燈珠　champCeil 香檳色板天花　silverCeil 銀白亮面天花　sparkPanel 黑底亮點　goldGlossCeil 亮面金黃天花
// 　　　　　　 　whiteCeil 灰白天花　yellowPaint 金黃烤漆　shutter 鐵捲門　limeLight 黃綠燈帶　signPink、signRed、signCream 店招色帶　downlight 圓燈　rectLight 長方燈　band 單色燈箱（opt.bg、opt.fg）
//   舊名仍可用：arcadeCeil、metalCeil（motif 1 是香檳色）、shopWin、screen、beads、sparkle、glossYellow、limeBand
//   opt.plain = true　 天花不畫燈（燈是另外的模型時用）；creamCeil、greyPanelCeil、champCeil、goldGlossCeil 本來就不畫，要畫給 false
//
// 【模型】 kit(gltf.scene, opt?)　照 glb 裡的材質名稱換成這裡的材質。有 uv 用 uv（公尺），有頂點色就乘上去；縫、燈、橫條、燈珠已經是立體的，不再重複畫。
//   招牌、燈、螢幕的漸層照「每一塊相連的面」自己算 0～1，不看 uv。opt = { lamp, cool: true（白板、白燈箱全用冷色版）, carved: [其他不要畫縫的材質], flip: false（uv 的 v 沒有照 glTF 翻過時）, uv: false（不用 uv）}
//
// 【共用選項】
//   其他：adBlank 空白廣告燈箱（自發光）　doorGlass 門玻璃　doorMetal 金屬門　escSteel 手扶梯不鏽鋼
//   opt.motif = 0|1|2　只給 goldDeep：0 細直肋　1 彎曲枝條鐵花　2 錯落疊板
//   opt.tint = true　　材質再乘上頂點顏色（網格一定要有 color 屬性，例如 shell.js 的 Geo；沒有就不要開，會變黑）
//   opt.lamp = 'x'|'z'　地板倒映的天花燈管朝哪個方向（預設 'x'）
//   opt.double = true　雙面
//   opt.geoUV = true　 改用網格自己的 uv（單位仍是公尺），斜牆、弧形牆用
//
// 【貼圖座標】不用給 uv。花紋用「網格自己的座標」（含 InstancedMesh 的矩陣，不含 mesh/父層的位置）以公尺取樣：
//   直立面：水平方向是公尺、高度是 y；水平面（法線朝上或朝下）：x、z。所以牆多長都不會拉伸。
//   牆的腳底要在 y = 0，踢腳、燈光漸層、月台門的高度才會對。BoxGeometry 的原點在中間，要先 geometry.translate(0, h/2, 0)。
//   goldGlass、goldDeep 每 4 公尺是一層：0～3.4 是玻璃、3.4～4 是深灰樓板帶；要剛好填滿任意寬高就用 panel('goldGlassWall')、panel('goldDeepWall')。
//
// 【面板】 panel(kind, w, h, opt?) → Object3D，正面朝 +z、底邊中央是原點，單位公尺；貼牆時往前放 1～2 公分避免閃爍
//   goldGlassWall　玻璃牆（分格自動湊成整數）   goldDeepWall　玻璃後面有深度的金色花紋牆，opt = { motif: 0|1|2 }；是平的一片，深度用視差畫，不佔後面空間
//     adFrame　空白廣告燈箱   door　金屬門（寬 1.3 以上是雙開）   doorGlass　玻璃門
//   pattern　取代商標的自創花紋，opt = { bg, fg, size }　　goldSpill　金光灑在地上，w 寬、h 是往 +z 灑出去的距離，放在牆腳、地板上方 1.2 公分
//   幾何是每次新建（可以 dispose），材質是共用的（不可以 dispose）。
//
// 【色調】自發光的材質不吃燈光也不吃曝光（toneMapped = false），畫面上就是這裡寫的顏色。其他材質照 main.js 現在的燈光和 ACES 1.12 調。
import * as T from 'three';

const COMMON = /* glsl */`
varying vec3 vMP, vMN, vMW, vMWN; varying vec2 vMU, vME; varying float vMB;
float mHash(vec2 p) { p = mod(p, 289.); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.85); }
/* 間隔 per、寬 w 的線；遠到看不清楚時自動淡掉，不會閃 */
float mLine(float x, float per, float w) { float a = max(fwidth(x), 1e-5), d = abs(fract(x / per + .5) - .5) * per; return (1. - smoothstep(w * .5 - a * .5, w * .5 + a, d)) * min(1., w / a); }
#ifdef M_NOJ
/* 縫已經是模型上的凹槽：不再畫任何線；每塊板的深淺改用那一塊自己的亂數，才會和凹槽對齊 */
#define mJ 0.
#define mLine(x, per, w) 0.
#define mPick(x) vMB
#define mPickF(f) ((vME - .5) * sz)
#else
#define mJ 1.
#define mPick(x) (x)
#define mPickF(f) (f)
#endif
float mStep(float e, float x) { float a = max(fwidth(x), 1e-5); return smoothstep(e - a, e + a, x); }
vec2 mUV() {
  #ifdef M_GEOUV
    return vMU;
  #else
    vec3 n = normalize(vMN); if (abs(n.y) > .7) return vMP.xz; return vec2(dot(vMP.xz, normalize(vec2(n.z, -n.x))), vMP.y);
  #endif
}
/* 程式環境：頭上 3.2 公尺有一排排燈管的天花。b 是模糊程度 */
vec3 mEnv(vec3 R, float b) {
  float u = max(abs(R.y), .07), t = 3.2 / u; vec2 q = vMW.xz + R.xz * t;
  #ifdef M_LAMPZ
    q = q.yx;
  #endif
  float s = b * (.5 + t * .12), d = abs(fract(q.y * .25) - .5) * 4., e = abs(fract(q.x * .25) - .5) * 4.;
  float lamp = (1. - smoothstep(.1 - .1 * min(1., s), .14 + s, d)) * (1. - smoothstep(1.5 - s, 1.56 + s, e)) / (1. + 2.2 * s);
  return vec3(1., .95, .84) * lamp * smoothstep(.05, .3, u);
}
/* 隨視角滑過的柔和高光，0～1；ph 是錯開的相位 */
float mSweep(vec3 V, vec3 tx, float ph) { float s = .5 + .5 * sin(ph - dot(V, tx) * 5. + V.y * 1.6); s *= s; return s * s; }
/* 花紋細到看不清楚時淡出（per 是花紋間距） */
float mFade(float x, float per) { return 1. - smoothstep(.18, .5, fwidth(x) / per); }
vec3 mTan(vec3 N) { return normalize(cross(vec3(0., 1., 0.), N) + vec3(1e-5, 0., 0.)); }
`;
const V_HEAD = 'varying vec3 vMP, vMN, vMW, vMWN; varying vec2 vMU, vME; varying float vMB;\n#ifdef M_KIT\n attribute vec3 m01;\n#endif\n';
const V_BODY = /* glsl */`
{ vec4 q = vec4(transformed, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
  #endif
  vMP = q.xyz; vMN = n; vMW = (modelMatrix * q).xyz; vMWN = mat3(modelMatrix) * n; vMU = uv; vME = uv;
  #ifdef M_KIT
    vMU.y = 1. - uv.y; vME = m01.xy; vMB = m01.z;
  #endif
}
`;
/* 每種材質一段：可以用 p（公尺座標）、N、V（世界座標）、R（反射方向）、F（菲涅耳 0～1）；要寫出 c（顏色，線性），可寫 add（加上去的反光）、alpha */
const HEAD = 'vec2 p = mUV(); vec3 N = normalize(vMWN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vMW), R = reflect(-V, N); float F = pow(1. - clamp(dot(N, V), 0., 1.), 4.), alpha = 1.; vec3 c = vec3(1.), add = vec3(0.);\n';
const hex = h => { const c = new T.Color(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(5)).join(',')})`; };

/* 金光：y 是 0～1 的高度，x 是公尺。下緣最亮、往上變深、上緣再亮一點（照裙樓夜景） */
const GOLD_RAMP = `
vec3 mGold(float k) { k = clamp(k, 0., 1.); vec3 a = mix(${hex('#8a5a17')}, ${hex('#d79c34')}, smoothstep(0., .45, k)); a = mix(a, ${hex('#f3cf74')}, smoothstep(.35, .78, k)); return mix(a, ${hex('#fdeeb6')}, smoothstep(.7, 1., k)); }
`;
const DEF = {
  goldGlass: { lit: false, pre: GOLD_RAMP, code: `
    float st = p.y / 4., y = fract(st) * 4., g = y / 3.4, px = p.x;
    /* 背後的牆退到玻璃後面 0.55 公尺，走動時會和直框錯開 */
    vec3 tx = mTan(N); float nv = max(dot(N, V), .22); vec2 off = -vec2(dot(V, tx), V.y) / nv * .55; off = clamp(off, vec2(-1.6), vec2(1.6));
    float bx = px + off.x, by = clamp(g + off.y / 3.4, 0., 1.);
    float scal = .5 + .5 * cos(bx * 6.28318 / 2.);                                         /* 每 2 公尺一盞往上打的燈 */
    float k = .47 + .46 * exp(-by * 2.9) * (.72 + .28 * scal) + .22 * exp(-(1. - by) * 5.) + .05 * scal * (1. - by);
    float rb = cos(bx * 6.28318 / .125), rf = mFade(bx, .125); k += .035 * rb * rf + .15 * mSweep(V, tx, bx * .5 + by * .8 + .5 * rb * rf);                                            /* 背後細直肋和滑過的高光 */
    k += .05 * (mHash(vec2(floor(px + .5), floor(st))) - .5);                              /* 每片玻璃深淺略不同 */
    k = min(k + .10 * exp(-g * 26.), .98);
    c = mGold(k); c *= 1. - .22 * smoothstep(.34, .5, abs(fract(px + .5) - .5));
    /* 玻璃表面：斜斜一道淡淡的反光 */
    float sh = px * .55 + p.y * .32 - dot(V, tx) * 1.3; c = mix(c, vec3(.96, .78, .36), .14 * smoothstep(.55, 1., .5 + .5 * sin(sh)) + .18 * F);
    c = mix(c, ${hex('#4a3a20')}, .88 * mLine(px - .5, 1., .055)); c = mix(c, ${hex('#6b5228')}, .7 * mLine(p.y - 2.55, 4., .035));
    float a = max(fwidth(p.y), 1e-5), slab = max(smoothstep(3.4 - a, 3.4 + a, y), (1. - smoothstep(0., a * 1.5, y)) * step(1., st + .001)); /* 樓層交界用 p.y 的導數，避免跳號處出現鋸齒 */ c = mix(c, ${hex('#35322d')} * (1. + .5 * smoothstep(3.4, 4., y)), slab); c = mix(c, ${hex('#201e1b')}, slab * mLine(px - .5, 1., .02));` },
  goldDeep: { lit: false, pre: GOLD_RAMP, code: `
    float st = p.y / 4., y = fract(st) * 4., fl = floor(st), a1 = max(fwidth(p.y), 1e-5); vec3 tx = mTan(N);
    /* 視線穿過玻璃，打到 0.5 公尺後的金色面；低於地面或高過頂的部分是凹槽的亮面底板和頂板，照出倒影 */
    float nv = max(dot(N, V), .2); vec2 off = -vec2(dot(V, tx), V.y) / nv * .5; vec2 b = vec2(p.x, y) + clamp(off, vec2(-2.2), vec2(2.2));
    float lowd = -b.y, topd = b.y - 3.4, out1 = smoothstep(-a1, a1, max(lowd, topd)); b.y = b.y < 0. ? -b.y : b.y > 3.4 ? 6.8 - b.y : b.y; float h = clamp(b.y / 3.4, 0., 1.);
    float k = .30 + .34 * exp(-h * 3.4) + .22 * exp(-(1. - h) * 4.2), line = 0., glow = 0., ph = b.x * .55 + b.y * .22;
    #if M_MOTIF == 1
      /* 彎曲枝條：兩層互相交錯的弧線，加幾道細橫線 */
      k += .10; for (int i = 0; i < 2; i++) { float q = float(i), w = .62 + .16 * q, u = b.x / w + q * .37, id = floor(u), r = mHash(vec2(id, q + fl * 7.)); float c0 = (fract(u) - .5) * w, x = c0 - .13 * sin(b.y * (1.5 + r) + r * 6.3 + q * 2.) - .07 * sin(b.y * 3.1 + r * 11.), a = max(fwidth(b.x), 1e-4) + a1 * .25, t = .011 + .004 * r; 
        line = max(line, (1. - smoothstep(t, t + a * 1.2, abs(x))) * min(1., 2. * t / a)); glow = max(glow, (1. - smoothstep(t, t + .012 + a, abs(x + .012))) * min(1., .03 / a)); }
      line = max(line, .8 * max(mLine(b.y - .85, 40., .014), max(mLine(b.y - 1.02, 40., .010), mLine(b.y - 2.35, 40., .014))));
      k += .05 * (mHash(vec2(floor(b.x / .9), fl + 5.)) - .5);
    #elif M_MOTIF == 2
      /* 錯落疊板：每塊高低和傾斜不同，縫裡透光 */
      float cx = floor(b.x / .42), r0 = mHash(vec2(cx, fl + 2.)), hh = .62 + .5 * r0, v = b.y / hh + r0 * 3.7, cy = floor(v), r = mHash(vec2(cx, cy + 9.)); vec2 e = vec2((.5 - abs(fract(b.x / .42) - .5)) * .42, (.5 - abs(fract(v) - .5)) * hh); float d = min(e.x, e.y), a = max(fwidth(b.x), a1) * .8 + 1e-4, fd = 1. - smoothstep(.08, .22, a);
      k = mix(k, k * (.72 + .46 * r) + .05, fd); glow = (1. - smoothstep(.006, .014 + a, d)) * min(1., .03 / a) * (.55 + .45 * exp(-h * 2.)); k -= .10 * fd * (1. - smoothstep(.012, .07 + a, d)); ph += r * 2.4 * fd;
    #else
      /* 細直肋：圓弧截面，左右兩側受光不同；每 1.5 公尺一道平的金線 */
      float u = b.x * 6.28318 / .11, fd = mFade(b.x, .11), m = mLine(b.x, 1.5, .05); k += fd * .055 * cos(u) + .05 * m; ph += fd * sin(u) * .7 * (1. - m);
    #endif
    float s = mSweep(V, tx, ph); k += .30 * s; k *= 1. - .30 * out1; k = min(k, .97); c = mGold(k);
    c = mix(c, ${hex('#4b3212')}, line * .76); c = mix(c, ${hex('#ffeeb8')}, glow * (1. - line) * (.30 + .45 * s));
    c = mix(c, ${hex('#fff0c0')}, .75 * (1. - smoothstep(0., .035 + a1, min(abs(lowd), abs(topd)))));                     /* 凹槽上下的燈條 */
    float mu = abs(fract(b.x + .5 - off.x * .35) - .5); c *= 1. - .30 * (1. - smoothstep(.02, .16, mu));                     /* 直框落在後面的柔影，和直框錯開 */
    /* 前面的玻璃：天花燈的倒影、斜向反光（帶一點玻璃的綠） */
    float sh = smoothstep(.72, 1., .5 + .5 * sin(p.x * .8 + y * .5 - dot(V, tx) * 3.2)); vec3 ev = mEnv(vec3(R.x, abs(R.y) + .22, R.z), .35);
    c = mix(c, vec3(.70, .80, .58), min(.4, .10 * sh + .34 * F)); c = mix(c, vec3(.98, .96, .84), .34 * ev.x);
    float fr = mLine(p.x, 1., .05), fh = fract(p.x + .5) - .5; c = mix(c, mix(${hex('#3d2c12')}, ${hex('#e9c069')}, .25 + .6 * mSweep(V, tx, y * .7 + fh * 30.)), fr);
    float slab = max(smoothstep(3.4 - a1, 3.4 + a1, y), (1. - smoothstep(0., a1 * 1.5, y)) * step(1., st + .001)); c = mix(c, ${hex('#35322d')}, slab);` },
  goldCeil: { lit: false, pre: GOLD_RAMP, code: `
    /* 2 號出口的方格天花：1.2 公尺一格，格子裡打金光 */
    vec2 q = abs(fract(p / 1.2) - .5) * 2.; float m = max(q.x, q.y), r = length(q * vec2(.9, .9)); vec2 f = fract(p / 1.2) - .5;
    float k = .86 - .62 * smoothstep(.0, 1.05, r); c = mGold(k); float a = max(fwidth(m), 1e-4); c *= 1. + .10 * (abs(f.x) > abs(f.y) ? sign(f.x) : sign(f.y) * .5) * smoothstep(.52 - a, .52 + a, m);
    c = mix(c, ${hex('#8a5f1e')}, .55 * (1. - smoothstep(.012, .012 + a, abs(m - .53))) * min(1., .03 / a)); c = mix(c, ${hex('#fff3c8')}, .9 * (1. - smoothstep(.09, .13 + a, r)) * min(1., .2 / a)); c = mix(c, ${hex('#a58a55')}, smoothstep(.80 - a, .80 + a, m)); c = mix(c, ${hex('#7f6a41')}, smoothstep(.97 - a, .97 + a, m) * .6);` },
  adBlank: { lit: false, code: `c = ${hex('#eeece2')}; 
    #if defined(M_GEOUV) || defined(M_KIT)
      vec2 e = min(vME, 1. - vME); c *= .80 + .20 * smoothstep(0., .16, e.x) * smoothstep(0., .16, e.y); c *= .97 + .03 * vME.y;
    #endif
    c = mix(c, vec3(1.), .25 * F);` },
  stationWall: { code: `
    /* 1.2 公尺寬、約 1.05 公尺高的金黃烤漆板，細灰縫，深灰踢腳 */
    float y = p.y - .15; vec2 id = vec2(floor(p.x / 1.2), floor(y / 1.05)); c = ${hex('#cb9c1a')} * (.965 + .07 * mHash(id));
    c *= .84 + .22 * smoothstep(.2, 3., p.y); float j = max(mLine(p.x, 1.2, .014), mLine(y, 1.05, .014)); c = mix(c, ${hex('#9c958a')}, j * .8);
    float ft = 1. - mStep(.15, p.y); c = mix(c, ${hex('#3b3a38')}, ft);
    add = (mEnv(vec3(R.x, abs(R.y) + .25, R.z), .5) * vec3(1., .88, .60) * .20 + vec3(1., .86, .56) * (.05 * smoothstep(1.6, 2.9, p.y) + .015 + .28 * F)) * (1. - ft) * (1. - j);` },
  stationBand: { code: `c = ${hex('#1c4d9c')} * (1. - .35 * mLine(p.x, 2.4, .012)); add = vec3(.8, .9, 1.) * (.012 + .22 * F) + mEnv(vec3(R.x, abs(R.y) + .25, R.z), .5) * .08;` },
  stoneFloor: { floor: 1, code: `
    /* 0.4 公尺見方的灰石材，每塊深淺略不同 */
    vec2 id = floor(p / .4); c = ${hex('#8e8f8b')} * (.93 + .12 * mHash(id)); float j = max(mLine(p.x, .4, .010), mLine(p.y, .4, .010)); c = mix(c, ${hex('#5d5d59')}, j * .75);
    add = mEnv(R, .9) * (.10 + .45 * F) + vec3(.9, .8, .6) * .10 * F;` },
  stoneDark: { floor: 1, code: `
    vec2 id = floor(p / .4); c = ${hex('#4a4c4d')} * (.94 + .12 * mHash(id)); float j = max(mLine(p.x, .4, .010), mLine(p.y, .4, .010)); c = mix(c, ${hex('#36373a')}, j * .75);
    add = mEnv(R, .8) * (.10 + .45 * F) + vec3(.9, .8, .6) * .08 * F;` },
  mallFloor: { floor: 1, code: `
    /* 0.8 公尺見方的米色亮面石材 */
    vec2 id = floor(p / .8); float h = mHash(id); vec2 w = p * 2.1 + h * 17.; float v = sin(w.x + 1.7 * sin(w.y * .8 + h * 6.)) * sin(w.y * 1.3 + 1.2 * sin(w.x * .7));
    c = ${hex('#b6976a')} * (.965 + .06 * h + .035 * v); float j = max(mLine(p.x, .8, .008), mLine(p.y, .8, .008)); c = mix(c, ${hex('#846a46')}, j * .7);
    add = mEnv(R, .28) * vec3(1., .88, .66) * (.30 + .7 * F) + vec3(1., .78, .46) * (.015 + .05 * smoothstep(.3, 1., .5 + .5 * sin(dot(vMW.xz, vec2(.5, .8)) + R.x * 3. + v * .5)) + .26 * F);` },
  mallWall: { code: `
    /* 米色石材牆：1.2 × 0.6 公尺，往上漸亮（天花凹槽的暖光） */
    vec2 id = vec2(floor(p.x / 1.2), floor(p.y / .6)); c = ${hex('#b89b70')} * (.96 + .07 * mHash(id)); c *= mix(vec3(.88, .86, .84), vec3(1.10, 1.05, .96), smoothstep(.3, 3.2, p.y));
    c = mix(c, ${hex('#75603f')}, max(mLine(p.x, 1.2, .010), mLine(p.y, .6, .010)) * .7 * mJ); add = vec3(1., .85, .6) * (.01 + .14 * F);` },
  stationCeil: { code: `c = ${hex('#85827a')}; c = mix(c, ${hex('#35332e')}, mLine(p.y, .3, .022) * .9); add = vec3(1., .86, .5) * .18 * F;` },
  goldFrame: { code: `c = ${hex('#a87424')}; float q = p.x + p.y, hl = sin(q * 6.28318 / .018) * mFade(q, .018), s = mSweep(V, mTan(N), q * .9 + .25 * hl); c *= 1. + .07 * hl; add = ${hex('#ffdc8c')} * (.02 + .42 * s + .35 * F);` },
  doorMetal: { code: `c = ${hex('#82868a')} * (.90 + .16 * smoothstep(0., 2.2, p.y)); float s = .5 + .5 * sin(p.x * 2.3 + p.y * .9 + R.x * 2.4 + .5); s *= s; add = vec3(.95, .97, 1.) * (.01 + .10 * s + .25 * F);` },
  escSteel: { code: `c = ${hex('#7d8082')}; float s = .5 + .5 * sin(R.y * 4.2 + p.y * 2. + R.x * 1.6 + .4); s *= s; add = vec3(1., .97, .9) * (.01 + .30 * s * s + .3 * F) + mEnv(vec3(R.x, abs(R.y) + .1, R.z), .6) * .15;` },
  platformDoor: { code: `
    /* 半高月台門：下半銀色金屬、中間深色玻璃、頂端藍色扶手；1.5 公尺高，每 1.2 公尺一片 */
    float x = abs(fract(p.x / 1.2) - .5) * 1.2, y = p.y; float gl = mStep(.52, y) * (1. - mStep(1.36, y)) * (1. - mStep(.535, x));
    c = mix(${hex('#8d9194')}, ${hex('#39444c')}, gl); c = mix(c, ${hex('#1f5cae')}, mStep(1.42, y) * (1. - mStep(1.52, y))); c = mix(c, ${hex('#6d7072')}, mLine(p.x, 1.2, .012) * (1. - gl)); c *= mix(1., .8, 1. - mStep(.1, y));
    float s = .5 + .5 * sin(p.x * 1.1 + p.y * 1.5 + R.x * 2.); add = vec3(.9, .96, 1.) * (gl * .10 * s * s + .02 + .22 * F);` },
  clearGlass: { glass: 1, code: `
    float s = smoothstep(.55, 1., .5 + .5 * sin(p.x * .9 + p.y * .55 + R.x * 2.2)); c = vec3(0.); add = mix(vec3(.60, .70, .74), vec3(.95, .93, .86), s) * .8; alpha = .09 + .13 * s + .45 * F;` },
  doorGlass: { glass: 1, code: `
    float s = smoothstep(.5, 1., .5 + .5 * sin(p.x * 1.3 + p.y * .7 + R.x * 2.2)); c = ${hex('#2a3236')}; add = vec3(1., .84, .55) * .16 * exp(-p.y * .9) + vec3(.85, .92, .96) * (.13 * s + .4 * F); alpha = .58 + .3 * F;` },
  arcadeFloor: { floor: 1, code: `
    vec2 id = floor(p / .9); float h = mHash(id); c = ${hex('#7a7063')} * (.94 + .12 * h); float j = max(mLine(p.x, .9, .008), mLine(p.y, .9, .008)); c = mix(c, ${hex('#4b443b')}, j * .8);
    add = mEnv(R, .45) * vec3(1., .84, .55) * (.26 + .8 * F) + ${hex('#d9a050')} * (.03 + .30 * F);` },
  grille: { lit: false, code: `
    /* 橫向木色細條，縫裡透金光；p.y 是高度，越上面越亮 */
    float per = .1, v = p.y / per, a = fwidth(v), k = abs(fract(v) - .5) * 2., slat = smoothstep(.40 - a, .40 + a, k); slat = mix(slat, .58, smoothstep(.35, 1., a)); float t = smoothstep(3.3, 4.5, p.y), g = .5 + .5 * sin(vMP.z * 1.15 + 1.3 * sin(vMP.z * .37));
    vec3 glow = mix(${hex('#c67f2b')}, ${hex('#ffe09a')}, .25 + .45 * t + .28 * g), wood = ${hex('#553a20')} * (.75 + .5 * t + .35 * smoothstep(.5, 1., fract(v))); c = mix(glow, wood, slat); c = mix(c, ${hex('#3a2714')}, .55 * mLine(vMP.z, 1.8, .03));` },
  storeGlass: { lit: false, code: `
    /* 店面玻璃：裡面是暖色的店，後牆和直立燈片退後 1.2 公尺，表面有對面燈光的倒影 */
    vec3 tx = mTan(N); float nv = max(dot(N, V), .25); vec2 o = clamp(-vec2(dot(V, tx), V.y) / nv * 1.2, vec2(-3.), vec2(3.)); vec2 b = p + o; float y = clamp(b.y / 3.2, 0., 1.);
    c = mix(${hex('#3a2f26')}, ${hex('#a98a5c')}, smoothstep(.1, 1., y)); float u = abs(fract(b.x / 2.1) - .5) * 2.1, a = max(fwidth(b.x), 1e-4); c = mix(c, ${hex('#f4e6c6')}, (1. - smoothstep(.26, .30 + a, u)) * smoothstep(.16, .2, y) * .85); c += ${hex('#ffdf9f')} * .22 * exp(-u * 2.2) * y;
    float s = .5 + .5 * sin(p.x * .7 + p.y * .5 - dot(V, tx) * 3.); c = mix(c, ${hex('#56565a')}, .30 * s * s + .5 * F); c = mix(c, ${hex('#e9e4d6')}, .30 * exp(-pow((p.y + V.y * .8 - 1.9) * 3.2, 2.)) * (.4 + .6 * s));
    c = mix(c, ${hex('#c9bb9d')}, mLine(p.x, 1.45, .05)); c = mix(c, ${hex('#2a2622')}, 1. - mStep(.10, p.y)); c = mix(c, ${hex('#b7a98a')}, mLine(p.y - 2.5, 40., .06));` },
  whiteWall: { lit: false, code: `c = mix(${hex('#a5a39f')}, ${hex('#d6d4cf')}, smoothstep(0., 3.6, p.y)) * (.985 + .03 * mHash(floor(p / vec2(1.2, 1.4)))); c = mix(c, vec3(1., .99, .97), .10 * mSweep(V, mTan(N), p.x * .5) + .25 * F); c = mix(c, ${hex('#8d8b87')}, max(mLine(p.x, 1.2, .012), mLine(p.y, 1.4, .012)) * .7); c = mix(c, ${hex('#3b3a38')}, 1. - mStep(.15, p.y));` },
  blackSteel: { code: `c = ${hex('#3a3a38')} * (.9 + .2 * smoothstep(0., 2.2, p.y)); add = vec3(.9, .92, .95) * (.01 + .05 * mSweep(V, mTan(N), p.x) + .2 * F);` },
  band: { lit: false, uniforms: 1, code: `c = mBg * (.88 + .14 * sin(vME.y * 3.14159)); float a = max(fwidth(vME.y), 1e-4); c = mix(c, mFg, (1. - smoothstep(.09, .09 + a, abs(vME.y - .24)))); c = mix(c, vec3(1.), .18 * F);` },
  pattern: { lit: false, uniforms: 1, code: `
    /* 自創花紋：四分之一圓弧隨機轉向，接成連續的金色水流線，交點放小菱形 */
    vec2 q = p / mSize, id = floor(q), f = fract(q); if (mHash(id + 3.) > .5) f.x = 1. - f.x; float a = max(fwidth(q.x) + fwidth(q.y), 1e-4) * .7;
    float d = min(length(f), length(f - 1.)), l = 0.; for (int i = 0; i < 3; i++) l = max(l, 1. - smoothstep(.022, .022 + a, abs(d - .36 - .14 * float(i))));
    vec2 e = abs(fract(q + .5) - .5); float m = 1. - smoothstep(.10, .10 + a, e.x + e.y); l = max(l * min(1., .05 / a), m);
    c = mix(mBg * (.9 + .2 * vME.y), mFg, l); c = mix(c, vec3(1.), .12 * F);` },
};

/* ───── 3 號出口、LV 旁騎樓、地下店面通道：照使用者現場照片 ─────
   都不吃場景燈光（顏色就是照片的色調），sh 是依面向給的淡淡明暗，讓倒角看得出來。
   燈：天花材質加 opt.plain 就不畫燈；kit() 載入的模型自動是 plain。 */
const HALL = `
/* 亮面牆上映出的對面：燈線天花、格柵、招牌帶、櫥窗。走道寬 6.5 公尺、高 4.6 公尺的假房間，只算一次交點 */
vec3 mHall(vec3 N) {
  vec3 R;
  /* 低視角映出天花燈線；遊戲的高視角是往下反射，映出亮面地板上的燈線，兩種都是水平的 */
  R = reflect(normalize(vMW - cameraPosition), N); vec3 tx = mTan(N); float n = max(dot(R, N), .16), ru = dot(R, tx), u0 = dot(vMW, tx), t = 6.5 / n, y = vMP.y + R.y * t, tc = (4.6 - vMP.y) / max(R.y, .02), tf = vMP.y / max(-R.y, .02), up = smoothstep(3.9, 5.1, y), dn = 1. - smoothstep(-.35, .05, y), u = u0 + ru * (y > 4.5 ? min(t, tc) : y < 0. ? min(t, tf) : t);
  float au = max(fwidth(u0) * 2., min(fwidth(u) * 1.3, 3.)) + .03, fu = 1. - smoothstep(.12, .55, au), seg = fract(u / 5.2);
  vec3 w = ${hex('#4d443b')}; float win = smoothstep(.50, .60, seg) * (1. - smoothstep(.80, .90, seg));
  w = mix(w, ${hex('#ffd58a')}, .75 * win * smoothstep(.3, .9, y) * (1. - smoothstep(2.1, 2.5, y))); w = mix(w, ${hex('#fff6dc')}, smoothstep(.36, .44, seg) * (1. - smoothstep(.93, 1., seg)) * smoothstep(2.55, 2.75, y) * (1. - smoothstep(3.0, 3.2, y)));
  w = mix(w, ${hex('#94795a')}, .60 * smoothstep(2.9, 4.3, y)); w = mix(w, ${hex('#7f9fe0')}, .7 * smoothstep(.10, .13, seg) * (1. - smoothstep(.25, .28, seg)) * smoothstep(2.1, 2.16, y) * (1. - smoothstep(2.4, 2.46, y))); w *= smoothstep(-.6, .5, y) * .6 + .4;
  fu *= smoothstep(.62, .88, abs(ru)); float l = abs(fract(u / 1.25) - .5) * 1.25; vec3 c = mix(${hex('#8f795a')}, ${hex('#f6dfb0')}, .80 * (1. - smoothstep(.02, .15 + au * .5, l)) * fu + .12 * (1. - fu)); return mix(mix(w, c * .80, dn), c, up);
}
`;
const BEAM = `
/* 亮面天花拉出的直條倒影：沿著視線方向拉長，走動時慢慢掃過；正上方淡掉 */
vec3 mBeam(vec3 V) { vec2 d = normalize(V.xz + vec2(1e-4)); float g = smoothstep(.02, .35, length(V.xz)), a = .5 + .5 * sin(d.x * 11. + cameraPosition.x * .5 + 1.5 * sin(d.y * 5. + cameraPosition.z * .3)), b = .5 + .5 * sin(d.y * 9. - cameraPosition.z * .45 + 1.2 * sin(d.x * 4.)); return vec3(a, b, 1.) * g; }
float mSpot(float r, float e, float a) { return (1. - smoothstep(e - a, e + a, r)) * min(1., e * e / (a * a) * 2.); }
`;
Object.assign(DEF, {
  darkStone: { lit: false, sh: 1, pre: HALL, code: `
    /* 深灰褐拋光石材 1.2 × 0.9 公尺，細晶點；映出對面的燈線和招牌 */
    vec2 id = floor(p / vec2(1.2, .9)); float h = mHash(id), gr = mHash(floor(p / .035)) * mFade(p.x, .035) * mFade(p.y, .035); c = ${hex('#5a5048')} * (.92 + .14 * h + .09 * gr);
    vec3 r = mHall(normalize(N + vec3(.012, .0, .012) * (h - .5))); c = mix(c, r, .34 + .50 * F); c += ${hex('#c89a5a')} * .07 * smoothstep(2., 3.6, vMP.y);
    c = mix(c, ${hex('#26211d')}, max(mLine(p.x, 1.2, .010), mLine(p.y, .9, .010)) * .85 * mJ);` },
  granite: { lit: false, sh: 1, code: `
    /* 出口旁的深色花崗石：近黑的灰，細微的雲狀深淺；很少、很暗的晶點只有近看才有 */
    vec2 sz = vec2(1.5, 1.2), id = floor(p / sz); float h = mPick(mHash(id)), cl = sin(p.x * 3.1 + 1.9 * sin(p.y * 2.3 + h * 6.)) * sin(p.y * 2.7 + 1.5 * sin(p.x * 1.9)); c = ${hex('#2a2829')} * (.90 + .18 * h + .07 * cl); vec2 q = mat2(.83, .56, -.56, .83) * p / .09; q += .35 * sin(q.yx * 1.7); vec2 i2 = floor(q), f = fract(q) - .5; float g = mHash(i2 + 5.), pw = (fwidth(p.x) + fwidth(p.y)) / .09, fd = 1. - smoothstep(.06, .20, pw);
    if (fd > 0.) { float an = g * 40., r1 = mHash(i2 + 7.); f -= (vec2(fract(g * 9.), mHash(i2 + 19.)) - .5) * .55; f = mat2(cos(an), sin(an), -sin(an), cos(an)) * f * vec2(1., 1.6 + r1); c += ${hex('#6f6c6e')} * .38 * fd * step(.78, g) * (1. - smoothstep(.02, .08 + .14 * r1 + pw, length(f))); }
    c += vec3(.60, .59, .61) * (.06 * mSweep(V, mTan(N), p.x * .5 + h * .5) + .26 * F); c = mix(c, ${hex('#111011')}, max(mLine(p.x, sz.x, .014), mLine(p.y, sz.y, .014)) * .9);` },
  bronzeSlat: { lit: false, sh: 1, code: `
    /* 古銅色細條（立體模型用）：朝上、朝內的面被金光照亮，長向有一段一段的光 */
    float u = dot(vMW, mTan(vec3(N.x, 0., N.z + 1e-4))), s = mSweep(V, mTan(N), u * .6), w = .55;
    #ifndef M_KIT
      w = .5 + .5 * sin(u * 2.5 + .6 * sin(u * .9));
    #endif
    c = mix(${hex('#b48545')}, ${hex('#dcae6a')}, w); c = mix(c, ${hex('#f3d08e')}, .22 * s + .35 * max(N.y, 0.) + .20 * F); c *= 1. - .25 * max(-N.y, 0.);` },
  slatGlow: { lit: false, pre: GOLD_RAMP, code: `
    #ifdef M_KIT
      c = mGold(.30);
    #else
      float u = dot(vMW, mTan(vec3(N.x, 0., N.z + 1e-4))), w = .5 + .5 * sin(u * 2.5 + .6 * sin(u * .9)); c = mGold(.20 + .46 * w * w * w + .12 * vME.y) * vec3(1., .96, .90);
    #endif` },
  creamCeil: { lit: false, code: `
    /* 奶油天花：往燈線變亮；燈線每 1.25 公尺一條，偶爾接一小段直的 */
    float u = p.x, v = p.y; c = mix(${hex('#b9a07a')}, ${hex('#d6bb88')}, .5 + .25 * sin(vMW.x * .45 + .6) + .20 * sin(vMW.z * .33)); c = mix(c, ${hex('#efd9a6')}, .35 * F);
    #ifndef M_PLAIN
      float per = 1.25, n = floor(v / per), h = mHash(vec2(n, 3.)), d = abs(fract(v / per) - .5) * per, a = max(fwidth(v), 1e-4), gx = u * .31 + h, seg = smoothstep(0., .02, abs(fract(gx) - .5) - .035), hl = exp(-d * 6.) * seg;
      float x0 = (fract(h * 7.3) - .5) * 4., e = abs(u - 44.2 - x0), b = max(fwidth(u), 1e-4), on = step(.35, h) * step(.5, fract(v / per)) * step(fract(v / per), .9); c = mix(c, ${hex('#f0d79c')}, .6 * hl + .35 * exp(-e * 7.) * on);
      c = mix(c, ${hex('#fff6dc')}, max((1. - smoothstep(.035, .035 + a * 1.3, d)) * min(1., .07 / a) * seg, (1. - smoothstep(.03, .03 + b * 1.3, e)) * min(1., .06 / b) * on));
    #endif` },
  lineLight: { lit: false, code: `c = mix(${hex('#f2d99f')}, ${hex('#fff7e0')}, smoothstep(0., .35, min(vME.y, 1. - vME.y)));` },
  greyPanelCeil: { lit: false, pre: BEAM, code: `
    vec2 sz = vec2(1.7, 1.9); c = ${hex('#7e7e7b')}; vec3 warm = ${hex('#d8b677')}; float deep = 1.;
    PANEL` },
  champCeil: { lit: false, pre: BEAM, code: `
    vec2 sz = vec2(1.7, 1.9); c = ${hex('#a3a171')}; vec3 warm = ${hex('#cfd090')}; float deep = 1.5;
    PANEL` },
  silverCeil: { lit: false, pre: BEAM, code: `
    /* 銀白亮面長條板：柱子和燈拉成長長的直條倒影，偶爾映出金黃柱 */
    float id = floor(p.y / .3), h = mPick(mHash(vec2(id, 4.))); vec3 b = mBeam(V); c = mix(${hex('#aeb0b0')}, ${hex('#e2e4e4')}, .42 + .38 * b.x + .10 * h); c = mix(c, ${hex('#e6c04a')}, .62 * smoothstep(.80, .97, b.y) * b.z); c = mix(c, ${hex('#ffffff')}, .72 * smoothstep(.82, 1., b.x)); c *= 1. - .10 * (1. - F) * (1. - b.x);
    c = mix(c, ${hex('#64675f')}, max(mLine(p.y, .3, .008) * .50, mLine(p.x, 3., .008) * .4) * (1. - .6 * smoothstep(.006, .03, max(fwidth(p.y), fwidth(p.x)))));
    #ifndef M_PLAIN
      vec2 q = (vec2(fract(p.x / 1.5 + .25), fract(p.y / 1.5 + .5)) - .5) * 1.5; float r0 = length(q), a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7; c = mix(c, vec3(1.), .30 * exp(-r0 * 6.)); c = mix(c, ${hex('#a9aaa2')}, mSpot(r0, .125, a)); c = mix(c, ${hex('#fffef4')}, mSpot(r0, .095, a));
    #endif` },
  goldGlossCeil: { lit: false, code: `
    /* 亮面金黃大板：底下人群和燈映成一片片拉長的淡色碎光，越斜看越密 */
    vec2 sz = vec2(2.5, 1.75), id = floor(p / sz), f = (fract(p / sz) - .5) * sz; float h = mPick(mHash(id)), gz = 1. - clamp(abs(V.y), 0., 1.); c = mix(${hex('#b79a22')}, ${hex('#d0b545')}, .45 + .25 * h + .25 * sin(vMW.x * .7 + vMW.z * .5 + R.x * 2.));
    vec2 w = vMW.xz + R.xz / max(abs(R.y), .2) * 2.2; float sp = 0.; for (int i = 0; i < 2; i++) { float q = float(i), s = 1.25 - .47 * q; vec2 uv = w / s + q * 5.3; uv += .28 * sin(uv.yx * 1.3 + q); vec2 k = floor(uv), g = fract(uv) - .5; float r1 = mHash(k + 3.), r2 = mHash(k + 31.), an = r1 * 2.2 - .6, ca = cos(an), sa = sin(an); g -= (vec2(r2, r1) - .5) * .35; g = vec2(ca * g.x + sa * g.y, (ca * g.y - sa * g.x) * (1.6 + r2)); float a = max(fwidth(w.x) + fwidth(w.y), 1e-4) / s * .6;
      sp += step(.34 + .10 * q, r2) * (1. - smoothstep(.0 + .08 * r1, .27 + .12 * r1 + a * .5, length(g))) * (.45 + .55 * r1) * (1. - smoothstep(.45, 1.3, a)) * (.9 - .25 * q); }
    c = mix(c, ${hex('#f3ebb4')}, min(.72, sp * (.20 + .55 * smoothstep(.15, .9, gz)) * (.45 + .55 * smoothstep(.25, .8, .5 + .5 * sin(w.x * .9 + 1.4 * sin(w.y * .7)))))); c = mix(c, ${hex('#e9dc8c')}, .30 * smoothstep(.55, 1., gz));
    #ifndef M_PLAIN
      float r0 = length(f), a0 = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7; c = mix(c, ${hex('#fff6d0')}, .45 * exp(-r0 * 5.)); c = mix(c, ${hex('#cdb41c')}, mSpot2(r0, .20, a0)); c = mix(c, ${hex('#fffef4')}, mSpot2(r0, .165, a0));
    #endif
    c = mix(c, ${hex('#4a463c')}, max(mLine(p.x, sz.x, .07), .75 * mLine(p.y, sz.y, .022)));`, pre: 'float mSpot2(float r, float e, float a) { return (1. - smoothstep(e - a, e + a, r)) * min(1., e * e / (a * a) * 2.); }\n' },
  whiteCeil: { lit: false, pre: BEAM, code: `
    /* 灰白天花：細縫，燈旁和遠處微亮，淡淡的直條倒影 */
    vec3 bm = mBeam(V); c = mix(${hex('#aeaca5')}, ${hex('#c4c2bb')}, .5 + .25 * sin(vMW.x * .6 + .4) + .25 * sin(vMW.z * .5)); c = mix(c, ${hex('#e6e4ea')}, .32 * smoothstep(.72, 1., bm.x)); c = mix(c, ${hex('#dcd29a')}, .30 * F);
    #ifdef M_LAMPZ
      vec2 o = p.yx;
    #else
      vec2 o = p;
    #endif
    c = mix(c, ${hex('#83817a')}, max(mLine(o.x - .6, 1.2, .010), mLine(o.y, 1.3, .010)) * .55);
    #ifndef M_PLAIN
      vec2 sz = vec2(2.4, 2.6), q = abs(fract(o / sz) - .5) * sz; float a = max(fwidth(o.x) + fwidth(o.y), 1e-4) * .7, d = length(max(q - vec2(.62, .14), 0.)), b = max(q.x - .62, q.y - .14); c = mix(c, ${hex('#f4f2e8')}, .55 * exp(-d * 3.6)); c = mix(c, ${hex('#a3a29c')}, 1. - smoothstep(.03, .03 + a, b)); c = mix(c, ${hex('#fffef8')}, 1. - smoothstep(-a * .3, a, b));
    #endif` },
  downlight: { lit: false, glow: 1, code: `float r = length(vME - .5) * 2., a = max(fwidth(r), 1e-4); c = mix(${hex('#fffef6')}, ${hex('#f4e6bd')}, smoothstep(.55, .9, r)); c = mix(c, ${hex('#b9b3a0')}, smoothstep(.90 - a, .90 + a, r) * .5);` },
  rectLight: { lit: false, glow: 1, code: `vec2 e = min(vME, 1. - vME); c = mix(${hex('#e4e5e0')}, ${hex('#fdfdf9')}, smoothstep(0., .14, min(e.x * 3., e.y)));` },
  whiteSign: { lit: false, code: `vec2 e = min(vME, 1. - vME); c = mix(${hex('#f0dca6')}, ${hex('#fffbee')}, smoothstep(0., .30, e.y)); c *= .97 + .03 * cos(p.x * 6.28318 / 1.1); c = mix(c, ${hex('#d9cfae')}, .5 * mJ * mLine(p.x, 2., .008));` },
  blueSign: { lit: false, code: `
    /* 寶藍背光招牌：上緣整條亮，下緣一盞一盞往上暈開，中間最深 */
    float y = vME.y, lobe = .5 + .5 * cos(p.x * 6.28318 / .42), lo = exp(-y * (6.6 - 2.6 * lobe)), hi = exp(-(1. - y) * 6.8), m = .5 + .5 * sin(p.x * .7 + 1.2 * sin(p.x * .31)); c = mix(${hex('#0c2a66')}, ${hex('#1a4690')}, .25 + .40 * m + .3 * abs(y - .5)); c = mix(c, ${hex('#2b7be2')}, min(1., .95 * lo * (.80 + .20 * lobe) + .85 * hi)); c = mix(c, ${hex('#a9dcfa')}, .90 * smoothstep(.45, 1., hi) + .72 * smoothstep(.42, 1., lo) * (.35 + .65 * lobe));
    c = mix(c, ${hex('#0b2355')}, .45 * mLine(p.x, 2., .010)); c = mix(c, ${hex('#9fc4ee')}, .09 * mSweep(V, mTan(N), p.x * .4 + y) + .25 * F);` },
  ledString: { lit: false, code: `
    /* 一顆一顆的暖白燈珠；遠到分不清就變成均勻的亮線 */
    
    #ifdef M_NOJ
      c = mix(${hex('#fbf3b4')}, ${hex('#fffff2')}, .35 + .65 * smoothstep(0., .8, abs(dot(N, V))));
    #else
    float per = .075, a = fwidth(p.x) / per, x = (fract(p.x / per) - .5) * per, y = (vME.y - .5) * .09, d = length(vec2(x, y)), k = 1. - smoothstep(.012, .021, d), g = exp(-d * 55.), fd = 1. - smoothstep(.25, .8, a); k = mix(.74, k, fd); g = mix(.6, g, fd); c = mix(${hex('#b9b98e')}, ${hex('#fbf3b4')}, g); c = mix(c, ${hex('#fffff2')}, k);
    #endif` },
  goldWindow: { lit: false, code: `
    /* 金光櫥窗：中間最亮；後景退後 0.6 公尺，走動時光團會移動；玻璃上一道淡反光 */
    vec3 tx = mTan(N); float nv = max(dot(N, V), .3); vec2 o = clamp(-vec2(dot(V, tx), V.y) / nv, vec2(-1.5), vec2(1.5)) * .22, e = (vME + o - vec2(.5, .44)) * vec2(1.5, 1.35); float k = exp(-dot(e, e) * 2.6); c = mix(${hex('#a8651a')}, ${hex('#f7b545')}, smoothstep(0., .6, k)); c = mix(c, ${hex('#fff3bb')}, smoothstep(.45, 1., k));
    c = mix(c, ${hex('#ffe9b0')}, .35 * (1. - smoothstep(0., .07, 1. - vME.y))); c = mix(c, ${hex('#e9e2d0')}, .16 * smoothstep(.7, 1., .5 + .5 * sin(p.x * 1.4 + p.y * .8 - dot(V, tx) * 3.5)) + .35 * F);` },
  screenGrad: { lit: false, code: `
    vec2 u = vME; float w = .5 + .5 * sin(u.x * 4.6 + 1.6 * sin(u.y * 2.6 + .6)), q = .5 + .5 * sin(u.x * 7.1 - u.y * 3.6 + 2.); c = mix(${hex('#5a4aa6')}, ${hex('#a77cc4')}, w); c = mix(c, ${hex('#4f86d6')}, .50 * q * q); vec2 g = (u - vec2(.66, .5)) * vec2(3., 2.2); c = mix(c, ${hex('#f0aace')}, .55 * exp(-dot(g, g) * 2.)); g = (u - vec2(.2, .7)) * vec2(3.2, 2.4); c = mix(c, ${hex('#9fd0e8')}, .45 * exp(-dot(g, g) * 2.)); c = mix(c, vec3(.9), .25 * F); vec2 e = min(u, 1. - u); c *= .35 + .65 * smoothstep(0., .03, min(e.x * 3., e.y));` },
  shutter: { lit: false, sh: 1, code: `
    /* 鐵捲門：10.5 公分一片的圓弧片，遠處淡成素面 */
    float per = .105, v = fract(p.y / per), fd = mFade(p.y, per); 
    #ifdef M_NOJ
      fd = 0.;
    #endif
    c = ${hex('#b3b1a6')} * mix(1., .74 + .42 * sin(v * 3.14159), fd); c = mix(c, ${hex('#55534c')}, mLine(p.y, per, .012) * .8); c *= .80 + .24 * smoothstep(0., 2.4, vMP.y); c = mix(c, ${hex('#f6f4ea')}, fd * .35 * exp(-pow((v - .62) * 7., 2.)) * (.4 + .6 * mSweep(V, mTan(N), p.x * .5)) + .18 * F);` },
  sparkPanel: { lit: false, code: `
    /* 黑色亮面板：銀色亮點往下越密，少數會隨角度閃亮；幾道直的倒影 */
    vec3 tx = mTan(N); c = ${hex('#15161a')} + vec3(.11, .12, .13) * (.5 * mSweep(V, tx, p.x * .5) + F); float a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7, dn = 1. - smoothstep(.1, 2.6, vMP.y), cl = .5 + .5 * sin(p.x * 1.7 + 1.4 * sin(p.x * .6));
    for (int i = 0; i < 2; i++) { float q = float(i), s = .13 - .06 * q; vec2 u = p / s + q * 7.3, id = floor(u); float h = mHash(id + 11.), g = mHash(id + 37.), rr = (.0034 + .0062 * g * g) * (1. - .30 * q), d = length(fract(u) - .5 - (vec2(h, g) - .5) * .6) * s, k = (1. - smoothstep(rr, rr + a, d)) * min(1., rr * rr * 4. / (a * a)); k *= step(.84 - .56 * dn - .12 * cl, h) * (.35 + .65 * (.5 + .5 * sin(h * 40. + dot(V, tx) * 7.))); c = mix(c, vec3(.82, .84, .86), k * (1. - smoothstep(.2, .9, a / s * 2.))); }
    c += ${hex('#8f959c')} * .09 * dn * smoothstep(.004, .03, a); c = mix(c, ${hex('#34363b')}, mLine(p.x, 1.5, .010));` },
  whiteGloss: { lit: false, sh: 1, code: `
    vec3 lo = ${hex('#aba395')}, hi = ${hex('#cfc8bb')}, sp = ${hex('#efe8d9')};
    c = mix(lo, hi, smoothstep(0., 3.2, vMP.y)); c = mix(c, sp, .26 * mSweep(V, mTan(N), dot(vMW, mTan(N)) * .5 + p.y * .15) + .30 * F); c = mix(c, lo * .7, .5 * mJ * mLine(p.x, 2., .008));` },
  yellowPaint: { lit: false, sh: 1, code: `
    /* 金黃烤漆：大片、細縫，燈拉成直的亮帶 */
    float s = mSweep(V, mTan(N), p.x * 1.1), v = smoothstep(0., 3., vMP.y); c = mix(${hex('#b98a14')}, ${hex('#e7b92c')}, .25 + .60 * v); c = mix(c, ${hex('#fff0a0')}, .55 * s * (.35 + .65 * v) + .38 * F); c = mix(c, ${hex('#8f6c14')}, .6 * max(mLine(p.x, 1.2, .008), mLine(p.y - .15, 1.05, .008)));` },
  limeLight: { lit: false, code: `float y = sin(clamp(vME.y, 0., 1.) * 3.14159); c = mix(${hex('#b9cf22')}, ${hex('#eefc5c')}, y); c = mix(c, ${hex('#fbffc4')}, .6 * smoothstep(.75, 1., y)); c *= .97 + .03 * cos(p.x * 6.28318 / 1.2);` },
  steelBeam: { lit: false, sh: 1, code: `c = mix(${hex('#4e4e50')}, ${hex('#7b7b7c')}, .45 + .3 * N.y * -1.); c = mix(c, ${hex('#c9c3b4')}, .22 * mSweep(V, mTan(N), p.x * .5 + p.y) + .30 * F); c = mix(c, ${hex('#323234')}, .5 * mJ * mLine(p.x, 2., .010));` },
  signPink: { lit: false, code: 'vec3 k = ' + hex('#c94f97') + '; SIGN' }, signRed: { lit: false, code: 'vec3 k = ' + hex('#a5342a') + '; SIGN' }, signCream: { lit: false, code: 'vec3 k = ' + hex('#e6e2d2') + '; SIGN' },
  darkBronze: { lit: false, sh: 1, code: `c = ${hex('#55452f')}; c = mix(c, ${hex('#b3986a')}, .30 * mSweep(V, mTan(N), p.x * .8 + p.y) + .35 * F); c *= .92 + .14 * vME.y;` },
});
/* 大片金屬板天花：板縫、每片深淺不同、映出附近的暖光；deep 越大遠近明暗差越多 */
const PANEL = `vec2 id = floor(p / sz), f = (fract(p / sz) - .5) * sz; float h = mPick(mHash(id + floor(vMW.xz / sz + .01) * 3.)); f = mPickF(f); c *= .90 + (.08 + .10 * deep * deep * .6) * h + .12 * (f.x * .5 + f.y * .35) + .07 * deep * sin(vMW.x * .35 + vMW.z * .28 + R.x * 1.2);
    vec2 wr = vMW.xz + R.xz / max(abs(R.y), .25) * 1.6; float gl = (.5 + .5 * sin(wr.x * .62 + .9 * sin(wr.y * .41))) * (.5 + .5 * sin(wr.y * .53 + 1.3)); c = mix(c, warm, .30 * smoothstep(.25, 1., gl) + .20 * F);
    #ifndef M_PLAIN
      float rr = length(f - vec2(0., .35)), a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7; c = mix(c, ${hex('#fff0c8')}, .30 * exp(-rr * 5.)); c = mix(c, ${hex('#b9b49c')}, mSpot(rr, .115, a)); c = mix(c, ${hex('#fff6dc')}, mSpot(rr, .078, a));
    #endif
    c = mix(c, ${hex('#22211e')}, max(mLine(p.x, sz.x, .024), mLine(p.y, sz.y, .024)) * .9 * mJ);`;
/* 店招色帶：背光燈箱，上下緣稍深，空白沒有字 */
const SIGN = `float y = sin(clamp(vME.y, 0., 1.) * 3.14159); c = k * (.80 + .24 * y); c = mix(c, vec3(1., .97, .93), .07 * y * y + .20 * F); c = mix(c, k * .55, .5 * mLine(p.x, 2., .008));`;
/* 3 號出口那邊的白是偏冷的：同一種做法，換三個顏色 */
const cooler = (n, swap) => { let code = DEF[n].code; for (const [a, b] of swap) code = code.replace(hex(a), hex(b)); DEF[n + 'Cool'] = { ...DEF[n], code }; };
cooler('whiteGloss', [['#aba395', '#a5a4a7'], ['#cfc8bb', '#d3d2d8'], ['#efe8d9', '#f4f4f8']]); cooler('whiteSign', [['#f0dca6', '#c6c1d0'], ['#fffbee', '#e6e1ec'], ['#d9cfae', '#aca8b8']]);
for (const n of ['greyPanelCeil', 'champCeil']) DEF[n].code = DEF[n].code.replace('PANEL', PANEL); for (const n of ['signPink', 'signRed', 'signCream']) DEF[n].code = DEF[n].code.replace('SIGN', SIGN);
/* 舊名：畫面上用過的平面版，天花會直接畫出燈 */
const ALIAS = { arcadeCeil: 'creamCeil', glossYellow: 'goldGlossCeil', beads: 'ledString', shopWin: 'goldWindow', screen: 'screenGrad', sparkle: 'sparkPanel', limeBand: 'limeLight' }, PLAIN = ['creamCeil', 'greyPanelCeil', 'champCeil', 'goldGlossCeil'];
/* 模型組把分割線做成真的凹槽，這幾種在 kit() 裡不再畫縫；其他的用 kit(root, { carved: ['champCeil'] }) 追加 */
const CARVED = ['darkStone', 'creamCeil', 'whiteGloss', 'steelBeam', 'whiteSign', 'greyPanelCeil', 'mallWall', 'champCeil', 'silverCeil', 'whiteCeil', 'goldGlossCeil', 'yellowPaint', 'granite', 'shutter', 'ledString', 'sparkPanel', 'blueSign', 'whiteGlossCool', 'whiteSignCool'];

const cache = new Map();
export function mat(name, opt = {}) {
  if (name === 'metalCeil') return mat(opt.motif === 1 ? 'champCeil' : 'greyPanelCeil', { plain: false, ...opt, motif: undefined }); if (ALIAS[name]) return mat(ALIAS[name], { plain: false, ...opt });
  if (opt.cool && DEF[name + 'Cool']) name += 'Cool';
  const D = DEF[name]; if (!D) { console.warn('沒有這種材質', name); return mat('mallWall', opt); }
  const motif = [0, 1, 2].includes(opt.motif) ? opt.motif : 0, bg = opt.bg || '#1f2a38', fg = opt.fg || '#d9ac52', size = opt.size || .5, plain = opt.plain ?? PLAIN.includes(name), key = [name, plain ? 'p' : '', opt.kit ? 'k' : '', opt.carved ? 'j' : '', opt.tint ? 't' : '', opt.lamp === 'z' ? 'z' : '', opt.double ? 'd' : '', opt.geoUV ? 'u' : '', name === 'goldDeep' || D.motifs ? motif : '', D.uniforms ? bg + fg + size : ''].join('|');
  if (cache.has(key)) return cache.get(key);
  const m = D.lit === false ? new T.MeshBasicMaterial({ toneMapped: false }) : new T.MeshLambertMaterial(); m.name = name; m.dithering = true; m.vertexColors = !!opt.tint; if (opt.double) m.side = T.DoubleSide;
  if (D.glass) { m.transparent = true; m.depthWrite = false; }
  m.defines = {}; if (name === 'goldDeep' || D.motifs) m.defines.M_MOTIF = motif; if (opt.geoUV) m.defines.M_GEOUV = ''; if (plain) m.defines.M_PLAIN = ''; if (opt.kit) m.defines.M_KIT = ''; if (opt.carved) m.defines.M_NOJ = ''; if (opt.lamp === 'z') m.defines.M_LAMPZ = '';
  m.onBeforeCompile = s => {
    s.vertexShader = V_HEAD + s.vertexShader.replace('#include <project_vertex>', V_BODY + '#include <project_vertex>');
    let u = ''; if (D.uniforms) { s.uniforms.mBg = { value: new T.Color(bg) }; s.uniforms.mFg = { value: new T.Color(fg) }; s.uniforms.mSize = { value: size }; u = 'uniform vec3 mBg, mFg; uniform float mSize;\n'; }
    s.fragmentShader = u + COMMON + (D.pre || '') + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec3 mAdd; {' + HEAD + D.code + (D.sh ? '\n c *= 1. + .13 * dot(N, vec3(.52, .18, .83)) - .04;' : '') + '\n c = clamp(c, 0., 1.); ' + (D.glow ? '\n#ifdef USE_COLOR\n c /= mix(vec3(1.), max(vColor.rgb, .04), .8);\n#endif\n' : '') + ' diffuseColor.rgb *= c; diffuseColor.a *= alpha; mAdd = add; }').replace('#include <opaque_fragment>', 'outgoingLight += mAdd;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'mats:' + name; cache.set(key, m); return m;
}

/* 收集四邊形和方塊，同一種材質合成一個網格 */
class Parts {
  constructor() { this.m = new Map(); }
  get(m) { if (!this.m.has(m)) this.m.set(m, { p: [], n: [], u: [], i: [] }); return this.m.get(m); }
  face(m, a, b, c, d, n, uv = [0, 0, 1, 0, 1, 1, 0, 1]) { const q = this.get(m), o = q.p.length / 3; q.p.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) q.n.push(...n); q.u.push(...uv); q.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  quad(m, x0, x1, y0, y1, z, uv) { return this.face(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], uv); }
  box(m, x0, x1, y0, y1, z0, z1) {
    this.quad(m, x0, x1, y0, y1, z1); this.face(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]); this.face(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    this.face(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]); return this.face(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  }
  /** 外框：四邊寬 t、厚 z0～z1 */
  frame(m, x0, x1, y0, y1, t, z0, z1, bottom = true) { this.box(m, x0, x0 + t, y0, y1, z0, z1).box(m, x1 - t, x1, y0, y1, z0, z1).box(m, x0 + t, x1 - t, y1 - t, y1, z0, z1); if (bottom) this.box(m, x0 + t, x1 - t, y0, y0 + t, z0, z1); return this; }
  build(name) { const g = new T.Group(); g.name = name; for (const [m, q] of this.m) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); b.setIndex(q.i); const o = new T.Mesh(b, m); o.name = name + '_' + m.name; g.add(o); } return g; }
}

let spill = null;
function spillMat() { // 地上的金光：把地板染成金色（不用相加混色，亮地板上不會過曝）；四邊平滑歸零，沒有方形邊界
  return spill ??= Object.assign(new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main() { float y = 1. - u.y, x = smoothstep(0., .25, u.x) * smoothstep(0., .25, 1. - u.x), a = x * y * y * (3. - 2. * y); gl_FragColor = vec4(mix(${hex('#e2a645')}, ${hex('#f9dc94')}, y * y), a * .62);
#include <colorspace_fragment>
 gl_FragColor.rgb += (h(gl_FragCoord.xy) - .5) / 255.; }` }), { name: 'goldSpill' });
}

function glassWall(P, w, h, g, z) {
  // uv 是「設計公尺」：寬湊成整數片、每層對到 0～3.4（最上層不畫樓板帶，改用金框收邊）
  const n = Math.max(1, Math.round(w)), s = Math.max(1, Math.round(h / 4)), H = h / s, x = w / 2, f = mat('goldFrame');
  for (let i = 0; i < s; i++) { const top = i === s - 1 ? 3.4 : 4; P.quad(g, -x, x, i * H, (i + 1) * H, 0, [0, i * 4, n, i * 4, n, i * 4 + top - .001, 0, i * 4 + top - .001]); }
  P.box(f, -x, x, 0, .07, 0, z).box(f, -x, x, h - .09, h, 0, z + .01).box(f, -x, -x + .06, .07, h - .09, 0, z).box(f, x - .06, x, .07, h - .09, 0, z);
}
const KIND = {
  goldGlassWall(P, w, h) { glassWall(P, w, h, mat('goldGlass', { geoUV: true }), .07); },
  goldDeepWall(P, w, h, o) { glassWall(P, w, h, mat('goldDeep', { geoUV: true, motif: o.motif }), .12); },
  adFrame(P, w, h) { const x = w / 2, t = Math.min(.07, w * .08, h * .08); P.frame(mat('doorMetal'), -x, x, 0, h, t, 0, .07).quad(mat('adBlank', { geoUV: true }), -x + t, x - t, t, h - t, .035); },
  door(P, w, h) {
    const x = w / 2, t = .07, m = mat('doorMetal'), f = mat('escSteel'), d = mat('stoneDark'), two = w >= 1.3; P.frame(f, -x, x, 0, h, t, 0, .09, false).quad(d, -x + t, x - t, 0, h - t, .004);
    for (const [a, b, s] of two ? [[-x + t, 0, 1], [0, x - t, -1]] : [[-x + t, x - t, 1]]) { const A = a + .008, B = b - .008, hx = s > 0 ? B - .1 : A + .1; P.box(m, A, B, .012, h - t - .01, .005, .045).box(f, A + .03, B - .03, .04, .24, .045, .052).box(f, hx - .022, hx + .022, .86, 1.2, .045, .055).box(f, hx - .012, hx + .012, .9, 1.16, .075, .095).box(f, hx - .012, hx + .012, .9, .925, .055, .075).box(f, hx - .012, hx + .012, 1.135, 1.16, .055, .075); }
  },
  doorGlass(P, w, h) {
    const x = w / 2, t = .06, f = mat('escSteel'), g = mat('doorGlass'), two = w >= 1.3, tr = h > 2.6 ? 2.3 : h - t; P.frame(f, -x, x, 0, h, t, 0, .09, false); if (tr < h - t) P.box(f, -x + t, x - t, tr, tr + .07, 0, .09).quad(g, -x + t, x - t, tr + .07, h - t, .03);
    for (const [a, b, s] of two ? [[-x + t, 0, 1], [0, x - t, -1]] : [[-x + t, x - t, 1]]) { const A = a + .006, B = b - .006, hx = s > 0 ? B - .11 : A + .11; P.quad(g, A, B, .1, tr - .05, .03).box(f, A, B, .01, .1, .015, .05).box(f, A, B, tr - .05, tr - .005, .015, .05).box(f, A, A + .025, .1, tr - .05, .015, .05).box(f, B - .025, B, .1, tr - .05, .015, .05).box(f, hx - .015, hx + .015, .75, Math.min(1.65, tr - .15), .07, .1); }
  },
  /** 拉下鐵捲門的店面：上面一條燈箱招牌（沒有字），opt.band 底色、opt.line 細線 */
  shutter(P, w, h, o) { const x = w / 2, t = 2.36, bg = o.band || '#c9539a'; P.quad(mat('shutter'), -x + .08, x - .08, 0, t, .02).box(mat('escSteel'), -x, -x + .08, 0, t, 0, .09).box(mat('escSteel'), x - .08, x, 0, t, 0, .09).box(mat('blackSteel'), -x, x, t, t + .07, 0, .13).quad(mat('band', { bg, fg: o.line || bg, geoUV: true }), -x, x, t + .07, h, .12).box(mat('blackSteel'), -x, x, h, h + .05, 0, .13); },
  doorDark(P, w, h) { const x = w / 2, m = mat('blackSteel'), f = mat('escSteel'); P.frame(m, -x - .5, x + .5, 0, h + .5, .5, 0, .05, false).box(f, -x + .02, x - .02, .01, h - .01, 0, .02).quad(m, -x + .05, x - .05, .03, h - .04, .03).box(f, x - .2, x - .15, .9, 1.15, .04, .09); },
  pattern(P, w, h, o) { const x = w / 2, t = Math.min(.04, h * .06), n = Math.max(1, Math.round(h / (o.size || .5))), size = h / n; P.quad(mat('pattern', { ...o, size }), -x, x, 0, h, .012).frame(mat('goldFrame'), -x, x, 0, h, t, 0, .035); },
  goldSpill(P, w, h) { const x = w / 2; P.face(spillMat(), [-x, 0, h], [x, 0, h], [x, 0, 0], [-x, 0, 0], [0, 1, 0], [0, 1, 1, 1, 1, 0, 0, 0]); },
};
/** 模型組（glb）：把每個網格的材質換成 mat(材質名)。有 uv 就用（單位公尺，glTF 的 v 向下，這裡會翻回來；不是照 glTF 慣例存的給 flip: false），有 color 就乘上灰階明暗。
 *  opt.cool：whiteGloss、whiteSign 改用冷色版（等於 whiteGlossCool、whiteSignCool），3 號出口用；預設是走廊的暖白。opt.carved：另外還有哪些材質的縫已經做成凹槽，不要再畫。
 *  招牌、燈、螢幕這類要知道整片大小的材質，會照每一塊分開的面自動算 0～1，不用另外給 uv。 */
export function kit(root, opt = {}) {
  root.traverse(o => {
    if (!o.isMesh) return; const n = (o.userData.mat || o.material.name || '').replace(/\.\d+$/, ''), g = o.geometry; if (!DEF[n] && !ALIAS[n]) { console.warn('模型用了不認識的材質', n, o.name); return; }
    const old = o.material; if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)), g.userData.nouv = true; else if (opt.flip === false && !g.userData.flipped) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); g.userData.flipped = true; }
    if (!g.attributes.m01) g.setAttribute('m01', span(g)); o.material = mat(n, { kit: true, plain: true, geoUV: !g.userData.nouv && opt.uv !== false, tint: !!g.attributes.color, lamp: opt.lamp, cool: opt.cool, carved: CARVED.includes(n) || !!opt.carved?.includes(n) }); if (old !== o.material && !cacheHas(old)) old.dispose();
  }); return root;
}
const cacheHas = m => { for (const q of cache.values()) if (q === m) return true; return false; };
/* 每一塊相連的面各自的 0～1：直立的用水平長度和高度，平躺的用兩個水平方向 */
function span(g) {
  const p = g.attributes.position, n = p.count, f = Array.from({ length: n }, (_, i) => i), find = i => { while (f[i] !== i) i = f[i] = f[f[i]]; return i; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) f[a] = b; }, seen = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000); if (seen.has(k)) join(i, seen.get(k)); else seen.set(k, i); }
  const ix = g.index, T3 = ix ? ix.count : n; for (let i = 0; i < T3; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; join(a, b); join(a, c); }
  const B = new Map(); for (let i = 0; i < n; i++) { const r = find(i), v = [p.getX(i), p.getY(i), p.getZ(i)], b = B.get(r); if (!b) B.set(r, [...v, ...v]); else for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], v[k]); b[k + 3] = Math.max(b[k + 3], v[k]); } }
  const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const b = B.get(find(i)), d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], flat = d[1] < .35 * Math.min(d[0], d[2]), a = flat || d[0] >= d[2] ? 0 : 2, c = flat ? 2 : 1, v = [p.getX(i), p.getY(i), p.getZ(i)]; out[i * 3] = d[a] > 1e-6 ? (v[a] - b[a]) / d[a] : .5; out[i * 3 + 1] = d[c] > 1e-6 ? (v[c] - b[c]) / d[c] : .5; const q = Math.sin(Math.round((b[0] + b[3]) * 50) * 12.9898 + Math.round((b[1] + b[4]) * 50) * 37.719 + Math.round((b[2] + b[5]) * 50) * 78.233) * 43758.5453; out[i * 3 + 2] = q - Math.floor(q); }
  return new T.BufferAttribute(out, 3);
}
/** 自己的一份（可以調透明度，用完要 dispose） */
export function own(m) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; if (m.defines) c.defines = { ...m.defines }; c.name = m.name; c.transparent = true; return c; }
export const MAT_NAMES = Object.keys(DEF).filter(n => n !== 'pattern' && n !== 'band'), PANEL_KINDS = Object.keys(KIND);
export function panel(kind, w, h, opt = {}) { const P = new Parts(); if (!KIND[kind]) { console.warn('沒有這種面板', kind); kind = 'pattern'; } KIND[kind](P, w, h, opt); return P.build(kind); }
