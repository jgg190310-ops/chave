// A entrada da Escola: a chave cai na fechadura, a pessoa gira, a porta abre e a câmera atravessa a casa até a página.
// Na versão curta (quem já entrou uma vez neste aparelho), a chave gira sozinha e a luz da porta abre a página. Quem decide é o entrada-antes.js
(() => {
  const R = document.documentElement, el = document.getElementById('entra'); if (!el) return;
  if (!R.classList.contains('entrando')) { el.remove(); return; }
  const $ = s => el.querySelector(s), tela = $('canvas'), x = tela.getContext('2d', { alpha: false }), filme = $('video'), lado = $('.en-lado'), veu = $('.en-veu'), arco = $('.en-arco'), app = document.querySelector('.app'), CURTA = R.classList.contains('curta');
  // os quadros são quadrados; C é onde fica o recorte da chave e PINO o eixo da fechadura, em partes do lado
  const P = 'entrada/', A0 = 5, A1 = 43, NB = 25, NF = 6, BATE = 29.6, C = { x: .3, y: .345, w: .375, h: .325 }, PINO = { x: .487, y: .497 }, FRESTA = .556, DUR = 5.8, POUSA = 4.45;
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suave = v => { v = lim(v); return v * v * (3 - 2 * v); }, macio = v => { v = lim(v); return v * v * v * (v * (6 * v - 15) + 10); }, mis = (a, b, f) => a + (b - a) * f, dois = n => String(n).padStart(2, '0'), avisa = n => dispatchEvent(new Event(n));
  const guarda = (o, k, v) => { try { o.setItem(k, v); } catch (e) { /* sem espaço para guardar, só repete a entrada */ } };
  let A = [], B = [], F = [], w = 0, h = 0, d = 1, L = 0, fase = 'carga', t0 = 0, p = 0, alvo = 0, vel = 0, gesto = null, auto = null, mx = 0, my = 0, ox = 0, oy = 0, ult = 0, solto = 0, morta = false, som = true, blob = '', pronto = false, inicioVoo = 0, viuFilme = false, pediu = false, cedo = false, dock = null, fundo = '';

  /* ---------- tamanho ---------- */
  const mede = () => {
    w = innerWidth; h = innerHeight; d = Math.min(devicePixelRatio || 1, 2); L = Math.max(w, h); tela.width = Math.round(w * d); tela.height = Math.round(h * d);
    const a = Math.min(L * .4, w * .86); arco.style.cssText = `width:${a}px;height:${a}px;left:${w / 2 + (PINO.x - .5) * L - a / 2}px;top:${h / 2 + (PINO.y - .5) * L - a / 2}px`; dock = null; if (fase !== 'voo') poeFilme(0);
  };
  /* onde a casa da capa está desenhada na página: o último quadro do filme cai exatamente em cima dela */
  const alvoCapa = () => {
    const f = document.querySelector('.hero-f'), s = document.querySelector('.hero'); if (!f) return null; const r = f.getBoundingClientRect(), q = s.getBoundingClientRect(), a = r.width / r.height, T = 16 / 9, Z = 1.07, c = a > T ? [0, (1 - T / a) * .45, 1, T / a] : [(1 - a / T) * .64, 0, a / T, 1];
    const W = Z / c[2] * r.width, H = Z / c[3] * r.height; return { W, x: r.left + ((.5 - .5 * Z) - c[0]) / c[2] * r.width, y: r.top + ((.5 - .5 * Z) - c[1]) / c[3] * r.height + H / 2 - W / 2, r, q };
  };
  const poeFilme = k => {
    if (CURTA) return;
    const x0 = (w - L) / 2, y0 = (h - L) / 2; if (k > 0 && !dock) { dock = alvoCapa(); if (dock) { fundo = getComputedStyle(document.querySelector('.hero'), '::before').backgroundImage; const m = document.querySelector('.lado'); if (m) lado.style.background = getComputedStyle(m).backgroundColor; } } const D = dock || { W: L, x: x0, y: y0 }, e = macio(k), W = mis(L, D.W, e);
    filme.style.cssText = `width:${L}px;height:${L}px;transform:translate(${mis(x0, D.x, e)}px,${mis(y0, D.y, e)}px) scale(${W / L})`;
    if (dock) { lado.style.width = `${Math.max(0, dock.r.left)}px`; lado.style.transform = `translateX(${(macio((k - .3) / .7) - 1) * 100}%)`; const q = dock.q; veu.style.cssText = `left:${q.left}px;top:${q.top}px;width:${q.width}px;height:${q.height}px;background:${fundo};opacity:${suave((k - .25) / .75)}`; }
  };

  /* ---------- desenho ---------- */
  const bola = document.createElement('canvas'); { const c = bola.getContext('2d'); bola.width = bola.height = 32; const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,222,170,1)'); g.addColorStop(.3, 'rgba(255,186,104,.5)'); g.addColorStop(1, 'rgba(255,160,70,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }
  const PO = Array.from({ length: 40 }, () => ({ u: FRESTA - .1 + Math.random() * .24, v: Math.random(), s: .0016 + Math.random() ** 2 * .0052, f: Math.random() * 6.28, r: .004 + Math.random() * .012, k: .5 + Math.random() }));
  const pinta = (ms, dt) => {
    const q = 1 - p, folga = 1 + .022 * q, S = L * folga * d; ox += ((mx * 7 * q) - ox) * Math.min(1, dt * 4); oy += ((my * 5 * q) - oy) * Math.min(1, dt * 4);
    let X = (w * d - S) / 2 + ox * d, Y = (h * d - S) / 2 + oy * d, clarao = 0, casinha = 1;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingQuality = 'high';
    if (fase === 'cai' || fase === 'junta') {
      const n = A0 + (ms - t0) / 1000 * 30, i = Math.min(A1, Math.max(A0, Math.floor(n))), b = (n - BATE) / 30; X -= Math.max(0, .885 - .5 - w / L / 2) * S * (1 - macio((n - 24.5) / 7)); // no celular a imagem acompanha a chave até ela entrar
      if (b > 0) { const k = Math.exp(-b * 9) * L * .0052 * d; X += Math.sin(b * 74) * k; Y += Math.cos(b * 61) * k * .6; clarao = Math.exp(-b * 5) * .5; }
      if (A[i - A0]) x.drawImage(A[i - A0], X, Y, S, S); if (n >= A1) { casinha = lim((n - A1) / 9); fase = 'junta'; if (casinha >= 1) { fase = 'espera'; solto = ms; } } else casinha = 0;
      if (n > BATE + 6 && !el.classList.contains('en-on')) { poeCont(); el.classList.add('en-on'); }
    }
    if (casinha > 0) {
      const l = p * (NF - 1), i = Math.min(NF - 2, Math.floor(l)), j = p * (NB - 1), k = Math.min(NB - 2, Math.floor(j)), Cx = X + C.x * S, Cy = Y + C.y * S;
      x.globalAlpha = casinha; x.drawImage(F[i], X, Y, S, S); if (l - i > .004) { x.globalAlpha = casinha * (l - i); x.drawImage(F[i + 1], X, Y, S, S); }
      x.globalAlpha = casinha; x.drawImage(B[k], Cx, Cy, C.w * S, C.h * S); if (j - k > .01) { x.globalAlpha = casinha * (j - k); x.drawImage(B[k + 1], Cx, Cy, C.w * S, C.h * S); }
      x.globalCompositeOperation = 'lighter'; const T = ms / 1000;
      for (const g of PO) { g.v -= g.r * dt * (1 + p * 5); g.u += Math.sin(T * .6 * g.k + g.f) * dt * .003; if (g.v < -.02) g.v = 1.02; const l2 = Math.exp(-(((g.u - FRESTA) / .07) ** 2)), a = l2 * (.35 + .45 * Math.sin(T * 1.3 * g.k + g.f) ** 2) * (1 + p) * casinha, r = g.s * S * 2.2; if (a < .02) continue; x.globalAlpha = lim(a); x.drawImage(bola, X + g.u * S - r, Y + g.v * S - r, 2 * r, 2 * r); }
      clarao = Math.max(clarao, .05 + .035 * Math.sin(T * 1.7) + p * p * .3);
    }
    if (clarao > .01) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1; const fx = X + FRESTA * S, g = x.createLinearGradient(fx - S * .2, 0, fx + S * .22, 0); g.addColorStop(0, 'rgba(255,150,60,0)'); g.addColorStop(.46, `rgba(255,170,84,${clarao * .55})`); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.fillRect(0, 0, w * d, h * d); }
    x.globalAlpha = 1;
  };

  /* ---------- a chave na mão ---------- */
  const passo = ms => {
    if (morta) return; requestAnimationFrame(passo); if (fase === 'espera' && !gesto && !auto && p < .001 && ms - ult < 30) return; const dt = Math.min(.05, (ms - ult) / 1000 || .016); ult = ms; if (fase === 'carga') return;
    if (fase === 'voo') return voa(ms);
    if (CURTA && fase === 'espera' && !auto && ms - solto > 90) auto = { t: ms, p: 0, d: 700 };
    if (pediu && serve() && !auto && !gesto) parte();
    if (auto) { const k = (ms - auto.t) / auto.d; p = mis(auto.p, 1, macio(k)) - Math.sin(lim(k * 4) * Math.PI) * .02 * (1 - auto.p); if (k >= 1) { p = 1; auto = null; trava(); } }
    else if (gesto) { p += (alvo - p) * Math.min(1, dt * 26); if (alvo >= 1 && p > .985) { p = 1; if (!gesto.fim) { gesto.fim = ms; try { navigator.vibrate?.(22); } catch (e) { /* aparelho sem vibração */ } el.classList.add('en-solta'); } } if (gesto.fim && ms - gesto.fim > 650) trava(); }
    else if (p !== 0 || vel) { const a = -p * 150 - vel * 13; vel += a * dt; p += vel * dt; if (Math.abs(p) < .001 && Math.abs(vel) < .01) { p = 0; vel = 0; } p = lim(p, -.05); if (p === 0) solto = ms; }
    let q = p; if (fase === 'espera' && !gesto && !auto && p === 0) { const k = ((ms - solto) / 1000 - 1.5) % 3.6; if (ms - solto > 1500 && k < .9) q = Math.sin(k / .9 * Math.PI) ** 2 * .085; } // de tempos em tempos a chave se mexe sozinha, para mostrar que gira
    const real = p; p = Math.max(0, q); pinta(ms, dt); p = real; arco.style.setProperty('--p', lim(p).toFixed(3));
  };
  const angulo = e => Math.atan2(e.clientY - (h / 2 + (PINO.y - .5) * L), e.clientX - (w / 2 + (PINO.x - .5) * L)), serve = () => fase === 'espera' || fase === 'junta';
  el.addEventListener('pointerdown', e => { if (CURTA || auto || e.button || e.target.closest('button,a')) return; if (!serve()) { cedo = el.classList.contains('en-on'); return; } gesto = { x: e.clientX, y: e.clientY, a: angulo(e), g: 0, p, t: e.timeStamp, m: 0, id: e.pointerId, fim: 0 }; alvo = p; vel = 0; el.classList.add('en-pega'); try { el.setPointerCapture(e.pointerId); } catch (e2) { /* segue sem prender */ } });
  el.addEventListener('pointermove', e => {
    mx = e.clientX / w * 2 - 1; my = e.clientY / h * 2 - 1; const g = gesto; if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.m = Math.max(g.m, Math.hypot(dx, dy)); let a = angulo(e), s = a - g.a; if (s > Math.PI) s -= 2 * Math.PI; if (s < -Math.PI) s += 2 * Math.PI; g.a = a; const raio = Math.hypot(e.clientX - (w / 2 + (PINO.x - .5) * L), e.clientY - (h / 2 + (PINO.y - .5) * L)); if (Math.abs(s) < .7) g.g += s * lim((raio - 24) / 70); // bem em cima do eixo, um movimento pequeno não vale uma volta
    const v = g.p + Math.max((dx + dy) / Math.min(300, Math.min(w, h) * .52), g.g / 1.45); alvo = v > .84 ? 1 : lim(v, -.04);
  });
  const larga = e => {
    if (CURTA) return; if (cedo && !gesto) { cedo = false; if (e.type === 'pointerup') gira(); return; }
    const g = gesto; if (!g || e.pointerId !== g.id) return; gesto = null; el.classList.remove('en-pega');
    if (e.type === 'pointercancel') { vel = 0; return; } if (g.m < 9 && e.timeStamp - g.t < 600) return gira(); if (alvo >= 1 || p > .5) { destrava(); auto = { t: performance.now(), p, d: 60 + 380 * (1 - p) }; } else { vel = 0; el.classList.remove('en-solta'); }
  };
  el.addEventListener('pointerup', larga); el.addEventListener('pointercancel', larga);
  /* o celular só deixa um vídeo com som começar durante um toque: aqui ele é aberto no toque e espera a chave terminar de girar */
  const destrava = () => { filme.muted = !som; const r = filme.play(); if (r) r.then(() => { if (fase !== 'voo') { filme.pause(); filme.currentTime = 0; } }).catch(() => {}); };
  const parte = () => { pediu = false; el.classList.add('en-pega'); auto = { t: performance.now(), p: Math.max(0, p), d: 640 * (1 - .5 * p) }; };
  /* o botão aparece um instante antes de a chave parar de balançar: o toque dado nessa hora fica guardado, e a chave gira assim que parar */
  const gira = () => { if (auto || morta) return; if (serve()) { destrava(); parte(); } else if (fase === 'cai' && !pediu) { pediu = true; destrava(); } };

  /* ---------- o voo ---------- */
  const toca = () => { filme.currentTime = 0; const r = filme.play(); if (r) r.catch(() => { filme.muted = true; const s = filme.play(); if (s) s.catch(() => {}); }); };
  const trava = () => {
    if (fase === 'voo' || morta) return; if (CURTA) { p = 1; pinta(performance.now(), .016); return chega(true); } fase = 'voo'; p = 1; gesto = null; inicioVoo = performance.now(); el.classList.add('en-voo'); try { navigator.vibrate?.([14, 40, 26]); } catch (e) { /* aparelho sem vibração */ }
    toca();
    addEventListener('pointerup', () => { if (som && filme.muted) filme.muted = false; }, { once: true });
  };
  const voa = ms => {
    const t = filme.currentTime; if (!viuFilme) { p = 1; pinta(ms, .016); if (t > .001 && filme.readyState > 2) { viuFilme = true; el.classList.add('en-filme'); } else if (filme.error || ms - inicioVoo > (filme.src ? 4000 : 1500)) return chega(true); /* internet devagar: sem o filme, a porta não fica parada, o clarão abre a página */ return; }
    if (t > POUSA - .6 && !voa.perto) { voa.perto = true; avisa('entrada:perto'); }
    if (t > POUSA) poeFilme((t - POUSA) / (DUR - .12 - POUSA)); if (filme.ended || t >= DUR - .05) chega();
    if (t === voa.t) { voa.n = (voa.n || 0) + dt60; if (voa.n > 3) chega(t < POUSA); } else { voa.n = 0; voa.t = t; }
  }, dt60 = 1 / 60;
  const chega = clarao => {
    if (morta) return; morta = true; guarda(sessionStorage, 'escola-chave:entrou', '1'); guarda(localStorage, 'escola-chave:conhece', '1'); removeEventListener('keydown', tecla); if (!voa.perto) avisa('entrada:perto'); if (clarao) el.classList.add('en-clarao'); else if (viuFilme) poeFilme(1);
    if (app) app.inert = false; R.classList.remove('entrando', 'curta'); R.classList.add('chegou'); if (location.hash === '#entrada') history.replaceState(null, '', location.pathname + location.search); avisa('entrou'); requestAnimationFrame(() => el.classList.add('en-sai'));
    setTimeout(() => { filme.pause(); filme.removeAttribute('src'); filme.load(); if (blob) URL.revokeObjectURL(blob); el.remove(); A = B = F = []; }, 1300); setTimeout(() => R.classList.remove('chegou'), 2600);
  };

  /* ---------- botões ---------- */
  $('.en-entra').addEventListener('click', gira); const pula = () => { filme.pause(); chega(); }; $('.en-pula').addEventListener('click', pula);
  const tecla = e => { if (e.key === 'Escape') pula(); }; addEventListener('keydown', tecla);
  $('.en-som').addEventListener('click', e => { som = !som; filme.muted = !som; const b = e.currentTarget; b.setAttribute('aria-pressed', !som); b.setAttribute('aria-label', som ? 'Desligar o som' : 'Ligar o som'); });
  /* quem já começou o curso tem um atalho para a aula em que parou (escola.js, segue) */
  const cont = $('.en-cont'), poeCont = () => { const x = window.ESCOLA && ESCOLA.parou && ESCOLA.parou(); if (!x || CURTA) return; cont.href = x.href; cont.querySelector('b').textContent = x.t; cont.hidden = false; };
  cont.addEventListener('click', () => { filme.pause(); chega(); }); addEventListener('hashchange', () => { if (!morta && location.hash && location.hash !== '#inicio' && location.hash !== '#entrada') chega(); });
  addEventListener('resize', mede); if (app) app.inert = true; mede();

  /* ---------- carga: primeiro a porta, depois a queda e o filme ---------- */
  const pega = n => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => { (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); }; i.onerror = no; i.src = P + n; });
  const barra = $('.en-barra i'); let feito = 0; const conta = n => i => { feito++; barra.style.transform = `scaleX(${Math.min(1, feito / n)})`; return i; }, TOT = NB + NF + A1 - A0 + 1, c1 = conta(TOT);
  const porta = Promise.all([Promise.all(Array.from({ length: NF }, (_, i) => pega(`f${i}.webp`).then(c1))), Promise.all(Array.from({ length: NB }, (_, i) => pega(`b${dois(i)}.webp`).then(c1)))]).then(([f, b]) => { F = f; B = b; });
  const queda = Promise.all(Array.from({ length: A1 - A0 + 1 }, (_, i) => pega(`a${dois(i + A0)}.webp`).then(c1))).then(a => { A = a; return true; });
  const conhece = (() => { try { return !!localStorage.getItem('escola-chave:conhece'); } catch (e) { return false; } })();
  /* o filme inteiro vem antes do toque, para a porta abrir na hora; se ele chegar logo depois do toque, ainda entra; se não der para baixar assim, ele toca direto */
  const baixaFilme = () => fetch(P + 'voo.mp4').then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { if (morta || viuFilme) return; blob = URL.createObjectURL(b.type ? b : new Blob([b], { type: 'video/mp4' })); filme.src = blob; if (fase === 'voo') toca(); }).catch(() => { if (!filme.src) { filme.src = P + 'voo.mp4'; filme.load(); } });
  porta.then(() => { if (!CURTA) baixaFilme(); return Promise.race([queda, new Promise(ok => setTimeout(() => ok(false), CURTA ? 900 : 3800))]); }).then(tem => { if (morta) return; el.classList.add('en-pronta'); pronto = true; t0 = performance.now() + 120; if (tem) fase = 'cai'; else { fase = 'espera'; solto = t0; poeCont(); el.classList.add('en-on'); } }).catch(() => chega());
  /* rede devagar: o Pular aparece logo, e a página não espera a entrada para sempre */
  setTimeout(() => { if (!pronto && !morta) el.classList.add('en-cedo'); }, 1200); setTimeout(() => { if (!pronto && !morta) chega(); }, CURTA ? 2500 : 9000); requestAnimationFrame(passo);
})();
