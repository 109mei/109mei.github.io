// 音の出し方。波形は forge.js が計算で作り、録音から作った音と曲（assets/snd/。書き出しは snd/）を重ねる。ここでは重ね方・大きさ・場所・響き・静けさを決める
import { VOICE, TAKES, SR } from './forge.js?v=12240336';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const REC = { clang: 3, ping: 1, guard: 2, smash: 1, body2: 1, glint: 1, open: 1, brink: 1, ougi: 1, kime: 1, win: 1, lose: 1 }, SONG = { title: [80 / 3, ['title']], fight: [24 * 4 * 60 / 136, ['fight1', 'fight2', 'fight3']] };
// 曲。同じ長さの層を、同じ頭からいっせいに鳴らし、場面の熱さ（0〜1）で重ねる。1=探り合い（いつも） 2=斬り合い 3=山場
class Band {
  constructor(c, out) { this.c = c; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 19000; this.g = c.createGain(); this.lp.connect(this.g).connect(out); this.b = {}; this.v = []; this.id = 0; this.heat = 0; this.now = ''; }
  get(n) { return this.b[n] ||= fetch(new URL(`../assets/snd/${n}.mp3?v=12240336`, import.meta.url)).then(r => { if (!r.ok) throw new Error(n + r.status); return r.arrayBuffer(); }).then(d => new Promise((y, z) => { this.c.decodeAudioData(d, y, z)?.catch?.(() => { }); })); }
  stop(f = .8) { const t = this.c.currentTime; for (const v of this.v) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, f / 3); try { v.s.stop(t + f * 2); } catch { } } this.v = []; }
  async go(k, f = .8) { const id = ++this.id; this.now = k; this.stop(f); if (!k) return; const [L, N] = SONG[k], B = await Promise.all(N.map(n => this.get(n))); if (id !== this.id) return; const t = this.c.currentTime + .03; this.v = B.map((b, i) => { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + L; g.gain.value = this.level(i); s.connect(g).connect(this.lp); s.start(t, .25); return { s, g }; }); }
  level(i) { const u = [1, (this.heat - .22) / .26, (this.heat - .62) / .22][i], x = clamp(u, 0, 1); return x * x * (3 - 2 * x); }
  mix(slow) { const t = this.c.currentTime; this.v.forEach((v, i) => v.g.gain.setTargetAtTime(this.level(i), t, .40)); if (slow !== this.sl) { this.sl = slow; this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(slow ? 520 : 19000, t, slow ? .03 : .16); } } // 時が延びる間は、水の中のようにこもる
}
export class Sound {
  constructor() { this.vol = .85; this.on = true; this.raw = {}; this.last = {}; this.gu = 0; this.beatT = 0; this.tk = 0; this.tune = ''; this.music = true;
    const order = ['ki', 'tap', 'taiko', 'cloth', 'step', 'clash', 'parry', 'shaft', 'bind', 'body', 'brush', 'cut', 'clank', 'slide', 'grind', 'chatter', 'stab', 'hum', 'fall', 'kneel', 'crack', 'bell'], q = order.flatMap((k, i) => Array.from({ length: TAKES[k] }, (_, v) => [k, v, i])).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(a => a.slice(0, 2)); // 読み込みのあいだに打ち出しておく
    const here = () => { const n = q.find(([k, v]) => !this.raw[k]?.[v]); if (!n) return; this.wave(...n); setTimeout(here, 30); };
    try { const w = new Worker(new URL('./forge.js?v=12240336', import.meta.url), { type: 'module' }); w.onmessage = ({ data: [k, v, b] }) => { (this.raw[k] ||= [])[v] ||= b; if (!--this.left) w.terminate(); }; w.onerror = e => { e.preventDefault?.(); w.terminate(); here(); }; this.left = q.length; for (const n of q) w.postMessage(n); } catch { setTimeout(here, 50); } } // 裏で作れない環境では、手の空いたときに少しずつ
  wave(k, v) { return (this.raw[k] ||= [])[v] ||= VOICE[k](v); }
  start() { // 用意に失敗したら、音なしで遊べるようにする（二度は試さない）
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => { }); return; } if (this.off) return; try { this.build(); } catch (e) { this.off = true; try { this.c?.close(); } catch { } this.c = null; console.warn('音を用意できませんでした', e); }
  }
  build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) { this.off = true; return; } const c = this.c = new C({ latencyHint: 'interactive' }), G = (g, to) => { const n = c.createGain(); n.gain.value = g; if (to) n.connect(to); return n; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 4; lim.ratio.value = 16; lim.attack.value = .0015; lim.release.value = .14; lim.connect(c.destination); this.m = G(this.on ? this.vol : 0, lim); this.sfx = G(1, this.m); this.cue = G(1, this.m); this.duck = G(1, this.m); this.amb = G(1, this.duck); this.nbuf = c.createBuffer(1, SR * 3, SR); { const d = this.nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // 野の響き：地面と木立からの短い照り返しと、すぐ消える尾。波形は端末の周波数（44.1kHz や 48kHz）に合わせて作る。合っていないと例外になる
    const Hz = c.sampleRate, ir = c.createBuffer(2, Hz * 1.5 | 0, Hz); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); let lp = 0; for (const [ms, g] of [[19, .5], [34, .36], [58, .30], [91, .22], [137, .16]]) x[((ms + k * 3.1) / 1000 * Hz) | 0] += g * (k ? .9 : 1); for (let i = 0; i < x.length; i++) { const t = i / Hz; lp += (Math.random() * 2 - 1 - lp) * (1 - (1 - (.50 * Math.exp(-t * 3.4) + .035)) ** (SR / Hz)); x[i] += lp * Math.exp(-t * 5.2) * .5 * Math.min(1, t * 40); } } const cv = c.createConvolver(); cv.buffer = ir; this.rv = G(.55, this.m); cv.connect(this.rv); this.send = cv; this.field(); this.md = G(1, this.m); this.mg = G(this.music ? .85 : 0, this.md); this.band = new Band(c, this.mg); if (this.tune) this.band.go(this.tune).catch(() => { });
    for (const k in REC) for (let v = 0; v < REC[k]; v++) this.band.get(k + (REC[k] > 1 ? v : '')).then(b => { (this.raw[k] ||= [])[v] = { ab: b, length: b.length }; }).catch(() => { });
  }
  set(on) { this.on = on; if (this.c) this.m.gain.setTargetAtTime(on ? this.vol : 0, this.c.currentTime, .05); }
  // 曲を替える。k='title'・'fight'・''（止める） again=頭から鳴らし直す
  song(k, again) { if (k === this.tune && !again) return; this.tune = k; if (this.c) { this.band.go(k, again ? .25 : 1).catch(() => { }); if (k === 'title') for (const n of SONG.fight[1]) this.band.get(n).catch(() => { }); } }
  setMusic(on) { this.music = on; if (this.c) this.mg.gain.setTargetAtTime(on ? .85 : 0, this.c.currentTime, .08); }
  has(k) { return !!Object.keys(this.raw[k] || {}).length; }
  buffer(k) { let L = Object.keys(this.raw[k] || {}).map(Number); if (!L.length && REC[k]) return null; if (!L.length) { this.wave(k, 0); L = [0]; } if (L.length > 1) L = L.filter(v => v !== this.last[k]); const v = this.last[k] = L[Math.random() * L.length | 0], w = this.raw[k][v]; if (w.ab) return w.ab; const a = this.c.createBuffer(1, w.length, SR); a.copyToChannel(w, 0); return w.ab = a; }
  // k=音 g=大きさ o={rate 高さ, pan 左右, send 響き, t 遅らせる, lp こもり, bus}
  play(k, g = 1, o = {}) { if (!this.c || g < .01 || REC[k] && !this.has(k)) return; const c = this.c, t = c.currentTime + (o.t || 0), s = c.createBufferSource(), a = c.createGain(); s.buffer = this.buffer(k); s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * (o.vary ?? .03)); a.gain.value = g; let n = s; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n.connect(f); n = f; } n.connect(a); n = a; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -.7, .7); n.connect(p); n = p; } n.connect(o.bus || this.sfx); const w = c.createGain(); w.gain.value = o.send ?? .22; n.connect(w).connect(this.send); s.start(t); return s; }
  soft(v) { if (!this.c || !this.sfx) return; const g = this.sfx.gain, t = this.c.currentTime; this.sfx0 ??= g.value; g.cancelScheduledValues(t); g.setTargetAtTime(this.sfx0 * v, t, .06); } // 見せ直しのあいだは、小さく
  quiet(to = .3, hold = .16, back = .5) { if (!this.c) return; const g = this.duck.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .012); g.setTargetAtTime(1, t + hold, back / 3); const m = this.md.gain; m.cancelScheduledValues(t); m.setTargetAtTime(.42 + .58 * to, t, .012); m.setTargetAtTime(1, t + hold * .8, back / 4); } // 大事な音のあいだ、まわりを静める
  // 刃風：切先の速さ（m/s の並び）から、渦の高さと強さを決める。樋のある刀は、細い笛のような音が混じる
  whoosh(U, step, o = {}) {
    if (!this.c || U.length < 3) return; const c = this.c, t = c.currentTime + .004, T = U.length * step, cv = f => Float32Array.from(U, f), pan = c.createStereoPanner ? c.createStereoPanner() : null, out = c.createGain(); out.gain.value = .50 * (o.g ?? 1); if (pan) { pan.pan.value = clamp(o.pan || 0, -.6, .6); out.connect(pan).connect(this.sfx); } else out.connect(this.sfx); const w = c.createGain(); w.gain.value = .16; out.connect(w).connect(this.send);
    for (const [k, d, q, g] of [[1, .0074, 1.5, 1.9], [.70, .0100, 1.0, 1.2], [1, .0030, 1.2, .34], ...(o.groove ? [[.92, .0044, 13, 2.6]] : [])]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nbuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueCurveAtTime(cv(u => clamp(.2 * u * k / d, 60, 9000)), t, T); a.gain.value = 0; a.gain.setValueCurveAtTime(cv((u, i) => i === U.length - 1 ? 0 : g * Math.min(1.5, (u * k / 21) ** 2.6)), t, T); s.connect(f).connect(a).connect(out); s.start(t, Math.random() * 2); s.stop(t + T + .03); }
  }
  /* ---- 野の音 ---- 風と草。ずっと同じにならないように、強さは画面の風に合わせて動く */
  field() {
    const c = this.c, mk = (type, f, q, g) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nbuf; s.loop = true; s.playbackRate.value = .8 + Math.random() * .3; b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.value = g; s.connect(b).connect(a).connect(this.amb); s.start(0, Math.random() * 2); return { f: b.frequency, g: a.gain, b: g, h: f }; }; this.air = [mk('bandpass', 240, .6, .075), mk('bandpass', 560, .8, .030)]; this.grass = [mk('bandpass', 3600, .7, .010), mk('bandpass', 6200, .9, .006)];
    // 張りつめた低い持続音。体勢が崩れたとき、斬る直前に濃くなる
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190; lp.Q.value = .5; this.dr = c.createGain(); this.dr.gain.value = 0; lp.connect(this.dr).connect(this.amb); for (const f of [55, 55.35, 82.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = c.createGain(); g.gain.value = f > 80 ? .10 : .20; o.connect(g).connect(lp); o.start(); }
    this.nx = c.createBufferSource(); this.nx.buffer = this.nbuf; this.nx.loop = true; const f = this.sf = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 11; f.frequency.value = 2300; this.sg = c.createGain(); this.sg.gain.value = 0; this.nx.connect(f).connect(this.sg).connect(this.sfx); this.nx.start();
  }
  // 毎コマ呼ぶ。wind=風の強さ tense=張りつめ方(0〜1) strain=刀にかかる力(0〜1)
  tickle(dt, wind, tense, strain, slow = false) {
    if (!this.c) return; const t = this.c.currentTime; this.gu += dt; if ((this.tk += dt) > .05) { this.tk = 0; this.band.mix(slow); const w = Math.min(1.6, Math.abs(wind)), sl = .5 + .5 * Math.sin(this.gu * .37) * Math.sin(this.gu * .13 + 1); for (const [i, a] of this.air.entries()) { a.g.setTargetAtTime(a.b * (.45 + .75 * sl + w * 1.3), t, .12); a.f.setTargetAtTime(a.h * (.85 + .4 * sl + w * .5), t, .12); } for (const [i, a] of this.grass.entries()) a.g.setTargetAtTime(a.b * (.25 + 1.2 * sl * sl + w * 3.4), t, .07);
    this.dr.gain.setTargetAtTime(.30 * tense, t, .30); this.sg.gain.setTargetAtTime(strain * strain * .085, t, .05); this.sf.frequency.setTargetAtTime(1900 + strain * 1500 + Math.sin(this.gu * 31) * 260, t, .04); }
    if (strain > .3 && Math.random() < strain * dt * 9) this.play('chatter', .30 + .5 * strain, { send: .05, vary: .16 }); if (tense > .55 && (this.beatT -= dt) < 0) { this.beatT = 1.02; this.play('taiko', .15 + .13 * tense, { rate: .74, lp: 210, bus: this.amb, send: .05 }); this.play('taiko', .10 + .08 * tense, { rate: .70, lp: 190, t: .24, bus: this.amb, send: .05 }); }
  }
  /* ---- 出来事ごとの重ね方 ---- pan は画面の左右 */
  // wd=木の柄で当たった側の数（0なら刃と刃）。木が混じるほど、鋼の余韻は短く小さくなる
  parry(k, pan, wd = 0) { this.quiet(.22, .34, 1.2); this.play('ping', (.34 + .30 * k) * [1, .6, .2][wd], { pan, send: .5, vary: .05 }); this.play(wd ? 'clash' : 'parry', (.74 + .40 * k) * [1, .52, .12][wd], { pan, send: .42 }); if (wd) this.play('shaft', .80 + .30 * k, { pan, send: .30, vary: .06 }); this.play('cloth', .5, { pan, t: .03 }); if (k > .6) this.play('taiko', .26, { rate: 1.1, send: .3, t: .004 }); }
  // 受けた：重く、にぶく止まる
  guard(k, pan, wd = 0) { this.quiet(.35, .2, .8); this.play('guard', .85 * k, { pan, send: .22, vary: .07 }); this.play('clash', .55 * k * [1, .4, .1][wd], { pan, send: .2, rate: .88 }); if (wd) this.play('shaft', .6 * k, { pan, send: .2, vary: .06 }); this.play('cloth', .8, { pan, t: .02 }); }
  smash(pan) { this.quiet(.08, .5, 1.3); this.play('smash', 1.15, { pan, send: .3 }); this.play('body', .8, { pan, send: .2 }); this.play('cloth', 1.2, { t: .01, pan }); }
  clash(k, pan, wd = 0) { this.quiet(.35, .18, .7); this.play('clang', .50 * k * [1, .5, .12][wd], { pan, send: .3, vary: .08 }); this.play('clash', 1.55 * k * [1, .40, .08][wd], { pan, send: .32 }); if (wd) this.play('shaft', .55 + .75 * k, { pan, send: .26, vary: .06 }); this.play('taiko', .22 * k, { rate: 1.24, send: .2 }); }
  bind(pan) { this.play('bind', 1.25, { pan, send: .24 }); this.play('cloth', .5, { t: .02 }); }
  knock(k, pan) { this.play('shaft', .45 + .6 * k, { pan, send: .22, rate: .86, vary: .06 }); this.play('body', .42 * k, { pan }); }
  slide(pan) { this.quiet(.4, .22, .7); this.play('slide', .42, { pan, send: .36 }); }
  grind(k, pan) { this.play('grind', .30 * k, { pan, send: .16 }); }
  shove(k, pan) { this.quiet(.35, .16, .6); this.play('body', .45 + .35 * k, { pan, send: .16 }); this.play('cloth', 1.1, { t: .01, pan }); this.play('bind', .55, { pan }); this.play('taiko', .16 * k, { rate: .95 }); }
  near(pan) { this.play('hum', .8, { pan, rate: 1.3, send: .5 }); this.play('cloth', .7, { pan, rate: 1.4 }); }
  cut(stab, pan) { this.quiet(.05, .75, 1.6); this.play('body2', .75, { pan, send: .2 }); this.play(stab ? 'stab' : 'cut', stab ? 1.5 : 1.3, { pan, send: .34 }); this.play('taiko', .55, { rate: .86, send: .45, t: .012 }); this.play('hum', .7, { t: .05, rate: .9, send: .7 }); }
  graze(k, stab, pan) { this.quiet(.2, .26, .8); this.play('body2', .62 * k, { pan, send: .15, vary: .08 }); this.play(stab ? 'stab' : 'cut', .85 * k, { pan, send: .22, rate: 1.14 }); this.play('taiko', .34 * k, { rate: 1.0, send: .3, t: .010 }); this.play('cloth', .8, { pan, t: .02, rate: 1.2 }); }
  // 合図の曲：始まり・追い込まれた・奥義・決着・勝ち・負け
  sting(k, g = 1) { this.play(k, g, { bus: this.cue, send: 0, vary: 0 }); }
  hush() { if (!this.c) return; { const m = this.md.gain, t = this.c.currentTime; m.cancelScheduledValues(t); m.setTargetAtTime(.04, t, .05); m.setTargetAtTime(1, t + 1.3, .35); } const g = this.duck.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.02, t, .04); g.setTargetAtTime(1, t + 1.6, .6); this.play('hum', .55, { rate: 1.12, send: .8 }); }
  step(k, pan) { this.play('step', .70 * k, { pan, vary: .16, send: .08 }); } cloth(k, pan) { this.play('cloth', .75 * k, { pan, vary: .14, send: .06 }); } dodge(pan) { this.play('cloth', 1.1, { pan, rate: 1.2 }); this.play('step', .5, { pan, rate: 1.15 }); }
  press() { this.play('step', .8, { rate: .82 }); } release() { this.play('cloth', .55, { rate: 1.1 }); } kneel(pan) { this.play('kneel', .9, { pan }); } fall(pan) { this.play('fall', 1, { pan, send: .3 }); } clank(k, pan) { this.play('clank', .16 + .62 * k, { pan, vary: .10, send: .22, lp: 3200 + 6000 * k }); } creak() { this.play('crack', .75, { send: .2 }); }
  bear(far) { this.play('taiko', far ? .16 : .26, { rate: .82, lp: 420 }); if (!far) this.play('chatter', .8, { rate: .9 }); } yield(far) { this.play('cloth', far ? .35 : .55, { rate: .9 }); }
  /* ---- 合図 ---- */
  taiko(p = 1, rate = 1) { this.play('taiko', .9 * p, { rate, send: .45, bus: this.cue }); } ki(p = 1) { this.play('ki', .75 * p, { send: .55, bus: this.cue, vary: .01 }); } brush(p = 1) { this.play('brush', .8 * p, { bus: this.cue, send: .15 }); } pop(i = 0) { this.play('tap', .8, { rate: [1, 1.122, 1.335, 1.498, 1.782][i % 5], bus: this.cue, vary: 0, send: .1 }); } tick() { this.play('tap', .6, { rate: .8, bus: this.cue, vary: 0 }); } bell() { this.play('bell', .75, { send: .8, bus: this.cue, vary: 0 }); }
}
// 音は添えるもの。鳴らせないことがあっても、ゲームの進行は決して止めない
for (const k of Object.getOwnPropertyNames(Sound.prototype)) if (k !== 'constructor') { const f = Sound.prototype[k]; Sound.prototype[k] = function (...a) { try { return f.apply(this, a); } catch (e) { if (!this.told) { this.told = true; console.warn('音を鳴らせませんでした', e); } } }; }
