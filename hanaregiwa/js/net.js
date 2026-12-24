// 二人の端末をつなぐ。届けるのは小さな JSON だけで、遊びの決まりは知らない（それは online.js）
// 道は二本。①端末どうしの直接の道（P2P・WebRTC）。相手を見つける一瞬だけ、PeerJS の公開の案内役を使う
//           ②回線の都合で直接つながらないあいだだけの、中継（公開の MQTT）。中身は部屋の番号から作った鍵で隠す
// どちらの道から届いても、順番どおりに一度だけ渡す。途中で切れても、部屋を出るまでつなぎ直す
const Q = new URLSearchParams(location.search), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), rnd = n => hex(crypto.getRandomValues(new Uint8Array(n))), now = () => performance.now();
export const digest = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
export const canNet = () => !window.claude && !/claude/.test(location.hostname) && !!window.RTCPeerConnection && !!window.WebSocket && !!window.crypto?.subtle;
export const newRoom = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
export const tidy = s => String(s || '').normalize('NFKC').replace(/\D/g, '').slice(0, 6);
// on: open(first) つながった（first=先の人か）／msg(d) 届いた／quiet(bool) 相手から届かない・戻った／road('p2p'|'relay')／old() 同じ番号の部屋に、古い版の人がいる
export class Link {
  constructor(room, ver, on) { Object.assign(this, { on, me: rnd(6), you: null, met: false, out: [], seq: 0, got: 0, last: 0, sent: 0, dead: false, still: false, road: '', early: new Map(), rtt: 600, lastP: 0, ackT: 0 }); this.boot(room, ver); this.iv = setInterval(() => this.tick(), 350); this.wake = e => { if (document.hidden) { this.hid = Date.now(); return; } const long = e?.type === 'online' || Date.now() - (this.hid || Infinity) > 3000; this.hid = 0; if (long) { if (now() - this.last > 2500 || !this.p2p?.up) this.p2p?.kick(); this.relay?.redial(); } this.tick(true); }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); this.hide = () => { if (this.met && !this.dead) this.put(this.pack({ s: this.seq + 1, d: { t: 'bye' } }), true); }; addEventListener('pagehide', this.hide); /* ページを閉じた・開き直した：相手を待たせないよう、ひとこと残す */ }
  async boot(room, ver) {
    const keys = async v => { const k = await digest(`hanaregiwa|${v}|${room}`), raw = new TextEncoder().encode(await digest('鍵' + k)).slice(0, 16); return { k, topic: 'hanaregiwa/' + k.slice(24, 48), key: await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) }; }, { k, topic, key } = await keys(ver);
    const past = await Promise.all([1, 2, 3].map(n => keys(ver - n))); for (const q of past) q.got = () => { if (!this.met && !this.dead) this.on.old?.(); }; /* 版の違う二人は会えない。古い版の部屋にも耳だけ澄まし、友達がそちらにいたら知らせる */ if (this.dead) return; const got = (s, road) => this.recv(s, road); this.born = now(); if (Q.get('road') !== 'relay') this.p2p = new Direct('hanaregiwa-' + k.slice(0, 24), got, () => { this.lastP = now(); this.tick(true); }); if (Q.get('road') !== 'p2p') this.relay = new Relay([{ topic, key, got: s => got(s, 'relay') }, ...past], () => this.tick(true));
  }
  pack(d) { return JSON.stringify({ i: this.me, y: this.you, a: this.got, ...d }); }
  get weak() { return !!this.p2p?.up && now() - this.lastP > 4000; } // 直接の道が、つながって見えるのに届いていない
  put(s, both) { this.sent = now(); const up = this.p2p?.up; if (up) this.p2p.send(s); if (!up || both || this.weak) this.relay?.send(s); }
  send(d) { if (this.dead) return; const m = { s: ++this.seq, d, t: now(), t0: now(), n: 0 }; this.out.push(m); if (this.met) this.put(this.pack({ s: m.s, d })); }
  tick(force) { // 生きている印・届いていないものの送り直し・道の選び直し
    if (this.dead || !this.born) return; const t = now(), quiet = t - this.last, up = !!this.p2p?.up, weak = this.weak; if (!this.you) { if (force || t - this.sent > (t - this.born < 30000 ? 1200 : 3000)) this.put(this.pack({}), true); return; }
    // 返事が来ないものは、両方の道で送り直す。待つ長さは、ふだんの往復の時間から決める（遠い相手に、むだに送らない）
    const w = up ? Math.max(1200, this.rtt * 2) : Math.min(2500, Math.max(500, this.rtt * 2 + 150)), late = this.met ? this.out.slice(0, 12).filter(m => t - m.t > (force ? 150 : w * (1 + Math.min(m.n, 4) * .5))) : [];
    if (late.length) { if (up) this.relay?.start(); for (const m of late) { m.t = t; m.n++; this.put(this.pack({ s: m.s, d: m.d }), true); } } else if (force || t - this.sent > 2000) this.put(this.pack({}), quiet > 5000);
    if (this.met && quiet > 7000 !== this.still) { this.still = !this.still; this.on.quiet?.(this.still); } const road = up ? 'p2p' : 'relay'; if (this.met && road !== this.road) { this.road = road; this.on.road?.(road); }
    if (up && !weak && !late.length) { if (!this.upT) this.upT = t; if (t - this.upT > 15000) this.relay?.rest(); } else { this.upT = 0; this.relay?.start(); if (weak && (t - this.lastP > 9000 || this.last - this.lastP > 3000)) this.p2p.drop(); /* つながって見えても届いていない。中継からは届いているなら、早めに見切る */ }
  }
  recv(str, road) {
    let p; try { p = JSON.parse(str); } catch { return; } if (this.dead || !p || typeof p.i !== 'string' || p.i === this.me || p.y && p.y !== this.me) return; const t = now();
    if (p.i !== this.you) { if (this.you && t - this.last < 4000) return; /* 三人目は入れない。前の相手が黙っていれば、開き直した同じ友達とみる */ Object.assign(this, { you: p.i, met: false, got: 0, seq: 0, out: [], last: t, early: new Map() }); this.put(this.pack({}), true); }
    this.last = t; if (road === 'p2p') this.lastP = t; if (this.still) { this.still = false; this.on.quiet?.(false); } if (p.y === this.me && !this.met) { this.met = true; this.road = this.p2p?.up ? 'p2p' : 'relay'; this.on.open(this.me < this.you); this.on.road?.(this.road); }
    if (Number.isInteger(p.a)) this.out = this.out.filter(m => { if (m.s > p.a) return true; if (!m.n) this.rtt += (t - m.t0 - this.rtt) * .3; return false; });
    if (Number.isInteger(p.s) && this.met) { // 先に着いた後の便は、捨てずに取っておき、間が埋まったら順番に渡す
      const fresh = p.s > this.got && p.s < this.got + 64 && !this.early.has(p.s); if (fresh) this.early.set(p.s, p.d); if (fresh || t - this.ackT > 250) { this.ackT = t; while (this.early.has(this.got + 1)) { const d = this.early.get(++this.got); this.early.delete(this.got); this.on.msg(d); if (this.dead) return; } this.put(this.pack({})); } }
  }
  close() { if (this.dead) return; if (this.met) for (const m of this.out.slice(0, 12)) this.put(this.pack({ s: m.s, d: m.d }), true); if (this.met) this.put(this.pack({ s: ++this.seq, d: { t: 'bye' } }), true); this.dead = true; clearInterval(this.iv); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pagehide', this.hide); setTimeout(() => { this.p2p?.close(); this.relay?.close(); }, 500); }
}
/* ---------- ①直接の道 ---------- 部屋の名札を先に取れた方が待ち、取れなかった方がそこへつなぐ。だめなら少し待って、もう一度 */
let lib = null; const load = () => lib ||= new Promise((r, j) => { if (window.Peer) return r(window.Peer); const s = document.createElement('script'); s.src = new URL('../vendor/peerjs.min.js', import.meta.url); s.onload = () => r(window.Peer); s.onerror = () => { lib = null; j(new Error('peerjs')); }; document.head.append(s); });
class Direct {
  constructor(id, got, change) { Object.assign(this, { id, got, change, up: false, dead: false, conn: null, peer: null, gen: 0, n: 0 }); const dev = Q.get('peer'); this.cfg = { debug: 0, ...(dev ? { host: dev.split(':')[0], port: +dev.split(':')[1], path: '/', secure: false } : {}), config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } }; this.run(true); }
  send(s) { try { this.conn?.send(s); } catch { this.drop(); } }
  later(ms, host) { clearTimeout(this.tm); if (!this.dead) this.tm = setTimeout(() => this.run(host), ms); }
  kick() { if (this.up) this.drop(); else if (now() - (this.t0 || 0) > 2500) this.run(true); }
  drop() { if (this.up) { this.up = false; this.change(); } try { this.conn?.close(); } catch { } this.conn = null; this.later(600 + Math.random() * 900, true); }
  async run(host) {
    clearTimeout(this.tm); if (this.dead || this.up) return; const g = ++this.gen, old = this.peer; this.peer = this.conn = null; try { old?.destroy(); } catch { } this.t0 = now(); let Peer; try { Peer = await load(); } catch { return this.later(5000, true); } if (g !== this.gen || this.dead) return;
    const p = this.peer = host ? new Peer(this.id, this.cfg) : new Peer(this.cfg), live = () => g === this.gen && !this.dead, use = c => { this.conn = c; const tm = setTimeout(() => { if (live() && !this.up) { try { c.close(); } catch { } this.conn = null; if (!host) this.later(500, true); } }, 12000); c.on('open', () => { clearTimeout(tm); if (!live()) return; this.up = true; this.change(); }); c.on('data', d => { if (live() && typeof d === 'string') this.got(d, 'p2p'); }); const cut = () => { clearTimeout(tm); if (live() && this.conn === c) { if (this.up) this.drop(); else { this.conn = null; if (!host) this.later(1200 + Math.random() * 1500, true); } } }; c.on('close', cut); c.on('error', cut); };
    p.on('open', () => { if (!live()) return; if (!host) use(p.connect(this.id, { reliable: true, serialization: 'raw' })); }); p.on('connection', c => { if (!live() || this.conn) { c.on('open', () => c.close()); return; } use(c); });
    p.on('disconnected', () => { if (live() && host && !this.up) this.later(1500, true); }); p.on('error', e => { if (!live() || this.up) return; if (host && e.type === 'unavailable-id') this.run(false); else this.later((e.type === 'peer-unavailable' ? 900 : 3000) + Math.random() * 1500, true); });
  }
  close() { this.dead = true; clearTimeout(this.tm); try { this.peer?.destroy(); } catch { } }
}
/* ---------- ②中継 ---------- MQTT の、いちばん小さな使い方（つなぐ・聞く・送る）だけを自分で書く */
const HUBS = () => Q.get('hub') ? [[Q.get('hub')]] : [['wss://broker.emqx.io:8084/mqtt'], ['wss://public.cloud.shiftr.io/', 'public', 'public'], ['wss://broker.hivemq.com:8884/mqtt']];
const TE = new TextEncoder(), str = s => { const b = TE.encode(s); return [b.length >> 8, b.length & 255, ...b]; }, frame = (h, b) => { const o = [h]; let n = b.length; do { o.push(n % 128 | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); return new Uint8Array([...o, ...b]); };
class Relay {
  // rooms: [{topic,key,got}]。はじめの一つが自分の部屋。残りは聞くだけ
  constructor(rooms, change) { Object.assign(this, { rooms, topic: rooms[0].topic, key: rooms[0].key, change, dead: false, on: false, hubs: HUBS().map(([url, u, p]) => ({ url, u, p, ws: null, ok: false, wait: 1000 })) }); this.start(); }
  start() { if (this.on || this.dead) return; this.on = true; for (const h of this.hubs) this.dial(h); this.iv = setInterval(() => { for (const h of this.hubs) if (h.ok) this.raw(h, new Uint8Array([0xc0, 0])); }, 25000); }
  rest() { if (!this.on) return; this.on = false; clearInterval(this.iv); for (const h of this.hubs) { clearTimeout(h.tm); const w = h.ws; h.ws = null; h.ok = false; try { w?.close(); } catch { } } } // 直接つながったら、中継は休む
  redial() { if (!this.on) return; for (const h of this.hubs) { const w = h.ws; h.ws = null; h.ok = false; h.wait = 1000; try { w?.close(); } catch { } this.dial(h); } }
  raw(h, b) { try { h.ws.send(b); } catch { } }
  dial(h) {
    clearTimeout(h.tm); if (!this.on || this.dead) return; let w; try { w = new WebSocket(h.url, 'mqtt'); } catch { return; } h.ws = w; h.ok = false; w.binaryType = 'arraybuffer'; let buf = new Uint8Array(0);
    w.onopen = () => w.send(frame(0x10, [...str('MQTT'), 4, h.u ? 0xc2 : 2, 0, 60, ...str('hng' + rnd(8)), ...(h.u ? [...str(h.u), ...str(h.p)] : [])]));
    w.onclose = () => { if (h.ws !== w) return; h.ws = null; h.ok = false; h.wait = Math.min(20000, h.wait * 1.7); h.tm = setTimeout(() => this.dial(h), h.wait); };
    w.onmessage = e => { if (h.ws !== w) return; const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b; for (;;) { if (buf.length < 2) return; let n = 0, m = 1, i = 1, c; do { if (i >= buf.length || i > 4) return; c = buf[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (buf.length < i + n) return; const type = buf[0] >> 4, q = buf[0] >> 1 & 3, body = buf.slice(i, i + n); buf = buf.slice(i + n);
      if (type === 2) { if (body[1]) return w.close(); w.send(frame(0x82, [0, 1, ...this.rooms.flatMap(r => [...str(r.topic), 0])])); } else if (type === 9) { h.ok = true; h.wait = 1000; this.change(); } else if (type === 3) { const L = body[0] << 8 | body[1], to = new TextDecoder().decode(body.slice(2, 2 + L)), room = this.rooms.find(r => r.topic === to); if (room) this.open(room, body.slice(2 + L + (q ? 2 : 0))); } } };
  }
  async open(room, b) { if (b.length < 29) return; try { const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, room.key, b.slice(12)); if (!this.dead) room.got(new TextDecoder().decode(d)); } catch { } }
  async send(s) { if (!this.on || !this.hubs.some(h => h.ok)) return; const iv = crypto.getRandomValues(new Uint8Array(12)), d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, TE.encode(s))), p = frame(0x30, [...str(this.topic), ...iv, ...d]); for (const h of this.hubs) if (h.ok) this.raw(h, p); }
  close() { this.rest(); this.dead = true; }
}
