// 弾く動き。来る武器の、当たる所 P（守る人の胸の前）へ、自分の武器を横切らせて、払いのける。18人とも、振り出し・受ける形・払った先が違う
// 書き方：kp=受ける瞬間の武器の角度（0=前 90=真上 -=下向き） g=[前, 高さ]＝そのとき手を置きたい所 y=[近い, 遠い]＝自分の武器の、どこで受けてよいか（鍔からの長さ）
//         pre=[角度の引き, 前後, 上下]（振り出しの形。受ける形からの差） post=[角度の行き過ぎ, 前後, 上下] body=受ける瞬間の体 b0=振り出しの体 b1=払ったあとの体 lo=足もとへの攻めを受けるとき
import { kin, pts } from './duel.js?v=1224224332';
import { K, KEYS } from './keys.js?v=1224224332';
import { sin, cos } from './dm.js?v=1224224332';
const { min, max, abs } = Math, D = Math.PI / 180, clamp = (x, a, b) => min(b, max(a, x)), N = KEYS.length;
const LOW = { kp: -52, g: [.32, 1.06], pre: [70, -.06, .10], post: [-18, .06, -.04], body: { hy: .70, hp: 14, sp: 14, np: -8 } };
const S = {
  // 剣：下からすくい上げて、流れるように払う
  kata: { kp: 74, g: [.44, .96], y: [.16, .50], pre: [-64, -.12, -.12], post: [16, .08, .20], b0: { hw: 26, sw: 18, hy: .72, sp: 12 }, body: { hw: 4, sw: 4, hy: .77, hp: 6, sp: 6, np: -8 }, b1: { hw: -18, sw: -12, hy: .83, sp: -2 } },
  // 大剣：幅の広い刃を盾のように立て、体ごと押し返す
  odachi: { kp: 82, g: [.40, .92], y: [.20, .62], pre: [20, -.18, .02], post: [-22, .20, .04], b0: { hw: 20, sw: 10, hy: .72, hp: 2, sp: 0 }, body: { hw: 6, sw: 2, hy: .69, hp: 14, sp: 10, np: -14 }, b1: { hw: -8, sw: -6, hy: .72, hp: 20, sp: 14, x: .16 }, step: .14 },
  // 槍：柄の中ほどで受け、穂先で小さく円を描いて巻き落とす
  yari: { kp: 40, g: [.34, .98], y: [.14, .62], pre: [34, -.06, .10], post: [-34, .12, -.10], b0: { sw: 10 }, body: { hy: .73, hp: 8, sp: 8, np: -10 }, b1: { sw: -8, hy: .70 }, kt: 26 },
  // 薙刀：石突のほうから大きく振り上げ、刃で払う
  nagi: { kp: 62, g: [.36, .98], y: [.10, .58], pre: [-96, -.10, -.10], post: [56, -.04, .22], b0: { hw: 30, sw: 16, hy: .70 }, body: { hy: .78, hp: 5, sp: 6, np: -8 }, b1: { hw: -22, sw: -14, hy: .84 } },
  // 忍者刀：片手で、低い所からすばやくはね上げる
  shinobi: { kp: 100, g: [.52, 1.02], y: [.08, .34], one: 1, pre: [-120, -.22, -.14], post: [40, .02, .16], b0: { hw: 30, sw: 20, hy: .60, hp: 16, sp: 16 }, body: { hw: -4, sw: -8, hy: .62, hp: 12, sp: 14, np: -16 }, b1: { hw: -24, sw: -20, hy: .70 }, off: [-.34, 1.02, -.34] },
  // 双剣：両の刃をそろえて受け、左右へ開いてはじく
  soken: { kp: 78, g: [.44, 1.04], y: [.08, .40], pre: [-30, -.20, -.02], post: [26, .12, .10], b0: { sp: 16, hy: .70 }, body: { hy: .74, hp: 10, sp: 10, np: -12 }, b1: { sp: -4, hy: .80 } },
  // レイピア：手首だけで小さく回し、鍔もとでそらす
  rapier: { kp: 48, g: [.50, 1.06], y: [.06, .34], pre: [-40, -.04, .04], post: [34, .00, .04], b0: { sw: -12 }, body: { sw: -16, hy: .78, hp: 3, sp: 5 }, b1: { sw: -20 } },
  // サーベル：手を高く上げ、切先を下げて受け流す
  sabre: { kp: -44, g: [.36, 1.40], y: [.12, .50], pre: [84, -.10, -.22], post: [-34, .06, .06], b0: { sw: 6, hy: .74 }, body: { sw: -14, hy: .74, hp: 5, sp: 2, np: 2 }, b1: { sw: -22, hy: .78 } },
  // 大斧：柄を立てて受け止め、力で押しのける
  axe: { kp: 66, g: [.42, .92], y: [.10, .44], pre: [26, -.16, .06], post: [-26, .22, .02], b0: { hp: 0, sp: -2, hy: .74 }, body: { hy: .70, hp: 14, sp: 12, np: -14 }, b1: { hp: 22, sp: 16, hy: .70, x: .18 }, step: .16 },
  // 大鎌：柄で受けて、刃のつけ根に引っかけて引き落とす
  scythe: { kp: 104, g: [.44, 1.24], y: [-.44, .20], pre: [-34, -.10, .02], post: [-60, -.10, -.18], b0: { hw: 10, hy: .80 }, body: { hy: .78, hp: 5, sp: 6, np: -8 }, b1: { hw: -20, sw: -10, hy: .68, sp: 16 } },
  // ハルバード：両手の間の柄で受け止め、そのまま突き放す
  halberd: { kp: 96, g: [.42, 1.28], y: [-.42, .10], pre: [-20, -.18, -.02], post: [8, .20, .02], b0: { hy: .78, hp: 0 }, body: { hy: .72, hp: 12, sp: 10, np: -12 }, b1: { hp: 20, sp: 14, hy: .70, x: .14 }, step: .12 },
  // 蛇腹剣：縮めた刃を、手首で大きく回して巻き取る
  whip: { kp: 84, g: [.50, 1.02], y: [.12, .52], pre: [-190, -.16, -.10], post: [34, .02, .14], b0: { sw: 14, hy: .72 }, body: { sw: -12, hy: .76, hp: 5, sp: 5 }, b1: { sw: -28, hy: .80 } },
  // ダガー：身をしずめて、短い刃を添えてそらす
  dagger: { kp: 70, g: [.56, 1.08], y: [.03, .22], pre: [50, -.24, -.04], post: [-46, .04, .06], b0: { hy: .66, sp: 18, hw: 16 }, body: { hy: .62, hp: 14, sp: 16, np: -18, sw: -14 }, b1: { hy: .64, sw: -26 } },
  // クロー：両の爪を顔の前で交差させて受け、はねのける
  claw: { kp: 58, g: [.40, 1.08], y: [.06, .26], pre: [-20, -.20, -.20], post: [30, .10, .26], b0: { hy: .62, sp: 24 }, body: { hy: .68, hp: 10, sp: 14, np: -14 }, b1: { hy: .80, sp: -6, hp: 0 } },
  // 双斧：刃のあごで挟んで、外へひねる
  hatchet: { kp: 72, g: [.46, 1.02], y: [.10, .34], pre: [40, -.18, .12], post: [-60, .06, -.10], b0: { sp: 2, hy: .78 }, body: { hy: .70, hp: 12, sp: 12, np: -14 }, b1: { sp: 20, hy: .66 } },
  // チャクラム：輪を回しながら受けて、するりとすべらせる
  chakram: { kp: 40, g: [.50, 1.14], y: [.02, .20], pre: [-80, -.16, .06], post: [90, .02, .16], b0: { hw: 24, sw: 14 }, body: { hy: .78, hp: 3, sp: 4 }, b1: { hw: -26, sw: -20, hy: .84 } },
  // 大鉈：広い刃の腹を片手で突き出し、肩で支えて弾く
  cleaver: { kp: 88, g: [.44, .98], y: [.14, .46], pre: [-24, -.22, -.06], post: [12, .16, .10], b0: { hw: 18, sw: 16, hy: .74, hp: 2 }, body: { hy: .69, hp: 14, sp: 8, sw: -12, np: -12 }, b1: { hp: 18, x: .12, sw: -22 }, step: .10 },
  // 光剣：刃を風車のように一回転させて、はじき返す
  beam: { kp: 90, g: [.46, 1.06], y: [.14, .56], pre: [-168, -.10, .02], post: [64, .02, .06], b0: { sw: 14 }, body: { hy: .78, hp: 4, sp: 4 }, b1: { sw: -16, hy: .82 } },
};
const p0 = new Float64Array(N), KP = pts(); const chestAt = b => { p0.fill(0); for (const k in b) if (K[k] !== undefined) p0[K[k]] = b[k]; kin(p0, KP); return KP.ch; };
const BASE = { hx: 0, hz: 0, hr: 0, sr: 0, nr: 0, hw: 0, sw: 0, nw: 0, hy: .76, hp: 6, sp: 6, np: -8 };
export const FAR = W => S[W.id].step ? .50 : W.len < .5 ? .42 : .48; // 胸から、受ける所までの前の長さ
// 返す技（カウンター）だけの構え：腰を深く落とし、武器を体の後ろへ引いて、わざと前をあける。片手の武器と二つ持ちは、空いた手・もう片方の武器で相手をさそう
const LURE = { body: { hw: 26, sw: 24, hy: .665, hp: 5, sp: 5, np: -10 } }, grip = (W, _, d = 0) => W.pole ? { kx: .10 - d, ky: .90 - d, kz: -.16, kp: -28, kt: 10, kw: 0, kr: 0, gs: 0, gl: 1 } : W.one ? { kx: .02 - d, ky: .84 - d, kz: .20, kp: -40, kt: 12, kw: 14, kr: 0, gl: 0, lx: .47, ly: 1.18, lz: -.16 } : W.dual ? { kx: .06 - d, ky: .82 - d, kz: .26, kp: -34, kt: 14, kw: 10, kr: 0, gl: 1 } : { kx: .04 - d, ky: .86 - d, kz: .16, kp: -38, kt: 8, kw: 10, kr: 0, gl: 1 };
// 攻めてこなかったとき：さそいの構えのまま待って、ゆるめる
export const lure = W => { const f = b => ({ ...BASE, ...b, nw: clamp(-(b.hw + b.sw), -60, 60) }), B = LURE.body; return { kind: 'parry', s: 1, hit: .40, tw: .3, ev: [[.03, 'cloth'], [.10, 'step', .7]], keys: [{ t: .10, e: 'out', x: -.07, ...f(B), ...grip(W), fr: [.40, .12, 6, 0], fl: [-.48, -.14, -44, 18] }, { t: .34, x: -.09, ...f({ ...B, hy: B.hy - .025, np: -14 }), ...grip(W, 0, .02) }, { t: .56, ...f({ ...B, hy: B.hy + .02 }), ...grip(W) }] }; };
// 受ける形をつくる。W=守る人の武器 P=[胸からの前の長さ, 高さ]（ふつうの体の寸法で） th=受ける時刻 q=来る武器の角度（度。守る人から見て、水平なら0）
export function guard(W, P, th, q = 0, low = false, lure = false) {
  const s0 = S[W.id], s = low ? { ...s0, ...LOW, y: [max(.10, s0.y[0]), max(.24, s0.y[1])] } : s0, body = { ...BASE, ...s.body }, st = s.step || .06; body.nw = clamp(-(body.hw + body.sw), -60, 60); const ch = chestAt(body), C = [ch[0] + P[0], P[1]];
  let kp = s.kp; { let d = ((q - kp) % 180 + 180) % 180; if (d > 90) d -= 180; if (abs(d) < 38) kp -= (d < 0 ? -1 : 1) * (38 - abs(d)); } // 来る武器と平行になりすぎない（交わる角度を38度より開く）
  const at = (kp, g) => { const c = cos(kp * D), n = sin(kp * D), y = clamp((C[0] - g[0]) * c + (C[1] - g[1]) * n, s.y[0], s.y[1]); return [C[0] - c * y, C[1] - n * y]; }, G = at(kp, s.g), hold = s.one ? { gl: 0, lx: s.off[0], ly: s.off[1], lz: s.off[2] } : W.one || W.dual ? {} : { gl: 1 }; G[0] = clamp(G[0], .24, .74); G[1] = clamp(G[1], W.pole ? .74 : .66, 1.56);
  const [a0, x0, y0] = s.pre, [a1, x1, y1] = s.post, t0 = max(.05, th - min(.20, th * .55)), feet = low ? {} : { fr: [.30 + st * .5, .10, 4, 0], fl: [-.40, -.12, -38, 14] }, kz = W.pole ? -.06 : W.one || W.dual ? .06 : 0, nw = b => ({ nw: clamp(-((b.hw ?? body.hw) + (b.sw ?? body.sw)), -60, 60) }), full = b => ({ ...body, ...b, ...nw(b) }), { x: xe = 0, ...B1 } = s.b1 || {};
  const tb = max(.17, th - .13), wait_ = lure ? [{ t: .10, e: 'out', x: -.07, ...full(LURE.body), ...grip(W, LURE), ...(low ? {} : { fr: [.40, .12, 6, 0], fl: [-.48, -.14, -44, 18] }) }, { t: tb, x: -.09, ...full({ ...LURE.body, hy: LURE.body.hy - .025, np: -14 }), ...grip(W, LURE, .02) }] : [];
  return { kind: 'parry', s: 1, hit: th, tw: lure ? tb : t0, ev: [[.03, 'cloth'], [max(.04, th - .09), 'swing', .9], [max(.05, th - .03), 'step', .8]], keys: [...wait_, 
    { t: lure ? tb + .04 : t0, x: -.03, ...full(s.b0 || {}), kx: G[0] + x0, ky: G[1] + y0, kz: kz + .06, kp: kp + a0, kt: (s.kt || 0) * .5, kw: 0, kr: 0, gs: 0, ...hold },
    { t: th, e: 'hit', arc: [.05, abs(a0) > 100 ? .10 : .02, .04], x: st * .7, ...body, kx: G[0], ky: G[1], kz, kp, kt: s.kt || 0, kw: 0, kr: 0, ...hold, ...feet },
    { t: th + .10, e: 'out', x: st + xe, ...full(B1), kx: G[0] + x1, ky: G[1] + y1, kz: kz - .08, kp: kp + a1, kt: 0, kw: W.pole ? 0 : -14, kr: 0 },
    { t: th + .30, x: st + xe * .8, ...full({ ...B1, hy: (B1.hy ?? body.hy) - .02 }), kx: G[0] + x1 * .7, ky: G[1] + y1 * .6, kz, kp: kp + a1 * .66 }] };
}
