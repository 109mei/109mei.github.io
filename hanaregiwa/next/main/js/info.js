// 札の詳しい説明。文は技の表（moves.js）から毎回作るので、数を変えても食い違わない
import { MOVES, PASSIVE, cost } from './fight.js?v=1224183858';
import { chips } from './ui.js?v=1224183858';
const N = n => '０１２３４５６７８９'[n] || n;
// 技の表から、短い文を作る
export function tell(w, id) {
  const m = MOVES[w]?.[id], L = []; if (!m) return L; const s = id === 's', g = m.k === 'grab';
  if (s) L.push('どの攻めも受け流して、返す。'); else if (m.k === 'shot') L.push(`${m.r}歩先まで届く。`); else if (m.r) L.push(m.a ? `${m.r}歩先まで届く。さらに${m.a}歩踏みこむ。` : `${m.r}歩先まで届く。`); else if (m.a > 1) L.push(`${m.a}歩先まで飛びこむ。`); else if (!m.a && !s) L.push('くっついているときだけ届く。');
  if (m.d) L.push(`傷${m.d}。`);
  if (g && m.swap) L.push('つかんで、左右を入れ替え、背中を取る。'); else if (m.swap) L.push(m.back ? 'すれ違って、背中を取る。' : '左右を入れ替える。'); else if (m.back) L.push('背中を取る。');
  if (m.p >= 9) L.push('壁まで飛ばす。'); else if (m.p > 0) L.push(`${m.p}歩押しこむ。`); else if (m.p < 0) L.push(`${-m.p}歩引き寄せる。`);
  if (m.fall) L.push('相手を崩す。'); if (m.splat) L.push('壁にぶつけると、相手が崩れる。'); if (m.drain) L.push(`必殺ゲージを${m.drain}つ奪う。`);
  if (m.k === 'body') L.push('弾く・かわすでは、防げない。'); if (g) L.push('弾く・かわす・カウンターでは、防げない。'); if (m.ar === 2) L.push('打たれても止まらない。'); else if (m.ar) L.push('軽い攻めでは止まらない。'); if (m.ch) L.push('下がる相手にも当たる。');
  if (m.lt && !s) L.push('軽いので、弾かれても崩れない。'); if (m.hv) L.push('かわされると、自分が崩れる。'); if (m.near) L.push('くっつくと、出すのが遅い。'); if (m.hi) L.push('小柄な相手には、くっついていないと当たらない。'); if (s) L.push('攻めてこなければ、ゲージのむだ。');
  return L;
}
export const WHAT = { h: () => ['刃を弾く。', '重い攻めを弾くと、相手が崩れる。', '軽い攻めなら、必殺ゲージが1つたまる。', '蹴りとつかみは、弾けない。'], x: () => ['横へかわす。', '必殺ゲージが1つたまる。', '重い攻めをかわすと、相手の背中を取る。', '蹴りとつかみは、かわせない。'], b: w => [`${MOVES[w].pas === 'toma' ? 2 : 1}歩下がる。`, '空振りさせると、必殺ゲージが1つたまる。', '追いかけてくる攻めは、よけきれない。'], _: () => ['崩れたまま、こらえる。'] };
const bar = (n, k, of, say) => `<i class="rng" role="img" aria-label="${say}"><u>${n}</u>${Array.from({ length: of }, (_, d) => `<b class="${d < k ? 'on' : ''}"></b>`).join('')}</i>`;
const dots = (w, id) => { const m = MOVES[w]?.[id]; if (!m || id === 's') return ''; const far = m.r + m.a; const v = Math.max(1, Math.min(5, m.v <= 8 ? 5 : m.v <= 10 ? 4 : m.v <= 12 ? 3 : m.v <= 14 ? 2 : 1)); return bar('届く', far + 1, 4, `届く間合い ${far}歩`) + bar('速さ', v, 5, `速さ ${v}／5`); };
export function infoHTML(st, i, o, no) {
  const w = st.w[i], c = cost(st, i, o.m);
  const T = MOVES[w]?.[o.m]?.n, txt = (WHAT[o.m]?.(w) || tell(w, o.m)).join('');
  return `<h3>${o.name}${T ? `<small>${T}</small>` : ''}${c ? chips(c, 'ga') : ''}</h3><div class="sp">${dots(w, o.m)}</div><p>${txt}</p>${!no && o.fly ? '<p class="no">相手が小柄なので、頭の上を通りすぎる。</p>' : !no && o.far ? '<p class="no">いまの間合いでは、届かない。</p>' : ''}${no ? `<p class="no">${no}</p>` : ''}`;
}
export const passive = w => PASSIVE[MOVES[w].pas];
