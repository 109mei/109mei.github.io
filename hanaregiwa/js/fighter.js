// キャラ：造形データの読み込み、骨の計算（手足は目標位置から逆算）、武器
import * as THREE from 'three';
import { shared } from './shared.js?v=12240904';
import { KEYS, K } from './keys.js?v=12240904';
import { makeSword, BLADE } from './blades.js?v=12240904';
import { ARMS } from './arms.js?v=12240904';
export { shared, BLADE, KEYS, K };
let BONES, JOINTS, PARTS; // assets/body.json（自作の造形データ）
export const BODY_BYTES = 538841;
export async function loadBody(progress = () => { }) {
  const r = await fetch(new URL('../assets/body.json?v=12240904', import.meta.url)); if (!r.ok) throw new Error('造形データを読めませんでした'); let txt;
  if (r.body) { const rd = r.body.getReader(), ch = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; progress(Math.min(1, n / BODY_BYTES)); } txt = await new Blob(ch).text(); } else txt = await r.text();
  ({ BONES, JOINTS, PARTS } = JSON.parse(txt)); prepare();
}
const waits = {}, part = n => PARTS?.[n] ? null : waits[n] ||= fetch(new URL(`../assets/${n}.json?v=12240904`, import.meta.url)).then(r => { if (!r.ok) throw new Error('造形データを読めませんでした'); return r.json(); }).then(j => { PARTS[n] = { meta: j.meta, b64: j.b64 }; if (j.tail) TAIL[n] = j.tail.map(a => V(a[0], a[1], a[2])); }).catch(e => { delete waits[n]; throw e; });
export const loadLook = id => Promise.all([part(LOOKS[id].wear), part(LOOKS[id].hair)]); // 服と髪は、選ばれたときに読む
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
const TYPES = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array };
const cache = {};
function geo(name) {
  if (cache[name]) return cache[name];
  const { meta, b64 } = PARTS[name], bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const a = k => { const [o, t, n] = meta[k]; return new TYPES[t](u.buffer, o, n); }, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(a('p'), v => v / 16000), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(a('n'), v => v / 127), 3));
  g.setAttribute('aMat', new THREE.BufferAttribute(Float32Array.from(a('m')), 1));
  g.setAttribute('aTint', new THREE.BufferAttribute(a('t'), 3, true));
  g.setAttribute('aAO', new THREE.BufferAttribute(a('a'), 1, true));
  if (meta.f) { g.setAttribute('aFlow', new THREE.BufferAttribute(a('f'), 1, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(a('si'), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(a('sw'), 4, true)); }
  g.setIndex(new THREE.BufferAttribute(a('i'), 1)); return cache[name] = g;
}
// 素材：0肌 1上着 2ズボン・スカート 3ベルト 4髪 5金具 6シャツ 7手袋 8靴 9靴底 10差し色 11裏地 12髪どめ・レンズ 13首や頭の飾り 14線 15明るいふち
// pal=日なた。影は、夜の紫へ寄せて作る（肌の影だけは手で決める）
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), dim = c => { const [r, g, b] = hx(c), l = r * .3 + g * .59 + b * .11, m = (a, z) => a + (z - a) * Math.min(1, Math.max(0, (l - .25) / .6)); return '#' + [r * m(.54, .69), g * m(.48, .64), b * m(.74, .88)].map(v => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join(''); };
const look = o => ({ ...o, shd: o.pal.map((c, i) => i ? i === 14 ? c : dim(c) : o.skin) });
export const LOOKS = {
  kuro: look({ pat: 0, wear: 'wear_kuro', hair: 'hairK', knot: [-.052, 1.715, .004], axis: [-.406, .914, 0], hn: 17, mon: '#ff3a4e', skin: '#dd8f86', pal: ['#ffd9c2', '#3b425f', '#2a2e42', '#191622', '#2b3050', '#d5dcef', '#f4f6fc', '#231f30', '#c9243f', '#f4f5fa', '#ff3a4e', '#a51c3a', '#ff3a4e', '#ff3a4e', '#0c0916', '#e8ecf8'], iris: ['#5a0d1c', '#ff5a48'], brow: '#15172a', shine: '#8ea0e6', line: '#0f0c1b', ghost: ['#2a1524', '#ff3a4e'] }),
  shiro: look({ pat: 1, legs: [.092, .076, .078, .060], wear: 'wear_shiro', hair: 'hairS', knot: [-.035, 1.722, .006], axis: [-.148, .989, 0], hn: 15, mon: '#39b4ff', skin: '#e6a09c', pal: ['#ffe6d6', '#f7f9ff', '#41507f', '#232f5c', '#e6ecf8', '#dfe6f7', '#2a3664', '#2c3868', '#2c3868', '#dfe6f7', '#39b4ff', '#3a76d4', '#ff9d3c', '#232f5c', '#161a33', '#ffffff'], iris: ['#12305e', '#5fd0ff'], brow: '#8a94b8', shine: '#ffffff', line: '#171a33', ghost: ['#3a76d4', '#f2f7ff'] }),
  sui: look({ pat: 2, wear: 'wear_sui', hair: 'hairC', knot: [-.104, 1.585, 0], axis: [-.974, -.226, 0], hn: 17, mon: '#ffd23e', skin: '#d98f7c', pal: ['#ffdcc2', '#1fa57c', '#2f393c', '#161b1e', '#2c5046', '#e8c45c', '#f2f5ea', '#1d282b', '#f2f5f2', '#2fd39a', '#ffd23e', '#0f5040', '#ffd23e', '#ffd23e', '#08110f', '#f2f5ea'], iris: ['#4a2c05', '#ffc24a'], brow: '#1d2c28', shine: '#8fe0c0', line: '#0b1614', ghost: ['#0f5040', '#3dffae'] }),
  fuji: look({ pat: 3, legs: [.088, .072, .076, .056], wear: 'wear_fuji', hair: 'hairD', knot: [-.022, 1.724, 0], axis: [-.050, .9987, 0], hn: 19, mon: '#ffffff', skin: '#e8a2a2', pal: ['#ffe6dc', '#7d62e2', '#3b3068', '#1d1838', '#e8ddf8', '#e9e2fb', '#fbf9ff', '#2c254b', '#2c254b', '#e4d8ff', '#ee6cf2', '#241d42', '#ee6cf2', '#ee6cf2', '#130e26', '#f4eeff'], iris: ['#4b1a86', '#e08cff'], brow: '#9d8cc0', shine: '#ffffff', line: '#1b1432', ghost: ['#5a3fc0', '#f0a8ff'] }),
  rosa: look({ pat: 5, legs: [.093, .071, .074, .056], wear: 'wear_rosa', hair: 'hairT', knot: [-.036, 1.722, 0], axis: [-.140, .990, 0], hn: 19, mon: '#ff5a9c', skin: '#eaa3a0', pal: ['#ffe6da', '#ffffff', '#4a3554', '#32223c', '#ffc6d9', '#ffd88a', '#3b2a46', '#3b2a46', '#fdf8fc', '#ff6fa6', '#ff5a9c', '#40264a', '#ff5a9c', '#ff5a9c', '#1d1020', '#ffd27a'], iris: ['#7a1244', '#ff8fc0'], brow: '#c98aa4', shine: '#ffffff', line: '#26121f', ghost: ['#ff5a9c', '#ffe0ec'] }),
  rin: look({ pat: 4, wear: 'wear_rin', hair: 'hairR', knot: [-.030, 1.724, -.010], axis: [-.0995, .995, 0], hn: 19, mon: '#ff8a2a', skin: '#dc9180', pal: ['#ffdcc6', '#34415a', '#232b3f', '#8a4a1c', '#a8472c', '#c3c9d8', '#1c2436', '#4b5974', '#2b3449', '#ff8a2a', '#ff8a2a', '#1a2032', '#ffd27a', '#ff8a2a', '#0a0d18', '#ffc88a'], iris: ['#0c4a4a', '#4ae8d8'], brow: '#5a2418', shine: '#ffb48a', line: '#0e1120', ghost: ['#34415a', '#ff8a2a'] }),
};
// 同じキャラどうしの、二人目。上着と差し色を入れ替えた色違いを着る（id + '2'）
const twin = (id, c, o = {}) => { const b = LOOKS[id]; LOOKS[id + '2'] = look({ ...b, ...o, pal: b.pal.map((v, i) => c[i] || v) }); };
twin('kuro', { 1: '#d9a22a', 2: '#3a3140', 8: '#2a2433', 10: '#1d1a28', 11: '#5a3a10', 12: '#ffd23e', 15: '#fff3cf', 4: '#4a3a34' }, { mon: '#1d1a28' });
twin('shiro', { 1: '#3a3f58', 2: '#c9cfe0', 3: '#8a1f33', 6: '#e8ecf6', 7: '#1c1f30', 8: '#1c1f30', 10: '#ff4a5e', 11: '#8a1f33', 13: '#1c1f30' }, { mon: '#ff4a5e' });
twin('sui', { 1: '#e07a2c', 2: '#3a3a44', 10: '#2fd39a', 11: '#6a2f12', 12: '#2fd39a', 9: '#ffb04a', 4: '#4a3a30' }, { mon: '#fff1d8' });
twin('fuji', { 1: '#f3eefc', 2: '#6a3fb0', 10: '#ffb43a', 11: '#4a2c86', 12: '#ffb43a', 13: '#ffb43a' }, { mon: '#7d62e2' });
twin('rosa', { 1: '#35304c', 8: '#35304c', 2: '#5a2a3a', 4: '#ffe3a8', 9: '#ffc23a', 10: '#ffb62e', 12: '#ffb62e', 13: '#ffb62e', 6: '#241f36', 7: '#241f36', 5: '#ffe3a0', 15: '#ffd27a' }, { mon: '#ffb62e', brow: '#b08a4a' });
twin('rin', { 1: '#5a2a3a', 2: '#2c1f2c', 3: '#1a2032', 7: '#7a4a58', 8: '#3a2430', 9: '#4ae8d8', 10: '#4ae8d8', 13: '#4ae8d8', 4: '#3a3f58' }, { mon: '#4ae8d8' });
const LEGS = u => `sg(w,${u}[0],${u}[3],.115,.075);sg(w,${u}[3],${u}[4],.070,.050);sg(w,${u}[0],${u}[6],.115,.075);sg(w,${u}[6],${u}[7],.070,.050);`; // 0腰 1胸 2頭 3右ひざ 4右足首 5右つま先 6左ひざ 7左足首 8左つま先 9右肩 10右ひじ 11右手首 12左肩 13左ひじ 14左手首
const NEAR = (f, u) => `void ${f}(vec3 w){nD=9.;${LEGS(u)}sg(w,${u}[4],${u}[5],.045,.040);sg(w,${u}[7],${u}[8],.045,.040);sg(w,${u}[0],${u}[1],.135,.125);sg(w,${u}[1],${u}[2],.125,.075);sg(w,${u}[9],${u}[10],.050,.045);sg(w,${u}[10],${u}[11],.045,.035);sg(w,${u}[12],${u}[13],.050,.045);sg(w,${u}[13],${u}[14],.045,.035);}`;
const VERT = `
#include <common>
#include <skinning_pars_vertex>
attribute float aMat,aAO; attribute vec3 aTint;
#ifdef USE_SKINNING
attribute float aFlow; uniform vec3 uLag,uWind; uniform float uTime;
#endif
varying vec3 vN,vW,vBind,vBN; varying float vAO; flat varying int vMat; uniform float uW; uniform vec3 uKey; uniform vec3 uOwn[15],uFoe[15],uCap[8],uHip[2]; uniform vec4 uLegR;
float gIn=.018; // 布の表と裏（裏は少し内側へ）
// 布のめり込みを防ぐ。骨を太さのある線とみなし、いちばん近い線（表面までの距離・軸の上の点・向き・太さ）を求める
float nD,nR; vec3 nQ,nE; void sg(vec3 p,vec3 a,vec3 b,float r,float s){vec3 e=b-a;float l=max(dot(e,e),1e-6),t=clamp(dot(p-a,e)/l,0.,1.);vec3 c=a+e*t;float R=mix(r,s,t),d=distance(p,c)-R;if(d<nD){nD=d;nQ=c;nE=e/sqrt(l);nR=R;}}
${NEAR('nearOwn', 'uOwn')}${NEAR('nearFoe', 'uFoe')}
float hang(vec3 w,vec3 a,vec3 b,float r,float s){ nD=9.; sg(w,a,b,r,s); float k=smoothstep(.70,.96,length(nE.xz)),R=nR+gIn,up=w.y-nQ.y; return up>R?nQ.y+R+(up-R)*mix(1.,.16,k):w.y; }
void off(inout vec3 w,vec3 a,vec3 b,float r,float s,float m){ vec3 e=b-a; float t=clamp(dot(w-a,e)/max(dot(e,e),1e-6),0.,1.); vec3 c=a+e*t,d=w-c; float R=mix(r,s,t)+m,l=length(d); if(l<R) w=c+d*(R/max(l,1e-4)); } // 脚の中へ入った布を、外へ押し出す
void cloth(inout vec3 w,float arm,float leg,float sh,float rt){
 if(leg>.05){ int i=rt>.5?3:6; w.y=mix(w.y,mix(hang(w,uOwn[0],uOwn[i],.115,.075),hang(w,uOwn[i],uOwn[i+1],.070,.050),smoothstep(.25,.65,sh)),smoothstep(.05,.5,leg)); } // 布は重さで垂れる：脚が寝た所では、上へ立った布が脚の上に落ちる
 if(distance(w,uFoe[0])<1.3) for(int i=0;i<2;i++){ nearFoe(w); float d1=nD; vec3 b=nQ; if(d1>.34) break; nearOwn(w); float f=nD-d1+.008; if(f<=0.) break; vec3 g=normalize(w-nQ)-normalize(w-b); w-=g*f/max(dot(g,g),.5); } // 相手の側へ入った布は、二人の境目まで押し戻す
 if(leg>.3||arm>.5){ nearOwn(w); vec3 a=nQ; for(int k=0;k<4;k+=2){ vec3 e=uCap[k+1]-uCap[k],c=uCap[k]+e*clamp(dot(w-uCap[k],e)/max(dot(e,e),1e-6),0.,1.); float l=distance(w,c),d0=distance(w,a),rb=distance(c,a)-.014; if(l<.090&&rb<d0) w=a+(w-a)*mix(1.,max(rb,.045)/d0,smoothstep(.090,.034,l)); } } // 刀や鞘が当たった所は、布がへこむ
}
void main(){ vMat=int(aMat+.5); vAO=aAO; vBind=position; vBN=normal; vec3 objectNormal=normal,transformed=position;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
#ifdef USE_SKINNING
float fl=aFlow*aFlow; vec3 wv=vec3(sin(uTime*2.1+transformed.x*5.+transformed.y*3.),sin(uTime*1.7+transformed.z*6.)*.35,cos(uTime*1.9+transformed.y*4.+transformed.z*5.)); transformed+=fl*(uLag+uWind*(.6+.5*wv)+wv*length(uWind)*.35);
#endif
vec4 w=modelMatrix*vec4(transformed,1.); vN=normalize(mat3(modelMatrix)*objectNormal); vW=w.xyz;
float fall=0.;
#ifdef USE_SKINNING
if(vMat==1||vMat==2||vMat==3||vMat==6||vMat==10||vMat==11||vMat>13){ vec4 I=skinIndex; float arm=dot(step(4.5,I)*step(I,vec4(8.5)),skinWeight),leg=dot(step(8.5,I)*step(I,vec4(14.5)),skinWeight),rt=dot(step(11.5,I)*step(I,vec4(14.5)),skinWeight),th=dot(step(8.5,I)*step(I,vec4(9.5))+step(11.5,I)*step(I,vec4(12.5)),skinWeight); if(vMat==11||vMat==6) gIn=.004; float y0=w.y; cloth(w.xyz,arm,leg,1.-th/max(leg,1e-3),rt/max(leg,1e-3)); if(aFlow>.002&&uLegR.x>0.){ float m=(vMat==11?.002:vMat==14?.015:vMat==15||vMat==10?.013:.010)*smoothstep(0.,.10,aFlow); for(int i=0;i<2;i++){ off(w.xyz,uHip[0],uOwn[3],uLegR.x,uLegR.y,m); off(w.xyz,uOwn[3],uOwn[4],uLegR.z,uLegR.w,m); off(w.xyz,uHip[1],uOwn[6],uLegR.x,uLegR.y,m); off(w.xyz,uOwn[6],uOwn[7],uLegR.z,uLegR.w,m); } } fall=smoothstep(.004,.05,abs(w.y-y0)); }
#endif
vW=w.xyz;
float near=vMat==14?.0060:vMat==15?.0040:vMat==10?.0030:0.; w.xyz+=normalize(cameraPosition-w.xyz)*near; // 布に貼った帯と線は、わずかに手前へ（埋もれないように。見える位置は変わらない）
#ifdef OUTLINE
float d=distance(cameraPosition,w.xyz); float k=vMat==14||vMat==11?0.:vMat==0?.50:vMat==4?.72:vMat==15||vMat==10||vMat==6?.6:1.; float br=.5+.5*sin(position.x*29.+sin(position.y*19.)*2.2+position.z*23.); br=.50+.95*br*br+.55*smoothstep(.25,-.5,dot(vN,uKey)); w.xyz+=vN*uW*clamp(d,1.6,14.)*k*br*(.55+.60*aAO); w.xyz-=normalize(cameraPosition-w.xyz)*.020*fall; // 筆で引いたように、線の太さに強弱をつける。つぶれた布では奥へ下げる
#endif
if(w.y<.014) w.y=.014*exp((w.y-.014)/.014); // 地面では折れて止まる
gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
#include <common>
varying vec3 vN,vW,vBind,vBN; varying float vAO; flat varying int vMat; uniform sampler2D uDep; uniform vec4 uScr; uniform vec2 uCam; uniform vec3 uPal[16],uShd[16],uKey,uHaze,uHaze2,uIris[2],uBrow,uShine,uLine; uniform vec4 uFog,uCut; uniform vec3 uFwd,uRgt; uniform float uBlood,uImp,uPat,uHN; uniform vec3 uInk,uMon,uHT,uHA;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);} float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float eye(float d){return 2.*uCam.x*uCam.y/(uCam.y+uCam.x-(d*2.-1.)*(uCam.y-uCam.x));} float zAt(vec2 p){return eye(texture2D(uDep,p).r);} float over(vec2 p,float z,float a,float b){float d=z-zAt(p);return step(a,d)*step(d,b);}
float aa(float v){float w=max(fwidth(v),1e-5);return clamp(.5-v/w,0.,1.);} // v<0 で 1
void main(){
#ifdef OUTLINE
vec3 c=mix(uLine,uShd[vMat]*.42,vMat==0?.55:.35); float nv=dot(normalize(vN),normalize(cameraPosition-vW)); if(vMat>0&&vMat!=4) c=mix(c,uShd[vMat],max(smoothstep(-.30,-.50,nv),smoothstep(.08,.22,nv))); // 腕を寄せて裏返った所（わきの下など）は、線の色でなく布の影の色で埋める
#else
vec3 N=normalize(vN),V=normalize(cameraPosition-vW); if(dot(N,V)<-.06) N=-N; /* 裏返った布も、見えている側から照らす */ vec3 lit=uPal[vMat],shd=uShd[vMat]; vec3 K=vMat==0&&vBind.y>1.45?normalize(uKey*vec3(1.,.62,1.)+uFwd*.85):uKey; float t=dot(N,K)*.5+.5+(vAO-1.)*(vMat==0?.18:.46); // 顔だけは、影の形を決めてしまう：上下の凹凸を無視し、顔を縦の筒とみなして光を当てる。口もとや頬の下に汚い影が出ない
float fc=0.; if(vMat==0&&vBind.y>1.47){ vec3 h=(vBind-vec3(-.004,1.608,0.))/1.07+vec3(-.004,1.608,0.); fc=smoothstep(-.004,.004,h.y-(1.4965+(.064-h.x)*.64)); vec2 a=normalize(vec2(h.x+.034+.010*smoothstep(.030,.055,abs(h.z))*smoothstep(1.585,1.540,h.y),h.z*1.05)); vec3 kf=normalize(vec3(uKey.x,0.,uKey.z)+uFwd*.62); t=mix(t,dot(normalize(uFwd*a.x+uRgt*a.y),kf)*.5+.5+(vAO-1.)*.10-.075,fc); }
float s=smoothstep(-.012,.012,t-.555); bool face=vMat==0&&vBind.y>1.45;
float Z=eye(gl_FragCoord.z),px=uScr.z/Z; vec2 at=gl_FragCoord.xy*uScr.xy; // 奥行きの絵（二人だけを先に描いたもの）から、落ち影と縁の光を同じ幅で作る
if(uScr.w>.5){ vec2 l=normalize((viewMatrix*vec4(uKey,0.)).xy)*uScr.xy*px*(face?.0125:vMat==4?.012:.034); float a=face?mix(.030,.0185,fc):vMat==4?.02:.030,b=face?.16:.42; float k=max(max(over(at+l*.34,Z,a,b),over(at+l*.66,Z,a,b)),(over(at+l*.92,Z,a,b)+over(at+l*1.04,Z,a,b))*.5); s*=1.-k; }
vec3 c=mix(shd,lit,s);
float deep=1.-smoothstep(.22,.26,vAO+(t-.4)*.25); if(vMat>0&&vMat!=4&&vMat!=14) c=mix(c,shd*.66,deep*.85);
bool back=vMat==11; if(back) c*=.92;
if(vMat==1&&vBind.x<-.03&&vBind.y>1.13&&uPat<3.5){ // 背中の印：クロウ＝翼、ブラン＝十字の輪、ジェイド＝六角、ヴィオラ＝三日月
 vec2 q=vec2(vBind.z,vBind.y-(uPat<.5||uPat>2.5?1.285:1.255))/.066; float r=length(q),m=0.;
 if(uPat<.5){ float v=q.y-abs(q.x)*.80; m=max(aa(abs(v-.34)-.13),aa(abs(v+.16)-.11)*step(abs(q.x),.82))*step(abs(q.x),1.10); m=max(m,aa(abs(q.x)*1.5+abs(q.y+.62)-.24)); }
 else if(uPat<1.5){ m=max(aa(abs(r-.80)-.085),aa(min(abs(q.x),abs(q.y))-.045)*aa(r-1.12)*(1.-aa(r-.30))); m=max(m,aa(abs(q.x)+abs(q.y)-.20)); }
 else if(uPat<2.5){ vec2 a=abs(q); float h=max(a.x*.866+a.y*.5,a.y); m=max(aa(abs(h-.88)-.080),aa(max(a.x*.866+q.y*.5,-q.y)-.34)); }
 else { m=aa(r-.88)*(1.-aa(length(q-vec2(.34,.20))-.72)); vec2 p=abs(q-vec2(.36,.22)); m=max(m,aa(p.x*.5+p.y*.5+2.2*sqrt(p.x*p.y)-.17)); }
 c=mix(c,uMon*mix(.66,1.,s),m); }
if(vMat==8){ // 靴：つま先の当て革、ひも、わきの線
 float sg=vBind.z<0.?-1.:1.,cy=.98723,sy=.15932*sg; vec2 q=vec2(vBind.x+.015,vBind.z-.155*sg),f=vec2(q.x*cy+q.y*sy,-q.x*sy+q.y*cy); float ft=step(vBind.y,.30),up=smoothstep(.15,.35,vBN.y+vBN.x*.35);
 if(uPat<.5||(uPat>1.5&&uPat<2.5)){ vec3 w=mix(uShd[9],uPal[9],s); c=mix(c,uPat<.5?w:mix(uShd[1],uPal[1],s),aa(.118-f.x)*step(vBind.y,.075)); float lx=f.x*.80-vBind.y*.60; c=mix(c,mix(uShd[15],uPal[15],s),aa(abs(fract(lx*62.)-.5)-.17)*aa(abs(f.y)-.021)*aa(abs(f.x-.050)-.042)*up*step(vBind.y,.115)); c=mix(c,mix(uShd[uPat<.5?14:10],uPal[uPat<.5?14:10],s),aa(abs(vBind.y-.052-f.x*.32)-.0075)*step(.026,abs(f.y))*aa(abs(f.x-.02)-.052)); }
 else c=mix(c,mix(uShd[10],uPal[10],s),aa(abs(vBind.y-.062-f.x*.20)-.0045)*step(.020,abs(f.y))*ft*.9); }
if(vMat==6&&uPat>2.5&&uPat<3.5&&vBind.x>.0){ float b=aa(abs(vBind.z)-.0011)*step(vBind.y,1.40); c=mix(c,shd*.80,b); c=mix(c,uPal[14],aa(length(vec2(vBind.z,(fract(vBind.y*17.)-.5)/17.))-.0042)*step(vBind.y,1.39)); } // シャツのボタン
if(vMat==9&&vBind.y>.004) c=mix(c,shd*.8,aa(abs(vBind.y-.012)-.0016));
if(vMat==12&&uPat>.5&&uPat<1.5&&vBind.x>.0){ c=mix(c,vec3(1.),aa(abs(vBind.z*.5+vBind.y-1.685)-.0055)*.75); } // ゴーグルの照り
if(vMat==4){ float y=vBind.y-(vBind.x*.10); float z=vBind.z; float band=y-1.6920-.0075*sin(atan(z,vBind.x+.01)*13.)+.35*abs(z)*0.; float hl=aa(abs(band+.004)-.0062-.0022*sin(atan(z,vBind.x+.01)*29.)); hl*=step(vBind.y,1.73)*step(-.115,vBind.x); float tail=vBind.x<-.150?aa(abs(sin(vBind.y*22.+vBind.z*30.))-.10)*smoothstep(.35,.6,s):0.; c=mix(c,uShine,(hl*.85*max(s,.35)+tail*.55));
 // 髪の筋：結び目・つむじへ集まる
 if(vBind.x>-.130&&vBind.y>1.50){ vec3 HC=vec3(-.004,1.608,0.),p=(vBind-HC)/1.07+HC,T=uHT,A=uHA,U=vec3(A.y,-A.x,0.),W=cross(A,U),q=p-T; float a=atan(dot(q,W),dot(q,U)),r=length(q),u=(a+.10*sin(r*40.+a*3.))*uHN/6.28318*2.,id=floor(u),h1=h31(vec3(id,3.,uPat+1.)),h2=h31(vec3(id,7.,uPat+2.)),fw=max(fwidth(u),1e-4),r0=.028+.05*h1,r1=r0+.035+.075*h2,wd=.17*smoothstep(r0,r0+.02,r)*smoothstep(r1,r1-.045,r)*(.5+.7*h2),ln=clamp(.5+(wd-abs(fract(u)-.5))/fw,0.,1.)*step(.02,wd)*smoothstep(1.2,.5,fw); c=mix(c,h1>.52?mix(lit,uShine,.42)*mix(.62,1.,s):shd*.55,ln*(h1>.52?.75:.85)); }
 if(uPat>1.5&&uPat<3.5&&(vBind.x<-.080||abs(vBind.z)>.080)&&vBind.y<1.60){ float u=(uPat>2.5?atan(vBind.z,-vBind.x-.02)*15.:vBind.z*150.)+.9*sin(vBind.y*8.+vBind.z*22.),id=floor(u),h1=h31(vec3(id,5.,uPat)),h2=h31(vec3(id,floor(vBind.y*4.+h1*3.),uPat)),fw=max(fwidth(u),1e-4),wd=.05+.16*h2*(.5+.5*sin(vBind.y*13.+h1*20.)),ln=clamp(.5+(wd-abs(fract(u)-.5))/fw,0.,1.)*smoothstep(1.2,.5,fw); c=mix(c,h1>.55?mix(lit,uShine,.5)*mix(.62,1.,s):shd*.62,ln*.7); } } // 長い髪の流れ
if(vMat==5){ vec3 R=reflect(-V,N); c=mix(c,vec3(1.),smoothstep(.46,.52,R.y)*.75); c=mix(c,shd*.6,smoothstep(-.10,-.18,R.y)*.8); }
if(vMat==0&&vBind.y>1.47&&vBind.x>.03){ vec3 HC=vec3(-.004,1.608,0.); vec3 p=(vBind-HC)/1.07+HC; float az=abs(p.z),sg=sign(p.z);
 float e=(az-.0362)/.0212,ay=p.y-1.5735-(az-.0362)*.17; float ae=abs(e),fm=step(2.5,uPat); float up=(.0140+.0014*fm)*(1.-pow(min(ae,1.),2.6))*(e<0.?.90:1.),lo=-.0086*(1.-pow(min(ae,1.),2.2));
 float inside=min(aa(ay-up),aa(lo-ay))*step(ae,1.); vec3 eye=mix(vec3(.80,.80,.90),vec3(1.),smoothstep(.0065,.0045,ay)); vec2 ip=vec2(az-.0335,ay-.0008); float ir=length(ip/vec2(.0098,.0132)); vec3 ic=mix(uIris[1],uIris[0],smoothstep(-.0080,.0060,ay)); ic=mix(ic,uIris[0]*.45,1.-aa(ir-.83)); ic=mix(ic,vec3(.03,.01,.03),aa(length(ip/vec2(.0036,.0056))-1.)); ic=mix(ic,mix(uIris[1],vec3(1.),.35),aa(length((ip-vec2(0.,-.0072))/vec2(.0056,.0026))-1.)*.8); eye=mix(eye,ic,aa(ir-1.)); vec2 hp=vec2(ip.x*sg+.0035,ip.y-.0052); eye=mix(eye,vec3(1.),aa(length(hp/vec2(.0029,.0036))-1.));
 c=mix(c,eye,inside); float w=(.0024+.0028*smoothstep(-.8,.9,e))*(1.+.22*fm); float lash=min(aa(ay-up-w),aa(up-.0007-ay))*step(ae,1.0); float wing=min(aa(abs(ay-(.0010+(e-1.)*.0050))-(.0024*(1.-(e-.86)/(.42+.16*fm)))),1.)*step(.86,e)*step(e,1.26+.16*fm); wing=max(wing,fm*aa(abs(ay-(.0030+(e-.80)*.0190))-(.0013*(1.-(e-.80)/.34)))*step(.80,e)*step(e,1.14)); c=mix(c,uLine,max(lash,wing)); float low=aa(abs(ay-lo)-.00055)*step(.05,e)*step(e,.95); c=mix(c,uShd[0]*.55,low); float cr=aa(abs(ay-up-.0074)-.00050)*step(-.55,e)*step(e,.85); c=mix(c,uShd[0]*.72,cr);
 float bx=(az-.0360)/.0245,bc=1.6030+(az-.036)*.34-.0030*bx*bx*step(0.,bx); float bt=.0040*(1.-.75*smoothstep(-.1,1.,bx))*(1.-.38*fm); c=mix(c,uBrow,aa(abs(p.y-bc)-bt)*step(abs(bx),1.)*(bt>0.?1.:0.));
 float my=1.5190-p.z*p.z*3.2; float mw=.0145-.0040*fm; c=mix(c,mix(uShd[0]*.42,vec3(.70,.24,.32),fm*.75),aa(abs(p.y-my)-(.00085+.0005*fm)*(1.-pow(abs(p.z)/mw,2.)*.7))*step(abs(p.z),mw)*step(.058,p.x)); c=mix(c,shd,aa(length(vec2(p.z*1.1,(p.y-1.5105)*2.1))-.0060)*step(.055,p.x)*.55); c=mix(c,uShd[0]*.80,aa(max(abs(p.z)-.0050,abs(p.y-1.5402+abs(p.z)*.25)-.0011))*step(.09,p.x)); }
if(uBlood>0.&&vMat>0&&vMat<4){ vec2 bq=vec2(vBind.y-uCut.y,vBind.z-uCut.z);float d=abs(uCut.x)+abs(uCut.w)<.01?length(bq)-.006:dot(bq,vec2(uCut.w,uCut.x)); float e=(n3(vBind*46.)-.5)*.03; float k=aa(abs(d+e*.6)-.004-.034*uBlood*(.4+n3(vBind*vec3(9.,5.,30.))))*step(-.01,vBind.x); float drip=aa(-(d+.0)-.0)*0.; c=mix(c,mix(vec3(.30,.01,.05),vec3(.62,.04,.08),s),k); }
// 看板の明かり：輪郭の内側に、いつも同じ幅で。画面の左の縁は桃、右の縁は水色
float sx=(viewMatrix*vec4(N,0.)).x,side=smoothstep(.16,.42,abs(sx)),rim; vec3 neon=mix(uHaze,uHaze2,step(0.,sx));
if(uScr.w>.5){ vec2 n2=(viewMatrix*vec4(N,0.)).xy; n2/=max(length(n2),1e-3); vec2 o=n2*uScr.xy*max(px*(vMat==4?.0064:vMat==0?.0060:.0092),1.5); rim=(step(.10,zAt(at+o*.78)-Z)+step(.10,zAt(at+o)-Z)+step(.10,zAt(at+o*1.22)-Z))/3.; }
else rim=smoothstep(.62,.65,1.-max(dot(N,V),0.));
if(vMat==14||back) rim=0.; c=mix(c,mix(lit,neon,.80)+.05,rim*side*(vMat==0?.55:.78));
#endif
float dd=distance(cameraPosition,vW)*uFog.w; c=mix(uFog.rgb,c,exp(-dd*dd)); c=mix(c,uInk,uImp);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
const col = a => a.map(c => new THREE.Color(c));
export function toonMaterials(look) { // 本体と輪郭線の2枚で1組。値は共有する
  const u = { uPal: { value: col(look.pal) }, uShd: { value: col(look.shd) }, uIris: { value: col(look.iris) }, uBrow: { value: new THREE.Color(look.brow) }, uShine: { value: new THREE.Color(look.shine) }, uLine: { value: new THREE.Color(look.line) }, uMon: { value: new THREE.Color(look.mon) }, uHT: { value: V(...look.knot) }, uHA: { value: V(...look.axis) }, uHN: { value: look.hn }, uLag: { value: V() }, uBlood: { value: 0 }, uCut: { value: new THREE.Vector4(0, 1.2, 0, 1) }, uW: { value: .00165 }, uOwn: { value: Array.from({ length: 15 }, (_, i) => V(0, -9 - i * .1, 0)) }, uFoe: { value: Array.from({ length: 15 }, (_, i) => V(0, -99 - i * .1, 0)) }, uCap: { value: Array.from({ length: 8 }, (_, i) => V(0, -99 - i, 0)) }, uHip: { value: [V(), V()] }, uLegR: { value: new THREE.Vector4(...(look.legs || [0, 0, 0, 0])) }, uFwd: { value: V(1, 0, 0) }, uRgt: { value: V(0, 0, 1) }, uPat: { value: look.pat }, ...shared, uDep: shared.uDep, uScr: shared.uScr, uCam: shared.uCam };
  const mk = o => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, toneMapped: false, ...o }); return { u, body: mk({ side: THREE.DoubleSide }), line: mk({ side: THREE.BackSide, defines: { OUTLINE: 1 } }), depth: mk({ colorWrite: false, side: THREE.DoubleSide, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }) };
}
/* ---------- 骨 ---------- */
let J, PIV, LA, LB, LT, LS, TAIL;
function prepare() {
  const vec = a => V(a[0], a[1], a[2]); TAIL = Object.fromEntries(Object.entries(JOINTS.T).map(([k, v]) => [k, v.map(vec)])); const side = s => Object.fromEntries(Object.entries(JOINTS[s]).map(([k, v]) => [k, vec(v)])); J = { R: side('R'), L: side('L') };
  PIV = { hips: V(0, .93, 0), spine: V(0, 1.0, 0), chest: V(0, 1.2, 0), neck: V(-.012, 1.44, 0), head: V(-.004, 1.53, 0), saya: V(.05, 1.01, -.185) };
  LA = J.R.S.distanceTo(J.R.E); LB = J.R.E.distanceTo(J.R.W); LT = J.R.H.distanceTo(J.R.K); LS = J.R.K.distanceTo(J.R.A);
}
const ax = V(), ay = V(), az = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
function limb(m, o, to, pole) { ax.subVectors(to, o).normalize(); ay.copy(pole).addScaledVector(ax, -pole.dot(ax)).normalize(); az.crossVectors(ax, ay); return m.makeBasis(ax, ay, az).setPosition(o); }
function ik(o, target, l1, l2, pole, outMid, outEnd) { // 余弦定理。届かないときは手前で止める
  t1.subVectors(target, o); let d = t1.length(); const mx = (l1 + l2) * .9985; t1.divideScalar(d || 1); d = Math.min(Math.max(d, .06), mx); outEnd.copy(o).addScaledVector(t1, d);
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); outMid.copy(o).addScaledVector(t1, l1 * c).addScaledVector(t2, l1 * s); }
// 胴のだ円（前後 a・左右 b）。造形の寸法と同じ値。中に m だけ入り込んだ深さと、外へ出る向きを返す
const TY = [.90, 1.0, 1.10, 1.22, 1.32, 1.40, 1.46], TA = [.120, .114, .114, .126, .124, .096, .060], TB = [.170, .156, .152, .174, .176, .140, .070], lerpT = (T, y) => { if (y <= TY[0]) return T[0]; for (let i = 1; i < 7; i++) if (y < TY[i]) return T[i - 1] + (T[i] - T[i - 1]) * (y - TY[i - 1]) / (TY[i] - TY[i - 1]); return T[6]; };
const SHAFT = [[0, -.72, .026], [0, -.45, .026], [0, -.30, .026], [0, -.15, .026], [0, .02, .026], [0, .16, .026]]; // 長柄が胴に触れないか見る所
const lp = V(), TURN = { R: 1.15, L: 1.75 }; function torso(p, CI, HI, B, m, out) {
  let top = true, y; lp.copy(p).applyMatrix4(CI); y = lp.y + PIV.chest.y; if (y < 1.10) { top = false; lp.copy(p).applyMatrix4(HI); y = lp.y + PIV.hips.y; } if (y > 1.48 || y < .80) return 0;
  const a = lerpT(TA, y) + m, b = lerpT(TB, y) + m, r = Math.hypot(lp.x / a, lp.z / b); if (r >= 1) return 0; if (!out) return (1 - r) * a; out.set(lp.x / (a * a) + (r < .15 ? 6 : 0), 0, lp.z / (b * b)).normalize(); const d = (1 - r) / Math.max(1e-3, Math.hypot(out.x / a, out.z / b)); out.transformDirection(top ? B.chest : B.hips); return Math.min(d, .30);
}
const BIG = 1.09; // 頭の大きさ（体に対して）
const poleArm = s => V(-.35, -1, .55 * s), WRIST = { R: V(-.078, -.082, .034), L: V(-.078, -.229, -.034) }, GRIP = { R: -.058, L: -.205 }; // 手の造形は、打刀の柄を握った場所で作ってある
class Ghost {
  constructor(scene, geos, invs, look) {
    this.t = 9; this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.skel = new THREE.Skeleton(this.bones, invs);
    this.m = new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { t: { value: 0 }, a: { value: new THREE.Color(look.ghost[0]) }, b: { value: new THREE.Color(look.ghost[1]) }, s: { value: 0 }, uImp: shared.uImp, uInk: shared.uInk, uDrift: { value: V() } },
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 q;varying float r;uniform vec3 uDrift;uniform float t;void main(){q=position;vec3 objectNormal=normal,transformed=position;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\nvec4 w=modelMatrix*vec4(transformed,1.);w.xyz+=uDrift*t;r=1.-abs(dot(normalize(objectNormal),normalize(cameraPosition-w.xyz)));gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 q;varying float r;uniform float t,s,uImp;uniform vec3 a,b,uInk;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float k=n(q*vec3(7.,26.,7.)+s)*.62+n(q*vec3(19.,60.,19.)-s)*.38;float d=k*.9+.12-t*1.15;if(d<0.)discard;vec3 c=mix(b,a,smoothstep(.0,.09,d));c=mix(c,b,smoothstep(.62,.66,r)*.8);c=mix(c,uInk,uImp);gl_FragColor=vec4(c,.90);\n#include <colorspace_fragment>\n}' });
    this.ms = geos.map(g => { const m = new THREE.SkinnedMesh(g, this.m); m.frustumCulled = false; m.renderOrder = 4; m.bind(this.skel, new THREE.Matrix4()); m.visible = false; scene.add(m); return m; });
  }
  show(v) { for (const m of this.ms) m.visible = v; } off() { this.t = 9; this.show(false); }
  go(f) { f.bones.forEach((b, i) => this.bones[i].matrixWorld.copy(b.matrixWorld)); this.t = 0; this.m.uniforms.s.value = Math.random() * 20; this.m.uniforms.uDrift.value.set(-f.u.uFwd.value.x * .10, .02, -f.u.uFwd.value.z * .10); this.show(true); }
  update(dt) { if (this.t > 1) return; this.t += dt / .46; this.m.uniforms.t.value = Math.floor(this.t * 6 + .5) / 6; if (this.t > 1) this.off(); }
}
// 互いの脚と刀の位置を教え合う（布のめり込みを防ぐため）
export const meet = (a, b) => { for (const [f, o] of [[a, b], [b, a]]) { f.u.uFoe.value = o.u.uOwn.value; f.u.uCap.value[2] = o.u.uCap.value[0]; f.u.uCap.value[3] = o.u.uCap.value[1]; } };
export class Fighter {
  constructor(scene, lookName, back, armName = 'kata') { // back=奥行きだけを先に描く場面 armName=持つ武器
    const W = this.W = ARMS[armName]; this.yc = { R: W.R, L: W.dual ? W.R : W.L }; this.turn = W.pole ? { R: 3.0, L: 3.0 } : TURN; // turn=手が柄のまわりを回れる角度（丸い柄は、どこからでも握れる）
    const look = this.look = LOOKS[lookName], tm = toonMaterials(look); this.u = tm.u;
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.B = Object.fromEntries(BONES.map((n, i) => [n, this.bones[i].matrixWorld]));
    this.elbow = { R: V(), L: V() }; this.wrist = { R: V(), L: V() }; this.knee = { R: V(), L: V() }; this.ankle = { R: V(), L: V() }; this.shoulder = { R: V(), L: V() }; this.reach = { R: 0, L: 0 };
    this.bind(); const inv = this.bones.map(b => b.matrixWorld.clone().invert()); this.skel = new THREE.Skeleton(this.bones, inv);
    this.meshes = ['base', look.wear, look.hair].flatMap(n => [tm.body, tm.line].map((mt, i) => { const m = new THREE.SkinnedMesh(geo(n), mt); m.frustumCulled = false; m.castShadow = !i; m.bind(this.skel, new THREE.Matrix4()); scene.add(m); return m; }));
    if (back) for (const n of ['base', look.wear, look.hair]) { const m = new THREE.SkinnedMesh(geo(n), tm.depth); m.frustumCulled = false; m.bind(this.skel, new THREE.Matrix4()); back.add(m); (this.depths ||= []).push(m); }
    this.ghost = new Ghost(scene, ['base', look.wear, look.hair].map(geo), inv, look);
    this.sword = makeSword(lookName.replace('2', ''), W); scene.add(this.sword); this.sword.matrixAutoUpdate = false; if (W.dual) { this.off = makeSword(lookName.replace('2', ''), W); scene.add(this.off); this.off.matrixAutoUpdate = false; this.tip2 = V(); this.base2 = V(); this.clock = 0; this.past = []; } // off=左手の刃
    this.hands = {}; for (const k of 'RL') { const q = this.hands[k] = new THREE.Mesh(geo('hand' + k), tm.body), l = new THREE.Mesh(geo('hand' + k), tm.line); q.add(l); this.hands[k].castShadow = true; this.hands[k].matrixAutoUpdate = false; scene.add(this.hands[k]); if (back) { const b = new THREE.Mesh(geo('hand' + k), tm.depth); b.matrixAutoUpdate = false; b.matrix = q.matrix; b.frustumCulled = false; back.add(b); (this.depths ||= []).push(b); } }
    this.parts = [...this.meshes, this.sword, ...(this.off ? [this.off] : []), this.hands.R, this.hands.L, ...(this.depths || [])]; this.lag = V(); this.lagV = V(); this.prev = V(); this.tip = V(); this.base = V(); this.headPos = V(); this.chestPos = V(); this.first = true; this.M = new THREE.Matrix4(); this.rootQ = new THREE.Quaternion();
  }
  // 剣士を入れ替えるときの出し入れ。side=左右（割り込みの絵で、どちらかだけを写すための層）
  put(on, side) { if (!on) this.ghost.off(); for (const o of this.parts) { o.visible = on; if (on) o.traverse(q => { q.layers.disable(1); q.layers.disable(2); q.layers.enable(1 + side); }); } this.first = true; this.hit = 0; this.u.uBlood.value = 0; }
  bind() { const B = this.B; for (const k in PIV) if (B[k]) B[k].makeTranslation(PIV[k].x, PIV[k].y, PIV[k].z);
    for (const s of ['R', 'L']) { const q = J[s], g = s === 'R' ? 1 : -1; limb(B['ua' + s], q.S, q.E, poleArm(g)); limb(B['fa' + s], q.E, q.W, poleArm(g)); limb(B['th' + s], q.H, q.K, V(1, 0, .18 * g)); limb(B['sh' + s], q.K, q.A, V(1, 0, .18 * g)); B['ft' + s].makeRotationY(-.16 * g).setPosition(q.A); B['to' + s].makeTranslation(q.A.x + .115, q.A.y - .085, q.A.z); }
    const T = this.tl = TAIL[this.look.hair]; for (let k = 0; k < 3; k++) B['tl' + (k + 1)].makeTranslation(T[k].x, T[k].y, T[k].z); this.tx = [0, 1, 2, 3].map(k => T[k].clone()); this.tv = [0, 1, 2, 3].map(() => V()); this.td = [0, 1, 2].map(k => T[k + 1].clone().sub(T[k])); this.tL = this.td.map(d => d.length()); this.td.forEach(d => d.normalize()); }
  // 束ねた髪と鉢巻の尾：頭の動きに遅れてつき、重さで垂れ、頭・首・背中・地面の上で止まる
  sway(dt, yaw) {
    const B = this.B, H = B.head, X = this.tx, W = this.tv, R = this._tr ||= new THREE.Quaternion(), S = this._ts ||= [V(), V(), V(), V(), V(), V()], [g, d, c, n, e, h] = S, qa = this._tq ||= new THREE.Quaternion(), still = this.first || dt <= 0, steps = still ? 40 : Math.max(1, Math.ceil(dt / .009)), dq = still ? .02 : dt / steps; H.decompose(d, R, e); const Y = this._ty ||= new THREE.Quaternion(); Y.setFromAxisAngle(e.set(0, 1, 0), -yaw * D); // 頭が傾いても、立っているときの垂れ方へ戻ろうとする
    h.copy(this.tl[0]).sub(PIV.head).applyMatrix4(H); if (still) { let o = h; for (let k = 0; k < 3; k++) { X[k].copy(o); W[k].set(0, 0, 0); X[k + 1].copy(this.td[k]).applyQuaternion(R).multiplyScalar(this.tL[k]).add(o); o = X[k + 1]; } W[3].set(0, 0, 0); }
    e.copy(X[0]); const hc = this._th ||= V(), nk = this._tn ||= V(), ch = this._tc ||= V(); hc.set(0, .078, 0).applyMatrix4(H); nk.setFromMatrixPosition(B.neck); ch.setFromMatrixPosition(B.chest); for (let s = 1; s <= steps; s++) { X[0].lerpVectors(e, h, s / steps); for (let k = 1; k < 4; k++) { d.copy(this.td[k - 1]).applyQuaternion(R).multiplyScalar(.30); g.copy(this.td[k - 1]).applyQuaternion(Y); d.addScaledVector(g, .70).normalize(); c.copy(X[k - 1]).addScaledVector(d, this.tL[k - 1]).sub(X[k]).multiplyScalar([0, 120, 82, 58][k]).addScaledVector(W[k], still ? -16 : [0, -9, -6.5, -5][k]); W[k].addScaledVector(c, dq); c.copy(X[k]); X[k].addScaledVector(W[k], dq);
      n.subVectors(X[k], hc); let l = n.length(); if (l < .142) X[k].addScaledVector(n, .142 / (l || 1) - 1); n.subVectors(ch, nk); let u = Math.max(0, Math.min(1, d.subVectors(X[k], nk).dot(n) / n.lengthSq())); n.multiplyScalar(u).add(nk); n.subVectors(X[k], n); l = n.length(); const r = .100 + .082 * u; if (l < r) X[k].addScaledVector(n, r / (l || 1) - 1); if (X[k].y < .030) X[k].y = .030;
      { const up = X[k].y - X[k - 1].y, L = this.tL[k - 1], mx = [0, .10, .22, .42][k] * L; if (up > mx) X[k].y = X[k - 1].y + mx + (up - mx) * .35; } // 跳ねても、棒のように立ち上がらない
      n.subVectors(X[k], X[k - 1]); l = n.length(); X[k].copy(X[k - 1]).addScaledVector(n, this.tL[k - 1] / (l || 1)); W[k].subVectors(X[k], c).multiplyScalar(1 / dq); } }
    for (let k = 0; k < 3; k++) { d.copy(this.td[k]).applyQuaternion(R); n.subVectors(X[k + 1], X[k]).normalize(); qa.setFromUnitVectors(d, n).multiply(R); B['tl' + (k + 1)].makeRotationFromQuaternion(qa).setPosition(X[k]); } }
  wristLimit(s, E, W, yc, blade = this.sword.matrix) { const m = this.hands[s].matrix, a = this._w1 ||= V(), b = this._w2 ||= V(), c = this._w3 ||= V(), n = this._w4 ||= new THREE.Matrix4(); a.subVectors(W, E).normalize(); b.set(0, yc, 0).applyMatrix4(blade).sub(W).normalize(); const an = Math.acos(Math.max(-1, Math.min(1, a.dot(b)))); if (an < 1.05) return; c.crossVectors(b, a).normalize(); n.makeRotationAxis(c, an - 1.05); const e = m.elements, x = W.x, y = W.y, z = W.z; e[12] -= x; e[13] -= y; e[14] -= z; m.premultiply(n); e[12] += x; e[13] += y; e[14] += z; }
  // ひじ：肩と手首を結ぶ軸のまわりで、体に入らず、手首が折れず、自然に下がる場所を選ぶ
  elbowFor(s, sg, S, W, pole, CI, HI, DI, inv, loose, dt, it) {
    const E = this.elbow[s], out = this.wrist[s], T = this._T ||= V(), U = this._U ||= V(), N = this._N ||= V(), C0 = this._C0 ||= V(), q = this._q ||= V(), e = this._e ||= V(), B = this.B; T.subVectors(W, S); let d = T.length(); T.divideScalar(d || 1); d = Math.min(Math.max(d, .13), (LA + LB) * .9985); out.copy(S).addScaledVector(T, d);
    const c = (LA * LA + d * d - LB * LB) / (2 * LA * d), h = LA * Math.sqrt(Math.max(0, 1 - c * c)); C0.copy(S).addScaledVector(T, LA * c); U.copy(pole).addScaledVector(T, -pole.dot(T)); const near = THREE.MathUtils.smoothstep(U.length() / pole.length(), .18, .55); U.normalize(); N.crossVectors(T, U); const yc = this.yc[s], p0 = Math.atan2(WRIST[s].z, WRIST[s].x), back = this._bk ||= V(); back.set(1, 0, 0).transformDirection(B.chest);
    const cost = f => { // f=ひじの回り角。0が自然に下がった向き
      e.copy(C0).addScaledVector(U, h * Math.cos(f)).addScaledVector(N, h * Math.sin(f)); let k = 1.1 * near * (1 - Math.cos(f)); const deep = (x, m) => { const v = torso(x, CI, HI, B, m, null); return v * v * 2600 + v * 26; };
      k += deep(e, .054); k += deep(q.lerpVectors(S, e, .72), .022) * .7; k += deep(q.lerpVectors(e, out, .30), .048); k += deep(q.lerpVectors(e, out, .62), .044); k += deep(q.lerpVectors(e, out, .88), .036) * .6;
      for (const u of [.0, .4, .8]) { q.lerpVectors(e, out, u).applyMatrix4(DI); const r = Math.hypot(q.x - .01, (q.y - .075) * .85, q.z); if (r < .145) k += (.145 - r) * 60; } // 顔をふさがない
      q.subVectors(e, S).normalize(); const bk = -q.dot(back); if (bk > .62) k += (bk - .62) * 7; if (q.y > -.05) k += (q.y + .05) ** 2 * 4.5; // ひじは肩より上げない
      if (loose < .5) { q.copy(e).applyMatrix4(inv); const r = Math.hypot(q.x, q.z), y = q.y - yc; let a = Math.atan2(q.z, q.x) - p0; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); const w = Math.min(1, r / .10), t = Math.atan2(y, r) + .29; k += w * Math.max(0, a - this.turn[s] * .85) ** 2 * 3.2 + (Math.max(0, t - .45) ** 2 + Math.max(0, -t - .92) ** 2) * 2.6; }
      return k; };
    const P = (this.eP ||= { R: V(), L: V() })[s], keep = !this.first && P.lengthSq() > 0, wrap = x => Math.atan2(Math.sin(x), Math.cos(x)); let b = 0, f0 = 0; if (keep) { q.copy(P).transformDirection(B.chest); f0 = Math.atan2(q.dot(N), q.dot(U)); }
    if (it === 0) { let bk = 1e9; for (let i = -13; i <= 14; i++) { const f = i * .2244, k = cost(f) + (keep ? .55 * Math.min(1, Math.abs(wrap(f - f0)) / 1.2) : 0); if (k < bk) { bk = k; b = f; } } bk = cost(b); for (let st = .11; st > .01; st *= .5) for (const f of [b - st, b + st]) { const k = cost(f); if (k < bk) { bk = k; b = f; } } if (keep && dt > 0) { const mx = 13 * dt, df = wrap(b - f0); b = f0 + Math.max(-mx, Math.min(mx, df * Math.min(1, dt * 26))); } } else b = f0;
    e.copy(U).multiplyScalar(Math.cos(b)).addScaledVector(N, Math.sin(b)); E.copy(C0).addScaledVector(e, h); q.set(B.chest.elements[0], B.chest.elements[1], B.chest.elements[2]); P.x = e.dot(q); q.set(B.chest.elements[4], B.chest.elements[5], B.chest.elements[6]); P.y = e.dot(q); q.set(B.chest.elements[8], B.chest.elements[9], B.chest.elements[10]); P.z = e.dot(q); (this.pole ||= { R: V(), L: V() })[s].copy(pole).applyAxisAngle(T, b); // 袖の向きは、腕の回りに合わせる
  }
  // 刀の行列：角度 kp(上下) kt(面の傾き) kw(左右) kr(刃の返し)
  swordMatrix(p, out, rootM) { const m = this._m1 ||= new THREE.Matrix4(), n = this._m2 ||= new THREE.Matrix4(); const a = p[K.kp] * D, c = Math.cos(a), s = Math.sin(a);
    m.makeBasis(ax.set(s, -c, 0), ay.set(c, s, 0), az.set(0, 0, 1)); n.makeRotationY(p[K.kr] * D); m.multiply(n); n.makeRotationX(p[K.kt] * D); m.premultiply(n); n.makeRotationY(-p[K.kw] * D); m.premultiply(n); { const x = p[K.wx], y = p[K.wy], z = p[K.wz], a_ = Math.hypot(x, y, z); if (a_ > 1e-5) m.premultiply(n.makeRotationAxis(ax.set(x / a_, y / a_, z / a_), a_)); } m.setPosition(p[K.kx], p[K.ky], p[K.kz]); return out.multiplyMatrices(rootM, m); }
  // 双剣の左手の刃：右の刃の動きを、体の左右で裏返し、少し遅れて追いかける。先はいつも少し下げて、横から見ても二本に見えるようにする
  second(p, dt, root, CI, HI, inv) {
    const M = this.off.matrix, B = this.B, a = this._s1 ||= new THREE.Matrix4(), b = this._s2 ||= new THREE.Matrix4(), o = V(), q = new THREE.Quaternion(), n = V(1, 1, 1); a.copy(root).invert().multiply(this.sword.matrix).decompose(o, q, n);
    if (this.first || dt < 0) this.past.length = 0; this.clock += Math.max(0, dt); const H = this.past; const now = { t: this.clock, o: o.clone(), q: q.clone() }; if (!H.length || dt > 0) H.unshift(now); else H[0] = now; while (H.length > 2 && H[H.length - 2].t < this.clock - .12) H.pop();
    const at = this.clock - .070, k = Math.max(0, H.findIndex(h => h.t <= at)), A = H[k < 0 ? H.length - 1 : k] || H[0], C = H[Math.max(0, k - 1)], u = C.t > A.t ? Math.min(1, Math.max(0, (at - A.t) / (C.t - A.t))) : 0; o.lerpVectors(A.o, C.o, u); q.slerpQuaternions(A.q, C.q, u);
    o.z = -o.z; q.set(-q.x, -q.y, q.z, q.w); b.compose(o, q, n.set(1, 1, 1)); // 裏返す
    const g = V(0, this.yc.L, 0).applyMatrix4(b); a.makeTranslation(-g.x, -g.y, -g.z); b.premultiply(a); b.premultiply(a.makeRotationZ(-30 * D)); b.premultiply(a.makeTranslation(g.x + .03, g.y - .10, g.z)); M.multiplyMatrices(root, b);
    for (let i = 0; i < 2; i++) { let best = 0; for (const [x, y, m] of [[-.05, this.yc.L - .018, .052], [0, this.W.butt, .030]]) { t1.set(x, y, 0).applyMatrix4(M); const d = torso(t1, CI, HI, B, m, t2); if (d > best) { best = d; t3.copy(t2); } } if (best <= 0) break; const e = M.elements; e[12] += t3.x * best; e[13] += t3.y * best; e[14] += t3.z * best; }
    inv.copy(M).invert();
  }
  // 手を離れた左の刃：回りながら落ちて、舗装の上に寝る
  drop2(dt) {
    const d = this.fell, Q = this._dq ||= new THREE.Quaternion(), F = this._df ||= new THREE.Quaternion(), { len, butt } = this.W; if (!d) return;
    for (let h = Math.min(Math.max(dt, 0), .05); h > 1e-5; h -= .008) { const s = Math.min(h, .008); d.v.y -= 9.6 * s; d.o.addScaledVector(d.v, s); const w = d.w.length(); if (w > 1e-4) d.q.premultiply(Q.setFromAxisAngle(t1.copy(d.w).divideScalar(w), w * s)).normalize();
      const y = t1.set(0, 1, 0).applyQuaternion(d.q), lo = d.o.y + Math.min(y.y * len, y.y * butt); if (lo < .020) { d.o.y += .020 - lo; if (d.v.y < 0) d.v.y *= -.26; d.v.x *= .72; d.v.z *= .72; d.w.multiplyScalar(.70); d.q.premultiply(Q.identity().slerp(F.setFromUnitVectors(y, t2.set(y.x, 0, y.z).normalize()), Math.min(1, s * 14))).normalize(); } }
    this.off.matrix.compose(d.o, d.q, t1.set(1, 1, 1));
  }
  pose(p, dt = 0) {
    const B = this.B, g = k => p[K[k]], root = this._r ||= new THREE.Matrix4(), tm = this._t ||= new THREE.Matrix4();
    root.makeRotationY(-g('ry') * D).setPosition(g('rx'), 0, g('rz'));
    // 体幹：腰→腹→胸→首→頭
    const rot = (m, w, pi, r) => m.makeRotationFromEuler(e1.set(r * D, -w * D, -pi * D, 'YZX'));
    rot(tm, g('hw'), g('hp'), g('hr')).setPosition(g('hx'), g('hy'), g('hz')); B.hips.multiplyMatrices(root, tm);
    const chain = (par, a, b, w, pi, r) => { rot(tm, w, pi, r).setPosition(t3.subVectors(PIV[b], PIV[a])); B[b].multiplyMatrices(B[par], tm); };
    chain('hips', 'hips', 'spine', g('sw') * .45, g('sp') * .5, g('sr') * .5); chain('spine', 'spine', 'chest', g('sw') * .55, g('sp') * .5, g('sr') * .5);
    { const hp = g('hp'), k = hp > 25 ? THREE.MathUtils.smoothstep(hp, 25, 80) * 62 : hp < -25 ? -THREE.MathUtils.smoothstep(-hp, 25, 75) * 40 : 0; chain('hips', 'hips', 'saya', 7 + (hp > 25 ? k * .3 : 0), -k - 2, 0); for (const [x, y, z] of [[-.53, .682, -.222], [-.26, .93, -.205], [.27, 1.08, -.14]]) { const m = B.saya, o = t3.setFromMatrixPosition(m), v = t1.set(x, y, z).sub(PIV.saya).transformDirection(m).multiplyScalar(t2.set(x, y, z).sub(PIV.saya).length()), l = v.length(); if (o.y + v.y < .035) { const e0 = Math.asin(v.y / l), e2 = Math.asin(Math.max(-1, Math.min(1, (.035 - o.y) / l))), a = t2.set(v.z, 0, -v.x).normalize(), q = tm.makeRotationAxis(a, -(e2 - e0)), ox = o.x, oy = o.y, oz = o.z; m.setPosition(0, 0, 0); m.premultiply(q); m.setPosition(ox, oy, oz); } } }
    chain('chest', 'chest', 'neck', g('nw') * .4, g('np') * .45, g('nr') * .4); chain('neck', 'neck', 'head', g('nw') * .6, g('np') * .55, g('nr') * .6); B.head.scale(t1.set(BIG, BIG, BIG));
    if (this.W.pole) { const f = this.W.mir ? 'L' : 'R'; this.yc[f] = this.W[f] - g('gs'); } // 長柄は、前の手の中を滑る
    // 刀と手。柄や手が胴に入りそうなら、刀ごと体の外へ逃がす
    const CI = (this._ci ||= new THREE.Matrix4()).copy(B.chest).invert(), HI = (this._hi ||= new THREE.Matrix4()).copy(B.hips).invert(), DI = (this._di ||= new THREE.Matrix4()).copy(B.head).invert(), free = 1 - g('gl'), freeR = 1 - g('gr');
    this.swordMatrix(p, this.sword.matrix, root); const dual = this.W.dual, phys = dual && (g('jRx') || g('jRy') || g('jRz') || g('jLx')), off = dual ? (phys ? free : 0) : free; if (dual) { const e = this.sword.matrix.elements, r = root.elements, k = .105 * (1 - freeR) * (phys ? 1 - free : 1); e[12] += r[8] * k; e[13] += r[9] * k; e[14] += r[10] * k; } /* 双剣は、右手を右へ開いて握る */ for (let n = 0; n < 2 && freeR < .5; n++) { let best = 0; for (const [x, y, m] of dual ? [[-.05, this.yc.R - .018, .052], [0, this.W.butt, .030]] : free > .5 ? [[-.05, this.yc.R - .018, .052], [0, -.14, .030]] : [[-.05, this.yc.R - .018, .052], [-.05, this.yc.L - .018, .052], [0, this.W.butt - .008, .030], ...(this.W.pole ? SHAFT : [])]) { t1.set(x, y, 0).applyMatrix4(this.sword.matrix); const d = torso(t1, CI, HI, B, m, t2); if (d > best) { best = d; t3.copy(t2); } } if (best <= 0) break; const e = this.sword.matrix.elements; e[12] += t3.x * best; e[13] += t3.y * best; e[14] += t3.z * best; }
    this.sword.matrixWorld.copy(this.sword.matrix); this.hands.L.matrix.copy(this.sword.matrix); const inv = this._inv ||= new THREE.Matrix4(); inv.copy(this.sword.matrix).invert(); const inv2 = this._inv2 ||= new THREE.Matrix4(); if (dual) { if (this.first) this.fell = null; if (off < .5) { this.fell = null; this.second(p, dt, root, CI, HI, inv2); this.hands.L.matrix.copy(this.off.matrix); } else { if (!this.fell) { const H = this.past, o = V(), q = new THREE.Quaternion(); if (this.first) o.set(g('lx'), g('ly'), g('lz')).applyMatrix4(root); else this.off.matrix.decompose(o, q, t1); this.fell = { o, q, v: V(0, .5, 0).addScaledVector(t2.set(root.elements[0], 0, root.elements[2]), -.35), w: V(root.elements[8], 0, root.elements[10]).multiplyScalar(-3.4) }; } this.drop2(dt); inv2.copy(this.off.matrix).invert(); } }
    for (const s of ['R', 'L']) { const two = dual && s === 'L', SM = two ? this.off.matrix : this.sword.matrix, iv = two ? inv2 : inv;
      const sg = s === 'R' ? 1 : -1, sh = this.shoulder[s], W = t4, tgt = this.wrist[s], el = this.elbow[s], yc = this.yc[s], y0 = GRIP[s], r0 = this._r0 ||= V(); r0.copy(WRIST[s]); r0.y -= y0;
      const pl = this._pl ||= V(), hand = this.hands[s].matrix, rq = this._rq ||= new THREE.Quaternion(), rq2 = this._rq2 ||= new THREE.Quaternion(), S0 = this._S0 ||= V(); S0.copy(J[s].S).sub(PIV.chest).applyMatrix4(B.chest); pl.copy(poleArm(sg)).transformDirection(B.chest); rq.identity(); const loose = THREE.MathUtils.smoothstep(s === 'L' ? off : freeR, 0, 1), h_ = s === 'L' ? 'l' : 'q';
      for (let it = 0; it < 4; it++) { // 手首：前腕の向きに合わせて、手が柄のまわりを回り、斜めに傾く
        W.copy(r0).applyQuaternion(rq); W.y += yc; W.applyMatrix4(SM); if (loose > 0) { t1.set(g(h_ + 'x'), g(h_ + 'y'), g(h_ + 'z')).applyMatrix4(root); W.lerp(t1, loose); const d = torso(W, CI, HI, B, .030, t2); if (d > 0) W.addScaledVector(t2, d); }
        sh.copy(S0); t1.subVectors(W, sh); const L = t1.length(); sh.addScaledVector(t1.normalize(), .055 * THREE.MathUtils.smoothstep(L, .25, .56)); this.elbowFor(s, sg, sh, W, pl, CI, HI, DI, iv, loose, it === 0 ? dt : 0, it); if (it === 3) break;
        t3.copy(el).applyMatrix4(iv); t3.y -= yc; const rad = Math.hypot(t3.x, t3.z), wt = THREE.MathUtils.smoothstep(rad, .02, .12), p0 = Math.atan2(r0.z, r0.x); let d = Math.atan2(t3.z, t3.x) - p0; d = Math.atan2(Math.sin(d), Math.cos(d)); d = Math.max(-this.turn[s], Math.min(this.turn[s], d)) * wt;
        const al = Math.atan2(t3.y, rad) - Math.atan2(r0.y, Math.hypot(r0.x, r0.z)), da = Math.max(-1.0, Math.min(.50, al)); rq.setFromAxisAngle(t1.set(0, 1, 0), -d); const ph = p0 + d; rq2.setFromAxisAngle(t1.set(-Math.sin(ph), 0, Math.cos(ph)), da); rq.premultiply(rq2);
      }
      this.reach[s] = W.distanceTo(tgt); hand.makeRotationFromQuaternion(rq); t1.set(0, -y0, 0).applyMatrix4(hand); hand.setPosition(t1.x, t1.y + yc, t1.z); if (two && loose < .5 && this.reach.L > .001) { const e = SM.elements; e[12] += tgt.x - W.x; e[13] += tgt.y - W.y; e[14] += tgt.z - W.z; } /* 腕が届かないぶん、刃を手に合わせる */ hand.premultiply(SM); if (loose < .5) this.wristLimit(s, el, tgt, yc, SM);
      limb(B['ua' + s], sh, el, this.pole[s]); limb(B['fa' + s], el, tgt, this.pole[s]);
    }
    for (const s of ['L', 'R']) { const fr = s === 'L' ? off : freeR; if (fr < .001) continue; const m = this.hands[s].matrix, f = THREE.MathUtils.smoothstep(fr, 0, 1), W = this.wrist[s]; ax.subVectors(W, this.elbow[s]).normalize(); // 離した手は、前腕の先に付ける
      ay.set(0, 1, 0).addScaledVector(ax, -ax.y).normalize(); az.crossVectors(ax, ay); tm.makeBasis(ax, ay, az); t1.copy(WRIST[s]).applyMatrix4(tm); tm.setPosition(W.x - t1.x, W.y - t1.y, W.z - t1.z);
      const a = this._qa ||= new THREE.Quaternion(), b = this._qb ||= new THREE.Quaternion(), e = this._s ||= V(); m.decompose(t1, a, e); tm.decompose(t2, b, e); a.slerp(b, f); m.makeRotationFromQuaternion(a); t1.copy(WRIST[s]).applyMatrix4(m); m.setPosition(W.x - t1.x, W.y - t1.y, W.z - t1.z); }
    // 足：つま先を軸にかかとが上がる
    for (const s of ['R', 'L']) { const sg = s === 'R' ? 1 : -1, fw = g('f' + s + 'w'), fp = g('f' + s + 'p') * D, x = g('f' + s + 'x'), z = g('f' + s + 'z'), y = g('f' + s + 'y');
      tm.makeRotationY(-fw * D); const F = B['ft' + s]; F.makeRotationY(-(fw * D) - 0).multiply((this._m3 ||= new THREE.Matrix4()).makeRotationZ(-fp)); t1.set(.115, 0, 0).applyMatrix4(tm); t4.copy(t1); t2.set(-.115, .085, 0).applyMatrix4(F); const A = this.ankle[s]; A.set(x + t1.x + t2.x, y + t1.y + t2.y, z + t1.z + t2.z);
      const H = t3.copy(J[s].H).sub(PIV.hips).applyMatrix4(B.hips).clone(); this.u.uHip.value[s === 'R' ? 0 : 1].copy(H); const pole = V(1, 0, .22 * sg).transformDirection(B.hips).multiplyScalar(.55).add(t1.set(1, 0, 0).applyMatrix4(tm).multiplyScalar(.6)); pole.y *= .3; { const u = THREE.MathUtils.smoothstep(g('hp'), 40, 76); if (u > 0) pole.lerp(t1.set(.10, -.26, sg).transformDirection(root), u); } // うつ伏せでは、ひざは地面に沿って外へ開く
      { const J = 'j' + s, x = g(J + 'x'), y = g(J + 'y'), z = g(J + 'z'); if (x || y || z) pole.set(x, y, z).transformDirection(root); } // 物理で倒れるときは、ひざの向く方が決まっている
      ik(H, A.clone(), LT, LS, pole, this.knee[s], A); const kd = (this._kd ||= V()).copy(t2); limb(B['th' + s], H, this.knee[s], kd); limb(B['sh' + s], this.knee[s], A, kd); // ひざの向く方を前として、ももとすねの回りをそろえる
      F.setPosition(A); F.multiply(tm.makeRotationY(-.16 * sg));
      const T = B['to' + s], tp = Math.max(fp * THREE.MathUtils.smoothstep(y, 0, .045), fp - 1.05); T.makeRotationY(-fw * D).multiply(this._m3.makeRotationZ(-tp)).setPosition(x + t4.x, y, z + t4.z); } // つま先は地面に残って曲がる
    this.sway(dt, g('ry'));
    // 布の遅れ：腰の動きをばねで追う
    t1.setFromMatrixPosition(B.chest).add(t2.setFromMatrixPosition(B.hips)).multiplyScalar(.5);
    if (this.first || dt <= 0) { this.prev.copy(t1); this.first = false; this.lag.set(0, 0, 0); this.lagV.set(0, 0, 0); }
    else { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; t2.subVectors(t1, this.prev).multiplyScalar(1 / dt); for (let i = 0; i < n; i++) { t3.copy(t2).multiplyScalar(-9).addScaledVector(this.lag, -90).addScaledVector(this.lagV, -11); this.lagV.addScaledVector(t3, h); this.lag.addScaledVector(this.lagV, h); } this.lag.clampLength(0, .16); this.prev.copy(t1); }
    this.u.uLag.value.copy(this.lag);
    if (dual) { this.off.matrixWorld.copy(this.off.matrix); this.tip2.set(0, this.W.len, 0).applyMatrix4(this.off.matrix); this.base2.set(0, .10, 0).applyMatrix4(this.off.matrix); }
    this.tip.set(this.W.tipx || 0, this.W.len, 0).applyMatrix4(this.sword.matrix); this.base.set(0, this.W.pole ? this.W.len - this.W.blade * 1.05 : .10, 0).applyMatrix4(this.sword.matrix); this.headPos.set(.08, .05, 0).applyMatrix4(B.head); this.u.uFwd.value.set(1, 0, 0).transformDirection(B.head); this.u.uRgt.value.set(0, 0, 1).transformDirection(B.head); this.chestPos.setFromMatrixPosition(B.chest);
    { const o = this.u.uOwn.value, c = this.u.uCap.value; o[0].setFromMatrixPosition(B.hips); o[1].copy(this.chestPos); o[2].set(0, .10, 0).applyMatrix4(B.head); [['R', 3, 9], ['L', 6, 12]].forEach(([s, i, j]) => { o[i].copy(this.knee[s]); o[i + 1].copy(this.ankle[s]); o[i + 2].set(.045, .025, 0).applyMatrix4(B['to' + s]); o[j].copy(this.shoulder[s]); o[j + 1].copy(this.elbow[s]); o[j + 2].copy(this.wrist[s]); });
      c[0].copy(this.base); if (this.W.pole) c[0].set(0, this.W.butt, 0).applyMatrix4(this.sword.matrix); c[1].copy(this.tip); } // 武器の線
  }
}
