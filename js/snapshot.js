// 連線用的封包：把一局的狀態壓小。只管打包和解開，不懂網路也不懂房間。
// 全站 1,725 個路人不會整包送：每位訪客只收到自己看得到的區、附近的人，近的每次送、遠的輪流送。
import { NET, ITEM } from './config.js';
const AMP = 40.7437, LIM = 1200, CM = 2.5; // 角度 256 等分；一個封包最多幾個位元組（不可靠通道，太大容易掉）；路人位置的精細度（公分）
export const KIND = { player: 1, crowd: 2, input: 3 };
const ang = v => Math.round(v * AMP) & 255, s8 = v => Math.max(-127, Math.min(127, Math.round(v * 127)));

/** 玩家狀態。w：房主的時鐘（毫秒）；t：比賽時間（秒，負的是倒數）；ack、age：收到你第幾號操作、之後又算了幾步（255＝還沒收到） */
export function packPlayers(sim, w, t, ack, age) {
  const P = sim.P, d = new DataView(new ArrayBuffer(11 + P.length * 15)); d.setUint8(0, KIND.player); d.setUint32(1, w); d.setInt16(5, Math.round(t * 100)); d.setUint16(7, ack); d.setUint8(9, age); d.setUint8(10, P.length); let o = 11;
  for (const p of P) { const i = p.i; d.setInt16(o, Math.round(sim.x[i] * 100)); d.setInt16(o + 2, Math.round(sim.z[i] * 100)); d.setUint8(o + 4, ang(sim.yaw[i])); d.setUint8(o + 5, Math.min(255, Math.hypot(sim.vx[i], sim.vz[i]) * 28)); d.setUint8(o + 6, Math.round(p.re * 255)); d.setUint8(o + 7, ang(p.ra)); d.setUint8(o + 8, (p.dash > 0 ? 1 : 0) | (p.stag > 0 ? 2 : 0) | (p.hard > 0 ? 8 : 0) | (p.press > 0 ? 16 : 0) | (p.jam ? 32 : 0) | (p.act ? 64 : 0)); d.setUint8(o + 9, p.rank); d.setUint16(o + 10, Math.min(65535, Math.round(p.left * 100))); d.setUint16(o + 12, Math.round(p.done * 100)); d.setUint8(o + 14, ITEM.kinds.indexOf(p.item) + 1); o += 15; }
  return d.buffer;
}
export function readPlayers(b, count) {
  const d = new DataView(b); if (b.byteLength !== 11 + count * 15 || d.getUint8(10) !== count) return null; const s = { w: d.getUint32(1), g: d.getInt16(5) / 100, ack: d.getUint16(7), age: d.getUint8(9), P: [] }; s.t = s.w;
  for (let k = 0, o = 11; k < count; k++, o += 15) { const f = d.getUint8(o + 8); s.P.push({ x: d.getInt16(o) / 100, z: d.getInt16(o + 2) / 100, yaw: d.getUint8(o + 4) / AMP, sp: d.getUint8(o + 5) / 28, re: d.getUint8(o + 6) / 255, ra: d.getUint8(o + 7) / AMP, dash: f & 1, stag: f & 2, hard: f & 8, press: f & 16, jam: f & 32, act: f & 64, rank: d.getUint8(o + 9), left: d.getUint16(o + 10) / 100, done: d.getUint16(o + 12) / 100, item: ITEM.kinds[d.getUint8(o + 14) - 1] || '' }); } return s;
}

/** 從某一區看得到的鄰區：四區（0～3）旁邊是手扶梯井（4～6），手扶梯井上下是兩個區 */
export const beside = a => a > 3 ? [a - 4, a - 3] : [a + 3, a + 4].filter(v => v > 3 && v < 7);
/** 在 a 區、離 (dx,dz) 這麼遠的人要不要送：0 不送、1 輪流送、2 每次送 */
export function level(a, ar, dx, dz) { const mine = ar === a; if (!mine && !beside(a).includes(ar)) return 0; const d = dx * dx + dz * dz; if (d < NET.near * NET.near) return 2; const far = !mine && ar < 4 ? NET.next : NET.far; return d < far * far ? 1 : 0; }
/** 座位 k 附近的路人，可能分成兩三包。每人 5 個位元組：編號差、位置（各 12 位元）、面向 5 位元、狀態 3 位元（變硬、讓開、後方人潮） */
export function packCrowd(sim, k, w, turn) {
  const i0 = sim.P[k].i, X = Math.round(sim.x[i0] * 100), Z = Math.round(sim.z[i0] * 100), a = sim.area[i0], out = []; let u = null, o = 0, last = 0;
  const open = () => { u = new Uint8Array(LIM); const d = new DataView(u.buffer); d.setUint8(0, KIND.crowd); d.setUint32(1, w); d.setInt16(5, X); d.setInt16(7, Z); o = 9; last = -1; }, shut = () => { if (u && o > 9) out.push(u.buffer.slice(0, o)); }; open();
  for (let i = 0; i < sim.n; i++) {
    const l = level(a, sim.area[i], sim.x[i] - sim.x[i0], sim.z[i] - sim.z[i0]); if (!l || l < 2 && (i + turn & 3)) continue;
    let g = i - last - 1; if (o + 5 + Math.floor(g / 255) > LIM) { shut(); open(); g = i; } while (g >= 255) { u[o++] = 255; g -= 255; } last = i;
    const x = Math.max(0, Math.min(4095, Math.round((sim.x[i] * 100 - X) / CM) + 2048)), z = Math.max(0, Math.min(4095, Math.round((sim.z[i] * 100 - Z) / CM) + 2048)); u[o++] = g; u[o++] = x >> 4; u[o++] = (x & 15) << 4 | z >> 8; u[o++] = z & 255; u[o++] = (ang(sim.yaw[i]) >> 3) << 3 | (sim.su[i] > 0 ? 4 : 0) | (sim.hd[i] > 0 ? 1 : 0) | (sim.fl[i] > .02 ? 2 : 0);
  }
  shut(); return out;
}
/** 每個人呼叫一次 f(編號, x, z, 面向, 被擠的樣子) */
export function readCrowd(b, n, f) { const u = new Uint8Array(b), d = new DataView(b); if (u.length < 9) return; const X = d.getInt16(5), Z = d.getInt16(7); let i = -1; for (let o = 9; o < u.length;) { while (u[o] === 255) { i += 255; o++; } if (o + 5 > u.length) return; i += u[o] + 1; if (i >= n) return; const x = u[o + 1] << 4 | u[o + 2] >> 4, z = (u[o + 2] & 15) << 8 | u[o + 3]; f(i, (X + (x - 2048) * CM) / 100, (Z + (z - 2048) * CM) / 100, ((u[o + 4] & 248) + 4) / AMP, u[o + 4] & 7); o += 5; } }

/** 訪客的操作。use 是用了幾次道具。open 是按了幾次開傘；flick 是甩了幾次（高 7 位元）和最後一次的方向（1 是右）。push 是到現在總共按了幾次擠（取 8 位元），掉一包也不會漏掉 */
export function packInput(seq, i, push, open = 0, flick = 0, use = 0) { const d = new DataView(new ArrayBuffer(11)); d.setUint8(10, use); d.setUint8(8, open); d.setUint8(9, flick); d.setUint8(0, KIND.input); d.setUint16(1, seq); d.setInt8(3, s8(i.mx)); d.setInt8(4, s8(i.mz)); d.setInt8(5, s8(i.rx)); d.setInt8(6, s8(i.rz)); d.setUint8(7, push); return d.buffer; }
export function readInput(b) { if (b.byteLength !== 11) return null; const d = new DataView(b); return { seq: d.getUint16(1), mx: d.getInt8(3) / 127, mz: d.getInt8(4) / 127, rx: d.getInt8(5) / 127, rz: d.getInt8(6) / 127, push: d.getUint8(7), open: d.getUint8(8), flick: d.getUint8(9), use: d.getUint8(10) }; }
