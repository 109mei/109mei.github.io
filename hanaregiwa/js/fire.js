// 起きたこと（出来事）を、絵・音・振動・止め・カメラにする。割り込み・必殺の映像・見せ直し・大きな合図も、ここで組み立てる
// 出来事は {t, type, who, pos…}。いつ・何が起きるかは fight.js、形と粒は fx.js、割り込みの絵は cutin.js。ここが決めるのは「どの大きさで・何秒・どの音で」
//
// 手ごたえの決まり
// ・重さは三段（fx.heft）。武器の重さと傷の大きさから決め、止め・揺れ・カメラの押し・音の高さ・粒の数を、いっしょに変える
// ・止めは、二人で違う。受けた側は、止まっている間だけ大きく震えて、すぐ飛ぶ。当てた側は、止めの間もわずかに進み、そのあと刃が体を抜けるまで粘る（一人ずつ時計をずらす。勝敗の計算には触れない）
// ・カメラの揺れは、攻めの向きへ一度だけ押して、すぐ戻す。左右に震わせ続けない
// ・画面いっぱいの反転は、剛撃・超必殺・決着だけ。1回につき明暗の行き来は1組まで（1秒に3回を超える点滅をしない）。真っ白は使わない
import * as THREE from 'three';
import { animate, stagger } from 'animejs';
import { HUE, CAST } from './cast.js?v=12250238';
import { ARMS } from './arms.js?v=12250238';
import { MOVES, OWN, TYPES } from './moves.js?v=12250238';
import { K, KEYS } from './keys.js?v=12250238';
import { beat } from './fx.js?v=12250238';
import { mark } from './ui.js?v=12250238';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, exp, sin, cos, PI } = Math, EMBER = [2.4, .85, .16], D = PI / 180, clamp = (x, a, b) => min(b, max(a, x));
export function makeFire(M) { // M=main.js の持ち物。あとから入れ替わるもの（F・fx・cut…）は、使うたびに M から読む
  const { $, S, snd, side, pan, buzz, kick, hold, ramp, shock, lines, glint, wait, until, gusts, arms, skin, crest, swing, breathT, portrait, long } = M;
  const mass = i => ARMS[arms()[i]].m, len = i => ARMS[arms()[i]].len, techOf = (c, i) => { const id = c?.ids?.[i] || ''; if (!/^[gsz]$/.test(id)) return ''; if (id === 'z') return id; const y = MOVES[arms()[i]]?.[id]?.ty || ''; return /[HDJN]/.test(y) ? 'g' : /[CLS]/.test(y) ? 's' : ''; }, /* 絵と音の大きさ：z=超必殺 g=重い必殺 s=軽い必殺 */ heft = (c, i, n) => M.fx.heft(mass(i), n ?? c?.dmg?.[1 - i] ?? 1, techOf(c, i)), chest = i => M.F[i].chestPos.clone(), at = e => e.pos ? V().fromArray(e.pos) : chest(e.who < 2 ? e.who : 0);
  const scr = () => { const e = M.cam.matrixWorld.elements; return e[0] < 0 ? -1 : 1; }; // 画面の右が、舞台の右か（カメラが裏へ回ると逆になる）
  const wayOf = e => e.stab ? 't' : e.flat ? 'f' : e.rise ? 'r' : 'd', color = c => new THREE.Color(c).toArray(), again_ = () => !!S.clip?.again;
  const recent = (c, key, dt = .12) => { const t = c?.seen?.[key]; return t !== undefined && abs(S.t - t) < dt; };
  const once = (c, key, dt = .05) => { const q = c.seen ||= {}, t = q[key]; if (t !== undefined && abs(S.t - t) < dt) return false; q[key] = S.t; return true; }; // 同じ時に重なった出来事（剛撃と傷など）は、絵を一度だけ出す
  // その人の攻めが、いつ相手に届くか（軌跡の長さと、突きの光を、当たる時間に合わせるため）
  const due = (c, i, t) => { for (const e of c.ev) if (e.t > t - .004 && (e.who === i && /^(graze|cut|smash|kick|break|grab|whiff|miss)$/.test(e.type) || e.who === 1 - i && /^(parry|evade)$/.test(e.type) || e.type === 'clash')) return e.t; return t + .13; };
  // 短銃：銃口の火、流れる煙、まっすぐ走る弾のあと
  const shotOf = e => { const i = e.who, s = side(i), fx = M.fx, p = M.F[i].gun?.visible ? V(.235, .058, 0).applyMatrix4(M.F[i].gun.matrix) : V().fromArray(e.from), to = V().fromArray(e.to), L = max(.4, abs(to.x - p.x) - .1), hot = [1, .80, .42], tilt = Math.atan2(to.y - p.y, L) * (s > 0 ? 1 : -1) + (s > 0 ? 0 : PI), on = u => V(p.x + s * L * u, p.y + (to.y - p.y) * u, 0); snd.gun(pan(p)); buzz([36, 24, 16]); kick(-s * .7, .1, .45);
    // 銃口：十字に開く、短い閃光（煙は出さない）
    fx.put('burst', p.clone().add(V(s * .12, 0, 0)), .82, { tone: 2, dur: .10, rot: s > 0 ? 0 : PI, koma: 20, at: 'front', v: [.9, 7, 2.6, .8] }); for (const r of [PI / 2, .62, -.62]) fx.put('line', p.clone().add(V(s * .06, 0, 0)), [r === PI / 2 ? .78 : .52, .14], { tone: 2, dur: .09, rot: r, at: 'front', v: [.05, 0, 9] });
    // 弾：白く光る一粒が、まっすぐ走る。通ったあとに細い光の筋と、空気の輪が残る
    fx.streaks(p, 1, V(s, (to.y - p.y) / L, 0), { v: 40, sp: 0, j: 0, life: L / 40, w: .034, len: 4.5, g: 0, c: [1, .96, .84] }); fx.put('line', V(p.x + s * (L / 2 + .05), (p.y + to.y) / 2, 0), [L * 1.06, .16], { tone: i, dur: .20, rot: tilt, v: [.045, .2, 7] }); for (const [k, u] of [.24, .50, .76].entries()) fx.put('ring', on(u), [.13 + .02 * k, .46 - .07 * k], { tone: i, dur: .20, rot: tilt, wait: .012 + .016 * k, at: 'front', v: [.16, .5, .1 * k, .9] });
    fx.streaks(p, 16, V(s, .03, 0), { v: 6.5, sp: .20, life: .13, w: .009, len: 3, c: hot }); fx.sparks(p, 10, .5, V(s * .8, .25, 0)); fx.streaks(p, 1, V(-s * .28, 1, .25), { v: 2.5, sp: .08, life: .55, w: .014, len: .32, g: 9.8, c: [1, .78, .32] }); /* 薬きょう */ if (e.end === 'off') wait(40).then(() => { fx.sparks(to, 14, .7, V(-s, .5, 0)); snd.clank(.9, pan(to)); }); };
  // 出した形を、動くものに付けて運ぶ（手のひらの光・走る波）。f が真を返すまで、毎コマ呼ぶ
  const ride = (L, p) => { for (const q of L) { q.base.copy(p); q.m.position.copy(p); } }, along = f => { const go = () => { if (!f()) wait(1).then(go); }; go(); };
  // 大鉈の「鎖つかみ」：左手から鎖を投げ、胴に巻きつけ、手ぐり寄せて間合いを詰める（形は knife.js の Chain）。つかむ時刻は、もとのまま
  const chain = (e, c) => { if (!c?.ev) return; const i = e.who, j = 1 - i, s = side(i), th = due(c, i, e.t + .1), how = c.how?.[i], hit = /hit|trade/.test(how), cut = c.ev.find(x => x.who === j && x.t > e.t && x.t < th + .01 && /^(graze|cut|smash|kick)$/.test(x.type))?.t ?? 9, ts = e.t + .09;
    M.knives.chain.go({ t0: e.t, ts, ta: ts + clamp(th - ts - .16, .09, .20), th, hit, cut: hit ? 9 : cut, now: () => S.clip === c ? S.t : -1, hand: () => M.F[i].wrist.L, body: () => M.F[j].chestPos, cb: (k, p) => { const fx = M.fx, h = HUE[skin(i)];
      if (k === 'go') { snd.whoosh([8, 22, 32, 28, 18, 8], 1 / 60, { pan: pan(p), g: .9 }); snd.clank(.5, pan(p)); fx.streaks(p, 10, V(s, .05, 0), { v: 6, sp: .18, life: .22, w: .010, len: 2.6, c: h.glow }); return; }
      snd.clank(k === 'wrap' ? 1 : .5, pan(p)); if (k !== 'wrap') { fx.sparks(p, 8, .4, V(-s * .5, .3, 0)); return; }
      if (M.calm) return; fx.put('burst', p, .95, { tone: i, dur: .18, rot: s * scr() > 0 ? 0 : PI, koma: 18, v: [.4, 8, 2.2, .9] }); fx.put('ring', p, [.95, .42], { tone: i, dur: .28, v: [.18, .5, .2, .9] }); fx.sparks(p, 16, .7, V(-s * .6, .4, .1)); shock(j, .010, 3); buzz([14, 10, 18]); } }); };
  /* ---- 止め ---- */
  const drag = [null, null]; // 一人ずつの、時計のずれ
  function stick(i, n, rate, creep) { if (!M.calm && !again_()) drag[i] = { c: S.clip, s: S.t, o: 0, n, rate, creep }; } // n=止めのあと、ゆっくり動く長さ rate=その速さ creep=止めの間に進む速さ
  function warp(i) { if (M.cut) M.cut.F = M.F; M.fx.men(M.F); /* 人を選び直すと、二人の入れ物ごと新しくなるため、毎コマ渡しておく */ const q = drag[i]; if (!q) return 0; if (q.c !== S.clip) { drag[i] = null; return 0; } const d = S.t - q.s; q.s = S.t; if (d <= 0) q.o = min(.035, q.o + beat.r * q.creep); else if (q.n > 0) { q.n -= d; q.o -= d * (1 - q.rate); } else { q.o *= exp(-d * 9); if (abs(q.o) < .002) { drag[i] = null; return 0; } } return q.o; }
  // 当たりの手ごたえを、ひとまとめに。w=当てた人 l=受けた人 q=重さ way=向き id=必殺の種類
  function jar(w, l, q, way, id, more = 1) {
    const d = side(w), t = q.t, T = [.050, .100, .160][t] + .03 * q.k + ({ g: .05, s: .03, z: .10, K: .09 }[id] || 0);
    hold(T * more, [1, .45, .32][t], [0, .07, .14][t] * more); shock(l, [.008, .014, .024][t] * more, [2.2, 3.6, 6.0][t] * more); stick(w, [.03, .07, .13][t] * more + (id ? .04 : 0), [.60, .42, .28][t], [.10, .14, .17][t]);
    kick(d * [.7, 1.7, 3.2][t] * (way === 't' ? 1.2 : 1) * more, way === 'd' ? -[.2, .8, 2.2][t] * more : way === 'r' ? [.2, .8, 1.9][t] * more : 0, ([.2, .7, 1.7][t] + (id ? 1 : 0)) * more); M.gust = d * [.6, 1.1, 1.9][t]; buzz([[12], [22, 14, 18], [42, 18, 56]][t]);
  }
  // 当たりの音：重いほど低く長く、軽いほど高く短い
  function clang(q, stab, p, id = '') {
    const t = q.t, o = { pan: pan(p) }; snd.quiet([.50, .26, .12][t], [.10, .20, .36][t], [.4, .7, 1.1][t]); snd.play('body2', [.30, .60, 1.05][t], { ...o, rate: [1.34, 1.04, .80][t], send: .15, vary: .07 }); snd.play(stab ? 'stab' : 'cut', [.80, .92, 1.10][t], { ...o, rate: [1.44, 1.12, .84][t], send: .22 });
    if (t) snd.play('drop', [0, .28, .66][t], { rate: [1, 1.12, .72][t], send: .3, t: .010 }); if (t > 1) { snd.play('smash', .40, { ...o, rate: .86, send: .3 }); snd.play('bang', .42, { ...o, rate: .70, lp: 900, t: .02 }); } if (!t) for (const k of [1, 2]) snd.play('cut', .30, { ...o, rate: 1.62 + .16 * k, t: .042 * k }); // 軽い刃は、三本の線に合わせて三度鳴る
    snd.play('cloth', .7, { ...o, t: .02, rate: 1.28 - .15 * t }); if (id) snd.voices('ooh', .35, .12);
  }
  // 画面いっぱいの反転：本人の色の地に墨の影 → 墨の地に、本人の色の影
  const invert = (w, two) => { if (M.calm || again_()) return; const h = HUE[skin(w)], ink = color(h.band[2]); M.seq = two ? [[.070, ink, color(h.band[1])], [.080, h.glow, ink]] : [[.055, ink, color(h.band[1])]]; };
  const bleed = (l, e, n) => { const u = M.F[l].u; if (S.blood) u.uBlood.value = min(.30, u.uBlood.value + .05 * n); };
  const FIRE = {
    // 武器を振る。軌跡は、振り始めから当たって抜けるまで。当たるコマで、帯がいちばん長い
    swing(e, c) {
      const i = e.who, m = c?.m?.[i], kind = e.x === 'k' && m?.kind !== 'thrust' ? 'cut' : m?.kind; if (/kick|body|grab|step/.test(kind) || /[hxb]/.test(e.x)) { snd.whoosh(gusts(c, i, e.t).map(u => u * .8), 1 / 60, { pan: pan(chest(i)), g: .6 }); return; } // 体で当てる攻めは、風の音だけ
      const id = techOf(c, i), q = heft(c, i), th = due(c, i, e.t), T = clamp(th - e.t, .05, .30), F = M.F, fx = M.fx; fx.swing(i, { t: q.t, id, T: T + [.03, .05, .08][q.t] });
      if (kind === 'thrust') { swing[i] = 0; const n = S.n; until(() => S.t >= th - .075 || S.clip !== c || S.n !== n).then(() => { if (S.clip === c) fx.spin(i, F[i].sword, { t: q.t, len: len(i) }); }); } else swing[i] = T + [.05, .08, .13][q.t];
      snd.whoosh(gusts(c, i, e.t).map(u => u * [1.20, 1, .80][q.t]), 1 / 60, { groove: i === 1, pan: pan(F[i].tip), g: [.62, .92, 1.35][q.t] }); if (id) { fx.petals(i, F[i].tip, 9, .7); M.gust = side(i) * .6; }
    },
    step(e) { const f = M.F[e.who], p = f.ankle.R.y < f.ankle.L.y ? f.ankle.R : f.ankle.L; snd.step(e.v, pan(p)); if (p.y < .3 && e.v > .75) M.fx.dust(p, 0, 1, .62 * e.v); },
    cloth() { snd.cloth(1); },
    charge(e, c) { const i = e.who; if (e.x === 'g' && arms()[i] === 'cleaver') chain(e, c); snd.sting('glint', .5); M.fx.charge(i, M.F[i], e.x === 'z'); glint(i); }, // 剛撃・超必殺の振りかぶり：武器と足もとが光る
    jump(e, c) { const i = e.who, p = chest(i); snd.dodge(pan(p)); snd.step(1, pan(p)); M.fx.jump(i, p, !!techOf(c, i)); kick(0, .5, 0); },
    land(e) { const p = chest(e.who); snd.step(1.2, pan(p)); M.fx.land(p); kick(0, -.8, .2); },
    dash(e) { const i = e.who, p = chest(i); snd.dodge(pan(p)); snd.step(1.1, pan(p)); snd.whoosh([6, 16, 24, 26, 20, 12, 6], 1 / 60, { pan: pan(p), g: .8 }); M.fx.dash(i, M.F[i], side(i)); M.gust = -side(i) * 1.5; buzz(12); }, // 一気に間合いを詰める
    whiff(e) { const i = e.who, p = M.F[i].tip.clone(); snd.cloth(1.4); snd.whoosh([4, 14, 22, 18, 10, 4], 1 / 60, { pan: pan(p), g: .7 }); M.fx.whiff(p, side(i)); M.gust = side(i) * 1.1; stick(i, .10, .55, 0); }, // 届かなかった：前へ流れて、一拍もたつく
    miss(e) { FIRE.whiff(e); }, // 下がって外された
    fade(e) { const i = e.who; M.F[i].ghost.go(M.F[i]); snd.dodge(pan(chest(i))); M.gust = side(i) * .7; },
    evade(e) { const i = e.who, p = chest(i); M.F[i].ghost.go(M.F[i]); M.fx.evade(i, p, side(i)); snd.near(pan(p)); if (!M.calm) ramp([[.12, .18], [.14, .5]]); kick(-side(i) * .6, 0, .5); buzz(14); }, // かわした：一瞬、時がのびる
    // 返す構え：足もとに、その人の紋が青く浮かび、武器が一度だけ光る
    lure(e) { const i = e.who, p = chest(i), g = V(p.x, 0, p.z), T = max(.30, e.T || .4); snd.sting('glint', .35); glint(i); M.fx.crest(i, g, 1.75, { at: 'flat', dur: T + .10, hold: .85, spin: .6 }); M.fx.put('ring', g, [1.9, .8], { tone: i, dur: T, at: 'flat', v: [.10, .4, .1, 1], al: .8 }); },
    // 弾いた：受けた側はどっしり、弾かれた側の刃だけが大きく跳ねる
    parry(e) {
      const w = e.who, p = at(e), k = e.v; if (e.back) { FIRE.back(e, p, w); return; } if (e.foot) { snd.kick(.8, pan(p)); M.fx.thump(p, side(w), .9); hold(.09, .35, .14); shock(1 - w, .010, 3); kick(side(w) * .9, 0, .5); return; }
      snd.parry(k, pan(p)); buzz([12, 22, 26, 30, 14]); M.fx.guard(w, p, k, side(w)); if (k > .9) lines.go(p, .20, .7); kick(side(w) * 1.0, .9 * k, .9 * k); shock(1 - w, .013 * k, 6 * k); shock(w, .002, 1.6 * k); hold(.12 * k, .32, .22 * k); stick(1 - w, .05, .5, 0);
    },
    shove(e) { const i = e.who, p = chest(i), d = side(i); snd.kick(.7, pan(p)); snd.whoosh([8, 22, 30, 24, 12, 5], 1 / 60, { pan: pan(p), g: 1 }); M.fx.shove(p, d); kick(d * 1.8, 0, .4); M.gust = d * 1.8; buzz([20, 10, 26]); }, // 弾いて、押し返す
    clash(e) { const p = at(e), fx = M.fx; if (e.foot) { snd.kick(.9, pan(p)); fx.thump(p, 1, .8); fx.thump(p, -1, .8); } else { snd.clash(e.v, pan(p)); snd.parry(.6, pan(p)); fx.meet(p); lines.go(p, .16, .6); } buzz(24); kick(0, -.5, 1.0); for (const i of [0, 1]) shock(i, .011, 4); hold(.13, .42, .14); }, // ぶつかり合い
    armor(e, c) { const i = e.who, p = at(e); snd.clash(.6, pan(p)); if (!recent(c, 'hit' + i)) M.fx.armor(i, p, chest(i)); /* 直後に当てているなら、そちらの絵にゆずる */ buzz(16); shock(i, .004, 1.6); kick(-side(i) * .7, 0, .3); }, // 打たれても、止まらない
    // 返しが決まった瞬間：時が止まり、まわりが沈んで、受けた刃だけが光る
    back(e, p, w) {
      snd.parry(1.1, pan(p)); snd.sting('kime', .55); buzz([8, 30, 40, 20, 60]); M.dusk = .55; if (e.foot) M.fx.thump(p, side(w), 1); else M.fx.guard(w, p, 1.1, side(w)); lines.go(p, .30, .9); invert(w); M.fx.crest(w, p, 1.5, { at: 'front', dur: .34, spin: 3, hold: .3 }); kick(side(w) * .8, .3, 1.2); shock(1 - w, .016, 8); shock(w, .001, 1); hold(.20, .16, .22); stick(1 - w, .07, .6, 0);
    },
    counter(e) { const i = e.who, f = M.F[i]; M.F[i].ghost.go(M.F[i]); snd.hush(); snd.whoosh([4, 14, 26, 34, 30, 18, 6], 1 / 60, { pan: pan(f.tip), g: .7 }); glint(i); M.fx.crest(i, chest(i), 2.0, { at: 'back', dur: .5, spin: 2.4, hold: .4 }); M.fx.streaks(f.tip, 12, V(side(i), .1, .1), { v: 2.6, sp: .4, life: .34, w: .007, len: 2.2, c: HUE[skin(i)].glow }); if (!M.calm) ramp([[.05, .5], [.16, .14], [.12, .6]]); kick(side(i) * .3, .1, 1.0); buzz([10, 30, 20]); }, // 返す刃：一瞬、時が延びる
    // 技の結果：札に、決まったか・なぜ外れたかを書き足す。しばらくして消える
    mark(e) {
      if (again_()) return; const c = $('#cn' + e.k), q = c.querySelector('i'), n = c.n; if (c.hidden || !q) return; c.classList.add(e.ok ? 'ok' : 'no'); q.textContent = e.text; q.hidden = false; c.setAttribute('aria-label', c.getAttribute('aria-label') + ' ' + e.text); if (e.ok) { snd.sting('kime', .5); snd.play('glint', .4, { rate: 1.3 }); }
      if (!M.calm) animate(q, e.ok ? { scale: [2.2, 1], opacity: [0, 1], duration: 220, ease: 'outExpo' } : { opacity: [0, 1], translateY: [8, 0], duration: 160, ease: 'outCubic' }); wait(e.ok ? 1700 : 1500).then(() => { if (c.n !== n) return; const off = () => { if (c.n === n) c.hidden = true; }; if (M.calm) off(); else animate(c, { opacity: 0, translateX: e.who ? 40 : -40, duration: 200, ease: 'inQuad' }).then(off); });
    },
    // 傷を負わせた
    graze(e, c) {
      const w = e.who, l = 1 - w, n = e.n, p = V().fromArray(e.pos), id = techOf(c, w), q = heft(c, w, n); M.F[l].hit = 0; M.gauges[l].life(e.left); bleed(l, e, n);
      if (e.foot) { if (once(c, 'body' + w)) FIRE.body(w, p, .85 + .1 * n); return; } if (!once(c, 'hit' + w)) return; // 剛撃（smash）が、もう描いている
      M.fx.hit(w, p, { way: wayOf(e), t: q.t, dir: side(w), cam: M.cam, id, gas: c.m?.[w]?.toss ? .22 : 0 }); /* gas=飛び道具が当たったときは、煙を薄く */ clang(q, e.stab, p, id); jar(w, l, q, wayOf(e), id); if (q.t > 1 || id) lines.go(p, .16 + .05 * q.t, .5 + .25 * q.t); if (id === 'z') FIRE.finisher(w, p, c);
    },
    // 剛撃：体ごと打ち砕く
    smash(e, c) { const w = e.who, l = 1 - w, p = V().fromArray(e.pos), m = c.m?.[w] || {}; if (/kick|body|grab/.test(m.kind)) { if (once(c, 'body' + w)) FIRE.body(w, p, 1.35); lines.go(p, .24, 1); return; } const way = /kick|body/.test(m.kind) ? 'f' : m.kind === 'thrust' ? 't' : m.flat ? 'f' : m.rise ? 'r' : 'd', q = heft(c, w, max(2, c.dmg[l])); once(c, 'hit' + w); snd.smash(pan(p)); clang(q, way === 't', p); M.fx.hit(w, p, { way, t: max(1, q.t), dir: side(w), cam: M.cam, id: 'g' }); jar(w, l, { ...q, t: max(1, q.t) }, way, 'g', 1.1); lines.go(p, .28, 1.1); invert(w); },
    // 二つめからの当たり（双剣・連続の技）。数が進むほど、音が高くなる
    again(e, c) { const w = e.who, p = V().fromArray(e.pos), q = heft(c, w), k = c.nth = (c.nth || 0) + 1, t = max(0, q.t - 1); M.fx.hit(w, p, { way: wayOf(e), t, dir: side(w), cam: M.cam, z: .82, dry: k > 2 }); snd.play(e.stab ? 'stab' : 'cut', .8, { pan: pan(p), rate: 1.10 + .07 * k, send: .2 }); snd.play('body2', .42, { pan: pan(p), rate: 1.12 + .04 * k }); buzz(16); hold(.034 + .014 * t, .5, .03); shock(1 - w, .008, 3); kick(side(w) * .8, 0, .3); },
    // 体の当たり（蹴り・体当たり・頭突き）
    body(w, p, k) { snd.kick(k, pan(p)); M.fx.thump(p, side(w), k); hold(.10 * k, .36, .14); shock(1 - w, .015 * k, 3.4); stick(w, .05, .5, .1); kick(side(w) * 1.9 * k, 0, .7); buzz([18, 14, 30]); M.gust = side(w); },
    kick(e, c) { if (once(c, 'body' + e.who)) FIRE.body(e.who, V().fromArray(e.pos), 1.1); }, // 体当たりや蹴りが、入った
    break(e) { const i = e.who, p = at(e); snd.clash(.45, pan(p)); snd.drop(.6, 1.1); M.fx.snap(p, side(i)); }, // 刃が、構えごと崩した
    broke(e) { const i = e.who, p = chest(i); snd.drop(.9, .80); snd.play('clash', .5, { rate: .8, pan: pan(p) }); buzz([16, 40, 60]); M.fx.broke(i, p); breathT[i] = .02; }, // 崩れた：次の一太刀を待つ
    turn(e) { const i = e.who, p = chest(i); snd.near(pan(p)); snd.drop(.6, .70); M.fx.turn(i, p, -side(i)); kick(side(i) * .7, 0, .4); buzz([14, 30, 14]); }, // 背中を取られた：相手のいる側から、影が迫る
    grab(e) { const i = e.who, p = at(e); snd.cloth(1.7); snd.step(1, pan(p)); snd.play('body', .5, { pan: pan(p), rate: 1.3 }); M.fx.grab(p); hold(.09, .4, .10); shock(1 - i, .008, 1.5); kick(0, 0, 1.1); buzz([20, 10, 14]); },
    throw(e, c) { const i = e.who, p = chest(1 - i), over = c.swap === i; snd.whoosh([6, 16, 26, 32, 26, 16, 6], 1 / 60, { pan: pan(p), g: 1.1 }); snd.cloth(1.5); M.fx.throw_(p, side(i), over); M.gust = side(i) * (over ? -1.6 : 1.8); kick(side(i) * (over ? -1.2 : 1.4), .8, 0); },
    slam(e) { const i = e.who, f = M.F[i], p = V(f.chestPos.x, .08, f.chestPos.z); snd.fall(pan(p)); snd.bang(.7, pan(p)); M.fx.slam(p); hold(.09, .40, .10); shock(i, .012, 3); kick(0, -2.6, 1.0); buzz([50, 16, 30]); }, // 地面に落ちた：下へ一度だけ揺れる
    swap(e) { const i = e.who, f = M.F[i], p = chest(0).lerp(chest(1), .5); f.ghost.go(f); M.fx.echo(f, .05); M.fx.swap(p); snd.swish(1.1); snd.dodge(pan(p)); M.gust = side(i) * 1.4; }, // 左右が入れ替わった
    pull(e) { const i = e.who, a = chest(1 - i), b = chest(i); snd.whoosh([20, 30, 26, 18, 10, 5], 1 / 60, { pan: pan(a), g: 1 }); snd.cloth(1.3); M.fx.pull(a, b); kick(-side(i) * 1.5, 0, .3); M.gust = -side(i) * 1.6; buzz([14, 12, 22]); }, // 引き寄せた
    drain(e, c) { const i = e.who; snd.gauge(3); snd.play('hum', .5, { rate: 1.5, send: .5 }); M.fx.drain(i, chest(1 - i), chest(i)); M.tally(c, 1); }, // ゲージを奪った
    gain(e, c) { const i = e.who; snd.gauge(c?.sp?.[i] || 1); M.fx.gain(i, chest(i)); M.tally(c, 1); }, // 必殺ゲージがたまった
    own(e) { const i = e.who, p = chest(i), o = OWN[arms()[i]]; M.gauges[i].stock(arms()[i] === 'whip' ? +!!e.q : e.q); if (e.up) { snd.play('glint', .30, { rate: 1.1 + .16 * e.q, send: .2 }); M.fx.pas(i, p); return; } snd.play('glint', .34, { rate: 1.45, send: .3 }); M.fx.pas(i, p); if (o) FIRE.word({ who: 3, at: i, text: o.n, n: 0, sub: '', low: 1 }); }, // その人だけの力：up=たまった（ゲージの粒が灯る）。そうでなければ、働いた（名前を小さく出す）
    blood(e) { const i = e.who, p = chest(i); M.gauges[i].life(e.left); snd.play('body2', .4, { pan: pan(p), rate: 1.2 }); M.fx.motes(p, 26, V(0, .8, 0), { c: [2.2, .12, .18], j: .5, life: .8 }); }, // 自分の体力を使った
    heal(e) { const i = e.who, p = chest(i); M.gauges[i].life(e.left); snd.sting('kime', .4); M.fx.motes(p, 40, V(0, 1.1, 0), { c: [.5, 2.0, .7], j: .6, life: 1.1 }); FIRE.word({ who: i, at: i, text: '＋' + e.n, n: 1, sub: '' }); }, // 体力が戻った
    trap(e) { const i = e.who, p = V().fromArray(e.pos); snd.clank(1, pan(p)); snd.play('clash', .7, { rate: .72, pan: pan(p) }); M.fx.put('ring', p.setY(.1), 1.5, { tone: i, dur: .4, at: 'back', v: [.14, .5, .2, 1] }); M.fx.streaks(p, 26, V(0, 1.4, 0), { v: 3, sp: .5, life: .4, w: .010, len: 2.6, c: HUE[skin(i)].glow }); hold(.10, .4, .12); shock(1 - i, .010, 3); buzz([16, 20, 30]); FIRE.word({ who: 3, at: 1 - i, text: '罠', n: 0, sub: '' }); }, // 罠にかかった
    home(e) { const i = e.who; M.knives.home(M.F[i], e, (k, o) => { if (k !== 'back') { snd.clank(.5, pan(o)); if (!M.calm) M.fx.put('ring', o, .5, { tone: i, dur: .18, at: 'back', v: [.14, .5, .2, 1] }); } else if (e.end === 'off') snd.parry(.5, pan(o)); else snd.whoosh([10, 20, 26, 22, 14, 8], 1 / 60, { pan: pan(o), g: .6 }); }); }, // 投げた輪が、手もとへ戻る
    fly(e) { const i = e.who, p = chest(i); snd.whoosh([10, 26, 34, 30, 22, 14, 8], 1 / 60, { pan: pan(p), g: 1.2 }); M.fx.fly(p, -side(i)); M.gust = -side(i) * 2; }, // 吹き飛ばされる
    wall(e) { const i = e.who, p = V().fromArray(e.pos), b = e.big ? 1 : 0, d = side(i); snd.bang(b ? 1 : .5, pan(p), p.x > 0); M.fx.splat(p, d, b ? 1 : .62); kick(-d * (b ? 3.4 : 1.0), 0, .4 + b * .9); buzz(b ? [60, 20, 40] : 26); if (b) { snd.smash(pan(p)); hold(.11, .38, .16); shock(i, .018, 4); lines.go(p, .18, .8); } }, // 壁に当たる。big=叩きつけられた
    clank(e) { const p = M.F[e.who].tip; snd.clank(e.v, pan(p)); if (e.v > .3) { M.fx.dust(V(p.x, 0, p.z), 0, 1, .5); M.fx.sparks(V(p.x, .02, p.z), 5, .25); } }, // 手を離れた武器が、地面で跳ねる
    kneel(e) { const v = chest(e.who); snd.kneel(pan(v)); M.fx.dust(V(v.x, 0, v.z), 0, 2, .9); kick(0, -.5); },
    fall(e) { const v = chest(e.who); snd.fall(pan(v)); M.fx.land(v, 1.25); kick(0, -1.2); },
    // 追い込まれた：体から気が立ちのぼり、超必殺の札が灯る
    brink(e) { const i = e.who; snd.sting('brink', .95); buzz([20, 60, 20, 60, 30, 50, 90]); M.fx.brink(i, M.F[i]); },
    // 手のひらから放つ衝撃の波（光剣の「崩す」）。刃も体も届かない所に当たるので、何が・どこから・どこへ、の三つを、本人の色で続けて見せる
    // palm=手のひらに光がたまる（どこから） → pulse=三日月の波が、相手まで走る（何が） → 着いた所で、同じ色の光がはじける（どこへ）。着く時刻は、当たる時刻そのもの（due）
    palm(e, c) { const i = e.who, fx = M.fx, f = M.F[i], s = side(i), t0 = S.t, end = c.ev.find(x => x.type === 'pulse' && x.who === i && x.t > e.t)?.t ?? e.t + .2, T = max(.12, end - e.t), at_ = () => f.wrist.L.clone().add(V(s * .10, 0, 0)), p = at_(), L = [fx.put('gather', p, 1.5, { tone: i, dur: T * 1.25, v: [.10, 16] }), fx.put('glow', p, 1.2, { tone: i, dur: T * 2.4, al: .85 }), fx.put('burst', p, .56, { tone: i, dur: T * 1.8, koma: 16, v: [0, 7, .3, 1.6] })];
      snd.play('hum', .4, { pan: pan(p), rate: 1.7 }); along(() => { const on = S.clip === c && S.t >= t0 && S.t < end; if (on) ride(L, at_()); else for (const q of L) q.l = 1; return !on; }); },
    pulse(e, c) {
      const i = e.who, j = 1 - i, fx = M.fx, s = side(i), h = HUE[skin(i)], t0 = S.t, off = c.ev.find(x => x.type === 'fly' && x.who === j && x.t > e.t), th = min(due(c, i, e.t), off ? off.t - .012 : 9) /* 守りを崩して飛ばしたときは、当たりの出来事がない。飛び始めが、当たった時刻 */, hit = /hit|trade/.test(c.how?.[i]), met = c.how?.[i] === 'clash', palm = () => M.F[i].wrist.L.clone().add(V(s * .12, 0, 0)), p = palm(), foe = chest(j), gap = max(.3, (foe.x - p.x) * s), far = hit ? max(.2, gap - .14) : met ? gap * .5 : c.how?.[j] === 'evade' ? gap + .7 : min(1.7, max(.4, gap - .45)), to = V(p.x + s * far, hit ? foe.y * .6 + p.y * .4 : p.y, hit ? foe.z : p.z), turn = -s * scr() * PI / 2;
      snd.kick(.7, pan(p)); snd.whoosh([10, 30, 40, 34, 22, 10], 1 / 60, { pan: pan(p), g: 1 }); buzz([16, 12, 24]); M.gust = s * 1.8; kick(s * .8, 0, .5);
      // 手もと：短い閃光。波：進む向きへふくらむ三日月が、大小三つ連なって走る。先頭がいちばん大きい
      const flash = fx.put('burst', p, .85, { tone: i, dur: .16, rot: s * scr() > 0 ? 0 : PI, koma: 20, v: [.9, 7, 2.4, 1] }); const go = () => clamp((S.t - t0) / max(.02, th - t0), 0, 1), W = (M.calm ? [1] : [1, .74, .52]).map((z, k) => ({ k, q: fx.put('slash', p, [1.42 * z, 1.0 * z], { tone: i, dur: .34 - .04 * k, rot: turn, v: [.34, .30 - .05 * k, .5, 0] }) }));
      along(() => { if (S.clip !== c || S.t < t0) { for (const { q } of W) q.l = 1; return true; } const u = go(); for (const { k, q } of W) ride([q], palm().lerp(to, max(0, u - .20 * k * (1 - u * .35)))); if (u < 1) return false; land(); return true; });
      // 通り道：手から相手まで、光の筋と、進むほど大きくなる輪が残る。筋は、手のひらから波の先頭までにいつも張る（走りながら放っても、手から離れない）
      const run = max(.03, th - t0), beam = fx.put('line', p, [1, .34], { tone: i, dur: .32, v: [0, .12, 5] }), tie = () => { const a = palm(), z = a.clone().lerp(to, max(.06, go())), D = a.distanceTo(z), w = D * 1.12; ride([flash], a); ride([beam], a.clone().lerp(z, .5)); beam.m.scale.x = w / 2; beam.u.p.w = .34 / w; beam.u.o.x = min(.12, .19 / w); beam.rot = Math.atan2(z.y - a.y, abs(z.x - a.x) + .001) * s * scr() + (s * scr() > 0 ? 0 : PI); }; tie(); along(() => { if (S.clip !== c || S.t < t0) { beam.l = 1; return true; } tie(); return S.t > th + .06 || !beam.on; });
      if (!M.calm) for (const [k, u] of [.30, .62].entries()) fx.put('ring', p.clone().lerp(to, u), [.20 + .10 * k, .62 + .30 * k], { tone: i, dur: .30, wait: run * u, v: [.17, .5, .2 * k, .8] }); fx.streaks(p, 18, V(s, .02, 0), { v: 7, sp: .14, life: .24, w: .011, len: 3, c: h.glow });
      const land = () => { if (!hit) { if (!met) fx.streaks(to, 8, V(s, .1, 0), { v: 2, sp: .5, life: .26, w: .009, len: 1.8, c: h.glow }); return; } // 届かなければ、その場でほどける
        if (once(c, 'body' + i)) FIRE.body(i, to.clone(), 1.1); /* 遠くへ押し飛ばして崩したときは、当たりの出来事が来ないので、ここで鳴らして止める */ fx.put('burst', to, 1.35, { tone: i, dur: .32, rot: s * scr() > 0 ? 0 : PI, koma: 18, v: [.5, 9, 2.2, 1] }); fx.put('ring', to, [.62, 1.55], { tone: i, dur: .36, v: [.17, .5, .1, 1] }); fx.put('glow', to, 2.0, { tone: i, dur: .30, at: 'back', al: .7 }); fx.petals(i, to, 14, 1.2, V(s * .9, .4, .1)); fx.streaks(to, 16, V(s, .2, .1), { v: 5.5, sp: .5, life: .28, w: .011, len: 2, c: h.glow }); fx.shine(i, to, 1.4, 2.8, .26); };
    },
    // 投げる：手を離れて、相手へ飛ぶ。投げナイフは別の物が飛ぶ。斧と輪（e.x あり）は、持っている武器そのものが飛び、手もとへ戻る（knife.js の Flight）
    toss(e, c) {
      if (e.x === 'shot') { shotOf(e); return; } const i = e.who, p = V().fromArray(e.from), h = HUE[skin(i)], q = heft(c, i), id = techOf(c, i); snd.whoosh([8, 24, 34, 26, 10], 1 / 60, { pan: pan(p), g: .8 }); M.fx.streaks(p, 8, V(side(i), .02, 0), { v: 4.2, sp: .16, life: .2, w: .008, len: 2.4, c: h.glow });
      if (!e.x) { M.knives.go(e, h, (k, o) => { snd.clank(.8, pan(o)); M.fx.sparks(o, 8, .4, V(-side(i) * .6, .2, 0)); }); return; }
      M.fx.swing(i, { t: q.t, id, T: .16 }); swing[i] = min(e.t2 - e.t, .9) + .04; // 軌跡は、飛んだ道にそって出る
      M.knives.send(M.F[i], e, (k, o) => { if (k === 'back') { snd.whoosh([10, 20, 26, 22, 14, 8], 1 / 60, { pan: pan(o), g: .6 }); return; } snd.clank(.5, pan(o)); M.fx.streaks(o, 6, V(-side(i), .1, 0), { v: 1.8, sp: .5, life: .2, w: .008, len: 1.6, c: h.glow }); if (!M.calm) M.fx.put('ring', o, .55, { tone: i, dur: .20, at: 'back', v: [.14, .5, .2, 1] }); }); // 手もとで受ける：小さな輪
    },
    // 命を奪った：止め → 二色の反転 → ゆっくり → 散るかけらが残る
    cut(e, c) {
      const w = e.who, l = 1 - w, vf = M.F[l], m = c.m[w], id = techOf(c, w), q = { ...heft(c, w, 4), t: 2 }, way = wayOf(e), stab = way === 't', p = V().fromArray(e.pos); p.y = clamp(p.y, .85, 1.45); vf.hit = 1; glint(w);
      if (e.foot) { snd.kick(1.3, pan(p)); M.fx.thump(p, side(w), 1.5); M.fx.crest(w, p, 3.0, { at: 'back', dur: .9, spin: 1.6 }); M.fx.quake(p, w, .9, side(w), 1); } else { once(c, 'hit' + w); snd.cut(stab, pan(p)); snd.play('smash', .5, { pan: pan(p), rate: .84, send: .3 }); M.fx.hit(w, p, { way, t: 2, dir: side(w), cam: M.cam, id: 'K', z: 1.12 }); }
      jar(w, l, q, way, 'K', 1.15); shock(l, .030, 7); invert(w, 1); lines.go(p, .30, 1.2); if (!M.calm) ramp([[.30, .07], [.55, .16], [.35, .45]]); if (!M.calm && !again_()) { const n = S.n; wait(900).then(() => { if (S.n === n && S.clip === c) M.fx.form(w, chest(w), { cam: M.cam, dir: side(w) * scr(), follow: M.F[w].chestPos, hold: 1.25 }); }); } // 勝った人の陣が、背に開く
      const n = S.n; if (!M.calm && !again_()) for (let k = 0; k < 9; k++) wait(420 + 210 * k).then(() => { if (S.n === n && S.clip === c) M.fx.petals(w, V(p.x + (k % 3 - 1) * .9, 2.3, .1), 2, .28, V(-side(w) * .5, -1, 0), { big: 1.1 }); }); // 余韻：勝った人のかけらが、静かに降る
      if (S.blood && !e.foot) { const o = V().fromArray(e.pos).applyMatrix4(new THREE.Matrix4().copy(vf.B.chest).invert()), an = stab ? null : m.flat ? 0 : (m.rise ? -1 : 1) * 57 * D * (m.s || 1); vf.u.uCut.value.set(stab ? 0 : sin(an) * .55, clamp(o.y + 1.2, 1.02, 1.36), clamp(o.z, -.08, .08), stab ? 0 : cos(an)); }
    },
    // 起きたことの短い言葉。顔・武器・当たった所を隠さないよう、その人の頭の上に出す（low=胸の横。特技の名）
    word(e) { if (again_()) return; const F = M.F, p = e.at === 2 ? V().addVectors(F[0].headPos, F[1].headPos).multiplyScalar(.5) : V().copy(e.low ? F[e.at].chestPos : F[e.at].headPos); p.y += e.low ? -.34 : .30; p.project(M.cam); M.words.pop((p.x * .5 + .5) * M.W, clamp((-p.y * .5 + .5) * M.H, (M.top || 60) + 30, M.H - (M.ui || 90) - 30), e.text, e.who < 2 ? e.who : e.who === 3 ? 3 : 2, e.n, e.sub); },
    // 超必殺が当たった：長い止めのあと、ゆっくり動く。二人が見える画面のまま
    finisher(w, p, c) { if (M.calm || again_()) return; hold(.26); ramp([[.30, .08], [.55, .20], [.16, .5]]); if (c.win < 0) invert(w, 1); buzz([60, 20, 80, 20, 40]); },
  };
  /* ---- 技の知らせ ---- 二人が見えている所には、何も重ねない。剛撃・カウンター＝体力ゲージの下のすみに、技の名の札。超必殺＝二人の後ろに、その人の旗。カメラは動かさず、斬られる所をはじめから終わりまで見せる */
  const tyOf = (i, m) => MOVES[arms()[i]]?.[m]?.ty || '', nameOf = (i, m) => MOVES[arms()[i]]?.[m]?.n || '';
  function skillCut(sp, r) {
    const big = sp.filter(i => r.ids[i] === 'z'), calm = M.calm; r.shown = true; snd.hush(); snd.swish(1.2); for (const [k, i] of sp.entries()) { nameCut(k, i, nameOf(i, r.ids[i]), tyOf(i, r.ids[i]), MOVES[arms()[i]]?.[r.ids[i]]?.ru); const [t, ok, text] = verdict(r, i); r.ev.push({ t, type: 'mark', who: i, k, ok, text }); r.to = Math.max(r.to, t + .55); /* 技の結果を見届けるまで、次の手へ進まない */ }
    if (big.length) { snd.sting('ougi', 1); snd.voices('ooh', .5, .1); } else { snd.sting('glint', .8); snd.drop(.7, 1.1); } buzz(big.length ? [30, 30, 80, 20, 40] : [20, 30, 40]); for (const i of sp) glint(i);
    if (big.length && !calm) { banner(big.length > 1 && r.how[1] === 'hit' ? 1 : big[0], r); return; }
    if (!calm) { for (const i of sp) { M.fx.charge(i, M.F[i], false); M.fx.motes(chest(i), 40, V(side(i) * .3, .4, 0), { c: HUE[skin(i)].glow, j: .5 }); } ramp([[.16, .10], [.14, .5]]); } // ためる間だけ、時をゆるめる
  }
  // 超必殺：カメラはそのまま。闘技場が暗く沈み、その人の紋と光だけが残る。ためる間だけ時をゆるめる
  function banner(i, r) {
    const h = due(r, i, .10), end = Math.max(h, r.hit || 0) + .50, f = M.F[i], g = V(f.chestPos.x, 0, f.chestPos.z); M.gust = side(i) * 1.2; M.dusk = 1.5; snd.swish(1); ramp([[.44, .04], [.16, .5]]);
    M.fx.crest(i, chest(i), 4.6, { at: 'back', dur: 1.5, spin: 1.1, hold: .7, big: 1.1 }); M.fx.crest(i, g, 3.6, { at: 'flat', dur: 1.5, spin: -1.4, hold: .7 }); M.fx.form(i, chest(i), { cam: M.cam, dir: side(i) * scr(), follow: f.chestPos, hold: 1.0, scale: 1.25 });
    M.fx.petals(i, chest(i), 26, 1.1, V(side(i) * .3, .4, 0)); M.fx.motes(chest(i), 60, V(side(i) * .4, .3, 0), { c: HUE[skin(i)].glow, j: .6, life: 1.4 }); M.fx.motes(chest(i).setY(.5), 60, V(side(i) * .3, 1, 0), { c: EMBER, j: 1.1, life: 1.7, v: 1.8 }); M.fx.charge(i, M.F[i], true); void end; wait(440).then(() => { if (S.clip === r) snd.slash(); });
  }
  // 技が決まったか：いつ分かるか・決まったか・ひとこと
  function verdict(r, i) {
    const j = 1 - i, y = tyOf(i, r.ids[i]), C = y === 'C', U = /[UW]/.test(y), h = r.how[i], ok = U ? h === 'set' : C ? h === 'counter' : /^(hit|trade)$/.test(h), f = re => r.ev.find(e => e.t > .05 && re.test(e.type) && (e.who === i || e.who === j && /^(parry|evade|graze|cut|miss|over)$/.test(e.type) || e.who === 2)), e = U ? null : ok ? C ? f(/^counter$/) : f(/^(smash|graze|cut|armor|kick|grab)$/) : f(/^(parry|evade|miss|clash|graze|cut|whiff|over|grab|kick)$/);
    const no = U ? '崩された' : C ? r.how[j] === 'hit' ? tyOf(j, r.ids[j]) === 'N' ? '崩された' : 'つぶされた' : r.how[j] === 'whiff' ? '相手が届かなかった' : '相手が攻めてこなかった' : { parry: '弾かれた', evade: 'かわされた', away: '届かなかった', counter: '返された' }[r.how[j]] || (h === 'clash' ? '相打ち' : h === 'cut' ? '先に当てられた' : '外れた');
    return [e ? e.t : .62, ok, ok ? U ? y === 'W' ? '置いた' : 'ためた' : C ? 'カウンター成功！' : '命中！' : h === 'trap' ? '罠にかかった' : no];
  }
  function nameCut(k, i, text, sub, ru) { // 出した人の側の、ゲージの下。k=0・1（二人が同時に出したとき用）
    const e = $('#cn' + k), n = e.n = (e.n || 0) + 1; e.hidden = false; e.className = 'cn c' + i; e.dataset.c = crest(i); e.style.cssText = `top:${Math.round($('#g' + i).getBoundingClientRect().bottom) + 8}px`; e.innerHTML = `${ru ? `<small>${ru}</small>` : ''}${mark(sub)}<b>${text}</b><i hidden></i>`; e.setAttribute('aria-label', (TYPES[sub]?.n || '') + ' ' + text); if (M.calm) return; animate(e, { opacity: [0, 1], translateX: [i ? 60 : -60, 0], duration: 180, ease: 'outExpo' });
  }
  /* ---- 大きな合図 ---- ROUND・FIGHT・K.O.。K.O. は、一字ずつ違う傾きで叩きつけ、最後に少し沈む */
  const call = (text, T = .9, cls = '') => { const e = $('#call'), ko = cls === 'ko'; e.className = cls; e.innerHTML = [...text].map(c => c === ' ' ? '<i></i>' : `<b>${c}</b>`).join(''); e.setAttribute('aria-label', text); e.hidden = false; e.run?.cancel?.(); e.style.opacity = 1; const n = e.n = (e.n || 0) + 1, L = [...e.children]; if (!M.calm) { if (ko) L.forEach((b, k) => animate(b, { scale: [{ from: 3.4, to: .92, duration: 130, ease: 'inQuad' }, { to: 1, duration: 240, ease: 'outBack(3)' }], rotate: [[-26, 14, 22, -12][k % 4], 0], opacity: [0, 1], delay: k * 62, duration: 200, ease: 'outExpo' })); else animate(L, { scale: [2.6, 1], opacity: [0, 1], delay: stagger(28), duration: 190, ease: 'outExpo' }); } wait(T * 1000).then(() => { if (e.n !== n) return; if (M.calm) { e.hidden = true; return; } animate(e, { opacity: 0, scaleX: [1, 1.5], scaleY: [1, .2], duration: 170, ease: 'inQuad' }).then(() => { if (e.n === n) { e.hidden = true; e.style.transform = ''; } }); }); };
  /* ---- 決着の見せ直し ---- 結果の後ろで、角度を変えながら、ゆっくりもう一度。カメラは止めずに、当たる瞬間へ寄っていく */
  const tempo = u => u < -.20 ? .55 : u < -.03 ? .20 : u < .06 ? .05 : u < .42 ? .16 : u < .9 ? .42 : .85;
  const ANG = [ // [始まりの 向き・高さ・幅・上下] → [終わりの同じもの]
    [[-34, 6, 3.0, .06], [-14, 2, 1.9, .14]], // 斬った側の肩ごしから、寄る
    [[30, 2, 1.8, .20], [46, -1, 2.3, .06]],  // 斬られる側の正面から、低く引く
    [[2, 0, 1.45, .22], [-6, 3, 1.9, .16]],   // 刃の高さで、真横の大写し
    [[14, 16, 3.4, -.05], [-24, 5, 2.4, .04]], // 高い所から、回りこんで降りる
  ];
  function again(c) {
    if (++c.loop > 6) { c.loop = -1; return; } c.again = true; c.nth = 0; c.seen = null; S.t = max(.02, c.hit - .62); M.fx.clear(); M.knives.clear(); M.flow = []; M.stop = 0; swing[0] = swing[1] = 0; drag[0] = drag[1] = null; for (const f of M.F) { f.hit = 0; f.u.uBlood.value = 0; f.first = true; f.ghost.off(); } snd.soft(c.loop > 1 ? 0 : .34);
    M.fx.slow = () => S.clip === c && c.again ? tempo(S.t - c.hit) : 1; // 光とかけらも、体といっしょにゆっくり
    const x = [0, 1].map(i => M.pose(c, i, c.hit, new Float64Array(KEYS.length))[K.rx]), w = c.win === 1 ? 1 : 0, s = x[1 - w] >= x[w] ? 1 : -1, [A, B] = ANG[(c.loop - 1) % ANG.length], q = portrait(), mid = (x[0] + x[1]) / 2, aim = ([az, el, wd, dy]) => ({ tx: mid, tz: 0, ty: .98 + dy, w: wd * (q ? .86 : 1.15) + long() * .3, h: q ? wd * .94 : wd * .92, az: az * s, el, roll: 0 });
    M.G.auto = false; M.ui = $('#end .box').offsetHeight * .92; M.half = .2; M.shot(aim(A), true); M.half = 1.15; M.shot(aim(B)); for (const f of M.F) f.first = true; animate('#veil', { opacity: [.55, 0], duration: 260, ease: 'outQuad' });
  }
  return { FIRE, warp, skillCut, nameCut, call, again, tempo, clear: () => { drag[0] = drag[1] = null; } };
}
