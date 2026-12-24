// 画質の段階。設定 'hanaregiwa.gfx'＝0 自動・1 きれい・2 軽い。自動では端末に合わせて選び、重いときは一段ずつ下げる
// q：3 きれい（奥のぼけ・鏡のカメラ・細かい絵） 2 きれいの控えめ（ぼけなし） 1 軽い（スマホ） 0 さらに軽い（街の映り込みもなし）
const get = k => { try { return +JSON.parse(localStorage.getItem(k)) || 0; } catch { return 0; } }, set = +(new URLSearchParams(location.search).get('gfx') ?? get('hanaregiwa.gfx'));
const mm = q => { try { return matchMedia(q).matches; } catch { return false; } }, phone = mm('(pointer:coarse)') && !mm('(any-pointer:fine)') || Math.min(innerWidth, innerHeight) < 520;
// 描画の部品（GPU）の名前。わからないときは ''
const card = (() => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return ''; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return ''; } })();
const auto = () => phone || /swiftshader|llvmpipe|basic render|software/i.test(card) ? 1 : /nvidia|geforce|rtx|gtx|radeon (rx|pro)|\barc\b|apple m\d/i.test(card) ? 3 : /intel.*(hd|uhd)|mali|adreno/i.test(card) || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2;
const base = set === 1 ? 3 : set === 2 ? 1 : auto(), floor = set === 1 ? 2 : 0;
let r0 = 0;
export const GFX = {
  set, card, base, floor, q: base, fine: base >= 2, // fine=細かい絵を読むか（はじめに決めて、途中では変えない）
  // main.js の「重いときは解像度を下げる」仕組みとの橋渡し。want=main が望む細かさ。下がったら、まず絵の段を下げ、それでも重いときに解像度を下げる
  ratio(want, w, h) {
    r0 ||= want; const n = Math.round(Math.log(want / r0) / Math.log(.84)), drop = Math.min(n, base - floor); GFX.q = base - drop;
    const r = Math.min(devicePixelRatio || 1, GFX.fine ? 2 : 1.6) * .84 ** Math.max(0, n - drop), cap = GFX.fine ? 3.7e6 : 1.35e6; return Math.max(.6, Math.min(r, Math.sqrt(cap / Math.max(1, w * h)))); // cap=描く画素の上限（4K の画面でも重くしない）
  },
};
export const calm = () => document.body?.classList.contains('calm') || false;
