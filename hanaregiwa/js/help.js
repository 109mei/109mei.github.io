// 遊び方。数は、計算側の決まり（duel.js の RULE と、武器ごとの cost・push）から書き出す。決まりを変えれば、ここも変わる
import { RULE } from './duel.js';
import { CAST, IDS } from './cast.js';
import { ARMS } from './arms.js';
import { icon, flames } from './ui.js';
const N = '〇一二三四五六七八九十'.split(''), P = '<svg viewBox="0 0 24 26" aria-hidden="true"><path class="pb" d="M12 25C5 20 1.500 14 3 8C4.200 3.500 8 1.200 11 3.200C11.600 3.600 12 4 12 4.600C12 4 12.400 3.600 13 3.200C16 1.200 19.800 3.500 21 8C22.500 14 19 20 12 25Z"/></svg>', petals = n => `<span class="ps" role="img" aria-label="命${n}">${P.repeat(n)}</span>`;
export function helpHTML(arm, id = IDS.find(k => CAST[k].arm === arm)) {
  const D = RULE.deep, W = ARMS[arm], me = CAST[id], n5 = x => N[Math.round(x * RULE.ki)], row = (r, m, name, a, b = '', dmg = '') => `<li class="r${r}">${icon(m, '', arm)}<div><b>${name}</b>${dmg}<p>${a}</p>${b ? `<p class="ng">${b}</p>` : ''}</div></li>`, lv = n => `<span role="img" aria-label="目盛り${n}">${flames(3, n, 3)}</span>`;
  return `<h2 id="dh">遊び方</h2>
<section class="h1"><p class="ld"><em>体勢を崩して、斬る。</em><br>二人同時に、一手ずつ出す。考える時間は、いくらでもある。<br>命は${N[RULE.life]}つ。先に二本取れば勝ち。</p>
<h3 class="ha">攻める</h3><ul class="mv5">${row('a', 'k', '斬る', '横へ<em>かわす</em>相手も、追って斬る。', '弾かれると、自分が崩れる。下がる相手には、届かない。', petals(D.k))}${row('a', 't', '突く', '<em>弾く</em>相手にも、<em>下がる</em>相手にも入る。', 'かわされる。', petals(D.t))}${row('a', 'o', '押す', `近づくと、突くが押すに変わる。相手の体勢を${N[W.push.ki]}つ削る。<em>受ける・弾く</em>相手に効く。`, 'かわされる。下がる相手には、届かない。')}${row('a', 'G', '剛撃', `体勢を${N[Math.round(W.cost.g)]}つ使う。斬られても止まらず、受けも弾きも打ち砕いて<em>崩す</em>。`, 'かわされる。')}</ul></section>
<section class="h2"><h3 class="hd2">守る</h3><ul class="mv5">${row('d', 'v', '受ける', `斬りも突きも止める。体勢を${n5(RULE.guard)}つ使って、<em>技の目盛りを一つ</em>ためる。`, '押す・剛撃・強い技には破られる。')}${row('d', 'h', '弾く', '<em>斬る</em>を弾くと、相手は一気に崩れる。', '突く・押すには負ける。')}${row('d', 'd', 'かわす', '<em>突く・押す・剛撃</em>を外す。相手は次、守るだけ。', '斬るは、追ってくる。続けて二度はできない。')}${row('d', 'b', '下がる', `<em>斬る・押す・奥義</em>を空振りさせる。当たらなければ、体勢が${n5(RULE.rest)}つ戻る。`, '突く・剛撃は、届く。')}</ul></section>
<section class="h3"><h3>体勢と間合い</h3><ul class="li"><li>体勢は五つ。なくなると<em>崩れて</em>、次の一合は何もできない。</li><li>体勢を戻せるのは、<em>下がる</em>だけ。</li><li>札の<s class="kt">勝</s>は、その手が勝つ、相手の手。</li><li>崩れた相手への一太刀は、必ず入る。傷も一つ深い。</li><li>足もとの扇が、一歩で刃の届く広さ。<em>赤い扇</em>が相手、<i class="me">明るい扇</i>が自分。</li></ul></section>
<section class="h4"><h3 class="ht">技（${me.name}）</h3><p class="ld" style="text-align:left"><em>受ける</em>と一つ、弾く・かわすが決まると一つ、斬られても一つ、目盛りがたまる。たまった分の中から、出す技を選ぶ。</p><ul class="tcs"><li>${lv(1)}<div><b>${me.skill}</b>　${me.does}。</div></li><li>${lv(2)}<div><b>${me.skill2}</b>　${me.does2}。</div></li><li><span class="ps" role="img" aria-label="命が残り${N[RULE.last]}つ">${P.repeat(RULE.last)}</span><div><b>奥義</b>　<em>命が残り${N[RULE.last]}つになると</em>、その一本で一度だけ、<em>崩されていても</em>出せる。目盛りは使わない。命を${N[RULE.ougi]}つ奪う。防ぐには、<em>下がる</em>だけ。</div></li></ul></section>
<section class="h5"><h3>剣士</h3><ul class="wp">${IDS.map(id => { const c = CAST[id]; return `<li data-c="${c.crest}"><b>${c.name}<small>${c.armName}</small></b><span>${c.strong}</span></li>`; }).join('')}</ul></section>`;
}
