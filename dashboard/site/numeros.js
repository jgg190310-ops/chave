/* As contas do dashboard. Regra: sem dado vira null (a tela mostra "sem dados ainda"), nunca zero inventado.
   "Interno" (João, sócio, testes) fica fora de tudo. Dia é o de Brasília. */
export const PLANOS = [[49.9, '1 casa'], [79.9, '2 a 5 casas'], [109.9, '6 a 10 casas'], [119.9, 'Mais de 10 casas']];
const planoDe = v => (PLANOS.find(p => Math.abs(p[0] - v) < 0.01) || [0, 'Outro valor'])[1];
const r2 = n => Math.round(n * 100) / 100, soma = (l, f) => r2(l.reduce((t, x) => t + f(x), 0));
const diaDe = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const mais = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const FORA = "conta NOT IN (SELECT conta FROM clientes WHERE interno = 1)";

/* só SELECT passa: o dashboard não edita nem apaga nada */
export function ler(env, sql, ...v) {
  if (!/^\s*(SELECT|WITH)\b/i.test(sql) || sql.includes(';')) throw new Error('O dashboard só lê.');
  return env.DB.prepare(sql).bind(...v);
}

/* Como cada assinatura estava no fim do dia T. Pagante: ativa e com pelo menos uma mensalidade aprovada e não devolvida. */
export function estadoEm(a, pags, T) {
  if (diaDe(a.criada_em) > T || a.situacao === 'pending') return null;
  if (a.cancelada_em && diaDe(a.cancelada_em) <= T) return 'cancelada';
  if (a.situacao === 'paused') return 'pausada';
  const meus = pags.filter(p => diaDe(p.criado_em) <= T), ok = meus.filter(p => p.aprovado_em && diaDe(p.aprovado_em) <= T && p.devolvido < p.valor && p.situacao === 'approved');
  const ultimo = meus.filter(p => p.situacao === 'approved' || p.situacao === 'rejected').at(-1);
  if (ultimo && ultimo.situacao === 'rejected') return 'recusada';
  if (ok.length) return 'pagante';
  return a.primeira_cobranca > T ? 'teste' : 'aguardando'; // aguardando: o teste acabou e a 1ª cobrança ainda não apareceu
}

export async function montar(env, de, ate, agora = Date.now()) {
  const hoje = diaDe(agora), dias = Math.round((Date.parse(ate) - Date.parse(de)) / 864e5) + 1, ade = mais(de, -dias), aate = mais(de, -1);
  const q = (sql, ...v) => ler(env, sql, ...v), P = "dia BETWEEN ? AND ? AND nome = 'visita'";
  const r = (await env.DB.batch([
    q('SELECT * FROM fontes'),
    q("SELECT MIN(CASE WHEN visitante <> '' THEN dia END) site, MIN(CASE WHEN conta <> '' THEN dia END) painel FROM eventos"),
    q(`SELECT dia, COUNT(DISTINCT visitante) v, SUM(entrada) s, COUNT(*) p FROM eventos WHERE ${P} GROUP BY dia ORDER BY dia`, ade, ate),
    q(`SELECT origem k, SUM(entrada) n FROM eventos WHERE ${P} GROUP BY 1 HAVING SUM(entrada) > 0 ORDER BY n DESC`, de, ate),
    q(`SELECT pagina k, COUNT(*) n FROM eventos WHERE ${P} GROUP BY 1 ORDER BY n DESC LIMIT 12`, de, ate),
    q(`SELECT cidade k, SUM(entrada) n FROM eventos WHERE ${P} GROUP BY 1 HAVING SUM(entrada) > 0 ORDER BY n DESC LIMIT 12`, de, ate),
    q(`SELECT aparelho k, SUM(entrada) n FROM eventos WHERE ${P} GROUP BY 1 HAVING SUM(entrada) > 0 ORDER BY n DESC`, de, ate),
    q("SELECT campanha k, SUM(entrada) n FROM eventos WHERE dia BETWEEN ? AND ? AND nome = 'visita' AND campanha <> '' GROUP BY 1 HAVING SUM(entrada) > 0 ORDER BY n DESC LIMIT 12", de, ate),
    q("SELECT CASE WHEN dia >= ?1 THEN 1 ELSE 0 END agora, nome, alvo k, COUNT(*) n FROM eventos WHERE dia BETWEEN ?2 AND ?3 AND nome IN ('clique_principal', 'clique_whatsapp', 'checkout') GROUP BY 1, 2, 3 ORDER BY n DESC", de, ade, ate),
    q(`SELECT dia, COUNT(*) n FROM eventos WHERE nome = 'cadastro' AND dia >= ? AND ${FORA} GROUP BY dia`, mais(ade < mais(hoje, -13) ? ade : mais(hoje, -13), 0)),
    q(`SELECT COUNT(DISTINCT CASE WHEN dia >= ?1 THEN conta END) agora, COUNT(DISTINCT CASE WHEN dia < ?1 THEN conta END) antes FROM uso WHERE dia BETWEEN ?2 AND ?3 AND ${FORA}`, de, ade, ate),
    q(`SELECT ferramenta k, SUM(n) n, COUNT(DISTINCT conta) contas FROM uso WHERE dia BETWEEN ? AND ? AND ${FORA} GROUP BY 1 ORDER BY contas DESC, n DESC`, de, ate),
    q('SELECT * FROM clientes WHERE interno = 0 ORDER BY cadastro_em DESC'),
    q(`SELECT * FROM assinaturas WHERE ${FORA} ORDER BY criada_em`),
    q('SELECT * FROM pagamentos ORDER BY criado_em'),
  ])).map(x => x.results);
  const [fontes, [desde], porDia, origens, paginas, cidades, aparelhos, campanhas, cliques, cadDia, [ativos], uso, clientes, assin, todosPags] = r;
  const fonte = Object.fromEntries(fontes.map(f => [f.nome, f])), temSite = !!desde.site, temPainel = !!desde.painel || clientes.length > 0, temMP = !!fonte.mercadopago?.ok_em;
  const ids = new Set(assin.map(a => a.id)), pags = todosPags.filter(p => ids.has(p.assinatura)), pagsDe = new Map(assin.map(a => [a.id, []]));
  for (const p of pags) pagsDe.get(p.assinatura).push(p);
  const no = (d, a, b) => d >= a && d <= b, comparaSite = temSite && desde.site <= ade, comparaPainel = !!desde.painel && desde.painel <= ade;

  /* visão geral: [agora, antes]; antes null = não há período anterior medido por inteiro */
  const estados = T => assin.map(a => [a, estadoEm(a, pagsDe.get(a.id), T)]);
  const fim = ate > hoje ? hoje : ate, E1 = estados(fim), E0 = estados(aate), qtd = (E, s) => E.filter(x => x[1] === s).length;
  const mrr = E => soma(E.filter(x => x[1] === 'pagante'), x => x[0].valor);
  const canc = (a, b) => assin.filter(x => x.cancelada_em && no(diaDe(x.cancelada_em), a, b)).length;
  const comeco = assin.length ? diaDe(assin[0].criada_em) : '', comparaMP = temMP && !!comeco && comeco <= aate;
  const par = (tem, compara, x, y) => (tem ? [x, compara ? y : null] : null);
  const visitas = (a, b, c) => porDia.filter(x => no(x.dia, a, b)).reduce((t, x) => t + x[c], 0);
  const cads = (a, b) => cadDia.filter(x => no(x.dia, a, b)).reduce((t, x) => t + x.n, 0);
  const resumo = {
    visitantes: par(temSite, comparaSite, visitas(de, ate, 'v'), visitas(ade, aate, 'v')),
    cadastros: par(!!desde.painel, comparaPainel, cads(de, ate), cads(ade, aate)),
    ativos: par(temPainel, comparaPainel, ativos.agora, ativos.antes),
    testes: par(temMP, comparaMP, qtd(E1, 'teste'), qtd(E0, 'teste')),
    pagantes: par(temMP, comparaMP, qtd(E1, 'pagante'), qtd(E0, 'pagante')),
    mrr: par(temMP, comparaMP, mrr(E1), mrr(E0)),
    cancelamentos: par(temMP, comparaMP, canc(de, ate), canc(ade, aate)),
  };

  /* clientes: a última assinatura de cada conta; assinatura sem conta conhecida aparece sem contato */
  const ultima = new Map(); for (const a of assin) if (a.conta && a.conta !== 'apagada') ultima.set(a.conta, a);
  const linha = (c, a) => {
    const st = a ? estadoEm(a, pagsDe.get(a.id), hoje) || 'aberta' : temMP ? 'sem_assinatura' : null;
    return { nome: c.nome || '', email: c.email || '', whatsapp: c.whatsapp || '', painel: c.painel || '', plano: a ? planoDe(a.valor) : '', casas: c.casas ?? null, calendarios: c.calendarios ?? null, reservas: c.reservas ?? null,
      origem: c.origem || '', cadastro: c.cadastro_em ? diaDe(c.cadastro_em) : a ? diaDe(a.criada_em) : '', acesso: c.ultimo_acesso ? diaDe(c.ultimo_acesso) : '', situacao: st, fimTeste: st === 'teste' ? a.primeira_cobranca : '',
      parado: !!c.ultimo_acesso && agora - c.ultimo_acesso > 7 * 864e5 && st !== 'cancelada', acabando: st === 'teste' && a.primeira_cobranca <= mais(hoje, 3) };
  };
  const contas = new Set(clientes.map(c => c.conta));
  const lista = [...clientes.map(c => linha(c, ultima.get(c.conta))), ...assin.filter(a => !contas.has(a.conta) && a.situacao !== 'pending').map(a => linha({}, a))];

  /* funil: do site ao cadastro são totais; do cadastro em diante, as mesmas pessoas (quem se cadastrou no período) */
  const turma = desde.painel ? clientes.filter(c => c.cadastro_em && no(diaDe(c.cadastro_em), de, ate)) : null;
  const pagou = c => { const a = assin.filter(x => x.conta === c.conta); return a.some(x => pagsDe.get(x.id).some(p => p.situacao === 'approved' && p.devolvido < p.valor)); };
  const funil = [
    { nome: 'Visualizações no Instagram', n: null, falta: 'não conectado' },
    { nome: 'Visitas no site', n: temSite ? visitas(de, ate, 's') : null, totais: true },
    { nome: 'Cadastros', n: turma && turma.length, totais: true },
    { nome: 'Primeiro imóvel', n: turma && turma.filter(c => c.primeira_casa_em).length },
    { nome: 'Calendário conectado', n: turma && turma.filter(c => c.primeira_casa_em && c.primeiro_calendario_em).length },
    { nome: 'Pagante', n: turma && temMP ? turma.filter(c => c.primeira_casa_em && c.primeiro_calendario_em && pagou(c)).length : null },
  ];

  /* financeiro */
  const noP = (ms, a, b) => ms && no(diaDe(ms), a, b), aprov = (a, b) => pags.filter(p => noP(p.aprovado_em, a, b)), rec = (a, b) => pags.filter(p => p.situacao === 'rejected' && noP(p.criado_em, a, b));
  const val = p => p.valor - p.devolvido, vindas = E1.filter(([a, s]) => ['teste', 'pagante', 'aguardando', 'recusada'].includes(s) && a.situacao === 'authorized' && no(a.proxima || a.primeira_cobranca, hoje, mais(hoje, 30)));
  const doId = new Map(assin.map(a => [a.id, a])), nomeDe = new Map(clientes.map(c => [c.conta, c.nome || c.email]));
  const financeiro = temMP ? {
    recebido: [soma(aprov(de, ate), val), comparaMP ? soma(aprov(ade, aate), val) : null], recusado: [soma(rec(de, ate), p => p.valor), comparaMP ? soma(rec(ade, aate), p => p.valor) : null],
    devolvido: soma(pags.filter(p => p.devolvido && noP(p.mudou_em, de, ate)), p => p.devolvido), cancelado: soma(assin.filter(a => noP(a.cancelada_em, de, ate)), a => a.valor),
    previsto: soma(vindas, ([a]) => a.valor), previstas: vindas.length,
    planos: PLANOS.map(([v, k]) => ({ k, n: soma(aprov(de, ate).filter(p => planoDe(doId.get(p.assinatura).valor) === k), val), assinantes: E1.filter(([a, s]) => s === 'pagante' && planoDe(a.valor) === k).length })),
    pagamentos: pags.filter(p => noP(p.criado_em, de, ate)).reverse().slice(0, 300).map(p => ({ dia: diaDe(p.aprovado_em || p.criado_em), quem: nomeDe.get(doId.get(p.assinatura).conta) || 'Sem contato ainda', plano: planoDe(doId.get(p.assinatura).valor), valor: p.valor, devolvido: p.devolvido, situacao: p.situacao, motivo: p.motivo })),
  } : null;

  /* alertas: sempre de agora, não do período escolhido */
  const alertas = [], hora = 3600e3, pessoas = n => (n === 1 ? '1 cliente' : `${n} clientes`);
  const agoraE = estados(hoje), rej = agoraE.filter(x => x[1] === 'recusada').length, fimT = lista.filter(c => c.acabando).length;
  if (rej) alertas.push({ nivel: 'critico', texto: `Pagamento recusado: ${pessoas(rej)}.`, tela: 'clientes', filtro: 'recusada' });
  if (fimT) alertas.push({ nivel: 'aviso', texto: `Teste acabando em até 3 dias: ${pessoas(fimT)}.`, tela: 'clientes', filtro: 'acabando' });
  if (desde.painel && desde.painel <= mais(hoje, -14)) { const c1 = cads(mais(hoje, -7), mais(hoje, -1)), c0 = cads(mais(hoje, -14), mais(hoje, -8)); if (c0 >= 5 && c1 <= c0 / 2) alertas.push({ nivel: 'aviso', texto: `Cadastros caíram: ${c1} nos últimos 7 dias, contra ${c0} nos 7 anteriores.`, tela: 'funil' }); }
  const parada = (n, rot, h) => { const f = fonte[n]; if (f && (f.erro || agora - (f.ok_em || 0) > h * hora)) alertas.push({ nivel: 'critico', texto: `${rot}: fonte parada. ${f.erro || 'Nada chega há mais de ' + h + ' horas.'}` }); };
  parada('mercadopago', 'Mercado Pago', 2); parada('site', 'Site', 24); parada('painel', 'Painel', 48);

  return { periodo: { de, ate, dias, ade, aate }, hoje, desde, fontes: Object.fromEntries(['site', 'painel', 'mercadopago'].map(n => [n, fonte[n]?.ok_em || null])), alertas, resumo, funil,
    site: temSite ? { dias: porDia.filter(x => x.dia >= de), origens, paginas, cidades, aparelhos, campanhas, cliques: cliques.filter(x => x.agora && x.nome !== 'checkout'), checkout: cliques.filter(x => x.agora && x.nome === 'checkout') } : null,
    clientes: temPainel || assin.length ? lista : null, uso: uso.length ? uso : null, financeiro };
}
