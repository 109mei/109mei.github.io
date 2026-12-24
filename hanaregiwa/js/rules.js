// 決まり。二人が同時に出した手から、だれが当て、だれが崩れ、二人がどこに立つかを出す。動きのことは知らない（動きは fight.js）
//
// 場所：左右に伸びる一本の線を、歩数で数える。room[i]＝その人の背中から壁までの歩数  d＝二人のあいだの歩数（0近い 1中くらい 2遠い 3とても遠い）。
//       いつも room[0] + room[1] + d = cells。下がるのは、壁に着くまで何度でもできる。flip=1 なら、0番の人が右に立っている（入れ替わったとき）
// 攻めは「踏み込んで（a）、届けば（r）、当たる」。両方が届くなら、先に当たるまでの時間（v＋踏み込み＋近すぎの遅れ）が短い方が勝つ
// 技の働きは、種類の印（moves.js の TYPES）で決まる。だれの技かでは変わらない。その人だけの力（OWN）は、q[i]＝ためた数として持ち、下の MOD（技の数を変える）と grow（たまり方）に書く
import { MOVES, OWN, TYPES } from './moves.js?v=12250238';
import { sz } from './size.js?v=12250238';
export { MOVES, OWN, TYPES, sz };
const env = k => globalThis.process?.env?.[k];
export const RULE = {
  life: 10, gauge: 3, cells: 8, last: 3, sp0: 1, // last=この体力以下なら、超必殺をゲージなしで出せる（超必殺は、勝負を通して1回だけ） sp0=はじめに持っている必殺ゲージ
  step: 3, // 1歩踏み込むのにかかる速さ（v と同じ単位）
  wall: 1, // 壁を背にした相手への、傷の上乗せ
  crash: +(env('CRASH') || 2), // 崩されて、壁に叩きつけられたときの傷（崩すそのものには、傷がない）
  turned: 3, // 背中を取られているときの、攻めの遅れ
  zcost: 3, // 超必殺を、ふだん出すときのゲージ
  trap: 2, // 罠の広さ（マス）
  chase: 3, // 壁まで飛ばしたとき、飛ばした側が追いつく間合い
  downMax: 4, // 崩れた相手に、一度に与えられる傷の上限
};
// 体格（size.js）：小柄な人は、離れた横なぎ（hi）が当たらず、体力が少なく、1歩よけいに飛ばされる。大柄な人は、体力が多く、押されにくいが、刃が1歩遠くから届く
export const BUILD = { life: { 1: 1, 0: 0, '-1': -1 }, push: { 1: -1, 0: 0, '-1': 1 }, reach: { 1: 1, 0: 0, '-1': 0 }, ...JSON.parse(env('BUILD') || '{}') };
export const LIFES = JSON.parse(env('LIFES') || '{}'); // 強さ合わせで、体力を試しに変える
// 罠は、床の決まったマスに置く。q＝0 なし／1＋t（t＝置いた人の背中の壁から数えた、手前のマス。相手が背中の壁から t・t+1 の場所に立つと、罠の上）。人が動いても、罠は動かない
// 相手の立つ場所は、背中の壁から数えて room＋2＋d。入れ替わると、数え始める壁が反対になる（t → 9−t）
export const SPOTS = RULE.cells + 1, netAt = (st, i) => st.w[i] === 'whip' && st.q?.[i] ? st.q[i] - 3 - st.room[i] : null; // netAt=置いた人から見て、罠の手前のマスが何歩先か（0＝すぐ前。負なら後ろ）
const setAt = room => 1 + min(room + 2, SPOTS), turned_ = q => q ? 2 + SPOTS - q : 0, cap = w => w === 'whip' ? 1 + SPOTS : OWN[w]?.max || 0;
export const lifeOf = w => RULE.life + (MOVES[w]?.hp ?? 0) + BUILD.life[sz(w)] + (LIFES[w] || 0), reachOf = (m, foe) => m.r + (m.k ? 0 : BUILD.reach[sz(foe)]), over = (m, foe, d) => !!m.hi && sz(foe) < 0 && d > 0; // over=頭の上を通りすぎる
export const LIFE = RULE.life, ORDER = 'ktfhxbgsz', SLOT = Object.fromEntries([...ORDER].map((m, s) => [m, s])), OWNS = 'ktfgsz', isTech = m => /^[gsz]$/.test(m);
const { min, max } = Math, clamp = (x, a, b) => min(b, max(a, x)), HITS = /[LHNSDJZ]/, GUARD = /^[hxb]$/;
/* ---------- その人だけの力：技の数を変える ---------- q=ためた数 id=札 m=もとの技 st,i=場面。返すのは、変わる所だけ */
const STEP_ = id => ({ k: 1, t: 2, g: 3, s: 4 })[id] || 0; // 双刃剣の舞：前に当てた技（1 技1 2 技2 3 必殺1 4 必殺2。必殺2つも、ちがう技に数える）
const MOD = {
  kata: (q, id, m) => id === 'k' && q && { d: m.d + q },
  odachi: (q, id, m) => m.d && q && { d: m.d + q },
  yari: (q, id, m) => q && /[tg]/.test(id) && { d: m.d + q },
  nagi: (q, id, m) => q && m.d && id !== 'z' && STEP_(id) !== q && { d: m.d + 1 }, // 前とちがう技
  soken: (q, id, m) => q >= 3 && id === 'k' && { d: m.d + 2, multi: 1 },
  rapier: q => q && { fast: 4 },
  axe: (q, id, m) => q && /[kg]/.test(id) && { d: m.d + q },
  scythe: (q, id, m) => q >= 3 && /[kt]/.test(id) && { d: m.d + 1, r: m.r + 1 },
  dagger: q => q && { sure: 1 },
  claw: q => q && { fast: q },
  hatchet: (q, id, m, st, i) => st.life[i] <= 4 && m.d && { d: m.d + 1 },
  chakram: (q, id, m) => id === 'k' && q && { d: max(1, m.d - 1) },
  beam: (q, id, m) => q && /[ktg]/.test(id) && { d: m.d + 1, r: m.r + 1 },
};
const memo = {};
// いまの場面での、その札の技（ためた数で変わる）
export function eff(st, i, id) {
  const w = st.w[i], m = MOVES[w]?.[id]; if (!m || !MOD[w]) return m; const q = st.q?.[i] || 0, k = w + id + q + (w === 'hatchet' && st.life[i] <= 4 ? '!' : ''); if (k in memo && memo[k][0] === m && memo[k][2] === m.d * 1e4 + (m.v || 0) * 100 + (m.r || 0)) return memo[k][1];
  const c = HITS.test(m.ty) || m.ty === 'C' ? MOD[w](q, id, m, st, i) : 0, e = c ? { ...m, ...c } : m; if (c && c.fast) e.v = max(4, m.v - c.fast); memo[k] = [m, e, m.d * 1e4 + (m.v || 0) * 100 + (m.r || 0)]; return e;
}
export const move = (w, id) => MOVES[w]?.[id], typeOf = (w, id) => MOVES[w]?.[id]?.ty || '', isHit = (w, id) => HITS.test(typeOf(w, id)); // isHit=相手に向かっていく技か
export const ready = (st, i) => st.life[i] <= RULE.last && !st.og?.[i]; // ゲージなしで超必殺を出せる。og=もう使った（勝負を通して1回）
export const cost = (st, i, m) => m === 'z' ? ready(st, i) ? 0 : RULE.zcost : move(st.w[i], m)?.c || 0;
export const room = (st, i) => st.room[i];
export function why(st, i, m) { // 出せないわけ（出せるなら ''）
  if (st.fall?.[i]) return m === 'z' && ready(st, i) ? '' : 'down';
  if (m === 'b') return st.room[i] <= 0 ? 'wall' : '';
  const w = st.w[i], e = move(w, m), q = st.q?.[i] || 0;
  if (st.back?.[i] && (m === 'h' || e?.ty === 'C')) return 'back';
  if (m === 'z') return st.og?.[i] ? 'used' : ready(st, i) || st.sp[i] >= RULE.zcost ? '' : 'calm';
  if (w === 'shinobi' && m === 't' && !q) return 'empty'; if (w === 'chakram' && m === 't' && q) return 'out'; if (w === 'whip' && m === 's' && q === setAt(st.room[i])) return 'set'; if (w === 'odachi' && m === 's' && q >= 2) return 'full';
  if (e?.lf && st.life[i] <= e.lf) return 'blood';
  return st.sp[i] >= cost(st, i, m) ? '' : 'none';
}
export const options = (st, i) => { const L = [...ORDER].filter(m => !why(st, i, m)); if (st.fall?.[i] || !L.length) L.push('_'); return L; };
// 札の並び。崩れていて超必殺が出せるときは、「下がる」の所が「こらえる」になる
export const menu = (st, i) => [...ORDER].map((m, s) => { if (m === 'b' && st.fall?.[i] && ready(st, i)) return { s, m: '_', ok: true, why: '' }; const w = why(st, i, m); return { s, m, ok: !w, why: w }; });
// その手が、いまの間合いで届くか（相手が動かないとき）
export const reaches = (st, i, id) => { const m = eff(st, i, id); if (!m || !HITS.test(m.ty) || st.fall?.[1 - i]) return true; const f = st.w[1 - i], r = reachOf(m, f), d = st.d - min(m.a, max(0, st.d - r)); return d <= r && !over(m, f, d); };
export const flies = (st, i, id) => { const m = eff(st, i, id); if (!m || !HITS.test(m.ty) || st.fall?.[1 - i]) return false; const r = reachOf(m, st.w[1 - i]), d = st.d - min(m.a, max(0, st.d - r)); return d <= r && over(m, st.w[1 - i], d); }; // 届いても、頭の上を通りすぎる
// いまの間合いでの、当たるまでの速さ
export const speed = (st, i, m, a) => m.v + RULE.step * a + (st.back?.[i] ? RULE.turned : 0);
/* ---------- 判定 ----------
   返すもの：dmg=受けた傷 heal=戻った体力 fall・back=次の一手に残る状態 room・d・flip=立つ場所 sp・gain=ゲージ og q=ためた数
   how[i]=その人から見て起きたこと：hit 当てた／trade 打たれながら当てた／parry 弾いた／evade かわした／counter 返した／away 下がって外した／clash ぶつかった／whiff 届かず／trap 攻めの途中で罠にかかった／set 構えた・罠を置いた／''
   adv=踏み込んだ歩数 ret=下がった歩数 T=当たるまでの速さ push=相手を動かした歩数（負なら引き寄せ） own=その人だけの力が働いた splat・fly・swap=だれが、壁に当たった・飛ばされた・入れ替えた leap=相手を跳び越えた人 crash=壁の傷を受けた人 snare[i]=動いた先が罠のマスで、かかった */
export function judge(st, ids) {
  const w = st.w, Q = [st.q?.[0] || 0, st.q?.[1] || 0], E = ids.map((id, i) => eff(st, i, id)), M = E.map(m => m && HITS.test(m.ty) ? m : null), ty = E.map((m, i) => m ? m.ty : ''), r = {
    ids, dmg: [0, 0], heal: [0, 0], fall: [0, 0], back: [0, 0], how: ['', ''], adv: [0, 0], ret: [0, 0], T: [0, 0], push: [0, 0], own: [0, 0], splat: -1, fly: -1, swap: -1, drain: [0, 0], leap: -1, crash: -1, trap: -1, ring: [0, 0], self: [0, 0], m: E,
  };
  const d0 = st.d, rm = st.room.slice(), g = [0, 0], pay = [0, 0]; let d = d0, flip = st.flip || 0;
  for (const i of [0, 1]) { pay[i] = cost(st, i, ids[i]); if (E[i]?.lf) r.dmg[i] += r.self[i] = E[i].lf; }
  // 1) 下がる
  for (const i of [0, 1]) if (ids[i] === 'b') { const n = max(0, min(w[i] === 'sabre' ? 2 : 1, rm[i])); r.ret[i] = n; rm[i] -= n; d += n; }
  // 2) 攻めの踏み込みと、届くかどうか
  const down = [0, 1].map(i => ids[i] === '_'), adv = [0, 0], caught = [0, 0], T = r.T, hits = [false, false], far = [0, 1].map(i => M[i] ? reachOf(M[i], w[1 - i]) : 0); r.over = [false, false];
  for (const i of [0, 1]) if (M[i]) { const m = M[i], q = m.ch && ids[1 - i] === 'b' ? d : d0; adv[i] = down[1 - i] ? max(0, d - far[i]) : min(m.a, max(0, q - far[i])); }
  r.want = adv.slice(); // 踏み込もうとした歩数（途中で止められる前の）
  // 罠：罠のマスから攻めた人・罠のマスへ踏みこんだ人・罠の上を通りぬける人は、そこで引っかかって崩れる。跳びかかりだけは、飛び越える
  for (const i of [0, 1]) { const j = 1 - i; if (w[i] !== 'whip' || !Q[i] || !M[j] || M[j].ty === 'J') continue; const k = Q[i] - 3 - rm[i], to = M[j].swap && d - adv[j] <= far[j] ? 0 : d - adv[j]; let c = -1; for (let n = k + RULE.trap - 1; n >= k; n--) if (n >= 0 && n <= d && n >= to) { c = n; break; } if (c >= 0) caught[j] = d - c + 1; }
  for (const j of [0, 1]) if (caught[j]) { const n = min(caught[j] - 1, d); r.trap = j; r.how[j] = 'trap'; r.own[1 - j] = 1; r.adv[j] = n; adv[j] = 0; rm[j] += n; d -= n; M[j] = null; r.fall[j] = 1; }
  if (r.trap >= 0) for (const i of [0, 1]) if (M[i]) adv[i] = min(adv[i], max(0, d - far[i])); // 相手が罠まで進んで近づいた分、踏み込みは少なくてすむ（引かないと、間が負になる）
  const near = i => M[i].near && max(0, d - adv[0] - adv[1]) === 0 ? M[i].near : 0;
  for (const i of [0, 1]) if (M[i]) { T[i] = speed(st, i, M[i], adv[i]) + near(i); const q = max(0, d - adv[0] - adv[1]); hits[i] = down[1 - i] || q <= far[i]; if (hits[i] && !down[1 - i] && over(M[i], w[1 - i], q)) { hits[i] = false; r.over[i] = true; } }
  // 当てる：i が j に
  const strike = (i, o = {}) => {
    const j = 1 - i, m = o.m || M[i]; let n = m.d; const wall = rm[j] <= 0, throw_ = m.ty === 'N';
    if (down[j]) n = min(RULE.downMax, throw_ ? max(1, m.d) : m.d + 1); else if (n > 0 && wall && !throw_) n += RULE.wall;
    if (n > 0 && w[j] === 'halberd' && Q[j] > 0) { n--; r.own[j] = 1; r.shell = j; } if (n > 0 && ty[j] === 'U') n--; // 鎧・盾の構え
    r.dmg[j] += n; if (m.fall && !down[j]) r.fall[j] = 1; if (m.back && !(throw_ && st.back?.[j])) r.back[j] = 1; if (m.drain) { const q = min(m.drain, st.sp[j]); g[j] -= q; g[i] += q; r.drain[i] = q; }
    const p = m.p > 0 && m.p < 9 ? max(0, m.p + BUILD.push[sz(w[j])]) : m.p || 0; if (p > 0) { const q = min(p, rm[j]); rm[j] -= q; d += q; r.push[i] = q; if (p >= 9) r.fly = j; if (q < p && rm[j] <= 0 && (throw_ || p >= 9)) r.splat = j; } else if (p < 0) { const q = min(-p, d); d -= q; rm[j] += q; r.push[i] = -q; }
    if (throw_ && !m.d && !down[j] && !m.swap && p >= 0 && rm[j] <= 0 && (wall || r.splat === j)) { r.dmg[j] += RULE.crash; r.crash = j; } // 壁を背にして崩されると、壁に当たって傷を受ける
    if (m.swap) r.swap = i;
  };
  const go = i => { rm[i] += adv[i]; d -= adv[i]; r.adv[i] = max(r.adv[i], adv[i]); };
  const both = M[0] && M[1];
  if (both && hits[0] && hits[1]) { // 両方が届く
    let s = T[0] === T[1] ? -1 : T[0] < T[1] ? 0 : 1; const t = M.map(m => m.ty), L = i => t[i] === 'N' || t[i] === 'S'; // 投げは、攻めてくる相手に負ける。跳びかかりは、投げと飛び道具を飛び越える
    for (const i of [0, 1]) { const j = 1 - i; if (t[i] === 'J' && L(j)) s = i; else if (t[j] === 'N' && t[i] !== 'N') s = i; }
    if (s < 0) { r.how = ['clash', 'clash']; } // 同じ速さ：ぶつかって、もとの間合いへ戻る
    else {
      const l = 1 - s, m = M[l], q = M[s], hold = q.ty !== 'Z' && t[l] !== 'N' && !(t[s] === 'J' && L(l)) && (m.ar >= 2 || m.ty === 'D' && /[LS]/.test(q.ty)); // hold=打たれても止まらない
      // 負けた側は、相手の届く所まで来て、そこで打たれる
      if (hold) { let x = adv[0] + adv[1] - d; if (x > 0) adv[s] = max(0, adv[s] - x); go(0); go(1); r.how[s] = 'trade'; r.how[l] = 'hit'; r.dmg[l] += min(q.d, 1); r.armor = l; strike(l); }
      else { adv[l] = min(adv[l], max(0, d - adv[s] - far[s])); go(s); go(l); r.how[s] = 'hit'; r.how[l] = 'cut'; strike(s); }
    }
  } else if (both) { go(0); go(1); for (const i of [0, 1]) if (hits[i]) { r.how[i] = 'hit'; r.how[1 - i] = 'cut'; strike(i); } else r.how[i] ||= 'whiff'; } // 片方だけが届く、または、どちらも届かない
  else for (const i of [0, 1]) {
    const j = 1 - i, m = M[i], fo = ids[j]; if (!m) continue; const thr = m.ty === 'N', heavy = /[HDJZ]/.test(m.ty); go(i);
    if (!hits[i]) { r.how[i] = 'whiff'; if (fo === 'b') { r.how[j] = 'away'; g[j]++; } continue; }
    if (ty[j] === 'C' && !thr) { r.how[j] = 'counter'; strike(j, { m: E[j] }); continue; }
    if (fo === 'h' && !thr && !m.sure) { r.how[j] = 'parry'; g[j]++; if (heavy) r.fall[i] = 1; continue; }
    if (fo === 'x' && !thr && !m.sure) { r.how[j] = 'evade'; g[j]++; if (d === 0 && rm[j] <= 0) r.leap = j; else if (heavy) r.back[i] = 1; continue; }
    if (m.sure && /[hx]/.test(fo)) r.own[i] = 1; r.how[i] = 'hit'; strike(i);
  }
  // 構え・罠：崩されなければ、置ける
  for (const i of [0, 1]) if (/[UW]/.test(ty[i]) && !r.fall[i]) { r.how[i] ||= 'set'; r.own[i] = 1; }
  // 戻ってくる輪：弾く・かわすで防がれる
  for (const i of [0, 1]) if (w[i] === 'chakram' && Q[i] && ids[i] !== '_') { const j = 1 - i; r.ring[i] = /[hx]/.test(ids[j]) ? 2 : 1; if (r.ring[i] === 1) { r.dmg[j]++; if (down[j]) r.dmg[j] = min(RULE.downMax, r.dmg[j]); r.own[i] = 1; } } // 崩れた相手への上限は、戻る輪も合わせて数える
  const land = [0, 1].map(i => /hit|trade|counter/.test(r.how[i])), held = [0, 1].map(i => /parry|evade|away|counter/.test(r.how[i])), hurt = [0, 1].map(i => r.dmg[i] - (E[i]?.lf || 0) > 0);
  for (const i of [0, 1]) { if (r.dmg[i] - r.self[i] >= 3) g[i]++; if (/[ktf]/.test(ids[i]) && land[i] && ty[i] !== 'N') g[i]++; } // 攻めを当てる・大きな傷を受けると、必殺ゲージがたまる（自分で払った体力は、受けた傷に数えない）
  // 3) 入れ替わり：背中の空きを取り替える
  if (r.swap >= 0 || r.leap >= 0) { const q = rm[0]; rm[0] = rm[1]; rm[1] = q; flip ^= 1; }
  // 4) 自分の手で動いた分だけ動く（何も当たらなければ、間合いはそのまま。勝手に歩み寄らない）。大きく吹き飛ばしたときだけ、飛ばした側が3歩の間合いまで追う
  while (r.fly >= 0 && d > RULE.chase) { const f = 1 - r.fly; rm[f]++; d--; r.follow = f; }
  // 罠に乗る：下がる・押される・引き寄せられる・飛ばされる・跳び越える・追いかけるなど、どんな動きでも、動いて罠のマスに着いた人は、そこで引っかかって崩れる。罠は1回で消える
  // はじめから罠の上に立っていて、動かなかった人は、ここではかからない（攻めれば、上の「罠」でかかる）。勝負がついたときも、かからない
  r.snare = [0, 0]; if ([0, 1].every(i => min(lifeOf(w[i]), st.life[i] + r.heal[i]) > r.dmg[i])) for (const i of [0, 1]) { const j = 1 - i; if (w[i] !== 'whip' || !Q[i] || caught[j]) continue; const T_ = flip !== (st.flip || 0), t = (T_ ? turned_(Q[i]) : Q[i]) - 1, p0 = st.room[i] + 2 + d0, p = rm[i] + 2 + d; if (p !== (T_ ? RULE.cells + 2 - p0 : p0) && p >= t && p < t + RULE.trap) { r.snare[j] = 1; r.fall[j] = 1; r.own[i] = 1; } }
  if (r.fall[0] && r.fall[1]) r.fall = [0, 0]; if (r.fall[0]) r.back = [0, 0]; if (r.fall[1]) r.back = [0, 0]; if (r.back[0] && r.back[1]) r.back = [0, 0];
  // 5) その人だけの力の、たまり方
  const q = [0, 1].map(i => { const n = grow(w[i], Q[i], { id: ids[i], ty: ty[i], land: land[i], held: held[i], hurt: hurt[i], how: r.how[i], dealt: r.dmg[1 - i] - (E[1 - i]?.lf || 0) > 0, d, broke: r.fall[i], swap: r.swap === i || r.leap === i, ring: r.ring[i], st, i, r, m: E[i], room: rm[i], turn: flip !== (st.flip || 0), how2: r.how[1 - i] }), c = cap(w[i]), v = clamp(n, 0, c); if (v > Q[i] && w[i] !== 'whip') r.own[i] ||= 2; return v; });
  const top = [0, 1].map(i => lifeOf(w[i])), life = [0, 1].map(i => min(top[i], st.life[i] + r.heal[i]) - r.dmg[i]), win = life[0] <= 0 && life[1] <= 0 ? 2 : life[0] <= 0 ? 1 : life[1] <= 0 ? 0 : -1;
  if (win >= 0) r.fall = [0, 0], r.back = [0, 0];
  const sp = [0, 1].map(i => clamp(st.sp[i] - pay[i] + g[i], 0, RULE.gauge));
  r.main = [0, 1].map(i => r.dmg[i] - r.self[i] - (r.ring[1 - i] === 1 ? 1 : 0) - (r.crash === i ? RULE.crash : 0)); // 主な一打の傷（自分で払った体力・戻る輪・壁の傷を除く）
  return Object.assign(r, { dg: [0, 1].map(i => g[i] - r.drain[i] + r.drain[1 - i]), life, win, room: rm, d, flip, sp, q, q0: Q, gain: [0, 1].map(i => max(0, sp[i] - (st.sp[i] - pay[i]))), og: [0, 1].map(i => st.og?.[i] || ids[i] === 'z' ? 1 : 0) });
}
// ためた数の、次の値。o=この一合で起きたこと（land 当てた held 守りが決まった hurt 傷を受けた dealt 傷を与えた d 間合い broke 崩れた swap すれ違った）
function grow(w, q, o) {
  const atk = HITS.test(o.ty), { id, land, held, hurt, dealt } = o;
  switch (w) {
    case 'kata': return id === 'k' && land ? 0 : o.how === 'parry' || o.how === 'counter' ? q + (o.how === 'counter' ? 2 : 1) : q;
    case 'odachi': return id === 's' ? o.broke ? q : 2 : atk ? 0 : q;
    case 'yari': return /[tg]/.test(id) ? 0 : o.d >= 2 && !hurt ? q + 1 : q;
    case 'nagi': return STEP_(id) || q;
    case 'shinobi': return q - (id === 't' ? 1 : 0) + (o.how === 'evade' || o.swap ? 1 : 0);
    case 'soken': return id === 'k' && q >= 3 ? land ? 0 : q : q + (atk ? 1 : 0);
    case 'rapier': return atk || hurt ? 0 : held ? 1 : q;
    case 'axe': return (/[kg]/.test(id) ? 0 : q) + (hurt ? 1 : 0);
    case 'scythe': return q + (dealt ? 1 : 0);
    case 'halberd': return q - (o.r.shell === o.i ? 1 : 0) + (land && atk ? 1 : 0);
    case 'whip': return id === 's' && !o.broke ? setAt(o.room) : o.how2 === 'trap' || o.r.snare[1 - o.i] ? 0 : o.turn ? turned_(q) : q;
    case 'dagger': return o.how === 'evade' ? 1 : atk ? 0 : q;
    case 'claw': return atk ? q + 1 : GUARD.test(id) ? q - 1 : q;
    case 'chakram': return id === '_' ? q : id === 't' ? 1 : 0;
    case 'cleaver': if (land && q >= 2) { o.r.heal[o.i] = 3; o.r.own[o.i] = 1; return 0; } return land ? q + 1 : q;
    case 'beam': return q - (/[ktg]/.test(id) ? 1 : 0) + (held && o.how !== 'away' ? 1 : 0);
  } return q;
}
