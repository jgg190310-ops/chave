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
 *
 * Caminhos:
 *   GET    /ping
 *   GET    /cofre/:id?desde=N        header x-cofre-auth
 *   PUT    /cofre/:id                { base, dados }            header x-cofre-auth
 *   DELETE /cofre/:id                                           header x-cofre-auth
 *   PUT    /cofre/:id/agendas        { agendas: { token: { nome, eventos: [[entrada, saida, canal]] } } }
 *   GET    /agenda/:token.ics?sem=airbnb|booking
 *   GET    /ics?url=https://...
 *   POST   /ia                       { fatos }   headers x-cofre-id e x-cofre-auth
 *
 * Variáveis (wrangler.toml): ORIGENS, IA_LIMITE_DIA, IA_LIMITE_CONTA.
 * Secret: ANTHROPIC_API_KEY.
 */
import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';

const VERSAO = 1;
const MODELO = 'claude-opus-5-5';
const PEDACO = 100 * 1024;           // os dados cifrados são guardados em pedaços
const MAX_DADOS = 3 * 1024 * 1024;   // limite de uma conta
const MAX_ICS = 2 * 1024 * 1024;
const HOSTS_ICS = [
  'airbnb.com', 'airbnb.com.br', 'airbnb.pt', 'booking.com', 'vrbo.com', 'homeaway.com', 'expedia.com',
  'hotels.com', 'tripadvisor.com', 'google.com', 'googleusercontent.com', 'icloud.com', 'outlook.com',
  'live.com', 'office365.com', 'hostfully.com', 'temporadalivre.com', 'decolar.com', 'hospedin.com', 'stays.net',
];

class Falha extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async txt => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(txt))));
const hoje = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10); // dia em Brasília
const ehId = s => /^[a-f0-9]{32}$/.test(s || '');
const ehToken = s => /^[A-Za-z0-9_-]{16,64}$/.test(s || '');
const ehData = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

/* ---------- Durable Object: cada conta, cada agenda e o contador geral são uma instância ---------- */
export class Cofre extends DurableObject {
  async _situacao(auth) {
    const h = await this.ctx.storage.get('auth');
    if (!h) return 'nova';
    return h === await sha(auth) ? 'ok' : 'negada';
  }
  async _lerDados() {
    const n = (await this.ctx.storage.get('pedacos')) || 0;
    if (!n) return '';
    const chaves = [...Array(n)].map((_, i) => `dados:${i}`);
    const mapa = await this.ctx.storage.get(chaves);
    return chaves.map(k => mapa.get(k) || '').join('');
  }

  /* conta */
  async ler(auth, desde) {
    const s = await this._situacao(auth);
    if (s === 'nova') return { status: 404 };
    if (s === 'negada') return { status: 403 };
    const versao = (await this.ctx.storage.get('versao')) || 0;
    if (desde && Number(desde) === versao) return { status: 200, versao, igual: true };
    return { status: 200, versao, dados: await this._lerDados(), atualizado: (await this.ctx.storage.get('atualizado')) || 0 };
  }
  async gravar(auth, base, dados) {
    const s = await this._situacao(auth);
    if (s === 'negada') return { status: 403 };
    const versao = (await this.ctx.storage.get('versao')) || 0;
    if (Number(base) !== versao) return { status: 409, versao, dados: await this._lerDados() };
    const pedacos = [];
    for (let i = 0; i < dados.length; i += PEDACO) pedacos.push(dados.slice(i, i + PEDACO));
    const antes = (await this.ctx.storage.get('pedacos')) || 0;
    const novo = { versao: versao + 1, pedacos: pedacos.length, atualizado: Date.now() };
    pedacos.forEach((p, i) => { novo[`dados:${i}`] = p; });
    if (s === 'nova') { novo.auth = await sha(auth); novo.criado = Date.now(); }
    await this.ctx.storage.put(novo);
    if (antes > pedacos.length) await this.ctx.storage.delete([...Array(antes - pedacos.length)].map((_, i) => `dados:${pedacos.length + i}`));
    return { status: 200, versao: versao + 1 };
  }
  async apagar(auth) {
    const s = await this._situacao(auth);
    if (s === 'nova') return { status: 404, agendas: [] };
    if (s === 'negada') return { status: 403, agendas: [] };
    const agendas = (await this.ctx.storage.get('agendas')) || [];
    await this.ctx.storage.deleteAll();
    return { status: 200, agendas };
  }
  async trocarAgendas(auth, tokens) {
    const s = await this._situacao(auth);
    if (s !== 'ok') return { status: s === 'nova' ? 404 : 403 };
    const antes = (await this.ctx.storage.get('agendas')) || [];
    await this.ctx.storage.put('agendas', tokens);
    return { status: 200, sairam: antes.filter(t => !tokens.includes(t)) };
  }
  async usarIA(auth, limite) {
    const s = await this._situacao(auth);
    if (s !== 'ok') return { status: s === 'nova' ? 404 : 403 };
    const chave = `ia:${hoje()}`, n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > limite) return { status: 429 };
    await this.ctx.storage.put(chave, n);
    return { status: 200, usadas: n };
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

  /* contador geral (limite diário da IA para o servidor todo) */
  async contar(chave, limite) {
    const n = ((await this.ctx.storage.get(chave)) || 0) + 1;
    if (n > limite) return false;
    await this.ctx.storage.put(chave, n);
    return true;
  }
}

const instancia = (env, nome) => env.COFRES.get(env.COFRES.idFromName(nome));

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
    'access-control-allow-headers': 'content-type, x-cofre-id, x-cofre-auth',
    'access-control-max-age': '86400',
    vary: 'origin',
  } : { vary: 'origin' };
}
const json = (req, env, corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(req, env) } });

async function corpoJSON(req, max) {
  const txt = await req.text();
  if (txt.length > max) throw new Falha(413, 'Os dados passaram do tamanho que o servidor guarda.');
  try { return JSON.parse(txt || '{}'); } catch (e) { throw new Falha(400, 'Pedido em formato errado.'); }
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
  try { r = await fetch(u.toString(), { headers: { 'user-agent': 'PainelImovel/1 (calendario)', accept: 'text/calendar, */*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) }); }
  catch (e) { throw new Falha(504, 'O site do calendário não respondeu. Tente de novo daqui a pouco.'); }
  if (!hostPermitido(new URL(r.url || u.toString()).hostname)) throw new Falha(400, 'O link levou para outro site.');
  if (r.status === 404 || r.status === 410) throw new Falha(404, 'O site diz que esse calendário não existe mais. Gere o link de novo na plataforma.');
  if (!r.ok) throw new Falha(502, `O site do calendário respondeu com erro ${r.status}.`);
  const txt = await r.text();
  if (txt.length > MAX_ICS) throw new Falha(413, 'Esse calendário é grande demais.');
  if (!/BEGIN:VCALENDAR/i.test(txt)) throw new Falha(422, 'O link não devolveu um calendário. Confira se copiou o link de exportar (.ics).');
  return txt;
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
    resp = await client.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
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

/* ---------- rotas ---------- */
async function rota(req, env) {
  const url = new URL(req.url), p = url.pathname.replace(/\/+$/, '') || '/', m = req.method;
  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) });

  if (p === '/ping' || p === '/') return json(req, env, { ok: true, servidor: 'painel', versao: VERSAO, ia: !!env.ANTHROPIC_API_KEY });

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

  if (p === '/ia' && m === 'POST') {
    if (!env.ANTHROPIC_API_KEY) throw new Falha(503, 'A IA ainda não foi ligada neste servidor.');
    const id = req.headers.get('x-cofre-id'), auth = req.headers.get('x-cofre-auth') || '';
    if (!ehId(id) || !auth) throw new Falha(401, 'Ligue a conta na nuvem para usar a IA.');
    const { fatos } = await corpoJSON(req, 60 * 1024);
    if (!fatos || typeof fatos !== 'object') throw new Falha(400, 'Faltaram os fatos do dia.');
    const uso = await instancia(env, `cofre:${id}`).usarIA(auth, Number(env.IA_LIMITE_CONTA) || 12);
    if (uso.status === 404) throw new Falha(401, 'Essa conta não existe mais na nuvem.');
    if (uso.status === 403) throw new Falha(403, 'O código desta conta não confere.');
    if (uso.status === 429) throw new Falha(429, 'A IA já escreveu bastante hoje para esta conta. Amanhã tem mais.');
    const livre = await instancia(env, 'geral').contar(`ia:${hoje()}`, Number(env.IA_LIMITE_DIA) || 60);
    if (!livre) throw new Falha(429, 'A IA chegou ao limite do dia no servidor. Amanhã volta.');
    return json(req, env, await pedirIA(env, fatos));
  }

  const cf = /^\/cofre\/([a-f0-9]{32})(\/agendas)?$/.exec(p);
  if (cf) {
    const id = cf[1], auth = req.headers.get('x-cofre-auth') || '';
    if (auth.length < 20) throw new Falha(401, 'Falta o código da conta.');
    const cofre = instancia(env, `cofre:${id}`);

    if (cf[2]) {
      if (m !== 'PUT') throw new Falha(405, 'Método não aceito.');
      const { agendas } = await corpoJSON(req, 512 * 1024);
      const lista = Object.entries(agendas && typeof agendas === 'object' ? agendas : {}).filter(([t]) => ehToken(t)).slice(0, 30);
      const r = await cofre.trocarAgendas(auth, lista.map(([t]) => t));
      if (r.status !== 200) throw new Falha(r.status === 404 ? 404 : 403, r.status === 404 ? 'Conta não encontrada.' : 'O código desta conta não confere.');
      for (const [t, a] of lista) {
        const eventos = (Array.isArray(a?.eventos) ? a.eventos : []).filter(e => Array.isArray(e) && ehData(e[0]) && ehData(e[1])).slice(0, 2000).map(e => [e[0], e[1], String(e[2] || '')]);
        const ok = await instancia(env, `agenda:${t}`).publicarAgenda(id, String(a?.nome || '').slice(0, 80), eventos);
        if (!ok) throw new Falha(409, 'Esse link de agenda já pertence a outra conta.');
      }
      for (const t of r.sairam) await instancia(env, `agenda:${t}`).removerAgenda(id);
      return json(req, env, { ok: true, agendas: lista.length });
    }

    if (m === 'GET') {
      const r = await cofre.ler(auth, url.searchParams.get('desde'));
      if (r.status === 404) return json(req, env, { versao: 0, existe: false }, 404);
      if (r.status === 403) throw new Falha(403, 'O código desta conta não confere.');
      return json(req, env, r.igual ? { versao: r.versao, igual: true } : { versao: r.versao, dados: r.dados, atualizado: r.atualizado });
    }
    if (m === 'PUT') {
      const { base, dados } = await corpoJSON(req, MAX_DADOS + 1024);
      if (typeof dados !== 'string' || !dados || dados.length > MAX_DADOS) throw new Falha(400, 'Dados em formato errado.');
      const r = await cofre.gravar(auth, Number(base) || 0, dados);
      if (r.status === 403) throw new Falha(403, 'O código desta conta não confere.');
      if (r.status === 409) return json(req, env, { conflito: true, versao: r.versao, dados: r.dados }, 409);
      return json(req, env, { versao: r.versao });
    }
    if (m === 'DELETE') {
      const r = await cofre.apagar(auth);
      if (r.status === 403) throw new Falha(403, 'O código desta conta não confere.');
      for (const t of r.agendas) await instancia(env, `agenda:${t}`).removerAgenda(id);
      return json(req, env, { ok: true });
    }
    throw new Falha(405, 'Método não aceito.');
  }

  throw new Falha(404, 'Caminho não encontrado.');
}

export default {
  async fetch(req, env) {
    try { return await rota(req, env); }
    catch (e) {
      const status = e instanceof Falha ? e.status : 500;
      if (!(e instanceof Falha)) console.error(e);
      return json(req, env, { erro: e instanceof Falha ? e.message : 'Erro no servidor.' }, status);
    }
  },
};
