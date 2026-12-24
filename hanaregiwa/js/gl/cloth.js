// 関節の形を保つ・布のめり込みを防ぐ計算（TSL）。使い方は toon.js
import { Fn, If, Loop, abs, clamp, cos, cross, distance, dot, length, max, mix, normalize, select, sin, smoothstep, sqrt, step, sub, vec3, vec4, int } from 'three/tsl';
export default (U, W = {}) => {
const { uJ, uCap, uHip, uLegR, uTw, uB, uFat } = U; // uB=作ったときの姿勢の、右の 肩・ひじ・手首・もものつけ根・ひざ uFat=体の太さの割合（もも・すね・胴・腕。0=自分 1=相手）

const twist = /*@__PURE__*/ Fn( ( [ i, p, v, k ] ) => {
	const r = i.greaterThan( 6.5 ), f = abs( i.sub( 6. ) ).lessThan( .5 ).or( i.greaterThan( 7.5 ) );
	const g = vec3( 1., 1., select( r, 1., - 1. ) ), bE = uB.element( 1 ), o = select( f, bE, uB.element( 0 ) ).mul( g ), e = select( f, uB.element( 2 ), bE ).mul( g ).sub( o );
	const l = length( e ), t = dot( p.sub( o ), e ).div( l.mul( l ) ), w0 = select( r, select( f, uTw.y, uTw.x ), select( f, uTw.w, uTw.z ) ), w = w0.mul( select( f, smoothstep( .10, .95, t ), smoothstep( .02, .90, t ).sub( 1. ) ) ).toVar(), c = cos( w ), s = sin( w );
	const a = e.div( l ), d = v.sub( o.mul( k ) ), q = d.mul( c ).add( cross( a, d ).mul( s ) ).add( a.mul( dot( a, d ).mul( sub( 1., c ) ) ) ).add( o.mul( k ) );
	return select( i.lessThan( 4.5 ).or( i.greaterThan( 8.5 ) ), v, q );

}, { i: 'float', p: 'vec3', v: 'vec3', k: 'float', return: 'vec3' } );

const bw = /*@__PURE__*/ Fn( ( [ I, S, i ] ) => {
	return dot( step( abs( I.sub( vec4( i ) ) ), vec4( .5 ) ), S );

}, { I: 'vec4', S: 'vec4', i: 'float', return: 'float' } );

const rnd = /*@__PURE__*/ Fn( ( [ p, q, J, O, w, k ] ) => {
	const d = p.sub( J );
	const l = max( length( d ), 1e-4 );
	return select( w.lessThan( .02 ), p, J.add( d.mul( mix( 1., clamp( distance( q, O ).div( l ), 1., 2.1 ), k.mul( smoothstep( 0., .17, w ) ) ) ) ) );

}, { p: 'vec3', q: 'vec3', J: 'vec3', O: 'vec3', w: 'float', k: 'float', return: 'vec3' } );

const joints = /*@__PURE__*/ Fn( ( [ p0, q, I, S ] ) => {
	const p = p0.toVar(), m = vec3( 1., 1., - 1. ), bS = uB.element( 0 ), bE = uB.element( 1 ), bH = uB.element( 3 ), bK = uB.element( 4 );
	const c = bw( I, S, 1. ).mul( .5 ), t = bw( I, S, 2. ).add( c ), h = bw( I, S, 0. ).add( c ), aR = bw( I, S, 7. ), aL = bw( I, S, 5. ), tR = bw( I, S, 12. ), tL = bw( I, S, 9. );
	p.assign( rnd( p, q, uJ.element( 10 ), bE, aR.mul( bw( I, S, 8. ) ), 1. ) );
	p.assign( rnd( p, q, uJ.element( 13 ), bE.mul( m ), aL.mul( bw( I, S, 6. ) ), 1. ) );
	p.assign( rnd( p, q, uJ.element( 3 ), bK, tR.mul( bw( I, S, 13. ) ), 1. ) );
	p.assign( rnd( p, q, uJ.element( 6 ), bK.mul( m ), tL.mul( bw( I, S, 10. ) ), 1. ) );
	p.assign( rnd( p, q, uJ.element( 9 ), bS, aR.mul( t ), .72 ) );
	p.assign( rnd( p, q, uJ.element( 12 ), bS.mul( m ), aL.mul( t ), .72 ) );
	p.assign( rnd( p, q, uHip.element( 0 ), bH, tR.mul( h ), .60 ) );
	p.assign( rnd( p, q, uHip.element( 1 ), bH.mul( m ), tL.mul( h ), .60 ) );
	return p;

}, { p0: 'vec3', q: 'vec3', I: 'vec4', S: 'vec4', return: 'vec3' } );

const sg = /*@__PURE__*/ Fn( ( [ n, p, a, b, r, s ] ) => {
	const e = b.sub( a );
	const l = max( dot( e, e ), 1e-6 ), t = clamp( dot( p.sub( a ), e ).div( l ), 0., 1. );
	const c = a.add( e.mul( t ) );
	const d = distance( p, c ).sub( mix( r, s, t ) );
	return select( d.lessThan( n.w ), vec4( c, d ), n );

}, { n: 'vec4', p: 'vec3', a: 'vec3', b: 'vec3', r: 'float', s: 'float', return: 'vec4' } );

const near = /*@__PURE__*/ Fn( ( [ w, o ] ) => {
	const n = vec4( 0., 0., 0., 9. ).toVar(), F = uFat.element( select( o.lessThan( 15 ), int( 0 ), int( 1 ) ) );
	const h = uJ.element( o ), c = uJ.element( o.add( 1 ) ), k = uJ.element( o.add( 3 ) ).toVar(), a = uJ.element( o.add( 4 ) ), k2 = uJ.element( o.add( 6 ) ), a2 = uJ.element( o.add( 7 ) ), e = uJ.element( o.add( 10 ) ), e2 = uJ.element( o.add( 13 ) );
	n.assign( sg( n, w, h, k, F.x.mul( .115 ), F.y.mul( .075 ) ) );
	n.assign( sg( n, w, k, a, F.y.mul( .070 ), F.y.mul( .050 ) ) );
	n.assign( sg( n, w, h, k2, F.x.mul( .115 ), F.y.mul( .075 ) ) );
	n.assign( sg( n, w, k2, a2, F.y.mul( .070 ), F.y.mul( .050 ) ) );
	n.assign( sg( n, w, a, uJ.element( o.add( 5 ) ), .045, .040 ) );
	n.assign( sg( n, w, a2, uJ.element( o.add( 8 ) ), .045, .040 ) );
	n.assign( sg( n, w, h, c, F.z.mul( .135 ), F.z.mul( .125 ) ) );
	n.assign( sg( n, w, c, uJ.element( o.add( 2 ) ), F.z.mul( .125 ), F.z.mul( .075 ) ) );
	n.assign( sg( n, w, uJ.element( o.add( 9 ) ), e, F.w.mul( .050 ), F.w.mul( .045 ) ) );
	n.assign( sg( n, w, e, uJ.element( o.add( 11 ) ), F.w.mul( .045 ), F.w.mul( .035 ) ) );
	n.assign( sg( n, w, uJ.element( o.add( 12 ) ), e2, F.w.mul( .050 ), F.w.mul( .045 ) ) );
	n.assign( sg( n, w, e2, uJ.element( o.add( 14 ) ), F.w.mul( .045 ), F.w.mul( .035 ) ) );
	return n;

}, { w: 'vec3', o: 'int', return: 'vec4' } );

const hang = /*@__PURE__*/ Fn( ( [ w, a, b, r, s, g ] ) => {
	const e = b.sub( a );
	const l = max( dot( e, e ), 1e-6 ), t = clamp( dot( w.sub( a ), e ).div( l ), 0., 1. ), R = mix( r, s, t ).add( g ), up = w.y.sub( a.y.add( e.y.mul( t ) ) ), k = smoothstep( .70, .96, length( e.xz ).div( sqrt( l ) ) ).toVar();
	return select( up.greaterThan( R ), a.y.add( e.y.mul( t ) ).add( R ).add( up.sub( R ).mul( mix( 1., .16, k ) ) ), w.y );

}, { w: 'vec3', a: 'vec3', b: 'vec3', r: 'float', s: 'float', g: 'float', return: 'float' } );

const off = /*@__PURE__*/ Fn( ( [ w, a, b, r, s, m ] ) => {
	const e = b.sub( a );
	const t = clamp( dot( w.sub( a ), e ).div( max( dot( e, e ), 1e-6 ) ), 0., 1. );
	const c = a.add( e.mul( t ) ), d = w.sub( c );
	const R = mix( r, s, t ).add( m ), l = length( d );
	return select( l.lessThan( R ), c.add( d.mul( R.div( max( l, 1e-4 ) ) ) ), w );

}, { w: 'vec3', a: 'vec3', b: 'vec3', r: 'float', s: 'float', m: 'float', return: 'vec3' } );

const cloth = /*@__PURE__*/ Fn( ( [ w0, arm, leg, sh, rt, g ] ) => {
	const w = w0.toVar();
	If( leg.greaterThan( .05 ), () => {
		const i = select( rt.greaterThan( .5 ), 3, 6 );
		const kn = uJ.element( i );
		const F = uFat.element( 0 ), y1 = hang( w, uJ.element( 0 ), kn, F.x.mul( .115 ), F.y.mul( .075 ), g ), y2 = hang( w, kn, uJ.element( i.add( 1 ) ), F.y.mul( .070 ), F.y.mul( .050 ), g );
		w.y.assign( mix( w.y, mix( y1, y2, smoothstep( .25, .65, sh ) ), smoothstep( .05, .5, leg ) ) );
	} );
	If( distance( w, uJ.element( 15 ) ).lessThan( 1.3 ), () => {
		Loop( { start: 0, end: 2, name: 'q' }, () => {
			const b = near( w, int( 15 ) );
			If( b.w.lessThan( .34 ), () => {
				const a = near( w, int( 0 ) );
				const f = a.w.sub( b.w ).add( .008 );
				If( f.greaterThan( 0. ), () => {
					const v = normalize( w.sub( a.xyz ) ).sub( normalize( w.sub( b.xyz ) ) );
					w.subAssign( v.mul( f.div( max( dot( v, v ), .5 ) ) ) );
				} );
			} );
		} );
	} );
	If( leg.greaterThan( .3 ).or( arm.greaterThan( .5 ) ), () => {
		const a = near( w, int( 0 ) ).xyz;
		Loop( { start: 0, end: 4, name: 'k', update: 2 }, ( { k } ) => {
			const p0 = uCap.element( k ), e = uCap.element( k.add( 1 ) ).sub( p0 ), c = p0.add( e.mul( clamp( dot( w.sub( p0 ), e ).div( max( dot( e, e ), 1e-6 ) ), 0., 1. ) ) );
			const l = distance( w, c ), d0 = distance( w, a ), rb = distance( c, a ).sub( .014 );
			If( l.lessThan( .090 ).and( rb.lessThan( d0 ) ), () => {
				w.assign( a.add( w.sub( a ).mul( mix( 1., max( rb, .045 ).div( d0 ), sub( 1., smoothstep( .034, .090, l ) ) ) ) ) );
			} );
		} );
	} );
	return w;

}, { w0: 'vec3', arm: 'float', leg: 'float', sh: 'float', rt: 'float', g: 'float', return: 'vec3' } );

const legs = /*@__PURE__*/ Fn( ( [ w0, m ] ) => {
	const w = w0.toVar();
	Loop( { start: 0, end: 2, name: 'q' }, () => {
		w.assign( off( w, uHip.element( 0 ), uJ.element( 3 ), uLegR.x, uLegR.y, m ) );
		w.assign( off( w, uJ.element( 3 ), uJ.element( 4 ), uLegR.z, uLegR.w, m ) );
		w.assign( off( w, uHip.element( 1 ), uJ.element( 6 ), uLegR.x, uLegR.y, m ) );
		w.assign( off( w, uJ.element( 6 ), uJ.element( 7 ), uLegR.z, uLegR.w, m ) );
	} );
	return w;

}, { w0: 'vec3', m: 'float', return: 'vec3' } );


return { twist, bw, rnd, joints, sg, near, hang, off, cloth, legs };
};
