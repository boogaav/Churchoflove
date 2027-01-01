/* Church of Love, realism pass 6: filmic grading.
   The grade lives inside the tone-mapping function every lit surface already runs, so there is no full-screen pass and
   no extra draw. Highlights roll off before and after the ACES curve instead of hitting white, midtones get slightly
   warmer, deep shadows keep a little light. Stained glass, dome and flames skip tone mapping and keep their colours. */
(function(){
'use strict';
const T=window.THREE;if(!T||!window.__realism)return;
window.__realism.register('p6',{cost:0,
  init(ctx){
    // the painted light pool on the sanctuary floor is added after tone mapping and burned it out on its own
    let pool=null;ctx.scene.traverse(o=>{const g=o.isMesh&&o.geometry.parameters,m=o.material;if(g&&o.geometry.type==='PlaneGeometry'&&g.width===9&&g.height===7&&m.isMeshBasicMaterial&&m.blending===T.AdditiveBlending)pool=m;});
    if(pool)pool.opacity=.15;else console.warn('[p6] floor light pool not found');
    const C=T.ShaderChunk,k='tonemapping_pars_fragment',src=C[k];
    const a='color *= toneMappingExposure / 0.6;',i=src.indexOf('vec3 ACESFilmicToneMapping'),p=src.indexOf(a,i),e=src.indexOf('return saturate( color );',p);
    if(i<0||p<0||e<0)throw new Error('tone mapping chunk has changed');
    C[k]=src.slice(0,p)+a+`
	{ float l = max( color.r, max( color.g, color.b ) ); color *= l > 1.6 ? ( 1.6 + ( l - 1.6 ) / ( 1.0 + 0.3 * ( l - 1.6 ) ) ) / l : 1.0; }`
      +src.slice(p+a.length,e)+`
	color = max( color, vec3( 0.0 ) );
	{ float h = max( color.r, max( color.g, color.b ) ); if ( h > 0.80 ) color *= ( 0.80 + 0.10 * ( 1.0 - exp( - ( h - 0.80 ) / 0.10 ) ) ) / h; }   // all channels together, or sunlit wood turns yellow
	{ float g = dot( color, vec3( 0.3, 0.59, 0.11 ) ), m = 4.0 * g * ( 1.0 - g );
	  color = mix( vec3( g ), color, 1.0 + 0.05 * m ) * mix( vec3( 1.0 ), vec3( 1.005, 1.0, 0.988 ), 0.35 + 0.65 * m );
	  color = mix( color, g * vec3( 1.0, 0.99, 0.96 ), 0.8 * smoothstep( 0.80, 0.90, g ) );          // bright stone goes ivory, not lemon
	  float s = 1.0 - min( g, 1.0 ); s *= s; s *= s; color += vec3( 0.034, 0.029, 0.024 ) * s * s; }
	`+src.slice(e);
  }
});
})();
