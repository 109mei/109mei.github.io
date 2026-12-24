// 顔の塗り（TSL）：目・まゆ・口・鼻・ほお紅と、顔だけの影の形。使い方は ../head.js。調べたことは docs/face.md
// 座標は頭の座標（build/head.py と同じ。x=前 y=上 z=右。1単位＝1m の少し小さめ）。形の違い C は人ごとの決まった数で、塗りに書きこまれる（使わない所は消える）
import { Fn, If, abs, atan, clamp, cos, dot, float, fract, floor, fwidth, length, max, min, mix, normalize, pow, select, sign, sin, smoothstep, step, vec2, vec3, vec4 } from 'three/tsl';
const F = x => float(x), ss = (a, b, x) => a < b ? smoothstep(a, b, x) : F(1).sub(smoothstep(b, a, x)); // 逆向きの段もここで直す（片方の環境だけで壊れるため）
// v<0 の所で 1。ふちは一画素ぶんだけなめらか
export const aa = Fn(([v]) => clamp(F(.5).sub(v.div(max(fwidth(v), 1e-6))), 0, 1), { v: 'float', return: 'float' });
export const HC = vec3(-.004, 1.608, 0), toHead = p => p.sub(HC).div(1.07).add(HC); // 体の座標 → 頭の座標
/* ---------- 目とまゆ ----------
   p=顔の上の点 V=頭から見た目（カメラ）の向き L=頭から見た光の向き see=濃さ（目, まゆ）。前髪ごしに重ねるときは、目はうすく、まゆははっきり E=表情の値 { open:右左の開き, smile, look:視線, まゆ uBr:[上下,怒り,困り] }
   返り値 { col, a, line } a=塗る濃さ（白目・瞳・まつげ） over=前髪の上にもうすく出す濃さ */
export const eyes = (C, U, E) => Fn(([p, V, L, see]) => {
  const { eye: q, iris: I, brow: B } = C, az = abs(p.z), sg = sign(p.z), e = clamp(az.sub(q.z).div(q.w), -4, 4).toVar(), y = clamp(p.y.sub(q.y), -.2, .2).toVar(), fy = max(fwidth(p.y), 1e-6).toVar(), o = select(p.z.greaterThan(0), E.uEye.x, E.uEye.y).toVar(), m = E.uEye.z, irs = E.uEye.w;
  const sk = (x, k) => abs(select(x.lessThan(k), x.sub(k).div(1 + k), x.sub(k).div(1 - k))), ec = clamp(e, -1, 1).toVar(), tilt = ec.mul(q.slope);
  const U0 = tilt.add(F(q.up).mul(F(1).sub(pow(sk(ec, q.ku), q.pu)))).toVar(), L0 = tilt.sub(F(q.lo).mul(F(1).sub(pow(sk(ec, q.kl), q.pl)))).toVar(), arc = F(1).sub(ec.mul(ec)).toVar();
  const shut = mix(tilt.mul(.7).sub(arc.mul(q.lo * .55)), tilt.add(arc.mul(q.up * .42)), m), yu = mix(shut, U0, o).toVar(), yl = mix(shut, mix(L0, L0.add(arc.mul(.0030)), m), smoothstep(0, .55, o)).toVar(); // 閉じた目は下へ弓なり、笑うと上へ弓なり
  const col = vec3(1).toVar(), A = F(0).toVar(), edge = step(abs(e), 1.02);
  // 白目：上のまぶたの影を、うすい青紫で落とす
  const lid = yu.sub(y).toVar(), shade = ss(.0062, .0040, lid).toVar(), white = mix(vec3(...q.white), vec3(...q.whiteS), shade).toVar(), inside = min(aa(y.sub(yu)), aa(yl.sub(y))).mul(edge).mul(smoothstep(.04, .16, o)).toVar();
  // 瞳：面より奥にあるように、見る角度でずらす。視線で動く
  const px = clamp(V.z.div(max(V.x, .30)), -1.1, 1.1).mul(I.deep), py = clamp(V.y.div(max(V.x, .30)), -1, 1).mul(I.deep * .7), d = vec2(p.z.sub(px).sub(E.uLook.x.mul(.0052)).mul(sg).sub(I.z), y.sub(py).sub(E.uLook.y.mul(.0040)).sub(I.y)).toVar(), w = clamp(d.div(vec2(I.rx, I.ry).mul(irs)), -9, 9).toVar(), r = length(w).toVar();
  const ic = mix(U.uIris.element(1), U.uIris.element(0), smoothstep(-.62, .50, w.y)).toVar(), an = atan(w.x, w.y.negate());
  ic.assign(mix(ic, U.uIris.element(1).mul(1.12), smoothstep(.30, .70, sin(an.mul(I.rays)).mul(.5).add(.5)).mul(ss(.92, .60, r)).mul(smoothstep(.30, .50, r)).mul(ss(.35, -.35, w.y)).mul(.45))); // 瞳の中の細い筋
  ic.assign(mix(ic, mix(U.uIris.element(1), vec3(1), .42), aa(length(w.sub(vec2(0, -.52)).div(vec2(.56, .30))).sub(1)).mul(.85))); // 下の明るい三日月
  ic.assign(mix(ic, U.uIris.element(0).mul(.34), F(1).sub(aa(r.sub(.84))))); // ふちの輪
  const pu = I.pupil === 'slit' ? length(w.div(vec2(.17, .62))) : I.pupil === 'ring' ? abs(r.sub(.40)).div(.10) : I.pupil === 'star' ? r.div(F(.36).add(cos(an.mul(4)).mul(.13))) : I.pupil === 'cross' ? min(max(abs(w.x).div(.13), abs(w.y).div(.46)), max(abs(w.x).div(.44), abs(w.y).div(.13))) : I.pupil === 'petal' ? r.div(F(.38).add(cos(an.mul(5)).mul(.09))) : I.pupil === 'tall' ? length(w.div(vec2(.27, .50))) : length(w.div(vec2(.36, .40)));
  ic.assign(mix(ic, U.uIris.element(0).mul(.16), aa(pu.sub(1)).mul(I.pupil === 'ring' ? .8 : 1))); if (I.pupil === 'ring') ic.assign(mix(ic, U.uIris.element(0).mul(.2), aa(r.sub(.15))));
  if (I.half) ic.assign(mix(ic, vec3(...I.half), smoothstep(.1, -.7, w.y).mul(.55))); // 下半分だけ色の違う瞳
  ic.assign(mix(ic, U.uIris.element(0).mul(.42), shade.mul(.72)));
  col.assign(mix(white, ic, aa(r.sub(1))));
  // 光：大きい一つ（光の来る側の上）と、小さい一つ（反対の下）。どちらも、目の色に負けない白
  const lx = clamp(L.z.mul(2.2), -1, 1), h1 = p.z.sub(px.mul(.45)).sub(E.uLook.x.mul(.0052)).sub(sg.mul(I.z)).toVar(), hy = y.sub(py.mul(.45)).sub(E.uLook.y.mul(.0040)).sub(I.y), rr = max(F(I.hl), fy.mul(.85)).toVar();
  const g1 = aa(length(vec2(h1.sub(lx.mul(I.rx * .36)), hy.sub(I.ry * .40)).div(vec2(rr, rr.mul(1.28)))).sub(1)), g2 = aa(length(vec2(h1.add(lx.mul(I.rx * .44)), hy.add(I.ry * .46)).div(vec2(rr.mul(.50), rr.mul(.56)))).sub(1)).mul(ss(.0030, .0015, fy)); col.assign(mix(col, vec3(1), max(g1, g2.mul(.9)).mul(aa(r.sub(1.10)))));
  A.assign(inside);
  // 上のまつげ：目じりへ向かって太く、外へはねる。遠くでも一画素より細くしない
  const t0 = max(e.sub(1), 0).toVar(), th = F(q.lash).mul(mix(q.thin, 1, ss(-.98, q.fat, ec))).mul(mix(1, .80, ss(.72, 1, ec))).toVar(), k = clamp(F(1).sub(t0.div(q.wing)), 0, 1).toVar(), base = yu.add(t0.mul(q.flick)).add(t0.mul(t0).mul(q.curl)).toVar(), tk = max(th, fy.mul(1.25)).mul(pow(k, .8)).toVar();
  const lash = min(aa(y.sub(base.add(tk))), aa(base.sub(.0008).sub(y))).mul(step(-1.03, e)).mul(step(.002, k)).toVar();
  for (const [e0, ln, wd, ax, ay] of q.spike || []) { const c = vec2(e.sub(e0).mul(q.w), y.sub(base).sub(F(q.lash * .15))), n = Math.hypot(ax, ay), u = c.x.mul(ax / n).add(c.y.mul(ay / n)), v = c.x.mul(-ay / n).add(c.y.mul(ax / n)); lash.assign(max(lash, min(aa(abs(v).sub(F(wd).mul(F(1).sub(u.div(ln))))), step(-.001, u).mul(step(u, ln))).mul(ss(.0026, .0014, fy)))); } // 毛先のとげ（近くで見たときだけ）
  // 下まぶた：目じり側だけの細い線
  const lw = F(q.low).mul(ss(-.35, .75, ec)).toVar(), low = aa(abs(y.sub(yl).add(lw.mul(.3))).sub(max(lw, fy.mul(.42)))).mul(step(q.lowIn, e)).mul(step(e, 1)).mul(q.lowA);
  col.assign(mix(col, U.uLine, lash)); A.assign(max(A, lash)); const soft = mix(U.uLine, U.uShd.element(0).mul(.6), .35); col.assign(mix(col, soft, low.mul(F(1).sub(lash)))); A.assign(max(A, low.mul(.85)));
  // 二重の線
  if (q.crease) { const cy = U0.add(q.crease).sub(F(1).sub(o).mul(.0100)), cr = aa(abs(y.sub(cy)).sub(max(F(.00042), fy.mul(.30)))).mul(ss(-.70, -.25, e)).mul(ss(1.10, .85, e)).mul(smoothstep(.25, .7, o)).mul(ss(.0024, .0012, fy)).mul(.72).mul(F(1).sub(A)); col.assign(mix(col, U.uShd.element(0).mul(vec3(.80, .66, .68)), cr.div(max(A.add(cr), 1e-4)))); A.assign(max(A, cr)); }
  // まゆ：付け根が太く、尾へ細い
  const t = az.sub(B.z0).div(B.z1 - B.z0).toVar(), tc = clamp(t, 0, 1).toVar(), mid = tc.sub(.62).div(.62), by = F(B.y).add(tc.sub(.4).mul(B.slope)).add(F(B.arch).mul(F(1).sub(mid.mul(mid)))).add(E.uBr.x).sub(E.uBr.y.mul(ss(1, 0, tc))).add(E.uBr.z.mul(ss(.9, 0, tc))), bt = max(F(B.th).mul(ss(-.10, B.round, tc).mul(.45).add(.55)).mul(F(1).sub(ss(.34, 1.02, tc).mul(.88))), fy.mul(.75)), bw = aa(abs(p.y.sub(by)).sub(bt)).mul(aa(t.negate().sub(p.y.sub(by).mul(B.cut)).mul(B.z1 - B.z0))).mul(step(t, 1)); const bcut = B.split ? F(1).sub(aa(abs(tc.sub(B.split).add(p.y.sub(by).mul(12))).sub(.045))) : 1;
  const bb = bw.mul(bcut).toVar(); col.assign(mix(col, B.c ? vec3(...B.c) : U.uBrow, bb)); A.assign(max(A.mul(see.x), bb.mul(see.y)));
  return vec4(col, A);
}, { p: 'vec3', V: 'vec3', L: 'vec3', see: 'vec2', return: 'vec4' });
/* ---------- 顔の影 ---------- 「光がどこまで回ったら、ここが影になるか」を、顔の形で決めておく（面の向きに頼らない）。鼻や唇の影の面は作らない（アニメの顔に見えなくなるため） */
export const faceLit = (C) => Fn(([p, L]) => { // L=頭から見た光の向き。返り値は、正なら日なた
  const s = select(L.z.lessThan(0), -1, 1), z = p.z.mul(s).toVar(), y = p.y, al = atan(abs(L.z), L.x), ph = atan(z, max(p.x.add(.030), .004)), T = ph.add(1.36).toVar(); // ph=その点の向き（光の側が正） T=影になる角度
  T.addAssign(ss(1.5250, 1.5560, y).mul(ss(1.5820, 1.5600, y)).mul(ss(.018, .046, z.negate())).mul(.17)); // ほおのふくらみは、おそくまで日なた
  T.subAssign(ss(1.5400, 1.5000, y).mul(ss(.018, .056, z.negate())).mul(.14)); // あごの横は早く影になる
  return T.sub(al);
}, { p: 'vec3', L: 'vec3', return: 'float' });
/* ---------- 口・鼻・ほお ---------- */
export const mouth = (C, U, E) => Fn(([c0, p, V, shd]) => {
  const c = c0.toVar(), M = C.mouth, vz = clamp(V.z.div(max(V.x, .4)), -1, 1).toVar(), z = p.z.sub(vz.mul(M.turn)).toVar(), fy = max(fwidth(p.y), 1e-6).toVar(), fz = max(fwidth(p.z), 1e-6).toVar(), fr = step(.050, p.x), dk = U.uShd.element(0).mul(vec3(.50, .34, .38));
  // 鼻：先のすぐ下に、ごく短い線を一つだけ。面の影は付けない
  const nz = p.z.sub(vz.mul(-.0008)), nq = abs(nz).div(C.nose.w), nt = max(F(C.nose.h).mul(F(1).sub(nq.mul(nq))), fy.mul(.42)); c.assign(mix(c, U.uShd.element(0).mul(vec3(.80, .64, .64)), aa(abs(p.y.sub(C.nose.y).add(nz.mul(nz).mul(18))).sub(nt)).mul(step(nq, 1)).mul(step(.078, p.x)).mul(.92)));
  // 口：op=開き cl=食いしばり。閉じているときは、まん中が少し太く、両はしへ細く消える線が一本
  const op = E.uMouth.x, cl = E.uMouth.w, wd = max(F(M.w).mul(E.uMouth.y), fz.mul(1.6)).toVar(), q = clamp(abs(z).div(wd), 0, 1).toVar(), sd = z.div(wd), my = F(M.y).add(q.mul(q).mul(E.uMouth.z.add(M.corner))).add(sd.mul(M.skew)).add(sin(sd.mul(6.2832)).mul(M.wave)).toVar();
  const hh = mix(F(M.big), .0052, cl), up = my.add(op.mul(mix(F(.0026), .0030, cl)).mul(F(1).sub(pow(q, mix(F(2), 5, cl))))), dn = my.sub(op.mul(hh).mul(F(1).sub(pow(q, mix(F(M.jaw), 5, cl))))), ins = min(aa(p.y.sub(up)), aa(dn.sub(p.y))).mul(step(q, .999)).mul(fr).mul(smoothstep(.03, .12, op)).toVar();
  const ic = mix(vec3(.26, .022, .040), vec3(.60, .115, .130), aa(length(vec2(z.div(wd.mul(.66)), p.y.sub(dn).div(op.mul(M.big * .40).add(.0004)))).sub(1))).toVar(), th = mix(F(.0026), .02, cl); // 中は暗い赤、舌は少し明るい赤、歯は白い帯が一本
  ic.assign(mix(ic, vec3(1, .97, .95), aa(up.sub(th).sub(p.y)).mul(step(q, mix(F(.84), 1, cl))).mul(smoothstep(.22, .45, op)))); if (M.fang) ic.assign(mix(ic, vec3(1, .97, .95), aa(max(abs(abs(z).sub(wd.mul(.56))).sub(F(.0015).mul(ss(.0064, .0020, up.sub(p.y)))), up.sub(.0064).sub(p.y))).mul(smoothstep(.2, .4, op)).mul(F(1).sub(cl))));
  ic.assign(mix(ic, dk, max(aa(abs(p.y.sub(up.add(dn).mul(.5))).sub(max(F(.00030), fy.mul(.3)))), aa(abs(fract(sd.mul(2.5).add(.5)).sub(.5)).sub(.035)).mul(ss(.0014, .0008, fy)).mul(.55)).mul(cl))); c.assign(mix(c, ic, ins));
  const tp = F(1).sub(pow(q, 1.7)), lt = max(F(M.th).mul(tp), fy.mul(.50).mul(smoothstep(0, .30, tp))), ln = max(aa(abs(p.y.sub(up)).sub(lt)), aa(abs(p.y.sub(dn)).sub(lt.mul(.8))).mul(smoothstep(.05, .2, op))).mul(step(abs(z), wd)).mul(fr); c.assign(mix(c, dk, ln.mul(.95)));
  if (M.lip) c.assign(mix(c, mix(c, vec3(...M.lip), .55), aa(abs(z).sub(wd.mul(.62))).mul(aa(abs(p.y.sub(dn.sub(.0019))).sub(F(.0013).mul(F(1).sub(q.mul(q).mul(2)))))).mul(fr).mul(.8))); // 紅をさす人だけ、下にうすく
  // ほお紅・そばかす・傷・ほくろ
  const az = abs(p.z), bl = C.blush; if (bl) { const d = vec2(az.sub(.0445).div(.0165), p.y.sub(1.5495).div(.0088)), k = ss(1.15, 0, length(d)); c.assign(mix(c, vec3(...bl[1]), k.mul(k).mul(bl[0]))); for (const i of [-1, 0, 1]) c.assign(mix(c, vec3(...bl[1]).mul(.86), aa(abs(az.sub(.0445 + i * .0050).add(p.y.sub(1.5495).mul(-.45))).sub(.00045)).mul(aa(abs(p.y.sub(1.5495)).sub(.0024))).mul(ss(.0011, .0006, fy)).mul(C.blush[2] ?? 0))); }
  if (C.freckle) for (const [z0, y0, r] of [[.0290, 1.5512, 1], [.0375, 1.5478, .8], [.0440, 1.5520, 1], [.0335, 1.5440, .7], [.0500, 1.5472, .8], [.0060, 1.5570, .8]]) c.assign(mix(c, U.uShd.element(0).mul(vec3(.86, .70, .62)), aa(length(vec2(az.sub(z0), p.y.sub(y0))).sub(.00115 * r)).mul(.8).mul(step(.02, p.x))));
  if (C.mole) c.assign(mix(c, U.uShd.element(0).mul(vec3(.36, .22, .24)), aa(length(vec2(p.z.sub(C.mole[0]), p.y.sub(C.mole[1]))).sub(max(F(.00125), fy.mul(.5)))).mul(step(.02, p.x))));
  for (const [z0, y0, z1, y1, w, a] of C.scar || []) { const dx = z1 - z0, dy = y1 - y0, l = Math.hypot(dx, dy), u = p.z.sub(z0).mul(dx / l).add(p.y.sub(y0).mul(dy / l)).div(l), v = p.z.sub(z0).mul(-dy / l).add(p.y.sub(y0).mul(dx / l)); c.assign(mix(c, mix(U.uShd.element(0), vec3(.93, .52, .48), .45), min(aa(abs(v).sub(max(F(w).mul(sin(clamp(u, 0, 1).mul(3.14159))).add(.0002), fy.mul(.4)))), step(0, u).mul(step(u, 1))).mul(a ?? .9).mul(step(.0, p.x)))); }
  for (const [z0, y0, z1, y1, w, h] of C.paint || []) { const u = clamp(az.sub(z0).div(z1 - z0), 0, 1), v = p.y.sub(F(y0).add(u.mul(y1 - y0))); c.assign(mix(c, vec3(...h), aa(abs(v).sub(F(w).mul(F(1).sub(u.mul(.8))))).mul(step(z0, az)).mul(step(az, z1)).mul(step(.02, p.x)).mul(.92))); } // 顔の塗り・目じりの紅
  return c;
}, { c0: 'vec3', p: 'vec3', V: 'vec3', shd: 'vec3', return: 'vec3' });
