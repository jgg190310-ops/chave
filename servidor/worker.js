/**
 * Painel do imóvel · servidor (Cloudflare Worker)
 *
 * O painel (painel/index.html) funciona sozinho no aparelho. Este servidor acrescenta:
 *
 *   1. Nuvem: guarda os dados de cada conta CIFRADOS. A chave fica só nos aparelhos do
 *      dono (ela nasce do código da conta); aqui chega tudo embaralhado. É o que deixa
 *      usar o mesmo painel no celular e no computador.
 *   2. Calendários: busca o calendário (.ics) do Airbnb, do Booking e de outros sites,
 *      que o navegador não consegue buscar sozinho.
 *   3. Agenda do painel: publica um .ics com as datas ocupadas de cada imóvel (sem nomes
 *      nem valores), para colar no Airbnb e no Booking e bloquear lá o que foi reservado
 *      por outro canal.
 *   4. IA: escreve o resumo do dia e as sugestões com o Claude. Precisa do secret
 *      ANTHROPIC_API_KEY; sem ele, o resto funciona e o painel usa o resumo por regras.
 *   5. Pagamento: abre a página de pagamento do Mercado Pago (cartão ou Pix), confere o
 *      pagamento quando o Mercado Pago avisa e assina o código que libera o painel.
 *      Precisa do secret MP_ACCESS_TOKEN; sem ele, o painel segue no caminho manual
 *      (Pix pela chave, comprovante e código gerado à mão).
 *
 * Caminhos:
 *   GET    /ping
 *   GET    /cofre/:id?desde=N        header x-cofre-auth
 *   PUT    /cofre/:id                { base, dados }            header x-cofre-auth
 *   DELETE /cofre/:id                                           header x-cofre-auth
 *   PUT    /cofre/:id/senha          { nova, base, dados }      header x-cofre-auth (a senha atual); troca a senha da conta
 *   (em todos os de conta, o header x-cofre-aparelho diz qual aparelho é: os conhecidos seguem entrando com a conta em descanso)
 *   PUT    /cofre/:id/agendas        { agendas: { token: { nome, eventos: [[entrada, saida, canal]] } } }
 *   GET    /agenda/:token.ics?sem=airbnb|booking
 *   GET    /ics?url=https://...
 *   POST   /ia                       { fatos }   headers x-cofre-id, x-cofre-auth, x-painel e x-licenca (só para quem assina: veja assinante())
 *   POST   /assistente               { pergunta, historico, fatos }   mesmos headers: conversa com a Assistente (IA especialista em temporada)
 *   POST   /cofre/:id/publicos       { novos }   header x-cofre-auth, x-painel e x-licenca: endereços novos de link, sorteados aqui
 *   PUT    /cofre/:id/publicos       { tokens, hashes, publicos, remover }   mesmos headers: o que os links do hóspede e da faxineira mostram
 *                                     (402 se os links forem de mais casas do que o plano cobre: nada novo vai ao ar);
 *                                     um link só sai do ar por remover (ou pela data), nunca por faltar na lista
 *   GET    /cofre/:id/respostas?v=N  o que os hóspedes e a faxineira mandaram ({ igual: true } se nada mudou)
 *   POST   /pagar                    { pid, modo, q, plano, licenca, volta }  →  { pedido, url, valor }
 *   POST   /mp/aviso                 aviso do Mercado Pago (webhook)
 *   GET    /liberacao?pedido=ID      →  { situacao: 'aberto' | 'recusado' | 'pago', codigo }
 *   GET    /ping?p=NÚMERO-DO-PAINEL  →  { ..., mp, pagamento, assinatura, teste }: se o pagamento automático vale para aquele painel
 *   POST   /assinar                  { pid, plano, licenca, volta }  →  { assinatura, url }: renovação sozinha no cartão
 *   GET    /assinatura?id=ID         →  { situacao: 'aberta' | 'ativa' | 'pausada' | 'cancelada', proxima, ate, codigo }
 *   POST   /assinatura/cancelar      { id, pid }  →  { ok, canceladas }: a conta vai ser apagada, a renovação no cartão para
 *   POST   /cofre/:id/medida         { contato, contagens, uso, origem }   header x-cofre-auth: o que o dashboard interno conta (nada de hóspede)
 *   POST   /escola/link              { id }   headers x-painel e x-licenca  →  { caminho, validade }: endereço assinado de um vídeo da escola
 *   GET    /escola/v/<id>.mp4?exp=&s=  o vídeo (Range e HEAD); a abertura e a aula 1.1 abrem sem exp e s (veja "os vídeos da Escola Chave")
 *   GET    /escola/lista             →  { videos: { '6-3': desde } }: as aulas que já têm vídeo aqui (o painel pergunta ao abrir a escola)
 *
 * Variáveis (wrangler.toml): ORIGENS, EXIGIR_ASSINATURA, IA_LIMITE_DIA, IA_LIMITE_CONTA, ASSISTENTE_LIMITE_DIA, ASSISTENTE_LIMITE_CONTA, ASSISTENTE_LIMITE_MES,
 *   ASSISTENTE_MODELO (troca o modelo só da Assistente), RESUMO_MODELO (o do resumo do dia) e ASSISTENTE_BUSCA ("nao" desliga a busca na internet).
 * Secrets: ANTHROPIC_API_KEY, MP_ACCESS_TOKEN, ASSISTENTE_PROMPT (o texto do prompt da Assistente, que não fica no repositório público).
 */
import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';
import { sistemaFixo, blocoDados } from './conhecimento.js';

const VERSAO = 4; // 4: Assistente (conversa com a IA). 3: entrar com o código do e-mail. 2: páginas públicas (hóspede e faxineira), indicação e avaliações
const MODELO = 'claude-opus-5-5';
const PEDACO = 100 * 1024;           // os dados cifrados são guardados em pedaços
const MAX_DADOS = 3 * 1024 * 1024;   // limite de uma conta
const MAX_ICS = 2 * 1024 * 1024;
// conta com e-mail e senha: senha errada 10 vezes em 15 minutos e a conta descansa até a janela acabar (adivinhar a senha não rende)
const TRAVA_N = 10, TRAVA_MS = 15 * 60 * 1000, MAX_APARELHOS = 40;
const HOSTS_ICS = [
  'airbnb.com', 'airbnb.com.br', 'airbnb.pt', 'booking.com', 'vrbo.com', 'homeaway.com', 'expedia.com',
  'hotels.com', 'tripadvisor.com', 'google.com', 'googleusercontent.com', 'icloud.com', 'outlook.com',
  'live.com', 'office365.com', 'hostfully.com', 'temporadalivre.com', 'decolar.com', 'hospedin.com', 'stays.net',
];

class Falha extends Error {
  constructor(status, msg, extra = null) { super(msg); this.status = status; this.extra = extra; }
}

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async txt => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(txt))));
const hoje = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10); // dia em Brasília
const ehId = s => /^[a-f0-9]{32}$/.test(s || '');
const ehToken = s => /^[A-Za-z0-9_-]{16,64}$/.test(s || '');
const tokenNovo = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const PUBLICOS_MAX = 150, CUNHADOS_MAX = 200, FOTOS_SAIDAS = 20; // links abertos por conta; links sorteados à espera de uso; limpezas com foto guardada
const RETIRADO_DIAS = 90, LEGADO_MAX = 60; // link tirado do ar: as fotos e a resposta ficam 90 dias para o dono; o painel antigo manda até 60 páginas
const ehData = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

/* a conta não deixou entrar: não existe (404), descansando por senha errada (429, com "trava") ou senha errada (403) */
const recusa = s => (s === 'nova' ? { status: 404 } : s === 'bloqueada' ? { status: 429, trava: true } : { status: 403 });

/* ---------- Durable Object: cada conta, cada agenda e o contador geral são uma instância ---------- */
export class Cofre extends DurableObject {
  /* A senha (ou o código) confere? Com a senha errada 10 vezes em 15 minutos, a conta descansa: quem está chutando não entra
     nem acertando, senão o descanso não seguraria nada. Cada aparelho que entra com a senha certa fica conhecido (por um
     número sorteado nele) e segue sincronizando durante o descanso, para ninguém travar a conta dos outros de propósito.
     O contador não zera quando alguém acerta: a janela é que acaba sozinha. */
  async _situacao(auth, ap) {
    const m = await this.ctx.storage.get(['auth', 'falhas', 'aparelhos']);
    const h = m.get('auth');
    if (!h) return 'nova';
    const f = m.get('falhas') || { n: 0, desde: 0 }, aps = m.get('aparelhos') || [], agora = Date.now();
    const naJanela = agora - f.desde < TRAVA_MS, certo = h === await sha(auth), conhecido = ehToken(ap) && aps.includes(ap);
    if (naJanela && f.n >= TRAVA_N) return certo && conhecido ? 'ok' : 'bloqueada';
    if (!certo) { await this.ctx.storage.put('falhas', naJanela ? { n: f.n + 1, desde: f.desde } : { n: 1, desde: agora }); return 'negada'; }
    if (ehToken(ap) && !conhecido) await this.ctx.storage.put('aparelhos', [...aps, ap].slice(-MAX_APARELHOS));
    return 'ok';
  }
  async _lerDados() {
    const n = (await this.ctx.storage.get('pedacos')) || 0;
    if (!n) return '';
    const chaves = [...Array(n)].map((_, i) => `dados:${i}`);
    const mapa = await this.ctx.storage.get(chaves);
    return chaves.map(k => mapa.get(k) || '').join('');
  }

  /* conta */
  async ler(auth, desde, ap) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const versao = (await this.ctx.storage.get('versao')) || 0, recK = (await this.ctx.storage.get('recK')) || '', adm = !!(await this.ctx.storage.get('recAdm'));
    if (desde && Number(desde) === versao) return { status: 200, versao, igual: true, recK, adm };
    return { status: 200, versao, dados: await this._lerDados(), atualizado: (await this.ctx.storage.get('atualizado')) || 0, recK, adm };
  }
  /* novaAuth: troca de senha. Os dados chegam cifrados já com a senha nova, e a conta passa a conferir por ela, tudo de uma vez. */
  async gravar(auth, base, dados, ap, novaAuth, rec) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok' && (s !== 'nova' || novaAuth)) return recusa(s);
    const versao = (await this.ctx.storage.get('versao')) || 0;
    if (Number(base) !== versao) return { status: 409, versao, dados: await this._lerDados() };
    const pedacos = [];
    for (let i = 0; i < dados.length; i += PEDACO) pedacos.push(dados.slice(i, i + PEDACO));
    const antes = (await this.ctx.storage.get('pedacos')) || 0;
    const novo = { versao: versao + 1, pedacos: pedacos.length, atualizado: Date.now() };
    pedacos.forEach((p, i) => { novo[`dados:${i}`] = p; });
    if (s === 'nova') { novo.auth = await sha(auth); novo.criado = Date.now(); novo.aparelhos = ehToken(ap) ? [ap] : []; }
    if (novaAuth) { novo.auth = await sha(novaAuth); novo.aparelhos = ehToken(ap) ? [ap] : []; } // os outros aparelhos entram de novo, com a senha nova
    if (rec) { novo.rec = rec.rec; novo.recK = rec.recK; if (rec.recAdm) novo.recAdm = rec.recAdm; }
    await this.ctx.storage.put(novo);
    if (rec && !rec.recAdm) await this.ctx.storage.delete('recAdm');
    if (novaAuth && !rec) await this.ctx.storage.delete(['rec', 'recK', 'recAdm']); // a chave de recuperação antiga abriria a senha velha, que não vale mais
    if (antes > pedacos.length) await this.ctx.storage.delete([...Array(antes - pedacos.length)].map((_, i) => `dados:${pedacos.length + i}`));
    return { status: 200, versao: versao + 1 };
  }
  /* Chave de recuperação. rec: a senha-mestre cifrada com a chave de recuperação (só quem tem a chave abre); recK: a chave de
     recuperação cifrada com a senha (para os aparelhos da conta mostrarem a chave e refazerem o rec quando a senha muda).
     O servidor não abre nenhum dos dois. O rec sai sem senha, porque é para quem esqueceu a senha; a chave tem 100 bits
     sorteados, então tentar adivinhar não leva a nada, e mesmo assim cada conta responde no máximo 30 vezes por dia. */
  /* ---- entrar com o código do e-mail ----
     O código tem 6 números, vale 10 minutos e aceita 5 tentativas. No máximo 5 códigos por hora para a mesma conta. */
  async pedirCodigo(hash) {
    const agora = Date.now(), pedidos = ((await this.ctx.storage.get('codPedidos')) || []).filter(t => agora - t < 3600 * 1000);
    if (pedidos.length >= 5) return { status: 429 };
    await this.ctx.storage.put({ codHash: hash, codAte: agora + 10 * 60 * 1000, codTent: 0, codPedidos: [...pedidos, agora] });
    return { status: 200 };
  }
  async conferirCodigo(hash) {
    const m = await this.ctx.storage.get(['codHash', 'codAte', 'codTent']);
    if (!m.get('codHash') || Date.now() > (m.get('codAte') || 0)) return 'vencido';
    if ((m.get('codTent') || 0) >= 5) return 'bloqueado';
    if (m.get('codHash') !== hash) { await this.ctx.storage.put('codTent', (m.get('codTent') || 0) + 1); return 'errado'; }
    await this.ctx.storage.delete(['codHash', 'codAte', 'codTent']); // cada código entra uma vez só
    await this.ctx.storage.put('codOk', Date.now()); // provou agora que recebe o e-mail: vale para guardar a chave logo em seguida
    return 'ok';
  }
  /* a chave da conta (o "mestre"), fechada com o segredo do servidor: é o que deixa entrar só com o código do e-mail */
  async lerMestre() { const m = await this.ctx.storage.get(['auth', 'mestreServ']); return { temConta: !!m.get('auth'), mestreServ: m.get('mestreServ') || '' }; }
  async guardarMestre(mestreServ) { await this.ctx.storage.put({ mestreServ, mestreVerif: true }); }
  /* A chave só é guardada (ou trocada) aqui se a conta já provou que recebe o e-mail: um código confirmado há menos de
     15 minutos, ou uma chave guardada antes por esse caminho. Sem isso, quem criasse uma conta com o e-mail de outra
     pessoa podia deixar a própria chave plantada, e a pessoa, ao entrar com o código, passaria a usar uma chave que não é dela. */
  async gravarMestre(auth, ap, mestreServ) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const m = await this.ctx.storage.get(['mestreVerif', 'codOk']), recente = Date.now() - (m.get('codOk') || 0) < 15 * 60 * 1000;
    if (!m.get('mestreVerif') && !recente) return { status: 428 };
    await this.ctx.storage.put({ mestreServ, mestreVerif: true });
    if (recente) await this.ctx.storage.delete('codOk');
    return { status: 200 };
  }
  async lerRec() {
    const m = await this.ctx.storage.get(['auth', 'rec', 'recAdm']);
    if (!m.get('auth') || !m.get('rec')) return { status: 404 };
    const chave = `recLido:${hoje()}`, n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > 30) return { status: 429 };
    await this.ctx.storage.put(chave, n);
    return { status: 200, rec: m.get('rec'), ...(m.get('recAdm') ? { recAdm: m.get('recAdm') } : {}) };
  }
  async gravarRec(auth, ap, rec, recK, recAdm) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    await this.ctx.storage.put({ rec, recK, ...(recAdm ? { recAdm } : {}) });
    if (!recAdm) await this.ctx.storage.delete('recAdm');
    return { status: 200 };
  }
  async apagar(auth, ap) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return { ...recusa(s), agendas: [], publicos: [] };
    const agendas = (await this.ctx.storage.get('agendas')) || [], publicos = (await this.ctx.storage.get('publicos')) || [];
    const retirados = Object.keys((await this.ctx.storage.get('retirados')) || {}); // links trocados: respostas e fotos de hóspedes vão junto
    await this.ctx.storage.deleteAll();
    return { status: 200, agendas, publicos: [...new Set([...publicos, ...retirados])] };
  }
  async trocarAgendas(auth, tokens, ap) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const antes = (await this.ctx.storage.get('agendas')) || [];
    await this.ctx.storage.put('agendas', tokens);
    return { status: 200, sairam: antes.filter(t => !tokens.includes(t)) };
  }
  async usarIA(auth, limite, ap) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const chave = `ia:${hoje()}`, n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > limite) return { status: 429 };
    await this.ctx.storage.put(chave, n);
    return { status: 200, usadas: n };
  }
  /* uso por número de painel (na instância uso:PID, longe dos dados de pagamento de painel:PID): o mesmo código de liberação copiado em várias contas divide a mesma cota */
  async usarPorPainel(tipo, limiteDia, limiteMes) {
    const dia = hoje(), mes = dia.slice(0, 7), k = `uso:${tipo}`, u = (await this.ctx.storage.get(k)) || {};
    const nd = (u.d === dia ? u.nd || 0 : 0) + 1, nm = (u.m === mes ? u.nm || 0 : 0) + 1;
    if (limiteMes && nm > limiteMes) return { ok: false, motivo: 'mes' };
    if (nd > limiteDia) return { ok: false, motivo: 'dia' };
    await this.ctx.storage.put(k, { d: dia, nd, m: mes, nm });
    return { ok: true };
  }
  async conferirConta(auth, ap) { // só confere a conta (resposta pronta da Assistente não gasta pergunta)
    const s = await this._situacao(auth, ap);
    return s === 'ok' ? { status: 200 } : recusa(s);
  }
  async criadaEm() { return (await this.ctx.storage.get('criado')) || 0; }
  /* resposta pronta da Assistente: uma instância por pergunta genérica (a chave já traz a versão do conhecimento) */
  async lerResposta() {
    const r = await this.ctx.storage.get('resposta');
    if (!r) return null;
    if (!(r.ate > Date.now())) { await this.ctx.storage.delete('resposta'); return null; }
    return r.dados;
  }
  async guardarResposta(dados, ate) { await this.ctx.storage.put('resposta', { dados, ate }); return true; }
  async usarAssistente(auth, limiteDia, limiteMes, ap) { // as perguntas à Assistente têm cota própria: por dia e por mês, para o custo caber no plano
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const dia = hoje(), kd = `as:${dia}`, km = `asm:${dia.slice(0, 7)}`;
    const nd = ((await this.ctx.storage.get(kd)) || 0) + 1, nm = ((await this.ctx.storage.get(km)) || 0) + 1;
    if (nm > limiteMes) return { status: 429, motivo: 'mes' };
    if (nd > limiteDia) return { status: 429, motivo: 'dia' };
    await this.ctx.storage.put({ [kd]: nd, [km]: nm });
    return { status: 200, usadas: nd, restam: Math.max(0, limiteMes - nm) };
  }

  /* agenda pública de um imóvel */
  async publicarAgenda(dono, nome, eventos) {
    const atual = await this.ctx.storage.get('dono');
    if (atual && atual !== dono) return false;
    await this.ctx.storage.put({ dono, nome, eventos, atualizado: Date.now() });
    return true;
  }
  async lerAgenda() {
    const m = await this.ctx.storage.get(['nome', 'eventos', 'atualizado']);
    if (!m.has('eventos')) return null;
    return { nome: m.get('nome') || '', eventos: m.get('eventos') || [], atualizado: m.get('atualizado') || 0 };
  }
  async removerAgenda(dono) {
    const atual = await this.ctx.storage.get('dono');
    if (atual && atual !== dono) return false;
    await this.ctx.storage.deleteAll();
    return true;
  }

  /* pagamento automático: um pedido (ou um painel) guarda poucos campos soltos */
  async guardar(campos) { await this.ctx.storage.put(campos); return true; }
  async marcarUmaVez(chave) { if (await this.ctx.storage.get(chave)) return false; await this.ctx.storage.put(chave, Date.now()); return true; }
  /* o mês grátis na liberação do painel: lê e grava de uma vez, para dois meses ao mesmo tempo não virarem um só */
  async somarMesBonus(baseAte, baseN) {
    const ate0 = (await this.ctx.storage.get('ate')) || baseAte, n = Number(await this.ctx.storage.get('n')) || baseN;
    if (!ate0 || !n) return null;
    const d = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10), inicio = ate0 > d ? ate0 : d;
    const ate = maisMeses(inicio, 1);
    await this.ctx.storage.put({ ate, n, bonusEm: Date.now() });
    return { inicio, ate, n };
  }
  async tirarBonusPendente() { const f = (await this.ctx.storage.get('bonusPendentes')) || []; if (!f.length) return null; await this.ctx.storage.put('bonusPendentes', f.slice(1)); return f[0]; }
  async devolverBonusPendente(b) { const f = (await this.ctx.storage.get('bonusPendentes')) || []; if (!f.some(x => x.pid === b.pid)) await this.ctx.storage.put('bonusPendentes', [b, ...f].slice(0, 24)); }
  async guardarBonusPendente(b) { const f = ((await this.ctx.storage.get('bonusPendentes')) || []).filter(x => x.pid !== b.pid); await this.ctx.storage.put('bonusPendentes', [...f, b].slice(-24)); }
  /* uma cobrança aprovada da assinatura soma um período ao fim da mensalidade, e só uma vez por cobrança. Tudo numa chamada só,
     para duas conferências ao mesmo tempo nunca contarem a mesma cobrança duas vezes. */
  async somarPeriodo(idPag, meses, dia) {
    const ja = (await this.ctx.storage.get('aplicados')) || [];
    if (ja.includes(idPag)) return null;
    const ate = (await this.ctx.storage.get('ate')) || dia;
    const novo = maisMeses(ate > dia ? ate : dia, meses);
    await this.ctx.storage.put({ aplicados: [...ja, idPag].slice(-120), ate: novo });
    return novo;
  }
  async campos() { return Object.fromEntries(await this.ctx.storage.list({ limit: 40 })); }

  /* A chave que assina as liberações nasce aqui, na primeira vez, e nunca sai: quem chama recebe só a assinatura
     e a parte pública (que vai escrita no painel, para ele conferir os códigos). */
  _chaveLic() {
    this._lic ||= (async () => {
      let jwk = await this.ctx.storage.get('lic:priv'), pub = await this.ctx.storage.get('lic:pub');
      if (!jwk || !pub) {
        const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
        pub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)));
        await this.ctx.storage.put({ 'lic:priv': jwk, 'lic:pub': pub });
      }
      return { priv: await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), pub };
    })();
    this._lic.catch(() => { this._lic = null; });
    return this._lic;
  }
  async pubLic() { return (await this._chaveLic()).pub; }
  /* o segredo que assina os endereços dos vídeos da escola: nasce aqui na primeira vez (32 bytes sorteados) e fica guardado.
     Get e put sem nada no meio: o Durable Object não deixa outro pedido entrar entre os dois, então nascem um só. */
  async segredoVideos() {
    let seg = await this.ctx.storage.get('videos:segredo');
    if (!seg) { seg = b64(crypto.getRandomValues(new Uint8Array(32))); await this.ctx.storage.put('videos:segredo', seg); }
    return seg;
  }
  async assinarLic(texto) {
    const { priv } = await this._chaveLic();
    return new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, new TextEncoder().encode(texto)));
  }

  /* contador geral (limite diário da IA para o servidor todo) */
  async contar(chave, limite) {
    const n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > limite) return false;
    await this.ctx.storage.put(chave, n);
    return true;
  }

  /* ---- páginas públicas: o link do hóspede (uma reserva) e o link da faxineira (uma casa) ----
     O dono publica o que a página mostra (sem cifrar: quem abre o link precisa ler), e quem abre o link responde:
     o hóspede com nome, documento e acompanhantes; a faxineira marcando a saída como feita, com fotos. */
  async cunharPublicos(auth, n, ap) { // links novos só nascem aqui: o endereço é sorteado pelo servidor, ninguém escolhe o texto
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    // cada endereço sorteado vale 60 dias (o aparelho usa os de até 30): nenhum é descartado antes, para nunca virar link que não abre
    const agora = Date.now(), livres = ((await this.ctx.storage.get('cunhados')) || []).filter(x => agora - x.em < 60 * 864e5);
    if (livres.length + n > CUNHADOS_MAX) return { status: 429 };
    const novos = [];
    while (novos.length < n) { const x = { t: tokenNovo(), em: agora }; livres.push(x); novos.push(x.t); }
    await this.ctx.storage.put('cunhados', livres);
    return { status: 200, tokens: novos };
  }
  /* tokens: os links que este aparelho conhece (entram os que são da conta). remover: os que o dono tirou do ar. ates: até quando
     cada página vale. Um link que não veio na lista NÃO sai: outro aparelho pode ter criado e este ainda não sabe. */
  async trocarPublicos(auth, { tokens, remover = [], ates = {} }, ap) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const agora = Date.now(), d = hoje();
    const antes = (await this.ctx.storage.get('publicos')) || [], ph = (await this.ctx.storage.get('publicadoH')) || {};
    const cunhados = ((await this.ctx.storage.get('cunhados')) || []).filter(x => agora - x.em < 60 * 864e5);
    const ret = (await this.ctx.storage.get('retirados')) || {}, pubAte = (await this.ctx.storage.get('pubAte')) || {};
    const casaDe = (await this.ctx.storage.get('casaDe')) || {}; // de qual casa é cada página publicada (para o limite de casas do plano)
    const meus = new Set([...antes, ...cunhados.map(x => x.t)]);
    const aceitos = tokens.filter(t => meus.has(t)), recusados = tokens.filter(t => !meus.has(t));
    for (const t of aceitos) if (ehData(ates[t])) pubAte[t] = ates[t];
    const tirar = new Set(remover.filter(t => meus.has(t)));
    // venceu (a página passou do "até") e este aparelho não mandou de novo: sai do ar sozinho
    for (const t of antes) if (pubAte[t] && pubAte[t] < d && !aceitos.includes(t)) tirar.add(t);
    const lista = [...new Set([...antes, ...aceitos])].filter(t => !tirar.has(t));
    if (lista.length > PUBLICOS_MAX) return { status: 413, n: lista.length };
    for (const t of tirar) { ret[t] = { em: agora, desligada: !antes.includes(t) }; delete ph[t]; delete pubAte[t]; } // sorteado e nunca publicado: não tem página para desligar
    // os retirados há mais de 90 dias são apagados de vez (até 30 por vez; o que falhar fica para a próxima)
    const apagar = Object.entries(ret).filter(([, x]) => agora - x.em > RETIRADO_DIAS * 864e5).map(([t]) => t).slice(0, 30);
    const desligar = Object.entries(ret).filter(([t, x]) => !x.desligada && !apagar.includes(t)).map(([t]) => t).slice(0, PUBLICOS_MAX); // tirou do ar: para de abrir já
    const fica = Object.fromEntries(lista.filter(t => t in ph).map(t => [t, ph[t]]));
    const ates2 = Object.fromEntries(lista.filter(t => t in pubAte).map(t => [t, pubAte[t]]));
    const casas = Object.fromEntries(lista.filter(t => t in casaDe).map(t => [t, casaDe[t]]));
    await this.ctx.storage.put({ publicos: lista, cunhados: cunhados.filter(x => !lista.includes(x.t) && !tirar.has(x.t)), publicadoH: fica, retirados: ret, pubAte: ates2, casaDe: casas });
    return { status: 200, aceitos, recusados, lista, ph: fica, casas, desligar, apagar };
  }
  async marcarPublicados(mapa, casas = {}) { // depois de publicar: guarda a marca de cada página, para o painel só mandar o que mudou, e a casa dela
    const lista = (await this.ctx.storage.get('publicos')) || [], ph = (await this.ctx.storage.get('publicadoH')) || {}, casaDe = (await this.ctx.storage.get('casaDe')) || {};
    for (const [t, h] of Object.entries(mapa)) if (lista.includes(t)) { ph[t] = h; if (casas[t]) casaDe[t] = casas[t]; else delete casaDe[t]; }
    await this.ctx.storage.put({ publicadoH: ph, casaDe });
  }
  async soltarPublicos(tokens) { // links de outra conta que entraram na lista por engano: saem sem mexer na página de ninguém
    const lista = (await this.ctx.storage.get('publicos')) || [];
    await this.ctx.storage.put('publicos', lista.filter(t => !tokens.includes(t)));
  }
  async marcarRetirados(desligados, apagados) { // a página do link tirado do ar já não abre (ou já foi apagada de vez)
    const ret = (await this.ctx.storage.get('retirados')) || {};
    for (const t of desligados) if (ret[t]) ret[t].desligada = true;
    for (const t of apagados) delete ret[t];
    await this.ctx.storage.put('retirados', ret);
  }
  async listaPublicos(auth, ap) {
    const s = await this._situacao(auth, ap);
    if (s !== 'ok') return recusa(s);
    const m = await this.ctx.storage.get(['publicos', 'retirados', 'respV']);
    return { status: 200, tokens: m.get('publicos') || [], retirados: Object.keys(m.get('retirados') || {}), respV: m.get('respV') || 0 };
  }
  async novidadePublica() { // o hóspede ou a faxineira mandou alguma coisa: o painel sabe que precisa olhar
    await this.ctx.storage.put('respV', ((await this.ctx.storage.get('respV')) || 0) + 1);
  }
  async publicarPagina(dono, tipo, dados) {
    const m = await this.ctx.storage.get(['dono', 'desligada']);
    if (m.get('dono') && m.get('dono') !== dono) return false;
    if (m.get('desligada')) return false; // link tirado do ar não volta
    await this.ctx.storage.put({ dono, tipo, dados, atualizado: Date.now() });
    return true;
  }
  async desligarPagina(dono) { // sai do ar para quem tem o link; a resposta e as fotos ficam para o dono até serem apagadas
    const atual = await this.ctx.storage.get('dono');
    if (atual && atual !== dono) return false;
    await this.ctx.storage.put('desligada', Date.now());
    return true;
  }
  async lerPagina() {
    const m = await this.ctx.storage.get(['tipo', 'dados', 'resposta', 'feitas', 'desligada', 'dono']);
    if (!m.has('dados') || m.get('desligada')) return null;
    return { tipo: m.get('tipo'), dados: m.get('dados'), resposta: m.get('resposta') || null, feitas: m.get('feitas') || {}, dono: m.get('dono') || '' };
  }
  async responder(resposta, limite) { // o hóspede preencheu (de novo, se quiser corrigir): no máximo `limite` vezes por dia
    const m = await this.ctx.storage.get(['dados', 'tipo', 'desligada']);
    if (!m.has('dados') || m.get('tipo') !== 'h' || m.get('desligada')) return { status: 404 };
    const chave = `resp:${hoje()}`, n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > limite) return { status: 429 };
    await this.ctx.storage.put({ resposta: { ...resposta, em: Date.now() }, [chave]: n });
    return { status: 200 };
  }
  async marcarFeita(saida, obs, fotos, limite) { // a faxineira terminou: data, observação e até 4 fotos (guardadas em pedaços)
    const m = await this.ctx.storage.get(['dados', 'tipo', 'feitas', 'desligada']);
    if (!m.has('dados') || m.get('tipo') !== 'f' || m.get('desligada')) return { status: 404 };
    if (!(m.get('dados').saidas || []).some(x => x.id === saida)) return { status: 404 };
    const chave = `feita:${hoje()}`, n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > limite) return { status: 429 };
    const feitas = m.get('feitas') || {}, antes = feitas[saida]?.fotos || 0;
    const novo = {};
    fotos.forEach((f, i) => { const pedacos = []; for (let k = 0; k < f.length; k += PEDACO) pedacos.push(f.slice(k, k + PEDACO)); novo[`foto:${saida}:${i}:n`] = pedacos.length; pedacos.forEach((p, k) => { novo[`foto:${saida}:${i}:${k}`] = p; }); });
    feitas[saida] = { em: Date.now(), obs, fotos: fotos.length };
    // teto de espaço: só as fotos das últimas FOTOS_SAIDAS limpezas ficam guardadas
    const comFoto = Object.entries(feitas).filter(([, f]) => f.fotos > 0).sort((a, b) => b[1].em - a[1].em), velhas = comFoto.slice(FOTOS_SAIDAS);
    for (const [sid, f] of velhas) { for (let i = 0; i < f.fotos; i++) { const q = (await this.ctx.storage.get(`foto:${sid}:${i}:n`)) || 0; await this.ctx.storage.delete([`foto:${sid}:${i}:n`, ...[...Array(q)].map((_, k) => `foto:${sid}:${i}:${k}`)]); } f.fotos = 0; }
    await this.ctx.storage.put({ ...novo, feitas, [chave]: n });
    for (let i = fotos.length; i < antes; i++) { const q = (await this.ctx.storage.get(`foto:${saida}:${i}:n`)) || 0; await this.ctx.storage.delete([`foto:${saida}:${i}:n`, ...[...Array(q)].map((_, k) => `foto:${saida}:${i}:${k}`)]); }
    return { status: 200, em: feitas[saida].em };
  }
  async lerFoto(dono, saida, i) {
    if ((await this.ctx.storage.get('dono')) !== dono) return '';
    const q = (await this.ctx.storage.get(`foto:${saida}:${i}:n`)) || 0;
    if (!q) return '';
    const chaves = [...Array(q)].map((_, k) => `foto:${saida}:${i}:${k}`), mapa = await this.ctx.storage.get(chaves);
    return chaves.map(k => mapa.get(k) || '').join('');
  }
  async removerPagina(dono) {
    const atual = await this.ctx.storage.get('dono');
    if (atual && atual !== dono) return false;
    await this.ctx.storage.deleteAll();
    return true;
  }
  async lerRespostas(dono) { // o que o dono precisa saber: a resposta do hóspede ou as saídas marcadas pela faxineira
    const m = await this.ctx.storage.get(['tipo', 'resposta', 'feitas', 'dono']);
    if (m.get('dono') !== dono) return null; // a página é de outra conta
    return m.get('tipo') === 'h' ? { tipo: 'h', resposta: m.get('resposta') || null } : m.get('tipo') === 'f' ? { tipo: 'f', feitas: m.get('feitas') || {} } : null;
  }

  /* ---- indicação: um código por conta; quem chega por ele e paga a primeira mensalidade dá um mês grátis a quem indicou ---- */
  async registrarIndicacao(dono, pid) {
    const atual = await this.ctx.storage.get('dono');
    if (atual && atual !== dono) return false;
    if (await this.ctx.storage.get('apagado')) return false; // código de conta apagada não volta: quem tem o link antigo não indica para outra pessoa
    await this.ctx.storage.put({ dono, pid, criado: (await this.ctx.storage.get('criado')) || Date.now() });
    return true;
  }
  async lerIndicacao() { return Object.fromEntries(await this.ctx.storage.list({ limit: 40 })); }
  async apagarIndicacao(dono) { if ((await this.ctx.storage.get('dono')) === dono) { await this.ctx.storage.deleteAll(); await this.ctx.storage.put('apagado', Date.now()); } }
  async reservarBonus(pid) { // o mês deste painel indicado: só uma vez, mesmo que ele assine de novo
    const lista = (await this.ctx.storage.get('indicados')) || [];
    if (!(await this.ctx.storage.get('dono'))) return false;
    const i = lista.findIndex(x => x.pid === pid);
    if (i >= 0 && (lista[i].reservado || lista[i].status === 'bonus')) return false;
    if (i < 0) lista.push({ pid, em: Date.now(), status: 'pagou', reservado: Date.now() }); else lista[i] = { ...lista[i], reservado: Date.now() };
    await this.ctx.storage.put('indicados', lista.slice(-200));
    return true;
  }
  async soltarBonus(pid) { // deu erro antes de dar o mês: libera para tentar de novo
    const lista = (await this.ctx.storage.get('indicados')) || [], i = lista.findIndex(x => x.pid === pid);
    if (i >= 0 && lista[i].status !== 'bonus') { const { reservado, ...resto } = lista[i]; lista[i] = resto; await this.ctx.storage.put('indicados', lista); }
  }
  async anotarIndicado(pid, status) {
    const lista = (await this.ctx.storage.get('indicados')) || [];
    if (!(await this.ctx.storage.get('dono'))) return false; // código que não existe
    const i = lista.findIndex(x => x.pid === pid);
    if (i < 0) lista.push({ pid, em: Date.now(), status });
    else if (lista[i].status !== 'bonus') lista[i] = { ...lista[i], status, ...(status === 'bonus' ? { bonusEm: Date.now() } : {}) };
    await this.ctx.storage.put('indicados', lista.slice(-200));
    return true;
  }

  /* ---- avaliações: nota, comentário e a permissão de mostrar na página ---- */
  async guardarAvaliacao(a) {
    const lista = (await this.ctx.storage.get('lista')) || [];
    const i = lista.findIndex(x => x.conta === a.conta);
    if (i < 0) lista.push(a); else lista[i] = a;
    await this.ctx.storage.put('lista', lista.slice(-500));
    return lista.length;
  }
  async lerAvaliacoes() { return (await this.ctx.storage.get('lista')) || []; }
  async apagarAvaliacao(conta) {
    const lista = (await this.ctx.storage.get('lista')) || [];
    if (lista.some(x => x.conta === conta)) await this.ctx.storage.put('lista', lista.filter(x => x.conta !== conta));
  }

  /* ---- despertador: a assinatura pausada pelo mês grátis da indicação volta a cobrar sozinha ---- */
  async pausarPorBonus(ate) { await this.ctx.storage.put('pausaBonusAte', ate); await this.ctx.storage.setAlarm(ate); }
  async alarm() {
    const ate = await this.ctx.storage.get('pausaBonusAte');
    if (!ate) return;
    if (Date.now() < ate - 60000) { await this.ctx.storage.setAlarm(ate); return; }
    const a = Object.fromEntries(await this.ctx.storage.list({ limit: 40 }));
    if (a.mpAssinatura && this.env.MP_ACCESS_TOKEN && a.status !== 'cancelada') {
      try {
        const sub = await mercadoPago(this.env, 'GET', `/preapproval/${encodeURIComponent(a.mpAssinatura)}`);
        if (sub && sub.status === 'cancelled') await this.ctx.storage.put({ status: 'cancelada', canceladaEm: Date.now() }); // a pessoa cancelou no Mercado Pago: não religa
        else if (sub && sub.status === 'paused') await mercadoPago(this.env, 'PUT', `/preapproval/${encodeURIComponent(a.mpAssinatura)}`, { status: 'authorized' });
      } catch (e) { // o Mercado Pago não respondeu: tenta de novo em 6 horas, por até 7 dias
        const t = (Number(a.voltaTentativas) || 0) + 1;
        if (t < 28) { await this.ctx.storage.put('voltaTentativas', t); await this.ctx.storage.setAlarm(Date.now() + 6 * 3600 * 1000); return; }
        console.error('assinatura pausada pelo bônus não voltou a cobrar', a.mpAssinatura, String(e));
      }
    }
    // chegou outro mês grátis enquanto o Mercado Pago respondia: a pausa nova vale (pausa de novo, se der) e o alarme vai para ela
    const depois = await this.ctx.storage.get('pausaBonusAte');
    if (depois && depois !== ate && depois > Date.now() + 3600 * 1000) {
      if (a.mpAssinatura && this.env.MP_ACCESS_TOKEN && a.status !== 'cancelada') { try { await mercadoPago(this.env, 'PUT', `/preapproval/${encodeURIComponent(a.mpAssinatura)}`, { status: 'paused' }); } catch (e) { console.error('pausa do bônus novo falhou', String(e)); } }
      await this.ctx.storage.delete('voltaTentativas'); await this.ctx.storage.setAlarm(depois); return;
    }
    await this.ctx.storage.delete(['pausaBonusAte', 'voltaTentativas']);
    await this.ctx.storage.put({ bonusVoltou: Date.now(), buscado: 0 });
  }
}

/* recAdm: a mesma chave de recuperação, fechada com a chave pública do suporte da Chave (ECDH P-256). Só o arquivo da chave
   mestra, que fica fora do servidor e do GitHub, abre. É o que deixa o suporte mandar a chave pelo WhatsApp para quem perdeu tudo. */
const admOk = x => x === undefined || x === '' || (typeof x === 'string' && /^a1\.[A-Za-z0-9+/=]{80,100}\.[A-Za-z0-9+/=]{16}\.[A-Za-z0-9+/=]{40,400}$/.test(x));
const recOk = x => typeof x === 'string' && /^[gp]1\.[A-Za-z0-9+/=]{8,40}\.[A-Za-z0-9+/=]{16,2000}$/.test(x); // um texto cifrado do painel, pequeno
const instancia = (env, nome) => env.COFRES.get(env.COFRES.idFromName(nome));
const MUITAS = 'Muitas tentativas com a senha errada. Espere 15 minutos e tente de novo.';
/* ---------- dashboard interno ----------
   A coleta (dashboard/coleta) é outro servidor, ligado por service binding. Ela nunca segura quem está usando: o aviso vai
   depois da resposta, e se ela falhar ou não existir, nada muda aqui. */
function avisarColeta(env, ctx, metodo, ...dados) {
  if (env.COLETA) ctx.waitUntil((async () => { try { await env.COLETA[metodo](...dados); } catch (e) { console.error('coleta:', metodo, String(e)); } })());
}
/* só passa o que o dashboard usa: contato, contagens e quais ferramentas foram abertas. Nome de casa, hóspede, valor e data não passam. */
async function medidaLimpa(c, id) {
  const s = (v, n) => String(v ?? '').trim().slice(0, n), n = v => (Number.isInteger(v) && v >= 0 ? Math.min(v, 100000) : null), o = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const ct = o(c.contato), cg = o(c.contagens), og = o(c.origem), email = s(ct?.email, 120).toLowerCase();
  return {
    painel: s(c.painel, 8).toUpperCase(), login: c.login === true, interno: c.interno === true, ref: ehPedido(c.ref) ? c.ref : '',
    ...(ct ? { contato: { nome: s(ct.nome, 80), whatsapp: s(ct.whatsapp, 20), email: emailOk(email) && (await idDaConta(email)) === id ? email : '' } } : {}), // o e-mail tem que ser o desta conta
    ...(cg ? { contagens: { casas: n(cg.casas), calendarios: n(cg.calendarios), reservas: n(cg.reservas) } } : {}),
    ...(og ? { origem: { utm_source: s(og.utm_source, 80), utm_medium: s(og.utm_medium, 80), utm_campaign: s(og.utm_campaign, 80), gclid: og.gclid === true, ind: og.ind === true, ref: s(og.ref, 100), app: s(og.app, 20) } } : {}),
    ...(o(c.uso) ? { uso: Object.fromEntries(Object.entries(c.uso).slice(0, 12).filter(([k, v]) => /^[a-z0-9]{1,20}$/.test(k) && n(v)).map(([k, v]) => [k, n(v)])) } : {}),
  };
}
const DESLIGADO = 'O pagamento automático ainda não foi ligado neste servidor.';
const NAO_CONFERE = 'O código ou a senha desta conta não confere.';

/* ---------- respostas ---------- */
function origemOk(req, env) {
  const o = req.headers.get('origin');
  const lista = String(env.ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean);
  return o && lista.includes(o) ? o : null;
}
function cors(req, env) {
  const o = origemOk(req, env);
  return o ? {
    'access-control-allow-origin': o,
    'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'content-type, x-cofre-id, x-cofre-auth, x-cofre-aparelho, x-painel, x-licenca',
    'access-control-max-age': '86400',
    vary: 'origin',
  } : { vary: 'origin' };
}
const json = (req, env, corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(req, env) } });

/* lê o corpo do pedido até `max` bytes: passou disso, recusa sem ler o resto (antes lia tudo e só depois conferia) */
async function lerTexto(req, max) {
  const grande = () => new Falha(413, 'Os dados passaram do tamanho que o servidor guarda.');
  if (Number(req.headers.get('content-length') || 0) > max) throw grande();
  if (!req.body) return '';
  const leitor = req.body.getReader(), partes = [];
  let n = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { try { await leitor.cancel(); } catch (e) { /* já saiu */ } throw grande(); }
    partes.push(value);
  }
  const tudo = new Uint8Array(n);
  let i = 0;
  for (const x of partes) { tudo.set(x, i); i += x.byteLength; }
  return new TextDecoder().decode(tudo);
}
async function corpoJSON(req, max) {
  const txt = await lerTexto(req, max);
  try { return JSON.parse(txt || '{}'); } catch (e) { throw new Falha(400, 'Pedido em formato errado.'); }
}

/* ---------- entrar com o código do e-mail ----------
   O mestre de cada conta (de onde saem o segredo de acesso e a chave que cifra os dados) fica guardado aqui, fechado com o
   secret CHAVE_CONTAS. Quem confirma o código recebe o mestre e entra em qualquer aparelho. */
const codigoLigado = env => !!(env.EMAIL_API_KEY && env.CHAVE_CONTAS);
const b64p = u => btoa(String.fromCharCode(...u));
const deB64p = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function chaveServ(env) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('painel:contas:' + env.CHAVE_CONTAS));
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function cifrarServ(env, txt) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), k = await chaveServ(env);
  return `s1.${b64p(iv)}.${b64p(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(txt))))}`;
}
async function decifrarServ(env, s) {
  const [, iv, ct] = String(s || '').split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64p(iv) }, await chaveServ(env), deB64p(ct)));
}
const emailOk = e => /^[^\s@]{1,64}@[^\s@]{1,100}\.[^\s@]{2,}$/.test(e);
const idDaConta = (email, teste) => sha((teste ? 'painel-teste:' : 'painel:') + 'conta:' + email).then(h => h.slice(0, 32)); // o mesmo número que o painel calcula
const novoCodigo = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
const hashCodigo = (env, id, codigo) => sha(`codigo:${env.CHAVE_CONTAS}:${id}:${codigo}`);
/* o e-mail com o código. EMAIL_PROVEDOR: "brevo" (padrão) ou "resend"; EMAIL_DE: o remetente; EMAIL_API_BASE: só nos testes. */
async function enviarCodigo(env, email, codigo) {
  const prov = String(env.EMAIL_PROVEDOR || 'brevo').toLowerCase(), de = String(env.EMAIL_DE || 'Chave <nao-responda@chavetemporada.com.br>');
  const m = /^(.*?)\s*<([^>]+)>$/.exec(de), nomeDe = m ? m[1].trim() || 'Chave' : 'Chave', emailDe = m ? m[2].trim() : de.trim();
  const bonito = `${codigo.slice(0, 3)} ${codigo.slice(3)}`, assunto = `Seu código do Chave: ${bonito}`;
  const texto = `Oi!\n\nSeu código para entrar no Chave é ${bonito}. Ele vale por 10 minutos.\n\nSe não foi você que pediu, pode ignorar este e-mail.\n\nChave, o painel do imóvel de temporada\nchavetemporada.com.br`;
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#191813"><p style="font-size:15px">Oi!</p><p style="font-size:15px">Seu código para entrar no <b>Chave</b> é:</p><p style="font-size:34px;font-weight:700;letter-spacing:.12em;margin:18px 0;color:#191813">${bonito}</p><p style="font-size:15px">Ele vale por 10 minutos.</p><p style="font-size:13px;color:#5C594F">Se não foi você que pediu, pode ignorar este e-mail.</p><p style="font-size:13px;color:#5C594F">Chave, o painel do imóvel de temporada · chavetemporada.com.br</p></div>`;
  const base = String(env.EMAIL_API_BASE || (prov === 'resend' ? 'https://api.resend.com' : 'https://api.brevo.com')).replace(/\/+$/, '');
  const req = prov === 'resend'
    ? { url: base + '/emails', headers: { authorization: `Bearer ${env.EMAIL_API_KEY}` }, corpo: { from: `${nomeDe} <${emailDe}>`, to: [email], subject: assunto, text: texto, html } }
    : { url: base + '/v3/smtp/email', headers: { 'api-key': env.EMAIL_API_KEY }, corpo: { sender: { name: nomeDe, email: emailDe }, to: [{ email }], subject: assunto, textContent: texto, htmlContent: html } };
  let res;
  try { res = await fetch(req.url, { method: 'POST', headers: { 'content-type': 'application/json', ...req.headers }, body: JSON.stringify(req.corpo), signal: AbortSignal.timeout(15000) }); }
  catch (e) { throw new Falha(502, 'Não consegui mandar o e-mail agora. Tente de novo em instantes.'); }
  if (!res.ok) { console.error('email', prov, res.status, (await res.text().catch(() => '')).slice(0, 300)); throw new Falha(502, 'O envio do e-mail falhou. Tente de novo em instantes.'); }
}

/* ---------- calendários de fora ---------- */
function hostPermitido(host) {
  host = String(host || '').toLowerCase();
  return HOSTS_ICS.some(h => host === h || host.endsWith('.' + h));
}
async function buscarICS(url) {
  let u;
  try { u = new URL(url); } catch (e) { throw new Falha(400, 'Esse link não parece um endereço de calendário.'); }
  if (u.protocol !== 'https:' || !hostPermitido(u.hostname)) throw new Falha(400, 'Esse link não é de um calendário do Airbnb, do Booking ou de outro site conhecido.');
  let r;
  for (let saltos = 0; ; saltos++) { // segue os redirecionamentos um a um: cada endereço tem de ser https e de um site conhecido
    try { r = await fetch(u.toString(), { headers: { 'user-agent': 'PainelImovel/1 (calendario)', accept: 'text/calendar, */*' }, redirect: 'manual', signal: AbortSignal.timeout(20000) }); }
    catch (e) { throw new Falha(504, 'O site do calendário não respondeu. Tente de novo daqui a pouco.'); }
    if (r.status < 300 || r.status > 399 || !r.headers.get('location')) break;
    if (saltos >= 5) throw new Falha(502, 'O link do calendário redireciona demais.');
    try { u = new URL(r.headers.get('location'), u); } catch (e) { throw new Falha(400, 'O link levou para outro site.'); }
    if (u.protocol !== 'https:' || !hostPermitido(u.hostname)) throw new Falha(400, 'O link levou para outro site.');
  }
  if (r.status === 404 || r.status === 410) throw new Falha(404, 'O site diz que esse calendário não existe mais. Gere o link de novo na plataforma.');
  if (!r.ok) throw new Falha(502, `O site do calendário respondeu com erro ${r.status}.`);
  const txt = await r.text();
  if (txt.length > MAX_ICS) throw new Falha(413, 'Esse calendário é grande demais.');
  if (!/BEGIN:VCALENDAR/i.test(txt)) throw new Falha(422, 'O link não devolveu um calendário. Confira se copiou o link de exportar (.ics).');
  return txt;
}

/* ---------- páginas públicas: só os campos conhecidos, cortados no tamanho ---------- */
const comoChamarTexto = n => String(n || '').trim().split(/\s+/)[0].slice(0, 40); // só o primeiro nome
function limparPublico(tipo, d) {
  d = d && typeof d === 'object' ? d : {};
  const s = (v, n) => String(v ?? '').trim().slice(0, n), casa = d.casa && typeof d.casa === 'object' ? d.casa : {};
  const base = { nome: s(casa.nome, 60), endereco: s(casa.endereco, 120), cidade: s(casa.cidade, 60), dono: s(casa.dono, 40), fone: s(casa.fone, 20) };
  if (tipo === 'h' && d.cancelada) return { casa: { nome: base.nome, cidade: base.cidade, dono: base.dono, fone: base.fone }, entrada: ehData(d.entrada) ? d.entrada : '', saida: ehData(d.saida) ? d.saida : '', hospede: s(d.hospede, 80), pessoas: 0, cancelada: true, ate: ehData(d.ate) ? d.ate : '' };
  if (tipo === 'h') return { casa: { ...base, regras: s(casa.regras, 1500), wifi: s(casa.wifi, 60), wifiSenha: s(casa.wifiSenha, 60), entradaHora: s(casa.entradaHora, 5), saidaHora: s(casa.saidaHora, 5) }, entrada: ehData(d.entrada) ? d.entrada : '', saida: ehData(d.saida) ? d.saida : '', hospede: s(d.hospede, 80), pessoas: Math.max(0, Math.min(99, Number(d.pessoas) || 0)), ate: ehData(d.ate) ? d.ate : '' };
  const saidas = (Array.isArray(d.saidas) ? d.saidas : []).slice(0, 60).map(x => ({ id: s(x?.id, 40), data: ehData(x?.data) ? x.data : '', hora: s(x?.hora, 5), hospede: s(x?.hospede, 40), pessoas: Math.max(0, Math.min(99, Number(x?.pessoas) || 0)), proxima: ehData(x?.proxima) ? x.proxima : '' })).filter(x => x.id && x.data);
  return { casa: base, saidas, ate: ehData(d.ate) ? d.ate : '' };
}

/* A casa que a página mostra, para o limite de casas do plano: o nome, sem acento, maiúscula nem espaço. Página de reserva
   cancelada não conta (só diz que a reserva caiu). Duas casas só contam como uma se os links mostrarem o mesmo nome. */
const casaDoLink = (tipo, d) => (tipo === 'h' && d?.cancelada ? '' : String(d?.casa?.nome ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60));
/* O limite de casas do plano, conferido de novo aqui (o painel já trava acima dele). Conta as casas dos links que o painel
   mandou nesta vez: a página que veio agora, pela casa dela; a que não mudou (a marca bate com a publicada), pela casa
   guardada; a que vai mudar e ainda não veio (o painel manda em partes) fica de fora, para a troca do nome de uma casa não
   travar no meio. Sem limite: liberação sem número de casas (a antiga, "sempre", e a de mais de 10) ou pedido sem código válido. */
function foraDoPlano(quem, r, pedidos, casaNova, hashes) {
  const plano = quem.pid && Number.isFinite(quem.n) && quem.n < 255 ? quem.n : 0;
  if (!plano) return null;
  const casas = new Set();
  for (const t of r.lista) {
    if (!pedidos.has(t)) continue;
    if (t in casaNova) { if (casaNova[t]) casas.add(casaNova[t]); continue; }
    const h = typeof hashes[t] === 'string' ? hashes[t].slice(0, 40) : '';
    if (r.casas?.[t] && h && r.ph?.[t] === h) casas.add(r.casas[t]);
  }
  if (casas.size <= plano) return null;
  return { plano, casas: casas.size, frase: `O seu plano cobre ${plano === 1 ? '1 casa' : `${plano} casas`}, e os links são de ${casas.size} casas. Para publicar, mude de plano em Ajustes.` };
}

/* ---------- agenda do painel em .ics ---------- */
const icsTexto = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, ' ').slice(0, 120);
function montarICS(token, ag, sem) {
  const agora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Painel do imovel//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsTexto(ag.nome || 'Painel do imóvel')}`];
  for (const ev of ag.eventos || []) {
    const [entrada, saida, canal] = ev;
    if (!ehData(entrada) || !ehData(saida) || saida <= entrada) continue;
    if (sem && canal === sem) continue;
    linhas.push('BEGIN:VEVENT', `UID:${token.slice(0, 8)}-${entrada}-${saida}@painel-imovel`, `DTSTAMP:${agora}`,
      `DTSTART;VALUE=DATE:${entrada.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${saida.replace(/-/g, '')}`, 'SUMMARY:Reservado', 'TRANSP:OPAQUE', 'END:VEVENT');
  }
  linhas.push('END:VCALENDAR');
  return linhas.join('\r\n') + '\r\n';
}

/* ---------- IA ---------- */
const SISTEMA = `Você é a assistente de gestão de um painel usado por donos de imóveis de temporada no Brasil (casas, chalés e apartamentos alugados pelo Airbnb, pelo Booking e por reserva direta). Todo dia você escreve para o dono um resumo curto do que importa e até três sugestões práticas.

Você recebe os fatos do dia em JSON, já calculados pelo painel. Use só esses fatos: não invente números, nomes, datas nem reservas, e não refaça contas que o painel já fez. O que não estiver nos fatos fica de fora.

O resumo:
- De 2 a 4 frases em português do Brasil, num tom direto e cordial, falando com o dono por "você".
- Comece pelo que acontece hoje e amanhã (entradas, saídas, limpezas) e pelo que pede ação (pagamento faltando, limpeza não marcada, conta vencendo, datas em conflito).
- Feche com uma frase sobre o mês: valor das reservas, ocupação e, se houver meta, quanto falta ou se já passou.
- Escreva valores como R$ 1.234 (sem centavos) e datas como "sex, 11 dez", "hoje" ou "amanhã".
- Texto corrido: sem listas, títulos, emojis ou markdown.

As sugestões (campo "dicas"):
- De zero a três frases curtas. Cada uma é uma ação concreta para hoje ou para esta semana, ligada a um fato do JSON. Por exemplo: cobrar o restante de um hóspede que ainda deve; marcar a limpeza de uma saída sem limpeza; dar uma diária especial ou divulgar noites livres perto de um feriado ou fim de semana; pagar uma conta que vence logo.
- Não repita nas dicas a mesma frase do resumo.
- Se não houver nada útil para sugerir, devolva a lista vazia.`;

const ESQUEMA = {
  type: 'object',
  properties: {
    resumo: { type: 'string' },
    dicas: { type: 'array', items: { type: 'string' } },
  },
  required: ['resumo', 'dicas'],
  additionalProperties: false,
};

async function pedirIA(env, fatos) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1 });
  let resp;
  try {
    const modeloR = env.RESUMO_MODELO || MODELO;
    resp = await client.beta.messages.create({
      model: modeloR,
      max_tokens: 16000,
      // o plano B automático não existe no Haiku (a API recusaria o pedido); nos outros modelos fica ligado
      ...(/haiku/i.test(modeloR) ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
      system: SISTEMA,
      messages: [{ role: 'user', content: `Fatos de hoje, em JSON:\n${JSON.stringify(fatos)}` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new Falha(500, 'A chave da IA no servidor não vale. Confira o ANTHROPIC_API_KEY.');
    if (e instanceof Anthropic.RateLimitError) throw new Falha(429, 'A IA está ocupada. Tente de novo em alguns minutos.');
    if (e instanceof Anthropic.BadRequestError) throw new Falha(502, `A IA recusou o pedido: ${e.message}`);
    if (e instanceof Anthropic.APIError) throw new Falha(502, 'A IA não respondeu agora. Tente de novo mais tarde.');
    throw new Falha(502, 'Não deu para falar com a IA agora.');
  }
  if (resp.stop_reason === 'refusal') throw new Falha(502, 'A IA não escreveu o resumo desta vez.');
  const txt = resp.content.filter(b => b.type === 'text').map(b => b.text).join('');
  let saida;
  try { saida = JSON.parse(txt); } catch (e) { throw new Falha(502, 'A resposta da IA veio incompleta. Tente de novo.'); }
  return {
    resumo: String(saida.resumo || '').trim(),
    dicas: (Array.isArray(saida.dicas) ? saida.dicas : []).map(d => String(d).trim()).filter(Boolean).slice(0, 3),
    modelo: resp.model,
  };
}

/* ---------- Assistente (conversa) ----------
   O painel manda a pergunta, as últimas trocas e os dados do dono (já calculados no aparelho, porque aqui eles só chegam cifrados).
   O prompt está em conhecimento.js: o texto do João, mais o complemento do painel. O Claude responde com um JSON que o painel desenha
   (número em destaque, lista, texto pronto, botão do Google Maps, próximas perguntas) e pode pesquisar na internet para achar
   prestador de serviço, loja ou regra atual. A busca e o formato de resposta garantido pela API não andam juntos (a busca traz
   citações), então o JSON vem por instrução e é lido com cuidado: se vier fora do formato, o texto é entregue como veio. */
const limpoA = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const normUrl = u => String(u || '').trim().replace(/#.*$/, '').replace(/\/+$/, '').toLowerCase();
const hostDe = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const BUSCA_WEB = { type: 'web_search_20260318', name: 'web_search', max_uses: 2, user_location: { type: 'approximate', country: 'BR', timezone: 'America/Sao_Paulo' } };

/* As páginas que a busca trouxe: primeiro as que a resposta citou, depois as outras. Só endereço http(s), sem repetir. */
function fontesDaBusca(blocos) {
  const citadas = [], achadas = [];
  const anda = x => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { x.forEach(anda); return; }
    if (x.type === 'web_search_result_location' && x.url) citadas.push(x);
    else if (x.type === 'web_search_result' && x.url) achadas.push(x);
    if (x.content && typeof x.content === 'object') anda(x.content);
    if (Array.isArray(x.citations)) anda(x.citations);
  };
  anda(blocos);
  const out = [], vistos = new Set();
  for (const f of [...citadas, ...achadas]) {
    const url = String(f.url || '');
    if (!/^https?:\/\//i.test(url) || vistos.has(normUrl(url))) continue;
    vistos.add(normUrl(url));
    out.push({ url: url.slice(0, 500), titulo: limpoA(f.title, 120) || hostDe(url) });
  }
  return out;
}
/* O texto da resposta é o que vem depois da última busca (antes dela pode haver uma frase solta). */
function textoFinal(blocos) {
  let ult = -1;
  blocos.forEach((b, i) => { if (b.type === 'server_tool_use' || /_tool_result$/.test(b.type || '')) ult = i; });
  const depois = blocos.slice(ult + 1).filter(b => b.type === 'text').map(b => b.text).join('');
  return depois.trim() ? depois : blocos.filter(b => b.type === 'text').map(b => b.text).join('');
}
function lerJSONdaResposta(txt) {
  const s = String(txt || ''), i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i >= 0 && j > i) { try { const o = JSON.parse(s.slice(i, j + 1)); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch (e) { /* não é JSON: vale o texto */ } }
  return null;
}

async function pedirAssistente(env, { pergunta, historico, fatos }) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1 });
  // as trocas anteriores entram como mensagens; a última é sempre a pergunta de agora
  const msgs = [];
  for (const h of historico) {
    const papel = h.papel === 'ia' ? 'assistant' : 'user';
    if (msgs.length && msgs[msgs.length - 1].role === papel) msgs[msgs.length - 1].content += '\n' + h.texto; else msgs.push({ role: papel, content: h.texto });
  }
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  // se a pergunta anterior ficou sem resposta (deu erro), as duas vão juntas, sem perder nada
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs[msgs.length - 1].content += '\n' + pergunta; else msgs.push({ role: 'user', content: pergunta });

  const comBusca = String(env.ASSISTENTE_BUSCA || '').toLowerCase() !== 'nao';
  const modeloA = env.ASSISTENTE_MODELO || MODELO;
  const base = {
    model: modeloA,
    max_tokens: 8000,
    // o plano B automático não existe no Haiku (a API recusaria o pedido); nos outros modelos fica ligado
    ...(/haiku/i.test(modeloA) ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
    output_config: { effort: 'medium' },
    // a parte fixa é igual para todo mundo e fica em cache; os dados do dono ficam em cache durante a conversa dele
    system: [
      { type: 'text', text: sistemaFixo(env.ASSISTENTE_PROMPT), cache_control: { type: 'ephemeral' } },
      { type: 'text', text: blocoDados(fatos, { busca: comBusca }), cache_control: { type: 'ephemeral' } },
    ],
    ...(comBusca ? { tools: [BUSCA_WEB] } : {}),
  };
  const blocos = [];
  let resp, conversa = msgs, container = null;
  try {
    // a busca roda nos servidores da Anthropic; uma busca demorada devolve "pause_turn" e continua de onde parou quando a resposta volta como veio
    for (let volta = 0; volta < 4; volta++) {
      resp = await client.beta.messages.create({ ...base, messages: conversa, ...(container ? { container } : {}) });
      blocos.push(...resp.content);
      if (resp.container?.id) container = resp.container.id;
      if (resp.stop_reason !== 'pause_turn') break;
      conversa = [...conversa, { role: 'assistant', content: resp.content }];
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new Falha(500, 'A chave da IA no servidor não vale. Confira o ANTHROPIC_API_KEY.');
    if (e instanceof Anthropic.RateLimitError) throw new Falha(429, 'A Assistente está ocupada. Tente de novo em alguns minutos.');
    if (e instanceof Anthropic.BadRequestError) throw new Falha(502, `A IA recusou o pedido: ${e.message}`);
    if (e instanceof Anthropic.APIError) throw new Falha(502, 'A Assistente não respondeu agora. Tente de novo mais tarde.');
    throw new Falha(502, 'Não deu para falar com a Assistente agora.');
  }
  if (resp.stop_reason === 'refusal') throw new Falha(502, 'A Assistente não pôde responder isso. Tente de outro jeito.');
  if (resp.stop_reason === 'pause_turn') throw new Falha(502, 'A busca demorou demais. Tente de novo.');
  const txt = textoFinal(blocos);
  if (resp.stop_reason === 'max_tokens' && !lerJSONdaResposta(txt)) throw new Falha(502, 'A resposta ficou longa demais. Peça uma parte de cada vez.');
  const o = lerJSONdaResposta(txt) || { texto: txt.replace(/```(json)?/g, '').trim() };
  if (!limpoA(o.texto, 10) && !limpoA(o.mensagem, 10)) throw new Falha(502, 'A resposta da Assistente veio vazia. Tente de novo.');
  const fontes = fontesDaBusca(blocos);
  // link de item da lista só vale se a página veio mesmo da busca (o mesmo endereço, ou a página achada daquele site): a IA não cria link
  const linkValido = link => {
    const l = normUrl(link);
    if (!/^https?:\/\//.test(l)) return '';
    const igual = fontes.find(f => normUrl(f.url) === l);
    if (igual) return igual.url;
    const h = hostDe(l), doSite = h && fontes.find(f => hostDe(f.url) === h);
    return doSite ? doSite.url : '';
  };
  const d = o.destaque && typeof o.destaque === 'object' ? o.destaque : {};
  const lista = (Array.isArray(o.lista) ? o.lista : []).slice(0, 6).map(i => ({ titulo: limpoA(i?.titulo, 90), subtitulo: limpoA(i?.subtitulo, 140), valor: limpoA(i?.valor, 40), quando: limpoA(i?.quando, 20), link: linkValido(i?.link) })).filter(i => i.titulo);
  // das páginas da busca, voltam até 8: primeiro as que a lista usa, depois as citadas no texto, depois as outras
  const usadas = new Set(lista.map(i => normUrl(i.link)).filter(Boolean));
  const fontesOrdenadas = [...fontes.filter(f => usadas.has(normUrl(f.url))), ...fontes.filter(f => !usadas.has(normUrl(f.url)))];
  return {
    texto: limpoA(o.texto, 2500),
    destaque: { rotulo: limpoA(d.rotulo, 60), valor: limpoA(d.valor, 40), detalhe: limpoA(d.detalhe, 140), percentual: (() => { const n = Number(String(d.percentual ?? '').replace('%', '').replace(',', '.')); return d.percentual !== '' && d.percentual != null && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : null; })(), percentual_rotulo: limpoA(d.percentual_rotulo, 30) },
    lista_titulo: limpoA(o.lista_titulo, 40),
    lista,
    mensagem: limpoA(o.mensagem, 9000),
    mapa: limpoA(o.mapa, 80).replace(/\s+/g, ' '),
    sugestoes: (Array.isArray(o.sugestoes) ? o.sugestoes : []).slice(0, 3).map(x => limpoA(x, 60)).filter(Boolean),
    fontes: fontesOrdenadas.slice(0, 8),
    modelo: resp.model,
    // só para o servidor decidir se guarda a resposta pronta (sai antes de ir para o painel)
    _generica: o.generica === true && !blocos.some(b => b.type === 'server_tool_use') && !fontes.length,
  };
}

/* ---------- respostas prontas da Assistente ----------
   Pergunta que não depende do dono (por exemplo, "faxina abate do imposto?") tem a mesma resposta para todo mundo.
   A primeira resposta fica guardada por 30 dias e as próximas saem daqui, sem chamar a IA e sem gastar pergunta do cliente.
   Só guarda quando: é a primeira pergunta da conversa, a própria IA marcou "generica", não houve busca, não há texto pronto
   nem mapa, e nenhum nome, cidade ou texto dos dados do dono aparece na resposta. A versão guardada é pedida de novo
   sem os dados do dono (uma chamada a mais, uma vez por pergunta a cada 30 dias), para o painel de uma conta nunca chegar às outras. A chave leva a versão do conhecimento:
   mudou o prompt, o conhecimento ou o modelo, as respostas antigas deixam de valer sozinhas. */
const RESPOSTA_PRONTA_MS = 30 * 24 * 3600 * 1000;
const normalizarPergunta = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
let versaoConhecimento = null;
async function chaveRespostaPronta(env, pergunta) {
  const n = normalizarPergunta(pergunta);
  if (n.length < 8 || n.length > 300) return null;
  if (!versaoConhecimento) versaoConhecimento = (await sha(sistemaFixo(env.ASSISTENTE_PROMPT) + '|' + (env.ASSISTENTE_MODELO || MODELO))).slice(0, 16);
  return `resp:${versaoConhecimento}:${(await sha(n)).slice(0, 40)}`;
}
/* textos que identificam o dono (nomes de casa, cidades, hóspedes, endereços, mensagens): se algum aparece na resposta,
   ela não é genérica. Canal, status e outros rótulos do painel ("airbnb", "pago") não contam. */
const CAMPO_DO_DONO = /nome|cidade|hospede|endereco|bairro|apelido|titulo|texto|mensagem|descricao|obs/i;
function textosDoDono(fatos) {
  const out = new Set();
  const anda = (x, d, doDono) => {
    if (d > 6 || x == null) return;
    if (typeof x === 'string') { if (doDono) { const n = normalizarPergunta(x); if (n.length >= 4 && !/^\d[\d ]*$/.test(n)) out.add(n); } return; }
    if (Array.isArray(x)) { x.slice(0, 300).forEach(v => anda(v, d + 1, doDono)); return; }
    if (typeof x === 'object') Object.entries(x).forEach(([k, v]) => anda(v, d + 1, doDono || CAMPO_DO_DONO.test(k)));
  };
  anda(fatos, 0, false);
  return [...out];
}
function podeGuardar(r, fatos) {
  if (!r || !r._generica || r.mensagem || r.mapa) return false;
  const corpo = normalizarPergunta(JSON.stringify({ t: r.texto, d: r.destaque, l: r.lista, lt: r.lista_titulo }));
  return !textosDoDono(fatos).some(t => (' ' + corpo + ' ').includes(' ' + t + ' '));
}

/* ---------- pagamento automático (Mercado Pago) e código de liberação ----------
   O preço e o formato do código são os mesmos do painel (painel.js) e do gerador (gerador.html): mudou lá, mude aqui.
   O painel manda o que quer comprar; o valor é calculado AQUI. O código só é assinado depois de o Mercado Pago
   confirmar, por consulta feita com o token do vendedor, um pagamento aprovado daquele pedido e daquele valor. */
const PRECO = 150;
const PLANOS = { m: { meses: 1, valor: 49.9, fala: 'plano mensal' }, t: { meses: 3, valor: 134.9, fala: 'plano de 3 meses' }, a: { meses: 12, valor: 499.9, fala: 'plano de 1 ano' } };
const centavos = v => Math.round(Number(v) * 100);
const reais = c => c / 100; // os valores andam em centavos por dentro, para a conta não ganhar casas quebradas
const DIA0 = '2026-01-01'; // o código guarda a validade em dias contados daqui
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
// chaves públicas dos geradores à mão (as mesmas de LIC_PUBS no painel): servem para conferir a liberação que a pessoa já tem
const LIC_GERADORES = [
  'BAvY30Y/CUcJBBtELxBjefV2OiM0TfrXl0y67reB2k58mVqFayS23KsLziZT7fap8syNMx7nRfRXF+qUxSe3XYY=',
  'BC0YYTtUgLLI4W2oo3Ry2Xu/4lKFDleNCLjKUbPMCcpdBu21qkBcPQrdtbl21PYg6o1H4ZXKu628+rSlUKIMx1w=',
];
const b64 = u => { let t = ''; for (const x of u) t += String.fromCharCode(x); return btoa(t); };
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
function b32(bytes) {
  let bits = 0, v = 0, out = '';
  for (const b of bytes) { v = (v << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; out += B32[(v >> bits) & 31]; } v &= (1 << bits) - 1; }
  return bits ? out + B32[(v << (5 - bits)) & 31] : out;
}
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
const dataUTC = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const diasEntre = (a, b) => Math.round((dataUTC(a) - dataUTC(b)) / 864e5);
const somaDias = (s, n) => new Date(dataUTC(s).getTime() + n * 864e5).toISOString().slice(0, 10);
function maisMeses(s, n) { // o mesmo dia, n meses à frente (31 de janeiro + 1 mês = fim de fevereiro)
  const d = dataUTC(s), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString().slice(0, 10);
}
const ehPid = s => typeof s === 'string' && s.length === 8 && [...s].every(c => B32.includes(c));
const ehPedido = s => /^[A-Za-z0-9_-]{24,64}$/.test(s || '');
const plural = n => `${n} ${n === 1 ? 'imóvel' : 'imóveis'}`;

/* O pagamento automático tem duas travas além do token do Mercado Pago (secret MP_ACCESS_TOKEN), as duas no wrangler.toml:
   PAGAMENTO_ABERTO = "sim" abre para todos os painéis. Antes disso, só o painel de teste (PID_TESTE) enxerga o pagamento:
   ele paga R$ 1,00 e recebe uma liberação de 1 imóvel por 1 dia. É o que deixa conferir o caminho inteiro com dinheiro
   de verdade (página de pagamento, aviso, consulta e código assinado) antes de qualquer cliente passar por ele. */
const VALOR_TESTE = 1;
const pidTeste = env => { const p = String(env.PID_TESTE || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return ehPid(p) ? p : ''; };
const ehTeste = (env, pid) => !!pid && pid === pidTeste(env);
const aberto = env => String(env.PAGAMENTO_ABERTO || '').trim().toLowerCase() === 'sim';
/* Promoção de fim de ano (MES_GRATIS = "sim"): até PROMO_ATE (padrão 31/12/2026) o 1º imóvel sai de graça e cada imóvel a mais custa PROMO_EXTRA.
   A pessoa deixa o cartão na assinatura do plano mensal, que só cobra a partir do dia seguinte ao fim da promoção; o código de liberação só sai com o cartão. */
const PROMO_EXTRA = 89.9;
const promoFim = env => (/^\d{4}-\d{2}-\d{2}$/.test(String(env.PROMO_ATE || '')) ? String(env.PROMO_ATE) : '2026-12-31');
const mesGratis = env => String(env.MES_GRATIS || '').trim().toLowerCase() === 'sim' && hoje() <= promoFim(env) && !porCasas(env);
/* A oferta por número de casas (PLANOS = "casas"): sem taxa de liberação, só a mensalidade do plano, que diz quantas casas o
   painel pode ter. Quem chega pela primeira vez ganha DIAS_GRATIS (cartão cadastrado antes, cobrança só no fim); quem já teve
   liberação neste número de painel paga na hora. Mudar de plano cria outra assinatura, que começa quando o período pago acaba,
   e a antiga é cancelada. O painel só abre com a assinatura ativa: o código sai depois do cartão. */
const PLANOS_CASAS = {
  c1: { n: 1, valor: 49.9, nome: '1 casa', fala: 'plano de 1 casa' },
  c5: { n: 5, valor: 79.9, nome: '2 a 5 casas', fala: 'plano de 2 a 5 casas' },
  c10: { n: 10, valor: 109.9, nome: '6 a 10 casas', fala: 'plano de 6 a 10 casas' },
  c99: { n: 255, valor: 119.9, nome: 'mais de 10 casas', fala: 'plano de mais de 10 casas' },
};
const porCasas = env => String(env.PLANOS || '').trim().toLowerCase() === 'casas';
const diasGratis = env => Math.min(90, Math.max(0, Math.floor(Number(env.DIAS_GRATIS) || 0)));
const pagamentoPara = (env, pid) => !!env.MP_ACCESS_TOKEN && (aberto(env) || ehTeste(env, pid));

/* A renovação sozinha no cartão (assinatura do Mercado Pago) tem o seu próprio interruptor, ASSINATURA_ABERTA = "sim",
   para ser aberta só depois do pagamento comum. O painel de teste a enxerga antes e paga R$ 1,00 por mês. */
const assinaturaPara = (env, pid) => !!env.MP_ACCESS_TOKEN && (String(env.ASSINATURA_ABERTA || '').trim().toLowerCase() === 'sim' || ehTeste(env, pid));
const novoId = () => b64(crypto.getRandomValues(new Uint8Array(24))).replace(/\+/g, '-').replace(/\//g, '_');
function voltaDe(env, v) { // o endereço de volta tem de ser o de um painel nosso
  try { const u = new URL(String(v || '')); if (String(env.ORIGENS || '').split(',').map(x => x.trim()).includes(u.origin)) return u.origin + u.pathname; } catch (e) { /* devolve vazio */ }
  return '';
}

let pubCache = null; // a parte pública não muda: uma consulta por instância do worker
async function pubServidor(env) { return (pubCache ||= await instancia(env, 'licencas').pubLic()); }

/* a liberação que a pessoa já tem (para comprar mais imóveis ou renovar em cima dela): { n, ate } ou null */
async function licencaVale(env, pid, codigo) {
  const bytes = deB32(codigo || '');
  if (!bytes || ![64, 65, 67].includes(bytes.length)) return null;
  const v = bytes.length === 64 ? 1 : bytes.length === 65 ? 2 : 3;
  const n = v === 1 ? Infinity : bytes[0], dias = v === 3 ? (bytes[1] << 8) | bytes[2] : 0, sig = bytes.slice(bytes.length - 64);
  if (v > 1 && !(n >= 1)) return null;
  const msg = new TextEncoder().encode(v === 1 ? `chave|1|${pid}|sempre` : v === 2 ? `chave|2|${pid}|${n}` : `chave|3|${pid}|${n}|${dias}`);
  for (const pub of [...LIC_GERADORES, await pubServidor(env)]) {
    const k = await crypto.subtle.importKey('raw', deB64(pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, sig, msg)) return { n, ate: v === 3 ? somaDias(DIA0, dias) : '' };
  }
  return null;
}
/* Quem assina. O painel manda o número dele (header x-painel) e o código de liberação (x-licenca); o servidor confere a
   assinatura do código e a validade. Vale para quem paga e para quem está nos dias grátis (esse código vence no fim do teste).
   TOLERANCIA: dias depois do vencimento em que ainda vale, porque a cobrança do mês pode levar um pouco para virar código novo.
   A versão de teste do painel (/teste/) assina com uma chave que o servidor não conhece: lá a IA e os links não funcionam.
   EXIGIR_ASSINATURA = "sim" (wrangler.toml) liga a conferência; sem ela, tudo segue como antes. */
const TOLERANCIA = 3;
const exigeAssinatura = env => String(env.EXIGIR_ASSINATURA || '').trim().toLowerCase() === 'sim';
const licCache = new Map(); // conferir a assinatura custa pouco, mas o mesmo código volta a cada pergunta
async function assinante(env, req) {
  const pid = String(req.headers.get('x-painel') || '').toUpperCase(), codigo = String(req.headers.get('x-licenca') || '').toUpperCase();
  if (!ehPid(pid) || !codigo || codigo.length > 160) return { motivo: 'sem' };
  const k = `${pid}|${codigo}`;
  let l = licCache.get(k);
  if (l === undefined) {
    l = await licencaVale(env, pid, codigo);
    if (licCache.size > 1000) licCache.clear();
    licCache.set(k, l);
  }
  if (!l) return { motivo: 'invalida' };
  if (l.ate && hoje() > somaDias(l.ate, TOLERANCIA)) return { motivo: 'vencida', ate: l.ate };
  return { pid, n: l.n, ate: l.ate };
}
/* para o que custa dinheiro ou fica público (IA, Assistente, links): sem assinatura válida, recusa com 402 e uma frase para a pessoa */
function exigirAssinante(env, a, oQue) {
  if (a.pid || !exigeAssinatura(env)) return;
  if (a.motivo === 'sem') throw new Falha(402, `Recarregue a página para usar ${oQue}: o painel foi atualizado.`, { assinatura: 'sem' });
  if (a.motivo === 'vencida') throw new Falha(402, `A mensalidade venceu em ${a.ate.split('-').reverse().join('/')}. Renove em Ajustes para voltar a usar ${oQue}.`, { assinatura: 'vencida' });
  throw new Falha(402, `${oQue.charAt(0).toUpperCase() + oQue.slice(1)} é para quem assina o Chave.`, { assinatura: 'invalida' });
}
/* o código novo: quantidade de imóveis + validade (ou só a quantidade, para quem não tem mensalidade) */
async function emitirLicenca(env, pid, n, ate) {
  const dias = ate ? diasEntre(ate, DIA0) : 0;
  if (!(n >= 1 && n <= 255) || (ate && !(dias >= 0 && dias < 65536))) throw new Falha(400, 'Esse pedido não cabe em uma liberação.');
  const sig = await instancia(env, 'licencas').assinarLic(ate ? `chave|3|${pid}|${n}|${dias}` : `chave|2|${pid}|${n}`);
  return b32(ate ? [n, dias >> 8, dias & 255, ...sig] : [n, ...sig]);
}

async function mercadoPago(env, metodo, caminho, corpo) {
  const base = String(env.MP_API_BASE || 'https://api.mercadopago.com').replace(/\/+$/, '');
  let res, d = null;
  try {
    res = await fetch(base + caminho, {
      method: metodo,
      headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, 'content-type': 'application/json', ...(metodo === 'POST' ? { 'x-idempotency-key': crypto.randomUUID() } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    d = await res.json();
  } catch (e) { console.error('mercado pago', caminho.split('?')[0], String(e)); throw new Falha(502, 'O pagamento não abriu agora. Tente de novo em instantes.'); }
  if (!res.ok) { console.error('mercado pago', metodo, caminho.split('?')[0], res.status, JSON.stringify(d).slice(0, 400)); throw new Falha(res.status === 404 ? 404 : 502, 'O pagamento não abriu agora. Tente de novo em instantes.'); }
  return d;
}

/* ---------- checkout da página de vendas (chavetemporada.com.br/comecar) ----------
   A pessoa cria a conta e põe o cartão na própria página: o formulário do Mercado Pago (Card Payment Brick) devolve só um
   token do cartão, e aqui nasce a assinatura direto (POST /preapproval), com a 1ª cobrança no fim dos dias grátis.
   O e-mail vai para o Mercado Pago (ele exige) e não fica guardado aqui. Volta o código que libera o painel no plano. */
const RECUSAS = [
  [/insufficient_amount/, 'O cartão está sem limite. Tente outro cartão.'],
  [/bad_filled_security_code|security_code/, 'O código de segurança não confere. Confira os 3 números atrás do cartão.'],
  [/bad_filled_date|expiration/, 'A validade não confere. Confira o mês e o ano.'],
  [/bad_filled|card_number|invalid card/, 'Algum dado do cartão não confere. Confira e tente de novo.'],
  [/call_for_authorize/, 'O banco pediu para você autorizar esta compra. Ligue para o banco ou tente outro cartão.'],
  [/high_risk|blacklist|fraud/, 'O Mercado Pago não aceitou este cartão. Tente outro cartão.'],
  [/duplicated/, 'Este cartão acabou de ser usado. Espere um minuto e tente de novo.'],
  [/payer_email|email/, 'O Mercado Pago não aceitou este e-mail. Confira o e-mail e tente de novo.'],
];
async function checkoutLP(req, env, ctx) {
  const c = await corpoJSON(req, 4096), pid = String(c.pid || '').toUpperCase(), email = String(c.email || '').trim().toLowerCase(), token = String(c.card_token_id || '');
  if (!ehPid(pid)) throw new Falha(400, 'Número do painel inválido.');
  if (!porCasas(env) || !assinaturaPara(env, pid)) throw new Falha(503, DESLIGADO);
  const plano = PLANOS_CASAS[c.plano];
  if (!plano) throw new Falha(400, 'Escolha quantas casas você aluga.');
  if (!/^[^\s@]{1,64}@[^\s@]{1,100}\.[^\s@]{2,}$/.test(email)) throw new Falha(400, 'Confira o e-mail.');
  if (!/^[A-Za-z0-9-]{10,100}$/.test(token)) throw new Falha(400, 'Os dados do cartão não chegaram. Tente de novo.');
  if (!(await instancia(env, 'geral').contar(`checkout:${hoje()}`, 1000)) || !(await instancia(env, `painel:${pid}`).contar(`assinar:${hoje()}`, 10))) throw new Falha(429, 'Muitas tentativas hoje. Chame no WhatsApp.');
  const painel = await instancia(env, `painel:${pid}`).campos();
  const teste = ehTeste(env, pid);
  let dias = teste ? 1 : painel.codigo ? 0 : diasGratis(env); // quem já teve liberação não ganha os dias grátis de novo
  // (quem volta pela landing para assinar de novo entra aqui; cancelar a assinatura que vale no painel exige provar que é o dono)
  if (!teste && dias > 0 && (await gratisJaUsado(env, email))) { // conta apagada e criada de novo com o mesmo e-mail
    if (c.semGratis !== true) throw new Falha(409, GRATIS_USADO, { gratisUsado: true, valor: plano.valor });
    dias = 0;
  }
  const ate = somaDias(hoje(), dias), valor = teste ? VALOR_TESTE : plano.valor, n = teste ? 1 : plano.n, id = novoId();
  const inicio = dias > 0 ? `${ate}T12:00:00.000-03:00` : new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const base = String(env.MP_API_BASE || 'https://api.mercadopago.com').replace(/\/+$/, '');
  let res, mp = {};
  try {
    res = await fetch(base + '/preapproval', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, 'content-type': 'application/json', 'x-idempotency-key': id, 'user-agent': 'PainelChave/1 (checkout)' },
      body: JSON.stringify({
        reason: teste ? 'Chave: mensalidade (teste)' : `Chave: mensalidade, ${plano.fala}`, external_reference: id, payer_email: email, card_token_id: token,
        auto_recurring: { frequency: 1, frequency_type: 'months', start_date: inicio, transaction_amount: valor, currency_id: 'BRL' },
        back_url: 'https://painelchave.com.br/', status: 'authorized',
      }),
    });
    const bruto = await res.text(); try { mp = JSON.parse(bruto); } catch { mp = {}; }
    if (!res.ok) console.error('checkout mp bruto', res.status, res.headers.get('content-type'), bruto.slice(0, 600));
  } catch (e) { throw new Falha(502, 'O Mercado Pago não respondeu. Nada foi cobrado. Tente de novo em instantes.'); }
  if (!res.ok || !['authorized', 'pending'].includes(mp.status)) {
    const det = [mp.message, ...(mp.cause || []).map(x => `${x.code} ${x.description}`)].join(' ').toLowerCase();
    console.error('checkout recusado', res.status, det.slice(0, 300));
    throw new Falha(402, (RECUSAS.find(([r]) => r.test(det)) || [0, 'O cartão não passou. Confira os dados ou tente outro cartão.'])[1]);
  }
  const codigo = await emitirLicenca(env, pid, n, ate);
  const ind = await indicacaoValida(env, c.ind, pid); // veio pelo link de alguém: fica anotado, e o bônus sai na 1ª mensalidade paga
  await instancia(env, `assinatura:${id}`).guardar({ pid, plano: c.plano, valor, meses: 1, n, ate, codigoAte: ate, codigo, mpAssinatura: String(mp.id), status: mp.status === 'authorized' ? 'ativa' : 'aberta', criado: Date.now(), casas: true, origem: 'lp', oferta: c.oferta === '3d' ? '3d' : 'base', ...(teste ? { teste: true } : {}), ...(ind ? { indicadoPor: ind } : {}) });
  await instancia(env, `painel:${pid}`).guardar({ codigo, n, ate, em: Date.now(), assinatura: id });
  if (!teste && dias > 0) await anotarGratis(env, email, pid);
  if (ind) await instancia(env, `indicacao:${ind}`).anotarIndicado(pid, 'teste');
  if (!teste) avisarColeta(env, ctx, 'assinatura', { ref: id, email });
  return { assinatura: id, codigo, ate, dias, plano: c.plano, valor };
}

/* ---------- dias grátis: uma vez por pessoa ----------
   Quando os dias grátis são dados, fica anotado o hash do e-mail (nunca o e-mail). Apagar a conta e criar outra com o mesmo
   e-mail não dá os dias de novo: a pessoa pode assinar, mas a 1ª mensalidade é cobrada na hora, e só se ela disser que quer
   (semGratis: true). O e-mail é normalizado: maiúsculas, o "+" do Gmail e os pontos do Gmail não fazem dele outro e-mail. */
function emailNormal(e) {
  let [u, d] = String(e || '').trim().toLowerCase().split('@');
  if (!u || !d) return '';
  u = u.split('+')[0];
  if (d === 'gmail.com' || d === 'googlemail.com') { u = u.replace(/\./g, ''); d = 'gmail.com'; }
  return u ? `${u}@${d}` : '';
}
async function caixaEmail(env, email) { const n = emailNormal(email); return n ? instancia(env, `email:${await sha('chave-gratis:' + n)}`) : null; }
async function gratisJaUsado(env, email) { const cx = await caixaEmail(env, email); return cx ? !!(await cx.campos()).gratisEm : false; }
async function anotarGratis(env, email, pid) { const cx = await caixaEmail(env, email); if (cx) await cx.guardar({ gratisEm: Date.now(), pid }); }
const GRATIS_USADO = 'Esse e-mail já usou os dias grátis. Dá para assinar mesmo assim: a 1ª mensalidade é cobrada hoje.';

/* ---------- indicação: o código de quem indicou vale se existe e não é o do próprio painel ---------- */
const ehCodigoInd = s => /^[A-Z0-9]{6,10}$/.test(s || '');
async function indicacaoValida(env, codigo, pid) {
  const c = String(codigo || '').toUpperCase().trim();
  if (!ehCodigoInd(c)) return '';
  const i = await instancia(env, `indicacao:${c}`).lerIndicacao();
  return i.dono && i.pid !== pid ? c : '';
}
/* a primeira mensalidade cheia de quem foi indicado caiu: quem indicou ganha um mês. A liberação dele ganha 1 mês; se ele paga
   no cartão, a assinatura dele fica pausada (o Mercado Pago não cobra) até perto do fim dos meses grátis, e o despertador liga de
   novo sozinho. Com vários bônus, os meses se somam e a pausa vai junto (antes a pausa era sempre de 31 dias, e o cartão voltava a
   cobrar no meio dos meses ganhos). Quem indicou e ainda não tem liberação fica com o mês guardado, e ele entra quando assinar. */
const BONUS_VALOR_MINIMO = 49.9; // a mensalidade mais barata: o painel de teste (R$ 1) não dá mês a ninguém
const voltaDoBonus = inicio => Math.max(Date.now() + 864e5, Date.parse(`${somaDias(inicio, 2)}T15:00:00Z`)); // 2 dias depois de começar o último mês grátis
async function mesGratisNoPainel(env, pid) { // devolve false se o painel ainda não tem liberação
  const painel = instancia(env, `painel:${pid}`), p = await painel.campos();
  const ac = p.assinatura ? instancia(env, `assinatura:${p.assinatura}`) : null, a = ac ? await ac.campos() : null;
  const baseAte = p.ate || (a && (a.codigoAte || a.ate)) || '', baseN = Number(p.n) || (a && Number(a.n)) || 0; // a liberação de quem indicou (nos dias grátis ela ainda está só na assinatura)
  const m = await painel.somarMesBonus(baseAte, baseN); // lê e grava de uma vez: dois meses ao mesmo tempo somam dois
  if (!m) return false;
  const cod = await emitirLicenca(env, pid, m.n, m.ate);
  await painel.guardar({ codigo: cod, n: m.n, ate: m.ate, em: Date.now() });
  if (ac && a) {
    // a mensalidade também anda um mês (assim, se a pausa no cartão falhar, a próxima cobrança soma a partir do mês grátis)
    await ac.guardar({ ate: m.ate, codigoAte: m.ate, codigo: cod });
    // só o plano mensal pausa o cartão: no de 3 meses ou 1 ano, pular uma cobrança tiraria meses demais; ali o mês entra no fim
    const mensal = (Number(a.meses) || 1) === 1, jaPausada = !!a.pausaBonusAte;
    if (mensal && a.mpAssinatura && env.MP_ACCESS_TOKEN && (a.status === 'ativa' || jaPausada)) {
      await ac.pausarPorBonus(Math.max(voltaDoBonus(m.inicio), Number(a.pausaBonusAte) || 0)); // antes do Mercado Pago: o alarme confere e religa se precisar
      if (!jaPausada) try { await mercadoPago(env, 'PUT', `/preapproval/${encodeURIComponent(a.mpAssinatura)}`, { status: 'paused' }); } catch (e) { console.error('bonus indicacao: pausa falhou (o mês entra no fim da mensalidade)', String(e)); }
    }
  }
  return true;
}
async function darBonusIndicacao(env, codigo, pidIndicado) {
  const cx = instancia(env, `indicacao:${codigo}`), i = await cx.lerIndicacao();
  if (!i.dono || !ehPid(i.pid)) return;
  if (i.pid === pidIndicado || ehTeste(env, pidIndicado)) { await cx.anotarIndicado(pidIndicado, 'pagou'); return; } // indicar o próprio painel, ou o de teste, não dá mês
  if (!(await cx.reservarBonus(pidIndicado))) return; // este painel indicado já deu o mês dele (assinou de novo, por exemplo)
  try {
    if (await mesGratisNoPainel(env, i.pid)) { await cx.anotarIndicado(pidIndicado, 'bonus'); return; }
    await instancia(env, `painel:${i.pid}`).guardarBonusPendente({ codigo, pid: pidIndicado }); // quem indicou ainda não assinou: o mês fica guardado
  } catch (e) { await cx.soltarBonus(pidIndicado); throw e; }
}
async function bonusGuardados(env, pid) { // quem indicou acabou de ter liberação: os meses que esperavam entram agora, um de cada vez
  const painel = instancia(env, `painel:${pid}`);
  for (let n = 0; n < 24; n++) {
    const b = await painel.tirarBonusPendente(); // tira um da fila de uma vez só: duas conferências juntas não pegam o mesmo
    if (!b) return;
    let deu = false;
    try { deu = await mesGratisNoPainel(env, pid); } catch (e) { await painel.devolverBonusPendente(b); throw e; }
    if (!deu) { await painel.devolverBonusPendente(b); return; }
    if (ehCodigoInd(b.codigo) && ehPid(b.pid)) await instancia(env, `indicacao:${b.codigo}`).anotarIndicado(b.pid, 'bonus');
  }
}

/* o pedido: quanto custa e o que ele libera. A validade só é fechada na hora em que o pagamento é aprovado. */
async function abrirPedido(req, env) {
  const c = await corpoJSON(req, 4096), pid = String(c.pid || '').toUpperCase(), modo = String(c.modo || '');
  if (!ehPid(pid)) throw new Falha(400, 'Número do painel inválido.');
  if (!pagamentoPara(env, pid)) throw new Falha(503, DESLIGADO);
  if (c.casas === true) return pedidoPorCasas(req, env, c, pid, modo);
  if (porCasas(env) && modo === 'novo') throw new Falha(409, 'Os planos mudaram. Abra a tela de pagamento de novo.'); // painel antigo em cache
  if (!['novo', 'mais', 'renovar'].includes(modo)) throw new Falha(400, 'Pedido em formato errado.');
  const q = modo === 'renovar' ? 0 : Math.floor(Number(c.q)), plano = modo === 'mais' ? null : PLANOS[c.plano];
  if (modo !== 'renovar' && !(q >= 1 && q <= 200)) throw new Falha(400, 'Quantidade de imóveis inválida.');
  if (modo !== 'mais' && !plano) throw new Falha(400, 'Plano inválido.');
  const volta = voltaDe(env, c.volta);
  if (!volta) throw new Falha(400, 'Endereço de volta inválido.');

  const atual = c.licenca ? await licencaVale(env, pid, c.licenca) : null;
  let n, valor, titulo;
  const gratis = modo === 'novo' && c.gratis === true && c.plano === 'm' && mesGratis(env);
  if (c.gratis === true && modo === 'novo' && !gratis) throw new Falha(409, 'O mês grátis não está disponível agora. Abra a tela de pagamento de novo.');
  if (modo === 'novo') { n = q; valor = gratis ? reais(centavos(PROMO_EXTRA) * (q - 1)) : reais(centavos(PRECO * q) + centavos(plano.valor)); titulo = gratis ? `Chave: ${plural(q)} (1º grátis, ${q - 1} a ${PROMO_EXTRA.toFixed(2).replace('.', ',')})` : `Chave: liberação de ${plural(q)} + ${plano.fala}`; }
  else if (modo === 'mais') {
    if (!atual || !Number.isFinite(atual.n)) throw new Falha(409, 'Não achei a liberação atual deste painel. Chame no WhatsApp.');
    n = atual.n + q; valor = PRECO * q; titulo = `Chave: mais ${plural(q)} (de ${atual.n} para ${n})`;
  } else {
    if (!atual || !atual.ate) throw new Falha(409, 'Não achei a mensalidade atual deste painel. Chame no WhatsApp.');
    n = atual.n; valor = plano.valor; titulo = `Chave: mensalidade, ${plano.fala}`;
  }
  if (!(n <= 255)) throw new Falha(400, 'Acima de 255 imóveis a liberação é feita pelo WhatsApp.');
  const teste = ehTeste(env, pid); // o painel de teste paga R$ 1,00, seja qual for o pedido, e fica liberado para 1 imóvel por 1 dia
  if (teste) { n = 1; valor = VALOR_TESTE; titulo = 'Chave: pagamento de teste'; }
  if (!(await instancia(env, 'geral').contar(`pagar:${hoje()}`, 3000)) || !(await instancia(env, `painel:${pid}`).contar(`pagar:${hoje()}`, 40))) throw new Falha(429, 'Muitos pedidos de pagamento hoje. Tente de novo mais tarde ou chame no WhatsApp.');

  const ateGratis = gratis ? somaDias(promoFim(env), 1) : '';
  if (gratis && valor === 0) { // um imóvel só: nada a pagar, o pedido já nasce pago e segue para o cartão
    const id0 = novoId(), codigo0 = await emitirLicenca(env, pid, n, ateGratis);
    await instancia(env, `pedido:${id0}`).guardar({ pid, modo, n, valor: 0, meses: 1, status: 'pago', criado: Date.now(), pagoEm: Date.now(), codigo: codigo0, ate: ateGratis, gratis: true });
    await instancia(env, `painel:${pid}`).guardar({ codigo: codigo0, n, ate: ateGratis, em: Date.now() });
    return { pedido: id0, valor: 0, gratis: true, semPagamento: true };
  }
  const id = novoId();
  const pref = await mercadoPago(env, 'POST', '/checkout/preferences', {
    items: [{ id: `chave-${modo}`, title: titulo, quantity: 1, currency_id: 'BRL', unit_price: valor }],
    external_reference: id,
    // o Mercado Pago junta os dados dele ao endereço de volta (payment_id, status, external_reference...), então o pedido vai como parâmetro, e não depois do "#"
    back_urls: { success: `${volta}?pago=${id}`, pending: `${volta}?pago=${id}`, failure: `${volta}?pago=${id}` },
    auto_return: 'approved',
    notification_url: `${new URL(req.url).origin}/mp/aviso`,
    payment_methods: { excluded_payment_types: [{ id: 'ticket' }], installments: 12 },
    statement_descriptor: 'CHAVE PAINEL',
    metadata: { painel: pid, modo },
  });
  if (!pref || !pref.init_point) throw new Falha(502, 'O pagamento não abriu agora. Tente de novo em instantes.');
  await instancia(env, `pedido:${id}`).guardar({ pid, modo, n, valor, meses: plano ? plano.meses : 0, ateBase: atual ? atual.ate : '', status: 'aberto', criado: Date.now(), url: pref.init_point, ...(teste ? { teste: true } : {}), ...(gratis ? { gratis: true, ateGratis } : {}) });
  return { pedido: id, url: pref.init_point, valor, ...(gratis ? { gratis: true } : {}) };
}

/* um pagamento do Mercado Pago chegou (pelo aviso ou pela consulta): se está aprovado e bate com o pedido, assina a liberação */
/* Planos por casas: nada é pago aqui. O pedido já nasce "pago" com o código da liberação guardado, mas o código só é entregue
   (/liberacao) quando a assinatura criada a partir dele estiver ativa, isto é, com o cartão cadastrado. */
async function pedidoPorCasas(req, env, c, pid, modo) {
  if (!porCasas(env) || !assinaturaPara(env, pid)) throw new Falha(503, DESLIGADO);
  if (!['novo', 'plano'].includes(modo)) throw new Falha(400, 'Pedido em formato errado.');
  const plano = PLANOS_CASAS[c.plano];
  if (!plano) throw new Falha(400, 'Plano inválido.');
  const teste = ehTeste(env, pid), painel = await instancia(env, `painel:${pid}`).campos();
  const licAtual = c.licenca ? await licencaVale(env, pid, String(c.licenca)) : null;
  // painel que já tem liberação: pedido novo só com a liberação dele (senão, quem soubesse o número do painel abria pedidos e
  // assinaturas em nome dele e mexia na assinatura que está valendo)
  if (modo === 'novo' && painel.codigo && !licAtual) throw new Falha(409, 'Este painel já tem uma assinatura. Abra o painel para renovar ou mudar de plano, ou chame no WhatsApp.');
  let ate, anterior = '', gratisPara = '';
  if (modo === 'novo') {
    const jaTeve = !!painel.codigo || !!licAtual; // quem já teve liberação (mesmo vencida) não ganha os dias grátis de novo
    let dias = teste ? 1 : jaTeve ? 0 : diasGratis(env);
    if (!teste && dias > 0 && !emailNormal(c.email)) dias = 0; // os dias grátis são um por e-mail: sem e-mail, sem dias grátis
    if (!teste && dias > 0 && (await gratisJaUsado(env, c.email))) { // conta apagada e criada de novo com o mesmo e-mail
      if (c.semGratis !== true) throw new Falha(409, GRATIS_USADO, { gratisUsado: true, valor: plano.valor });
      dias = 0;
    }
    if (!teste && dias > 0) gratisPara = c.email;
    ate = somaDias(hoje(), dias);
  } else { // troca de plano: o plano novo começa quando o período já pago acabar; até lá vale o atual
    const atual = c.licenca ? await licencaVale(env, pid, c.licenca) : null;
    if (!atual || !atual.ate) throw new Falha(409, 'Não achei a mensalidade atual deste painel. Chame no WhatsApp.');
    ate = atual.ate > hoje() ? atual.ate : hoje();
    if (ehPedido(c.anterior)) anterior = c.anterior;
  }
  if (!(await instancia(env, 'geral').contar(`pagar:${hoje()}`, 3000)) || !(await instancia(env, `painel:${pid}`).contar(`pagar:${hoje()}`, 40))) throw new Falha(429, 'Muitos pedidos hoje. Tente de novo mais tarde ou chame no WhatsApp.');
  const n = teste ? 1 : plano.n, id = novoId(), codigo = await emitirLicenca(env, pid, n, ate);
  const ind = modo === 'novo' ? await indicacaoValida(env, c.ind, pid) : '';
  await instancia(env, `pedido:${id}`).guardar({ pid, modo, n, valor: 0, meses: 1, status: 'pago', criado: Date.now(), pagoEm: Date.now(), codigo, ate, gratis: true, casas: true, plano: c.plano, ...(gratisPara ? { gratisPara } : {}), ...(anterior ? { anterior } : {}), ...(teste ? { teste: true } : {}), ...(ind ? { indicadoPor: ind } : {}) });
  if (ind) await instancia(env, `indicacao:${ind}`).anotarIndicado(pid, 'teste');
  return { pedido: id, valor: 0, gratis: true, semPagamento: true, casas: true, plano: c.plano, ate, dias: diasEntre(ate, hoje()) };
}
async function fecharPedido(env, pag) {
  const id = pag && pag.external_reference;
  if (!ehPedido(id)) return null;
  const caixa = instancia(env, `pedido:${id}`), ped = await caixa.campos();
  if (!ped.pid) return null;
  if (ped.status === 'pago') return ped;
  if (pag.status !== 'approved') {
    if (['rejected', 'cancelled'].includes(pag.status) && ped.status === 'aberto') await caixa.guardar({ recusado: Date.now() });
    return ped;
  }
  if (pag.currency_id !== 'BRL' || centavos(pag.transaction_amount) !== centavos(ped.valor)) { console.error('pagamento com valor diferente do pedido', id, pag.transaction_amount, ped.valor); return ped; }
  // a mensalidade conta a partir do dia do pagamento; quem renova antes de vencer soma a partir do fim do período atual
  const ate = ped.teste ? somaDias(hoje(), 1) : ped.gratis && ped.ateGratis ? ped.ateGratis : ped.modo === 'mais' ? ped.ateBase : maisMeses(ped.ateBase && ped.ateBase > hoje() ? ped.ateBase : hoje(), ped.meses);
  const codigo = await emitirLicenca(env, ped.pid, ped.n, ate);
  const fim = { status: 'pago', codigo, ate, pagamento: String(pag.id), pagoEm: Date.now() };
  await caixa.guardar(fim);
  await instancia(env, `painel:${ped.pid}`).guardar({ codigo, n: ped.n, ate, em: Date.now() });
  return { ...ped, ...fim };
}

/* ---------- renovação sozinha no cartão ----------
   A pessoa já pagou um período (pelo pagamento comum). Aqui nasce uma assinatura do Mercado Pago só dela: um plano por pedido,
   com carência até o fim desse período, então a primeira cobrança cai quando o período acaba. Cada cobrança aprovada soma o
   período do plano e assina um código novo. Nada depende de aviso do Mercado Pago: quem pergunta (o painel, ao abrir) faz o
   servidor conferir lá, e o que vale é o pagamento consultado com o token do vendedor (aprovado, em reais, com o valor do plano). */
async function abrirAssinatura(req, env) {
  const c = await corpoJSON(req, 4096), pid = String(c.pid || '').toUpperCase();
  if (!ehPid(pid)) throw new Falha(400, 'Número do painel inválido.');
  if (!assinaturaPara(env, pid)) throw new Falha(503, DESLIGADO);
  const casas = c.casas === true;
  if (casas && !porCasas(env)) throw new Falha(503, DESLIGADO);
  const plano = casas ? PLANOS_CASAS[c.plano] : PLANOS[c.plano];
  if (!plano) throw new Falha(400, 'Plano inválido.');
  const volta = voltaDe(env, c.volta);
  if (!volta) throw new Falha(400, 'Endereço de volta inválido.');
  // com o mês grátis, o cartão vem antes da liberação: a assinatura nasce do pedido já pago e só ela solta o código
  let atual, pedidoGratis = '';
  if (ehPedido(c.pedido)) {
    const ped = await instancia(env, `pedido:${c.pedido}`).campos();
    if (ped.pid !== pid || ped.status !== 'pago' || !ped.gratis || ped.cartaoOk) throw new Falha(409, 'Não achei esse pagamento. Chame no WhatsApp.');
    if (ped.casas ? (!casas || c.plano !== ped.plano) : c.plano !== 'm') throw new Falha(400, ped.casas ? 'O plano da assinatura tem que ser o do pedido.' : 'O mês grátis é do plano mensal.');
    atual = { ate: ped.ate, n: ped.n }; pedidoGratis = c.pedido;
  } else atual = c.licenca ? await licencaVale(env, pid, c.licenca) : null;
  if (!atual || !atual.ate || !Number.isFinite(atual.n)) throw new Falha(409, 'Não achei a mensalidade atual deste painel. Chame no WhatsApp.');
  if (!(await instancia(env, 'geral').contar(`assinar:${hoje()}`, 1000)) || !(await instancia(env, `painel:${pid}`).contar(`assinar:${hoje()}`, 10))) throw new Falha(429, 'Muitos pedidos hoje. Tente de novo mais tarde ou chame no WhatsApp.');
  const teste = ehTeste(env, pid), valor = teste ? VALOR_TESTE : plano.valor, meses = teste || casas ? 1 : plano.meses;
  if (casas && !pedidoGratis) atual = { ...atual, n: teste ? 1 : plano.n }; // assinatura nova de um plano por casas: o limite passa a ser o do plano
  const dias = Math.min(400, Math.max(0, diasEntre(atual.ate, hoje()))); // a carência vai até o fim do período já pago
  const id = novoId();
  const mp = await mercadoPago(env, 'POST', '/preapproval_plan', {
    reason: teste ? 'Chave: mensalidade (teste)' : `Chave: mensalidade, ${plano.fala}`,
    auto_recurring: { frequency: meses, frequency_type: 'months', transaction_amount: valor, currency_id: 'BRL', ...(dias > 0 ? { free_trial: { frequency: dias, frequency_type: 'days' } } : {}) },
    back_url: volta,
  });
  if (!mp || !mp.id || !/^https?:\/\//.test(mp.init_point || '')) throw new Falha(502, 'O pagamento não abriu agora. Tente de novo em instantes.');
  const pedInd = pedidoGratis ? (await instancia(env, `pedido:${pedidoGratis}`).campos()).indicadoPor : '';
  await instancia(env, `assinatura:${id}`).guardar({ pid, plano: c.plano, valor, meses, n: atual.n, ate: atual.ate, codigoAte: atual.ate, mpPlano: String(mp.id), url: mp.init_point, status: 'aberta', criado: Date.now(), ...(pedidoGratis ? { pedido: pedidoGratis } : {}), ...(casas ? { casas: true } : {}), ...(teste ? { teste: true } : {}), ...(pedInd ? { indicadoPor: pedInd } : {}) });
  return { assinatura: id, url: mp.init_point, valor, meses, dias, ate: atual.ate };
}

/* pergunta ao Mercado Pago como está a assinatura e soma cada cobrança aprovada que ainda não foi contada */
async function conferirAssinatura(env, id, a) {
  const caixa = instancia(env, `assinatura:${id}`);
  let subId = a.mpAssinatura;
  if (!subId) { // a pessoa pode ter fechado a página antes de voltar: acha pelo plano, que é só deste pedido
    const r = await mercadoPago(env, 'GET', `/preapproval/search?preapproval_plan_id=${encodeURIComponent(a.mpPlano)}`);
    const achada = ((r && r.results) || []).find(x => x && x.id && String(x.preapproval_plan_id || a.mpPlano) === a.mpPlano);
    if (!achada) return a;
    subId = String(achada.id);
    await caixa.guardar({ mpAssinatura: subId });
  }
  const sub = await mercadoPago(env, 'GET', `/preapproval/${encodeURIComponent(subId)}`);
  const pausaBonus = !!a.pausaBonusAte; // pausada de propósito, pelo mês grátis da indicação: para o painel continua ativa até o alarme religar
  const status = ({ authorized: 'ativa', paused: pausaBonus ? 'ativa' : 'pausada', cancelled: 'cancelada', pending: 'aberta' })[sub && sub.status] || a.status;
  const proxima = String((sub && sub.next_payment_date) || '').slice(0, 10);
  const cs = await mercadoPago(env, 'GET', `/authorized_payments/search?preapproval_id=${encodeURIComponent(subId)}`);
  const cobrancas = ((cs && cs.results) || []).filter(x => x && x.payment && x.payment.id).sort((x, y) => String(x.date_created || '').localeCompare(String(y.date_created || '')));
  for (const cob of cobrancas) {
    const idPag = String(cob.payment.id);
    if ((a.aplicados || []).includes(idPag)) continue;
    const pag = await mercadoPago(env, 'GET', `/v1/payments/${encodeURIComponent(idPag)}`);
    if (!pag || pag.status !== 'approved' || pag.currency_id !== 'BRL' || centavos(pag.transaction_amount) !== centavos(a.valor)) continue; // recusada, devolvida ou de outro valor: não conta
    const dia = String(pag.date_approved || pag.date_created || '').slice(0, 10);
    await caixa.somarPeriodo(idPag, a.meses, /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : hoje());
  }
  let atual = await caixa.campos();
  if (atual.ate && atual.ate !== atual.codigoAte) { // há período novo sem código: assina agora (se falhar, a próxima conferência tenta de novo)
    const painel = await instancia(env, `painel:${a.pid}`).campos(), n = a.casas ? a.n : Math.max(a.n, Number(painel.n) || 0);
    const codigo = await emitirLicenca(env, a.pid, n, atual.ate);
    await caixa.guardar({ codigo, codigoAte: atual.ate });
    await instancia(env, `painel:${a.pid}`).guardar({ codigo, n, ate: atual.ate, em: Date.now(), assinatura: id });
  }
  if (atual.indicadoPor && !atual.bonusDado && (atual.aplicados || []).length >= 1 && (await caixa.marcarUmaVez('bonusDado'))) { // a 1ª mensalidade de quem foi indicado caiu: quem indicou ganha o mês
    const vale = !ehTeste(env, a.pid) && centavos(a.valor) >= centavos(BONUS_VALOR_MINIMO);
    if (vale) try { await darBonusIndicacao(env, atual.indicadoPor, a.pid); } catch (e) { console.error('bonus indicacao', String(e)); }
  }
  if (a.pedido && status === 'ativa') { // o cartão ficou na assinatura: agora o código pode sair
    const pedCaixa = instancia(env, `pedido:${a.pedido}`), ped = await pedCaixa.campos();
    if (!ped.cartaoOk) {
      await pedCaixa.guardar({ cartaoOk: true, assinatura: id });
      if (ped.gratisPara) await anotarGratis(env, ped.gratisPara, a.pid); // o cartão entrou: agora os dias grátis deste e-mail foram usados
    }
    const painelCx = instancia(env, `painel:${a.pid}`), pc = await painelCx.campos();
    await painelCx.guardar({ assinatura: id, ...(!pc.codigo && ped.codigo ? { codigo: ped.codigo, n: ped.n, ate: ped.ate, em: Date.now() } : {}) }); // o cartão ficou: a liberação do período grátis passa a valer no servidor também
    if (ped.anterior && !ped.anteriorCancelada && ped.anterior !== id) { // troca de plano: a assinatura antiga sai de cena
      const ant = instancia(env, `assinatura:${ped.anterior}`), ac = await ant.campos();
      if (ac.pid === a.pid && ac.mpAssinatura && ac.status !== 'cancelada') {
        try { await mercadoPago(env, 'PUT', `/preapproval/${encodeURIComponent(ac.mpAssinatura)}`, { status: 'cancelled' }); await ant.guardar({ status: 'cancelada', trocadaPor: id }); await pedCaixa.guardar({ anteriorCancelada: true }); }
        catch (e) { /* o Mercado Pago não respondeu: tenta na próxima conferência */ }
      } else await pedCaixa.guardar({ anteriorCancelada: true });
    }
  }
  await caixa.guardar({ status, proxima });
  if (status === 'ativa') try { await bonusGuardados(env, a.pid); } catch (e) { console.error('bonus guardado', String(e)); } // depois da liberação gravada: o mês guardado de quem indicou entra já
  return caixa.campos();
}

/* ---------- cancelar a renovação no cartão (a conta vai ser apagada) ----------
   Pede o id da assinatura, que só a conta conhece, e o número do painel, que tem de ser o dela. Cancela essa assinatura e a
   que o servidor tem como a atual do painel. Se o Mercado Pago não confirmar, devolve erro e o painel não apaga a conta. */
async function cancelarUma(env, id, pid) {
  if (!ehPedido(id)) return false;
  const cx = instancia(env, `assinatura:${id}`), a = await cx.campos();
  if (a.pid !== pid || a.status === 'cancelada') return false;
  let sub = a.mpAssinatura || '';
  if (!sub && a.mpPlano) { // assinatura pela página do Mercado Pago: acha pelo plano, que é só deste pedido
    const r = await mercadoPago(env, 'GET', `/preapproval/search?preapproval_plan_id=${encodeURIComponent(a.mpPlano)}`);
    const achada = ((r && r.results) || []).find(x => x && x.id && x.status !== 'cancelled');
    if (achada) sub = String(achada.id);
  }
  if (sub) {
    try { await mercadoPago(env, 'PUT', `/preapproval/${encodeURIComponent(sub)}`, { status: 'cancelled' }); }
    catch (e) { // o Mercado Pago recusa cancelar o que já está cancelado: confere antes de dar erro
      const atual = await mercadoPago(env, 'GET', `/preapproval/${encodeURIComponent(sub)}`).catch(() => null);
      if (!atual || atual.status !== 'cancelled') throw new Falha(502, 'O Mercado Pago não confirmou o cancelamento agora. Nada foi apagado. Tente de novo em instantes.');
    }
  }
  await cx.guardar({ status: 'cancelada', canceladaEm: Date.now(), ...(sub ? { mpAssinatura: sub } : {}) });
  return true;
}
async function cancelarAssinaturas(req, env) {
  const c = await corpoJSON(req, 4096), pid = String(c.pid || '').toUpperCase(), id = String(c.id || '');
  if (!ehPid(pid) || !ehPedido(id)) throw new Falha(400, 'Pedido em formato errado.');
  if (!(await instancia(env, `painel:${pid}`).contar(`cancelar:${hoje()}`, 20))) throw new Falha(429, 'Muitas tentativas hoje. Chame no WhatsApp.');
  const a = await instancia(env, `assinatura:${id}`).campos();
  if (a.pid !== pid) throw new Falha(404, 'Não achei essa assinatura.');
  if (!env.MP_ACCESS_TOKEN) throw new Falha(503, DESLIGADO);
  const painel = await instancia(env, `painel:${pid}`).campos();
  // A assinatura que está valendo no painel só é cancelada por quem prova que é o dono: ou o pedido é ela mesma (id sorteado,
  // que só o painel dono conhece), ou vem junto a liberação deste painel. Sem isso, saber o número do painel bastava.
  const dono = id === painel.assinatura || !!(c.licenca && (await licencaVale(env, pid, String(c.licenca))));
  const ids = [...new Set([id, dono ? painel.assinatura : ''].filter(Boolean))];
  let canceladas = 0;
  for (const x of ids) if (await cancelarUma(env, x, pid)) canceladas++;
  return { ok: true, canceladas };
}

/* ---------- os vídeos da Escola Chave (Workers KV, binding VIDEOS) ----------
   O repositório do painel é público e o curso é pago: os vídeos ficam no KV, uma chave por vídeo (`<id>.mp4`, com a
   metadata { type, tam, sha }), e só saem por aqui.
     POST /escola/link { id }   headers x-painel e x-licenca  →  { caminho, validade }: o endereço do vídeo, assinado, que
                                vale de 15 a 20 minutos. Só para quem tem liberação válida (assinatura do código e validade).
     GET|HEAD /escola/v/<id>.mp4?exp=&s=   o vídeo, com Range (206), do jeito que o iPhone exige.
   A abertura e a aula 1.1 (a amostra da escola) abrem sem liberação e sem assinatura no endereço, com cache longo.
   O endereço é assinado com HMAC-SHA256 de `escola|<id>|<exp>`, com um segredo sorteado pelo próprio servidor na primeira
   vez e guardado no Durable Object "licencas" (segredoVideos): não precisa de secret nenhum configurado. O KV não lê pedaços: sem Range (ou com bytes=0-) o vídeo passa
   direto, sem cópia; com Range, o vídeo é lido inteiro e cortado. Cada pedido faz no máximo uma leitura do KV, guardada
   na borda da Cloudflare por VIDEO_KV_CACHE segundos. */
const VIDEOS = ['abertura',
  '1-1', '1-2', '1-3', '1-4', '1-5',
  '2-1', '2-2', '2-3', '2-4', '2-5',
  '3-1', '3-2', '3-3', '3-4',
  '4-1', '4-2', '4-3', '4-4', '4-5',
  '5-1', '5-2', '5-3', '5-4',
  '6-1', '6-2', '6-3', '6-4', '6-5', '6-6',
  '7-1', '7-2', '7-3', '7-4', '7-5',
  '8-1', '8-2', '8-3', '8-4', '8-5',
  '9-1', '9-2', '9-3', '9-4', '9-5', '9-6', '9-7', '9-8', '9-9', '9-10', '9-11', '9-12', '9-13', '9-14', '9-15'];
const VIDEOS_AMOSTRA = ['abertura', '1-1'], VIDEOS_COMECO = ['abertura', '1-1', '2-1', '3-2', '4-2', '5-2', '6-2']; // os que já estavam no KV antes da lista
const VIDEO_KV_CACHE = 3600, LISTA_KV_CACHE = 300;
// quanto vale o endereço assinado: 15 minutos. ESCOLA_LINK_S (só para teste local, com --var) encurta; nunca passa de 15 minutos.
const vidaLink = env => Math.min(900, Math.max(10, Math.floor(Number(env.ESCOLA_LINK_S) || 900)));
const videosLigados = env => !!env.VIDEOS;
let chaveVideosCache = null;
function chaveVideos(env) {
  chaveVideosCache ||= (async () => {
    const seg = await instancia(env, 'licencas').segredoVideos();
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('painel:escola-videos:' + seg));
    return crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  })();
  chaveVideosCache.catch(() => { chaveVideosCache = null; });
  return chaveVideosCache;
}
const b64u = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64u = t => deB64(t.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (t.length % 4)) % 4));
const msgVideo = (id, exp) => new TextEncoder().encode(`escola|${id}|${exp}`);
/* o fim do endereço cai num múltiplo de 5 minutos: quem pede de novo logo depois recebe o mesmo endereço (o navegador reaproveita) */
async function linkVideo(env, id) {
  const vida = vidaLink(env), passo = Math.min(300, Math.max(1, Math.floor(vida / 3)));
  const agora = Math.floor(Date.now() / 1000), exp = Math.ceil((agora + vida) / passo) * passo;
  const s = b64u(new Uint8Array(await crypto.subtle.sign('HMAC', await chaveVideos(env), msgVideo(id, exp))));
  return { caminho: `/escola/v/${id}.mp4?exp=${exp}&s=${s}`, validade: exp - agora };
}
async function linkVale(env, id, exp, s) {
  if (!/^\d{9,11}$/.test(exp) || !/^[A-Za-z0-9_-]{43}$/.test(s)) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  try { return await crypto.subtle.verify('HMAC', await chaveVideos(env), deB64u(s), msgVideo(id, exp)); } catch (e) { return false; }
}
/* Range: bytes=a-b, bytes=a- e bytes=-n. null = o vídeo inteiro (sem Range, outra unidade ou várias faixas, que o navegador
   não pede para vídeo); false = faixa que não cabe (416); [a, b] = a faixa, já cortada no fim do vídeo */
function faixaPedida(h, tam) {
  const t = String(h || '').trim();
  if (!/^bytes=/i.test(t) || t.includes(',')) return null;
  const m = /^bytes=(\d{0,15})-(\d{0,15})$/i.exec(t);
  if (!m || (m[1] === '' && m[2] === '')) return false;
  let a, b;
  if (m[1] === '') { const n = Number(m[2]); if (!(n > 0)) return false; a = Math.max(0, tam - n); b = tam - 1; }
  else { a = Number(m[1]); b = m[2] === '' ? tam - 1 : Number(m[2]); if (b < a) return false; b = Math.min(b, tam - 1); }
  return a < tam ? [a, b] : false;
}
/* um pedaço do vídeo sem guardar o vídeo inteiro na memória: lê do KV em sequência, pula até a faixa, entrega os n bytes e
   larga o resto (antes, qualquer faixa, até de 1 byte, carregava o vídeo inteiro) */
function fatiar(fonte, a, n) {
  const leitor = fonte.getReader();
  let pos = 0, falta = n;
  const saida = new ReadableStream({
    async pull(ctl) {
      for (;;) {
        if (falta <= 0) { ctl.close(); leitor.cancel().catch(() => {}); return; }
        const { done, value } = await leitor.read();
        if (done) { ctl.error(new Error('o vídeo acabou antes da faixa')); return; }
        const ini = pos; pos += value.byteLength;
        if (pos <= a) continue;
        const de = Math.max(0, a - ini), ate = Math.min(value.byteLength, de + falta);
        ctl.enqueue(value.subarray(de, ate)); falta -= ate - de;
        return;
      }
    },
    cancel(motivo) { return leitor.cancel(motivo); },
  });
  if (typeof FixedLengthStream === 'undefined') return saida;
  const fixo = new FixedLengthStream(n); // a resposta sai com o tamanho certo (o Safari precisa dele no 206)
  saida.pipeTo(fixo.writable).catch(() => {});
  return fixo.readable;
}
/* quais aulas já têm vídeo aqui: a chave `lista.json` do KV, escrita pelo sobe-videos.mjs. { '6-3': 1798390000 } = desde quando
   vale (o vídeo que trocou só vale quando a cópia antiga já saiu da borda). Sem a chave, a resposta é vazia e o painel fica com
   os sete vídeos do começo. */
async function listaVideos(env) {
  let d = null; try { d = env.VIDEOS ? await env.VIDEOS.get('lista.json', { type: 'json', cacheTtl: LISTA_KV_CACHE }) : null; } catch (e) { console.error('lista de vídeos', e?.message); }
  const agora = Math.floor(Date.now() / 1000), videos = {};
  if (d && typeof d === 'object') for (const id of VIDEOS) { const v = Number(d[id]); if (v > 0 && v <= agora) videos[id] = v; }
  return { videos };
}
async function servirVideo(req, env, url, m) {
  const x = /^\/escola\/v\/([a-z0-9-]{1,12})\.mp4$/.exec(url.pathname), id = x && VIDEOS.includes(x[1]) ? x[1] : ''; // só os nomes da lista chegam ao KV
  if (!id) throw new Falha(404, 'Vídeo não encontrado.');
  if (m !== 'GET' && m !== 'HEAD') throw new Falha(405, 'Método não aceito.');
  const amostra = VIDEOS_AMOSTRA.includes(id), exp = url.searchParams.get('exp') || '';
  if (!amostra && !(await linkVale(env, id, exp, url.searchParams.get('s') || ''))) throw new Falha(403, 'Este endereço do vídeo venceu ou não confere. Abra a aula de novo.');
  if (!env.VIDEOS) throw new Falha(503, 'Os vídeos ainda não foram ligados neste servidor.');
  const kv = await env.VIDEOS.getWithMetadata(`${id}.mp4`, { type: 'stream', cacheTtl: VIDEO_KV_CACHE });
  if (!kv || !kv.value) throw new Falha(404, 'Este vídeo ainda não foi enviado ao servidor.');
  const meta = kv.metadata || {};
  let corpo = kv.value, tam = Number(meta.tam);
  if (!(Number.isInteger(tam) && tam > 0)) { // subiu sem a metadata do tamanho: lê inteiro para saber (a mesma leitura)
    console.error('vídeo sem metadata tam', id);
    corpo = await new Response(corpo).arrayBuffer(); tam = corpo.byteLength;
  }
  const etag = /^[0-9a-f]{64}$/.test(String(meta.sha || '')) ? `"${meta.sha}"` : '';
  const seFaixa = req.headers.get('if-range');
  const f = seFaixa && seFaixa !== etag ? null : faixaPedida(req.headers.get('range'), tam);
  const h = {
    'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff',
    // o endereço assinado não pode ficar guardado mais do que vale; a amostra fica um dia
    'cache-control': amostra ? 'public, max-age=86400' : `private, max-age=${Math.max(0, Number(exp) - Math.floor(Date.now() / 1000))}`,
    ...(etag ? { etag } : {}), ...cors(req, env),
  };
  const larga = () => { if (corpo instanceof ReadableStream) corpo.cancel().catch(() => {}); };
  if (f === false) { larga(); return new Response(null, { status: 416, headers: { ...h, 'content-range': `bytes */${tam}`, 'cache-control': 'no-store' } }); }
  const [a, b] = f || [0, tam - 1], n = b - a + 1;
  if (f) h['content-range'] = `bytes ${a}-${b}/${tam}`;
  h['content-length'] = String(n);
  if (m === 'HEAD') { larga(); return new Response(null, { status: f ? 206 : 200, headers: h }); }
  if (n !== tam) { // um pedaço: só a faixa sai, lida em sequência (sem guardar o vídeo inteiro)
    if (corpo instanceof ReadableStream) corpo = fatiar(corpo, a, n);
    else corpo = new Uint8Array(corpo, a, n);
  }
  return new Response(corpo, { status: f ? 206 : 200, headers: h });
}

/* ---------- rotas ---------- */
async function rota(req, env, ctx) {
  const url = new URL(req.url), p = url.pathname.replace(/\/+$/, '') || '/', m = req.method;
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) });

  if (url.pathname.startsWith('/escola/v/')) return servirVideo(req, env, url, m);
  if (p === '/escola/lista' && m === 'GET') return json(req, env, await listaVideos(env));
  if (p === '/escola/link' && m === 'POST') {
    const c = await corpoJSON(req, 512), id = String(c.id || '');
    if (!VIDEOS.includes(id)) throw new Falha(404, 'Vídeo não encontrado.');
    if (VIDEOS_AMOSTRA.includes(id)) return json(req, env, { caminho: `/escola/v/${id}.mp4`, amostra: true });
    if (!videosLigados(env)) throw new Falha(503, 'Os vídeos ainda não foram ligados neste servidor.');
    // os vídeos pagos pedem sempre a liberação (o interruptor EXIGIR_ASSINATURA não abre o curso)
    if (!VIDEOS_COMECO.includes(id) && !(await listaVideos(env)).videos[id]) throw new Falha(404, 'Este vídeo ainda não foi enviado ao servidor.');
    const a = await assinante(env, req);
    if (!a.pid) throw new Falha(403, a.motivo === 'vencida' ? `A mensalidade venceu em ${a.ate.split('-').reverse().join('/')}. Renove no painel para ver o vídeo.` : 'O curso inteiro é para quem assina o Chave.', { assinatura: a.motivo });
    return json(req, env, await linkVideo(env, id));
  }

  if (p === '/ping' || p === '/') {
    // licpub: a parte pública da chave que assina as liberações. O painel só liga o pagamento automático se conhecer essa chave.
    // pagamento: vale para o painel que pergunta (?p=número). mp diz só se o token do Mercado Pago já está guardado.
    const pid = String(url.searchParams.get('p') || '').toUpperCase(), meu = ehPid(pid) ? pid : '';
    return json(req, env, { ok: true, servidor: 'painel', versao: VERSAO, ia: !!env.ANTHROPIC_API_KEY, assistente: !!env.ANTHROPIC_API_KEY && !!env.ASSISTENTE_PROMPT, codigo: codigoLigado(env), escola: videosLigados(env), mp: !!env.MP_ACCESS_TOKEN, pagamento: pagamentoPara(env, meu), assinatura: assinaturaPara(env, meu), gratis: !!env.MP_ACCESS_TOKEN && mesGratis(env) && pagamentoPara(env, meu) && assinaturaPara(env, meu) && !ehTeste(env, meu), casas: !!env.MP_ACCESS_TOKEN && porCasas(env) && assinaturaPara(env, meu), diasGratis: diasGratis(env), ...(env.MP_ACCESS_TOKEN && ehTeste(env, meu) ? { teste: true } : {}), licpub: await pubServidor(env) , mpPublica: String(env.MP_PUBLIC_KEY || ''), checkout: porCasas(env) && assinaturaPara(env, meu) });
  }

  if ((p === '/entrar/pedir' || p === '/entrar/confirmar') && m === 'POST') {
    if (!codigoLigado(env)) throw new Falha(503, 'A entrada por código ainda não foi ligada neste servidor.');
    if (!origemOk(req, env)) throw new Falha(403, 'Peça o código pelo painel do Chave.'); // e-mail só sai a pedido das páginas do Chave
    const c = await corpoJSON(req, 2048), email = String(c.email || '').trim().toLowerCase(), teste = c.teste === true;
    if (!emailOk(email)) throw new Falha(400, 'Confira o e-mail.');
    const id = await idDaConta(email, teste), cofre = instancia(env, `cofre:${id}`);
    if (p === '/entrar/pedir') {
      if (!(await instancia(env, 'geral').contar(`codigos:${hoje()}`, 3000))) throw new Falha(429, 'Muitos pedidos de código hoje. Tente de novo mais tarde.');
      const codigo = novoCodigo(), r = await cofre.pedirCodigo(await hashCodigo(env, id, codigo));
      if (r.status === 429) throw new Falha(429, 'Muitos códigos pedidos para este e-mail. Espere uma hora, ou procure o último e-mail que chegou.');
      await enviarCodigo(env, email, codigo);
      return json(req, env, { ok: true });
    }
    const codigo = String(c.codigo || '').replace(/\D/g, '');
    if (codigo.length !== 6) throw new Falha(400, 'O código tem 6 números.');
    const r = await cofre.conferirCodigo(await hashCodigo(env, id, codigo));
    if (r === 'vencido') throw new Falha(410, 'Esse código venceu. Peça outro.');
    if (r === 'bloqueado') throw new Falha(429, 'Muitas tentativas. Peça outro código.');
    if (r !== 'ok') throw new Falha(403, 'O código não confere. Confira os 6 números.');
    const m2 = await cofre.lerMestre();
    if (m2.mestreServ) return json(req, env, { mestre: await decifrarServ(env, m2.mestreServ) }); // conta que já entra por código
    if (m2.temConta) return json(req, env, { precisaSenha: true }); // conta antiga, só com senha: a senha libera uma vez e o servidor guarda a chave
    const mestre = b64p(crypto.getRandomValues(new Uint8Array(32))); // conta nova: a chave nasce aqui, e o painel cria o resto com ela
    await cofre.guardarMestre(await cifrarServ(env, mestre));
    return json(req, env, { mestre, nova: true });
  }

  if (p === '/pagar' && m === 'POST') {
    if (!env.MP_ACCESS_TOKEN) throw new Falha(503, DESLIGADO);
    return json(req, env, await abrirPedido(req, env));
  }

  if (p === '/checkout' && m === 'POST') {
    if (!env.MP_ACCESS_TOKEN) throw new Falha(503, DESLIGADO);
    return json(req, env, await checkoutLP(req, env, ctx));
  }

  if (p === '/assinar' && m === 'POST') {
    if (!env.MP_ACCESS_TOKEN) throw new Falha(503, DESLIGADO);
    return json(req, env, await abrirAssinatura(req, env));
  }

  if (p === '/assinatura/cancelar' && m === 'POST') return json(req, env, await cancelarAssinaturas(req, env));
  if (p === '/assinatura' && m === 'GET') {
    const id = url.searchParams.get('id');
    if (!ehPedido(id)) throw new Falha(400, 'Pedido inválido.');
    const caixa = instancia(env, `assinatura:${id}`);
    let a = await caixa.campos();
    if (!a.pid) throw new Falha(404, 'Assinatura não encontrada.');
    // enquanto a pessoa termina de assinar, olha de pouco em pouco; depois, de vez em quando (cada pergunta custa uma ida ao Mercado Pago)
    const espera = Number(env.ASSINATURA_ESPERA) || 90000; // em milissegundos; o teste local usa menos
    if (env.MP_ACCESS_TOKEN && Date.now() - (a.buscado || 0) > (a.status === 'aberta' ? Math.min(8000, espera) : espera)) {
      await caixa.guardar({ buscado: Date.now() });
      try { a = await conferirAssinatura(env, id, a); } catch (e) { /* tenta de novo na próxima pergunta */ }
    }
    return json(req, env, { situacao: a.status, plano: a.plano, valor: a.valor, meses: a.meses, pagas: (a.aplicados || []).length, proxima: a.proxima || '', ate: a.codigoAte || a.ate, codigo: a.codigo || '', url: a.status === 'aberta' ? a.url : '' });
  }

  // O aviso do Mercado Pago só diz "olhe o pagamento tal": o que vale é a consulta feita aqui, com o token do vendedor.
  if (p === '/mp/aviso' && m === 'POST') {
    if (!env.MP_ACCESS_TOKEN) return new Response('ok');
    if (!(await instancia(env, 'geral').contar(`avisos:${hoje()}`, 3000))) return new Response('ok'); // teto: cada aviso vira uma consulta ao Mercado Pago
    let corpo = {}; try { corpo = JSON.parse((await lerTexto(req, 8192)) || '{}'); } catch (e) { /* aviso antigo vem só no endereço */ }
    const tipo = corpo.type || url.searchParams.get('type') || url.searchParams.get('topic') || '';
    if (/^(payment|subscription_|topic_chargebacks)/.test(tipo)) avisarColeta(env, ctx, 'conferir'); // recusa, estorno e cancelamento chegam ao dashboard sem esperar a meia hora
    const idPag = String(corpo.data?.id || url.searchParams.get('data.id') || (url.searchParams.get('topic') === 'payment' ? url.searchParams.get('id') : '') || '');
    if (tipo === 'payment' && /^\d{1,20}$/.test(idPag)) {
      try { await fecharPedido(env, await mercadoPago(env, 'GET', `/v1/payments/${idPag}`)); }
      catch (e) { if (!(e instanceof Falha && e.status === 404)) return new Response('tente de novo', { status: 500 }); }
    }
    return new Response('ok');
  }

  if (p === '/liberacao' && m === 'GET') {
    const id = url.searchParams.get('pedido');
    if (!ehPedido(id)) throw new Falha(400, 'Pedido inválido.');
    const caixa = instancia(env, `pedido:${id}`);
    let ped = await caixa.campos();
    if (!ped.pid) throw new Falha(404, 'Pedido não encontrado.');
    // o aviso pode atrasar ou se perder: de tempos em tempos, pergunta ao Mercado Pago pelos pagamentos deste pedido
    if (ped.status !== 'pago' && env.MP_ACCESS_TOKEN && Date.now() - (ped.buscado || 0) > 8000) {
      await caixa.guardar({ buscado: Date.now() });
      try {
        const r = await mercadoPago(env, 'GET', `/v1/payments/search?external_reference=${encodeURIComponent(id)}&sort=date_created&criteria=desc&limit=10`);
        for (const pag of (r && r.results) || []) { const f = await fecharPedido(env, pag); if (f && f.status === 'pago') { ped = f; break; } }
        if (ped.status !== 'pago') ped = await caixa.campos();
      } catch (e) { /* tenta de novo na próxima consulta */ }
    }
    if (ped.status === 'pago' && ped.gratis && !ped.cartaoOk) return json(req, env, { situacao: 'pago', cartao: true, ate: ped.ate, ...(ped.casas ? { casas: true, plano: ped.plano, modo: ped.modo, n: ped.n } : {}) }); // pago, mas o código só sai com o cartão cadastrado
    return json(req, env, ped.status === 'pago' ? { situacao: 'pago', codigo: ped.codigo } : { situacao: ped.recusado ? 'recusado' : 'aberto', url: ped.url, valor: ped.valor });
  }

  const ag = /^\/agenda\/([A-Za-z0-9_-]+)(?:\.ics)?$/.exec(p);
  if (ag && m === 'GET') {
    if (!ehToken(ag[1])) throw new Falha(404, 'Agenda não encontrada.');
    const dados = await instancia(env, `agenda:${ag[1]}`).lerAgenda();
    if (!dados) return new Response('Agenda não encontrada.\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const sem = ['airbnb', 'booking', 'direto', 'outro'].includes(url.searchParams.get('sem')) ? url.searchParams.get('sem') : '';
    return new Response(montarICS(ag[1], dados, sem), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'max-age=300', 'content-disposition': 'inline; filename="agenda.ics"' } });
  }

  if (p === '/ics' && m === 'GET') {
    const txt = await buscarICS(url.searchParams.get('url'));
    return new Response(txt, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', ...cors(req, env) } });
  }

  // páginas públicas: quem tem o link lê o que o dono publicou e responde (o hóspede preenche; a faxineira marca a saída feita)
  const pub = /^\/p\/([A-Za-z0-9_-]{16,64})$/.exec(p);
  if (pub) {
    const caixa = instancia(env, `publico:${pub[1]}`);
    if (m === 'GET') {
      const d = await caixa.lerPagina();
      if (!d) throw new Falha(404, 'Este link não existe mais.');
      if (d.dados.ate && d.dados.ate < hoje()) throw new Falha(410, 'Este link venceu. Peça um novo a quem te mandou.');
      // o link anda por WhatsApp e grupo de família: quem abre vê que já foi preenchido, mas não os documentos nem o telefone de ninguém
      // acompanhantes: lista vazia (a página antiga lê uma lista); quantos: o número, para a página nova
      const resumo = d.resposta ? { nome: comoChamarTexto(d.resposta.nome), acompanhantes: [], quantos: (d.resposta.acompanhantes || []).length, em: d.resposta.em } : null;
      return json(req, env, d.tipo === 'h' ? { tipo: 'h', dados: d.dados, resposta: resumo } : { tipo: 'f', dados: d.dados, feitas: d.feitas });
    }
    if (m === 'PUT') {
      const c = await corpoJSON(req, 900 * 1024), s = (v, n) => String(v ?? '').trim().slice(0, n);
      const d = await caixa.lerPagina();
      if (!d) throw new Falha(404, 'Este link não existe mais.');
      if (d.dados.ate && d.dados.ate < hoje()) throw new Falha(410, 'Este link venceu. Peça um novo a quem te mandou.');
      if (d.tipo === 'h') {
        if (d.dados.cancelada) throw new Falha(410, 'Esta reserva foi cancelada. Fale com quem te mandou o link.');
        const acs = (Array.isArray(c.acompanhantes) ? c.acompanhantes : []).slice(0, 20).map(a => ({ nome: s(a?.nome, 80), doc: s(a?.doc, 30) })).filter(a => a.nome || a.doc);
        const nome = s(c.nome, 80);
        if (!nome) throw new Falha(400, 'Escreva o seu nome.');
        const r = await caixa.responder({ nome, doc: s(c.doc, 30), fone: s(c.fone, 20), chegada: s(c.chegada, 12), acompanhantes: acs }, 40);
        if (r.status === 404) throw new Falha(404, 'Este link não existe mais.');
        if (r.status === 429) throw new Falha(429, 'Muitas mudanças hoje. Tente de novo amanhã.');
        if (ehId(d.dono)) await instancia(env, `cofre:${d.dono}`).novidadePublica();
        return json(req, env, { ok: true });
      }
      const fotos = (Array.isArray(c.fotos) ? c.fotos : []).slice(0, 4).filter(f => typeof f === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,}$/.test(f) && f.length <= 220000);
      const r = await caixa.marcarFeita(s(c.saida, 40), s(c.obs, 300), fotos, 60);
      if (r.status === 404) throw new Falha(404, 'Não achei essa saída. Atualize a página.');
      if (r.status === 429) throw new Falha(429, 'Muitas marcações hoje. Tente de novo amanhã.');
      if (ehId(d.dono)) await instancia(env, `cofre:${d.dono}`).novidadePublica();
      return json(req, env, { ok: true, em: r.em });
    }
    throw new Falha(405, 'Método não aceito.');
  }

  if (p === '/avaliacoes' && m === 'GET') { // as avaliações que a pessoa deixou mostrar na página de vendas
    const lista = (await instancia(env, 'avaliacoes').lerAvaliacoes()).filter(a => a.publicar && a.nota >= 4).map(a => ({ nome: a.nome, cidade: a.cidade, nota: a.nota, texto: a.texto, em: a.em }));
    return new Response(JSON.stringify(lista.slice(-50).reverse()), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'max-age=600', 'access-control-allow-origin': '*' } });
  }

  if (p === '/ia' && m === 'POST') {
    if (!env.ANTHROPIC_API_KEY) throw new Falha(503, 'A IA ainda não foi ligada neste servidor.');
    const id = req.headers.get('x-cofre-id'), auth = req.headers.get('x-cofre-auth') || '', ap = req.headers.get('x-cofre-aparelho') || '';
    if (!ehId(id) || !auth) throw new Falha(401, 'Ligue a conta na nuvem para usar a IA.');
    const quem = await assinante(env, req);
    exigirAssinante(env, quem, 'a IA');
    const { fatos } = await corpoJSON(req, 60 * 1024);
    if (!fatos || typeof fatos !== 'object') throw new Falha(400, 'Faltaram os fatos do dia.');
    const uso = await instancia(env, `cofre:${id}`).usarIA(auth, Number(env.IA_LIMITE_CONTA) || 12, ap);
    if (uso.status === 404) throw new Falha(401, 'Essa conta não existe mais na nuvem.');
    if (uso.status === 403) throw new Falha(403, NAO_CONFERE);
    if (uso.trava) throw new Falha(429, MUITAS);
    if (uso.status === 429) throw new Falha(429, 'A IA já escreveu bastante hoje para esta conta. Amanhã tem mais.');
    if (quem.pid && !(await instancia(env, `uso:${quem.pid}`).usarPorPainel('ia', Number(env.IA_LIMITE_CONTA) || 12, 0)).ok) throw new Falha(429, 'A IA já escreveu bastante hoje para este painel. Amanhã tem mais.');
    const livre = await instancia(env, 'geral').contar(`ia:${hoje()}`, Number(env.IA_LIMITE_DIA) || 2000);
    if (!livre) throw new Falha(429, 'A IA chegou ao limite do dia no servidor. Amanhã volta.');
    return json(req, env, await pedirIA(env, fatos));
  }

  if (p === '/assistente' && m === 'POST') {
    if (!env.ANTHROPIC_API_KEY || !env.ASSISTENTE_PROMPT) throw new Falha(503, 'A Assistente ainda não foi ligada neste servidor.');
    const id = req.headers.get('x-cofre-id'), auth = req.headers.get('x-cofre-auth') || '', ap = req.headers.get('x-cofre-aparelho') || '';
    if (!ehId(id) || !auth) throw new Falha(401, 'Ligue a conta na nuvem para usar a Assistente.');
    const quem = await assinante(env, req);
    exigirAssinante(env, quem, 'a Assistente');
    const corpo = await corpoJSON(req, 160 * 1024);
    const pergunta = limpoA(corpo.pergunta, 1000), fatos = corpo.fatos;
    if (!pergunta) throw new Falha(400, 'Escreva a pergunta.');
    if (!fatos || typeof fatos !== 'object' || Array.isArray(fatos)) throw new Falha(400, 'Faltaram os dados do painel.');
    const historico = (Array.isArray(corpo.historico) ? corpo.historico : []).slice(-10).map(h => ({ papel: h && h.papel === 'ia' ? 'ia' : 'eu', texto: limpoA(h && h.texto, 1500) })).filter(h => h.texto);
    // resposta pronta (pergunta genérica, primeira da conversa): confere a conta e devolve sem gastar pergunta
    const chavePronta = historico.length ? null : await chaveRespostaPronta(env, pergunta);
    if (chavePronta) {
      const pronta = await instancia(env, chavePronta).lerResposta();
      if (pronta) {
        const c = await instancia(env, `cofre:${id}`).conferirConta(auth, ap);
        if (c.status === 404) throw new Falha(401, 'Essa conta não existe mais na nuvem.');
        if (c.status === 403) throw new Falha(403, NAO_CONFERE);
        if (c.trava) throw new Falha(429, MUITAS);
        return json(req, env, { ...pronta, pronta: true });
      }
    }
    const uso = await instancia(env, `cofre:${id}`).usarAssistente(auth, Number(env.ASSISTENTE_LIMITE_CONTA) || 30, Number(env.ASSISTENTE_LIMITE_MES) || 200, ap);
    if (uso.status === 404) throw new Falha(401, 'Essa conta não existe mais na nuvem.');
    if (uso.status === 403) throw new Falha(403, NAO_CONFERE);
    if (uso.trava) throw new Falha(429, MUITAS);
    if (uso.status === 429) throw new Falha(429, uso.motivo === 'mes' ? 'Você usou todas as perguntas deste mês. No dia 1º tem mais.' : 'Você já fez muitas perguntas hoje. Amanhã tem mais.');
    if (quem.pid) {
      const up = await instancia(env, `uso:${quem.pid}`).usarPorPainel('as', Number(env.ASSISTENTE_LIMITE_CONTA) || 30, Number(env.ASSISTENTE_LIMITE_MES) || 200);
      if (!up.ok) throw new Falha(429, up.motivo === 'mes' ? 'Este painel já usou todas as perguntas do mês. No dia 1º tem mais.' : 'Este painel já fez muitas perguntas hoje. Amanhã tem mais.');
    }
    const livre = await instancia(env, 'geral').contar(`as:${hoje()}`, Number(env.ASSISTENTE_LIMITE_DIA) || 1500);
    if (!livre) throw new Falha(429, 'A Assistente chegou ao limite do dia no servidor. Amanhã volta.');
    const { _generica, ...resposta } = await pedirAssistente(env, { pergunta, historico, fatos });
    if (chavePronta && podeGuardar({ ...resposta, _generica }, fatos)) {
      // A resposta que fica guardada para todo mundo sai de uma pergunta feita SEM os dados deste dono. Assim nada que uma conta
      // escreva no painel (nem um texto plantado de propósito para a IA repetir) chega à resposta que as outras contas recebem.
      const guardar = (async () => {
        const { _generica: g, ...limpa } = await pedirAssistente(env, { pergunta, historico: [], fatos: {} });
        if (podeGuardar({ ...limpa, _generica: g }, {})) await instancia(env, chavePronta).guardarResposta(limpa, Date.now() + RESPOSTA_PRONTA_MS);
      })().catch(() => { /* sem guardar, segue */ });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(guardar); else await guardar;
    }
    return json(req, env, { ...resposta, restam: uso.restam });
  }

  const cf = /^\/cofre\/([a-f0-9]{32})(\/agendas|\/senha|\/rec|\/publicos|\/respostas|\/foto|\/indicacao|\/avaliacao|\/mestre|\/medida)?$/.exec(p);
  if (cf) {
    const id = cf[1], auth = req.headers.get('x-cofre-auth') || '', ap = req.headers.get('x-cofre-aparelho') || '';
    const cofre = instancia(env, `cofre:${id}`);
    const recusou = r => { if (r.status === 404) throw new Falha(404, 'Conta não encontrada.'); if (r.status === 403) throw new Falha(403, NAO_CONFERE); if (r.status === 429) throw new Falha(429, MUITAS); };
    if (cf[2] === '/rec' && m === 'GET') { // esqueci a senha: devolve o rec, que só abre com a chave de recuperação
      const r = await cofre.lerRec();
      if (r.status === 404) throw new Falha(404, 'Essa conta não tem chave de recuperação.');
      if (r.status === 429) throw new Falha(429, 'Muitas tentativas hoje com esta conta. Tente de novo amanhã ou chame no WhatsApp.');
      return json(req, env, { rec: r.rec, ...(r.recAdm ? { recAdm: r.recAdm } : {}) });
    }
    if (auth.length < 20) throw new Falha(401, 'Falta o código da conta.');

    if (cf[2] === '/rec') { // criar ou trocar a chave de recuperação, de um aparelho que está na conta
      if (m !== 'PUT') throw new Falha(405, 'Método não aceito.');
      const { rec, recK, recAdm } = await corpoJSON(req, 8192);
      if (!recOk(rec) || !recOk(recK) || !admOk(recAdm)) throw new Falha(400, 'Dados em formato errado.');
      const r = await cofre.gravarRec(auth, ap, rec, recK, recAdm || '');
      if (r.status === 404) throw new Falha(404, 'Conta não encontrada.');
      if (r.status === 403) throw new Falha(403, NAO_CONFERE);
      if (r.status === 429) throw new Falha(429, MUITAS);
      return json(req, env, { ok: true });
    }

    if (cf[2] === '/senha') { // troca de senha, a partir de um aparelho que ainda está na conta
      if (m !== 'PUT') throw new Falha(405, 'Método não aceito.');
      const { nova, base, dados, rec, recK, recAdm } = await corpoJSON(req, MAX_DADOS + 8192);
      if (typeof nova !== 'string' || nova.length < 20 || nova.length > 200 || typeof dados !== 'string' || !dados || dados.length > MAX_DADOS) throw new Falha(400, 'Dados em formato errado.');
      if ((rec || recK) && !(recOk(rec) && recOk(recK) && admOk(recAdm))) throw new Falha(400, 'Dados em formato errado.');
      const r = await cofre.gravar(auth, Number(base) || 0, dados, ap, nova, rec ? { rec, recK, recAdm } : null);
      if (r.status === 404) throw new Falha(404, 'Conta não encontrada.');
      if (r.status === 403) throw new Falha(403, NAO_CONFERE);
      if (r.status === 429) throw new Falha(429, MUITAS);
      if (r.status === 409) return json(req, env, { conflito: true, versao: r.versao }, 409);
      return json(req, env, { versao: r.versao });
    }

    if (cf[2] === '/mestre') { // a chave desta conta fica no servidor, para entrar com o código do e-mail
      if (m !== 'PUT') throw new Falha(405, 'Método não aceito.');
      if (!codigoLigado(env)) throw new Falha(503, 'A entrada por código ainda não foi ligada neste servidor.');
      const { mestre } = await corpoJSON(req, 2048);
      if (typeof mestre !== 'string' || !/^[A-Za-z0-9+/=]{40,48}$/.test(mestre)) throw new Falha(400, 'Dados em formato errado.');
      const r = await cofre.gravarMestre(auth, ap, await cifrarServ(env, mestre));
      if (r.status === 428) throw new Falha(428, 'Confirme o código do e-mail antes de ligar a entrada por código.');
      recusou(r);
      return json(req, env, { ok: true });
    }
    if (cf[2] === '/publicos') { // as páginas do hóspede e da faxineira desta conta: o que cada link mostra
      if (m !== 'PUT' && m !== 'POST') throw new Falha(405, 'Método não aceito.');
      const quem = await assinante(env, req);
      exigirAssinante(env, quem, 'os links do hóspede e da faxineira');
      if (m === 'POST') { // links novos: o painel guarda alguns para criar o link na hora, mesmo sem internet
        const { novos } = await corpoJSON(req, 4096);
        const r = await cofre.cunharPublicos(auth, Math.max(1, Math.min(10, Number(novos) || 1)), ap);
        if (r.status === 429 && !r.trava) throw new Falha(429, 'Muitos links esperando uso nesta conta. Use os que o painel já tem ou tente de novo amanhã.');
        recusou(r);
        return json(req, env, { tokens: r.tokens });
      }
      // tokens: os links que este aparelho conhece; hashes: a marca de cada página; publicos: só as páginas que o servidor pediu (faltam);
      // remover: os links que o dono tirou do ar. O painel antigo manda todas as páginas, sem tokens, hashes nem remover.
      const c = await corpoJSON(req, 1024 * 1024), publicos = c.publicos && typeof c.publicos === 'object' ? c.publicos : {};
      const hashes = c.hashes && typeof c.hashes === 'object' ? c.hashes : {}, legado = !Array.isArray(c.tokens);
      let tokens = [...new Set(legado ? Object.keys(publicos) : c.tokens)].filter(ehToken);
      if (legado) tokens = tokens.slice(0, LEGADO_MAX); // o painel antigo: como antes, até 60
      else if (tokens.length > PUBLICOS_MAX) throw new Falha(413, `São ${tokens.length} links abertos, e o limite é ${PUBLICOS_MAX}. Os links saem do ar sozinhos 7 dias depois da saída do hóspede; até lá, desligue os links de faxineira que não usa.`);
      if (!legado && Object.keys(publicos).length > 60) throw new Falha(413, 'Páginas demais de uma vez: mande em partes.'); // o painel antigo manda tudo: vale o corte das 60 primeiras
      const remover = (Array.isArray(c.remover) ? c.remover : []).filter(ehToken).slice(0, 300);
      const ates = {}; for (const t of tokens) { const v = publicos[t]?.dados?.ate ?? c.ates?.[t]; if (ehData(v)) ates[t] = v; }
      const r = await cofre.trocarPublicos(auth, { tokens, remover, ates }, ap);
      if (r.status === 413) throw new Falha(413, `São ${r.n} links abertos, e o limite é ${PUBLICOS_MAX}. Os links saem do ar sozinhos 7 dias depois da saída do hóspede; até lá, desligue os links de faxineira que não usa.`);
      recusou(r);
      const paginas = r.aceitos.filter(t => publicos[t] && ['h', 'f'].includes(publicos[t].tipo));
      const casaNova = Object.fromEntries(paginas.map(t => [t, casaDoLink(publicos[t].tipo, publicos[t].dados)]));
      // acima das casas do plano: nada novo vai ao ar (o que já está no ar continua abrindo); tirar do ar segue valendo
      const fora = foraDoPlano(quem, r, new Set(tokens), casaNova, hashes);
      const feitos = {}, deOutro = [];
      if (!fora) for (const t of paginas) {
        const v = publicos[t];
        const ok = await instancia(env, `publico:${t}`).publicarPagina(id, v.tipo, limparPublico(v.tipo, v.dados));
        if (ok) feitos[t] = typeof hashes[t] === 'string' ? hashes[t].slice(0, 40) : ''; else deOutro.push(t);
      }
      if (Object.keys(feitos).length) await cofre.marcarPublicados(feitos, Object.fromEntries(Object.keys(feitos).map(t => [t, casaNova[t]])));
      if (deOutro.length) { await cofre.soltarPublicos(deOutro); r.recusados.push(...deOutro); }
      // tirar do ar: a página para de abrir já (o que falhar fica marcado e tenta de novo na próxima)
      const desligados = [], apagados = [];
      for (const t of r.desligar) { try { if (await instancia(env, `publico:${t}`).desligarPagina(id)) desligados.push(t); } catch (e) { /* na próxima */ } }
      for (const t of r.apagar) { try { await instancia(env, `publico:${t}`).removerPagina(id); apagados.push(t); } catch (e) { /* na próxima */ } }
      if (desligados.length || apagados.length) await cofre.marcarRetirados(desligados, apagados);
      if (fora) throw new Falha(402, fora.frase, { assinatura: 'casas', casas: fora.casas, plano: fora.plano });
      const vivos = r.lista.filter(t => !deOutro.includes(t));
      const faltam = r.aceitos.filter(t => !(t in feitos) && !r.recusados.includes(t) && typeof hashes[t] === 'string' && r.ph[t] !== hashes[t].slice(0, 40));
      return json(req, env, { ok: true, publicos: vivos.length, vivos, recusados: r.recusados, faltam });
    }
    if (cf[2] === '/respostas') { // o que chegou pelos links: a resposta de cada hóspede e as saídas que a faxineira marcou
      if (m !== 'GET') throw new Falha(405, 'Método não aceito.');
      const r = await cofre.listaPublicos(auth, ap);
      recusou(r);
      // nada chegou desde a última olhada: responde sem abrir link nenhum (cada link aberto conta como uma chamada)
      const v = url.searchParams.get('v');
      if (v !== null && Number(v) === r.respV) return json(req, env, { igual: true, v: r.respV });
      const out = {};
      for (const t of r.tokens.slice(0, PUBLICOS_MAX)) { const x = await instancia(env, `publico:${t}`).lerRespostas(id); if (x) out[t] = x; }
      return json(req, env, { respostas: out, v: r.respV });
    }
    if (cf[2] === '/foto') { // uma foto que a faxineira mandou
      if (m !== 'GET') throw new Falha(405, 'Método não aceito.');
      const t = url.searchParams.get('t') || '', sd = String(url.searchParams.get('s') || '').slice(0, 40), i = Math.max(0, Math.min(3, Number(url.searchParams.get('i')) || 0));
      const r = await cofre.listaPublicos(auth, ap);
      recusou(r);
      if (!ehToken(t) || !(r.tokens.includes(t) || r.retirados.includes(t))) throw new Falha(404, 'Foto não encontrada.'); // link trocado: as fotos antigas continuam abrindo
      const foto = await instancia(env, `publico:${t}`).lerFoto(id, sd, i);
      if (!foto) throw new Falha(404, 'Foto não encontrada.');
      return json(req, env, { foto });
    }
    if (cf[2] === '/indicacao') { // o código de indicação desta conta, e quem chegou por ele
      const q = m === 'PUT' || m === 'DELETE' ? await corpoJSON(req, 4096) : { codigo: url.searchParams.get('codigo'), pid: url.searchParams.get('pid') };
      const codigo = String(q.codigo || '').toUpperCase(), pid = String(q.pid || '').toUpperCase();
      if (!ehCodigoInd(codigo) || !ehPid(pid)) throw new Falha(400, 'Código ou painel inválido.');
      const r = await cofre.listaPublicos(auth, ap); // só confere a senha
      recusou(r);
      const cx = instancia(env, `indicacao:${codigo}`);
      // o painel é desta pessoa: ela tem o código de liberação dele (vencido também serve, é só a prova)
      const xp = String(req.headers.get('x-painel') || '').toUpperCase(), xl = String(req.headers.get('x-licenca') || '').toUpperCase();
      const provou = xp === pid && xl.length > 0 && xl.length <= 160 && !!(await licencaVale(env, pid, xl));
      if (m === 'PUT') {
        if (!provou) throw new Falha(403, 'Recarregue a página para ativar o seu link de indicação.');
        if (!(await cx.registrarIndicacao(id, pid))) throw new Falha(409, 'Esse código já é de outra conta.');
        return json(req, env, { ok: true });
      }
      if (m === 'DELETE') { await cx.apagarIndicacao(id); return json(req, env, { ok: true }); } // a conta vai embora: o código some junto
      if (m !== 'GET') throw new Falha(405, 'Método não aceito.');
      const i = await cx.lerIndicacao();
      if (i.dono && i.dono !== id) throw new Falha(409, 'Esse código já é de outra conta.');
      if (i.dono !== id || i.pid !== pid) return json(req, env, { indicados: [] }); // o código ainda não é desta conta, ou é de outro painel: nada de liberação de ninguém
      if (provou) try { await bonusGuardados(env, pid); } catch (e) { console.error('bonus guardado', String(e)); } // liberação por Pix ou código à mão: o mês guardado entra também
      const painel = await instancia(env, `painel:${pid}`).campos();
      return json(req, env, { indicados: (i.indicados || []).map(x => ({ em: x.em, status: x.status })), ...(provou && painel.bonusEm && painel.codigo ? { bonus: { codigo: painel.codigo, ate: painel.ate, em: painel.bonusEm } } : {}) });
    }
    if (cf[2] === '/medida') { // o que o dashboard interno conta desta conta (veja medidaLimpa). Sem a coleta ligada, não faz nada.
      if (m !== 'POST') throw new Falha(405, 'Método não aceito.');
      if (!env.COLETA) return json(req, env, { ok: true, ligada: false });
      const c = await corpoJSON(req, 4096), r = await cofre.conferirConta(auth, ap);
      recusou(r);
      if (!(await instancia(env, `medida:${id}`).usarPorPainel('md', 150, 0)).ok) return json(req, env, { ok: true, ligada: true });
      const md = await medidaLimpa(c, id);
      md.criada = await cofre.criadaEm();
      if (md.ref) { // a assinatura só é ligada à conta se for do painel dela; o plano no Mercado Pago ajuda a achar a que foi feita pela página dele
        const a = await instancia(env, `assinatura:${md.ref}`).campos();
        if (a.pid && a.pid === md.painel && !a.teste) md.planoMp = a.mpPlano || ''; else md.ref = '';
      }
      avisarColeta(env, ctx, 'medida', id, md);
      return json(req, env, { ok: true, ligada: true });
    }
    if (cf[2] === '/avaliacao') { // nota e comentário de quem usa, com a permissão (ou não) de mostrar na página
      if (m !== 'POST') throw new Falha(405, 'Método não aceito.');
      const c = await corpoJSON(req, 8192), nota = Math.round(Number(c.nota));
      if (!(nota >= 1 && nota <= 5)) throw new Falha(400, 'A nota vai de 1 a 5.');
      const r = await cofre.listaPublicos(auth, ap);
      recusou(r);
      const publicar = c.publicar === true && !!(await assinante(env, req)).pid; // na página de vendas, só quem assina de verdade
      const n = await instancia(env, 'avaliacoes').guardarAvaliacao({ conta: id, nota, texto: String(c.texto || '').trim().slice(0, 600), publicar, nome: String(c.nome || '').trim().slice(0, 40), cidade: String(c.cidade || '').trim().slice(0, 60), em: Date.now() });
      return json(req, env, { ok: true, n });
    }

    if (cf[2]) {
      if (m !== 'PUT') throw new Falha(405, 'Método não aceito.');
      const { agendas } = await corpoJSON(req, 512 * 1024);
      const lista = Object.entries(agendas && typeof agendas === 'object' ? agendas : {}).filter(([t]) => ehToken(t)).slice(0, 30);
      const r = await cofre.trocarAgendas(auth, lista.map(([t]) => t), ap);
      if (r.status !== 200) throw new Falha(r.status, r.status === 404 ? 'Conta não encontrada.' : r.status === 429 ? MUITAS : NAO_CONFERE);
      for (const [t, a] of lista) {
        const eventos = (Array.isArray(a?.eventos) ? a.eventos : []).filter(e => Array.isArray(e) && ehData(e[0]) && ehData(e[1])).slice(0, 2000).map(e => [e[0], e[1], String(e[2] || '')]);
        const ok = await instancia(env, `agenda:${t}`).publicarAgenda(id, String(a?.nome || '').slice(0, 80), eventos);
        if (!ok) throw new Falha(409, 'Esse link de agenda já pertence a outra conta.');
      }
      for (const t of r.sairam) await instancia(env, `agenda:${t}`).removerAgenda(id);
      return json(req, env, { ok: true, agendas: lista.length });
    }

    if (m === 'GET') {
      const r = await cofre.ler(auth, url.searchParams.get('desde'), ap);
      if (r.status === 404) return json(req, env, { versao: 0, existe: false }, 404);
      if (r.status === 403) throw new Falha(403, NAO_CONFERE);
      if (r.status === 429) throw new Falha(429, MUITAS);
      return json(req, env, r.igual ? { versao: r.versao, igual: true, recK: r.recK, adm: r.adm } : { versao: r.versao, dados: r.dados, atualizado: r.atualizado, recK: r.recK, adm: r.adm });
    }
    if (m === 'PUT') {
      const { base, dados } = await corpoJSON(req, MAX_DADOS + 1024);
      if (typeof dados !== 'string' || !dados || dados.length > MAX_DADOS) throw new Falha(400, 'Dados em formato errado.');
      const r = await cofre.gravar(auth, Number(base) || 0, dados, ap);
      if (r.status === 403) throw new Falha(403, NAO_CONFERE);
      if (r.status === 429) throw new Falha(429, MUITAS);
      if (r.status === 409) return json(req, env, { conflito: true, versao: r.versao, dados: r.dados }, 409);
      if (r.versao === 1 && !dados.startsWith('p1.teste.')) avisarColeta(env, ctx, 'medida', id, { cadastro: true }); // conta nova (a do teste-conta.mjs não conta)
      return json(req, env, { versao: r.versao });
    }
    if (m === 'DELETE') {
      if (env.COLETA) { // o contato que está no dashboard sai junto. Primeiro ele: se falhar, nada foi apagado e a pessoa tenta de novo
        recusou(await cofre.conferirConta(auth, ap));
        try { await env.COLETA.apagarConta(id); } catch (e) { console.error('coleta: apagar', String(e)); throw new Falha(502, 'Não consegui apagar tudo agora. Nada foi apagado. Tente de novo em instantes.'); }
      }
      const r = await cofre.apagar(auth, ap);
      if (r.status === 403) throw new Falha(403, NAO_CONFERE);
      if (r.status === 429) throw new Falha(429, MUITAS);
      for (const t of r.agendas) await instancia(env, `agenda:${t}`).removerAgenda(id);
      for (const t of r.publicos || []) await instancia(env, `publico:${t}`).removerPagina(id);
      await instancia(env, 'avaliacoes').apagarAvaliacao(id); // a avaliação (nome, cidade e texto) sai junto com a conta
      return json(req, env, { ok: true });
    }
    throw new Falha(405, 'Método não aceito.');
  }

  throw new Falha(404, 'Caminho não encontrado.');
}

export default {
  async fetch(req, env, ctx) {
    try { return await rota(req, env, ctx); }
    catch (e) {
      const status = e instanceof Falha ? e.status : 500;
      if (!(e instanceof Falha)) console.error(e);
      return json(req, env, { erro: e instanceof Falha ? e.message : 'Erro no servidor.', ...(e instanceof Falha && e.extra ? e.extra : {}) }, status);
    }
  },
};
