// A Escola Chave dentro do painel: quem pode ver, o nome do certificado e onde fica o progresso.
// A escola é outra página no mesmo endereço do painel (painelchave.com.br/escola/). Ela só LÊ o estado do painel
// (o mesmo que o painel guarda no aparelho) e guarda o próprio progresso em PREFIXO + 'escola'. O painel pega esse
// progresso, põe em S.escola e manda para a conta junto com o resto: é assim que ele aparece nos outros aparelhos.
//   { v: 1, E: {...}, em: ms, de: 'escola' }  mudança feita aqui, que o painel ainda vai pegar
//   { v: 1, E: {...}, em: ms, de: 'painel' }  o que o painel tem (veio da conta ou de outro aparelho)
// Quem vê: liberação válida (assinante ou nos 15 dias grátis) vê tudo. O exemplo do painel e a versão de teste
// (/escola/?teste) veem a amostra: a abertura e a aula 1.1. Sem liberação, a tela do brinde.
window.ACESSO = (() => {
  const TESTE = new URLSearchParams(location.search).has('teste');
  const PREFIXO = TESTE ? 'painel-teste:' : 'painel:';
  const PAINEL = TESTE ? '../teste/' : '../';
  const K = PREFIXO + 'escola', K_AP = PREFIXO + 'escola:aparelho', K_PASSE = PREFIXO + 'escola:acesso';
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
     O painel deixa no aparelho o resultado da conta que ele fez (K_PASSE). Se ainda não deixou (painel antigo aberto
     antes desta versão), a escola confere sozinha, com as mesmas chaves públicas. Mudou LIC_PUBS no painel.js? Mude aqui. */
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

  /* modo: 'livre' (tudo), 'amostra' (abertura e aula 1.1) ou 'fechado' (a tela do brinde). motivo, no fechado: 'sem' ou 'venceu' */
  async function entrar() {
    const S = await estadoPainel(), nome = String(S?.perfil?.nome || '').trim().slice(0, 60);
    if (TESTE) return { modo: 'amostra', motivo: 'teste', nome };
    if (!S || S.boasVindas) return { modo: 'fechado', motivo: 'sem', nome };
    if (S.exemplo) return { modo: 'amostra', motivo: 'exemplo', nome };
    let lic = null; const passe = json(lsLer(K_PASSE));
    if (passe && passe.pid === S.pid && passe.licenca === S.licenca) lic = passe.ok ? { ate: String(passe.ate || '') } : null;
    else { const l = await codigoVale(S.pid, S.licenca); lic = l ? { ate: l.ate } : null; }
    if (!lic) return { modo: 'fechado', motivo: 'sem', nome };
    if (lic.ate && hoje() > lic.ate) return { modo: 'fechado', motivo: 'venceu', ate: lic.ate, nome };
    return { modo: 'livre', ate: lic.ate, nome, pid: String(S.pid || ''), painelE: ehObj(S.escola) ? S.escola : null };
  }

  /* ---------- o progresso ---------- */
  // fica só neste aparelho: onde o vídeo parou, a velocidade, a legenda e a análise da foto de capa
  const SO_AQUI = ['tempo', 'vel', 'leg', 'laudo'];
  const daConta = E => { const o = {}; for (const k of Object.keys(E)) if (!SO_AQUI.includes(k)) o[k] = E[k]; return o; };
  const doAparelho = E => { const o = {}; for (const k of SO_AQUI) if (k in E) o[k] = E[k]; return o; };
  // o que a escola sabe do progresso: o desta página, ou o que o painel trouxe da conta (S.escola), se ainda não houver
  // Na amostra (exemplo do painel e versão de teste) e na tela do brinde, o progresso fica só neste aparelho, à parte.
  const K_AMOSTRA = PREFIXO + 'escola:amostra';
  let pidAqui = ''; // o número do painel aberto neste aparelho: o progresso de outro painel não se mistura
  function ler(modo, painelE, pid) {
    if (modo !== 'livre') return { E: json(lsLer(K_AMOSTRA)), ap: {} };
    pidAqui = pid || '';
    let k = json(lsLer(K)); if (k && k.pid && pidAqui && k.pid !== pidAqui) k = null;
    const ap = json(lsLer(K_AP)) || {}, E = k && ehObj(k.E) ? k.E : ehObj(painelE) ? painelE : null;
    return { E, ap };
  }
  let ultimo = '';
  function gravar(E, modo) {
    if (modo !== 'livre') return lsGravar(K_AMOSTRA, JSON.stringify(E));
    lsGravar(K_AP, JSON.stringify(doAparelho(E)));
    const d = daConta(E), txt = JSON.stringify(d);
    if (txt === ultimo) return true;
    const k = json(lsLer(K));
    if (k && JSON.stringify(k.E) === txt) { ultimo = txt; return true; } // igual ao que já está: não acorda o painel à toa
    ultimo = txt;
    return lsGravar(K, JSON.stringify({ v: 1, E: d, em: Date.now(), de: 'escola', pid: pidAqui }));
  }
  // o painel trouxe progresso da conta (outro aparelho) com a escola aberta
  function aoMudar(fn) {
    addEventListener('storage', e => {
      if (e.key !== K || !e.newValue) return;
      const k = json(e.newValue);
      if (!k || k.de !== 'painel' || !ehObj(k.E) || (k.pid && pidAqui && k.pid !== pidAqui)) return;
      ultimo = JSON.stringify(k.E); fn(k.E);
    });
  }

  /* ---------- as fotos das ferramentas: no IndexedDB, para não encher o espaço que o painel usa ---------- */
  const fotos = {
    ler: async () => { try { return json(await prazo(idbLer('escola', 'fotos', PREFIXO + 'fotos'), 1500)) || {}; } catch (e) { return {}; } },
    gravar: F => idbGravar('escola', 'fotos', PREFIXO + 'fotos', JSON.stringify(F)).then(() => true, () => false),
  };

  return { TESTE, PREFIXO, PAINEL, COMECAR, entrar, ler, gravar, aoMudar, fotos, SO_AQUI, codigoVale, LIC_PUBS };
})();
