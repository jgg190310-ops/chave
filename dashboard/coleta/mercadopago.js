/* Confere o Mercado Pago (só leitura: GET). As assinaturas vêm inteiras; os pagamentos, só os que mudaram desde a última conferência.
   A conta do Mercado Pago pode receber outras coisas: só entra o que é do Chave (assinatura conhecida). */
import { contaDoEmail, fonteOk } from './worker.js';
import { limpo } from './eventos.js';

const ms = d => { const n = Date.parse(d || ''); return Number.isFinite(n) ? n : null; };
const dia = d => { const n = ms(d); return n ? new Date(n - 3 * 3600e3).toISOString().slice(0, 10) : ''; };
const PAGINA = 50, MAX_PAGINAS = 15; // o plano grátis da Cloudflare deixa 50 chamadas por vez

async function mp(env, caminho) {
  const r = await fetch(String(env.MP_API_BASE || 'https://api.mercadopago.com').replace(/\/+$/, '') + caminho, { headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}` } });
  if (!r.ok) throw new Error(`O Mercado Pago respondeu ${r.status} em ${caminho.split('?')[0]}`);
  return r.json();
}
async function tudo(env, caminho) { // anda pelo tamanho de cada página que veio: o Mercado Pago pode mandar menos do que o pedido
  const out = [], vistos = new Set();
  for (let i = 0; i < MAX_PAGINAS; i++) {
    const r = await mp(env, `${caminho}${caminho.includes('?') ? '&' : '?'}limit=${PAGINA}&offset=${out.length}`), l = r.results || [];
    if (l.some(x => vistos.has(String(x.id)))) break; // página repetida: não dá para confiar no resto
    for (const x of l) vistos.add(String(x.id));
    out.push(...l);
    const total = Number(r.paging?.total);
    if (!l.length || (Number.isFinite(total) ? out.length >= total : l.length < PAGINA)) return out;
  }
  throw new Error('O Mercado Pago não entregou a lista inteira. Os números podem estar incompletos.');
}

export async function conferirMercadoPago(env) {
  if (!env.MP_ACCESS_TOKEN) throw new Error('Falta ligar o acesso ao Mercado Pago (MP_ACCESS_TOKEN).');
  const inicio = Date.now();
  const ligacoes = (await env.DB.prepare('SELECT ref, conta, plano_mp FROM ligacoes').all()).results;
  const porRef = new Map(ligacoes.map(l => [l.ref, l.conta])), porPlano = new Map(ligacoes.filter(l => l.plano_mp).map(l => [l.plano_mp, l]));
  const apagadas = new Set((await env.DB.prepare("SELECT id FROM assinaturas WHERE conta = 'apagada'").all()).results.map(a => a.id));

  const subs = (await tudo(env, '/preapproval/search')).filter(s => s && s.id && /^Chave:/.test(s.reason || ''));
  const lote = [];
  for (const s of subs) {
    const ar = s.auto_recurring || {}, valor = Number(ar.transaction_amount) || 0;
    if (valor < 49.9) continue; // o painel de teste paga R$ 1,00
    const lig = porPlano.get(String(s.preapproval_plan_id || '')), ref = String(s.external_reference || lig?.ref || '');
    const conta = apagadas.has(String(s.id)) ? 'apagada' : porRef.get(ref) || lig?.conta || (s.payer_email ? await contaDoEmail(s.payer_email) : '');
    const teste = Number(ar.free_trial?.frequency) || 0, criada = ms(s.date_created) || inicio;
    const primeira = teste && ar.free_trial.frequency_type === 'days' ? dia(new Date(criada + teste * 864e5).toISOString()) : dia(ar.start_date) || dia(s.date_created);
    lote.push(env.DB.prepare(`INSERT INTO assinaturas (id, ref, plano_mp, conta, valor, situacao, criada_em, primeira_cobranca, proxima, cancelada_em) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT (id) DO UPDATE SET ref = ?2, conta = CASE WHEN ?4 = '' THEN conta ELSE ?4 END, valor = ?5, situacao = ?6, proxima = ?9, cancelada_em = CASE WHEN ?6 = 'cancelled' THEN COALESCE(cancelada_em, ?10) END`)
      .bind(String(s.id), ref, String(s.preapproval_plan_id || ''), conta, valor, limpo(s.status, 20), criada, primeira, dia(s.next_payment_date), s.status === 'cancelled' ? ms(s.last_modified) || inicio : null));
  }
  if (lote.length) await env.DB.batch(lote);

  // pagamentos: do último acerto para cá, com um dia de folga (na primeira vez, desde o lançamento)
  const marca = (await env.DB.prepare("SELECT marca FROM fontes WHERE nome = 'mercadopago'").first())?.marca;
  const desde = new Date(marca ? Number(marca) - 864e5 : Date.UTC(2026, 11, 1)).toISOString();
  const pags = await tudo(env, `/v1/payments/search?sort=date_last_updated&criteria=asc&range=date_last_updated&begin_date=${encodeURIComponent(desde)}&end_date=${encodeURIComponent(new Date(inicio).toISOString())}`);
  const conhecidas = (await env.DB.prepare('SELECT id, ref FROM assinaturas').all()).results, ids = new Set(conhecidas.map(a => a.id)), refs = new Map(conhecidas.filter(a => a.ref).map(a => [a.ref, a.id]));
  const lote2 = [];
  for (const p of pags) {
    const cand = [p.metadata?.preapproval_id, p.point_of_interaction?.transaction_data?.subscription_id].map(x => String(x || '')).find(x => ids.has(x)) || refs.get(String(p.external_reference || '')) || '';
    if (!cand || p.currency_id !== 'BRL') continue;
    const criado = ms(p.date_created) || inicio;
    lote2.push(env.DB.prepare(`INSERT INTO pagamentos (id, assinatura, valor, devolvido, situacao, motivo, criado_em, aprovado_em, mudou_em) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
      ON CONFLICT (id) DO UPDATE SET devolvido = ?4, situacao = ?5, motivo = ?6, aprovado_em = ?8, mudou_em = ?9`)
      .bind(String(p.id), cand, Number(p.transaction_amount) || 0, Number(p.transaction_amount_refunded) || 0, limpo(p.status, 20), limpo(p.status_detail, 60), criado, ms(p.date_approved), ms(p.date_last_updated) || criado));
  }
  for (let i = 0; i < lote2.length; i += 100) await env.DB.batch(lote2.slice(i, i + 100));
  await fonteOk(env, 'mercadopago', String(inicio)).run();
  return { assinaturas: lote.length, pagamentos: lote2.length };
}
