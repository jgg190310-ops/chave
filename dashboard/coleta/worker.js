/**
 * Coleta do dashboard interno da Chave (Cloudflare Worker "chave-coleta").
 *
 *   POST /v                     o site avisa uma visita ou um clique (sem cookie, sem IP guardado)
 *   RPC  medida, assinatura...  o servidor do painel conta o que aconteceu numa conta (só ele chama, por service binding)
 *   cron a cada 30 minutos      confere assinaturas e pagamentos no Mercado Pago
 *
 * Se este servidor cair, o site, o painel e o pagamento continuam: ninguém espera por ele.
 */
import { WorkerEntrypoint } from 'cloudflare:workers';
import { DO_SITE, FERRAMENTAS, limpo, diaDe, origemDe } from './eventos.js';
import { conferirMercadoPago } from './mercadopago.js';

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
export const contaDoEmail = async e => (await sha('painel:conta:' + String(e).trim().toLowerCase())).slice(0, 32); // o mesmo número do servidor do painel
const ROBO = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp\/|curl|wget|python/i;
const LIMITE_VISITANTE = 200; // eventos por visitante por dia: passou disso é robô ou abuso

export async function ignoradas(env) {
  return new Set(await Promise.all(String(env.CONTAS_IGNORADAS || '').split(',').map(x => x.trim()).filter(Boolean).map(contaDoEmail)));
}
export const fonteOk = (env, nome, marca = '') => env.DB.prepare(
  'INSERT INTO fontes (nome, ok_em, marca) VALUES (?1, ?2, ?3) ON CONFLICT (nome) DO UPDATE SET ok_em = ?2, erro = \'\', erro_em = NULL, marca = CASE WHEN ?3 = \'\' THEN marca ELSE ?3 END').bind(nome, Date.now(), marca);
export const fonteErro = (env, nome, erro) => env.DB.prepare(
  'INSERT INTO fontes (nome, erro_em, erro) VALUES (?1, ?2, ?3) ON CONFLICT (nome) DO UPDATE SET erro_em = ?2, erro = ?3').bind(nome, Date.now(), limpo(erro, 200));

/* O número do visitante: IP e navegador misturados com um sal sorteado que só vale hoje e é apagado amanhã.
   Serve para não contar a mesma pessoa duas vezes no dia. Não dá para voltar ao IP nem ligar um dia ao outro. */
let salHoje = null;
async function sal(env, dia) {
  if (salHoje?.dia === dia) return salHoje.valor;
  await env.DB.prepare('INSERT OR IGNORE INTO sal (dia, valor) VALUES (?, ?)').bind(dia, hex(crypto.getRandomValues(new Uint8Array(32)))).run();
  const valor = (await env.DB.prepare('SELECT valor FROM sal WHERE dia = ?').bind(dia).first()).valor;
  salHoje = { dia, valor };
  return valor;
}

async function receberVisita(req, env) {
  if (Number(req.headers.get('content-length') || 0) > 2048) return 413;
  const ua = req.headers.get('user-agent') || '';
  if (!ua || ROBO.test(ua)) return 204;
  const texto = await req.text();
  if (texto.length > 2048) return 413;
  let c; try { c = JSON.parse(texto); } catch (e) { return 400; }
  if (!c || typeof c !== 'object' || !DO_SITE.includes(c.n)) return 400;
  const agora = Date.now(), dia = diaDe(agora), o = c.o && typeof c.o === 'object' ? c.o : {};
  const visitante = (await sha(`${await sal(env, dia)}|${req.headers.get('cf-connecting-ip') || ''}|${ua}`)).slice(0, 20);
  const cf = req.cf || {}, cidade = cf.city ? limpo(`${cf.city}${cf.regionCode ? ', ' + cf.regionCode : ''}`, 60) : '';
  const pagina = limpo(c.p, 60).toLowerCase().replace(/[^a-z0-9/_-]/g, '') || '/';
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO eventos (em, dia, nome, visitante, entrada, pagina, alvo, origem, campanha, conteudo, cidade, aparelho)
      SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
      WHERE (SELECT COUNT(*) FROM (SELECT 1 FROM eventos WHERE visitante = ?4 AND dia = ?2 LIMIT ${LIMITE_VISITANTE})) < ${LIMITE_VISITANTE}`)
      .bind(agora, dia, c.n, visitante, c.e === 1 ? 1 : 0, pagina, limpo(c.a, 40), origemDe(o), limpo(o.utm_campaign, 80), limpo(o.utm_content, 80), cidade, /Mobi|Android|iPhone/i.test(ua) ? 'celular' : 'computador'),
    fonteOk(env, 'site'),
  ]);
  return 204;
}

const inteiro = v => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(0, Math.min(100000, Math.floor(Number(v)))) : null);
const evento = (env, nome, conta, { n = 1, alvo = '', origem = '', campanha = '', em = Date.now() } = {}) => env.DB.prepare(
  'INSERT INTO eventos (em, dia, nome, conta, n, alvo, origem, campanha) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(em, diaDe(em), nome, conta, n, alvo, origem, campanha);

export default class Coleta extends WorkerEntrypoint {
  async fetch(req) {
    const env = this.env, o = req.headers.get('origin') || '', ok = String(env.ORIGENS || '').split(',').map(x => x.trim()).includes(o);
    const h = { 'cache-control': 'no-store', vary: 'origin', ...(ok ? { 'access-control-allow-origin': o } : {}) };
    if (new URL(req.url).pathname !== '/v' || req.method !== 'POST') return new Response(null, { status: 404, headers: h });
    if (!ok) return new Response(null, { status: 403, headers: h });
    try { return new Response(null, { status: await receberVisita(req, env), headers: h }); }
    catch (e) { console.error('visita', String(e)); return new Response(null, { status: 500, headers: h }); }
  }

  /* O servidor do painel já conferiu a senha da conta antes de chamar. m: { cadastro, criada, login, painel, contato, origem, contagens, uso, ref, interno } */
  async medida(conta, m) {
    if (!/^[a-f0-9]{32}$/.test(conta || '') || !m || typeof m !== 'object') return false;
    const env = this.env, agora = Date.now(), dia = diaDe(agora), lote = [];
    const antes = (await env.DB.prepare('SELECT * FROM clientes WHERE conta = ?').bind(conta).first()) || {};
    const interno = antes.interno || m.interno === true || (await ignoradas(env)).has(conta) ? 1 : 0;
    const ct = m.contato || {}, cg = m.contagens || {}, og = m.origem && typeof m.origem === 'object' ? m.origem : null;
    const origem = antes.origem || (og ? origemDe(og) : ''), campanha = antes.campanha || (og ? limpo(og.utm_campaign, 80) : '');
    const casas = inteiro(cg.casas), cals = inteiro(cg.calendarios), res = inteiro(cg.reservas);
    const cadastro = antes.cadastro_em || (m.cadastro ? agora : inteiroMs(m.criada));
    lote.push(env.DB.prepare(`INSERT INTO clientes (conta, painel, nome, email, whatsapp, origem, campanha, casas, calendarios, reservas, cadastro_em, primeira_casa_em, primeiro_calendario_em, ultimo_acesso, interno)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
      ON CONFLICT (conta) DO UPDATE SET painel = CASE WHEN ?2 = '' THEN painel ELSE ?2 END, nome = CASE WHEN ?3 = '' THEN nome ELSE ?3 END,
        email = CASE WHEN ?4 = '' THEN email ELSE ?4 END, whatsapp = CASE WHEN ?5 = '' THEN whatsapp ELSE ?5 END, origem = CASE WHEN origem = '' THEN ?6 ELSE origem END, campanha = CASE WHEN campanha = '' THEN ?7 ELSE campanha END,
        casas = COALESCE(?8, casas), calendarios = COALESCE(?9, calendarios), reservas = COALESCE(?10, reservas), cadastro_em = COALESCE(cadastro_em, ?11),
        primeira_casa_em = COALESCE(primeira_casa_em, ?12), primeiro_calendario_em = COALESCE(primeiro_calendario_em, ?13), ultimo_acesso = COALESCE(?14, ultimo_acesso), interno = MAX(interno, ?15)`)
      .bind(conta, /^[A-Z0-9]{8}$/.test(m.painel || '') ? m.painel : '', limpo(ct.nome, 80), limpo(ct.email, 120).toLowerCase(), limpo(ct.whatsapp, 20).replace(/\D/g, ''), origem, campanha,
        casas, cals, res, cadastro, casas > 0 ? agora : null, cals > 0 ? agora : null, m.cadastro && !m.contagens ? null : agora, interno));
    if (m.cadastro === true) lote.push(env.DB.prepare("INSERT INTO eventos (em, dia, nome, conta) SELECT ?1, ?2, 'cadastro', ?3 WHERE NOT EXISTS (SELECT 1 FROM eventos WHERE conta = ?3 AND nome = 'cadastro')").bind(agora, dia, conta));
    if (m.login === true) lote.push(evento(env, 'login', conta));
    // a primeira contagem de uma conta antiga é o que ela já tinha, não algo feito agora: só a diferença vira evento
    const nova = antes.casas == null && antes.cadastro_em && agora - antes.cadastro_em < 864e5;
    for (const [nome, v, a] of [['imovel_cadastrado', casas, antes.casas], ['calendario_conectado', cals, antes.calendarios], ['reserva_criada', res, antes.reservas]])
      if (v !== null && (a != null || nova) && v > (a || 0)) lote.push(evento(env, nome, conta, { n: v - (a || 0) }));
    for (const [f, n] of Object.entries(m.uso && typeof m.uso === 'object' ? m.uso : {}))
      if (FERRAMENTAS.includes(f) && inteiro(n) > 0) lote.push(env.DB.prepare('INSERT INTO uso (dia, conta, ferramenta, n) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n').bind(dia, conta, f, Math.min(500, inteiro(n))));
    if (/^[A-Za-z0-9_-]{16,64}$/.test(m.ref || '')) lote.push(this._liga(m.ref, conta, m.planoMp));
    lote.push(fonteOk(env, 'painel'));
    await env.DB.batch(lote);
    return true;
  }
  _liga(ref, conta, planoMp = '') { // a primeira ligação vale: outra conta não toma a assinatura de ninguém
    return this.env.DB.prepare('INSERT INTO ligacoes (ref, conta, plano_mp) VALUES (?1, ?2, ?3) ON CONFLICT (ref) DO UPDATE SET plano_mp = CASE WHEN ?3 = \'\' THEN plano_mp ELSE ?3 END').bind(ref, conta, limpo(planoMp, 64));
  }
  /* nasceu uma assinatura no servidor do painel */
  async assinatura({ ref, email } = {}) {
    if (!ref || !email) return false;
    await this._liga(ref, await contaDoEmail(email)).run();
    return true;
  }
  /* a pessoa apagou a conta: nome, e-mail, WhatsApp, uso e eventos somem. Os pagamentos ficam (obrigação fiscal), sem dizer de quem são. */
  async apagarConta(conta) {
    if (!/^[a-f0-9]{32}$/.test(conta || '')) return false;
    await this.env.DB.batch(['DELETE FROM clientes WHERE conta = ?', 'DELETE FROM uso WHERE conta = ?', 'DELETE FROM ligacoes WHERE conta = ?', "UPDATE eventos SET conta = 'apagada' WHERE conta = ?", "UPDATE assinaturas SET conta = 'apagada' WHERE conta = ?"].map(q => this.env.DB.prepare(q).bind(conta)));
    return true;
  }

  /* o Mercado Pago avisou que algo mudou: confere já, no máximo uma vez a cada 2 minutos */
  async conferir() {
    const f = await this.env.DB.prepare("SELECT ok_em FROM fontes WHERE nome = 'mercadopago'").first();
    if (f?.ok_em && Date.now() - f.ok_em < 120e3) return false;
    await this._mercadoPago();
    return true;
  }
  async _mercadoPago() {
    const env = this.env;
    try { await conferirMercadoPago(env); }
    catch (e) { console.error('mercado pago', String(e)); await fonteErro(env, 'mercadopago', e.message || String(e)).run(); }
  }
  async scheduled() {
    const env = this.env;
    for (const c of await ignoradas(env)) await env.DB.prepare('INSERT INTO clientes (conta, interno) VALUES (?, 1) ON CONFLICT (conta) DO UPDATE SET interno = 1').bind(c).run(); // entrou na lista depois: sai das contas também
    await this._mercadoPago();
    await env.DB.prepare('DELETE FROM sal WHERE dia < ?').bind(diaDe(Date.now())).run();
  }
}
const inteiroMs = v => (Number(v) > 1.6e12 && Number(v) <= Date.now() ? Number(v) : null);
