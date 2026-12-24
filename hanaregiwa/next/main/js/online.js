// 友達との対戦。部屋で会う → キャラを選ぶ → 二人とも「準備OK」→ 一合ごとに、手を同時に明かす。画面のことは知らない（main.js が見せる）
// 手は、先に「封をした印」だけを渡し、二人とも決めてから中身を明かす。相手が選び終わるまでは、何度でも選びなおせる（封に番号 r をつけて、渡しなおす）
// どの封で決まりにするかは、先に部屋へ来た人が決めて知らせる（l）。そのときには両方の封が渡っているので、相手の手を見てから変えることはできない。時間の制限はない
// 斬り合いの結果は、二人の端末がそれぞれ同じ計算をして出す（dm.js のおかげで、どのブラウザでも同じ数になる）。念のため、毎回照らし合わせる
import { Link, digest } from './net.js?v=1224195349';
import { start, bout, after, resume, settled, RULE } from './fight.js?v=1224195349';
import { turnState, turnClip } from './turn.js?v=1224195349';
import { CAST, IDS } from './cast.js?v=1224195349';
export const VER = '14'; // 計算や決まりを変えたら上げる。版の違う二人は、同じ部屋で会えない
const MOVES = 'ktfhxbgsz_', int = (x, m = 1e6) => Number.isInteger(x) && x >= 0 && x <= m, salt = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
const sum = s => { const f = v => Math.round(v * 1e4) || 0, L = [...s.room, s.d, s.flip, f(s.off || 0), ...s.back, ...s.life, ...s.sp, ...s.og, ...s.q, ...s.fall, ...s.p.flatMap(p => Array.from(p, f))]; let h = 2166136261; for (const v of L) h = Math.imul(h ^ v, 16777619); return h >>> 0; };
export class Online {
  // on: lobby() 部屋の様子が変わった／start(who) 始まる／chosen() 相手が決めた／go(r,st,ids) 二人とも決めた／fix(st) 相手に合わせ直す／gone() 相手がいなくなった／quiet(b) 線が細い
  constructor(on) { this.on = on; this.link = null; this.foe = null; }
  enter(room, w) { this.leave(); Object.assign(this, { room, me: { w, ready: false }, foe: null, first: true, play: false, g: 0, n: 0, box: {}, still: false, road: '' }); this.join(); }
  join() { this.foe = null; this.play = false; this.me.ready = false; this.box = {}; const L = this.link = new Link(this.room, VER, { open: f => { if (L !== this.link) return; const was = this.play; this.first = f; this.foe = null; this.play = false; this.me.ready = false; this.box = {}; this.g = 0; this.send({ t: 'hi', w: this.me.w }); if (was) this.on.gone(); }, msg: d => L === this.link && this.recv(d), quiet: b => { if (L === this.link) { this.still = b; this.on.quiet(b); } }, road: r => { this.road = r; } }); }
  leave() { this.link?.close(); this.link = null; this.foe = null; this.play = false; }
  send(d) { this.link?.send(d); }
  /* ---- 部屋 ---- */
  next(w, d = 1) { return IDS[(IDS.indexOf(w) + d + IDS.length) % IDS.length]; }
  who(w) { this.me.w = w; this.me.ready = false; if (this.foe) { this.foe.ready = false; this.send({ t: 'w', w }); } }
  ready(b) { if (!this.foe || this.play) return; this.me.ready = b; this.send({ t: 'go', b }); this.on.lobby(); this.both(); }
  // 勝負が終わった：ロビーへ戻って、キャラを選び直せるようにする。先に戻った友達の「よし」やキャラの変更は、消さずに残しておく
  done() { if (!this.play) return; this.play = false; this.me.ready = false; this.mine = null; this.on.lobby(); this.both(); }
  // 途中でやめて、二人ともロビーへ戻る（部屋には、いたまま）
  stop() { if (!this.play) return; this.send({ t: 'q', g: this.g }); this.halt(); }
  halt() { this.play = false; this.me.ready = false; if (this.foe) this.foe.ready = false; Object.assign(this, { mine: null, lock: null }); }
  both() { if (!this.first || !this.me.ready || !this.foe?.ready || this.play) return; const p = [this.me.w, this.foe.w]; this.send({ t: 'start', g: this.g + 1, p }); this.begin(this.g + 1, p); }
  begin(g, p) { const i = this.first ? 0 : 1; Object.assign(this, { g, n: 0, play: true, mine: null, lock: null, told: {}, rev: 0, sp: [RULE.sp0, RULE.sp0], og: [0, 0], arms: p.map(w => CAST[w].arm) }); this.me = { w: p[i], ready: false }; this.foe = { w: p[1 - i], ready: false }; for (const k in this.box) if (+k.split('.')[0] < g) delete this.box[k]; this.on.start([this.me.w, this.foe.w]); }
  /* ---- 一合 ---- */
  see(s) { return this.first ? s : turnState(s); } // 計算の並び（0=先の人）から、この画面の並び（0=自分）へ
  round() { this.st = start(this.arms, this.sp, undefined, this.og); /* 必殺ゲージと、超必殺を使ったかどうかは、次のラウンドへ持ち越す */ this.last = null; this.mark = sum(this.st); return this.see(this.st); }
  at(e) { const R = this.last, s = this.st; if (!R) return s; const t = R.to + e / 1000; return t >= R.end - .012 ? settled(R) : resume(R, t); } // e=前の一合が決まってから進んだ時（ミリ秒）
  turn() { this.fixed = false; if (this.box[this.key]?.r) this.on.chosen(); } // 次の手を選べるようになった
  get key() { return this.g + '.' + this.n; }
  get free() { return this.play && !this.lock; } // まだ選びなおせる
  async pick(m, e) { if (!this.free) return; const k = this.key, q = this.mine = { m, e: Math.min(99999, Math.max(0, Math.round(e))), s: salt(), r: ++this.rev }, h = await digest(`${k}|${q.r}|${m}|${q.e}|${q.s}`); if (this.mine !== q || this.lock || k !== this.key) return; this.told[q.r] = q; this.send({ t: 'c', k, r: q.r, h, x: this.mark }); this.step(); }
  step() {
    const b = this.box[this.key], w = this.mine; if (!this.play || !b?.r) return;
    if (!this.lock) { if (!this.first || !w || !this.told[w.r]) return; if (b.x !== this.mark && !this.fixed) { console.warn('結果が食い違ったので、先の人に合わせます', this.key); this.fixed = true; this.send({ t: 'f', k: this.key, s: { ...this.st, p: this.st.p.map(p => Array.from(p)) } }); this.last = null; }
      this.lock = { a: w.r, b: b.r }; this.send({ t: 'l', k: this.key, a: w.r, b: b.r, m: w.m, e: w.e, s: w.s }); } // 二人の封がそろった：これで決まり
    if (!b.m) return; const q = this.told[this.first ? this.lock.a : this.lock.b];
    const e = Math.max(q.e, b.e), st = this.at(e), ids = this.first ? [q.m, b.m] : [b.m, q.m], R = bout(st, ids), i = this.first; delete this.box[this.key]; this.n++; Object.assign(this, { mine: null, lock: null, told: {}, rev: 0 }); this.last = R.win < 0 ? R : null; this.st = R.win < 0 ? after(R) : this.st; if (R.win >= 0) { this.sp = R.sp.map(n => Math.max(n, RULE.sp0)); this.og = R.og.slice(); } this.mark = sum(this.st); const r = i ? R : turnClip(R); r.next = R.win < 0 ? this.see(this.st) : null; this.on.go(r, this.see(st), [q.m, b.m]);
  }
  async recv(d) { // 届いたものは、形を確かめてから使う
    if (!d || typeof d !== 'object') return; const w = CAST[d.w] ? d.w : null;
    if (d.t === 'hi' && w) { this.foe = { w, ready: false }; this.on.lobby(); }
    else if (!this.foe) return; else if (d.t === 'w' && w) { this.foe = { w, ready: false }; if (!this.play) { this.me.ready = false; this.on.lobby(); } }
    else if (d.t === 'go') { this.foe.ready = !!d.b; if (!this.play) { this.on.lobby(); this.both(); } }
    else if (d.t === 'start' && !this.first && int(d.g) && d.g > this.g && Array.isArray(d.p) && d.p.length === 2 && d.p.every(x => CAST[x])) this.begin(d.g, d.p);
    else if (d.t === 'c' && /^\d+\.\d+$/.test(d.k) && int(d.r, 9999) && /^[0-9a-f]{64}$/.test(d.h)) { const now = d.k === this.key && this.play, [g, n] = d.k.split('.').map(Number); if (now ? this.lock : g < this.g || g === this.g && n < this.n) return; /* もう決まったあとの選びなおしは、使わない */ const b = this.box[d.k] ||= { h: {}, r: 0 }; if (d.r <= b.r) return; b.h[d.r] = d.h; b.r = d.r; b.x = d.x; if (now) { this.on.chosen(); this.step(); } }
    else if ((d.t === 'l' || d.t === 'r') && d.k === this.key && this.play && typeof d.m === 'string' && d.m.length === 1 && MOVES.includes(d.m) && int(d.e) && typeof d.s === 'string') { // l=先の人が決まりを知らせ、中身も明かす r=それを受けて、あとの人が明かす
      const b = this.box[d.k], l = d.t === 'l'; if (!b || b.m || l === this.first || (l ? this.lock || !this.told[d.b] : !this.lock)) return; const r = l ? d.a : this.lock.b; if (!b.h[r] || await digest(`${d.k}|${r}|${d.m}|${d.e}|${d.s}`) !== b.h[r]) return console.warn('封と中身が違う'); if (d.k !== this.key || b.m) return;
      if (l) { this.lock = { a: d.a, b: d.b }; const q = this.told[d.b]; this.send({ t: 'r', k: d.k, m: q.m, e: q.e, s: q.s }); } Object.assign(b, { m: d.m, e: d.e }); this.step(); }
    else if (d.t === 'f' && d.k === this.key && Array.isArray(d.s?.p)) { this.st = { ...d.s, p: d.s.p.map(p => Float64Array.from(p)) }; this.last = null; this.fixed = true; this.on.fix(this.see(this.st)); this.step(); }
    else if (d.t === 'q' && d.g === this.g && this.play) { this.halt(); this.on.back(); }
    else if (d.t === 'bye') { const was = this.play; this.link?.close(); this.join(); this.on.gone(was); }
  }
}
