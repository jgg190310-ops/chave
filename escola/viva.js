// A foto viva: a câmera anda dentro da imagem, a água mexe e a luz do dia muda. Sem WebGL, fica a foto parada.
window.Viva = (() => {
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D A,B,C,Q,F;uniform float ab,bc,t,zm,fo,fogo,zoom;uniform vec3 cam;uniform vec4 corte;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 w0=corte.xy+v*corte.zw,u=(w0-.5)/zoom+.5,s=u;
for(int i=0;i<4;i++){float iz=texture2D(Q,s).r/zm;s=.5+(u-.5)*(1.-cam.z*iz)+vec2(fo*cam.x,-fo*1.7778*cam.y)*iz;}
s=clamp(s,.002,.998);vec4 m=texture2D(Q,s);float iz=m.r;
if(m.g>.45){float k=m.g*(.0012+.009*iz);vec2 w=vec2(s.x*26.,s.y*70.)*(1.2-iz*.7);s+=k*vec2(n(w+vec2(t*.9,t*.5))-.5,n(w*1.3-vec2(t*.6,t*.8))-.5)*2.;}
if(m.b>.05){float k=m.b*(.0006+.0022*iz);s+=k*vec2(sin(t*1.5+s.x*19.+s.y*7.)+.6*sin(t*2.7+s.x*41.),.35*sin(t*1.9+s.y*33.));}
vec3 a=texture2D(A,s).rgb;if(ab>0.)a=mix(a,texture2D(B,s).rgb,ab);if(bc>0.)a=mix(a,texture2D(C,s).rgb,bc);
if(m.g>.5){vec2 w=vec2(s.x*60.,s.y*150.)*(1.2-iz*.7);float g=n(w+vec2(t*1.6,-t))*n(w*1.7-vec2(t,t*1.3));a+=smoothstep(.52,.8,g)*.22*(a+.12);}
if(fogo>0.){float ceu=smoothstep(.08,.2,m.g)*(1.-smoothstep(.3,.42,m.g));a+=texture2D(F,w0).rgb*ceu*fogo;if(m.g>.5){vec2 r=vec2(w0.x+(n(vec2(s.x*40.,s.y*90.)+t)-.5)*.05,clamp(.92-w0.y*.9,0.,1.));a+=texture2D(F,r).rgb*.5*fogo;}}
gl_FragColor=vec4(a,1.);}`;
  const sorte = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /* fogos: riscos dourados num desenho pequeno, que o brilho da foto soma ao céu e à água */
  const fogos = () => {
    const L = 640, A = 360, VOLTA = 7.2, c = document.createElement('canvas'), x = (c.width = L, c.height = A, c.getContext('2d')), r = sorte(11), CORES = ['255,158,44', '255,196,96', '255,104,52', '255,214,140', '96,150,255'], limite = v => Math.max(0, Math.min(1, v));
    const bs = Array.from({ length: 12 }, (_, i) => { const chora = i % 3 === 1; return { t: i * .6 + r() * .3, x: 50 + r() * 330, y: 28 + r() * 92, r: (chora ? 98 : 78) + r() * 50, cor: CORES[i % 5], chora, dura: chora ? 2.3 : 1.7, g: Array.from({ length: chora ? 56 : 72 }, () => [r() * 6.283, .28 + Math.sqrt(r()) * .72, .7 + r() * .5, r()]) }; });
    const pos = (b, a, v, k) => { const q = b.r * v * (1 - Math.exp(-k * (b.chora ? 2.5 : 3.3))); return [b.x + Math.cos(a) * q, b.y + Math.sin(a) * q * .96 + (b.chora ? 23 : 13) * k * k]; };
    return { c, anda(t) {
      x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, L, A); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (const b of bs) {
        const q = (t - b.t % VOLTA + VOLTA) % VOLTA; if (q > b.dura) continue; const cl = limite(1 - q / .34);
        if (cl) { const R = 40 + b.r * .9, gr = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, R); gr.addColorStop(0, `rgba(255,226,170,${.9 * cl * cl})`); gr.addColorStop(.25, `rgba(${b.cor},${.4 * cl})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(b.x - R, b.y - R, 2 * R, 2 * R); }
        for (const [a, v, vd, br] of b.g) {
          const vida = b.dura * .82 * vd, al = limite(1 - q / vida); if (!al) continue; const pisca = q > vida * .5 ? .55 + .45 * Math.sin(q * 46 + br * 40) : 1; let p0 = pos(b, a, v, q); x.fillStyle = `rgba(255,236,200,${al * pisca})`; x.fillRect(p0[0] - 1.1, p0[1] - 1.1, 2.2, 2.2);
          for (let k = 1; k <= 3; k++) { const qq = q - (b.chora ? .34 : .2) * k / 3; if (qq < 0) break; const p1 = pos(b, a, v, qq); x.strokeStyle = `rgba(${b.cor},${.62 * al * (1 - (k - 1) / 3) * pisca})`; x.lineWidth = 1.9 - k * .4; x.beginPath(); x.moveTo(p0[0], p0[1]); x.lineTo(p1[0], p1[1]); x.stroke(); p0 = p1; }
        }
      }
      return c;
    } };
  };
  const imagem = s => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = s; });

  return class {
    constructor(tela, { fotos, mapa, zmin, f }) {
      this.tela = tela; this.alvo = 0; this.luz = 0; this.px = this.py = this.mx = this.my = 0; this.vivo = false; this.visivel = true; this.calma = 1; this.quieta = this.espera = false;
      const g = this.g = tela.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!g) throw new Error('sem webgl');
      const sh = (tp, s) => { const x = g.createShader(tp); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error('shader'); return x; };
      const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('shader'); g.useProgram(p);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const l = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
      const u = this.u = {}; ['ab', 'bc', 't', 'zm', 'fo', 'fogo', 'zoom', 'cam', 'corte', 'A', 'B', 'C', 'Q', 'F'].forEach(k => { u[k] = g.getUniformLocation(p, k); }); ['A', 'B', 'C', 'Q', 'F'].forEach((k, i) => g.uniform1i(u[k], i)); g.uniform1f(u.zm, zmin); g.uniform1f(u.fo, f);
      this.pronta = Promise.all([...fotos, mapa].map(imagem)).then(im => { im.forEach((i, k) => this.poe(k, i)); this.fg = fogos(); this.poe(4, this.fg.c); this.vivo = true; });
      this.passo = this.passo.bind(this);
    }
    poe(k, img) { const g = this.g; g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([a, b]) => g.texParameteri(g.TEXTURE_2D, a, b)); }
    mede() { const r = this.tela.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d)); if (this.tela.width !== w || this.tela.height !== h) { this.tela.width = w; this.tela.height = h; } this.g.viewport(0, 0, w, h); const a = w / h, A = 16 / 9; this.corte = a > A ? [0, (1 - A / a) * .45, 1, A / a] : [(1 - a / A) * (this.foco ?? .5), 0, a / A, 1]; }
    olha(x, y) { this.mx = x; this.my = y; }
    hora(v) { this.alvo = v; } // 0 = dia, 1 = fim de tarde, 2 = noite com fogos
    desenha(t) {
      const g = this.g, u = this.u; this.luz += (this.alvo - this.luz) * .045; if (Math.abs(this.alvo - this.luz) < .002) this.luz = this.alvo; this.px += (this.mx - this.px) * .05; this.py += (this.my - this.py) * .05;
      const L = this.luz, fg = Math.max(0, L - 1.5) * 2; g.uniform1f(u.ab, Math.min(1, L)); g.uniform1f(u.bc, Math.max(0, L - 1)); g.uniform1f(u.t, t); g.uniform1f(u.fogo, fg); g.uniform1f(u.zoom, 1.07); g.uniform4f(u.corte, ...this.corte);
      this.calma += ((this.quieta ? 0 : 1) - this.calma) * .022; const q = this.calma; g.uniform3f(u.cam, (Math.sin(t * .22) * .09 + this.px * .11) * q, (Math.sin(t * .17) * .025 - this.py * .045) * q, (.08 + .07 * Math.sin(t * .13)) * q);
      if (fg > 0) { g.activeTexture(g.TEXTURE4); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, this.fg.anda(t)); } g.drawArrays(g.TRIANGLES, 0, 3);
    }
    passo(ms) { if (!this.rodando) return; requestAnimationFrame(this.passo); if (!this.visivel || this.espera || document.hidden || ms - (this.ult || 0) < 30) return; this.ult = ms; this.desenha(ms / 1000); }
    async liga() { await this.pronta; if (this.morta) return; this.mede(); this.rodando = true; this.obs = new ResizeObserver(() => { if (!this.morta) this.mede(); }); this.obs.observe(this.tela); this.vis = new IntersectionObserver(e => { this.visivel = e[0].isIntersecting; }); this.vis.observe(this.tela); requestAnimationFrame(this.passo); }
    desliga() { this.morta = true; this.rodando = false; this.obs?.disconnect(); this.vis?.disconnect(); this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
})();
