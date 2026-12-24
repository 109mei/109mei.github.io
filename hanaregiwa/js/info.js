// 札の詳しい説明。勝ち負けは、いまの状態と決まり（fight.js）から毎回出すので、決まりを変えても食い違わない
import { judge, options, RULE, COST } from './fight.js?v=12240904';
import { chips } from './ui.js?v=12240904';
const D = RULE.dmg;
export const WHAT = {
  k: `大きく斬る。傷${D.k}。`,
  t: `いちばん速い。傷${D.t}。下がる相手には、傷${RULE.chase}。`,
  f: '蹴って、構えを崩す。弾く・かわすに当たる。',
  h: '刃を弾いて、相手を崩す。',
  x: '刃をかわす。決まると、必殺ゲージが1つたまる。壁際なら、跳び越えて抜ける。',
  b: '一歩下がる。攻められなければ、必殺ゲージが1つたまる。',
  g: `斬られても止まらない。端まで飛ばして、崩す。傷${D.g}。`,
  s: `どの攻めも受け止めて、傷${D.s}で返す。攻めてこなければ、むだになる。`,
  z: `体力${RULE.last}以下で、1ラウンドに1回。端まで飛ばす。傷${D.z}。`,
  _: '崩れたまま、こらえる。',
};
// この手を出すと、相手のどの手に勝ち、どの手に負けるか。相手がいま出せる手だけを並べる
export function odds(st, i, m) {
  const j = 1 - i, W = [], L = [];
  for (const q of options(st, j)) {
    const R = judge(st, i ? [q, m] : [m, q]), a = R.dmg[j] + 2.5 * R.fall[j] + .6 * R.gain[i], b = R.dmg[i] + 2.5 * R.fall[i] + .6 * R.gain[j], e = a - b; if (Math.abs(e) < .3) continue;
    const w = e > 0 ? j : i, r = [R.dmg[w] ? `傷${R.dmg[w]}` : '', R.fall[w] ? e > 0 ? '崩す' : '崩れる' : ''].filter(Boolean).join('・') || 'ゲージ＋1'; (e > 0 ? W : L).push([q, r]);
  }
  return [W, L];
}
export function infoHTML(st, i, o, name, no) {
  const [W, L] = odds(st, i, o.m), row = (c, t, A) => A.length ? `<div class="${c}"><s>${t}</s>${A.map(([q, r]) => `<span>${name(q, 1 - i)}<q>${r}</q></span>`).join('')}</div>` : '';
  return `<h3>${o.name}${COST[o.m] ? chips(COST[o.m], 'ga') : ''}</h3><p>${WHAT[o.m]}</p>${row('w', '勝つ', W)}${row('l', '負ける', L)}${no ? `<p class="no">${no}</p>` : ''}`;
}
