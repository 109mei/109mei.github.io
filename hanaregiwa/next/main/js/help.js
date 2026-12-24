// 遊び方。数は、決まり（rules.js の RULE）から書き出す
import { RULE, LIFE, MOVES } from './fight.js?v=1224183858';
import { VERBS } from './moves.js?v=1224183858';
import { icon, chips } from './ui.js?v=1224183858';
export function helpHTML(arm) {
  const M = MOVES[arm] || MOVES.kata, [k, t, f] = VERBS[arm] || VERBS.kata, ga = `<i class="ef ga"><q>＋</q>${chips(1, 'ga')}</i>`, use = n => `<i class="ef use">${chips(n, 'ga')}<q>使う</q></i>`;
  const mv = (r, m, name, ef, note) => `<li class="${r}">${icon(m, '', arm)}<div><b>${name}</b>${ef}<p>${note}</p></div></li>`;
  return `<h2 id="dh">遊び方</h2>
<section class="top"><p>二人が<em>同時に</em>、一手ずつ出す。考える時間は、いくらでもある。<br>体力（${LIFE}）がなくなったら負け。先に2本取れば勝ち。</p></section>
<section><h3>攻める</h3><ul class="mv">${mv('atk', 'k', k, '', '主役の一撃。傷が大きい。弾かれると、自分が崩れる。')}${mv('atk', 't', t, '', M.t.k === 'shot' ? '離れた相手に届く。弾かれても崩れない。' : '逃げる相手に追いつく。軽いので、弾かれても崩れない。')}${mv('atk', 'f', f, '', '体ごとの攻め。弾く・かわすでは、防げない。攻めてくる相手には、先に当てられる。')}</ul>
<h3>守る</h3><ul class="mv">${mv('def', 'h', '弾く', '', '刃を弾く。重い攻めを弾くと、相手が崩れる。')}${mv('def', 'x', 'かわす', ga, '横へかわす。重い攻めをかわすと、相手の背中を取る。')}${mv('def', 'b', '下がる', ga, '間合いの外へ逃げて、空振りさせる。壁際では使えない。')}</ul></section>
<section><h3>必殺</h3><ul class="mv">${mv('tec', 'g', '剛撃', use(1), '打たれても止まらない、重い一撃。')}${mv('tec', 's', 'カウンター', use(1), 'どの攻めも受け流して、返す。つかまれると、出せない。攻めてこなければ、ゲージのむだ。')}${mv('tec', 'z', '超必殺', use(RULE.zcost), `いちばん大きな技。体力が${RULE.last}以下なら、ゲージがなくても一度だけ出せる。`)}</ul></section>
<section><h3>覚えること</h3><ul class="li"><li><em>間合い</em>：武器によって、届く歩数がちがう。届かない札は、暗くなる。</li><li><em>崩れた</em>：次の一手は動けない。どの攻めも必ず当たる。</li><li><em>背中を取られた</em>：次の一手は、弾く・カウンターが出せず、攻めも遅れる。</li><li><em>壁際</em>：下がれず、受ける傷が1つ増える。飛ばされて壁に当たると、崩れることもある。</li><li><em>必殺ゲージ</em>：3つまで。守りが決まったときや、大きな傷を受けたときにたまる。次のラウンドへ持ち越せる。</li><li><em>キャラ</em>：技も、得意な間合いも、いつも働く特技も、全員ちがう。札を長押しすると、その技の説明が出る。</li></ul></section>`;
}
