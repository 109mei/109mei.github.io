// 友達との対戦。部屋で会う → キャラを選ぶ → 二人とも「準備OK」→ 一合ごとに、手を同時に明かす。画面のことは知らない（main.js が見せる）
// 手は、先に「封をした印」だけを渡し、二人とも決めてから中身を明かす。相手が選び終わるまでは、何度でも選びなおせる（封に番号 r をつけて、渡しなおす）
// どの封で決まりにするかは、先に部屋へ来た人が決めて知らせる（l）。そのときには両方の封が渡っているので、相手の手を見てから変えることはできない。時間の制限はない
// 斬り合いの結果は、二人の端末がそれぞれ同じ計算をして出す（dm.js のおかげで、どのブラウザでも同じ数になる）。念のため、毎回照らし合わせる
import { Link, digest } from './net.js?v=12250218';
import { start, bout, after, resume, settled, RULE } from './fight.js?v=12250218';
import { turnState, turnClip } from './turn.js?v=12250218';
import { CAST, IDS } from './cast.js?v=12250218';
export const VER = '19'; // 計算や決まりを変えたら上げる。版の違う二人は、同じ部屋で会えない
const MOVES = 'ktfhxbgsz_', int = (x, m = 1e6) => Number.isInteger(x) && x >= 0 && x <= m, salt = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
const sum = s => { const f = v => Math.round(v * 1e4) || 0, L = [...s.room, s.d, s.flip, f(s.off || 0), ...s.back, ...s.life, ...s.sp, ...s.og, ...s.q, ...s.fall, ...s.p.flatMap(p => Array.from(p, f))]; let h = 2166136261; for (const v of L) h = Math.imul(h ^ v, 16777619); return h >>> 0; };
const bank = { get() { try { const s = JSON.parse(sessionStorage.getItem('hng-match')); return s && Date.now() - s.at < 18e5 ? s : null; } catch { return null; } }, set(s) { try { s ? sessionStorage.setItem('hng-match', JSON.stringify({ ...s, at: Date.now() })) : sessionStorage.removeItem('hng-match'); } catch { } } }; // ページを開き直しても、試合の途中から続けられるように取っておく
const pack = st => ({ ...st, p: st.p.map(p => Array.from(p)) }), nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite), two = a => Array.isArray(a) && a.length === 2;
const sound = (s, n = start(['kata', 'kata']).p[0].length) => !!s && two(s.p) && s.p.every(p => nums(p, n)) && ['life', 'sp', 'fall', 'back', 'og', 'room'].every(k => nums(s[k], 2)) && two(s.q) && two(s.w);
const gist = (s, won) => [s.life, s.sp, s.og, s.fall, s.room, won].join('|'); // 決まりの上での様子（姿勢の細かい違いは入れない）
const HOLD = 400, SHUT = 300, LONG = 4000; // 二人の手がそろってから、HOLD ミリ秒だれも選びなおさなければ決まり（押し間違いを直せる。回線の遅れで、選びなおしが間に合わないこともなくなる）。あとの人は、選びなおしが届くまでの分だけ早く SHUT で締め切る。選びなおし続けても、LONG で決まり
export class Online {
  // on: lobby() 部屋の様子が変わった／start(who) 始まる／chosen() 相手が決めた／shut() 二人とも決まり、もう選びなおせない／go(r,st,ids) 二人とも決めた／fix(st) 相手に合わせ直す／gone() 相手がいなくなった／quiet(b) 線が細い／away() 試合の途中で、友達が消えた（もどるのを待つ）／resume({who,won,rest}) 試合の途中から再開
  constructor(on) { this.on = on; this.link = null; this.foe = null; }
  enter(room, w) { const s = bank.get(); this.leave(); this.hold = s?.room === room && s.id !== this.ended && CAST[s.p?.[0]] && CAST[s.p?.[1]] && (s.rest || sound(s.st)) ? s : null; bank.set(this.hold); Object.assign(this, { room, me: { w, ready: false }, foe: null, first: true, play: false, g: 0, n: 0, box: {}, still: false, road: '', old: false }); this.join(); }
  join() { this.foe = null; this.play = false; this.me.ready = false; this.box = {}; const L = this.link = new Link(this.room, VER, { open: f => { if (L !== this.link) return; const was = this.play, s = this.hold ||= this.snap(); this.old = false; this.first = f; this.foe = null; this.play = false; this.me.ready = false; this.box = {}; this.g = 0; this.send({ t: 'hi', w: this.me.w, m: s ? { id: s.id, n: s.n, i: s.i } : null, x: this.ended || null }); if (s && was) this.on.away(); else if (was) this.on.gone(); }, msg: d => L === this.link && this.recv(d), quiet: b => { if (L === this.link) { this.still = b; this.on.quiet(b); } }, road: r => { this.road = r; }, old: () => { if (L === this.link && !this.foe && !this.old) { this.old = true; this.on.lobby(); } } }); }
  /* ---- 途中から続ける ---- 試合の今の様子を一枚にまとめ、進んでいる方（同じなら先の人）が相手へ渡して、二人とも同じ所から始め直す */
  snap() { if (!this.play || this.over) return null; const i = this.first ? 0 : 1, { id, g, n, won, rest, sp, og } = this; return { room: this.room, id, i, g, n, won: won.slice(), rest, sp: sp.slice(), og: og.slice(), p: i ? [this.foe?.w || this.pair[0], this.me.w] : [this.me.w, this.foe?.w || this.pair[1]], st: rest ? null : pack(this.last ? settled(this.last) : this.st) }; }
  keep() { bank.set(this.snap()); }
  close(id) { if (id) this.ended = id; this.hold = null; bank.set(null); } // この試合は、もう続けない
  meet(d) {
    let s = this.hold, o = d.m && typeof d.m.id === 'string' && d.m.id !== this.ended && int(d.m.n) ? d.m : null; const had = s; if (s && (d.x === s.id || o && (o.id !== s.id || o.i === s.i))) { s = o = null; }
    if (s && (!o || s.n > o.n || s.n === o.n && s.i === 0)) { this.send({ t: 'res', s: { ...s, i: 1 - s.i } }); this.restore(s); } else if (had && !s) { this.close(had.id); this.on.gone(true); }
  }
  restore(s) {
    const i = s.i; this.first = !i; Object.assign(this, { id: s.id, g: s.g, n: s.n, won: s.won.slice(), rest: s.rest, over: false, play: true, hold: null, mine: null, lock: null, last: null, fixed: false, told: {}, rev: 0, box: {}, sp: s.sp.slice(), og: s.og.slice(), pair: s.p.slice(), arms: s.p.map(w => CAST[w].arm), st: s.st && { ...s.st, p: s.st.p.map(p => Float64Array.from(p)) } }); this.me = { w: s.p[i], ready: false }; this.foe = { w: s.p[1 - i], ready: false };
    if (!s.rest) this.mark = sum(this.st); this.keep(); this.on.resume({ who: [this.me.w, this.foe.w], won: i ? [s.won[1], s.won[0]] : s.won.slice(), rest: s.rest });
  }
  back() { return this.see(this.st); }
  leave() { this.close(this.play ? this.id : this.hold?.id); this.link?.close(); this.link = null; this.foe = null; this.play = false; }
  send(d) { this.link?.send(d); }
  /* ---- 部屋 ---- */
  next(w, d = 1) { return IDS[(IDS.indexOf(w) + d + IDS.length) % IDS.length]; }
  who(w) { this.me.w = w; this.me.ready = false; if (this.foe) { this.foe.ready = false; this.send({ t: 'w', w }); } }
  ready(b) { if (!this.foe || this.play) return; this.me.ready = b; this.send({ t: 'go', b }); this.on.lobby(); this.both(); }
  // 勝負が終わった：ロビーへ戻って、キャラを選び直せるようにする。先に戻った友達の「よし」やキャラの変更は、消さずに残しておく
  done() { if (!this.play) return; this.play = false; this.me.ready = false; this.mine = null; this.on.lobby(); this.both(); }
  // 途中でやめて、二人ともロビーへ戻る（部屋には、いたまま）
  stop() { const id = this.play ? this.id : this.hold?.id; if (!id) return; this.send({ t: 'q', id }); this.halt(id); }
  halt(id) { this.close(id); this.play = false; this.me.ready = false; if (this.foe) this.foe.ready = false; Object.assign(this, { mine: null, lock: null }); }
  both() { if (!this.first || !this.me.ready || !this.foe?.ready || this.play) return; const p = [this.me.w, this.foe.w]; const id = salt(); this.send({ t: 'start', g: this.g + 1, p, id }); this.begin(this.g + 1, p, id); }
  begin(g, p, id) { const i = this.first ? 0 : 1; Object.assign(this, { id, won: [0, 0], rest: true, over: false, last: null, pair: p.slice(), g, n: 0, play: true, mine: null, lock: null, told: {}, rev: 0, sp: [RULE.sp0, RULE.sp0], og: [0, 0], arms: p.map(w => CAST[w].arm) }); this.me = { w: p[i], ready: false }; this.foe = { w: p[1 - i], ready: false }; for (const k in this.box) if (+k.split('.')[0] < g) delete this.box[k]; this.keep(); this.on.start([this.me.w, this.foe.w]); }
  /* ---- 一合 ---- */
  see(s) { return this.first ? s : turnState(s); } // 計算の並び（0=先の人）から、この画面の並び（0=自分）へ
  round() { this.rest = false; this.st = start(this.arms, this.sp, undefined, this.og); /* 必殺ゲージと、超必殺を使ったかどうかは、次のラウンドへ持ち越す */ this.last = null; this.mark = sum(this.st); this.keep(); return this.see(this.st); }
  at(e) { const R = this.last, s = this.st; if (!R) return s; const t = R.to + e / 1000; return t >= R.end - .012 ? settled(R) : resume(R, t); } // e=前の一合が決まってから進んだ時（ミリ秒）
  turn() { this.fixed = false; if (this.box[this.key]?.r) this.on.chosen(); } // 次の手を選べるようになった
  get key() { return this.g + '.' + this.n; }
  get free() { return this.play && !this.lock && !(!this.first && this.mine && this.box[this.key]?.r && performance.now() - this.mine.t > SHUT); }
  tell() { const k = this.key, q = this.mine; if (this.first || !q || !this.box[k]?.r) return; clearTimeout(this.tmS); this.tmS = setTimeout(() => { if (k === this.key && q === this.mine && this.play && !this.free) this.on.shut?.(); }, Math.max(0, q.t + SHUT + 5 - performance.now())); } // あとの人へ、締め切りを知らせる // まだ選びなおせる
  async pick(m, e) { if (!this.free) return; const k = this.key, q = this.mine = { m, e: Math.min(99999, Math.max(0, Math.round(e))), s: salt(), r: ++this.rev, t: performance.now() }, h = await digest(`${k}|${q.r}|${m}|${q.e}|${q.s}`); if (this.mine !== q || this.lock || k !== this.key) return; this.told[q.r] = q; this.send({ t: 'c', k, r: q.r, h, x: this.mark, y: gist(this.st, this.won) }); this.tell(); this.step(); }
  step() {
    const b = this.box[this.key], w = this.mine; if (!this.play || !b?.r) return;
    if (!this.lock) { if (!this.first || !w || !this.told[w.r]) return; const t = performance.now(); b.met ||= t; const left = Math.min(Math.max(w.t, b.at) + HOLD, b.met + LONG) - t; clearTimeout(this.tmH); if (left > 2) { this.tmH = setTimeout(() => this.step(), left); return; }
      if (b.y !== gist(this.st, this.won)) { console.warn('決まりの上での結果が食い違ったので、先の人の様子から始め直します', this.key); const s = { ...this.snap(), n: this.n + 1 }; /* 番号を進めて、前の様子で選んだ手が、あとから届いても使わないようにする */ this.send({ t: 'res', s: { ...s, i: 1 } }); this.restore(s); return; }
      if (b.x !== this.mark && !this.fixed) { console.warn('結果が食い違ったので、先の人に合わせます', this.key); this.fixed = true; this.send({ t: 'f', k: this.key, s: { ...this.st, p: this.st.p.map(p => Array.from(p)) } }); this.last = null; }
      this.lock = { a: w.r, b: b.r }; this.on.shut?.(); this.send({ t: 'l', k: this.key, a: w.r, b: b.r, m: w.m, e: w.e, s: w.s }); } // 二人の封がそろった：これで決まり
    if (!b.m) return; const q = this.told[this.first ? this.lock.a : this.lock.b];
    const e = Math.max(q.e, b.e), st = this.at(e), ids = this.first ? [q.m, b.m] : [b.m, q.m], R = bout(st, ids), i = this.first; delete this.box[this.key]; this.n++; Object.assign(this, { mine: null, lock: null, told: {}, rev: 0 }); this.last = R.win < 0 ? R : null; this.st = R.win < 0 ? after(R) : this.st; if (R.win >= 0) { this.rest = true; if (R.win < 2) this.won[R.win]++; this.over = Math.max(...this.won) >= 2; this.sp = R.sp.map(n => Math.max(n, RULE.sp0)); this.og = R.og.slice(); } this.mark = sum(this.st); if (this.over) this.close(this.id); else this.keep(); const r = i ? { ...R, ev: R.ev.slice() } : turnClip(R); r.to0 = R.to; /* 画面の側は、見せる都合で to や ev を書きかえる。計算に使う R は渡さない */ r.next = R.win < 0 ? this.see(this.st) : null; this.on.go(r, this.see(st), [q.m, b.m]);
  }
  async recv(d) { // 届いたものは、形を確かめてから使う
    if (!d || typeof d !== 'object') return; const w = CAST[d.w] ? d.w : null;
    if (d.t === 'hi' && w) { this.foe = { w, ready: false }; this.meet(d); this.on.lobby(); }
    else if (d.t === 'res') { const s = d.s; if (!s || typeof s.id !== 'string' || s.id === this.ended || this.hold && s.id !== this.hold.id || this.play && (this.first || s.id !== this.id) || s.i !== 0 && s.i !== 1 || !int(s.g) || !int(s.n) || !two(s.p) || !s.p.every(x => CAST[x]) || !nums(s.won, 2) || !nums(s.sp, 2) || !nums(s.og, 2) || !s.rest && !sound(s.st)) return; this.restore({ room: this.room, id: s.id, i: s.i, g: s.g, n: s.n, won: s.won, rest: !!s.rest, sp: s.sp, og: s.og, p: s.p, st: s.rest ? null : s.st }); }
    else if (d.t === 'over') { if (this.play && !this.over && d.id === this.id) { this.halt(this.id); this.on.back('友達の画面では、勝負がついていました。'); } }
    else if (!this.foe) return; else if (d.t === 'w' && w) { this.foe = { w, ready: false }; if (!this.play) { if (this.me.ready) this.send({ t: 'go', b: false }); this.me.ready = false; this.on.lobby(); } }
    else if (d.t === 'go') { this.foe.ready = !!d.b; if (!this.play) { this.on.lobby(); this.both(); } }
    else if (d.t === 'start' && !this.first && int(d.g) && d.g > this.g && Array.isArray(d.p) && d.p.length === 2 && d.p.every(x => CAST[x]) && typeof d.id === 'string') { if (this.play || !this.me.ready || d.p[1] !== this.me.w) { this.ended = d.id; this.send({ t: 'q', id: d.id }); } else this.begin(d.g, d.p, d.id); }
    else if (d.t === 'c' && /^\d+\.\d+$/.test(d.k) && int(d.r, 9999) && /^[0-9a-f]{64}$/.test(d.h)) { const now = d.k === this.key && this.play, [g, n] = d.k.split('.').map(Number); if (g === this.g && n >= this.n && (this.over || !this.play && this.id === this.ended)) this.send({ t: 'over', id: this.id }); if (now ? this.lock : g < this.g || g === this.g && n < this.n) return; /* もう決まったあとの選びなおしは、使わない */ const b = this.box[d.k] ||= { h: {}, r: 0 }; if (d.r <= b.r) return; b.h[d.r] = d.h; b.r = d.r; b.x = d.x; b.y = d.y; b.at = performance.now(); if (now) { this.on.chosen(); this.tell(); this.step(); } }
    else if ((d.t === 'l' || d.t === 'r') && d.k === this.key && this.play && typeof d.m === 'string' && d.m.length === 1 && MOVES.includes(d.m) && int(d.e) && typeof d.s === 'string') { // l=先の人が決まりを知らせ、中身も明かす r=それを受けて、あとの人が明かす
      const b = this.box[d.k], l = d.t === 'l'; if (!b || b.m || l === this.first || (l ? this.lock || !this.told[d.b] : !this.lock)) return; const r = l ? d.a : this.lock.b; if (!b.h[r] || await digest(`${d.k}|${r}|${d.m}|${d.e}|${d.s}`) !== b.h[r]) return console.warn('封と中身が違う'); if (d.k !== this.key || b.m) return;
      if (l) { this.lock = { a: d.a, b: d.b }; const q = this.told[d.b]; this.send({ t: 'r', k: d.k, m: q.m, e: q.e, s: q.s }); } Object.assign(b, { m: d.m, e: d.e }); this.step(); }
    else if (d.t === 'f' && d.k === this.key && Array.isArray(d.s?.p)) { this.st = { ...d.s, p: d.s.p.map(p => Float64Array.from(p)) }; this.last = null; this.fixed = true; this.on.fix(this.see(this.st)); this.step(); }
    else if (d.t === 'q' && typeof d.id === 'string' && d.id === (this.play ? this.id : this.hold?.id)) { this.halt(d.id); this.on.back(); }
    else if (d.t === 'bye') { const was = this.play, s = this.hold ||= this.snap(); this.link?.close(); this.join(); if (s) this.on.away(); else this.on.gone(was); }
  }
}
