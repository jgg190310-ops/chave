// A Escola Chave dentro do painel: quem pode ver, o nome do certificado e onde fica o progresso.
// A escola é outra página no mesmo endereço do painel (painelchave.com.br/escola/). Ela só LÊ o estado do painel
// (o mesmo que o painel guarda no aparelho) e guarda o próprio progresso em PREFIXO + 'escola'. O painel pega esse
// progresso, põe em S.escola e manda para a conta junto com o resto: é assim que ele aparece nos outros aparelhos.
//   { v: 1, E: {...}, em: ms, de: 'escola' }  mudança feita aqui, que o painel ainda vai pegar
//   { v: 1, E: {...}, em: ms, de: 'painel' }  o que o painel tem (veio da conta ou de outro aparelho)
//   { v: 2, ..., base: {...} }  a escola diz em que versão do painel se baseou: o painel junta, não substitui
// Quem vê: liberação válida (assinante ou nos 15 dias grátis) vê tudo. O exemplo do painel e a versão de teste
// (/escola/?teste) veem a amostra: a abertura e a aula 1.1. Sem liberação, a tela do brinde.
window.ACESSO = (() => {
  const TESTE = new URLSearchParams(location.search).has('teste');
  const PREFIXO = TESTE ? 'painel-teste:' : 'painel:';
  const PAINEL = TESTE ? '../teste/' : '../';
  const K = PREFIXO + 'escola', K_AP = PREFIXO + 'escola:aparelho';
  const COMECAR = 'https://chavetemporada.com.br/comecar/';
  const lsLer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsGravar = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const json = t => { try { const d = t ? JSON.parse(t) : null; return d && typeof d === 'object' ? d : null; } catch (e) { return null; } };
  const ehObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hoje = () => iso(new Date());

  /* ---------- o estado do painel (o mesmo jeito que o painel abre: vale a cópia mais nova) ---------- */
  const idb = (nome, store) => new Promise((ok, falha) => {
    if (!('indexedDB' in window)) return falha(new Error('sem IndexedDB'));
    let r; try { r = indexedDB.open(nome, 1); } catch (e) { return falha(e); }
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(store)) r.result.createObjectStore(store); };
    r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error || new Error('IndexedDB')); r.onblocked = () => falha(new Error('bloqueado'));
  });
  const prazo = (p, ms) => Promise.race([p, new Promise((_, f) => setTimeout(() => f(new Error('demorou')), ms))]);
  async function idbLer(nome, store, k) {
    const db = await idb(nome, store);
    return new Promise((ok, falha) => { const g = db.transaction(store, 'readonly').objectStore(store).get(k); g.onsuccess = () => { ok(g.result ?? null); db.close(); }; g.onerror = () => { falha(g.error); db.close(); }; });
  }
  async function idbGravar(nome, store, k, v) {
    const db = await idb(nome, store);
    return new Promise((ok, falha) => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(v, k); tx.oncomplete = () => { ok(); db.close(); }; tx.onerror = tx.onabort = () => { falha(tx.error); db.close(); }; });
  }
  async function estadoPainel() {
    const deLS = json(lsLer(PREFIXO + 'v1'));
    let deIDB = null; try { deIDB = json(await prazo(idbLer('painel', 'estado', PREFIXO + 'v1'), 1500)); } catch (e) { /* sem IndexedDB: fica o localStorage */ }
    return [deLS, deIDB].filter(Boolean).sort((a, b) => (b.salvoEm || 0) - (a.salvoEm || 0))[0] || null;
  }

  /* ---------- a liberação: a mesma conta do painel (painel.js, codigoVale) ----------
     A escola confere sozinha a assinatura do código do painel, com as mesmas chaves públicas. LIC_PUBS está copiado
     aqui e no painel.js: mudou lá, mude aqui (o teste escola.mjs compara as duas listas e falha se forem diferentes). */
  const LIC_PUBS = [
    'BAvY30Y/CUcJBBtELxBjefV2OiM0TfrXl0y67reB2k58mVqFayS23KsLziZT7fap8syNMx7nRfRXF+qUxSe3XYY=', // gerador do João, no celular dele (09/12/2026)
    'BC0YYTtUgLLI4W2oo3Ry2Xu/4lKFDleNCLjKUbPMCcpdBu21qkBcPQrdtbl21PYg6o1H4ZXKu628+rSlUKIMx1w=', // segundo gerador do João, no iPhone (09/12/2026)
    'BGFaS1ep516nzJKAShBi/S4Kf211fWC/+ElXq8S12eN4eq3xSyleYutj8r2KxQF+Vf/q4aiq8nOFzzygHJT9y04=', // o servidor do painel, depois que o Mercado Pago confirma
  ];
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', DIA0 = '2026-01-01';
  function deB32(txt) {
    let bits = 0, v = 0; const out = [];
    for (const c of String(txt).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')) {
      const i = B32.indexOf(c); if (i < 0) return null;
      v = (v << 5) | i; bits += 5;
      if (bits >= 8) { bits -= 8; out.push((v >> bits) & 255); }
      v &= (1 << bits) - 1;
    }
    return new Uint8Array(out);
  }
  const maisDias = (d, n) => { const [y, m, x] = d.split('-').map(Number); return iso(new Date(y, m - 1, x + n)); };
  async function codigoVale(pid, codigo) {
    const bytes = deB32(codigo || '');
    if (!pid || !bytes || ![64, 65, 67].includes(bytes.length) || !(window.crypto && crypto.subtle)) return null;
    const v = bytes.length === 64 ? 1 : bytes.length === 65 ? 2 : 3, n = v === 1 ? Infinity : bytes[0], dias = v === 3 ? (bytes[1] << 8) | bytes[2] : 0, sig = bytes.slice(bytes.length - 64);
    if (v > 1 && !(n >= 1)) return null;
    const msg = new TextEncoder().encode(v === 1 ? `chave|1|${pid}|sempre` : v === 2 ? `chave|2|${pid}|${n}` : `chave|3|${pid}|${n}|${dias}`);
    try {
      for (const b of LIC_PUBS) {
        const k = await crypto.subtle.importKey('raw', Uint8Array.from(atob(b), c => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
        if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, sig, msg)) return { n, ate: v === 3 ? maisDias(DIA0, dias) : '' };
      }
    } catch (e) { /* navegador sem ECDSA: fica sem liberação */ }
    return null;
  }

  /* modo: 'livre' (tudo), 'amostra' (abertura e aula 1.1) ou 'fechado' (a tela do brinde).
     motivo, no fechado: 'sem' (ninguém neste aparelho), 'conta' (tem painel, mas sem liberação) ou 'venceu'.
     A liberação é SEMPRE conferida aqui, pela assinatura do código (codigoVale): um valor qualquer gravado no aparelho
     não abre o curso. */
  async function entrar() {
    const S = await estadoPainel(), nome = String(S?.perfil?.nome || '').trim().slice(0, 60);
    if (TESTE) return { modo: 'amostra', motivo: 'teste', nome };
    if (!S || S.boasVindas) return { modo: 'fechado', motivo: 'sem', nome };
    if (S.exemplo) return { modo: 'amostra', motivo: 'exemplo', nome };
    const l = await codigoVale(S.pid, S.licenca);
    if (!l) return { modo: 'fechado', motivo: S.pid ? 'conta' : 'sem', nome };
    if (l.ate && hoje() > l.ate) return { modo: 'fechado', motivo: 'venceu', ate: l.ate, nome };
    return { modo: 'livre', ate: l.ate, nome, pid: String(S.pid || ''), painelE: ehObj(S.escola) ? S.escola : null };
  }

  /* ---------- os vídeos: saem do servidor do painel (veja o LEIA-ME, "Vídeos") ----------
     Eles NÃO vão para o git do painel (o repositório é público). A abertura e a aula 1.1 (a amostra) abrem para qualquer
     um, num endereço fixo. As outras aulas pedem ao servidor um endereço que vale de 15 a 20 minutos: o servidor confere a
     liberação (o número do painel e o código) antes de entregar. O servidor é o mesmo do painel (SERVIDOR_PADRAO no
     painel.js, ou o endereço que o painel gravou neste aparelho). */
  const SERVIDOR_PADRAO = 'https://painel-servidor.jgg190310.workers.dev';
  const servidor = () => (lsLer(PREFIXO + 'servidor') || SERVIDOR_PADRAO).replace(/\/+$/, '');
  const AMOSTRA_VIDEO = ['abertura', '1-1'];
  const naoAbriu = (fala, status = 0) => Object.assign(new Error(fala), { fala, status });
  async function pedeLink(id) {
    const S = await estadoPainel(); // a liberação mais nova do aparelho: o painel pode ter renovado com esta página aberta
    if (TESTE || !S || S.exemplo || !S.pid || !S.licenca) throw naoAbriu('Este vídeo é para quem assina o Chave. A transcrição está logo abaixo.', 403);
    let r, d = {};
    try {
      r = await prazo(fetch(servidor() + '/escola/link', { method: 'POST', headers: { 'content-type': 'application/json', 'x-painel': String(S.pid), 'x-licenca': String(S.licenca) }, body: JSON.stringify({ id }) }), 15000);
      d = await r.json().catch(() => ({}));
    } catch (e) { throw naoAbriu('Sem conexão com o servidor do Chave agora, e o vídeo não abriu. Toque para tentar de novo, ou leia a transcrição logo abaixo.'); }
    if (r.ok && d.caminho) return { url: servidor() + d.caminho, validade: Number(d.validade) || 0 };
    if (r.status === 403) throw naoAbriu('Abra o painel para atualizar a sua assinatura e ver o vídeo. A transcrição está logo abaixo.', 403);
    throw naoAbriu('O vídeo não abriu agora. Toque para tentar de novo, ou leia a transcrição logo abaixo.', r.status);
  }
  // o que o tocador recebe: o endereço (amostra) ou a função que pede um endereço novo ao servidor
  /* os vídeos que já estão no servidor. A lista vem de lá (GET /escola/lista, feita pelo servidor/sobe-videos.mjs): um vídeo que
     sobe aparece aqui sozinho, sem mudar código. Sem resposta, vale a última lista deste aparelho. Os sete do começo já estavam
     lá antes da lista; até o vídeo novo deles subir, a legenda e as perguntas são as do vídeo antigo (MIDIA_ANTIGA, em midia.js). */
  const DO_COMECO = ['abertura', '1-1', '2-1', '3-2', '4-2', '5-2', '6-2'], K_VIDEOS = PREFIXO + 'escola:videos', NOVA = { ...(window.MIDIA || {}) };
  let novos = json(lsLer(K_VIDEOS)); if (!ehObj(novos)) novos = {};
  const temVideo = id => !!window.MIDIA[id] && (id in novos || DO_COMECO.includes(id));
  const video = id => (AMOSTRA_VIDEO.includes(id) ? `${servidor()}/escola/v/${id}.mp4${novos[id] ? `?v=${novos[id]}` : ''}` : () => pedeLink(id));
  const legendas = () => { const v = window.MIDIA_ANTIGA || {}; for (const id of Object.keys(v)) window.MIDIA[id] = id in novos ? NOVA[id] : v[id]; }; legendas();
  /* pergunta uma vez, ao abrir, e espera pouco. Devolve true quando a lista mudou */
  async function lista() {
    const r = await prazo(fetch(servidor() + '/escola/lista'), 1200), d = await r.json();
    if (!r.ok || !ehObj(d.videos) || mesmo(d.videos, novos)) return false;
    novos = d.videos; lsGravar(K_VIDEOS, JSON.stringify(novos)); legendas(); return true;
  }

  /* ---------- o progresso ----------
     A escola guarda em K o que tem e a versão do painel em que se baseou (base). O painel junta as duas coisas com o que
     ele tem agora (mescla de três vias, igual à da conta): o que veio de outro aparelho depois da base não some, mesmo
     que esta página esteja parada há horas (aba esquecida, ou a página guardada pelo botão de voltar). */
  // fica só neste aparelho: onde o vídeo parou, a velocidade, a legenda, a análise da foto de capa e o tamanho da letra
  const SO_AQUI = ['tempo', 'vel', 'leg', 'laudo', 'letra'];
  const daConta = E => { const o = {}; for (const k of Object.keys(E)) if (!SO_AQUI.includes(k)) o[k] = E[k]; return o; };
  const doAparelho = E => { const o = {}; for (const k of SO_AQUI) if (k in E) o[k] = E[k]; return o; };
  const copia = x => (x == null ? x : JSON.parse(JSON.stringify(x)));
  function mesmo(a, b) {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && mesmo(a[k], b[k]));
  }
  /* a mesma mescla do painel (painel.js, mesclar): b = base, l = este lado (vence quando os dois mexeram no mesmo valor),
     r = o outro lado. Apagado de um lado e intocado do outro fica apagado. Sem base (undefined), só junta. */
  function mesclar(b, l, r) {
    if (mesmo(l, r)) return l;
    if (b !== undefined && b !== null && mesmo(b, l)) return r;
    if (b !== undefined && b !== null && mesmo(b, r)) return l;
    if (ehObj(l) && ehObj(r)) {
      const bo = ehObj(b) ? b : null, out = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const bv = bo ? bo[k] : undefined;
        if (k in l && k in r) out[k] = mesclar(bv, l[k], r[k]);
        else { const v = k in l ? l[k] : r[k]; if (!(bo && k in bo && mesmo(bv, v))) out[k] = v; }
      }
      return out;
    }
    return l;
  }
  // o que a escola sabe do progresso: o desta página, ou o que o painel trouxe da conta (S.escola), se ainda não houver
  // Na amostra (exemplo do painel e versão de teste) e na tela do brinde, o progresso fica só neste aparelho, à parte.
  const K_AMOSTRA = PREFIXO + 'escola:amostra';
  const ABA = Math.random().toString(36).slice(2, 10); // esta aba: duas abas da escola abertas não apagam o que a outra fez
  let pidAqui = '', modoAqui = 'fechado'; // o número do painel aberto neste aparelho: o progresso de outro painel não se mistura
  let base, baseEm = 0, minhaEm = 0; // base: a versão do painel que esta página já juntou (undefined = não sabe)
  const doPid = k => !!k && ehObj(k.E) && !(k.pid && pidAqui && k.pid !== pidAqui);
  function ler(modo, painelE, pid) {
    modoAqui = modo;
    if (modo !== 'livre') return { E: json(lsLer(K_AMOSTRA)), ap: {} };
    pidAqui = pid || '';
    let k = json(lsLer(K)); if (!doPid(k)) k = null;
    const ap = json(lsLer(K_AP)) || {};
    if (k && k.de === 'painel') { base = copia(k.E); baseEm = Number(k.em) || 0; return { E: k.E, ap }; }
    if (k) { base = 'base' in k ? copia(k.base) : undefined; minhaEm = Number(k.em) || 0; return { E: k.E, ap }; } // mudança desta escola que o painel ainda não pegou
    base = ehObj(painelE) ? copia(painelE) : null;
    return { E: ehObj(painelE) ? painelE : null, ap };
  }
  /* chegou coisa nova em K (o painel trouxe da conta, ou outra aba da escola gravou)? Devolve o progresso junto, ou null */
  function juntar(atual) {
    const k = json(lsLer(K)); if (!doPid(k)) return null;
    if (k.de === 'painel' && Number(k.em) !== baseEm) {
      const j = mesclar(base, atual, k.E); base = copia(k.E); baseEm = Number(k.em) || 0;
      return j;
    }
    if (k.de === 'escola' && k.aba !== ABA && Number(k.em) > minhaEm) { minhaEm = Number(k.em) || 0; return mesclar('base' in k && mesmo(k.base, base) ? base : undefined, atual, k.E); }
    return null;
  }
  /* em 27/12/2026 os dados das ferramentas mudaram de forma (dados.js, migra). Antes de mudar, fica uma cópia do jeito que
     estavam, uma vez só, neste aparelho. Sair da conta no painel apaga (K_ESCOLA + ':antes'). */
  const K_ANTES = PREFIXO + 'escola:antes';
  const antes = E => { if (modoAqui === 'livre' && !lsLer(K_ANTES)) lsGravar(K_ANTES, JSON.stringify({ pid: pidAqui, em: Date.now(), E })); };
  let pega = null, poe = null; // a escola liga: pega() devolve o progresso da página, poe(novo) troca o que é da conta
  function gravar(E, modo) {
    if (modo !== 'livre') return lsGravar(K_AMOSTRA, JSON.stringify(E));
    lsGravar(K_AP, JSON.stringify(doAparelho(E)));
    let d = daConta(E);
    const j = juntar(d);
    if (j && !mesmo(j, d)) { if (poe) poe(copia(j)); d = poe ? daConta(E) : j; }
    const k = json(lsLer(K));
    if (k && doPid(k) && mesmo(k.E, d)) return true; // igual ao que já está: não acorda o painel à toa
    if (k && k.de === 'painel' && mesmo(base, d)) return true; // nada desta página que o painel não tenha
    minhaEm = Math.max(Date.now(), minhaEm + 1);
    const ok = lsGravar(K, JSON.stringify({ v: 2, E: d, base: base === undefined ? undefined : base, em: minhaEm, de: 'escola', pid: pidAqui, aba: ABA }));
    levar();
    return ok;
  }
  function confere() { // a página voltou a aparecer (aba de novo na frente, ou a página guardada pelo botão de voltar)
    if (modoAqui !== 'livre' || !pega) return;
    const E = pega(), d = daConta(E), j = juntar(d);
    if (j && !mesmo(j, d)) poe(copia(j));
    if (j && !mesmo(j, base)) gravar(pega(), 'livre'); // esta página tinha coisa que o painel ainda não tem
  }
  function liga(fnPega, fnPoe) {
    pega = fnPega; poe = fnPoe;
    addEventListener('storage', e => { if (e.key === K && e.newValue) confere(); });
    addEventListener('pageshow', e => { if (e.persisted) confere(); });
    addEventListener('focus', confere);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') confere(); else if (pendente()) levar(0); });
  }

  /* ---------- levar para a conta sem o painel aberto ----------
     Quem entra direto na escola (favorito, atalho) e nunca abre o painel neste aparelho também leva o progresso para a
     conta: se nenhum painel responde neste aparelho, a escola abre o painel escondido (?sinc-escola), que pega o
     progresso, sincroniza e avisa que terminou. */
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel(PREFIXO + 'painel') : null;
  const pendente = () => { const k = json(lsLer(K)); return !!k && k.de === 'escola' && doPid(k); };
  const painelAberto = () => new Promise(ok => {
    if (!canal) return ok(false);
    const id = ABA + Date.now(), f = e => { if (e.data && e.data.eu === id) { canal.removeEventListener('message', f); ok(true); } };
    canal.addEventListener('message', f); canal.postMessage({ quem: id });
    setTimeout(() => { canal.removeEventListener('message', f); ok(false); }, 500);
  });
  let ponte = null, ponteT = 0;
  function levar(ms = 2500) {
    if (TESTE || modoAqui !== 'livre') return;
    clearTimeout(ponteT);
    ponteT = setTimeout(async () => {
      if (ponte || !pendente() || await painelAberto() || ponte) return; // com o painel aberto, ele mesmo leva
      const f = document.createElement('iframe');
      f.hidden = true; f.tabIndex = -1; f.title = 'Guardando o progresso na sua conta'; f.setAttribute('aria-hidden', 'true');
      f.src = PAINEL + '?sinc-escola';
      const fim = () => { removeEventListener('message', msg); clearTimeout(t); f.remove(); if (ponte === f) ponte = null; if (pendente()) levar(8000); };
      const msg = e => { if (e.source === f.contentWindow && e.data && e.data.chave === 'sinc-escola') { ultimoSinc = e.data.r || ''; fim(); } };
      const t = setTimeout(fim, 30000);
      addEventListener('message', msg);
      ponte = f; document.body.append(f);
    }, ms);
  }
  let ultimoSinc = '';

  /* ---------- as fotos das ferramentas: no IndexedDB, para não encher o espaço que o painel usa ----------
     Cada painel (pid) tem as suas: quem entra depois no mesmo aparelho não vê as fotos da casa de outra pessoa.
     Sair da conta e "Apagar tudo e começar do zero", no painel, apagam o banco 'escola' inteiro. */
  const chaveFotos = () => PREFIXO + 'fotos:' + (modoAqui === 'livre' && pidAqui ? pidAqui : 'amostra');
  const fotos = {
    ler: async () => { try { return json(await prazo(idbLer('escola', 'fotos', chaveFotos()), 1500)) || {}; } catch (e) { return {}; } },
    gravar: F => idbGravar('escola', 'fotos', chaveFotos(), JSON.stringify(F)).then(() => true, () => false),
  };

  /* ---------- o que muda entre o painel e o link aberto do João (o escola.js é o mesmo nos dois) ---------- */
  const hero = n => `hero/${n}.webp`;
  const CONVITE = 'Faz parte do Chave, o painel de quem aluga casa por temporada: https://chavetemporada.com.br';
  async function baixar(nome, imagem) {
    const b = await imagem(), u = URL.createObjectURL(b), l = document.createElement('a');
    l.href = u; l.download = nome; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000);
    return true;
  }

  return { LUGAR: 'painel', CONVITE, TESTE, PREFIXO, PAINEL, COMECAR, video, temVideo, lista, hero, baixar, entrar, ler, antes, gravar, liga, confere, fotos, SO_AQUI, codigoVale, LIC_PUBS, mesclar, sinc: () => ultimoSinc };
})();
