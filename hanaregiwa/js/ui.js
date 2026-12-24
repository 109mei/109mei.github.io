// 画面の部品：手札、体力と必殺ゲージ、短い言葉、題字、場面転換。動きは Anime.js
import { animate, stagger } from 'animejs';
import { SHAPE } from './motif.js?v=12250211';
import { TYPES } from './moves.js?v=12250211';
export const still = { calm: false }, setCalm = v => { still.calm = v; document.body.classList.toggle('calm', v); };
/* ---- 印と紋章 ---- 種類の印＝六角の金の台に一文字。紋章＝その人の柄（motif.js の形）を、金で打ち出したもの */
export const mark = y => TYPES[y] ? `<i class="ty" data-y="${y}">${TYPES[y].m}</i>` : '';
const badge = {}; let nth = null; export const setCrest = f => { nth = f; }; // f(武器)=柄の番号（cast.js の HUE から。main.js が渡す）
export function emblem(w) { // 紋章の絵（一度だけ描いて使い回す）
  if (badge[w]) return badge[w]; const k = nth?.(w) ?? 0, c = document.createElement('canvas'), x = c.getContext('2d'), Z = 96, S = SHAPE[k]; c.width = c.height = Z; if (!S) return ''; const put = (dx, dy, st, only) => { x.save(); x.translate(Z / 2 + dx, Z / 2 + dy); x.scale(Z * .42, -Z * .42); x.fillStyle = x.strokeStyle = st; x.lineCap = x.lineJoin = 'round'; (only || S.b)(x); x.restore(); }, g = (...c) => { const q = x.createLinearGradient(0, 1, 0, -1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
  for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3], [2, 4], [-2, 4]]) put(a, b, '#140b06'); put(0, 1.6, '#7b5220'); put(0, -1.2, '#fff0bd'); put(0, 0, g('#f8dc8e', '#d9a441', '#a56a22')); if (S.d) put(0, 0, '#5e3510d0', S.d); return badge[w] = c.toDataURL();
}
export const bead = w => `<i class="bd" style="background-image:url(${emblem(w)})"></i>`;
/* ---- 手札 ---- いつも同じ9枚。左=守る 中=攻める 右=必殺（スマホでは、上=必殺 中=攻める 下=守る）。
   絵は、その人がその技を出している一瞬（assets/card_武器.webp に9枚。tools/cards.py が書き出す）。左上=種類の印 右上=傷 その下=使うゲージ 下=名前 */
const ROWS = [['tec', [6, 7, 8]], ['atk', [0, 1, 2]], ['def', [3, 4, 5]]], RN = { tec: '必殺', atk: '攻める', def: '守る' }, KEY = 'JKLASDUIO', role = s => s > 5 ? 'tec' : s > 2 ? 'def' : 'atk'; // KEY=キーボードで押すときの文字
const got = new Set(), sheet = w => new URL(`../assets/card_${w}.webp?v=12250211`, import.meta.url).href;
export const loadIcons = async arms => { await Promise.all([...new Set(arms)].filter(a => !got.has(a)).map(async a => { const im = new Image(); im.src = sheet(a); await im.decode(); got.add(a); })); };
export const hearts = n => `<i class="ef life" role="img" aria-label="ダメージ${n}"><q>${n}</q></i>`, chips = (n, cls = 'ga') => `<i class="ct ${cls}" aria-hidden="true">${'<b></b>'.repeat(n)}</i>`;
const EF = { life: n => `<q>${n}</q>`, fall: () => '<em>崩す</em>', ga: () => '<b></b>' }, SAY = { life: n => `、ダメージ${n}`, fall: () => '、決まると相手が崩れる', ga: () => '、決まると必殺ゲージがたまる' };
export class Hand {
  constructor(el) { this.el = el; this.p = []; this.st = ''; }
  build(arm) {
    this.el.innerHTML = ROWS.map(([r, L]) => `<div class="rw ${r}" role="group" aria-label="${RN[r]}">${L.map(s => `<button class="card ${r}${s === 8 ? ' sup' : ''}" data-s="${s}"><span class="art" style="background-image:url(${sheet(arm)});background-position:${s % 3 * 50}% ${(s / 3 | 0) * 50}%"></span><span class="fr"></span><i class="ty"></i><i class="ef" aria-hidden="true"></i><i class="ct" aria-hidden="true"></i><span class="lb"><b class="nm"></b></span><kbd aria-hidden="true">${KEY[s]}</kbd></button>`).join('')}</div>`).join('');
    this.p = []; for (const b of this.el.querySelectorAll('.card')) this.p[+b.dataset.s] = b; this.lv = -1; this.st = ''; this.el.classList.remove('open', 'down');
  }
  // list=[{s,m,name,ty,ok,why,ef,c,lf,up}] 変わったところだけを描き直す lv=必殺ゲージ st=場面（open=相手が崩れた down=自分が崩れた） up=ためた力で強くなっている
  sync(list, lv = 0, st = '') {
    for (const o of list) { const b = this.p[o.s]; if (!b) continue; const q = s => b.querySelector(s), off = !o.ok, [ek, en] = o.ef, far = !off && !!o.far, z = [o.m, o.name, o.ty, off, ek, en, o.c, o.lf, far, !!o.up, o.fly].join(); if (b.z === z) continue; b.z = z; /* far=いまの間合いでは当たらない（相手が近づけば当たるので、押すことはできる） */
      b.dataset.m = o.m; for (const [k, v] of [['off', off], ['far', far], ['up', !!o.up]]) b.classList.toggle(k, v); b.setAttribute('aria-disabled', off); const t = q('.ty'); t.hidden = !o.ty; t.dataset.y = o.ty || ''; t.textContent = TYPES[o.ty]?.m || ''; const e = q('.ef'); e.className = 'ef ' + ek; e.innerHTML = EF[ek]?.(en) || ''; const c = q('.ct'); c.className = 'ct ' + (o.lf ? 'bl' : 'ga'); c.innerHTML = '<b></b>'.repeat(o.lf || o.c || 0); const n = q('.nm'); if (n.textContent !== o.name) { n.textContent = o.name; b.classList.toggle('lg', o.name.length > 5); }
      b.setAttribute('aria-label', o.name + (o.ty ? `、${TYPES[o.ty].n}` : '') + (SAY[ek]?.(en) || '') + (o.c ? `、必殺ゲージを${o.c}つ使う` : '') + (o.lf ? `、体力を${o.lf}つ使う` : '') + (off ? '。いまは出せない' : o.fly ? '。相手が小柄なので当たらない' : far ? '。いまの間合いでは届かない' : '')); }
    { const o = list.find(x => x.s === 8), b = this.p[8], q = o.ok ? 'fire' : ''; if (b.q !== q) { const was = b.q; b.q = q; b.classList.toggle('fire', q === 'fire'); if (q === 'fire' && was !== undefined && !still.calm) animate(b, { scale: [1.35, 1], duration: 460, ease: 'outBack(2.6)' }).then(() => { b.style.transform = ''; }); } }
    if (lv !== this.lv) { if (this.lv === 0 && lv > 0 && !still.calm) for (const s of [6, 7]) if (!this.p[s].classList.contains('off')) animate(this.p[s], { scale: [1.12, 1], duration: 340, ease: 'outBack(2.4)' }).then(() => { this.p[s].style.transform = ''; }); this.lv = lv; }
    if (st !== this.st) { this.st = st; for (const k of ['open', 'down']) this.el.classList.toggle(k, k === st); if (st === 'open' && !still.calm) animate(this.p.slice(0, 2), { scale: [1.16, 1], duration: 360, delay: stagger(60), ease: 'outBack(2.2)' }); }
  }
  touch(s, k = 'hold') { for (const [i, b] of this.p.entries()) b?.classList.toggle(k, i === s); } // hold=指がのっている札 peek=説明を出している札
  want(s) { for (const [i, b] of this.p.entries()) b?.classList.toggle('want', i === s); } // 練習で、押してほしい札
  enter() { const q = still.calm; animate(this.el, { translateY: [q ? 0 : 60, 0], opacity: [0, 1], duration: q ? 120 : 300, ease: q ? 'linear' : 'outCubic' }).then(() => { this.el.style.transform = ''; }); }
  mark(s, k) { for (const [i, b] of this.p.entries()) if (b) for (const c of ['sel', 'next']) b.classList.toggle(c, c === k && i === s); if (s === null || still.calm) return; const b = this.p[s]; animate(b, k === 'sel' ? { scale: [.88, 1.08, 1], duration: 240, ease: 'outBack(2)' } : { scale: [.95, 1.02, 1], duration: 160, ease: 'outQuad' }).then(() => { b.style.transform = ''; }); } // sel=出した手 next=ためた手
  no(s) { const b = this.p[s]; if (b && !still.calm) animate(b, { translateX: [0, -6, 6, -3, 0], duration: 220, ease: 'linear' }).then(() => { b.style.transform = ''; }); } // 出せない手を押した
  close() { animate(this.el, { translateY: 130, opacity: 0, duration: still.calm ? 1 : 240, ease: 'inQuad' }); }
  near(x, y) { let m = 26, s = null; for (const [i, b] of this.p.entries()) { if (!b) continue; const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < m) { m = d; s = i; } } return s; } // 札のすき間に触れても、いちばん近い札とみる
}
/* ---- 起きたことの短い言葉 ---- 当たった人の頭の上に出て、すぐ消える。who=した人（0自分 1相手 2両方 3案内） n=奪った命の数字なら1 */
export class Words {
  constructor(el) { this.p = Array.from({ length: 5 }, () => { const e = document.createElement('div'); e.className = 'tg'; e.hidden = true; el.append(e); return e; }); this.i = 0; }
  pop(x, y, text, who, n = 0, sub = '') { const e = this.p[this.i = (this.i + 1) % this.p.length]; e.className = `tg c${who}${n ? ' dm' : ''}`; e.innerHTML = (sub ? `<small>${sub}</small>` : '') + `<b>${text}</b>`; e.hidden = false; const h = e.offsetWidth / 2 + 8; x = Math.max(h, Math.min(innerWidth - h, x)); for (const o of this.p) if (o !== e && !o.hidden && performance.now() - o.t0 < 900 && Math.abs(o.x - x) < h + o.h - 12 && Math.abs(o.y - y) < 40) y = o.y + 42; /* 先に出ている言葉と重ねない */ Object.assign(e, { x, y, h, t0: performance.now() }); e.style.left = x + 'px'; e.style.top = y + 'px'; e.run?.cancel?.(); e.run = animate(e, still.calm ? { opacity: [1, 1, 0], duration: 1400, ease: 'linear' } : { opacity: [{ from: 0, to: 1, duration: 60 }, { to: 1, duration: 880 }, { to: 0, duration: 260 }], scale: [{ from: n ? 2.1 : 1.5, to: 1, duration: 170, ease: 'outExpo' }], translateY: [{ from: 6, to: 0, duration: 170 }, { to: 0, duration: 700 }, { to: -14, duration: 330 }], ease: 'linear' }); e.run.then(() => { e.hidden = true; }); }
  clear() { for (const e of this.p) e.hidden = true; }
}
/* ---- 体力と必殺ゲージ ---- 二人とも同じ形・同じ色。体力は十、必殺ゲージは三つに区切る */
// 斜めに傾けた棒（CSS の transform）を動かす。animate() は transform を書きかえて傾きを消すので、別の項目（scale・translate）で動かす
const pop_ = (e, K, duration, easing) => e.animate?.(K, { duration, easing });
export class Gauge {
  constructor(el) { this.el = el; el.innerHTML = `<div class="hd"><strong></strong><span class="won"><i></i><i></i></span><i class="ket" aria-label="決めた">OK</i></div><div class="lf" role="img"></div><div class="lo"><div class="tk" role="img"><small>必殺</small><span>${'<i></i>'.repeat(3)}</span></div><button type="button" class="ab" hidden></button></div><div class="sts"><b class="wl" hidden>壁際</b><b class="kz" hidden>崩れた</b><b class="og" role="img" aria-label="超必殺を出せる" hidden>超必殺</b></div>`; const q = s => el.querySelector(s); this.og = q('.og'); this.nm = q('strong'); this.lf = q('.lf'); this.kz = q('.kz'); this.tk = q('.tk'); this.fl = [...this.tk.querySelectorAll('i')]; this.wl = q('.wl'); this.ab = q('.ab'); this.lv = -1; this.n = 0; this.fa = false; }
  ket(on) { this.el.classList.toggle('done', on); if (on && !still.calm) animate(this.el.querySelector('.ket'), { scale: [1.8, 1], duration: 220, ease: 'outBack(2)' }); } muse(on) { this.el.classList.toggle('muse', on); } // オンライン：相手がもう決めた・まだ考えている
  wall(on) { if (this.wl.hidden === !on) return; this.wl.hidden = !on; if (on && !still.calm) animate(this.wl, { scale: [1.8, 1], duration: 260, ease: 'outBack(2)' }); }
  begin(name, _, n, won) { this.nm.textContent = name; this.lf.innerHTML = '<i><s></s></i>'.repeat(n); this.n = n; this.lv = -1; this.ou = this.fa = false; this.og.hidden = this.wl.hidden = this.kz.hidden = true; this.el.classList.remove('brink', 'low'); [...this.el.querySelectorAll('.won i')].forEach((e, i) => e.classList.toggle('on', i < won)); this.lf.setAttribute('aria-label', `体力 ${n}`); }
  // その人だけの力：紋章・名前・ためた数の粒。触れると、説明が出る（main.js） o=moves.js の OWN w=武器 q=いまの数
  own(o, q = 0, w = '') { this.ab.hidden = !o; if (!o) return; this.o = o; this.ab.innerHTML = `${bead(w)}<b>${o.n}</b>${o.max ? `<span>${'<i></i>'.repeat(o.max)}</span>` : ''}`; this.q = -1; this.stock(q, true); }
  stock(q, quick) { if (!this.o || q === this.q || q === undefined) return; const L = [...this.ab.querySelectorAll('span i')]; this.q = q; L.forEach((e, i) => { const on = i < q; if (on !== e.classList.contains('on')) { e.classList.toggle('on', on); if (on && !quick && !still.calm) animate(e, { scale: [2.6, 1], duration: 360, ease: 'outBack(2)' }); } }); this.ab.classList.toggle('full', this.o.max > 0 && q >= this.o.max); this.ab.setAttribute('aria-label', `${this.o.n}${this.o.max ? ` ${q}` : ''}。触れると説明`); }
  won(n) { [...this.el.querySelectorAll('.won i')].forEach((e, i) => { const on = i < n; if (on && !e.classList.contains('on') && !still.calm) animate(e, { scale: [3, 1], duration: 420, ease: 'outBack(2)' }); e.classList.toggle('on', on); }); }
  // 減った分は、いちど白く光ってから、赤く残って消える
  life(n, quick) { const P = [...this.lf.children], a = this.n; this.n = n; this.lf.setAttribute('aria-label', `体力 ${n}`); this.el.classList.toggle('low', n <= 3); P.forEach((e, i) => { const off = i >= n; if (off === e.classList.contains('gone')) return; e.classList.toggle('gone', off); const s = e.firstChild; if (!off || quick || still.calm) return; s.style.opacity = 1; animate(s, { opacity: [1, 1, 0], scaleX: [1, 1, 0], delay: (i - n) * 40, duration: 620, ease: 'inQuad' }); }); if (n < a && !quick && !still.calm) pop_(this.lf, [{ translate: '0 0' }, { translate: '-8px 2px' }, { translate: '7px 0' }, { translate: '-4px -2px' }, { translate: '0 0' }], 260, 'linear'); }
  // fall=崩れている lv=必殺ゲージ ou=超必殺を出せる
  set(fall, lv, ou) {
    if (!!ou !== this.ou) { this.ou = !!ou; this.og.hidden = !this.ou; this.el.classList.toggle('brink', this.ou); if (this.ou && !still.calm) animate(this.og, { scale: [3, 1], opacity: [0, 1], duration: 360, ease: 'outBack(2)' }); }
    if (!!fall !== this.fa) { this.fa = !!fall; this.kz.hidden = !this.fa; if (this.fa && !still.calm) animate(this.kz, { scale: [2, 1], duration: 260, ease: 'outBack(2)' }); }
    if (lv !== this.lv) { const up = lv > this.lv && this.lv >= 0; this.lv = lv; this.fl.forEach((e, i) => e.classList.toggle('on', i < lv)); this.tk.setAttribute('aria-label', `必殺ゲージ ${lv}`); if (up && !still.calm) pop_(this.fl[lv - 1], [{ scale: '1.08 1.5' }, { scale: '1 1' }], 380, 'cubic-bezier(.34,1.7,.6,1)'); } }
}
/* ---- 大きな文字 ---- 一字ずつ、叩きつけるように現れる */
export function write(el, text, o = {}) { el.setAttribute('aria-label', text); el.innerHTML = [...text].map(c => `<b aria-hidden="true">${c}</b>`).join(''); if (still.calm) return; animate(el.children, { scale: [2.6, 1], opacity: [0, 1], delay: stagger(o.gap ?? 60, { start: o.start ?? 0 }), duration: o.dur ?? 200, ease: 'outExpo' }); }
/* ---- 題字 ---- 金に打ち出した字の絵（assets/logo.webp。build/logo.py）。叩きつけるように現れて、切り口に火花が走る */
export function logo(el, first) {
  el.setAttribute('aria-label', 'ヨミキリ'); if (still.calm) return; const d = first ? 160 : 260; el.style.opacity = 0; animate(el, { opacity: [0, 1], scale: [1.7, 1], delay: d, duration: 260, ease: 'inQuad' }).then(() => { el.style.transform = ''; animate(el, { filter: ['brightness(2.4)', 'brightness(1)'], translateY: [5, 0], duration: 420, ease: 'outCubic' }).then(() => { el.style.filter = ''; }); });
}
/* ---- 場面転換 ---- 斜めの帯が走り抜ける。覆いきったところで mid を呼ぶ */
export function wipe(el, mid, dir = 1) {
  if (still.calm) { mid(); return Promise.resolve(); } el.hidden = false; if (!el.children.length) el.innerHTML = '<i></i>'.repeat(5); const s = [...el.children]; s.forEach(x => { x.style.transformOrigin = dir > 0 ? '0 50%' : '100% 50%'; });
  let gone = false; const pass = () => { if (!gone) { gone = true; mid(); } }; setTimeout(pass, 900); // 動きが止まる環境でも、必ず先へ進む
  return new Promise(r => { animate(s, { scaleX: [0, 1.02], delay: (_, i) => i * 34, duration: 240, ease: 'outCubic' }).then(() => { try { pass(); } catch (e) { console.error(e); } s.forEach(x => { x.style.transformOrigin = dir > 0 ? '100% 50%' : '0 50%'; }); animate(s, { scaleX: [1.02, 0], delay: (_, i) => 50 + i * 34, duration: 300, ease: 'inOutCubic' }).then(() => { el.hidden = true; r(); }); }); });
}
