// 決まり。二人が同時に出した手から、だれが当て、だれが崩れ、二人がどこに立つかを出す。動きのことは知らない（動きは fight.js）
//
// 場所：左右に伸びる一本の線を、歩数で数える。room[i]＝その人の背中から壁までの歩数  d＝二人のあいだの歩数（0近い 1中くらい 2遠い 3とても遠い）。
//       いつも room[0] + room[1] + d = cells。flip=1 なら、0番の人が右に立っている（入れ替わったとき）
// 攻めは「踏み込んで（a）、届けば（r）、当たる」。両方が届くなら、先に当たるまでの時間（v＋踏み込み＋近すぎの遅れ）が短い方が勝つ
import { MOVES, PASSIVE } from './moves.js?v=1224113545';
import { sz } from './size.js?v=1224113545';
export { MOVES, PASSIVE, sz };
export const RULE = {
  life: 10, gauge: 3, cells: 6, last: 3, // last=この体力以下で、超必殺をゲージなしで1回だけ出せる
  step: 3, // 1歩踏み込むのにかかる速さ（v と同じ単位）
  wall: 1, // 壁を背にした相手への、傷の上乗せ
  turned: 3, // 背中を取られているときの、攻めの遅れ
  zcost: 3, // 超必殺を、ふだん出すときのゲージ
  far: 2, // これ以上離れると、もう下がれない
  caught: +(globalThis.process?.env?.CAUGHT || 2), // かわそうとして崩されたときの傷
  downMax: 4, // 崩れた相手に、一度に与えられる傷の上限
};
// 体格（size.js）：小柄な人は、離れた横なぎ（hi）が当たらず、体力が少なく、1歩よけいに飛ばされる。大柄な人は、体力が多く、押されにくいが、刃が1歩遠くから届く
export const BUILD = { life: { 1: 2, 0: 0, '-1': -1 }, push: { 1: -1, 0: 0, '-1': 1 }, reach: { 1: 1, 0: 0, '-1': 0 }, ...JSON.parse(globalThis.process?.env?.BUILD || '{}') };
export const lifeOf = w => RULE.life + BUILD.life[sz(w)], reachOf = (m, foe) => m.r + (m.k ? 0 : BUILD.reach[sz(foe)]), over = (m, foe, d) => !!m.hi && sz(foe) < 0 && d > 0; // over=頭の上を通りすぎる
export const LIFE = RULE.life, ORDER = 'ktfhxbgsz', SLOT = Object.fromEntries([...ORDER].map((m, s) => [m, s])), ATTACK = /^[ktfgz]$/, isTech = m => /^[gsz]$/.test(m);
const { min, max } = Math, clamp = (x, a, b) => min(b, max(a, x));
export const move = (w, id) => MOVES[w]?.[id], pas = (st, i) => MOVES[st.w[i]].pas;
export const ready = (st, i) => st.life[i] <= RULE.last && !st.og?.[i]; // ゲージなしで超必殺を出せる（ラウンドに1回）
export const cost = (st, i, m) => m === 'z' ? ready(st, i) ? 0 : RULE.zcost : move(st.w[i], m)?.c || 0;
export const room = (st, i) => st.room[i];
export function why(st, i, m) { // 出せないわけ（出せるなら ''）
  if (st.fall?.[i]) return m === 'z' && ready(st, i) ? '' : 'down';
  if (m === 'b') return st.room[i] <= 0 && !(pas(st, i) === 'kage' && st.d < RULE.far) ? 'wall' : st.d >= RULE.far ? 'far' : '';
  if (st.back?.[i] && (m === 'h' || m === 's')) return 'back';
  if (m === 'z') return ready(st, i) || st.sp[i] >= RULE.zcost ? '' : 'calm';
  return st.sp[i] >= cost(st, i, m) ? '' : 'none';
}
export const options = (st, i) => { const L = [...ORDER].filter(m => !why(st, i, m)); if (st.fall?.[i] || !L.length) L.push('_'); return L; };
// 札の並び。崩れていて超必殺が出せるときは、「下がる」の所が「こらえる」になる
export const menu = (st, i) => [...ORDER].map((m, s) => { if (m === 'b' && st.fall?.[i] && ready(st, i)) return { s, m: '_', ok: true, why: '' }; const w = why(st, i, m); return { s, m, ok: !w, why: w }; });
// その手が、いまの間合いで届くか（相手が動かないとき）
export const reaches = (st, i, id) => { const m = move(st.w[i], id); if (!m || id === 's' || st.fall?.[1 - i]) return true; const f = st.w[1 - i], r = reachOf(m, f), d = st.d - min(m.a, max(0, st.d - r)); return d <= r && !over(m, f, d); };
export const flies = (st, i, id) => { const m = move(st.w[i], id); if (!m || id === 's' || st.fall?.[1 - i]) return false; const r = reachOf(m, st.w[1 - i]), d = st.d - min(m.a, max(0, st.d - r)); return d <= r && over(m, st.w[1 - i], d); }; // 届いても、頭の上を通りすぎる
// いまの間合いでの、当たるまでの速さ
export const speed = (st, i, m, a) => m.v + RULE.step * a + (st.back?.[i] ? RULE.turned : 0);
/* ---------- 判定 ----------
   返すもの：dmg=受けた傷 fall・back=次の一手に残る状態 room・d・flip=立つ場所 sp・gain=ゲージ og
   how[i]=その人から見て起きたこと：hit 当てた／trade 打たれながら当てた／parry 弾いた／evade かわした／counter 返した／away 下がって外した／clash ぶつかった／whiff 届かず／''
   adv=踏み込んだ歩数 ret=下がった歩数 T=当たるまでの速さ push=相手を動かした歩数（負なら引き寄せ） pas=働いたパッシブ splat・fly・swap=だれが、壁に当たった・飛ばされた・入れ替えた */
export function judge(st, ids) {
  const w = st.w, M = ids.map((id, i) => ATTACK.test(id) ? MOVES[w[i]][id] : null), P = [pas(st, 0), pas(st, 1)], r = {
    ids, dmg: [0, 0], fall: [0, 0], back: [0, 0], how: ['', ''], adv: [0, 0], ret: [0, 0], T: [0, 0], push: [0, 0], pas: [0, 0], splat: -1, fly: -1, swap: -1, drain: [0, 0], leap: -1,
  };
  const d0 = st.d, rm = st.room.slice(), g = [0, 0]; let d = d0, flip = st.flip || 0;
  for (const i of [0, 1]) if (ids[i] === 'g' || ids[i] === 's' || ids[i] === 'z') g[i] -= cost(st, i, ids[i]);
  // 1) 下がる
  for (const i of [0, 1]) if (ids[i] === 'b') { const n = min(P[i] === 'toma' ? 2 : 1, rm[i]); r.ret[i] = n; rm[i] -= n; d += n; }
  const jump = [0, 1].map(i => ids[i] === 'b' && r.ret[i] === 0 && P[i] === 'kage'); // 壁際から跳び越える
  // 2) 攻めの踏み込みと、届くかどうか
  const down = [0, 1].map(i => ids[i] === '_'), adv = [0, 0], T = r.T, hits = [false, false], far = [0, 1].map(i => M[i] ? reachOf(M[i], w[1 - i]) : 0); r.over = [false, false];
  const chase = i => M[i] && (M[i].ch || P[i] === 'oi') && ids[1 - i] === 'b';
  for (const i of [0, 1]) if (M[i]) { const m = M[i], q = chase(i) ? d : d0; adv[i] = down[1 - i] ? max(0, d - far[i]) : min(m.a + (P[i] === 'oi' && ids[1 - i] === 'b' ? 1 : 0), max(0, q - far[i])); }
  r.want = adv.slice(); // 踏み込もうとした歩数（途中で止められる前の）
  const cramped = i => M[i].near && max(0, d - adv[0] - adv[1]) === 0 ? M[i].near : 0;
  for (const i of [0, 1]) if (M[i]) { T[i] = speed(st, i, M[i], adv[i]) + cramped(i); const q = max(0, d - adv[0] - adv[1]); hits[i] = down[1 - i] || q <= far[i]; if (hits[i] && !down[1 - i] && over(M[i], w[1 - i], q)) { hits[i] = false; r.over[i] = true; } }
  // 当てる：i が j に
  const strike = (i, o = {}) => {
    const j = 1 - i, m = o.m || M[i]; let n = m.d; const wall = rm[j] <= 0;
    if (down[j]) n = min(RULE.downMax, max(1, m.d) + (m.k === 'body' || m.k === 'grab' ? 0 : 1)); else if (n > 0 && wall) { n += RULE.wall; if (P[i] === 'kabe') { n++; r.pas[i] = 1; } }
    if (n > 0) {
      if (P[i] === 'sente' && o.first) { n++; r.pas[i] = 1; } if (P[i] === 'togi' && st.life[j] <= 3) { n++; r.pas[i] = 1; } if (P[i] === 'sute' && st.life[i] <= 4) { n++; r.pas[i] = 1; }
      if (P[i] === 'nobi' && d >= 2 && !down[j]) { n++; r.pas[i] = 1; } if (P[i] === 'kyusho' && (down[j] || st.back?.[j])) { n++; r.pas[i] = 1; } if (P[i] === 'juden' && st.sp[i] >= RULE.gauge && /[kt]/.test(ids[i])) { n++; r.pas[i] = 1; }
      if (P[j] === 'buatsu' && n >= 3) { n--; r.pas[j] = 1; }
    }
    r.dmg[j] += n; if (m.fall && !down[j]) { if (m.k === 'body' && ids[j] === 'x') { r.back[j] = 1; r.dmg[j] += max(0, RULE.caught - m.d); } /* かわそうとした体は、崩れるかわりに、傷を受けて背中を取られる */ else r.fall[j] = 1; } if (m.back) r.back[j] = 1; if (m.drain) { const q = min(m.drain, st.sp[j]); g[j] -= q; g[i] += q; r.drain[i] = q; }
    const p = m.p > 0 && m.p < 9 ? max(0, m.p + BUILD.push[sz(w[j])]) : m.p || 0; if (p > 0) { const q = min(p, rm[j]); rm[j] -= q; d += q; r.push[i] = q; if (p >= 9) r.fly = j; if (q < p && (m.splat || p >= 9)) { r.splat = j; if (m.splat && !down[j]) r.fall[j] = 1; } } else if (p < 0) { const q = min(-p, d); d -= q; rm[j] += q; r.push[i] = -q; }
    if (m.swap) r.swap = i;
  };
  const go = i => { rm[i] += adv[i]; d -= adv[i]; r.adv[i] = adv[i]; };
  const both = M[0] && M[1];
  if (both && hits[0] && hits[1]) { // 両方が届く
    let s = T[0] === T[1] ? -1 : T[0] < T[1] ? 0 : 1; if (s < 0) { const e = i => (M[i].k ? 0 : 1) + (P[i] === 'sente' ? .5 : 0), q = e(0) - e(1); if (q) s = q > 0 ? 0 : 1; } // 同時なら、刃が蹴りやつかみに勝つ
    if (s < 0) { r.how = ['clash', 'clash']; } // 同じ速さ：ぶつかって、もとの間合いへ戻る
    else {
      const l = 1 - s, m = M[l], q = M[s], ar = (m.ar || 0) || (P[l] === 'omoi' && ids[l] === 'k' ? 1 : 0), hold = ids[s] !== 'z' && q.k !== 'grab' && (ar >= 2 || ar === 1 && (q.lt || q.d <= 1 && q.k !== 'body')); // hold=打たれても止まらない
      // 負けた側は、相手の届く所まで来て、そこで打たれる
      if (hold) { if (ar === 1 && P[l] === 'omoi' && ids[l] === 'k') r.pas[l] = 1; let x = adv[0] + adv[1] - d; if (x > 0) adv[s] = max(0, adv[s] - x); go(0); go(1); r.how[s] = 'trade'; r.how[l] = 'hit'; if (!q.k && ids[l] !== 'g' || q.k === 'shot') r.dmg[l] += ids[l] === 'g' ? 0 : min(q.d, 1); r.armor = l; strike(l); }
      else { adv[l] = min(adv[l], max(0, d - adv[s] - far[s])); go(s); go(l); r.how[s] = 'hit'; r.how[l] = 'cut'; strike(s, { first: 1 }); }
    }
  } else if (both) { go(0); go(1); for (const i of [0, 1]) if (hits[i]) { r.how[i] = 'hit'; r.how[1 - i] = 'cut'; strike(i); } else r.how[i] ||= 'whiff'; } // 片方だけが届く、または、どちらも届かない
  else for (const i of [0, 1]) {
    const j = 1 - i, m = M[i], fo = ids[j]; if (!m) continue; go(i);
    if (!hits[i]) { r.how[i] = 'whiff'; if (fo === 'b') { r.how[j] = 'away'; g[j]++; if (P[j] === 'nagasu' && d <= 1) { r.dmg[i]++; r.pas[j] = 1; } } continue; }
    if (jump[j]) { r.how[j] = 'away'; r.how[i] = 'whiff'; g[j]++; r.leap = j; r.pas[j] = 1; continue; }
    if (fo === 's' && m.k !== 'grab') { const c = MOVES[w[j]].s; r.how[j] = 'counter'; strike(j, { m: c }); continue; }
    if (fo === 'h' && m.k !== 'body' && m.k !== 'grab') { r.how[j] = 'parry'; if (m.lt || m.k === 'shot' || ids[i] === 'g' || P[i] === 'ren' && ids[i] === 'k') { g[j]++; if (ids[i] === 'k' && !m.lt) r.pas[i] = 1; } else r.fall[i] = 1; if (P[j] === 'miki') { g[j]++; r.pas[j] = 1; } if (P[j] === 'mamori') { const q = min(2, rm[i]); rm[i] -= q; d += q; r.push[j] = q; r.pas[j] = 1; } continue; }
    if (fo === 'x' && m.k !== 'body' && m.k !== 'grab') { r.how[j] = 'evade'; g[j]++; if (m.hv) r.fall[i] = 1; else if (d === 0 && rm[j] <= 0) r.leap = j; else if (!m.lt && m.k !== 'shot') r.back[i] = 1; if (P[j] === 'maru' && d <= 1) { r.dmg[i]++; r.pas[j] = 1; } if (P[j] === 'kaze' && rm[j] > 0 && r.leap !== j) { rm[j]--; d++; r.push[j] = 0; r.ret[j] = 1; r.pas[j] = 1; } continue; }
    r.how[i] = 'hit'; strike(i);
  }
  for (const i of [0, 1]) if (jump[i] && r.leap < 0) { r.leap = i; r.pas[i] = 1; }
  for (const i of [0, 1]) if (r.dmg[i] >= 3) g[i]++; // 大きな傷を受けると、必殺ゲージがたまる
  // 3) 入れ替わり：背中の空きを取り替える
  if (r.swap >= 0 || r.leap >= 0) { const q = rm[0]; rm[0] = rm[1]; rm[1] = q; flip ^= 1; }
  // 4) 離れすぎたら、飛ばした側（なければ、背中の空きが多い側）が歩み寄る
  while (d > RULE.far + (ids.includes('b') ? 1 : 0)) { const f = r.fly >= 0 ? 1 - r.fly : r.push[0] > 0 ? 0 : r.push[1] > 0 ? 1 : rm[0] < rm[1] ? 0 : 1; rm[f]++; d--; r.follow = f; }
  // 5) 遠いまま、だれも当てず、下がりもしなければ、次までに歩み寄る（背中の空きが多い方が前へ出る。同じなら二人とも）。下がった分は、そのまま壁に近づいたことになる
  if (d >= 2 && !r.dmg[0] && !r.dmg[1] && !r.ret[0] && !r.ret[1] && !r.push[0] && !r.push[1] && r.leap < 0 && r.swap < 0) { if (rm[0] === rm[1]) { rm[0]++; rm[1]++; d -= 2; r.near = 2; } else { const i = rm[0] > rm[1] ? 0 : 1; rm[i]++; d--; r.near = i; } }
  if (r.fall[0] && r.fall[1]) r.fall = [0, 0]; if (r.fall[0]) r.back = [0, 0]; if (r.fall[1]) r.back = [0, 0]; if (r.back[0] && r.back[1]) r.back = [0, 0];
  const life = [0, 1].map(i => st.life[i] - r.dmg[i]), win = life[0] <= 0 && life[1] <= 0 ? 2 : life[0] <= 0 ? 1 : life[1] <= 0 ? 0 : -1;
  if (win >= 0) r.fall = [0, 0], r.back = [0, 0];
  return Object.assign(r, { dg: [0, 1].map(i => g[i] + (/[gsz]/.test(ids[i]) ? cost(st, i, ids[i]) : 0) - r.drain[i] + r.drain[1 - i]), life, win, room: rm, d, flip, sp: [0, 1].map(i => clamp(st.sp[i] + g[i], 0, RULE.gauge)), gain: [0, 1].map(i => { const c = cost(st, i, ids[i]) || 0, q = clamp(st.sp[i] + g[i], 0, RULE.gauge) - (st.sp[i] - c); return max(0, q); }), og: [0, 1].map(i => st.og?.[i] || ids[i] === 'z' && ready(st, i) ? 1 : 0) });
}
