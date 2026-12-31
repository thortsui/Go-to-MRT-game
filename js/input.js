// 左手搖桿、右側滑動轉視角、鍵盤。搖桿防卡寫法照「Sheep year game」的 watchFingers：每次都用還在螢幕上的手指核對。
function watchFingers(lost) {
  const held = new Map(); let fresh = [], retry = []; const gone = p => { if (held.delete(p)) lost(p); }, has = (l, t) => [...l].some(q => q.identifier === t);
  const away = e => [...held].filter(([, t]) => t === null ? !e.touches.length : !has(e.touches, t)).map(([p]) => p);
  addEventListener('pointerdown', e => { if (!e.isTrusted) return; lost(e.pointerId); if (e.pointerType !== 'mouse') { held.set(e.pointerId, null); fresh.push(e); } }, true);
  addEventListener('touchstart', e => { for (const p of away(e)) gone(p);
    for (const t of e.changedTouches) { for (const [p, i] of [...held]) if (i === t.identifier) gone(p); let k = -1, m = 40; fresh.forEach((q, i) => { const d = Math.hypot(q.clientX - t.clientX, q.clientY - t.clientY); if (d < m) { m = d; k = i; } }); if (k >= 0) held.set(fresh.splice(k, 1)[0].pointerId, t.identifier); }
    const l = retry; retry = []; for (const f of l) f(); retry = []; if (e.touches.length === e.changedTouches.length) fresh = []; }, { capture: true, passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { const l = away(e); if (l.length) setTimeout(() => l.forEach(gone), 60); }, { capture: true, passive: true });
  return (e, f) => { if (e.isTrusted && e.pointerType !== 'mouse') retry.push(f); };
}
export class Input {
  /** buttons：按住型的技能鈕 [{ el, key, onDown }]，按著時 held 是 true；和搖桿用同一套防卡核對 */
  constructor({ zone, stick, look, onLook, onWheel, onPinch, buttons = [] }) {
    this.buttons = buttons; for (const b of buttons) { b.id = null; b.held = false; b.up = () => { b.id = null; b.held = b.kd = false; b.el.classList.remove('on'); }; }
   
    this.x = 0; this.y = 0; this.id = null; this.eye = null; this.keys = new Set(); const knob = stick.firstElementChild, R = 46; this.two = null;
    const put = (x, y) => { const l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; knob.style.transform = `translate(${x}px,${y}px)`; const m = Math.min(1, l / R), d = m < .12 ? 0 : m; this.x = l ? x / Math.hypot(x, y) * d : 0; this.y = l ? y / Math.hypot(x, y) * d : 0; };
    const end = this.end = () => { this.id = null; this.x = this.y = 0; knob.style.transform = ''; stick.style.left = stick.style.top = ''; }, eyeEnd = () => { this.eye = null; this.two = null; };
    const again = watchFingers(p => { if (p === this.id) end(); if (p === this.eye || p === this.two?.id) eyeEnd(); for (const b of buttons) if (p === b.id) b.up(); });
    for (const b of buttons) { const down = e => { if (e.button > 0) return; if (b.id !== null) return again(e, () => down(e)); e.preventDefault(); b.id = e.pointerId; try { b.el.setPointerCapture(e.pointerId); } catch { } b.held = true; b.el.classList.add('on'); b.onDown?.(); }; b.el.addEventListener('pointerdown', down); }
    const grab = e => { if (e.button > 0) return; if (this.id !== null) return again(e, () => grab(e)); e.preventDefault(); this.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch { } const b = zone.getBoundingClientRect(); this.ox = Math.max(b.left + 62, Math.min(b.right - 40, e.clientX)); this.oy = Math.min(b.bottom - 62, Math.max(b.top + 62, e.clientY)); stick.style.left = this.ox - b.left + 'px'; stick.style.top = this.oy - b.top + 'px'; put(e.clientX - this.ox, e.clientY - this.oy); };
    zone.addEventListener('pointerdown', grab);
    const peek = e => { if (e.button > 0) return; if (this.eye !== null) { if (onPinch && !this.two && e.pointerType === 'touch') { this.two = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 }; again(e, () => { if (this.eye === null) peek(e); }); return; } /* 舊手指其實已經不在時，由這根接手轉視角 */ return again(e, () => peek(e)); } e.preventDefault(); this.eye = e.pointerId; this.ex = e.clientX; this.ey = e.clientY; try { look.setPointerCapture(e.pointerId); } catch { } };
    look.addEventListener('pointerdown', peek); look.addEventListener('wheel', e => { e.preventDefault(); onWheel?.(e.deltaY); }, { passive: false });
    addEventListener('pointermove', e => { if (e.pointerId === this.id) { put(e.clientX - this.ox, e.clientY - this.oy); return; } if (e.pointerId !== this.eye && e.pointerId !== this.two?.id) return; if (e.pointerType === 'mouse' && !e.buttons) return eyeEnd();
      if (this.two) { if (e.pointerId === this.eye) { this.ex = e.clientX; this.ey = e.clientY; } else { this.two.x = e.clientX; this.two.y = e.clientY; } const d = Math.hypot(this.ex - this.two.x, this.ey - this.two.y); if (this.two.d) onPinch(this.two.d / d); this.two.d = d; return; } onLook(e.clientX - this.ex, e.clientY - this.ey); this.ex = e.clientX; this.ey = e.clientY; });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(n, e => { if (e.pointerId === this.id) end(); if (e.pointerId === this.eye || e.pointerId === this.two?.id) eyeEnd(); for (const b of buttons) if (e.pointerId === b.id) b.up(); });
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; for (const b of buttons) if (e.code === b.key && !b.kd) { b.kd = b.held = true; b.el.classList.add('on'); b.onDown?.(); } if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { this.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } }); addEventListener('keyup', e => { this.keys.delete(e.code); for (const b of buttons) if (e.code === b.key) { b.kd = false; if (b.id === null) b.up(); } });
    this.reset = () => { this.keys.clear(); end(); eyeEnd(); for (const b of buttons) b.up(); }; addEventListener('blur', this.reset); addEventListener('pagehide', this.reset); document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
    for (const n of ['gesturestart', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(n, e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false }); document.addEventListener('touchmove', e => { if (!e.target.closest?.('#panel,.scroll')) e.preventDefault(); }, { passive: false });
  }
  /** x 右、y 前，長度 0～1 */
  read() { const K = this.keys, k = (...a) => a.some(q => K.has(q)) ? 1 : 0, x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'); if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l }; } return { x: this.x, y: -this.y }; }
}
