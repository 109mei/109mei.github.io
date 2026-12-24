// 札の詳しい説明。文は技の表（moves.js）から、勝ち負けはいまの状態と決まり（rules.js）から毎回作るので、数を変えても食い違わない
import { judge, options, RULE, MOVES, PASSIVE, cost } from './fight.js?v=1224174809';
import { chips } from './ui.js?v=1224174809';
const N = n => '０１２３４５６７８９'[n] || n;
// 技の表から、短い文を作る
export function tell(w, id) {
  const m = MOVES[w]?.[id], L = []; if (!m) return L; const s = id === 's', g = m.k === 'grab';
  if (s) L.push('どの攻めも受け流して、返す。'); else if (m.k === 'shot') L.push(`${m.r}歩先まで届く。`); else if (m.r) L.push(m.a ? `${m.r}歩先まで届く。さらに${m.a}歩踏みこむ。` : `${m.r}歩先まで届く。`); else if (m.a > 1) L.push(`${m.a}歩先まで飛びこむ。`); else if (!m.a && !s) L.push('くっついているときだけ届く。');
  if (m.d) L.push(`傷${m.d}。`);
  if (g && m.swap) L.push('つかんで、左右を入れ替え、背中を取る。'); else if (m.swap) L.push(m.back ? 'すれ違って、背中を取る。' : '左右を入れ替える。'); else if (m.back) L.push('背中を取る。');
  if (m.p >= 9) L.push('壁まで飛ばす。'); else if (m.p > 0) L.push(`${m.p}歩押しこむ。`); else if (m.p < 0) L.push(`${-m.p}歩引き寄せる。`);
  if (m.fall) L.push('相手を崩す。'); if (m.splat) L.push('壁にぶつけると、相手が崩れる。'); if (m.drain) L.push(`必殺ゲージを${m.drain}つ奪う。`);
  if (m.k === 'body') L.push('弾く・かわすに勝つ。'); if (g) L.push('弾く・かわす・カウンター・剛撃に勝つ。'); if (m.ar === 2) L.push('打たれても止まらない。'); else if (m.ar) L.push('軽い攻めでは止まらない。'); if (m.ch) L.push('下がる相手にも当たる。');
  if (m.lt && !s) L.push('軽いので、弾かれても崩れない。'); if (m.hv) L.push('かわされると、自分が崩れる。'); if (m.near) L.push('くっつくと、出すのが遅い。'); if (m.hi) L.push('小柄な相手には、くっついていないと当たらない。'); if (s) L.push('攻めてこなければ、ゲージのむだ。');
  return L;
}
export const WHAT = { h: () => ['刃を弾く。', '重い攻めを弾くと、相手が崩れる。', '軽い突きなら、必殺ゲージが1つたまる。', '蹴りとつかみは、弾けない。'], x: () => ['横へかわす。', '必殺ゲージが1つたまる。', '重い攻めをかわすと、相手の背中を取る。', '蹴りとつかみは、かわせない。'], b: w => [`${MOVES[w].pas === 'toma' ? 2 : 1}歩下がる。`, '空振りさせると、必殺ゲージが1つたまる。', '突きには、追いつかれる。'], _: () => ['崩れたまま、こらえる。'] };
// この手を出すと、相手のどの手に勝ち、どの手に負けるか。相手がいま出せる手だけを並べる
export function odds(st, i, m) {
  const j = 1 - i, W = [], L = [], val = (R, a) => R.dmg[a] + 3 * R.fall[a] + 1.2 * R.back[a];
  for (const q of options(st, j)) {
    const R = judge(st, i ? [q, m] : [m, q]), a = val(R, j) + .7 * R.gain[i], b = val(R, i) + .7 * R.gain[j], e = a - b; if (Math.abs(e) < .5) continue;
    const w = e > 0 ? j : i, r = [R.dmg[w] ? `傷${R.dmg[w]}` : '', R.fall[w] ? e > 0 ? '崩す' : '崩れる' : '', R.back[w] ? '背中' : ''].filter(Boolean).join('・') || 'ゲージ＋1'; (e > 0 ? W : L).push([q, r]);
  }
  return [W, L];
}
const dots = (w, id) => { const m = MOVES[w]?.[id]; if (!m || id === 's') return ''; const far = m.r + m.a; return `<i class="rng" role="img" aria-label="届く間合い ${far}歩">${[0, 1, 2, 3].map(d => `<b class="${d <= far ? 'on' : ''}"></b>`).join('')}</i>`; };
export function infoHTML(st, i, o, name, no) {
  const w = st.w[i], [W, L] = odds(st, i, o.m), c = cost(st, i, o.m), row = (c, t, A) => A.length ? `<div class="${c}"><s>${t}</s>${A.map(([q, r]) => `<span>${name(q, 1 - i)}<q>${r}</q></span>`).join('')}</div>` : '';
  const T = MOVES[w]?.[o.m]?.n, txt = (WHAT[o.m]?.(w) || tell(w, o.m)).join('');
  return `<h3>${o.name}${T ? `<small>${T}</small>` : ''}${c ? chips(c, 'ga') : ''}${dots(w, o.m)}</h3><p>${txt}</p>${row('w', '勝つ', W)}${row('l', '負ける', L)}${!no && o.fly ? '<p class="no">相手が小柄なので、頭の上を通りすぎる。</p>' : !no && o.far ? '<p class="no">いまの間合いでは、届かない。</p>' : ''}${no ? `<p class="no">${no}</p>` : ''}`;
}
export const passive = w => PASSIVE[MOVES[w].pas];
