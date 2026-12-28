// O tocador das videoaulas: para nas perguntas, mostra a legenda embaixo e guarda onde a pessoa parou.
window.Tocador = (() => {
  const { esc, ic } = FER.util, tempo = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, VEL = [1, 1.25, 1.5, 0.75];
  /* frases curtas para a legenda: quebra a fala no fim de cada frase (o ponto de R$ 4.200 não conta) e divide o tempo pelo tamanho */
  const quebra = leg => leg.flatMap(([a, b, v, t]) => { const p = []; for (const f of t.match(/.+?(?:[.!?…]+["”]?(?=\s|$)|$)/gs) || [t]) { const x = f.trim(); if (!x) continue; if (p.length && (p[p.length - 1] + ' ' + x).length <= 64) p[p.length - 1] += ' ' + x; else p.push(x); } const n = p.reduce((s, x) => s + x.length, 0); let c = a; return p.map(x => { const d = (b - a) * x.length / n, r = [c, c + d, v, x]; c += d; return r; }); });

  return function monta(el, id, { E, guarda, aoFim, fim, poster, src }) {
    const M = MIDIA[id], leg = quebra(M.leg), feitas = new Set(); let some = 0, perg = null, ultL = -1, salvo = 0;
    /* src: o endereço do vídeo, ou a função que pede ao servidor um endereço que vale poucos minutos (acesso.js, video).
       vale: até quando o endereço serve; trocando: o vídeo está trocando de endereço (o tempo zerado não conta). */
    const link = typeof src === 'function' ? src : null; let vale = link ? 0 : Infinity, trocando = false, fora = false;
    el.innerHTML = `<div class="pl" data-v="parado"><div class="pl-q"><video playsinline preload="metadata" poster="${poster}"${link ? '' : ` src="${src}"`}></video>
      <button class="pl-grande" type="button"><em><i>${ic('play')}</i><span></span></em></button><div class="pl-perg" hidden></div><div class="pl-fim" hidden></div>
      <div class="pl-ctl"><div class="pl-barra"><i class="pl-buf"></i><i class="pl-foi"></i>${M.caps.slice(1).map(c => `<u style="left:${c[0] / M.dur * 100}%"></u>`).join('')}${M.pergs.map(p => `<em style="left:${p.t / M.dur * 100}%"></em>`).join('')}<input type="range" min="0" max="${Math.floor(M.dur * 10)}" value="0" aria-label="Posição do vídeo"><output></output></div>
        <div class="pl-bts"><button type="button" data-p="toca" aria-label="Tocar">${ic('play')}</button><button type="button" data-p="dez" aria-label="Voltar 10 segundos">${ic('dez')}</button><span class="pl-t">0:00 / ${tempo(M.dur)}</span><span class="pl-cap"></span><button type="button" data-p="vel" aria-label="Velocidade">1×</button><button type="button" data-p="leg" aria-label="Legenda" aria-pressed="true">${ic('leg')}</button><button type="button" data-p="tela" aria-label="Tela cheia">${ic('tela')}</button></div></div></div><p class="pl-leg" aria-hidden="true"></p></div>`;
    const pl = el.firstElementChild, q = pl.querySelector('.pl-q'), v = pl.querySelector('video'), barra = pl.querySelector('.pl-barra input'), foi = pl.querySelector('.pl-foi'), buf = pl.querySelector('.pl-buf'), txt = pl.querySelector('.pl-leg'), cxP = pl.querySelector('.pl-perg'), cxF = pl.querySelector('.pl-fim'), grande = pl.querySelector('.pl-grande'), sai = pl.querySelector('output'), bt = n => pl.querySelector(`[data-p=${n}]`), cap = pl.querySelector('.pl-cap'); pl.style.setProperty('--capa', `url("${poster}")`);
    const estado = s => { pl.dataset.v = s; const t = s === 'tocando'; bt('toca').innerHTML = ic(t ? 'pausa' : 'play'); bt('toca').setAttribute('aria-label', t ? 'Pausar' : 'Tocar'); }, mostra = () => { pl.classList.remove('quieto'); clearTimeout(some); if (pl.dataset.v === 'tocando') some = setTimeout(() => pl.classList.add('quieto'), 2600); };
    const parou = E.tempo[id] > 4 && E.tempo[id] < M.dur - 6 ? E.tempo[id] : 0; const rotulo = parou ? `Continuar em ${tempo(parou)}` : `Assistir (${tempo(M.dur)})`; grande.querySelector('span').textContent = rotulo; M.pergs.forEach((p, i) => { if (parou > p.t) feitas.add(i); });
    /* No iPhone, a tela cheia é a do próprio aparelho (webkitEnterFullscreen): a legenda desenhada na página não aparece
       lá. Por isso o vídeo leva também a legenda como faixa de texto (captions), que fica escondida na página e aparece
       na tela cheia do iPhone. */
    let faixa = null;
    try { if (window.VTTCue && v.addTextTrack) { faixa = v.addTextTrack('captions', 'Português', 'pt-BR'); leg.forEach(([a, b, , x]) => faixa.addCue(new VTTCue(a, b + .4, x))); faixa.mode = 'hidden'; } } catch (e) { faixa = null; }
    const nativa = on => { if (faixa) faixa.mode = on && E.leg ? 'showing' : 'hidden'; };
    v.addEventListener('webkitbeginfullscreen', () => nativa(true)); v.addEventListener('webkitendfullscreen', () => { nativa(false); if (perg) cxP.querySelector('button')?.focus({ preventScroll: true }); });
    const legenda = () => { pl.classList.toggle('sem-leg', !E.leg); bt('leg').setAttribute('aria-pressed', String(!!E.leg)); if (faixa && v.webkitDisplayingFullscreen) nativa(true); }; legenda();
    const toca = () => { cxF.hidden = true; if (link && (Date.now() > vale || pl.dataset.v === 'erro')) return renova(true); const p = v.play(); if (p) p.catch(() => { estado('pausado'); }); };
    const vai = t => { v.currentTime = Math.max(0, Math.min(M.dur - .1, t)); M.pergs.forEach((p, i) => { if (t < p.t - .2) feitas.delete(i); else if (t > p.t + .3) feitas.add(i); }); anda(); };
    const anda = () => {
      if (trocando) return; const t = v.currentTime; if (document.activeElement !== barra || !barra.dataset.puxa) barra.value = t * 10; foi.style.width = `${t / M.dur * 100}%`; pl.querySelector('.pl-t').textContent = `${tempo(t)} / ${tempo(M.dur)}`; barra.setAttribute('aria-valuetext', `${tempo(t)} de ${tempo(M.dur)}`);
      let k = -1; for (let i = 0; i < leg.length; i++) if (t >= leg[i][0] - .05) k = i; else break; const on = k >= 0 && t < leg[k][1] + .9 ? k : -1; if (on !== ultL) { ultL = on; txt.textContent = on < 0 ? '' : leg[on][3].replace(/(\p{L})-(\p{L})/gu, '$1\u2011$2'); txt.dataset.voz = on < 0 ? '' : leg[on][2]; } const c = [...M.caps].reverse().find(x => t >= x[0] - .1); cap.textContent = c ? c[1] : '';
      el.dispatchEvent(new CustomEvent('tempo', { detail: t })); if (Math.abs(t - salvo) > 3) { salvo = t; E.tempo[id] = Math.round(t); guarda(); }
      if (!v.paused) M.pergs.forEach((p, i) => { if (!feitas.has(i) && t >= p.t && t < p.volta - .25) pergunta(p, i); });
    };
    /* na tela cheia do iPhone a pergunta não aparece: sai da tela cheia antes de perguntar (a aula continua ali mesmo) */
    const pergunta = (p, i) => { feitas.add(i); perg = p; v.pause(); if (v.webkitDisplayingFullscreen && v.webkitExitFullscreen) { try { v.webkitExitFullscreen(); } catch (e) { /* fica na tela cheia */ } } estado('perguntando'); pl.classList.remove('quieto');
      cxP.innerHTML = `<div><span class="pl-tag">${ic('olho')}Pense um instante</span><h3>${esc(p.q)}</h3><div class="pl-ops">${p.ops.map((o, k) => `<button type="button" data-r="${k}"><b>${'ABC'[k]}</b>${esc(o)}</button>`).join('')}</div><button class="bt-texto" type="button" data-r="pula">Continuar sem responder</button></div>`; cxP.hidden = false; cxP.querySelector('button').focus({ preventScroll: true }); };
    const responde = r => { const p = perg; if (!p) return; if (r === 'pula' || r === 'segue') { perg = null; cxP.hidden = true; if (r === 'segue' || v.currentTime < p.volta) v.currentTime = p.volta; toca(); bt('toca').focus({ preventScroll: true }); return; }
      const ok = +r === p.certa; cxP.querySelectorAll('[data-r]').forEach(b => { b.disabled = true; if (+b.dataset.r === p.certa) b.className = 'certa'; else if (b.dataset.r === r) b.className = 'errada'; }); cxP.querySelector('.bt-texto').remove(); const d = document.createElement('div'); d.className = 'pl-res'; d.innerHTML = `<p><b>${ok ? 'Isso.' : 'Não é essa.'}</b> ${esc(ok ? p.sim : p.nao).replace(/^(Isso|Quase|Boa)\.\s*/, '')}</p><button class="bt bt-forte" type="button" data-r="segue"><span>Continuar</span>${ic('seta')}</button>`; cxP.firstElementChild.append(d); d.querySelector('button').focus({ preventScroll: true }); };
    /* no celular, a tela cheia deita sozinha quando o aparelho deixa */
    const deita = () => { try { const o = screen.orientation; if (o && o.lock && innerHeight > innerWidth) o.lock('landscape').catch(() => {}); } catch (e) {} };
    const cheia = () => { const f = document.fullscreenElement || document.webkitFullscreenElement; if (f) return (document.exitFullscreen || document.webkitExitFullscreen).call(document); const p = (pl.requestFullscreen || pl.webkitRequestFullscreen); if (p) { const r = p.call(pl); if (r && r.then) r.then(deita, () => v.webkitEnterFullscreen && v.webkitEnterFullscreen()); } else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); };
    const alterna = () => { if (perg) return; if (v.paused) toca(); else v.pause(); };
    grande.addEventListener('click', () => { if (parou && v.currentTime < 1) v.currentTime = parou; toca(); bt('toca').focus({ preventScroll: true }); });
    v.addEventListener('click', () => { if (matchMedia('(hover:none)').matches && pl.dataset.v === 'tocando' && pl.classList.contains('quieto')) return mostra(); alterna(); });
    v.addEventListener('play', () => { estado('tocando'); mostra(); }); v.addEventListener('pause', () => { if (trocando) return; if (!perg && !v.ended) estado('pausado'); pl.classList.remove('quieto'); E.tempo[id] = Math.round(v.currentTime); guarda(); }); v.addEventListener('timeupdate', anda); v.addEventListener('waiting', () => pl.classList.add('espera')); ['playing', 'canplay', 'seeked'].forEach(e => v.addEventListener(e, () => pl.classList.remove('espera')));
    v.addEventListener('progress', () => { try { const b = v.buffered; if (b.length) buf.style.width = `${b.end(b.length - 1) / M.dur * 100}%`; } catch (e) {} }); const erro = (t = 'Este aparelho não abriu o vídeo. A transcrição está logo abaixo.') => { trocando = false; estado('erro'); grande.querySelector('span').textContent = t; };
    v.addEventListener('error', () => { if (link && v.getAttribute('src') && Date.now() > vale) renova(pl.dataset.v === 'tocando'); else erro(); });
    v.addEventListener('ended', () => { estado('fim'); E.tempo[id] = 0; guarda(); aoFim && aoFim(); if (fim) { cxF.innerHTML = fim(); cxF.hidden = false; } });
    /* O endereço do vídeo (link) vale poucos minutos. Venceu com a página aberta (a pessoa voltou depois de 20 minutos):
       pede outro ao servidor e continua do mesmo ponto. Uma troca por vez: quem pede no meio espera a mesma. */
    let renovando = null, querToca = false, pronto = null;
    const renova = tocar => { querToca = querToca || tocar; return (renovando ||= link().then(r => {
      if (fora || !pl.isConnected) return;
      vale = Date.now() + (r.validade - Math.min(60, r.validade / 4)) * 1000;
      const t = v.currentTime; if (pronto) v.removeEventListener('loadedmetadata', pronto);
      pronto = () => { pronto = null; trocando = false; if (t > 0) v.currentTime = t; grande.querySelector('span').textContent = rotulo; if (pl.dataset.v === 'erro') estado(t > 0 ? 'pausado' : 'parado'); if (querToca) { querToca = false; toca(); } };
      v.addEventListener('loadedmetadata', pronto, { once: true }); trocando = true; v.src = r.url;
    }, e => { querToca = false; if (!fora && pl.isConnected) erro(e && e.fala); }).finally(() => { renovando = null; })); };
    // a pessoa voltou para a aba com o vídeo parado e o endereço vencido: já deixa o endereço novo pronto para o play
    const deVolta = () => { if (fora || !pl.isConnected) return document.removeEventListener('visibilitychange', deVolta); if (document.visibilityState === 'visible' && v.paused && !perg && Date.now() > vale && v.getAttribute('src')) renova(false); };
    if (link) { document.addEventListener('visibilitychange', deVolta); renova(false); }
    /* entre dois avisos do navegador cabem 250 ms; na hora da pergunta, isso é muito */
    const quadro = () => { if (!pl.isConnected) return; if (!v.paused) anda(); (v.requestVideoFrameCallback ? v.requestVideoFrameCallback.bind(v) : requestAnimationFrame)(quadro); }; v.addEventListener('playing', quadro, { once: true });
    barra.addEventListener('input', e => { e.stopPropagation(); barra.dataset.puxa = 1; const t = barra.value / 10; if (perg) { perg = null; cxP.hidden = true; estado('pausado'); } vai(t); sai.textContent = tempo(t); sai.style.left = `${t / M.dur * 100}%`; }); barra.addEventListener('change', () => { delete barra.dataset.puxa; });
    pl.addEventListener('click', e => { if (e.target.closest('.pl-fim a,[data-faca]') && (document.fullscreenElement || document.webkitFullscreenElement)) cheia(); const b = e.target.closest('[data-p],[data-r],[data-dnv]'); if (!b) return; if (b.dataset.r != null) return responde(b.dataset.r); if ('dnv' in b.dataset) { feitas.clear(); cxF.hidden = true; v.currentTime = 0; return toca(); } const p = b.dataset.p; if (p === 'toca') alterna(); else if (p === 'dez') { if (perg) { perg = null; cxP.hidden = true; } vai(v.currentTime - 10); toca(); } else if (p === 'vel') { E.vel = VEL[(VEL.indexOf(E.vel) + 1) % VEL.length]; v.playbackRate = E.vel; b.textContent = `${String(E.vel).replace('.', ',')}×`; guarda(); } else if (p === 'leg') { E.leg = !E.leg; legenda(); guarda(); } else if (p === 'tela') cheia(); mostra(); });
    pl.addEventListener('pointermove', mostra); pl.addEventListener('focusin', mostra);
    pl.addEventListener('keydown', e => { if (e.target.closest('.pl-perg,.pl-fim')) return; const k = e.key; if (k === ' ' && e.target.tagName === 'BUTTON') return; if (k === ' ' || k === 'k') alterna(); else if (k === 'ArrowLeft' && e.target !== barra) vai(v.currentTime - 5); else if (k === 'ArrowRight' && e.target !== barra) vai(v.currentTime + 5); else if (k === 'f') cheia(); else if (k === 'c') bt('leg').click(); else return; e.preventDefault(); mostra(); });
    const aplicaVel = () => { v.playbackRate = E.vel || 1; bt('vel').textContent = `${String(E.vel || 1).replace('.', ',')}×`; }; aplicaVel(); v.addEventListener('loadedmetadata', aplicaVel);
    if (!parou && E.tempo[id]) E.tempo[id] = 0;
    return { v, toca, vai: t => { if (perg) { perg = null; cxP.hidden = true; } vai(t); toca(); }, para: () => { fora = true; try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} } };
  };
})();
