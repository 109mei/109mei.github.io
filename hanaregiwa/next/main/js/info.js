// 札の詳しい説明。文は技の表（moves.js）から毎回作るので、数を変えても食い違わない
import { TYPES, OWN, eff, cost, move } from './fight.js?v=1224204744';
import { chips, mark, bead } from './ui.js?v=1224204744';
// 技の表から、短い文を作る。m=いまの数（ためた分も入っている）
export function tell(w, id, m = move(w, id)) {
  const L = []; if (!m) return L; const y = m.ty, T = TYPES[y];
  if (w === 'odachi' && y === 'U') return ['力を2つためる。受ける傷が、1減る。崩されると、ためられない。']; if (y === 'W') return [T.t, '跳びかかりには、飛び越えられる。'];
  if (T) L.push(T.t); if (m.lf) L.push(`体力を${m.lf}つ使う。`);
  if (y !== 'C') { if (m.r && m.a) L.push(`${m.r}歩先まで届き、さらに${m.a}歩踏みこむ。`); else if (m.r) L.push(`${m.r}歩先まで届く。`); else if (m.a > 1) L.push(`${m.a}歩踏みこむ。`); else if (!m.a) L.push('くっついているときだけ届く。'); }
  if (m.d) L.push(`傷${m.d}。`); if (m.swap) L.push(m.back ? 'すれ違って、背中を取る。' : '左右を入れ替える。'); else if (m.back) L.push('背中を取る。');
  if (m.p >= 9) L.push('壁まで飛ばす。'); else if (m.p > 0) L.push(`${m.p}歩押す。`); else if (m.p < 0) L.push(`${-m.p}歩引き寄せる。`);
  if (m.fall && y !== 'N') L.push('当たると、相手が崩れる。'); if (m.drain) L.push(`必殺ゲージを${m.drain}つ奪う。`); if (m.ar >= 2) L.push('打たれても止まらない。'); if (m.ch) L.push('下がる相手にも当たる。'); if (m.near) L.push('近すぎると、出すのが遅い。'); if (m.hi) L.push('離れた小柄な相手には、頭の上を通りすぎる。');
  return L;
}
export const WHAT = { h: () => ['刃を弾く。', '強攻撃と突進を弾くと、相手が崩れる。', '必殺ゲージが1つたまる。', '崩しは、弾けない。'], x: () => ['横へかわす。', '強攻撃と突進をかわすと、相手の背中を取る。', '必殺ゲージが1つたまる。', '崩しは、かわせない。'], b: w => [`${w === 'sabre' ? 2 : 1}歩下がる。`, '壁に着くまで、何度でも下がれる。', '空振りさせると、必殺ゲージが1つたまる。'], _: () => ['崩れたまま、こらえる。'] };
const bar = (n, k, of, say) => `<i class="rng" role="img" aria-label="${say}"><u>${n}</u>${Array.from({ length: of }, (_, d) => `<b class="${d < k ? 'on' : ''}"></b>`).join('')}</i>`;
export const reachBar = m => { const far = Math.min(4, m.r + m.a); return bar('届く', far + 1, 5, `届く間合い ${far}歩`); }, quickBar = m => { const v = m.v <= 7 ? 5 : m.v <= 9 ? 4 : m.v <= 11 ? 3 : m.v <= 13 ? 2 : 1; return bar('速さ', v, 5, `速さ ${v}／5`); };
export const bars = m => !m || /[CUW]/.test(m.ty) ? '' : reachBar(m) + quickBar(m);
export function infoHTML(st, i, o, no) {
  const w = st.w[i], c = cost(st, i, o.m), m = eff(st, i, o.m), up = m && m !== move(w, o.m);
  return `<h3>${o.ty ? mark(o.ty) : ''}${o.name}${c ? chips(c, 'ga') : ''}</h3><div class="sp">${bars(m)}</div><p>${(WHAT[o.m]?.(w) || tell(w, o.m, m)).join('')}</p>${up ? `<p class="up">いまは「${OWN[w].n}」の力で、強くなっている。</p>` : ''}${!no && o.fly ? '<p class="no">相手が小柄なので、頭の上を通りすぎる。</p>' : !no && o.far ? '<p class="no">いまの間合いでは、届かない。</p>' : ''}${no ? `<p class="no">${no}</p>` : ''}`;
}
export const ownHTML = (w, name) => { const o = OWN[w]; return `<h3>${bead(w)}${o.n}<small>${name}だけの力</small></h3><p>${o.t}</p>`; };
