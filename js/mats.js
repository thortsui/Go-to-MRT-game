// 實景材質庫：玻璃牆後的金光、金框、車站金黃烤漆板、石材地板、空白燈箱、門……全部用 shader 畫，不載任何圖片。
//
// 【材質】 mat(name, opt?) → 共用、會快取的材質（同一組參數永遠回傳同一個，不要改它、不要 dispose）
//   玻璃與金色：goldGlass 玻璃牆後打金光（自發光）　goldDeep 前面是玻璃、後面隔 0.5 公尺才是有花紋的金色面（自發光，opt.motif 選花紋）
// 　　　　　　 　clearGlass 透明玻璃　goldFrame 金屬金框　goldCeil 金光格子天花（自發光）
//   車站：stationWall 金黃烤漆板　stationBand 藍色橫帶　stoneFloor 灰石材　stoneDark 深灰石材（動線帶）　stationCeil 灰色金屬條板　platformDoor 半高月台門
//   百貨：mallFloor 米色亮面石材　mallWall 米色石材牆
//   騎樓走廊：granite 深灰褐拋光石材　arcadeFloor 深色亮面地板　arcadeCeil 奶油色天花加錯開的細燈線　grille 古銅格柵透金光（斜面）　metalCeil 灰色大片金屬板（motif 1 是香檳色）　storeGlass 店面玻璃　shopWin 金光櫥窗　screen 抽象漸層螢幕
//   3 號出口和地下：beads 燈珠條　silverCeil 銀白亮面條天花　sparkle 黑底亮點　glossYellow 亮面金黃天花　whiteCeil 灰白天花加長方燈　shutter 白色鐵捲門　limeBand 黃綠燈帶　band 單色燈箱（opt.bg、opt.fg）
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
varying vec3 vMP, vMN, vMW, vMWN; varying vec2 vMU;
float mHash(vec2 p) { p = mod(p, 289.); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.85); }
/* 間隔 per、寬 w 的線；遠到看不清楚時自動淡掉，不會閃 */
float mLine(float x, float per, float w) { float a = max(fwidth(x), 1e-5), d = abs(fract(x / per + .5) - .5) * per; return (1. - smoothstep(w * .5 - a * .5, w * .5 + a, d)) * min(1., w / a); }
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
const V_HEAD = 'varying vec3 vMP, vMN, vMW, vMWN; varying vec2 vMU;\n';
const V_BODY = /* glsl */`
{ vec4 q = vec4(transformed, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
  #endif
  vMP = q.xyz; vMN = n; vMW = (modelMatrix * q).xyz; vMWN = mat3(modelMatrix) * n; vMU = uv; }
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
    #ifdef M_GEOUV
      vec2 e = min(vMU, 1. - vMU); c *= .80 + .20 * smoothstep(0., .16, e.x) * smoothstep(0., .16, e.y); c *= .97 + .03 * vMU.y;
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
    c = mix(c, ${hex('#75603f')}, max(mLine(p.x, 1.2, .010), mLine(p.y, .6, .010)) * .7); add = vec3(1., .85, .6) * (.01 + .14 * F);` },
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
  granite: { lit: false, motifs: 1, code: `
    /* 深灰褐色拋光石材：1.2 × 0.9 公尺，上半照到天花格柵的金光，斜看時反射變強 */
    vec2 id = vec2(floor(p.x / 1.2), floor(p.y / .9)); float h = mHash(id), y = p.y; vec3 tx = mTan(N); c = ${hex('#5a524b')} * (.86 + .22 * h); c *= .97 + .05 * sin(p.x * 2.1 + 1.6 * sin(p.y * 1.3 + h * 6.));
    float s = mSweep(V, tx, p.x * .45 + h * .25), bars = .5 + .5 * sin((p.y + V.y * 1.2) * 26.) * mFade(p.y, .24); c += ${hex('#d79a4c')} * (.05 + .42 * smoothstep(1.3, 3.5, y) * (.45 + .55 * bars)) * (.35 + .65 * s);
    c += vec3(.62, .60, .56) * (.05 * s + .34 * F); c = mix(c, ${hex('#1d1a17')}, max(mLine(p.x, 1.2, .012), mLine(p.y, .9, .012)) * .8);
    #if M_MOTIF == 1
      c = mix(c, vec3(dot(c, vec3(.33))), .6) * .42; /* 出口旁的深色石柱 */
    #endif` },
  arcadeFloor: { floor: 1, code: `
    vec2 id = floor(p / .9); float h = mHash(id); c = ${hex('#7a7063')} * (.94 + .12 * h); float j = max(mLine(p.x, .9, .008), mLine(p.y, .9, .008)); c = mix(c, ${hex('#4b443b')}, j * .8);
    add = mEnv(R, .45) * vec3(1., .84, .55) * (.26 + .8 * F) + ${hex('#d9a050')} * (.03 + .30 * F);` },
  arcadeCeil: { lit: false, code: `
    /* 每 1.25 公尺一條橫的細長燈線，中間錯開斷一截；偶爾接一小段直的 */
    float per = 1.25, v = p.y / per, n = floor(v), h = mHash(vec2(n, 3.)), d = abs(fract(v) - .5) * per, a = max(fwidth(p.y), 1e-4), gx = p.x * .31 + h; float seg = smoothstep(.0, .02, abs(fract(gx) - .5) - .035);
    float l = (1. - smoothstep(.045, .045 + a * 1.3, d)) * min(1., .13 / a) * seg, halo = exp(-d * 5.5) * seg; float x0 = (fract(h * 7.3) - .5) * 4. + 44.2, e = abs(p.x - x0), b = max(fwidth(p.x), 1e-4), t = (1. - smoothstep(.028, .028 + b * 1.3, e)) * min(1., .056 / b) * step(.5, fract(v)) * step(fract(v), .86) * step(.35, h);
    c = ${hex('#ab8c5a')} * (.92 + .10 * mHash(vec2(n, 9.))); c = mix(c, ${hex('#e8cd94')}, .55 * halo + .35 * exp(-e * 6.) * step(.35, h) * step(.4, fract(v))); c = mix(c, ${hex('#fff4d6')}, max(l, t)); c = mix(c, ${hex('#7d6840')}, .5 * mLine(p.x - 44.2, 2.1, .01));` },
  grille: { lit: false, code: `
    /* 橫向木色細條，縫裡透金光；p.y 是高度，越上面越亮 */
    float per = .1, v = p.y / per, a = fwidth(v), k = abs(fract(v) - .5) * 2., slat = smoothstep(.40 - a, .40 + a, k); slat = mix(slat, .58, smoothstep(.35, 1., a)); float t = smoothstep(3.3, 4.5, p.y), g = .5 + .5 * sin(vMP.z * 1.15 + 1.3 * sin(vMP.z * .37));
    vec3 glow = mix(${hex('#c67f2b')}, ${hex('#ffe09a')}, .25 + .45 * t + .28 * g), wood = ${hex('#553a20')} * (.75 + .5 * t + .35 * smoothstep(.5, 1., fract(v))); c = mix(glow, wood, slat); c = mix(c, ${hex('#3a2714')}, .55 * mLine(vMP.z, 1.8, .03));` },
  metalCeil: { lit: false, motifs: 1, code: `
    /* 大片金屬板，板縫深色；板中央一盞小圓嵌燈 */
    vec2 sz = vec2(1.7, 1.9), q = p / sz, id = floor(q), f = (fract(q) - .5) * sz; float h = mHash(id);
    #if M_MOTIF == 1
      c = mix(${hex('#6f6e45')}, ${hex('#b9b585')}, .35 + .35 * h);
    #else
      c = mix(${hex('#5d5c58')}, ${hex('#8f8c84')}, .3 + .4 * h);
    #endif
    c *= .94 + .18 * smoothstep(-.9, .9, f.y + f.x * .4 + R.x * .6); float rr = length(f - vec2(0., .35)), a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7; c += vec3(.95, .86, .62) * .20 * exp(-rr * 3.2); c = mix(c, ${hex('#4a463c')}, 1. - smoothstep(.115, .115 + a, rr)); c = mix(c, ${hex('#fff2cf')}, (1. - smoothstep(.075, .075 + a, rr)) * min(1., .15 / a));
    c = mix(c, ${hex('#1f1e1c')}, max(mLine(p.x, sz.x, .025), mLine(p.y, sz.y, .025)) * .85);` },
  storeGlass: { lit: false, code: `
    /* 店面玻璃：裡面是暖色的店，後牆和直立燈片退後 1.2 公尺，表面有對面燈光的倒影 */
    vec3 tx = mTan(N); float nv = max(dot(N, V), .25); vec2 o = clamp(-vec2(dot(V, tx), V.y) / nv * 1.2, vec2(-3.), vec2(3.)); vec2 b = p + o; float y = clamp(b.y / 3.2, 0., 1.);
    c = mix(${hex('#3a2f26')}, ${hex('#a98a5c')}, smoothstep(.1, 1., y)); float u = abs(fract(b.x / 2.1) - .5) * 2.1, a = max(fwidth(b.x), 1e-4); c = mix(c, ${hex('#f4e6c6')}, (1. - smoothstep(.26, .30 + a, u)) * smoothstep(.16, .2, y) * .85); c += ${hex('#ffdf9f')} * .22 * exp(-u * 2.2) * y;
    float s = .5 + .5 * sin(p.x * .7 + p.y * .5 - dot(V, tx) * 3.); c = mix(c, ${hex('#56565a')}, .30 * s * s + .5 * F); c = mix(c, ${hex('#e9e4d6')}, .30 * exp(-pow((p.y + V.y * .8 - 1.9) * 3.2, 2.)) * (.4 + .6 * s));
    c = mix(c, ${hex('#c9bb9d')}, mLine(p.x, 1.45, .05)); c = mix(c, ${hex('#2a2622')}, 1. - mStep(.10, p.y)); c = mix(c, ${hex('#b7a98a')}, mLine(p.y - 2.5, 40., .06));` },
  shopWin: { lit: false, code: `
    /* 金光櫥窗：中間最亮，往邊緣平滑變深 */
    vec2 e = vMU - vec2(.5, .42); float k = exp(-dot(e * vec2(1.7, 1.5), e * vec2(1.7, 1.5)) * 3.2); c = mix(${hex('#8a5214')}, ${hex('#ffb94a')}, k); c = mix(c, ${hex('#fff0bd')}, smoothstep(.55, 1., k) * .85); c = mix(c, vec3(.8, .74, .62), .35 * F); c = mix(c, ${hex('#d9c7a0')}, step(vMU.y, .06));` },
  screen: { lit: false, code: `
    /* 橫式螢幕：只有抽象的紫藍漸層 */
    vec2 u = vMU; float w = .5 + .5 * sin(u.x * 5.1 + 1.7 * sin(u.y * 3. + .6)), q = .5 + .5 * sin(u.x * 8.3 - u.y * 4. + 2.); c = mix(${hex('#3a2c86')}, ${hex('#8f4fb8')}, w); c = mix(c, ${hex('#3f7fd0')}, .55 * q * q); c = mix(c, ${hex('#e58fc4')}, .45 * exp(-dot(u - vec2(.66, .5), (u - vec2(.66, .5)) * vec2(9., 5.)) * 2.)); c *= .9 + .2 * u.y; vec2 e = min(u, 1. - u); c *= smoothstep(.0, .03, min(e.x * 3., e.y));` },
  beads: { lit: false, code: `
    /* 一整條暖白小燈珠 */
    float a = max(fwidth(p.x), 1e-5) / .11, d = length(vec2((fract(p.x / .11) - .5) * .11, (vMU.y - .5) * .12)), k = 1. - smoothstep(.020, .034, d); k = mix(k, .55, smoothstep(.3, .9, a)); c = mix(${hex('#c9b56e')}, ${hex('#fffbe6')}, k);` },
  silverCeil: { lit: false, code: `
    /* 銀白亮面金屬條，會拉出長長的倒影；圓嵌燈 */
    float id = floor(p.y / .3), h = mHash(vec2(id, 4.)); vec2 w = vMW.xz + R.xz / max(abs(R.y), .12) * 2.6; float m = .5 + .5 * sin(w.x * 1.15 + .5 * sin(w.y * .8)), m2 = .5 + .5 * sin(w.x * .47 + 1.); c = mix(${hex('#8e9192')}, ${hex('#d5d7d6')}, .30 + .50 * m * m + .08 * h); c = mix(c, ${hex('#e2b53c')}, .38 * smoothstep(.72, 1., m2)); c = mix(c, vec3(1., .99, .96), .35 * smoothstep(.8, 1., m)); c = mix(c, ${hex('#5c5e5e')}, mLine(p.y, .3, .012) * .8);
    vec2 q = vec2(fract(p.x / 1.5 + .25) - .5, fract(p.y / 1.5 + .5) - .5) * 1.5; float r0 = length(q), a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7; c += .22 * exp(-r0 * 5.); c = mix(c, ${hex('#a9a9a4')}, 1. - smoothstep(.125, .125 + a, r0)); c = mix(c, ${hex('#fffdf4')}, 1. - smoothstep(.095, .095 + a, r0)); c = min(c, vec3(1.));` },
  sparkle: { lit: false, code: `
    /* 黑色亮面板，乾淨的銀色小亮點，越往下越密 */
    c = ${hex('#0e0f13')} + vec3(.10, .11, .13) * (.25 * mSweep(V, mTan(N), p.x * .4) + F); float a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7;
    for (int i = 0; i < 2; i++) { float s = i == 0 ? .16 : .09; vec2 q = p / s + float(i) * 7.3, id = floor(q), f = fract(q) - .5; float h = mHash(id + 11.), g = mHash(id + 37.); vec2 o = (vec2(h, g) - .5) * .6; float rr = (.005 + .006 * g * g), d = length(f - o) * s, k = (1. - smoothstep(rr, rr + a, d)) * min(1., rr * rr * 4. / (a * a)); k *= step(.42 + .34 * smoothstep(.6, 2.6, p.y), h) * (.45 + .55 * (.5 + .5 * sin(h * 40. + dot(V, mTan(N)) * 9.))); c = mix(c, vec3(.93, .95, 1.), k); }
    c = mix(c, ${hex('#33353a')}, mLine(p.x, 1.5, .012));` },
  glossYellow: { lit: false, code: `
    /* 亮面金黃大板：深灰分割線、柔和的倒影、圓燈 */
    vec2 sz = vec2(2.5, 1.75), q = p / sz, id = floor(q), f = (fract(q) - .5) * sz; float h = mHash(id); vec2 w = vMW.xz + R.xz / max(abs(R.y), .15) * 2.4; float m = .5 + .5 * sin(w.x * 2.1 + 1.5 * sin(w.y * 1.7 + h * 2.)), n = .5 + .5 * sin(w.y * 2.6 + 1.3 * sin(w.x * 1.1));
    c = mix(${hex('#b98f16')}, ${hex('#dcb52c')}, .35 + .4 * m + .15 * h); c = mix(c, ${hex('#f7e6a0')}, .50 * smoothstep(.62, 1., m * n)); float r0 = length(f), a = max(fwidth(p.x) + fwidth(p.y), 1e-4) * .7; c = mix(c, ${hex('#fff6d0')}, .5 * exp(-r0 * 4.5)); c = mix(c, ${hex('#a88a2a')}, 1. - smoothstep(.20, .20 + a, r0)); c = mix(c, ${hex('#fffdf2')}, 1. - smoothstep(.165, .165 + a, r0));
    c = mix(c, ${hex('#4a4740')}, max(mLine(p.x, sz.x, .07), .75 * mLine(p.y, sz.y, .025)));` },
  whiteCeil: { lit: false, code: `
    /* 灰白天花：長方形燈一排排，中間細縫 */
    c = ${hex('#bdbbb3')}; vec2 sz = vec2(2.4, 2.6);
    #ifdef M_LAMPZ
      vec2 o = p.yx;
    #else
      vec2 o = p;
    #endif
    vec2 q = o / sz, f = abs(fract(q) - .5) * sz; float a = max(fwidth(o.x) + fwidth(o.y), 1e-4) * .7, d = length(max(f - vec2(.62, .14), 0.)); c = mix(c, ${hex('#f1efe4')}, .55 * exp(-d * 3.4)); c = mix(c, ${hex('#8f8d86')}, max(mLine(o.x - .6, 1.2, .012), mLine(o.y, 1.3, .012)) * .6); float b = max(f.x - .62, f.y - .14); c = mix(c, ${hex('#a3a29c')}, 1. - smoothstep(.03, .03 + a, b)); c = mix(c, ${hex('#fffef8')}, 1. - smoothstep(0., a, b)); c = mix(c, ${hex('#d9c98a')}, .22 * F);` },
  shutter: { code: `float per = .105, v = p.y / per, fd = mFade(p.y, per), s = .5 + .5 * cos(fract(v) * 6.28318); c = ${hex('#a3a39e')} * (1. + fd * (.16 * s - .10)); c = mix(c, ${hex('#62625f')}, mLine(p.y, per, .012) * .7); c *= .84 + .2 * smoothstep(0., 2.4, p.y); add = vec3(.95, .97, 1.) * (.02 + .07 * fd * s + .15 * F);` },
  limeBand: { lit: false, code: `c = mix(${hex('#a9c31c')}, ${hex('#f3ff7a')}, .5 + .5 * sin(clamp(vMU.y, 0., 1.) * 3.14159)); c = mix(c, ${hex('#ffffe0')}, .35 * smoothstep(.6, 1., sin(vMU.y * 3.14159)));` },
  whiteWall: { lit: false, code: `c = mix(${hex('#a5a39f')}, ${hex('#d6d4cf')}, smoothstep(0., 3.6, p.y)) * (.985 + .03 * mHash(floor(p / vec2(1.2, 1.4)))); c = mix(c, vec3(1., .99, .97), .10 * mSweep(V, mTan(N), p.x * .5) + .25 * F); c = mix(c, ${hex('#8d8b87')}, max(mLine(p.x, 1.2, .012), mLine(p.y, 1.4, .012)) * .7); c = mix(c, ${hex('#3b3a38')}, 1. - mStep(.15, p.y));` },
  blackSteel: { code: `c = ${hex('#3a3a38')} * (.9 + .2 * smoothstep(0., 2.2, p.y)); add = vec3(.9, .92, .95) * (.01 + .05 * mSweep(V, mTan(N), p.x) + .2 * F);` },
  band: { lit: false, uniforms: 1, code: `c = mBg * (.88 + .14 * sin(vMU.y * 3.14159)); float a = max(fwidth(vMU.y), 1e-4); c = mix(c, mFg, (1. - smoothstep(.09, .09 + a, abs(vMU.y - .24)))); c = mix(c, vec3(1.), .18 * F);` },
  pattern: { lit: false, uniforms: 1, code: `
    /* 自創花紋：四分之一圓弧隨機轉向，接成連續的金色水流線，交點放小菱形 */
    vec2 q = p / mSize, id = floor(q), f = fract(q); if (mHash(id + 3.) > .5) f.x = 1. - f.x; float a = max(fwidth(q.x) + fwidth(q.y), 1e-4) * .7;
    float d = min(length(f), length(f - 1.)), l = 0.; for (int i = 0; i < 3; i++) l = max(l, 1. - smoothstep(.022, .022 + a, abs(d - .36 - .14 * float(i))));
    vec2 e = abs(fract(q + .5) - .5); float m = 1. - smoothstep(.10, .10 + a, e.x + e.y); l = max(l * min(1., .05 / a), m);
    c = mix(mBg * (.9 + .2 * vMU.y), mFg, l); c = mix(c, vec3(1.), .12 * F);` },
};

const cache = new Map();
export function mat(name, opt = {}) {
  const D = DEF[name]; if (!D) { console.warn('沒有這種材質', name); return mat('mallWall', opt); }
  const motif = [0, 1, 2].includes(opt.motif) ? opt.motif : 0, bg = opt.bg || '#1f2a38', fg = opt.fg || '#d9ac52', size = opt.size || .5, key = [name, opt.tint ? 't' : '', opt.lamp === 'z' ? 'z' : '', opt.double ? 'd' : '', opt.geoUV ? 'u' : '', name === 'goldDeep' || D.motifs ? motif : '', D.uniforms ? bg + fg + size : ''].join('|');
  if (cache.has(key)) return cache.get(key);
  const m = D.lit === false ? new T.MeshBasicMaterial({ toneMapped: false }) : new T.MeshLambertMaterial(); m.name = name; m.dithering = true; m.vertexColors = !!opt.tint; if (opt.double) m.side = T.DoubleSide;
  if (D.glass) { m.transparent = true; m.depthWrite = false; }
  m.defines = {}; if (name === 'goldDeep' || D.motifs) m.defines.M_MOTIF = motif; if (opt.geoUV) m.defines.M_GEOUV = ''; if (opt.lamp === 'z') m.defines.M_LAMPZ = '';
  m.onBeforeCompile = s => {
    s.vertexShader = V_HEAD + s.vertexShader.replace('#include <project_vertex>', V_BODY + '#include <project_vertex>');
    let u = ''; if (D.uniforms) { s.uniforms.mBg = { value: new T.Color(bg) }; s.uniforms.mFg = { value: new T.Color(fg) }; s.uniforms.mSize = { value: size }; u = 'uniform vec3 mBg, mFg; uniform float mSize;\n'; }
    s.fragmentShader = u + COMMON + (D.pre || '') + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec3 mAdd; {' + HEAD + D.code + '\n diffuseColor.rgb *= c; diffuseColor.a *= alpha; mAdd = add; }').replace('#include <opaque_fragment>', 'outgoingLight += mAdd;\n#include <opaque_fragment>');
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
/** 自己的一份（可以調透明度，用完要 dispose） */
export function own(m) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; if (m.defines) c.defines = { ...m.defines }; c.name = m.name; c.transparent = true; return c; }
export const MAT_NAMES = Object.keys(DEF).filter(n => n !== 'pattern' && n !== 'band'), PANEL_KINDS = Object.keys(KIND);
export function panel(kind, w, h, opt = {}) { const P = new Parts(); if (!KIND[kind]) { console.warn('沒有這種面板', kind); kind = 'pattern'; } KIND[kind](P, w, h, opt); return P.build(kind); }
