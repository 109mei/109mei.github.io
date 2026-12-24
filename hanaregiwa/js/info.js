// 札の詳しい説明。文は技の表（moves.js）から毎回作るので、数を変えても食い違わない
import { TYPES, OWN, eff, cost, move } from './fight.js?v=12250136';
import { chips, mark, bead } from './ui.js?v=12250136';
// 技の表から、短い文を作る。m=いまの数（ためた分も入っている）
export function tell(w, id, m = move(w, id)) {
  const L = []; if (!m) return L; const y = m.ty, T = TYPES[y];
  if (w === 'odachi' && y === 'U') return ['力を2つためる。受けるダメージが、1減る。崩されると、ためられない。']; if (y === 'W') return [T.t, '跳びかかりには、飛び越えられる。'];
  if (T) L.push(T.t); if (m.lf) L.push(`体力を${m.lf}つ使う。`);
  if (y !== 'C') { if (m.r && m.a) L.push(`${m.r}歩先まで届き、さらに${m.a}歩踏みこむ。`); else if (m.r) L.push(`${m.r}歩先まで届く。`); else if (m.a > 1) L.push(`${m.a}歩踏みこむ。`); else if (!m.a) L.push('くっついているときだけ届く。'); }
  if (m.d) L.push(`ダメージ${m.d}。`); if (m.swap) L.push(m.back ? 'すれ違って、背中を取る。' : '左右を入れ替える。'); else if (m.back) L.push('背中を取る。');
  if (m.p >= 9) L.push('壁まで飛ばす。'); else if (m.p > 0) L.push(`${m.p}歩押す。`); else if (m.p < 0) L.push(`${-m.p}歩引き寄せる。`);
  if (m.fall && y !== 'N') L.push('当たると、相手が崩れる。'); if (m.drain) L.push(`必殺ゲージを${m.drain}つ奪う。`); if (m.ar >= 2) L.push('打たれても止まらない。'); if (m.ch) L.push('下がる相手にも当たる。'); if (m.near) L.push('近すぎると、出すのが遅い。'); if (m.hi) L.push('離れた小柄な相手には、頭の上を通りすぎる。');
  return L;
}
export const WHAT = { h: () => ['刃を弾く。', '強・突・跳・超の技を弾くと、相手が崩れる。', '必殺ゲージが1つたまる。', '崩しは、弾けない。'], x: () => ['横へかわす。', '強・突・跳・超の技をかわすと、相手の背中を取る。', '必殺ゲージが1つたまる。', '崩しは、かわせない。'], b: w => [`${w === 'sabre' ? 2 : 1}歩下がる。`, '壁に着くまで、何度でも下がれる。', '空振りさせると、必殺ゲージが1つたまる。'], _: () => ['崩れたまま、こらえる。'] };
const bar = (n, k, of, say) => `<i class="rng" role="img" aria-label="${say}"><u>${n}</u>${Array.from({ length: of }, (_, d) => `<b class="${d < k ? 'on' : ''}"></b>`).join('')}</i>`;
export const reachBar = m => { const far = Math.min(4, m.r + m.a); return bar('届く', far + 1, 5, `届く間合い ${far}歩`); }, QUICK = ['かなり遅い', '遅い', 'ふつう', '速い', 'かなり速い'], quickBar = m => { const v = m.v <= 7 ? 5 : m.v <= 9 ? 4 : m.v <= 11 ? 3 : m.v <= 13 ? 2 : 1; return `<i class="spd s${v}"><u>速さ</u><b>${QUICK[v - 1]}</b></i>`; };
export const bars = m => !m || /[CUW]/.test(m.ty) ? '' : reachBar(m) + quickBar(m);
// 戦いの最中に出す、短い説明。届く所・踏みこむ道は床のマスと残像が見せるので、文では書かない。残りは小さな札にして並べる
const WHY_ = { L: '防がれても、すきができない', H: '弾かれると崩れ、かわされると背中を取られる', N: '弾く・かわす・カウンターに勝つ。攻めには負ける', S: '離れていても当たる。防がれても、すきができない', D: '弱い攻めと飛び道具では止まらない。弾かれると崩れ、かわされると背中を取られる', J: '崩しと飛び道具を飛び越える。弾かれると崩れ、かわされると背中を取られる', C: '攻めてきた相手に、返す。崩しには負ける', U: '力をためる。崩されると、ためられない', W: '床に見えているマスから攻めた相手は、引っかかって崩れる', Z: '勝負を通して1回だけ', h: '強・突・跳を弾くと、相手が崩れる。崩しは弾けない', x: '強・突・跳をかわすと、背中を取る。崩しはかわせない', b: '壁に着くまで、何度でも下がれる', _: '崩れたまま、こらえる' };
export function tags(w, id, m) {
  if (id === 'h' || id === 'x') return ['必殺ゲージ +1']; if (id === 'b') return [`${w === 'sabre' ? 2 : 1}歩下がる`, '空振りさせると 必殺ゲージ +1']; if (!m) return []; const L = [], y = m.ty; if (m.d && y !== 'W') L.push(`ダメージ${m.d}`); if (m.lf) L.push(`体力を${m.lf}使う`);
  if (m.swap) L.push(m.back ? 'すれ違って背中を取る' : '左右を入れ替える'); else if (m.back) L.push('背中を取る'); if (m.p >= 9) L.push('壁まで飛ばす'); else if (m.p > 0) L.push(`${m.p}歩押す`); else if (m.p < 0) L.push(`${-m.p}歩引き寄せる`);
  if (m.fall) L.push('相手が崩れる'); if (m.drain) L.push('必殺ゲージを奪う'); if (m.ar >= 2) L.push('打たれても止まらない'); if (m.ch) L.push('下がる相手にも当たる'); if (m.near) L.push('近いと遅い'); if (m.hi) L.push('離れた小柄な相手には外れる'); if (y === 'W') L.push('跳びかかりには、飛び越えられる'); return L;
}
export function infoHTML(st, i, o, no) {
  const w = st.w[i], c = cost(st, i, o.m), m = eff(st, i, o.m), up = m && m !== move(w, o.m), T = tags(w, o.m, m), n = !no && o.fly ? '相手が小柄なので、頭の上を通りすぎる' : no; // 間合いが遠くて届かないことは、文字では出さない（遊ぶ人の希望）
  return `<h3>${o.ty ? mark(o.ty) : ''}<span>${m?.ru ? `<small class="ru">${m.ru}</small>` : ''}${o.name}</span>${c ? chips(c, 'ga') : ''}${m && !/[CUW]/.test(m.ty) ? quickBar(m) : ''}</h3><p>${WHY_[o.m] || WHY_[m?.ty] || ''}</p>${T.length || up || n ? `<div class="tq">${n ? `<b class="no">${n}</b>` : ''}${up ? `<b class="up">${OWN[w].n}の力で強い</b>` : ''}${T.map(t => `<b>${t}</b>`).join('')}</div>` : ''}`;
}
export const ownHTML = (w, name) => { const o = OWN[w]; return `<h3>${bead(w)}${o.n}<small>${name}だけの力</small></h3><p>${o.t}</p>`; };
