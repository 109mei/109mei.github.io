// 画面の部品：手札、体力と必殺ゲージ、短い言葉、題字、場面転換。動きは Anime.js
import { animate, stagger } from 'animejs';
/* ---- 影絵 ---- 1枚の絵から、相手・武器の一振り・自分の3層に色をつけて描く。動くのは、出た直後と触れたときだけ */
// 行：k斬る t突く f崩す h弾く xかわす b下がる g剛撃 sカウンター z超必殺 _こらえる（並びは assets/hand_*.webp の段。t/icons3.py が書き出す）
const ROW = 'ktfhxbgsz_', SZ = 148, INKS = { atk: ['#6a5aa0', '#ffffff', '#ff4470'], def: ['#6a5aa0', '#ffffff', '#35c8ff'], tec: ['#6a5aa0', '#ffffff', '#ff5ad0'], off: ['#4b4270', '#8d84ae', '#6f6594'] }, still = { calm: false }; export const setCalm = v => { still.calm = v; document.body.classList.toggle('calm', v); };
const sheets = {}, REST = { k: 7, t: 6, f: 7, h: 6, x: 7, b: 7, g: 7, s: 7, z: 6, _: 5 }; let tick = 0; const pad = document.createElement('canvas'), px = pad.getContext('2d'), live = new Set(); pad.width = pad.height = SZ;
const rest = c => REST[c.dataset.i] ?? 6, paint = (c, k = c.k ?? rest(c)) => { c.k = k; const sheet = sheets[c.dataset.a]; if (!sheet) return; const r = ROW.indexOf(c.dataset.i), ink = INKS[c.closest('.off') ? 'off' : c.closest('.def') ? 'def' : c.closest('.tec') ? 'tec' : 'atk'], x = c.getContext('2d'); x.clearRect(0, 0, SZ, SZ); for (const l of [0, 2, 1]) { px.globalCompositeOperation = 'copy'; px.drawImage(sheet, k * SZ, (r + l * ROW.length) * SZ, SZ, SZ, 0, 0, SZ, SZ); px.globalCompositeOperation = 'source-in'; px.fillStyle = ink[l]; px.fillRect(0, 0, SZ, SZ); x.drawImage(pad, 0, 0); } };
const step = now => { tick = 0; for (const c of live) { const u = (now - c.t0) / 60; if (!c.isConnected || u > 14.5) { live.delete(c); if (c.isConnected) paint(c, rest(c)); } else { const k = Math.max(0, Math.min(9, u | 0)); if (k !== c.k) paint(c, k); } } if (live.size) tick = requestAnimationFrame(step); };
const act = c => { if (still.calm || !c) return; c.t0 = performance.now(); paint(c, 0); live.add(c); if (!tick) tick = requestAnimationFrame(step); };
export const icon = (m, cls = '', arm = 'kata') => `<canvas class="ic ${cls}" data-i="${m}" data-a="${arm}" width="${SZ}" height="${SZ}" aria-hidden="true"></canvas>`;
export const ink = root => { for (const c of root.querySelectorAll('canvas.ic')) paint(c); }; // 置いたあとに描く
export const loadIcons = async arms => { await Promise.all([...new Set(arms)].filter(a => !sheets[a]).map(async a => { const im = new Image(); im.src = new URL(`../assets/hand_${a}.webp?v=12240429`, import.meta.url); await im.decode(); sheets[a] = await createImageBitmap(im); })); ink(document); }; // 影絵は武器ごとに1枚
/* ---- 手札 ---- いつも同じ9枚。上=必殺（ゲージを使う） 中=攻める 下=守る。色は役目：桃=必殺 赤=攻める 青=守る */
const ROWS = [['tec', [6, 7, 8]], ['atk', [0, 1, 2]], ['def', [3, 4, 5]]], RN = { tec: '必殺', atk: '攻める', def: '守る' }, KEY = 'JKLASDUIO', role = s => s > 5 ? 'tec' : s > 2 ? 'def' : 'atk'; // KEY=キーボードで押すときの文字
const HP = '<svg viewBox="0 0 24 22"><path d="M12 21C4 15 1 11 1 6.600C1 3.200 3.600 1 6.600 1C9 1 11 2.300 12 4.400C13 2.300 15 1 17.400 1C20.400 1 23 3.200 23 6.600C23 11 20 15 12 21Z"/></svg>';
export const hearts = n => `<i class="ef life" role="img" aria-label="傷${n}">${HP}<q>${n}</q></i>`, chips = (n, cls = 'st') => `<i class="ct ${cls}" aria-hidden="true">${'<b></b>'.repeat(n)}</i>`;
const EF = { life: n => `${HP}<q>${n}</q>`, fall: () => '<em>崩す</em>', ga: n => `<q>＋</q>${'<b></b>'.repeat(n)}` }, SAY = { life: n => `、体力を${n}つ減らす`, fall: () => '、決まると相手が崩れる', ga: n => `、決まると必殺ゲージが${n}つたまる` };
export class Hand {
  constructor(el) { this.el = el; this.p = []; this.st = ''; }
  build(arm) {
    this.el.innerHTML = ROWS.map(([r, L]) => `<div class="rw ${r}" role="group" aria-label="${RN[r]}">${L.map(s => `<button class="card ${r}" data-s="${s}"><span class="art">${icon('k', '', arm)}</span><i class="ef" aria-hidden="true"></i>${s === 6 || s === 7 ? chips(1, 'ga') : ''}<span class="lb"><b class="nm"></b><i class="wn"></i></span><kbd aria-hidden="true">${KEY[s]}</kbd></button>`).join('')}</div>`).join('');
    this.p = []; for (const b of this.el.querySelectorAll('.card')) { this.p[+b.dataset.s] = b; b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && !b.classList.contains('off') && this.play(b)); } this.lv = -1; this.st = ''; this.el.classList.remove('open', 'down');
  }
  play(b) { act(b?.querySelector('canvas')); }
  // list=[{s,m,ic,name,ok,why,ef,tag}] 変わったところだけを描き直す lv=必殺ゲージ st=場面（open=相手が崩れた down=自分が崩れた）
  sync(list, lv = 0, st = '') {
    for (const o of list) { const b = this.p[o.s]; if (!b) continue; const c = b.querySelector('canvas'), off = !o.ok, was = b.classList.contains('off'), [ek, en] = o.ef, ez = ek + en; if (b.ez !== ez) { b.ez = ez; const e = b.querySelector('.ef'); e.className = 'ef ' + ek; e.innerHTML = EF[ek]?.(en) || ''; b.nm = ''; } if (b.tg !== o.tag) { b.tg = o.tag; const no = o.tag[0] === '×', e = b.querySelector('.wn'); e.innerHTML = no ? o.tag.slice(1) : o.tag && `<s>勝</s>${o.tag}`; b.nm = ''; this.fit(e, b); }
      if (b.dataset.m !== o.m || c.dataset.i !== o.ic || off !== was || b.nm !== o.name) { const same = c.dataset.i === o.ic; b.dataset.m = o.m; c.dataset.i = o.ic; b.classList.toggle('off', off); b.setAttribute('aria-disabled', off); same || off ? paint(c, rest(c)) : act(c) ?? (still.calm && paint(c, rest(c))); if (b.nm !== o.name) { b.nm = o.name; b.querySelector('.nm').textContent = o.name; b.classList.toggle('lg', o.name.length > 4); } b.setAttribute('aria-label', `${o.name}（${RN[role(o.s)]}）` + (o.tag ? o.tag[0] === '×' ? `、${o.tag.slice(1)}` : `、${o.tag}に勝つ` : '') + (SAY[ek]?.(en) || '') + (o.s === 8 ? '、体力が残り少なくなると、一度だけ出せる' : o.s > 5 ? '、必殺ゲージを1つ使う' : '') + (off ? '。いまは出せない' : '')); } }
    { const o = list.find(x => x.s === 8), b = this.p[8], q = o.ok ? 'fire' : ''; if (b.q !== q) { const was = b.q; b.q = q; b.classList.toggle('fire', q === 'fire'); if (q === 'fire' && was !== undefined && !still.calm) animate(b, { scale: [1.35, 1], rotate: [-3, 0], duration: 460, ease: 'outBack(2.6)' }).then(() => { b.style.transform = ''; }); } }
    if (lv !== this.lv) { if (this.lv === 0 && lv > 0 && !still.calm) for (const s of [6, 7]) animate(this.p[s], { scale: [1.12, 1], duration: 340, ease: 'outBack(2.4)' }).then(() => { this.p[s].style.transform = ''; }); this.lv = lv; }
    if (st !== this.st) { this.st = st; for (const k of ['open', 'down']) this.el.classList.toggle(k, k === st); if (st === 'open' && !still.calm) animate(this.p.slice(0, 2), { scale: [1.16, 1], duration: 360, delay: stagger(60), ease: 'outBack(2.2)' }); }
  }
  // 札の下の行が、札の幅に入りきらないときは、字を小さくする（斜めの縁のぶんも空ける）
  fit(e, b) { e.style.fontSize = ''; const w = e.scrollWidth, m = b.clientWidth - 17; if (w > m && m > 0) e.style.fontSize = Math.max(8.6, parseFloat(getComputedStyle(e).fontSize) * m / w).toFixed(2) + 'px'; }
  refit() { for (const b of this.p) if (b) this.fit(b.querySelector('.wn'), b); }
  want(s) { for (const [i, b] of this.p.entries()) b?.classList.toggle('want', i === s); } // 練習で、押してほしい札
  enter() { const q = still.calm; animate(this.el, { translateY: [q ? 0 : 60, 0], opacity: [0, 1], duration: q ? 120 : 300, ease: q ? 'linear' : 'outCubic' }).then(() => { this.el.style.transform = ''; }); }
  mark(s, k) { for (const [i, b] of this.p.entries()) if (b) for (const c of ['sel', 'next']) b.classList.toggle(c, c === k && i === s); if (s === null || still.calm) return; const b = this.p[s]; this.play(b); animate(b, k === 'sel' ? { scale: [.88, 1.08, 1], duration: 240, ease: 'outBack(2)' } : { scale: [.95, 1.02, 1], duration: 160, ease: 'outQuad' }).then(() => { b.style.transform = ''; }); } // sel=出した手 next=ためた手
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
export class Gauge {
  constructor(el) { this.el = el; el.innerHTML = `<div class="hd"><strong></strong><span class="won"><i></i><i></i></span><i class="ket" aria-label="決めた">OK</i></div><div class="lf" role="img"></div><div class="tk" role="img"><small>必殺</small><span>${'<i></i>'.repeat(3)}</span><b class="wl" hidden>壁際</b><b class="kz" hidden>崩れた</b></div><b class="og" role="img" aria-label="超必殺を出せる" hidden>超必殺</b>`; const q = s => el.querySelector(s); this.og = q('.og'); this.nm = q('strong'); this.lf = q('.lf'); this.kz = q('.kz'); this.tk = q('.tk'); this.fl = [...this.tk.querySelectorAll('i')]; this.wl = q('.wl'); this.lv = -1; this.n = 0; this.fa = false; }
  ket(on) { this.el.classList.toggle('done', on); if (on && !still.calm) animate(this.el.querySelector('.ket'), { scale: [1.8, 1], duration: 220, ease: 'outBack(2)' }); } muse(on) { this.el.classList.toggle('muse', on); } // オンライン：相手がもう決めた・まだ考えている
  wall(on) { if (this.wl.hidden === !on) return; this.wl.hidden = !on; if (on && !still.calm) animate(this.wl, { scale: [1.8, 1], duration: 260, ease: 'outBack(2)' }); }
  begin(name, _, n, won) { this.nm.textContent = name; this.lf.innerHTML = '<i><s></s></i>'.repeat(n); this.n = n; this.lv = -1; this.ou = this.fa = false; this.og.hidden = this.wl.hidden = this.kz.hidden = true; this.el.classList.remove('brink', 'low'); [...this.el.querySelectorAll('.won i')].forEach((e, i) => e.classList.toggle('on', i < won)); this.lf.setAttribute('aria-label', `体力 ${n}`); }
  won(n) { [...this.el.querySelectorAll('.won i')].forEach((e, i) => { const on = i < n; if (on && !e.classList.contains('on') && !still.calm) animate(e, { scale: [3, 1], duration: 420, ease: 'outBack(2)' }); e.classList.toggle('on', on); }); }
  // 減った分は、いちど白く光ってから、赤く残って消える
  life(n, quick) { const P = [...this.lf.children], a = this.n; this.n = n; this.lf.setAttribute('aria-label', `体力 ${n}`); this.el.classList.toggle('low', n <= 3); P.forEach((e, i) => { const off = i >= n; if (off === e.classList.contains('gone')) return; e.classList.toggle('gone', off); const s = e.firstChild; if (!off || quick || still.calm) return; s.style.opacity = 1; animate(s, { opacity: [1, 1, 0], scaleX: [1, 1, 0], delay: (i - n) * 40, duration: 620, ease: 'inQuad' }); }); if (n < a && !quick && !still.calm) animate(this.lf, { translateX: [0, -8, 7, -4, 0], translateY: [0, 3, -2, 0], duration: 260, ease: 'linear' }).then(() => { this.lf.style.transform = ''; }); }
  // fall=崩れている lv=必殺ゲージ ou=超必殺を出せる
  set(fall, lv, ou) {
    if (!!ou !== this.ou) { this.ou = !!ou; this.og.hidden = !this.ou; this.el.classList.toggle('brink', this.ou); if (this.ou && !still.calm) animate(this.og, { scale: [3, 1], opacity: [0, 1], duration: 360, ease: 'outBack(2)' }); }
    if (!!fall !== this.fa) { this.fa = !!fall; this.kz.hidden = !this.fa; if (this.fa && !still.calm) animate(this.kz, { scale: [2, 1], duration: 260, ease: 'outBack(2)' }); }
    if (lv !== this.lv) { const up = lv > this.lv && this.lv >= 0; this.lv = lv; this.fl.forEach((e, i) => e.classList.toggle('on', i < lv)); this.tk.setAttribute('aria-label', `必殺ゲージ ${lv}`); if (up && !still.calm) animate(this.fl[lv - 1], { scaleY: [3, 1], scaleX: [1.3, 1], duration: 380, ease: 'outBack(2)' }); } }
}
/* ---- 大きな文字 ---- 一字ずつ、叩きつけるように現れる */
export function write(el, text, o = {}) { el.setAttribute('aria-label', text); el.innerHTML = [...text].map(c => `<b aria-hidden="true">${c}</b>`).join(''); if (still.calm) return; animate(el.children, { scale: [2.6, 1], opacity: [0, 1], delay: stagger(o.gap ?? 60, { start: o.start ?? 0 }), duration: o.dur ?? 200, ease: 'outExpo' }); }
/* ---- 題字 ---- 斜めに斬られて、上下がずれる */
export function logo(el, first) {
  const T = 'ヨミキリ', t = [...T].map(c => `<b>${c}</b>`).join(''); el.setAttribute('aria-label', T); el.innerHTML = `<span class="lg0" aria-hidden="true">${t}</span><span class="lg1" aria-hidden="true">${t}</span><i class="sl" aria-hidden="true"></i><small aria-hidden="true">YOMIKIRI</small>`; const [a, b, s, m] = el.children; if (still.calm) return; const d = first ? 200 : 320;
  for (const h of [a, b]) animate(h.children, { translateY: [-46, 0], opacity: [0, 1], delay: stagger(55, { start: d }), duration: 240, ease: 'outExpo' }); animate(s, { scaleX: [0, 1, 1], opacity: [1, 1, .9], delay: d + 420, duration: 260, ease: 'outExpo' }); animate(a, { translateX: ['0em', '.05em'], translateY: ['0em', '-.028em'], delay: d + 480, duration: 360, ease: 'outBack(2)' }); animate(b, { translateX: ['0em', '-.05em'], translateY: ['0em', '.028em'], delay: d + 480, duration: 360, ease: 'outBack(2)' }); animate(m, { opacity: [0, 1], translateX: [-24, 0], delay: d + 620, duration: 320, ease: 'outCubic' });
}
/* ---- 場面転換 ---- 斜めの帯が走り抜ける。覆いきったところで mid を呼ぶ */
export function wipe(el, mid, dir = 1) {
  if (still.calm) { mid(); return Promise.resolve(); } el.hidden = false; if (!el.children.length) el.innerHTML = '<i></i>'.repeat(5); const s = [...el.children]; s.forEach(x => { x.style.transformOrigin = dir > 0 ? '0 50%' : '100% 50%'; });
  let gone = false; const pass = () => { if (!gone) { gone = true; mid(); } }; setTimeout(pass, 900); // 動きが止まる環境でも、必ず先へ進む
  return new Promise(r => { animate(s, { scaleX: [0, 1.02], delay: (_, i) => i * 34, duration: 240, ease: 'outCubic' }).then(() => { try { pass(); } catch (e) { console.error(e); } s.forEach(x => { x.style.transformOrigin = dir > 0 ? '100% 50%' : '0 50%'; }); animate(s, { scaleX: [1.02, 0], delay: (_, i) => 50 + i * 34, duration: 300, ease: 'inOutCubic' }).then(() => { el.hidden = true; r(); }); }); });
}
