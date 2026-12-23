// 遊び方（理合い）。表も数も、計算側の決まり（duel.js の RULE・COST・nature）から書き出す。決まりを変えれば、ここも変わる
import { RULE, COST, nature, stand, VERB } from './duel.js';
import { CAST, IDS } from './cast.js';
import { icon, chip } from './ui.js';
const N = '〇一二三四五六七八九十'.split(''), n10 = x => N[Math.round(x * 10)], st = stand(1.6, 'chu', 'chu', ['kata', 'yari']), petals = n => `<span class="ps" aria-label="命${n}">${'<svg viewBox="0 0 24 26" aria-hidden="true"><path class="pb" d="M12 25C5 20 1.500 14 3 8C4.200 3.500 8 1.200 11 3.200C11.600 3.600 12 4 12 4.600C12 4 12.400 3.600 13 3.200C16 1.200 19.800 3.500 21 8C22.500 14 19 20 12 25Z"/></svg>'.repeat(n)}</span>`, dots = k => `<i class="ct" style="--n:${Math.round(k * 10)}" aria-label="気力${Math.round(k * 10)}"></i>`;
const sen = '<i class="sn" aria-label="先手">先</i>', ok = t => `<td class="ok">${t}${sen}</td>`, ng = t => `<td class="ng">${t}</td>`, so = t => `<td class="so">${t}</td>`;
const NOTE = { k: '刀が中段なら', m: '刀が低いと', j: '刀が高いと', t: '離れていると', o: '近いと' };
const row = m => { const q = nature(st, 0, m); return `<tr><th scope="row"><span class="nm">${chip(m, q)}<b>${VERB[m]}</b></span><small>${NOTE[m]}</small></th><td class="ef">${q.hit ? petals(q.hit) : `気力−${n10(q.ki)}`}</td>${q.parry ? ok('弾ける') : m === 'j' ? so('受け止める') : ng(m === 'o' ? '押される' : `突かれる${petals(q.hit + RULE.deep.open)}`)}${q.dodge ? ok('外れる') : ng('当たる')}</tr>`; };
const TRAIT = { kata: '斬る・払う・断つが、よくつながる', odachi: '斬りは弾かれず、突かれても止まらない。振りは遅い', yari: '突きが遠くまで届く。懐に入られると、柄で打つだけになる', nagi: '離れた相手には、かわせない払い。近づくと、縦に斬る。懐では、柄で打つだけになる' };
export function helpHTML(arm) {
  const L = RULE.lose; return `<h2 id="dh">遊び方</h2>
<section class="h1"><div class="compass" role="img" aria-label="上は斬る、右は突く・押す、下は弾く、左はかわす、真ん中はその剣士だけの技"><svg viewBox="0 0 200 200" aria-hidden="true"><path class="ar" d="M92 76L100 68L108 76M124 92L132 100L124 108M92 124L100 132L108 124M76 92L68 100L76 108"/></svg>${[['k', 50, 14, '斬る'], ['o', 85, 50, '突く・押す'], ['h', 50, 86, '弾く'], ['d', 15, 50, 'かわす']].map(([m, x, y, t]) => `<span style="left:${x}%;top:${y}%">${icon(m, '', arm)}${t}</span>`).join('')}<b>技</b></div>
<ul><li>一合ごとに、時がほとんど止まる。次の手は、<em>好きなだけ</em>考えて選ぶ。</li><li>右上で<mark>光る札</mark>が、相手の狙い。強い相手ほど見えにくく、誘いも混じる。</li><li>ときどき、相手から先に仕掛けてくる。来る太刀筋を見て、返す。</li><li>命は${N[RULE.life]}つ。散り尽きると一本。先に<em>二本</em>取れば勝ち。</li></ul></section>
<section class="h2"><h3>攻めと守り</h3><table><thead><tr><th scope="col">攻める手</th><th scope="col">当たると</th><th scope="col">弾く${dots(COST.h)}</th><th scope="col">かわす${dots(COST.x)}</th></tr></thead><tbody>${['k', 'm', 'j', 't', 'o'].map(row).join('')}</tbody></table><p class="ky"><span><i class="kb"></i>墨色の筋は弾ける</span><span><i class="kr"></i>朱色の筋は弾けない</span><span><i class="kw"></i>横に広い筋はかわせない</span></p></section>
<section class="h3"><h3>速さと先手</h3><ul><li>攻め合いは、<em>先に届いた方</em>が当たる。速い順に、押す・斬る・断つ・突く・払う。</li><li>足もとの線は、斬りが一歩で届く長さ。線より遠いと、突くが先に届く。</li><li>守りが決まるか、押し込むと${sen}。次の攻めは、相手より早い。</li><li>先を取られても、弾く・かわすは間に合う。</li><li>攻めてこないのにかわすと、かわし損。空振りと同じで、後手になる。</li><li>かわすは、続けて二度は出せない。</li></ul></section>
<section class="h4"><h3>気力</h3><ul><li>手を出すと、札の下の粒だけ減る。一合ごとに${n10(RULE.back)}つ戻る。</li><li>弾かれると−${n10(L.parry)}、押し込まれると−${n10(L.shove)}、押しをかわされると−${n10(L.pass)}。</li><li>尽きると<em>息切れ</em>。攻められず、傷がひとつ深くなる。</li></ul></section>
<section class="h5"><h3>武器と技</h3><ul class="wp">${IDS.map(id => { const c = CAST[id]; return `<li data-c="${c.crest}"><b>${c.name}<small>${c.armName}</small></b><span>${TRAIT[c.arm]}。<br><em>${c.skill}</em>…${c.does}。</span></li>`; }).join('')}</ul></section>`;
}
