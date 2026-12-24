// 人物の塗り（TSL）。使い方は toon.js
import { Fn, If, abs, add, atan, clamp, cross, distance, dot, exp, float, floor, fract, fwidth, length, max, min, mix, mul, normalize, pow, reflect, select, sign, sin, smoothstep, sqrt, step, sub, vec2, vec3, vec4 } from 'three/tsl';
export default (U, W = {}) => {
const { uPal, uShd, uKey, uHaze, uHaze2, uIris, uBrow, uShine, uLine, uFog, uCut, uFwd, uRgt, uBlood, uImp, uPat, uHN, uFem, uStr, uInk, uMon, uHT, uHA, uDep, uScr, uCam } = U;
const { vN, vW, vBind, vBN, vAO, vMat, vZ, AT, EYE, VIEW, RICH, CAST, LAMP } = W;
const h31 = /*@__PURE__*/ Fn( ( [ q ] ) => {
	const p = fract( q.mul( .1031 ) ).toVar();
	p.addAssign( dot( p, p.zyx.add( 31.32 ) ) );
	return fract( p.x.add( p.y ).mul( p.z ) );

}, { q: 'vec3', return: 'float' } );

const n3 = /*@__PURE__*/ Fn( ( [ p ] ) => {
	const i = floor( p ), g = fract( p ), f = g.mul( g ).mul( sub( 3., mul( 2., g ) ) );
	return mix( mix( mix( h31( i ), h31( i.add( vec3( 1., 0., 0. ) ) ), f.x ), mix( h31( i.add( vec3( 0., 1., 0. ) ) ), h31( i.add( vec3( 1., 1., 0. ) ) ), f.x ), f.y ), mix( mix( h31( i.add( vec3( 0., 0., 1. ) ) ), h31( i.add( vec3( 1., 0., 1. ) ) ), f.x ), mix( h31( i.add( vec3( 0., 1., 1. ) ) ), h31( i.add( vec3( 1., 1., 1. ) ) ), f.x ), f.y ), f.z );

}, { p: 'vec3', return: 'float' } );

const zAt = /*@__PURE__*/ Fn( ( [ p ] ) => {
	const d = uDep.sample( p ).level( 0. ).r;
	return uCam.x.mul( uCam.y ).div( max( uCam.y.sub( d.mul( uCam.y.sub( uCam.x ) ) ), 1e-6 ) );

} );

const over = /*@__PURE__*/ Fn( ( [ p, z, a, b ] ) => {
	const d = z.sub( zAt( p ) );
	return step( a, d ).mul( step( d, b ) );

} );

const aa = /*@__PURE__*/ Fn( ( [ v ] ) => {
	const w = max( fwidth( v ), 1e-5 );
	return clamp( sub( .5, v.div( w ) ), 0., 1. );

}, { v: 'float', return: 'float' } );

const scr = /*@__PURE__*/ Fn( ( [ d ] ) => {
	const q = VIEW.mul( vec4( d, 0. ) );
	return vec2( q.x, q.y.negate() );

} );

const air = /*@__PURE__*/ Fn( ( [ c ] ) => {
	const dd = distance( EYE, vW ).mul( uFog.w );
	return mix( mix( uFog.xyz, c, exp( dd.negate().mul( dd ) ) ), uInk, uImp );

} );

const line = /*@__PURE__*/ Fn( () => {
	const sh = uShd.element( vMat );
	const c = mix( uLine, sh.mul( .42 ), select( vMat.equal( 0 ), .55, .35 ) ).toVar();
	const nv = dot( normalize( vN ), normalize( EYE.sub( vW ) ) );
	If( vMat.greaterThan( 0 ).and( vMat.notEqual( 4 ) ), () => {
		c.assign( mix( c, sh, max( sub( 1., smoothstep( - .50, - .30, nv ) ), smoothstep( .08, .22, nv ) ) ) );
	} );
	return vec4( air( c ), 1. );

} );

const crest = /*@__PURE__*/ Fn( ( [ q ] ) => {
	const r = length( q ), m = float( 0. ).toVar();
	If( uPat.lessThan( .5 ), () => {
		const v = q.y.sub( abs( q.x ).mul( .80 ) );
		m.assign( max( aa( abs( v.sub( .34 ) ).sub( .13 ) ), aa( abs( v.add( .16 ) ).sub( .11 ) ).mul( step( abs( q.x ), .82 ) ) ).mul( step( abs( q.x ), 1.10 ) ) );
		m.assign( max( m, aa( abs( q.x ).mul( 1.5 ).add( abs( q.y.add( .62 ) ) ).sub( .24 ) ) ) );
	} ).ElseIf( uPat.lessThan( 1.5 ), () => {
		m.assign( max( aa( abs( r.sub( .80 ) ).sub( .085 ) ), aa( min( abs( q.x ), abs( q.y ) ).sub( .045 ) ).mul( aa( r.sub( 1.12 ) ) ).mul( sub( 1., aa( r.sub( .30 ) ) ) ) ) );
		m.assign( max( m, aa( abs( q.x ).add( abs( q.y ) ).sub( .20 ) ) ) );
	} ).ElseIf( uPat.lessThan( 2.5 ), () => {
		const a = abs( q );
		const h = max( a.x.mul( .866 ).add( a.y.mul( .5 ) ), a.y );
		m.assign( max( aa( abs( h.sub( .88 ) ).sub( .080 ) ), aa( max( a.x.mul( .866 ).add( q.y.mul( .5 ) ), q.y.negate() ).sub( .34 ) ) ) );
	} ).Else( () => {
		m.assign( aa( r.sub( .88 ) ).mul( sub( 1., aa( length( q.sub( vec2( .34, .20 ) ) ).sub( .72 ) ) ) ) );
		const p = abs( q.sub( vec2( .36, .22 ) ) ).toVar();
		m.assign( max( m, aa( p.x.mul( .5 ).add( p.y.mul( .5 ) ).add( mul( 2.2, sqrt( p.x.mul( p.y ) ) ) ).sub( .17 ) ) ) );
	} );
	return m;

} );

const shoe = /*@__PURE__*/ Fn( ( [ c0, s ] ) => {
	const c = c0.toVar();
	const sg = select( vBind.z.lessThan( 0. ), - 1., 1. ), cy = float( .98723 ), sy = mul( .15932, sg );
	const q = vec2( vBind.x.add( .015 ), vBind.z.sub( mul( .155, sg ) ) ), f = vec2( q.x.mul( cy ).add( q.y.mul( sy ) ), q.x.negate().mul( sy ).add( q.y.mul( cy ) ) );
	const ft = step( vBind.y, .30 ), up = smoothstep( .15, .35, vBN.y.add( vBN.x.mul( .35 ) ) );
	If( uPat.lessThan( .5 ).or( uPat.greaterThan( 1.5 ).and( uPat.lessThan( 2.5 ) ) ), () => {
		const w = mix( uShd.element( 9 ), uPal.element( 9 ), s ), w1 = mix( uShd.element( 1 ), uPal.element( 1 ), s ), w2 = mix( uShd.element( 15 ), uPal.element( 15 ), s ), w3 = mix( uShd.element( 14 ), uPal.element( 14 ), s ), w4 = mix( uShd.element( 10 ), uPal.element( 10 ), s );
		c.assign( mix( c, select( uPat.lessThan( .5 ), w, w1 ), aa( f.x.mul( - 1. ).add( .118 ) ).mul( 0. ).add( aa( sub( .118, f.x ) ).mul( step( vBind.y, .075 ) ) ) ) );
		const lx = f.x.mul( .80 ).sub( vBind.y.mul( .60 ) );
		c.assign( mix( c, w2, aa( abs( fract( lx.mul( 62. ) ).sub( .5 ) ).sub( .17 ) ).mul( aa( abs( f.y ).sub( .021 ) ) ).mul( aa( abs( f.x.sub( .050 ) ).sub( .042 ) ) ).mul( up ).mul( step( vBind.y, .115 ) ) ) );
		c.assign( mix( c, select( uPat.lessThan( .5 ), w3, w4 ), aa( abs( vBind.y.sub( .052 ).sub( f.x.mul( .32 ) ) ).sub( .0075 ) ).mul( step( .026, abs( f.y ) ) ).mul( aa( abs( f.x.sub( .02 ) ).sub( .052 ) ) ) ) );
	} ).Else( () => {
		c.assign( mix( c, mix( uShd.element( 10 ), uPal.element( 10 ), s ), aa( abs( vBind.y.sub( .062 ).sub( f.x.mul( .20 ) ) ).sub( .0045 ) ).mul( step( .020, abs( f.y ) ) ).mul( ft ).mul( .9 ) ) );
	} );
	return c;

} );

const hairs = /*@__PURE__*/ Fn( ( [ c0, s, lit, shd ] ) => {
	const c = c0.toVar();
	const z = vBind.z, an = atan( z, vBind.x.add( .01 ) ), band = vBind.y.sub( vBind.x.mul( .10 ) ).sub( 1.6920 ).sub( mul( .0075, sin( an.mul( 13. ) ) ) );
	const hl = aa( abs( band.add( .004 ) ).sub( .0062 ).sub( mul( .0022, sin( an.mul( 29. ) ) ) ) ).mul( step( vBind.y, 1.73 ) ).mul( step( - .115, vBind.x ) );
	const tail = select( vBind.x.lessThan( - .150 ), aa( abs( sin( vBind.y.mul( 22. ).add( z.mul( 30. ) ) ) ).sub( .10 ) ).mul( smoothstep( .35, .6, s ) ), 0. );
	c.assign( mix( c, uShine, hl.mul( .85 ).mul( max( s, .35 ) ).add( tail.mul( .55 ) ) ) );
	If( vBind.x.greaterThan( - .130 ).and( vBind.y.greaterThan( 1.50 ) ), () => {
		const HC = vec3( - .004, 1.608, 0. ), p = vBind.sub( HC ).div( 1.07 ).add( HC ).toVar(), U = vec3( uHA.y, uHA.x.negate(), 0. ), Q = cross( uHA, U ), q = p.sub( uHT );
		const a = atan( dot( q, Q ), dot( q, U ) ), r = length( q ), u = a.add( mul( .10, sin( r.mul( 40. ).add( a.mul( 3. ) ) ) ) ).mul( uHN ).div( 6.28318 ).mul( 2. ), id = floor( u ), h1 = h31( vec3( id, 3., uPat.add( 1. ) ) ), h2 = h31( vec3( id, 7., uPat.add( 2. ) ) ), fw = max( fwidth( u ), 1e-4 ), r0 = add( .028, mul( .05, h1 ) ), r1 = r0.add( .035 ).add( mul( .075, h2 ) ), wd = mul( .17, smoothstep( r0, r0.add( .02 ), r ) ).mul( sub( 1., smoothstep( r1.sub( .045 ), r1, r ) ) ).mul( add( .5, mul( .7, h2 ) ) ), ln = clamp( add( .5, wd.sub( abs( fract( u ).sub( .5 ) ) ).div( fw ) ), 0., 1. ).mul( step( .02, wd ) ).mul( sub( 1., smoothstep( .5, 1.2, fw ) ) );
		c.assign( mix( c, select( h1.greaterThan( .52 ), mix( lit, uShine, .42 ).mul( mix( .62, 1., s ) ), shd.mul( .55 ) ), ln.mul( select( h1.greaterThan( .52 ), .75, .85 ) ) ) );
	} );
	If( uStr.greaterThan( .5 ).and( vBind.x.lessThan( - .080 ).or( abs( z ).greaterThan( .080 ) ) ).and( vBind.y.lessThan( 1.60 ) ), () => {
		const u = select( uPat.greaterThan( 2.5 ).and( uPat.lessThan( 3.5 ) ), atan( z, vBind.x.negate().sub( .02 ) ).mul( 15. ), z.mul( 150. ) ).add( mul( .9, sin( vBind.y.mul( 8. ).add( z.mul( 22. ) ) ) ) ), id = floor( u ), h1 = h31( vec3( id, 5., uPat ) ), h2 = h31( vec3( id, floor( vBind.y.mul( 4. ).add( h1.mul( 3. ) ) ), uPat ) ), fw = max( fwidth( u ), 1e-4 ), wd = add( .05, mul( .16, h2 ).mul( add( .5, mul( .5, sin( vBind.y.mul( 13. ).add( h1.mul( 20. ) ) ) ) ) ) ), ln = clamp( add( .5, wd.sub( abs( fract( u ).sub( .5 ) ) ).div( fw ) ), 0., 1. ).mul( sub( 1., smoothstep( .5, 1.2, fw ) ) );
		c.assign( mix( c, select( h1.greaterThan( .55 ), mix( lit, uShine, .5 ).mul( mix( .62, 1., s ) ), shd.mul( .62 ) ), ln.mul( .7 ) ) );
	} );
	return c;

} );

const face = /*@__PURE__*/ Fn( ( [ c0, shd ] ) => {
	const c = c0.toVar(), HC = vec3( - .004, 1.608, 0. ), p = vBind.sub( HC ).div( 1.07 ).add( HC ).toVar();
	const az = abs( p.z ), sg = sign( p.z );
	const e = az.sub( .0362 ).div( .0212 ), ay = p.y.sub( 1.5735 ).sub( az.sub( .0362 ).mul( .17 ) ), ae = abs( e ), fm = uFem, aq = min( ae, 1. );
	const up = add( .0140, mul( .0014, fm ) ).mul( sub( 1., pow( aq, 2.6 ) ) ).mul( select( e.lessThan( 0. ), .90, 1. ) ), lo = float( - .0086 ).mul( sub( 1., pow( aq, 2.2 ) ) );
	const inside = min( aa( ay.sub( up ) ), aa( lo.sub( ay ) ) ).mul( step( ae, 1. ) );
	const ey = mix( vec3( 1. ), vec3( .80, .80, .90 ), smoothstep( .0045, .0065, ay ) ).toVar();
	const ip = vec2( az.sub( .0335 ), ay.sub( .0008 ) );
	const ir = length( ip.div( vec2( .0098, .0132 ) ) );
	const ic = mix( uIris.element( 1 ), uIris.element( 0 ), smoothstep( - .0080, .0060, ay ) ).toVar();
	ic.assign( mix( ic, uIris.element( 0 ).mul( .45 ), sub( 1., aa( ir.sub( .83 ) ) ) ) );
	ic.assign( mix( ic, vec3( .03, .01, .03 ), aa( length( ip.div( vec2( .0036, .0056 ) ) ).sub( 1. ) ) ) );
	ic.assign( mix( ic, mix( uIris.element( 1 ), vec3( 1. ), .35 ), aa( length( ip.sub( vec2( 0., - .0072 ) ).div( vec2( .0056, .0026 ) ) ).sub( 1. ) ).mul( .8 ) ) );
	ey.assign( mix( ey, ic, aa( ir.sub( 1. ) ) ) );
	const hp = vec2( ip.x.mul( sg ).add( .0035 ), ip.y.sub( .0052 ) );
	ey.assign( mix( ey, vec3( 1. ), aa( length( hp.div( vec2( .0029, .0036 ) ) ).sub( 1. ) ) ) );
	c.assign( mix( c, ey, inside ) );
	const w = add( .0024, mul( .0028, smoothstep( - .8, .9, e ) ) ).mul( add( 1., mul( .22, fm ) ) );
	const lash = min( aa( ay.sub( up ).sub( w ) ), aa( up.sub( .0007 ).sub( ay ) ) ).mul( step( ae, 1.0 ) );
	const wing = min( aa( abs( ay.sub( add( .0010, e.sub( 1. ).mul( .0050 ) ) ) ).sub( mul( .0024, sub( 1., e.sub( .86 ).div( add( .42, mul( .16, fm ) ) ) ) ) ) ), 1. ).mul( step( .86, e ) ).mul( step( e, add( 1.26, mul( .16, fm ) ) ) ).toVar();
	wing.assign( max( wing, fm.mul( aa( abs( ay.sub( add( .0030, e.sub( .80 ).mul( .0190 ) ) ) ).sub( mul( .0013, sub( 1., e.sub( .80 ).div( .34 ) ) ) ) ) ).mul( step( .80, e ) ).mul( step( e, 1.14 ) ) ) );
	c.assign( mix( c, uLine, max( lash, wing ) ) );
	const low = aa( abs( ay.sub( lo ) ).sub( .00055 ) ).mul( step( .05, e ) ).mul( step( e, .95 ) );
	c.assign( mix( c, uShd.element( 0 ).mul( .55 ), low ) );
	const cr = aa( abs( ay.sub( up ).sub( .0074 ) ).sub( .00050 ) ).mul( step( - .55, e ) ).mul( step( e, .85 ) );
	c.assign( mix( c, uShd.element( 0 ).mul( .72 ), cr ) );
	const bx = az.sub( .0360 ).div( .0245 ), bc = add( 1.6030, az.sub( .036 ).mul( .34 ) ).sub( mul( .0030, bx ).mul( bx ).mul( step( 0., bx ) ) ), bt = mul( .0040, sub( 1., mul( .75, smoothstep( - .1, 1., bx ) ) ) ).mul( sub( 1., mul( .38, fm ) ) );
	c.assign( mix( c, uBrow, aa( abs( p.y.sub( bc ) ).sub( bt ) ).mul( step( abs( bx ), 1. ) ).mul( step( 1e-6, bt ) ) ) );
	const my = sub( 1.5190, p.z.mul( p.z ).mul( 3.2 ) ), mw = sub( .0145, mul( .0040, fm ) ), mq = abs( p.z ).div( mw );
	c.assign( mix( c, mix( uShd.element( 0 ).mul( .42 ), vec3( .70, .24, .32 ), fm.mul( .75 ) ), aa( abs( p.y.sub( my ) ).sub( add( .00085, mul( .0005, fm ) ).mul( sub( 1., mq.mul( mq ).mul( .7 ) ) ) ) ).mul( step( abs( p.z ), mw ) ).mul( step( .058, p.x ) ) ) );
	c.assign( mix( c, shd, aa( length( vec2( p.z.mul( 1.1 ), p.y.sub( 1.5105 ).mul( 2.1 ) ) ).sub( .0060 ) ).mul( step( .055, p.x ) ).mul( .55 ) ) );
	c.assign( mix( c, uShd.element( 0 ).mul( .80 ), aa( max( abs( p.z ).sub( .0050 ), abs( p.y.sub( 1.5402 ).add( abs( p.z ).mul( .25 ) ) ).sub( .0011 ) ) ).mul( step( .09, p.x ) ) ) );
	return c;

} );

const body = /*@__PURE__*/ Fn( () => {
	const V = normalize( EYE.sub( vW ) ), N0 = normalize( vN ), N = N0.mul( select( dot( N0, V ).lessThan( - .06 ), - 1., 1. ) ), lit = uPal.element( vMat ), shd = uShd.element( vMat );
	const skin = vMat.equal( 0 ), head = skin.and( vBind.y.greaterThan( 1.45 ) ), hair = vMat.equal( 4 );
	const kh = normalize( uKey.mul( vec3( 1., .62, 1. ) ).add( uFwd.mul( .85 ) ) ), K = select( head, kh, uKey );
	const t = dot( N, K ).mul( .5 ).add( .5 ).add( vAO.sub( 1. ).mul( select( skin, .18, .46 ) ) ).toVar(), fc = float( 0. ).toVar();
	If( skin.and( vBind.y.greaterThan( 1.47 ) ), () => {
		const HC = vec3( - .004, 1.608, 0. ), h = vBind.sub( HC ).div( 1.07 ).add( HC );
		fc.assign( smoothstep( - .004, .004, h.y.sub( add( 1.4965, sub( .064, h.x ).mul( .64 ) ) ) ) );
		const a = normalize( vec2( h.x.add( .034 ).add( mul( .010, smoothstep( .030, .055, abs( h.z ) ) ).mul( sub( 1., smoothstep( 1.540, 1.585, h.y ) ) ) ), h.z.mul( 1.05 ) ) );
		const kf = normalize( vec3( uKey.x, 0., uKey.z ).add( uFwd.mul( .62 ) ) );
		t.assign( mix( t, dot( normalize( uFwd.mul( a.x ).add( uRgt.mul( a.y ) ) ), kf ).mul( .5 ).add( .5 ).add( vAO.sub( 1. ).mul( .10 ) ).sub( .075 ), fc ) );
	} );
	const s = smoothstep( - .012, .012, t.sub( .555 ) ).toVar(), px = uScr.z.div( max( vZ, .05 ) );
	If( uScr.w.greaterThan( .5 ), () => {
		const l = normalize( scr( uKey ) ).mul( uScr.xy ).mul( px ).mul( select( head, .0125, select( hair, .012, .034 ) ) );
		const a = select( head, mix( .030, .0185, fc ), select( hair, .02, .030 ) ), b = select( head, .16, .42 );
		const k = max( max( over( AT.add( l.mul( .34 ) ), vZ, a, b ), over( AT.add( l.mul( .66 ) ), vZ, a, b ) ), over( AT.add( l.mul( .92 ) ), vZ, a, b ).add( over( AT.add( l.mul( 1.04 ) ), vZ, a, b ) ).mul( .5 ) );
		s.mulAssign( sub( 1., k ) );
	} );
	if ( RICH ) If( uScr.w.greaterThan( .5 ), () => { s.mulAssign( sub( 1., CAST( vW, N0 ).mul( select( head, .0, 1. ) ) ) ); } ); // 街灯の影：腕や武器の影が、体や相手に落ちる
	const c = mix( shd, lit, s ).toVar();
	const deep = sub( 1., smoothstep( .22, .26, vAO.add( t.sub( .4 ).mul( .25 ) ) ) );
	If( vMat.greaterThan( 0 ).and( vMat.notEqual( 4 ) ).and( vMat.notEqual( 14 ) ), () => {
		c.assign( mix( c, shd.mul( .66 ), deep.mul( .85 ) ) );
	} );
	const back = vMat.equal( 11 );
	If( back, () => {
		c.mulAssign( .92 );
	} );
	If( vMat.equal( 1 ).and( vBind.x.lessThan( - .03 ) ).and( vBind.y.greaterThan( 1.13 ) ).and( uPat.lessThan( 3.5 ) ), () => {
		c.assign( mix( c, uMon.mul( mix( .66, 1., s ) ), crest( vec2( vBind.z, vBind.y.sub( select( uPat.lessThan( .5 ).or( uPat.greaterThan( 2.5 ) ), 1.285, 1.255 ) ) ).div( .066 ) ) ) );
	} );
	If( vMat.equal( 8 ), () => {
		c.assign( shoe( c, s ) );
	} );
	If( vMat.equal( 6 ).and( uPat.greaterThan( 2.5 ) ).and( uPat.lessThan( 3.5 ) ).and( vBind.x.greaterThan( 0. ) ), () => {
		const b = aa( abs( vBind.z ).sub( .0011 ) ).mul( step( vBind.y, 1.40 ) );
		c.assign( mix( c, shd.mul( .80 ), b ) );
		c.assign( mix( c, uPal.element( 14 ), aa( length( vec2( vBind.z, fract( vBind.y.mul( 17. ) ).sub( .5 ).div( 17. ) ) ).sub( .0042 ) ).mul( step( vBind.y, 1.39 ) ) ) );
	} );
	If( vMat.equal( 9 ).and( vBind.y.greaterThan( .004 ) ), () => {
		c.assign( mix( c, shd.mul( .8 ), aa( abs( vBind.y.sub( .012 ) ).sub( .0016 ) ) ) );
	} );
	If( vMat.equal( 12 ).and( uPat.greaterThan( .5 ) ).and( uPat.lessThan( 1.5 ) ).and( vBind.x.greaterThan( 0. ) ), () => {
		c.assign( mix( c, vec3( 1. ), aa( abs( vBind.z.mul( .5 ).add( vBind.y ).sub( 1.685 ) ).sub( .0055 ) ).mul( .75 ) ) );
	} );
	If( hair, () => {
		c.assign( hairs( c, s, lit, shd ) );
	} );
	If( vMat.equal( 5 ), () => {
		const R = reflect( V.negate(), N );
		c.assign( mix( c, vec3( 1. ), smoothstep( .46, .52, R.y ).mul( .75 ) ) );
		c.assign( mix( c, shd.mul( .6 ), sub( 1., smoothstep( - .18, - .10, R.y ) ).mul( .8 ) ) );
	} );
	If( skin.and( vBind.y.greaterThan( 1.47 ) ).and( vBind.x.greaterThan( .03 ) ), () => {
		c.assign( face( c, shd ) );
	} );
	If( uBlood.greaterThan( 0. ).and( vMat.greaterThan( 0 ) ).and( vMat.lessThan( 4 ) ), () => {
		const bq = vec2( vBind.y.sub( uCut.y ), vBind.z.sub( uCut.z ) );
		const d = select( abs( uCut.x ).add( abs( uCut.w ) ).lessThan( .01 ), length( bq ).sub( .006 ), dot( bq, vec2( uCut.w, uCut.x ) ) ), e = n3( vBind.mul( 46. ) ).sub( .5 ).mul( .03 ), k = aa( abs( d.add( e.mul( .6 ) ) ).sub( .004 ).sub( mul( .034, uBlood ).mul( add( .4, n3( vBind.mul( vec3( 9., 5., 30. ) ) ) ) ) ) ).mul( step( - .01, vBind.x ) );
		c.assign( mix( c, mix( vec3( .30, .01, .05 ), vec3( .62, .04, .08 ), s ), k ) );
	} );
	const n2 = scr( N );
	const sx = n2.x, side = smoothstep( .16, .42, abs( sx ) ), rim = float( 0. ).toVar();
	const neon = mix( uHaze, uHaze2, step( 0., sx ) );
	If( uScr.w.greaterThan( .5 ), () => {
		const o = n2.div( max( length( n2 ), 1e-3 ) ).mul( uScr.xy ).mul( max( px.mul( select( hair, .0064, select( skin, .0060, .0092 ) ) ), 1.5 ) );
		rim.assign( step( .10, zAt( AT.add( o.mul( .78 ) ) ).sub( vZ ) ).add( step( .10, zAt( AT.add( o ) ).sub( vZ ) ) ).add( step( .10, zAt( AT.add( o.mul( 1.22 ) ) ).sub( vZ ) ) ).div( 3. ) );
	} ).Else( () => {
		rim.assign( smoothstep( .62, .65, sub( 1., max( dot( N, V ), 0. ) ) ) );
	} );
	If( vMat.equal( 14 ).or( back ), () => {
		rim.assign( 0. );
	} );
	c.assign( mix( c, mix( lit, neon, .80 ).add( .05 ), rim.mul( side ).mul( select( skin, .55, .78 ) ) ) );
	if ( RICH ) c.addAssign( lit.mul( LAMP( vW, N, { cel: 1 } ) ).mul( .85 ) ); // 技の光
	return vec4( air( c ), 1. );

} );


return { h31, n3, zAt, over, aa, scr, air, line, crest, shoe, hairs, face, body };
};
