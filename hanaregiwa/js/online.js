// 友達との対戦。部屋で会う → 剣士を選ぶ → 二人とも「立ち合う」→ 一合ごとに、手を同時に明かす。画面のことは知らない（main.js が見せる）
// 手は、先に「封をした印」だけを渡し、二人とも決めてから中身を明かす。相手の手を見てから選び直すことはできない。時間の制限はない
// 斬り合いの結果は、二人の端末がそれぞれ同じ計算をして出す（dm.js のおかげで、どのブラウザでも同じ数になる）。念のため、毎回照らし合わせる
import { Link, digest } from './net.js';
import { start, bout, after, resume, settled } from './duel.js';
import { turnState, turnClip } from './turn.js';
import { CAST, IDS } from './cast.js';
export const VER = '5'; // 計算や決まりを変えたら上げる。版の違う二人は、同じ部屋で会えない
const MOVES = 'kumjtovhxbgsyz_', int = (x, m = 1e6) => Number.isInteger(x) && x >= 0 && x <= m, salt = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
const sum = s => { const f = v => Math.round(v * 1e4) || 0, L = [s.bound ? 1 : 0, ...s.life, ...s.k.map(f), ...s.out.map(Number), ...s.lag.map(f), ...(s.sp || [0, 0]), ...(s.og || [0, 0]), ...(s.fall || [0, 0]), ...s.p.flatMap(p => Array.from(p, f))]; let h = 2166136261; for (const v of L) h = Math.imul(h ^ v, 16777619); return h >>> 0; };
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
  // 勝負が終わった：ロビーへ戻って、剣士を選び直せるようにする。先に戻った友達の「よし」や剣士の変更は、消さずに残しておく
  done() { if (!this.play) return; this.play = false; this.me.ready = false; this.mine = null; this.on.lobby(); this.both(); }
  both() { if (!this.first || !this.me.ready || !this.foe?.ready || this.play) return; const p = [this.me.w, this.foe.w]; this.send({ t: 'start', g: this.g + 1, p }); this.begin(this.g + 1, p); }
  begin(g, p) { const i = this.first ? 0 : 1; Object.assign(this, { g, n: 0, play: true, sp: [0, 0], arms: p.map(w => CAST[w].arm) }); this.me = { w: p[i], ready: false }; this.foe = { w: p[1 - i], ready: false }; for (const k in this.box) if (+k.split('.')[0] < g) delete this.box[k]; this.on.start([this.me.w, this.foe.w]); }
  /* ---- 一合 ---- */
  see(s) { return this.first ? s : turnState(s); } // 計算の並び（0=先の人）から、この画面の並び（0=自分）へ
  round() { this.st = start(this.arms, this.sp); /* 技の目盛りは、次の一本へ持ち越す */ this.last = null; this.mark = sum(this.st); this.mine = null; return this.see(this.st); }
  at(e) { const R = this.last, s = this.st; if (!R) return s; const t = R.to + e / 1000; return t >= R.end - .012 ? { ...settled(R), lag: s.lag.slice() } : resume(R, t, s.lag); } // e=前の一合が決まってから進んだ時（ミリ秒）
  turn() { this.mine = null; this.fixed = false; if (this.box[this.key]?.h) this.on.chosen(); } // 次の手を選べるようになった
  get key() { return this.g + '.' + this.n; }
  async pick(m, e) { if (this.mine || !this.play) return; const k = this.key, q = this.mine = { m, e: Math.min(99999, Math.max(0, Math.round(e))), s: salt() }, h = await digest(`${k}|${m}|${q.e}|${q.s}`); if (this.mine !== q) return; this.send({ t: 'c', k, h, x: this.mark }); q.told = true; this.step(); }
  step() {
    const b = this.box[this.key], q = this.mine; if (!b?.h || !q?.told) return; if (b.x !== this.mark && !this.fixed) { console.warn('結果が食い違ったので、先の人に合わせます', this.key); if (!this.first) return; this.fixed = true; this.send({ t: 'f', k: this.key, s: { ...this.st, q: null, v: null, p: this.st.p.map(p => Array.from(p)) } }); this.last = null; }
    if (!q.shown) { q.shown = true; this.send({ t: 'r', k: this.key, m: q.m, e: q.e, s: q.s }); } if (!b.m) return;
    const e = Math.max(q.e, b.e), st = this.at(e), ids = this.first ? [q.m, b.m] : [b.m, q.m], R = bout(st, ids), i = this.first; delete this.box[this.key]; this.n++; this.mine = null; this.last = R.win < 0 ? R : null; this.st = R.win < 0 ? after(R) : this.st; if (R.win >= 0) this.sp = R.sp.slice(); this.mark = sum(this.st); const r = i ? R : turnClip(R); r.next = R.win < 0 ? this.see(this.st) : null; this.on.go(r, this.see(st), [q.m, b.m]);
  }
  async recv(d) { // 届いたものは、形を確かめてから使う
    if (!d || typeof d !== 'object') return; const w = CAST[d.w] ? d.w : null;
    if (d.t === 'hi' && w) { this.foe = { w, ready: false }; this.on.lobby(); }
    else if (!this.foe) return; else if (d.t === 'w' && w) { this.foe = { w, ready: false }; if (!this.play) { this.me.ready = false; this.on.lobby(); } }
    else if (d.t === 'go') { this.foe.ready = !!d.b; if (!this.play) { this.on.lobby(); this.both(); } }
    else if (d.t === 'start' && !this.first && int(d.g) && d.g > this.g && Array.isArray(d.p) && d.p.length === 2 && d.p.every(x => CAST[x])) this.begin(d.g, d.p);
    else if (d.t === 'c' && /^\d+\.\d+$/.test(d.k) && /^[0-9a-f]{64}$/.test(d.h)) { const b = this.box[d.k] ||= {}; if (b.h) return; b.h = d.h; b.x = d.x; if (d.k === this.key && this.play) { this.on.chosen(); this.step(); } }
    else if (d.t === 'r' && typeof d.m === 'string' && d.m.length === 1 && MOVES.includes(d.m) && int(d.e) && typeof d.s === 'string') { const b = this.box[d.k]; if (!b?.h || b.m) return; if (await digest(`${d.k}|${d.m}|${d.e}|${d.s}`) !== b.h) return console.warn('封と中身が違う'); Object.assign(b, { m: d.m, e: d.e }); if (d.k === this.key) this.step(); }
    else if (d.t === 'f' && d.k === this.key && Array.isArray(d.s?.p)) { this.st = { ...d.s, p: d.s.p.map(p => Float64Array.from(p)) }; this.last = null; this.fixed = true; this.on.fix(this.see(this.st)); this.step(); }
    else if (d.t === 'bye') { const was = this.play; this.link?.close(); this.join(); this.on.gone(was); }
  }
}
