// 販賣機的畫面，只有多人模式用。build(scene, SPOTS) 擺上，glow(v, on) 切換可以拿／冷卻中，tick(dt, sway) 讓頭上的問號動、被碰的那台晃，show(false) 收起來，remove() 拿掉。
// 位置來自 js/vend_spots.js 的 { x, z, yaw, area }，高度由 area 決定。機身一個、亮面一個 InstancedMesh，不管幾台都只有 2 次繪製。
import * as T from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/addons/loaders/DRACOLoader.js';
import { ZONES } from './layout.js';
/** 機身顏色輪流用：紫、藍綠、莓紅。避開黃牆、藍招牌、紅色的舊販賣機 */
export const SKINS = ['#7b4fc4', '#1f9c8c', '#b5437f'];
const BASE = new URL('../assets/', import.meta.url).href, ON = new T.Color(1, 1, 1), OFF = new T.Color(.2, .19, .27), clock = { value: 0 };
let file;
/** 只讀一次，道具的畫面也可以用：回傳 { 節點名: Object3D } */
export function items() {
  return file ??= (async () => {
    const g = new GLTFLoader(), d = new DRACOLoader(); d.setDecoderPath(new URL('../vendor/three/draco/', import.meta.url).href); d.setWorkerLimit(1); g.setDRACOLoader(d);
    try { const f = await g.loadAsync(BASE + 'items.glb'); return Object.fromEntries(f.scene.children.map(o => [o.name, o])); } catch (e) { file = null; throw e; } finally { d.dispose(); }
  })();
}
const patch = (m, f) => { m.onBeforeCompile = s => { s.uniforms.uT = clock; s.vertexShader = f(s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _tint; uniform float uT;')); }; return m; };
/** 機身：只有 _tint 是 1 的地方乘上這一台的顏色 */
const clay = () => patch(new T.MeshLambertMaterial({ vertexColors: true }), v => v.replace('#include <color_vertex>', 'vColor = color * mix(vec3(1.), instanceColor, _tint);'));
/** 亮面：_tint 是 1 的是頭上的問號，左右轉、上下浮，冷卻中收起來 */
const lamp = () => patch(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), v => v.replace('#include <begin_vertex>', `#include <begin_vertex>
if (_tint > .5) {
  float p = uT + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z, a = sin(p * 1.3) * .6, c = cos(a), s = sin(a);
  transformed = instanceColor.r < .5 ? vec3(0., 1.5, 0.) : vec3(c * position.x + s * position.z, position.y + sin(p * 2.2) * .05, c * position.z - s * position.x);
}`));
let root, body, panel, on = [], turn = 0, spots = [], moved = new Set(); const O = new T.Object3D(), I = new T.Object3D(); O.add(I);
/** 擺好第 v 台。w 是晃動 { x, rx, rz, s }：左右位移、前後傾、左右傾、高度倍率，以地面中心為支點 */
function put(v, w) { const s = spots[v]; O.position.set(s.x, ZONES[s.area].origin[1], s.z); O.rotation.y = s.yaw; I.position.x = w?.x || 0; I.rotation.set(w?.rx || 0, 0, w?.rz || 0); I.scale.y = w?.s ?? 1; O.updateMatrixWorld(); for (const m of [body, panel]) { m.setMatrixAt(v, I.matrixWorld); m.instanceMatrix.needsUpdate = true; } }
function clear() { if (!root) return; root.removeFromParent(); for (const m of [body, panel]) { m.dispose(); m.material.dispose(); } root = body = panel = null; on = []; spots = []; moved.clear(); }
export async function build(scene, list) {
  const my = ++turn, V = (await items()).vend; if (my !== turn) return null; // 載入時又換了一局
  clear(); const n = list.length, c = new T.Color(), mk = (name, mat) => { const m = new T.InstancedMesh(V.getObjectByName(name).geometry, mat, n); m.frustumCulled = false; return m; };
  root = new T.Group(); root.name = 'vend'; root.add(body = mk('body', clay()), panel = mk('panel', lamp())); on = list.map(() => true); spots = list;
  list.forEach((_, v) => { put(v); body.setColorAt(v, c.set(SKINS[v % SKINS.length])); panel.setColorAt(v, ON); });
  scene.add(root); return root;
}
/** 第 v 台：true 亮（可以拿），false 暗（冷卻中）。各台電腦照自己玩家的冷卻時間呼叫，狀態沒變就不做事 */
export function glow(v, yes) { yes = !!yes; if (!panel || !(v in on) || on[v] === yes) return; on[v] = yes; panel.setColorAt(v, yes ? ON : OFF); panel.instanceColor.needsUpdate = true; }
/** 每幀呼叫。sway(v) 回傳第 v 台的晃動，沒在晃回傳 null（js/item_view.js 的 sway）；不給就不晃 */
export function tick(dt, sway) {
  clock.value = (clock.value + dt) % 6283.2; if (!root?.visible || !sway) return;
  for (let v = 0; v < spots.length; v++) { const w = sway(v); if (w) { put(v, w); moved.add(v); } else if (moved.delete(v)) put(v); }
}
export function show(yes) { if (root) root.visible = !!yes; }
export function remove() { turn++; clear(); }
