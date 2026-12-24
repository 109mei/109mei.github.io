// キャラを選ぶ画面。左（縦長では上）に本人が構えて立ち、右（下）に顔の札と、その人の戦い方・間合い・特徴・技が出る。押すとすぐ替わり、「決定」で閉じる
import { CAST, IDS } from './cast.js?v=1224183858';
import { MOVES, PASSIVE } from './rules.js?v=1224183858';
import { VERBS } from './moves.js?v=1224183858';
import { tell } from './info.js?v=1224183858';
const $ = q => document.querySelector(q), ROW = [['k', '斬る', 'atk'], ['t', '突く', 'atk'], ['f', '崩す', 'atk'], ['g', '剛撃', 'ga'], ['s', 'カウンター', 'ga'], ['z', '超必殺', 'ga']];
const far = m => Math.min(3, m.r + m.a), dots = n => `<i class="rng" aria-label="届く間合い ${n}歩">${[0, 1, 2, 3].map(d => `<b class="${d <= n ? 'on' : ''}"></b>`).join('')}</i>`;
export const face = id => `assets/face_${id}.webp?v=1224183858`;
export class Select {
  // on={ pick(id) 押された人に替える, done() 閉じる }
  constructor(on) {
    this.on = on; this.i = 0; this.id = null; this.mv = null; const e = this.e = $('#sel');
    e.addEventListener('click', ev => { const t = ev.target.closest('button'); if (!t) return; if (t.dataset.k) on.pick(t.dataset.k); else if (t.dataset.m) { this.mv = this.mv === t.dataset.m ? null : t.dataset.m; this.detail(); on.tick?.(); } else if (t.dataset.go === 'any') { const L = IDS.filter(k => k !== this.id); on.pick(L[Math.floor(Math.random() * L.length)]); } else if (t.dataset.go) on.done(); });
  }
  get open() { return !this.e.hidden; }
  show(i, id, who = 'あなた') { this.i = i; this.mv = null; this.e.hidden = false; this.e.dataset.i = i; this.e.querySelector('.sh').textContent = who; const g = this.e.querySelector('.sg'); g.innerHTML = IDS.map(k => `<button data-k="${k}" data-c="${CAST[k].crest}" aria-label="${CAST[k].name}（${CAST[k].armName}）"><img src="${face(k)}" alt="" loading="lazy" onerror="this.remove()"><span>${CAST[k].name}</span></button>`).join(''); this.set(id); g.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
  hide() { this.e.hidden = true; }
  set(id, wait = false) { this.id = id; for (const b of this.e.querySelectorAll('[data-k]')) { const on = b.dataset.k === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } this.e.classList.toggle('wait', wait); this.detail(); }
  detail() {
    const c = CAST[this.id], M = MOVES[c.arm], p = PASSIVE[M.pas], d = this.e.querySelector('.sd'); d.dataset.c = c.crest;
    d.innerHTML = `<h2>${c.name}<small>${c.armName}</small></h2><p class="say">${c.say}</p>
<dl><div><dt>使いやすさ</dt><dd class="st" aria-label="3つのうち${c.easy}">${'★'.repeat(c.easy)}<s>${'★'.repeat(3 - c.easy)}</s></dd></div><div><dt>間合い</dt><dd>${c.range}</dd></div><div><dt>得意</dt><dd>${c.good}</dd></div><div><dt>苦手</dt><dd>${c.bad}</dd></div><div><dt>特徴</dt><dd><b>${p[0]}</b>　${p[1]}</dd></div></dl>
<div class="mv" role="group" aria-label="技">${ROW.map(([k, n, cl], i) => [k, VERBS[c.arm]?.[i] ?? n, cl]).map(([k, n, cl]) => `<button data-m="${k}" class="${cl}${this.mv === k ? ' on' : ''}" aria-expanded="${this.mv === k}"><small>${n}</small>${M[k].n}</button>`).join('')}</div>${this.mv ? `<p class="mt">${k_(this.mv, M)}${tell(c.arm, this.mv).join('')}</p>` : '<p class="mt no">技の名を押すと、くわしく見られます。</p>'}`;
  }
}
const k_ = (k, M) => k === 's' ? '' : dots(far(M[k]));
