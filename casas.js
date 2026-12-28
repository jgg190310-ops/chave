/* Chave — compra, reforma e venda de casas, com a aba de leilões.
   É uma área separada do painel de temporada, com as próprias abas, mas mora no
   mesmo painel: os dados ficam no mesmo estado (S.casas, S.leiloes e S.cv), então
   o backup, a nuvem e a liberação valem para as duas áreas.
   O painel.js chama esta função uma vez e entrega as peças que ela usa. */
window.ChaveVendas = function (A) {
'use strict';
const RAIZ_APP = location.pathname.replace(/teste\/(index\.html)?$/, '').replace(/[^/]*$/, ''); // as imagens ficam na raiz do painel (a versão de teste mora em teste/)
const { esc, ic, uid, din, din0, lerValor, valorOu0, plural, soma, r2, hoje, parse, ehData, addDias, difDias, mesDe, addMes, diasNoMes, pad, feriado,
  rotData, rotDataBR, rotDataLonga, rotDia, cabeca, bloco, linkAcao, medidor, campo, radios, inputValor, td, folha, fechar, erro, excluirCom, mudar, toast, copiar, linkWhats, $, ui } = A;
const st = () => A.estado();

/* ---------- números ---------- */
const n = v => Number(v) || 0;
const pc = (v, casas = 0) => `${(n(v) * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 })}%`;
const numPct = v => (n(v) ? String(r2(v)).replace('.', ',') : '0');
const lerPct = (s, min = 0, max = 100) => { const v = lerValor(s); return Number.isFinite(v) && v >= min && v <= max ? v : 0; };
const inputPct = (nome, v, extra = '') => `<input name="${nome}" inputmode="decimal" value="${numPct(v)}" ${extra}>`;
const inputNum = (nome, v, extra = '') => `<input name="${nome}" type="number" inputmode="numeric" value="${esc(v ?? '')}" ${extra}>`;
const txt = (fd, k, max = 200) => String(fd.get(k) || '').trim().slice(0, max);
const site = u => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');
const num0 = v => Math.round(n(v)).toLocaleString('pt-BR');
const mesesEntre = (a, b) => Math.max(0, difDias(b, a) / 30.44);
const rotMeses = m => { const x = Math.round(m * 10) / 10; return `${String(x).replace('.', ',')} ${x === 1 ? 'mês' : 'meses'}`; };
const emDias = d => { const k = difDias(d, hoje()); return k === 0 ? 'hoje' : k === 1 ? 'amanhã' : k === -1 ? 'ontem' : k > 0 ? `em ${k} dias` : `há ${-k} dias`; };

/* ---------- o que esta área conhece ---------- */
const ETAPAS = [['analise', 'Em análise'], ['compra', 'Compra e registro'], ['posse', 'Posse'], ['obra', 'Em obra'], ['venda', 'À venda'], ['vendida', 'Vendida']];
const etapaNome = k => (ETAPAS.find(e => e[0] === k) || ETAPAS[0])[1];
const etapaIdx = k => Math.max(0, ETAPAS.findIndex(e => e[0] === k));
const ORIGENS = { judicial: 'Leilão judicial', extra: 'Leilão de banco', direta: 'Venda direta de banco', particular: 'Compra de particular' };
const ehLeilao = o => o === 'judicial' || o === 'extra';
const TIPOS = { casa: 'Casa', apto: 'Apartamento', terreno: 'Terreno', comercial: 'Comercial' };
/* grupo: onde o custo entra na comparação do previsto com o real. ded: entra no custo do imóvel para o imposto, com comprovante. */
const CATS = {
  leiloeiro: { nome: 'Comissão do leiloeiro', ic: 'pessoas', grupo: 'aquis', ded: true },
  itbi: { nome: 'ITBI', ic: 'doc', grupo: 'aquis', ded: true },
  registro: { nome: 'Cartório e registro', ic: 'doc', grupo: 'aquis', ded: true },
  juridico: { nome: 'Advogado e desocupação', ic: 'usuario', grupo: 'aquis', ded: false },
  dividas: { nome: 'Dívidas do imóvel', ic: 'alerta', grupo: 'aquis', ded: false },
  obra: { nome: 'Obra', ic: 'ferramenta', grupo: 'obra', ded: true },
  mensais: { nome: 'Condomínio, IPTU e contas', ic: 'predio', grupo: 'mensais', ded: false },
  venda: { nome: 'Custos da venda', ic: 'sacola', grupo: 'venda', ded: false },
  imposto: { nome: 'Imposto sobre o lucro', ic: 'notas', grupo: 'imposto', ded: false },
  outros: { nome: 'Outros', ic: 'pontos', grupo: 'outros', ded: false },
};
const catDe = k => CATS[k] || CATS.outros;
const GRUPOS = [['aquis', 'Custos da compra'], ['obra', 'Obra'], ['mensais', 'Contas enquanto não vende'], ['venda', 'Custos da venda'], ['outros', 'Outros']];
const ETAPAS_OBRA = ['Demolição e limpeza', 'Elétrica', 'Hidráulica', 'Telhado e forro', 'Pisos e revestimentos', 'Pintura', 'Portas, janelas e marcenaria', 'Louças e metais', 'Acabamento e limpeza final'];
const ST_OBRA = { afazer: 'Não começou', andamento: 'Em andamento', pronta: 'Pronta e conferida' };
const ST_LOTE = { analisando: 'Analisando', lance: 'Vou dar lance', arrematei: 'Arrematei', perdi: 'Não levei', desisti: 'Desisti' };
const TIPOS_LOTE = { judicial: 'Leilão judicial', extra: 'Leilão de banco', direta: 'Venda direta de banco' };
const VISTORIA = ['Fachada e número da casa', 'Cada cômodo: paredes, piso e teto', 'Quadro de luz e relógios de luz, água e gás (com a leitura)', 'Banheiros e cozinha: louças, metais e vazamentos', 'Portas, janelas e fechaduras', 'Telhado, laje e sinais de infiltração', 'O que ficou no imóvel (móveis, entulho)', 'Chaves recebidas e de quais portas'];
const CHK_LOTE = [
  ['edital', 'Li o edital inteiro', 'Forma de pagamento, comissão do leiloeiro, prazos e quem paga as dívidas.'],
  ['matricula', 'Conferi a matrícula atualizada', 'Penhoras, hipotecas, usufruto, indisponibilidade e outras averbações.'],
  ['ocupacao', 'Sei se está ocupado e por quem', 'Ex-dono, inquilino ou vazio. Muda o prazo e o custo para ter a posse.'],
  ['iptu', 'Sei o valor do IPTU atrasado e quem paga', 'Peça a certidão na prefeitura e confira o que o edital diz.'],
  ['condominio', 'Sei o valor do condomínio atrasado e quem paga', 'Peça o valor à administradora. Em geral, a dívida acompanha o imóvel.'],
  ['processo', 'Olhei o processo (leilão judicial)', 'Recursos pendentes e se o devedor e os credores foram avisados.'],
  ['visita', 'Fui até a rua ou o prédio', 'Fachada, vizinhança e conversa com o porteiro ou os vizinhos.'],
  ['mercado', 'Conferi o valor de venda com imóveis parecidos', 'Pelo menos 3 anúncios ou vendas no mesmo bairro.'],
  ['obra', 'Tenho uma ideia do custo da obra', 'Sem entrar no imóvel, considere o pior caso.'],
  ['caixa', 'Tenho o dinheiro no prazo', 'Lance, comissão, ITBI e registro, mais uma reserva para imprevistos.'],
];

/* ---------- estado ---------- */
const CV0 = () => ({
  leiloeiro: 5, itbi: 3, registro: 1, corretagem: 6, imposto: 15, cdi: 13.5, margem: 20,
  cen: { pess: { venda: -10, reforma: 25, meses: 6 }, otim: { venda: 5, reforma: -5, meses: -2 } },
  justMeses: 8, justCusto: 6000,
  fin: { entrada: 20, juros: 12, prazo: 360 },
});
const P0 = (cv = CV0(), origem = 'particular') => ({ compra: 0, venda: 0, reforma: 0, meses: 8, cond: 0, iptu: 0, outrosMes: 0, leiloeiro: ehLeilao(origem) ? cv.leiloeiro : 0, itbi: cv.itbi, registro: cv.registro, juridico: 0, dividas: 0, corretagem: cv.corretagem, imposto: cv.imposto });
function casaNova(dados = {}) {
  const cv = cfg(), origem = ORIGENS[dados.origem] ? dados.origem : 'particular';
  return {
    id: uid(), nome: '', cidade: '', endereco: '', tipo: 'casa', area: 0, quartos: 0, link: '', obs: '', etapa: 'analise', criada: hoje(), dataCompra: '',
    custos: [], etapas: [], forn: [], itens: [], tarefas: [], socios: [], propostas: [],
    posse: { ocupado: '', contatos: [], vist: {}, vistData: '', fotos: '', justMeses: cv.justMeses, justCusto: cv.justCusto },
    saida: { comoEsta: 0, aluguel: 0, diaria: 0, ocupacao: 50, custoTemp: 0, taxa: 16 },
    anuncio: { preco: 0, link: '', destaques: '' }, vendido: null,
    ...dados, origem, p: { ...P0(cv, origem), ...(dados.p || {}) },
  };
}
function cfg() {
  const s = st(), b = CV0(), c = s.cv || {};
  return { ...b, ...c, cen: { pess: { ...b.cen.pess, ...(c.cen?.pess || {}) }, otim: { ...b.cen.otim, ...(c.cen?.otim || {}) } }, fin: { ...b.fin, ...(c.fin || {}) } };
}
function migrar(out) {
  for (const k of ['casas', 'leiloes']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.cv || typeof out.cv !== 'object') out.cv = CV0();
  out.casas = out.casas.filter(c => c && typeof c === 'object' && typeof c.id === 'string');
  out.leiloes = out.leiloes.filter(l => l && typeof l === 'object' && typeof l.id === 'string');
  for (const c of out.casas) {
    for (const k of ['custos', 'etapas', 'forn', 'itens', 'tarefas', 'socios', 'propostas']) if (!Array.isArray(c[k])) c[k] = [];
    c.p = { ...P0(CV0(), c.origem), ...(c.p || {}) };
    c.posse = { ocupado: '', contatos: [], vist: {}, vistData: '', fotos: '', justMeses: 8, justCusto: 6000, ...(c.posse || {}) };
    if (!Array.isArray(c.posse.contatos)) c.posse.contatos = [];
    if (!c.posse.vist || typeof c.posse.vist !== 'object') c.posse.vist = {};
    c.saida = { comoEsta: 0, aluguel: 0, diaria: 0, ocupacao: 50, custoTemp: 0, taxa: 16, ...(c.saida || {}) };
    c.anuncio = { preco: 0, link: '', destaques: '', ...(c.anuncio || {}) };
    if (!ETAPAS.some(e => e[0] === c.etapa)) c.etapa = 'analise';
    if (!ORIGENS[c.origem]) c.origem = 'particular';
    for (const i of c.itens) if (!i.precos || typeof i.precos !== 'object') i.precos = {};
  }
  for (const l of out.leiloes) { if (!l.chk || typeof l.chk !== 'object') l.chk = {}; if (!ST_LOTE[l.status]) l.status = 'analisando'; if (!TIPOS_LOTE[l.tipo]) l.tipo = 'judicial'; }
  return out;
}
const casaPor = id => st().casas.find(c => c.id === id);
const lotePor = id => st().leiloes.find(l => l.id === id);

/* ---------- as contas ----------
   Tudo sai de uma função só, para a calculadora, o leilão e a casa darem o mesmo
   número. "real" troca o previsto pelo que já foi gasto, quando o gasto passou. */
function simular(p, cen, real) {
  const c = cen || { venda: 0, reforma: 0, meses: 0 }, r = real || {};
  const compra = n(p.compra), venda = n(p.venda) * (1 + n(c.venda) / 100), meses = Math.max(0, n(p.meses) + n(c.meses));
  const leiloeiro = compra * n(p.leiloeiro) / 100, itbi = compra * n(p.itbi) / 100, registro = compra * n(p.registro) / 100;
  const aquisPrev = leiloeiro + itbi + registro + n(p.juridico) + n(p.dividas);
  const aquis = Math.max(aquisPrev, n(r.aquis));
  const reforma = Math.max(n(p.reforma) * (1 + n(c.reforma) / 100), n(r.obra));
  const mensal = n(p.cond) + n(p.iptu) + n(p.outrosMes);
  const parado = Math.max(mensal * meses, n(r.mensais));
  const outros = n(r.outros) + n(r.venda);
  const corretagem = venda * n(p.corretagem) / 100;
  const investido = compra + aquis + reforma + parado + outros;
  const base = compra + leiloeiro + itbi + registro + reforma; // o que a Receita aceita no custo do imóvel, com comprovante
  const ganho = Math.max(0, venda - corretagem - base);
  const imposto = ganho * n(p.imposto) / 100;
  const lucro = venda - corretagem - imposto - investido;
  const roi = investido > 0 ? lucro / investido : 0;
  return { compra, venda, meses, leiloeiro, itbi, registro, aquis, aquisPrev, reforma, mensal, parado, outros, corretagem, investido, base, ganho, imposto, lucro, roi, roiMes: meses > 0 ? roi / meses : 0, custoTotal: investido + corretagem + imposto };
}
const cenarios = (p, real) => { const cv = cfg(); return { pess: simular(p, cv.cen.pess, real), real: simular(p, null, real), otim: simular(p, cv.cen.otim, real) }; };
/* Até quanto pagar na compra para o retorno ficar em pelo menos "alvo" (ex.: 0,2 = 20% sobre o que você põe). */
function compraMaxima(p, alvo, cen) {
  if (!(n(p.venda) > 0)) return 0;
  const ok = x => { const s = simular({ ...p, compra: x }, cen); return s.investido > 0 && s.roi >= alvo; };
  if (!ok(1)) return 0;
  let a = 1, b = n(p.venda) * 1.5;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; }
  return Math.floor(a / 100) * 100;
}
const rendeCDI = (valor, meses) => n(valor) * (Math.pow(1 + cfg().cdi / 100, n(meses) / 12) - 1);

/* o que já aconteceu de verdade numa casa */
function realDe(c) {
  const comprou = c.etapa !== 'analise', compra = comprou ? n(c.p.compra) : 0;
  const porGrupo = { aquis: 0, obra: 0, mensais: 0, venda: 0, imposto: 0, outros: 0 };
  for (const x of c.custos) porGrupo[catDe(x.cat).grupo] += n(x.valor);
  const gastos = soma(c.custos, x => x.valor), semImposto = gastos - porGrupo.imposto;
  const comNota = soma(c.custos.filter(x => catDe(x.cat).ded && x.nota), x => x.valor), semNota = soma(c.custos.filter(x => catDe(x.cat).ded && !x.nota), x => x.valor);
  const investido = compra + semImposto;
  const meses = c.dataCompra ? mesesEntre(c.dataCompra, c.vendido?.data || hoje()) : 0;
  return { comprou, compra, porGrupo, gastos, semImposto, investido, comNota, semNota, meses };
}
const obraPrevista = c => (c.etapas.length ? soma(c.etapas, e => e.previsto) : 0);
/* a previsão de hoje: as premissas, com o gasto real no lugar do previsto onde ele já passou */
function previsao(c) {
  const r = realDe(c), p = { ...c.p };
  if (obraPrevista(c) > n(p.reforma)) p.reforma = obraPrevista(c);
  if (c.etapa === 'venda' && n(c.anuncio.preco) > 0 && !n(p.venda)) p.venda = c.anuncio.preco;
  const real = { aquis: r.porGrupo.aquis, obra: r.porGrupo.obra, mensais: r.porGrupo.mensais, venda: r.porGrupo.venda, outros: r.porGrupo.outros };
  return { r, p, cen: cenarios(p, real) };
}
/* a casa vendida: a conta final */
function fechamento(c) {
  const r = realDe(c), v = c.vendido || { valor: 0, corretagem: 0, data: '' };
  const base = r.compra + r.comNota, ganho = Math.max(0, n(v.valor) - n(v.corretagem) - base);
  const devido = ganho * n(c.p.imposto) / 100, pago = r.porGrupo.imposto, imposto = pago > 0 ? pago : devido;
  const custo = r.investido + n(v.corretagem) + imposto, lucro = n(v.valor) - custo;
  return { r, v, base, ganho, devido, pago, imposto, custo, lucro, roi: r.investido > 0 ? lucro / r.investido : 0, meses: r.meses };
}
function venceImposto(dataVenda) {
  const ym = addMes(mesDe(dataVenda), 1);
  let d = `${ym}-${pad(diasNoMes(ym))}`;
  while ([0, 6].includes(parse(d).getDay()) || feriado(d)) d = addDias(d, -1);
  return d;
}
/* quanto custa cada mês com a casa parada: as contas e o que o dinheiro deixou de render */
function parado(c) {
  const r = realDe(c), contas = n(c.p.cond) + n(c.p.iptu) + n(c.p.outrosMes);
  const rende = r.investido * (Math.pow(1 + cfg().cdi / 100, 1 / 12) - 1);
  return { contas, rende, mes: contas + rende, dia: (contas + rende) / 30, r };
}
const numeroCasa = c => (c.etapa === 'vendida' ? fechamento(c).lucro : previsao(c).cen.real.lucro);

/* financiamento de quem compra: primeira parcela pela tabela SAC e pela Price */
function financiamento(preco, entradaPct, jurosAno, prazo) {
  const entrada = n(preco) * n(entradaPct) / 100, pv = Math.max(0, n(preco) - entrada), i = Math.pow(1 + n(jurosAno) / 100, 1 / 12) - 1, m = Math.max(1, Math.round(n(prazo)));
  const price = i > 0 ? pv * i / (1 - Math.pow(1 + i, -m)) : pv / m, sac1 = pv / m + pv * i, sacN = pv / m + (pv / m) * i;
  return { entrada, pv, price, sac1, sacN, renda: sac1 / 0.3, rendaPrice: price / 0.3 };
}

/* ---------- alertas desta área ---------- */
function alertas() {
  const s = st(), t = hoje(), out = [];
  for (const l of s.leiloes) {
    if (!['analisando', 'lance'].includes(l.status)) continue;
    const d = proximaData(l);
    if (d && difDias(d, t) >= 0 && difDias(d, t) <= 7) out.push({ nivel: difDias(d, t) <= 2 ? 'critico' : 'serio', titulo: `Leilão ${emDias(d)}: ${l.nome}`, sub: l.lanceMax ? `Seu lance máximo é ${din0(l.lanceMax)}. Não passe dele.` : 'Você ainda não definiu o lance máximo.', acao: 'v-ver-lote', id: l.id, botao: 'Abrir' });
  }
  for (const c of s.casas) {
    if (c.etapa === 'vendida') {
      const f = fechamento(c);
      if (c.vendido?.data && f.devido > 0 && !f.pago) {
        const v = venceImposto(c.vendido.data), dias = difDias(v, t);
        if (dias <= 20) out.push({ nivel: dias < 0 ? 'critico' : dias <= 5 ? 'serio' : 'aviso', titulo: `Imposto da venda de ${c.nome}: ${din0(f.devido)}`, sub: dias < 0 ? `Venceu em ${rotData(v)}. Pague com juros pelo programa da Receita.` : `Vence ${emDias(v)}, em ${rotData(v)}.`, acao: 'v-abrir-casa', id: c.id, sub2: 'resumo', botao: 'Abrir' });
      }
      continue;
    }
    for (const x of c.tarefas) if (!x.feita && x.data && x.data < t) out.push({ nivel: 'serio', titulo: `Atrasado em ${c.nome}: ${x.titulo}`, sub: `Era para ${rotDia(x.data).toLowerCase()}.`, acao: 'v-abrir-casa', id: c.id, sub2: 'papeis', botao: 'Abrir' });
    for (const e of c.etapas) { const g = gastoEtapa(c, e); if (n(e.previsto) > 0 && g > n(e.previsto) * 1.001) out.push({ nivel: 'aviso', titulo: `Obra de ${c.nome}: ${e.nome} passou do orçamento`, sub: `Gastou ${din0(g)} de ${din0(e.previsto)} previstos.`, acao: 'v-abrir-casa', id: c.id, sub2: 'obra', botao: 'Ver obra' }); }
    const r = realDe(c);
    if (r.comprou && c.dataCompra && n(c.p.meses) > 0 && r.meses > n(c.p.meses)) out.push({ nivel: 'aviso', titulo: `${c.nome} passou do prazo previsto`, sub: `Já são ${rotMeses(r.meses)}. Cada mês parado custa ${din0(parado(c).mes)}.`, acao: 'v-abrir-casa', id: c.id, sub2: 'venda', botao: 'Ver saídas' });
    const abertas = c.propostas.filter(x => x.status === 'aberta');
    if (abertas.length) out.push({ nivel: 'aviso', titulo: `${plural(abertas.length, 'proposta esperando', 'propostas esperando')} resposta em ${c.nome}`, sub: `A maior é de ${din0(Math.max(...abertas.map(x => n(x.valor))))}.`, acao: 'v-abrir-casa', id: c.id, sub2: 'venda', botao: 'Ver' });
    if (c.posse.ocupado === 'sim' && ['compra', 'posse'].includes(c.etapa)) {
      const ult = c.posse.contatos.map(x => x.data).sort().pop();
      if (!ult || difDias(t, ult) > 14) out.push({ nivel: 'aviso', titulo: `${c.nome} continua ocupada`, sub: ult ? `Último contato com o morador ${emDias(ult)}.` : 'Nenhuma conversa com o morador anotada ainda.', acao: 'v-abrir-casa', id: c.id, sub2: 'posse', botao: 'Negociar' });
    }
  }
  const peso = { critico: 0, serio: 1, aviso: 2 };
  return out.sort((a, b) => peso[a.nivel] - peso[b.nivel]);
}
const gastoEtapa = (c, e) => soma(c.custos.filter(x => x.etapa === e.id), x => x.valor);
const proximaData = l => [l.data1, l.data2].filter(d => ehData(d) && d >= hoje()).sort()[0] || [l.data2, l.data1].find(ehData) || '';

/* ---------- peças ---------- */
const tag = (t, cls = '', icone = '') => `<span class="tag ${cls}">${icone ? ic(icone) : ''}${t}</span>`;
const fato = (rot, val) => (val ? `<div><dt>${rot}</dt><dd>${val}</dd></div>` : '');
const linhaConta = (rot, val, cls = '') => `<div class="${cls}"><dt>${rot}</dt><dd>${val}</dd></div>`;
const nota = (texto, icone = 'info') => `<p class="nota-ic">${ic(icone)}<span>${texto}</span></p>`;
const peV = (id, acaoExcluir, extra = '') => `<footer class="folha-pe ${id ? 'duplo' : ''}">${id ? `<button class="btn btn-sec perigo" type="button" data-a="${acaoExcluir}" data-id="${id}" ${extra}>${ic('lixo')}Excluir</button>` : ''}<button class="btn ${id ? '' : 'largo'}" type="submit">Salvar</button></footer>`;
const segs = (lista, atual, acao, rotulo, attr = 'seg') => `<div class="seg" role="tablist" aria-label="${rotulo}">${lista.map(([k, nome]) => `<button type="button" role="tab" aria-selected="${atual === k}" data-a="${acao}" data-${attr}="${k}">${nome}</button>`).join('')}</div>`;
const AVISO_LEGAL = 'As contas e os textos daqui são um apoio. Prazos, impostos e regras mudam conforme o edital, a cidade e o seu caso: confirme com um advogado e um contador antes de decidir.';

function itemCasa(c) {
  const vend = c.etapa === 'vendida', num = numeroCasa(c), r = realDe(c), temConta = vend || (n(c.p.compra) > 0 && n(c.p.venda) > 0);
  const sub = [esc(c.cidade), r.comprou ? `${din0(r.investido)} investidos` : 'ainda não comprada'].filter(Boolean).join(' · ');
  return `<li><button class="item" type="button" data-a="v-abrir-casa" data-id="${c.id}">
    <span class="item-ic">${ic(c.tipo === 'apto' || c.tipo === 'comercial' ? 'predio' : 'casa')}</span>
    <span class="item-txt"><span class="item-t">${esc(c.nome)}</span><span class="item-s">${sub}</span><span class="item-m">${tag(etapaNome(c.etapa))}${c.posse.ocupado === 'sim' && !vend ? tag('Ocupada', 'tag-aviso', 'alerta') : ''}</span></span>
    ${temConta ? `<span class="item-v v-num ${num < 0 ? 'negativo' : ''}">${din0(num)}<small>${vend ? 'lucro' : 'lucro previsto'}</small></span>` : ic('dir', 'seta')}
  </button></li>`;
}
function itemLote(l) {
  const d = proximaData(l), minimo = lanceMinimo(l), rs = riscoLote(l);
  const sub = [esc(l.cidade), TIPOS_LOTE[l.tipo], d ? `${rotData(d)} (${emDias(d)})` : 'sem data'].filter(Boolean).join(' · ');
  return `<li><button class="item" type="button" data-a="v-ver-lote" data-id="${l.id}">
    <span class="res-dia" aria-hidden="true">${d ? `<b>${parse(d).getDate()}</b><small>${A.MES_C[parse(d).getMonth()]}</small>` : ic('relogio')}</span>
    <span class="item-txt"><span class="item-t">${esc(l.nome)}</span><span class="item-s">${sub}</span><span class="item-m">${tag(ST_LOTE[l.status])}${tag(rs.texto, rs.cls, rs.ic)}</span></span>
    ${minimo ? `<span class="item-v v-num">${din0(minimo)}<small>lance mínimo</small></span>` : ic('dir', 'seta')}
  </button></li>`;
}
function primeiroPasso() {
  return `<section class="passo"><span class="passo-ic">${ic('casa')}</span><h2>Do lance à venda, com a conta na mão</h2>
    <p>Cadastre a casa que você comprou ou quer comprar. O painel mostra o lucro em três cenários, acompanha a obra e os custos, e avisa quanto custa cada mês parado.</p>
    <div class="botoes"><button class="btn" type="button" data-a="v-nova-casa">${ic('mais')}Cadastrar uma casa</button><button class="btn btn-sec" type="button" data-a="v-novo-lote">${ic('mais')}Acompanhar um leilão</button><button class="btn btn-sec" type="button" data-a="ir" data-aba="v-calc">${ic('notas')}Fazer uma conta rápida</button></div></section>`;
}
function blocoAlertas(al) {
  if (!al.length) return bloco('Atenção', `<p class="tudo-ok">${ic('check')}Tudo em ordem. Nenhum leilão chegando, tarefa atrasada ou obra fora do orçamento.</p>`);
  const icone = { critico: 'alerta', serio: 'alerta', aviso: 'info' };
  return bloco('Atenção', `<ul class="alertas">${al.map(a => `<li class="alerta n-${a.nivel}"><span class="alerta-ic">${ic(icone[a.nivel])}</span>
    <div class="alerta-txt"><p class="alerta-t">${esc(a.titulo)}</p><p class="alerta-s">${esc(a.sub)}</p></div>
    <button class="btn-mini" type="button" data-a="${a.acao}" data-id="${a.id}" ${a.sub2 ? `data-sub="${a.sub2}"` : ''}>${a.botao}</button></li>`).join('')}</ul>`, `<span class="conta-n" aria-label="${plural(al.length, 'alerta', 'alertas')}">${al.length}</span>`);
}

/* ---------- início ---------- */
function viewInicio() {
  const s = st(), ano = hoje().slice(0, 4), primeiro = s.perfil.nome.trim().split(/\s+/)[0];
  const cab = `<header class="cabeca"><div class="cabeca-txt"><p class="olho">Compra, reforma e venda</p><h1 tabindex="-1">${A.saudacao()}${primeiro ? `, ${esc(primeiro)}` : ''}</h1></div></header>`;
  if (!s.casas.length && !s.leiloes.length) return cab + primeiroPasso();
  const andamento = s.casas.filter(c => !['analise', 'vendida'].includes(c.etapa));
  const prevs = andamento.map(c => previsao(c).cen), invest = soma(andamento, c => realDe(c).investido);
  const lucro = soma(prevs, x => x.real.lucro), pess = soma(prevs, x => x.pess.lucro), otim = soma(prevs, x => x.otim.lucro);
  const vendidas = s.casas.filter(c => c.etapa === 'vendida' && String(c.vendido?.data || '').startsWith(ano)), realizado = soma(vendidas, c => fechamento(c).lucro);
  const painel = `<section class="painel-mes" aria-label="Resumo das casas">
    <div class="pm-heroi"><p class="rot">Investido nas casas</p><p class="heroi-num">${din0(invest)}</p>
      <p class="pm-sub">${andamento.length ? `${plural(andamento.length, 'casa', 'casas')} em andamento` : 'Nenhuma casa comprada em andamento'}</p></div>
    <div class="pm-kpis">
      <div class="kpi"><p class="rot">Lucro previsto</p><p class="kpi-v ${lucro < 0 ? 'negativo' : ''}">${din0(lucro)}</p><p class="kpi-s">${andamento.length ? `de ${din0(pess)} a ${din0(otim)}` : 'sem casas em andamento'}</p></div>
      <div class="kpi"><p class="rot">Custo de ficar parado</p><p class="kpi-v">${din0(soma(andamento, c => parado(c).mes))}</p><p class="kpi-s">por mês, somando as casas</p></div>
      <div class="kpi"><p class="rot">Lucro em ${ano}</p><p class="kpi-v ${realizado < 0 ? 'negativo' : ''}">${din0(realizado)}</p><p class="kpi-s">${vendidas.length ? plural(vendidas.length, 'casa vendida', 'casas vendidas') : 'nenhuma venda no ano'}</p></div>
    </div></section>`;
  const funil = `<div class="funil" role="group" aria-label="Casas por etapa">${ETAPAS.map(([k, nome]) => { const q = s.casas.filter(c => c.etapa === k).length; return `<button type="button" data-a="v-filtro" data-etapa="${k}" ${q ? '' : 'class="zero"'}><b>${q}</b><span>${nome}</span></button>`; }).join('')}</div>`;
  const lotes = s.leiloes.filter(l => ['analisando', 'lance'].includes(l.status)).sort((a, b) => (proximaData(a) || '9').localeCompare(proximaData(b) || '9')).slice(0, 4);
  const emAnalise = s.casas.filter(c => c.etapa === 'analise');
  return cab + painel + funil + blocoAlertas(alertas())
    + `<div class="duas">${bloco('Casas em andamento', andamento.length ? `<ul class="lista">${andamento.map(itemCasa).join('')}</ul>` : A.vazioBox('Nenhuma casa em andamento', 'Quando você comprar ou arrematar, ela aparece aqui com o lucro previsto.', 'Cadastrar uma casa', 'v-nova-casa'), linkAcao('Todas', 'ir', 'data-aba="v-casas"'))}
      ${bloco('Próximos leilões', lotes.length ? `<ul class="lista">${lotes.map(itemLote).join('')}</ul>` : A.vazioBox('Nenhum leilão na lista', 'Guarde os imóveis que você está de olho, com a data e o lance máximo.', 'Acompanhar um leilão', 'v-novo-lote'), linkAcao('Leilões', 'ir', 'data-aba="v-leiloes"'))}</div>`
    + (emAnalise.length ? bloco('Em análise', `<ul class="lista">${emAnalise.map(itemCasa).join('')}</ul>`) : '');
}

/* ---------- casas: a lista ---------- */
function viewCasas() {
  const s = st(), c = casaPor(ui.vCasa);
  if (c) return viewCasa(c);
  ui.vCasa = null;
  const cab = cabeca('Casas', 'Cada casa do começo ao fim: compra, obra, venda e a conta do lucro.');
  if (!s.casas.length) return cab + primeiroPasso();
  const f = ui.vFiltro || '', lista = s.casas.filter(x => !f || x.etapa === f);
  const filtros = `<div class="filtros">${segs([['', 'Todas'], ...ETAPAS], f, 'v-filtro', 'Etapa', 'etapa')}</div>`;
  const corpo = lista.length
    ? ETAPAS.filter(([k]) => lista.some(x => x.etapa === k)).map(([k, nome]) => { const cs = lista.filter(x => x.etapa === k); return bloco(nome, `<ul class="lista">${cs.map(itemCasa).join('')}</ul>`, `<span class="conta-n neutra">${cs.length}</span>`); }).join('')
    : A.vazioBox('Nenhuma casa nesta etapa', 'Mude a etapa de uma casa tocando na trilha, dentro dela.');
  return cab + filtros + corpo;
}

/* ---------- uma casa por dentro ---------- */
const SUBS = [['resumo', 'Resumo'], ['custos', 'Custos'], ['obra', 'Obra'], ['posse', 'Posse'], ['venda', 'Venda'], ['socios', 'Sócios'], ['papeis', 'Papéis']];
function viewCasa(c) {
  const sub = SUBS.some(x => x[0] === ui.vSub) ? ui.vSub : 'resumo', i = etapaIdx(c.etapa);
  const cab = `<header class="cabeca cabeca-det"><div class="cabeca-txt"><button class="voltar" type="button" data-a="v-voltar">${ic('esq')}Casas</button><h1 tabindex="-1">${esc(c.nome)}</h1><p class="sub">${[TIPOS[c.tipo], esc(c.cidade), ORIGENS[c.origem]].filter(Boolean).join(' · ')}</p></div><button class="btn-mini" type="button" data-a="v-editar-casa" data-id="${c.id}">${ic('lapis')}Editar</button></header>`;
  const trilha = `<ol class="trilha" aria-label="Etapa da casa">${ETAPAS.map(([k, nome], j) => `<li class="${j < i ? 'feito' : j === i ? 'atual' : ''}"><button type="button" data-a="v-etapa" data-id="${c.id}" data-etapa="${k}" ${j === i ? 'aria-current="step"' : ''}><i>${j < i ? ic('check') : j + 1}</i><span>${nome}</span></button></li>`).join('')}</ol>`;
  const view = { resumo: subResumo, custos: subCustos, obra: subObra, posse: subPosse, venda: subVenda, socios: subSocios, papeis: subPapeis }[sub];
  return cab + trilha + `<div class="filtros subs">${segs(SUBS, sub, 'v-sub', 'Parte da casa', 'sub')}</div>` + view(c);
}
function tabelaCenarios(cen, comCompra = true) {
  const cv = cfg(), ks = ['pess', 'real', 'otim'];
  const L = (rot, f, cls) => `<tr><th scope="row">${rot}</th>${ks.map(k => `<td${cls && cls(cen[k]) ? ` class="${cls(cen[k])}"` : ''}>${f(cen[k])}</td>`).join('')}</tr>`;
  const neg = x => (x.lucro < 0 ? 'negativo' : ''), menos = v => (Math.round(v) ? `−${num0(v)}` : '0');
  return `<div class="tabela-rolo"><table class="tabela cen"><thead><tr><th>Em reais</th><th>Pessimista</th><th>Realista</th><th>Otimista</th></tr></thead><tbody>
    ${L('Venda', x => num0(x.venda))}${comCompra ? L('Compra', x => menos(x.compra)) : ''}${L('Custos da compra', x => menos(x.aquis))}${L('Obra', x => menos(x.reforma))}
    ${L('Contas até vender', x => menos(x.parado))}${cen.real.outros > 0 ? L('Outros custos', x => menos(x.outros)) : ''}${L('Corretagem', x => menos(x.corretagem))}${L('Imposto', x => menos(x.imposto))}
    ${L('Prazo', x => rotMeses(x.meses))}
  </tbody><tfoot>${L('Lucro', x => num0(x.lucro).replace('-', '−'), neg)}${L('Retorno', x => pc(x.roi, 1).replace('-', '−'), neg)}</tfoot></table></div>
  ${nota(`Pessimista: venda ${numPct(cv.cen.pess.venda)}%, obra ${cv.cen.pess.reforma >= 0 ? '+' : ''}${numPct(cv.cen.pess.reforma)}% e ${cv.cen.pess.meses >= 0 ? '+' : ''}${numPct(cv.cen.pess.meses)} meses. Otimista: venda ${cv.cen.otim.venda >= 0 ? '+' : ''}${numPct(cv.cen.otim.venda)}%, obra ${numPct(cv.cen.otim.reforma)}% e ${numPct(cv.cen.otim.meses)} meses. Retorno é o lucro dividido por tudo o que você põe. <button type="button" class="link" data-a="v-cenarios">Mudar os cenários</button>`)}`;
}
function blocoMaximo(p, titulo = 'Até quanto pagar') {
  const cv = cfg(), alvo = cv.margem / 100;
  if (!(n(p.venda) > 0)) return '';
  const m = { pess: compraMaxima(p, alvo, cv.cen.pess), real: compraMaxima(p, alvo), otim: compraMaxima(p, alvo, cv.cen.otim) };
  return bloco(titulo, `<p class="maximo"><span>Para um retorno de ${numPct(cv.margem)}%, pague no máximo</span><b>${m.real ? din0(m.real) : 'não fecha'}</b></p>
    <dl class="conta-res">${linhaConta('No cenário pessimista', m.pess ? din0(m.pess) : 'não fecha')}${linhaConta('No cenário otimista', m.otim ? din0(m.otim) : 'não fecha')}</dl>
    ${nota(n(p.compra) > 0 ? (n(p.compra) <= m.real ? `O preço de ${din0(p.compra)} está dentro do limite.` : `O preço de ${din0(p.compra)} está ${din0(n(p.compra) - m.real)} acima do limite.`) : 'Preencha o preço para comparar com o limite.', n(p.compra) > 0 && n(p.compra) > m.real ? 'alerta' : 'info')}`, linkAcao('Mudar o retorno', 'v-margem'));
}
function subResumo(c) {
  if (c.etapa === 'vendida') return resumoVendida(c);
  const { r, p, cen } = previsao(c), s = cen.real, pd = parado(c), cv = cfg(), falta = !(n(p.compra) > 0 && n(p.venda) > 0);
  const botoes = `<div class="botoes"><button class="btn btn-sec" type="button" data-a="v-contas" data-id="${c.id}">${ic('notas')}Ajustar as contas</button><button class="btn btn-sec" type="button" data-a="v-relatorio" data-id="${c.id}">${ic('doc')}Prestação de contas</button></div>`;
  if (falta) return `<section class="passo"><span class="passo-ic">${ic('notas')}</span><h2>Faltam os números desta casa</h2><p>Escreva o preço de compra, o valor de venda esperado e o custo da obra. O painel faz a conta do lucro em três cenários.</p><button class="btn" type="button" data-a="v-contas" data-id="${c.id}">Preencher as contas</button></section>` + blocoPassos(c);
  const prazo = r.comprou && c.dataCompra
    ? `<div class="kpi"><p class="rot">Tempo com a casa</p><p class="kpi-v">${rotMeses(r.meses)}</p>${medidor(n(p.meses) ? r.meses / n(p.meses) : 0, 'Prazo usado')}<p class="kpi-s">de ${rotMeses(n(p.meses))} previstos</p></div>`
    : `<div class="kpi"><p class="rot">Prazo previsto</p><p class="kpi-v">${rotMeses(n(p.meses))}</p><p class="kpi-s">da compra até a venda</p></div>`;
  const painel = `<section class="painel-mes" aria-label="Números da casa">
    <div class="pm-heroi"><p class="rot">Lucro previsto</p><p class="heroi-num ${s.lucro < 0 ? 'negativo' : ''}">${din0(s.lucro)}</p>
      <p class="pm-sub">Retorno de ${pc(s.roi, 1)} sobre ${din0(s.investido)}, vendendo por ${din0(s.venda)}</p></div>
    <div class="pm-kpis">
      <div class="kpi"><p class="rot">Já investido</p><p class="kpi-v">${din0(r.investido)}</p><p class="kpi-s">${r.comprou ? `faltam ${din0(Math.max(0, s.investido - r.investido))} até vender` : 'a casa ainda não foi comprada'}</p></div>
      <div class="kpi"><p class="rot">Cada mês parado</p><p class="kpi-v">${din0(r.comprou ? pd.mes : s.mensal)}</p><p class="kpi-s">${r.comprou ? `${din0(pd.dia)} por dia` : 'só de contas, depois da compra'}</p></div>
      ${prazo}
    </div></section>`;
  const prevG = { aquis: s.aquisPrev, obra: Math.max(n(p.reforma), obraPrevista(c)), mensais: s.mensal * n(p.meses), venda: s.corretagem, outros: 0 };
  const linhaPR = (nome, prev, real) => `<tr><th scope="row">${nome}</th>${td('Previsto', din0(prev))}${td('Gasto', din0(real))}${td('Diferença', real > prev + 0.5 ? `${din0(real - prev)} a mais` : prev > real + 0.5 ? `faltam ${din0(prev - real)}` : 'no previsto', real > prev + 0.5 ? 'negativo' : '')}</tr>`;
  const previstoReal = r.comprou ? bloco('Previsto e gasto', `<div class="tabela-rolo"><table class="tabela empilha pr"><thead><tr><th>Parte</th><th>Previsto</th><th>Gasto</th><th>Diferença</th></tr></thead><tbody>
      ${linhaPR('Compra', n(p.compra), r.compra)}${GRUPOS.filter(([k]) => prevG[k] > 0 || r.porGrupo[k] > 0).map(([k, nome]) => linhaPR(nome, prevG[k], r.porGrupo[k])).join('')}
    </tbody></table></div>${nota('Onde o gasto já passou do previsto, a conta do lucro usa o gasto.')}`, linkAcao('Custos', 'v-sub', 'data-sub="custos"')) : '';
  const relogio = r.comprou ? bloco('Dinheiro parado', `<p class="calmo">Cada mês sem vender custa <b>${din0(pd.mes)}</b>: ${din0(pd.contas)} de condomínio, IPTU e contas, mais ${din0(pd.rende)} que os ${din0(r.investido)} investidos renderiam numa aplicação de ${numPct(cv.cdi)}% ao ano.${r.meses >= 1 ? ` Desde a compra, isso já soma cerca de ${din0(pd.mes * r.meses)}.` : ''}</p>`, linkAcao('Mudar a taxa', 'v-cenarios')) : '';
  return painel + bloco('Três cenários', tabelaCenarios(cen), linkAcao('Ajustar', 'v-contas', `data-id="${c.id}"`))
    + (r.comprou ? '' : blocoMaximo(p))
    + `<div class="duas">${relogio}${blocoPassos(c)}</div>` + previstoReal + botoes;
}
function blocoPassos(c) {
  const abertas = c.tarefas.filter(x => !x.feita).slice(0, 4);
  return bloco('Próximos passos', abertas.length ? `<ul class="lista">${abertas.map(x => itemTarefaV(c, x)).join('')}</ul>` : `<p class="calmo">Nenhuma tarefa aberta nesta casa.</p>`, linkAcao('Todas', 'v-sub', 'data-sub="papeis"'));
}
function itemTarefaV(c, x) {
  const atrasada = !x.feita && x.data && x.data < hoje();
  return `<li class="tarefa ${x.feita ? 'feita' : ''} ${atrasada ? 'atrasada' : ''}">
    <button class="caixa" type="button" role="checkbox" aria-checked="${x.feita ? 'true' : 'false'}" aria-label="${x.feita ? 'Desmarcar' : 'Concluir'}: ${esc(x.titulo)}" data-a="v-tarefa-feita" data-casa="${c.id}" data-id="${x.id}">${ic('check')}</button>
    <button class="tarefa-txt" type="button" data-a="v-editar-tarefa" data-casa="${c.id}" data-id="${x.id}"><span class="item-t">${esc(x.titulo)}</span>${x.data || x.dica ? `<span class="item-s">${[x.data ? rotDia(x.data) + (atrasada ? ' · atrasada' : '') : '', esc(x.dica || '')].filter(Boolean).join(' · ')}</span>` : ''}</button></li>`;
}
function resumoVendida(c) {
  const f = fechamento(c), v = f.v, vence = v.data ? venceImposto(v.data) : '';
  const painel = `<section class="painel-mes" aria-label="Resultado da venda">
    <div class="pm-heroi"><p class="rot">Lucro da venda</p><p class="heroi-num ${f.lucro < 0 ? 'negativo' : ''}">${din0(f.lucro)}</p>
      <p class="pm-sub">Vendida por ${din0(v.valor)}${v.data ? ` em ${rotDataLonga(v.data)}` : ''}${f.meses ? `, ${rotMeses(f.meses)} depois da compra` : ''}</p></div>
    <div class="pm-kpis">
      <div class="kpi"><p class="rot">Retorno</p><p class="kpi-v ${f.roi < 0 ? 'negativo' : ''}">${pc(f.roi, 1)}</p><p class="kpi-s">sobre o que você pôs</p></div>
      <div class="kpi"><p class="rot">Investido</p><p class="kpi-v">${din0(f.r.investido)}</p><p class="kpi-s">compra e todos os custos</p></div>
      <div class="kpi"><p class="rot">Imposto</p><p class="kpi-v">${din0(f.imposto)}</p><p class="kpi-s">${f.pago ? 'já pago' : f.devido > 0 && vence ? `vence em ${rotData(vence)}` : 'nada a pagar pela conta'}</p></div>
    </div></section>`;
  const conta = `<dl class="conta-res">${linhaConta('Valor da venda', din(v.valor))}${n(v.corretagem) ? linhaConta('Corretagem', `− ${din(v.corretagem)}`) : ''}${linhaConta('Compra', `− ${din(f.r.compra)}`)}${linhaConta('Custos', `− ${din(f.r.semImposto)}`)}${linhaConta(f.pago ? 'Imposto pago' : 'Imposto estimado', `− ${din(f.imposto)}`)}${linhaConta('Lucro', din(f.lucro), 'forte')}</dl>`;
  const imposto = bloco('Imposto sobre o lucro', `<dl class="conta-res">${linhaConta('Venda, já sem a corretagem', din(n(v.valor) - n(v.corretagem)))}${linhaConta('Custo do imóvel com comprovante', `− ${din(f.base)}`)}${linhaConta('Ganho', din(f.ganho))}${linhaConta(`Imposto (${numPct(c.p.imposto)}%)`, din(f.devido), 'forte')}</dl>
    ${f.r.semNota > 0 ? nota(`${din0(f.r.semNota)} em gastos estão sem nota ou recibo e ficaram fora do custo. Com comprovante, o imposto cairia ${din0(Math.min(f.devido, f.r.semNota * n(c.p.imposto) / 100))}.`, 'alerta') : ''}
    ${nota(`${f.pago ? 'Imposto anotado como pago.' : vence && f.devido > 0 ? `Pela regra geral, o imposto é pago até o último dia útil do mês seguinte ao da venda: ${rotDataLonga(vence)}.` : ''} Existem isenções (por exemplo, usar o dinheiro na compra de outro imóvel residencial em até 180 dias). Confirme com um contador.`)}
    ${f.pago || !(f.devido > 0) ? '' : `<div class="botoes"><button class="btn btn-sec" type="button" data-a="v-pagar-imposto" data-id="${c.id}">${ic('check')}Anotar que paguei o imposto</button></div>`}`);
  return painel + `<div class="duas">${bloco('A conta final', conta, linkAcao('Mudar a venda', 'v-registrar-venda', `data-id="${c.id}"`))}${imposto}</div>`
    + `<div class="botoes"><button class="btn btn-sec" type="button" data-a="v-relatorio" data-id="${c.id}">${ic('doc')}Prestação de contas</button></div>`;
}

/* ---------- custos ---------- */
function itemCusto(c, x) {
  const k = catDe(x.cat), e = c.etapas.find(y => y.id === x.etapa);
  return `<li><button class="item" type="button" data-a="v-editar-custo" data-casa="${c.id}" data-id="${x.id}"><span class="item-ic">${ic(k.ic)}</span>
    <span class="item-txt"><span class="item-t">${esc(x.desc || k.nome)}</span><span class="item-s">${[k.nome, e ? esc(e.nome) : '', rotData(x.data)].filter(Boolean).join(' · ')}</span>${k.ded ? `<span class="item-m">${x.nota ? tag('Com comprovante', 'tag-ok', 'check') : tag('Sem comprovante', 'tag-aviso', 'alerta')}</span>` : ''}</span>
    <span class="item-v">${din(x.valor)}</span></button></li>`;
}
function subCustos(c) {
  const r = realDe(c), aliq = n(c.p.imposto) / 100;
  const porCat = new Map(); for (const x of c.custos) porCat.set(x.cat, (porCat.get(x.cat) || 0) + n(x.valor));
  const cats = [...porCat].sort((a, b) => b[1] - a[1]), maior = cats[0]?.[1] || 1;
  const rank = cats.length ? `<ul class="rank" aria-label="Custos por categoria">${cats.map(([k, v]) => `<li><span class="rank-n">${ic(catDe(k).ic)}${catDe(k).nome}</span><span class="rank-b"><i style="width:${(v / maior * 100).toFixed(1)}%"></i></span><span class="rank-v">${din0(v)}</span></li>`).join('')}</ul>` : '';
  const lista = c.custos.length ? rank + `<ul class="lista">${c.custos.slice().sort((a, b) => b.data.localeCompare(a.data)).map(x => itemCusto(c, x)).join('')}</ul>`
    : A.vazioBox('Nenhum custo anotado', 'Anote cada gasto: ITBI, cartório, material, mão de obra, condomínio. O lucro sai certo e a pasta do imposto se monta sozinha.', 'Anotar custo', 'v-novo-custo');
  const pasta = bloco('Pasta do imposto', `<p class="calmo">Na venda, o imposto é sobre o lucro. O preço de compra, o ITBI, o cartório e a obra entram no custo do imóvel e diminuem o imposto, mas só com nota ou recibo guardado.</p>
    <dl class="conta-res">${linhaConta('Compra', din(r.compra))}${linhaConta('Gastos com comprovante', din(r.comNota))}${linhaConta('Custo do imóvel para o imposto', din(r.compra + r.comNota), 'forte')}${r.semNota > 0 ? linhaConta('Gastos sem comprovante', din(r.semNota)) : ''}</dl>
    ${r.semNota > 0 ? nota(`Sem comprovante, esses ${din0(r.semNota)} não entram no custo. Isso pode custar ${din0(r.semNota * aliq)} a mais de imposto na venda. Peça o recibo: na parte Papéis tem um modelo pronto.`, 'alerta') : nota('Guarde as notas e os recibos por pelo menos 5 anos depois da venda.')}
    ${nota('Pintura, piso, azulejo e encanamento entram com o comprovante. Obra grande (ampliação, construção) pede projeto aprovado na prefeitura. A comissão do leiloeiro costuma ser tratada como a corretagem da compra: confirme com o contador.')}`);
  return `<section class="painel-mes so-heroi"><div class="pm-heroi"><p class="rot">Gasto nesta casa, fora a compra</p><p class="heroi-num">${din0(r.gastos)}</p><p class="pm-sub">${r.comprou ? `Com a compra de ${din0(r.compra)}, são ${din0(r.compra + r.gastos)}` : 'A compra entra quando a casa sair de "Em análise"'}</p></div></section>`
    + `<div class="duas">${bloco('Custos', lista, linkAcao('Anotar', 'v-novo-custo'))}${pasta}</div>`;
}
function formCusto(casaId, id, pre = {}) {
  const c = casaPor(casaId); if (!c) return;
  const x = id ? c.custos.find(y => y.id === id) : null;
  const v = x || { valor: pre.valor || 0, data: hoje(), cat: pre.cat || (c.etapa === 'obra' ? 'obra' : 'outros'), desc: pre.desc || '', etapa: pre.etapa || '', nota: false };
  folha(x ? 'Editar custo' : 'Anotar custo', `
    <div class="linha2">${campo('Valor (R$)', inputValor('valor', v.valor, x || pre.valor ? '' : 'autofocus'))}${campo('Data', `<input name="data" type="date" required value="${esc(v.data)}">`)}</div>
    ${campo('Com o que foi', `<input name="desc" maxlength="100" placeholder="Ex.: material elétrico" value="${esc(v.desc)}">`)}
    <fieldset class="campo"><legend>Categoria</legend><div class="chips">${radios('cat', Object.entries(CATS).map(([k, t]) => [k, ic(t.ic) + t.nome]), v.cat, 'chip')}</div></fieldset>
    ${c.etapas.length ? campo('Etapa da obra', `<select name="etapa"><option value="">Nenhuma</option>${c.etapas.map(e => `<option value="${e.id}" ${e.id === v.etapa ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select>`, 'Para comparar o gasto com o previsto de cada etapa.') : ''}
    <label class="marcar"><input type="checkbox" name="nota" ${v.nota ? 'checked' : ''}><span>Tenho nota ou recibo deste gasto</span></label>`,
  { rodape: peV(x ? x.id : '', 'v-excluir-custo', `data-casa="${c.id}"`), enviar: fd => {
    const valor = valorOu0(fd.get('valor')), data = fd.get('data');
    if (!valor) { erro('Escreva o valor.'); return false; }
    if (!ehData(data)) { erro('Escolha a data.'); return false; }
    const cat = CATS[fd.get('cat')] ? fd.get('cat') : 'outros', etapa = c.etapas.some(e => e.id === fd.get('etapa')) ? fd.get('etapa') : '';
    const dados = { valor, data, cat: etapa ? 'obra' : cat, desc: txt(fd, 'desc', 100), etapa, nota: !!fd.get('nota') };
    mudar(() => { if (x) Object.assign(x, dados); else c.custos.push({ id: uid(), ...dados }); }, x ? 'Custo atualizado' : 'Custo anotado');
  } });
}

/* ---------- obra ---------- */
function subObra(c) {
  const r = realDe(c), prev = Math.max(n(c.p.reforma), obraPrevista(c)), gasto = r.porGrupo.obra, soltos = soma(c.custos.filter(x => x.cat === 'obra' && !x.etapa), x => x.valor);
  const topo = `<section class="painel-mes so-heroi"><div class="pm-heroi"><p class="rot">Gasto na obra</p><p class="heroi-num ${prev && gasto > prev ? 'negativo' : ''}">${din0(gasto)}</p>
    ${prev ? `<div class="pm-meta"><div class="pm-meta-l"><span>Orçamento da obra</span><span>${pc(gasto / prev)} de ${din0(prev)}</span></div>${medidor(gasto / prev, 'Orçamento usado')}</div>` : `<p class="pm-sub">Sem orçamento de obra. Crie as etapas ou preencha as contas.</p>`}</div></section>`;
  const etapas = c.etapas.length ? `<ul class="lista">${c.etapas.map(e => {
    const g = gastoEtapa(c, e), p = n(e.previsto), estourou = p > 0 && g > p * 1.001;
    return `<li class="item etapa-obra"><button class="item-txt" type="button" data-a="v-editar-etapa" data-casa="${c.id}" data-id="${e.id}">
      <span class="item-t">${esc(e.nome)}</span><span class="item-s">${[ST_OBRA[e.status] || ST_OBRA.afazer, esc(e.quem || ''), `${din0(g)} de ${din0(p)}`].filter(Boolean).join(' · ')}</span>
      ${p ? medidor(g / p, `Gasto em ${e.nome}`) : ''}<span class="item-m">${e.status === 'pronta' ? tag('Pronta', 'tag-ok', 'check') : e.status === 'andamento' ? tag('Em andamento', '', 'relogio') : ''}${estourou ? tag(`${din0(g - p)} acima`, 'tag-aviso', 'alerta') : ''}</span></button>
      <button class="btn-mini" type="button" data-a="v-pagar-etapa" data-casa="${c.id}" data-id="${e.id}">Pagar</button></li>`;
  }).join('')}</ul>${soltos > 0 ? nota(`${din0(soltos)} de obra estão anotados sem etapa.`) : ''}`
    : `<div class="vazio"><p class="vazio-t">Divida a obra em etapas</p><p>Com as etapas, você combina o pagamento por entrega: só paga quando a etapa estiver pronta e conferida.</p><div class="botoes"><button class="btn btn-sec" type="button" data-a="v-etapas-padrao" data-id="${c.id}">${ic('tarefas')}Usar as etapas mais comuns</button><button class="btn btn-sec" type="button" data-a="v-nova-etapa" data-id="${c.id}">${ic('mais')}Criar uma etapa</button></div></div>`;
  return topo + bloco('Etapas da obra', etapas, c.etapas.length ? linkAcao('Adicionar', 'v-nova-etapa', `data-id="${c.id}"`) : '') + blocoCotacoes(c);
}
function formEtapa(casaId, id) {
  const c = casaPor(casaId); if (!c) return;
  const e = id ? c.etapas.find(y => y.id === id) : null, v = e || { nome: '', previsto: 0, status: 'afazer', quem: '', fim: '' };
  folha(e ? 'Editar etapa' : 'Nova etapa da obra', `
    ${campo('Nome da etapa', `<input name="nome" maxlength="60" required placeholder="Ex.: Elétrica" value="${esc(v.nome)}" ${e ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Previsto (R$)', inputValor('previsto', v.previsto), 'material e mão de obra')}${campo('Entrega combinada', `<input name="fim" type="date" value="${esc(v.fim || '')}">`)}</div>
    ${campo('Quem faz', `<input name="quem" maxlength="60" placeholder="Ex.: Seu Jorge, eletricista" value="${esc(v.quem)}">`)}
    <fieldset class="campo"><legend>Como está</legend><div class="chips">${radios('status', Object.entries(ST_OBRA), v.status, 'chip')}</div></fieldset>
    ${e ? `<p class="dica">Já pago nesta etapa: ${din(gastoEtapa(c, e))}.</p>` : ''}`,
  { rodape: peV(e ? e.id : '', 'v-excluir-etapa', `data-casa="${c.id}"`), enviar: fd => {
    const nome = txt(fd, 'nome', 60), fim = fd.get('fim') || '';
    if (!nome) { erro('Dê um nome à etapa.'); return false; }
    if (fim && !ehData(fim)) { erro('Essa data não existe.'); return false; }
    const dados = { nome, previsto: valorOu0(fd.get('previsto')), quem: txt(fd, 'quem', 60), fim, status: ST_OBRA[fd.get('status')] ? fd.get('status') : 'afazer' };
    mudar(() => { if (e) Object.assign(e, dados); else c.etapas.push({ id: uid(), ...dados }); }, e ? 'Etapa atualizada' : 'Etapa criada');
  } });
}
function pagarEtapa(casaId, id) {
  const c = casaPor(casaId), e = c?.etapas.find(y => y.id === id); if (!e) return;
  const abrir = () => formCusto(c.id, '', { cat: 'obra', etapa: e.id, desc: e.nome, valor: Math.max(0, n(e.previsto) - gastoEtapa(c, e)) });
  if (e.status === 'pronta') { abrir(); return; }
  folha(`Pagar ${esc(e.nome)}?`, `<p class="calmo">Esta etapa ainda não está marcada como pronta e conferida. O mais seguro é pagar cada etapa só depois de ver o serviço pronto, de preferência com foto.</p>`, {
    rodape: `<footer class="folha-pe triplo"><button class="btn btn-sec" type="button" data-a="v-etapa-pronta" data-casa="${c.id}" data-id="${e.id}">${ic('check')}Está pronta: marcar e pagar</button><button class="btn btn-sec" type="button" data-a="v-pagar-etapa-ja" data-casa="${c.id}" data-id="${e.id}">Pagar um adiantamento</button></footer>` });
}
function blocoCotacoes(c) {
  const titulo = 'Orçamentos lado a lado';
  if (!c.forn.length) return bloco(titulo, `<p class="calmo">Peça o mesmo serviço a 2 ou 3 profissionais e compare item por item. O painel mostra quem está mais caro em cada item e o que ficou sem preço.</p><div class="botoes"><button class="btn btn-sec" type="button" data-a="v-novo-forn" data-id="${c.id}">${ic('mais')}Adicionar um profissional</button></div>`);
  const menorDe = i => { const vs = c.forn.map(f => n(i.precos[f.id])).filter(v => v > 0); return vs.length ? Math.min(...vs) : 0; };
  const total = f => soma(c.itens, i => i.precos[f.id]), faltou = f => c.itens.filter(i => !(n(i.precos[f.id]) > 0)).length;
  const completos = c.forn.filter(f => c.itens.length && !faltou(f)), melhor = completos.slice().sort((a, b) => total(a) - total(b))[0], somaMenores = soma(c.itens, menorDe);
  const tabela = c.itens.length ? `<div class="tabela-rolo"><table class="tabela cot"><thead><tr><th>Item</th>${c.forn.map(f => `<th><button type="button" class="link" data-a="v-editar-forn" data-casa="${c.id}" data-id="${f.id}">${esc(f.nome)}</button></th>`).join('')}</tr></thead><tbody>
      ${c.itens.map(i => { const m = menorDe(i), varios = c.forn.filter(f => n(i.precos[f.id]) > 0).length > 1; return `<tr><th scope="row"><button type="button" class="link" data-a="v-editar-item" data-casa="${c.id}" data-id="${i.id}">${esc(i.nome)}</button></th>${c.forn.map(f => { const v = n(i.precos[f.id]); return `<td>${v > 0 ? `${num0(v)}${varios && v === m ? '<small><span class="menor">menor</span></small>' : ''}` : '<span class="calmo">sem preço</span>'}</td>`; }).join('')}</tr>`; }).join('')}
    </tbody><tfoot><tr><th scope="row">Total, em reais</th>${c.forn.map(f => `<td>${num0(total(f))}${faltou(f) ? `<small>${faltou(f) === 1 ? 'falta 1 item' : `faltam ${faltou(f)} itens`}</small>` : ''}</td>`).join('')}</tr></tfoot></table></div>
    ${nota(`${melhor ? `Entre os que orçaram tudo, o menor total é de ${esc(melhor.nome)}: ${din0(total(melhor))}. ` : 'Ninguém orçou todos os itens ainda. '}Pegando o menor preço de cada item, a obra sai por ${din0(somaMenores)}.`)}`
    : `<p class="calmo">Agora liste os itens do serviço (por exemplo: pintura, piso, elétrica) e escreva o preço de cada profissional.</p>`;
  return bloco(titulo, tabela + `<div class="botoes"><button class="btn btn-sec" type="button" data-a="v-novo-item" data-id="${c.id}">${ic('mais')}Adicionar item</button><button class="btn btn-sec" type="button" data-a="v-novo-forn" data-id="${c.id}">${ic('mais')}Adicionar profissional</button></div>`);
}
function formForn(casaId, id) {
  const c = casaPor(casaId); if (!c) return;
  const f = id ? c.forn.find(y => y.id === id) : null;
  if (!f && c.forn.length >= 4) { toast('Dá para comparar até 4 profissionais por casa.'); return; }
  folha(f ? 'Editar profissional' : 'Novo profissional', `${campo('Nome', `<input name="nome" maxlength="40" required placeholder="Ex.: Reformas Silva" value="${esc(f?.nome || '')}" autofocus>`)}${campo('WhatsApp', `<input name="fone" type="tel" inputmode="tel" maxlength="20" value="${esc(f?.fone || '')}">`)}`,
    { rodape: peV(f ? f.id : '', 'v-excluir-forn', `data-casa="${c.id}"`), enviar: fd => {
      const nome = txt(fd, 'nome', 40); if (!nome) { erro('Escreva o nome.'); return false; }
      mudar(() => { if (f) Object.assign(f, { nome, fone: txt(fd, 'fone', 20) }); else c.forn.push({ id: uid(), nome, fone: txt(fd, 'fone', 20) }); }, f ? 'Profissional atualizado' : 'Profissional adicionado');
    } });
}
function formItem(casaId, id) {
  const c = casaPor(casaId); if (!c) return;
  const i = id ? c.itens.find(y => y.id === id) : null;
  folha(i ? 'Editar item' : 'Novo item do orçamento', `${campo('Item', `<input name="nome" maxlength="60" required placeholder="Ex.: Pintura completa" value="${esc(i?.nome || '')}" ${i ? '' : 'autofocus'}>`)}
    ${c.forn.map(f => campo(`Preço de ${esc(f.nome)} (R$)`, inputValor(`p-${f.id}`, i?.precos[f.id] || 0))).join('')}`,
  { rodape: peV(i ? i.id : '', 'v-excluir-item', `data-casa="${c.id}"`), enviar: fd => {
    const nome = txt(fd, 'nome', 60); if (!nome) { erro('Escreva o item.'); return false; }
    const precos = {}; for (const f of c.forn) { const v = valorOu0(fd.get(`p-${f.id}`)); if (v) precos[f.id] = v; }
    mudar(() => { if (i) Object.assign(i, { nome, precos }); else c.itens.push({ id: uid(), nome, precos }); }, i ? 'Item atualizado' : 'Item adicionado');
  } });
}

/* ---------- posse: casa ocupada, acordo de saída e vistoria ---------- */
function negociacao(c) {
  const pd = parado(c), meses = n(c.posse.justMeses), custo = n(c.posse.justCusto);
  const esperar = pd.mes * meses + custo, teto = Math.max(0, esperar - pd.mes);
  const arred = v => Math.max(0, Math.round(v / 500) * 500);
  return { pd, meses, custo, esperar, teto, abre: arred(teto * 0.25), meio: arred(teto * 0.5) };
}
const quem = () => st().perfil.nome.trim() || '[SEU NOME]';
const MSG_POSSE = {
  primeiro: ['Primeiro contato', c => `Olá, tudo bem? Meu nome é ${quem()}. Sou o novo proprietário do imóvel ${c.endereco ? `da ${c.endereco}` : `(${c.nome})`}.\n\nSei que a situação não é fácil e queria conversar com calma, para a gente achar a melhor saída para os dois lados. Posso ajudar com os custos da mudança.\n\nQual o melhor horário para a gente se falar?`],
  proposta: ['Proposta de acordo', (c, ng) => `Olá! Como combinamos, segue a minha proposta, por escrito:\n\n• Saída em até 15 dias: eu pago ${din0(ng.abre)} para ajudar na mudança.\n• Saída em até 30 dias: eu pago ${din0(Math.round(ng.abre * 0.6 / 100) * 100)}.\n\nO pagamento é feito por Pix no dia da entrega das chaves, com o imóvel vazio, e assinamos um termo simples de entrega.\n\nFico no aguardo. Qualquer dúvida, é só chamar.`],
  lembrete: ['Lembrete', () => `Olá! Passando para saber se você conseguiu pensar na proposta. Ela continua valendo, e eu prefiro resolver tudo por acordo, sem precisar da justiça.\n\nPodemos conversar hoje?`],
};
function subPosse(c) {
  const oc = c.posse.ocupado, ng = negociacao(c);
  const situacao = bloco('Como está o imóvel', `<fieldset class="campo"><legend class="sr">Como está o imóvel</legend><div class="chips">${[['nao', 'Vazio'], ['sim', 'Ocupado'], ['', 'Não sei ainda']].map(([k, nome]) => `<button type="button" class="chip-b" aria-pressed="${oc === k}" data-a="v-ocupado" data-id="${c.id}" data-v="${k}">${nome}</button>`).join('')}</div></fieldset>
    ${oc === 'sim' ? '' : nota(oc === 'nao' ? 'Com o imóvel vazio e as chaves na mão, faça a vistoria abaixo antes de começar a obra.' : 'Antes de comprar, tente descobrir: luz acesa, carro na garagem, conversa com o porteiro e os vizinhos.')}`);
  if (oc !== 'sim') return situacao + blocoVistoria(c);
  const contatos = c.posse.contatos.slice().sort((a, b) => b.data.localeCompare(a.data));
  const negociar = bloco('Quanto vale oferecer para o morador sair', `<p class="maximo"><span>Um acordo compensa até</span><b>${din0(ng.teto)}</b></p>
    <dl class="conta-res">${linhaConta('Cada mês com a casa ocupada custa', din0(ng.pd.mes))}${linhaConta(`Pela justiça: cerca de ${rotMeses(ng.meses)}, mais advogado e custas`, din0(ng.esperar))}${linhaConta('Comece oferecendo', din0(ng.abre), 'forte')}${linhaConta('Se precisar, suba até', din0(ng.meio))}</dl>
    ${c.origem === 'extra' || c.origem === 'direta' ? nota(`Em imóvel retomado por banco, a lei prevê uma taxa de ocupação de 1% do valor do imóvel por mês para quem continua nele (aqui, cerca de ${din0(n(c.p.compra) * 0.01)} por mês). Abrir mão dessa cobrança pode entrar no acordo. Veja com o advogado se ela vale no seu caso.`) : ''}
    ${nota('O morador não é obrigado a aceitar. Converse com respeito e nunca ameace, corte a luz ou a água, nem troque a fechadura por conta própria: isso é crime. Combine tudo por escrito e peça para um advogado conferir o termo.', 'alerta')}
    <div class="botoes">${Object.entries(MSG_POSSE).map(([k, m]) => `<button class="btn btn-sec" type="button" data-a="v-msg-posse" data-id="${c.id}" data-k="${k}">${ic('balao')}${m[0]}</button>`).join('')}<button class="btn btn-sec" type="button" data-a="v-carta" data-id="${c.id}" data-k="chaves">${ic('doc')}Termo de entrega das chaves</button></div>`, linkAcao('Ajustar', 'v-ajustar-posse', `data-id="${c.id}"`));
  const diario = bloco('Conversas com o morador', `<form class="rapido" data-vform="contato" data-id="${c.id}" autocomplete="off"><label class="sr" for="v-contato">O que foi conversado</label><input id="v-contato" name="texto" data-rascunho maxlength="300" placeholder="Ex.: liguei, pediu 20 dias para pensar"><button class="btn" type="submit">Anotar</button></form>
    ${contatos.length ? `<ul class="lista">${contatos.map(x => `<li class="item"><span class="item-ic">${ic('balao')}</span><span class="item-txt"><span class="item-t">${esc(x.texto)}</span><span class="item-s">${rotDia(x.data)}</span></span><button type="button" class="ic-btn mini" data-a="v-excluir-contato" data-casa="${c.id}" data-id="${x.id}" aria-label="Apagar esta anotação">${ic('x')}</button></li>`).join('')}</ul>` : ''}
    ${nota('Anote cada conversa com a data e guarde os prints do WhatsApp. Se o acordo não sair, esse histórico ajuda o advogado.')}`);
  return situacao + `<div class="duas">${negociar}${diario}</div>` + blocoVistoria(c);
}
function blocoVistoria(c) {
  const feitos = VISTORIA.filter(x => c.posse.vist[x]).length;
  return bloco('Vistoria da posse', `<p class="calmo">No dia em que receber as chaves, fotografe tudo antes de mexer em nada. As fotos com data mostram como o imóvel foi entregue.</p>
    <ul class="chk-lista">${VISTORIA.map((x, i) => `<li><button type="button" class="chk-i" role="checkbox" aria-checked="${c.posse.vist[x] ? 'true' : 'false'}" data-a="v-vistoria" data-id="${c.id}" data-i="${i}"><span class="caixa">${ic('check')}</span><span>${esc(x)}</span></button></li>`).join('')}</ul>
    ${c.posse.vistData || c.posse.fotos ? `<dl class="fatos">${fato('Vistoria feita em', c.posse.vistData ? rotDataLonga(c.posse.vistData) : '')}${fato('Pasta das fotos', site(c.posse.fotos) ? `<a class="link" href="${esc(site(c.posse.fotos))}" target="_blank" rel="noopener">Abrir</a>` : '')}</dl>` : ''}`,
  `<span class="conta-n neutra">${feitos}/${VISTORIA.length}</span>` + linkAcao('Data e fotos', 'v-form-vistoria', `data-id="${c.id}"`));
}
function formAjustarPosse(id) {
  const c = casaPor(id); if (!c) return;
  folha('Se for pela justiça', `<p class="calmo">Esses dois números servem para comparar o acordo com a espera. Pergunte ao seu advogado o que é realista na sua cidade.</p>
    <div class="linha2">${campo('Meses até ter a posse', inputNum('justMeses', c.posse.justMeses, 'min="1" max="60"'))}${campo('Advogado e custas (R$)', inputValor('justCusto', c.posse.justCusto))}</div>`,
  { enviar: fd => { const m = Math.min(60, Math.max(1, parseInt(fd.get('justMeses'), 10) || 8)); mudar(() => { c.posse.justMeses = m; c.posse.justCusto = valorOu0(fd.get('justCusto')); }, 'Guardado'); } });
}
function formVistoria(id) {
  const c = casaPor(id); if (!c) return;
  folha('Vistoria da posse', `${campo('Dia da vistoria', `<input name="data" type="date" value="${esc(c.posse.vistData || '')}">`)}
    ${campo('Link da pasta com as fotos', `<input name="fotos" type="url" inputmode="url" maxlength="300" placeholder="https://" value="${esc(c.posse.fotos || '')}">`, 'Guarde as fotos no Google Fotos, no Drive ou no iCloud e cole aqui o link da pasta.')}`,
  { enviar: fd => {
    const data = fd.get('data') || '', fotos = txt(fd, 'fotos', 300);
    if (data && !ehData(data)) { erro('Essa data não existe.'); return false; }
    if (fotos && !/^https?:\/\//i.test(fotos)) { erro('O link precisa começar com https://'); return false; }
    mudar(() => { c.posse.vistData = data; c.posse.fotos = fotos; }, 'Vistoria guardada');
  } });
}
function folhaTexto(titulo, texto, { fone = '', dica = '' } = {}) {
  folha(titulo, `${campo('Texto', `<textarea name="texto" rows="12">${esc(texto)}</textarea>`, dica || 'Pode mudar o texto antes de mandar.')}`, {
    attrs: `data-fone="${esc(fone)}" data-titulo="${esc(titulo)}"`,
    rodape: `<footer class="folha-pe triplo"><button class="btn btn-sec" type="button" data-a="v-txt-copiar">${ic('copiar')}Copiar</button><button class="btn btn-sec" type="button" data-a="v-txt-imprimir">${ic('imprimir')}Imprimir</button><button class="btn" type="button" data-a="v-txt-whats">${ic('balao')}WhatsApp</button></footer>` });
}

/* ---------- papéis prontos ---------- */
const LINHA = '______________________________';
const cabCarta = c => `Imóvel: ${c.endereco || c.nome}${c.cidade ? `, ${c.cidade}` : ''}`;
const assina = () => `\n\n${st().perfil.nome.trim() || LINHA}\nCPF: ${LINHA}\nTelefone: ${LINHA}`;
const CARTAS = {
  recibo: ['Recibo de serviço de obra', 'Para o profissional assinar a cada pagamento. É o comprovante que diminui o imposto na venda.', c => `RECIBO\n\nRecebi de ${quem()}, CPF ${LINHA}, a quantia de R$ ${LINHA} (${LINHA}), referente ao serviço de ${LINHA}, executado no imóvel abaixo.\n\n${cabCarta(c)}\n\nPara clareza, firmo o presente.\n\n${c.cidade || LINHA}, ${rotDataLonga(hoje())}.\n\n\nNome de quem recebeu: ${LINHA}\nCPF ou CNPJ: ${LINHA}\nAssinatura: ${LINHA}`],
  debitos: ['Pedido de débitos ao condomínio', 'Para saber, por escrito, quanto o imóvel deve de condomínio.', c => `À administração do condomínio\n\n${cabCarta(c)}\n\nPrezados,\n\nSou o novo proprietário do imóvel acima${ehLeilao(c.origem) ? ', adquirido em leilão' : ''}${c.dataCompra ? ` em ${rotDataLonga(c.dataCompra)}` : ''}. Solicito, por gentileza:\n\n1. a declaração dos débitos de condomínio da unidade, mês a mês, com os valores atualizados;\n2. a informação sobre ações de cobrança em andamento;\n3. os dados para emissão dos próximos boletos em meu nome.\n\nSegue em anexo o documento que comprova a aquisição.\n\nAtenciosamente,${assina()}`],
  sindico: ['Aviso ao síndico', 'Para se apresentar como novo proprietário e avisar da obra.', c => `Ao síndico\n\n${cabCarta(c)}\n\nPrezado(a),\n\nInformo que sou o novo proprietário da unidade acima. Peço que o cadastro do condomínio seja atualizado com os meus dados e que as comunicações e os boletos passem a ser enviados para mim.\n\nPretendo fazer uma reforma na unidade. Peço que me informe as regras do condomínio para obras: horários, cadastro de prestadores, uso do elevador e documentos exigidos.\n\nFico à disposição.${assina()}`],
  iptu: ['Pedido de atualização do IPTU', 'Para a prefeitura pôr o IPTU no seu nome e informar o que está em aberto.', c => `À Secretaria Municipal da Fazenda\n\n${cabCarta(c)}\nInscrição do imóvel (índice cadastral): ${LINHA}\n\nSolicito a atualização do cadastro imobiliário do imóvel acima para o meu nome, na condição de novo proprietário, conforme a matrícula e o título de aquisição em anexo.\n\nSolicito também a certidão dos débitos de IPTU e taxas do imóvel.${assina()}`],
  contas: ['Troca de titular de luz e água', 'Para pedir a mudança de titularidade e não herdar contas de quem morava.', c => `À concessionária\n\n${cabCarta(c)}\nNúmero da instalação ou matrícula: ${LINHA}\n\nSolicito a troca de titularidade da unidade consumidora acima para o meu nome, a partir de ${LINHA}, data em que recebi a posse do imóvel. Leitura do medidor nessa data: ${LINHA}.\n\nOs débitos anteriores a essa data são do antigo titular. Seguem em anexo meu documento e o título de aquisição do imóvel.${assina()}`],
  chaves: ['Termo de entrega das chaves', 'Para assinar com o morador no dia da saída combinada.', c => `TERMO DE ENTREGA DE CHAVES E DESOCUPAÇÃO\n\n${cabCarta(c)}\n\nProprietário: ${quem()}, CPF ${LINHA}.\nOcupante: ${LINHA}, CPF ${LINHA}.\n\n1. O ocupante entrega nesta data o imóvel acima, livre de pessoas e de bens, junto com todas as chaves.\n2. O proprietário paga ao ocupante, neste ato, a quantia de R$ ${LINHA}, a título de ajuda de custo para a mudança.\n3. Com o pagamento, as partes dão quitação uma à outra quanto à ocupação do imóvel, nada mais tendo a reclamar.\n4. As contas de luz, água e gás até esta data são de responsabilidade do ocupante. Leituras: luz ${LINHA}, água ${LINHA}.\n\n${c.cidade || LINHA}, ${LINHA}.\n\n\nProprietário: ${LINHA}\n\nOcupante: ${LINHA}\n\nTestemunha: ${LINHA}  CPF: ${LINHA}\nTestemunha: ${LINHA}  CPF: ${LINHA}`],
};

/* ---------- tarefas: o passo a passo de cada tipo de compra ---------- */
const ROTEIROS = {
  judicial: [
    ['Pagar o lance e a comissão do leiloeiro', 'No prazo do edital, que costuma ser de 24 horas.'],
    ['Guardar o auto de arrematação assinado', 'É a prova de que o imóvel é seu.'],
    ['Pedir a carta de arrematação', 'O juiz manda expedir depois do prazo para contestar o leilão.'],
    ['Pagar o ITBI na prefeitura', 'Sobre o valor do lance. Guarde a guia paga.'],
    ['Registrar a carta de arrematação na matrícula', 'No cartório de registro de imóveis da região.'],
    ['Pedir ao juiz a ordem de imissão na posse', 'Se o imóvel estiver ocupado. O pedido é no mesmo processo.'],
    ['Pedir a baixa das penhoras da matrícula', 'O advogado pede no processo.'],
    ['Trocar o titular do IPTU, da luz e da água', 'Em Papéis prontos tem os modelos.'],
    ['Avisar o condomínio e pedir a declaração de débitos', ''],
    ['Fazer a vistoria da posse com fotos', 'Antes de começar a obra.'],
  ],
  extra: [
    ['Pagar o lance e a comissão do leiloeiro', 'No prazo do edital.'],
    ['Assinar o contrato ou a escritura com o banco', 'O banco diz qual documento vale como título.'],
    ['Pagar o ITBI na prefeitura', 'Guarde a guia paga.'],
    ['Registrar o título na matrícula', 'No cartório de registro de imóveis da região.'],
    ['Conversar com o morador ou pedir a desocupação na justiça', 'Se estiver ocupado, a desocupação é por sua conta. Veja a parte Posse.'],
    ['Conferir e quitar IPTU e condomínio em aberto', 'Veja no edital o que o banco paga e o que fica com você.'],
    ['Trocar o titular do IPTU, da luz e da água', 'Em Papéis prontos tem os modelos.'],
    ['Avisar o condomínio', ''],
    ['Fazer a vistoria da posse com fotos', 'Antes de começar a obra.'],
  ],
  direta: [
    ['Assinar a proposta e pagar no prazo do banco', ''],
    ['Assinar o contrato ou a escritura com o banco', ''],
    ['Pagar o ITBI na prefeitura', 'Guarde a guia paga.'],
    ['Registrar o título na matrícula', ''],
    ['Resolver a desocupação, se estiver ocupado', 'Na venda direta, a desocupação costuma ser por conta do comprador.'],
    ['Conferir e quitar IPTU e condomínio em aberto', ''],
    ['Trocar o titular do IPTU, da luz e da água', ''],
    ['Fazer a vistoria da posse com fotos', ''],
  ],
  particular: [
    ['Pedir a matrícula atualizada do imóvel', 'No cartório de registro de imóveis. Confira donos, penhoras e hipotecas.'],
    ['Pedir as certidões do vendedor', 'Ações na justiça, protestos e débitos fiscais.'],
    ['Conferir IPTU e condomínio em dia', 'Peça as certidões negativas.'],
    ['Assinar o contrato de compra e venda', 'Com o sinal, as datas e as condições combinadas.'],
    ['Pagar o ITBI na prefeitura', ''],
    ['Lavrar a escritura no cartório de notas', ''],
    ['Registrar a escritura na matrícula', 'Só o registro torna você dono.'],
    ['Trocar o titular do IPTU, da luz e da água', ''],
    ['Fazer a vistoria da posse com fotos', ''],
  ],
};
const FINAIS = [['Fechar o orçamento da obra com as etapas', 'Na parte Obra.'], ['Fotografar o imóvel pronto para o anúncio', ''], ['Anunciar e responder as propostas', 'Na parte Venda.'], ['Depois da venda: calcular e pagar o imposto sobre o lucro', 'O painel mostra o valor e o vencimento.']];
const roteiroDe = origem => [...(ROTEIROS[origem] || ROTEIROS.particular), ...FINAIS].map(([titulo, dica]) => ({ id: uid(), titulo, dica, data: '', feita: false }));
function subPapeis(c) {
  const abertas = c.tarefas.filter(x => !x.feita), feitas = c.tarefas.filter(x => x.feita);
  const form = `<form class="rapido" data-vform="tarefa" data-id="${c.id}" autocomplete="off"><label class="sr" for="v-tarefa">Nova tarefa</label><input id="v-tarefa" name="titulo" data-rascunho maxlength="120" placeholder="Anotar uma tarefa desta casa"><button class="btn" type="submit">Anotar</button></form>`;
  const tarefas = bloco('Tarefas', form + (c.tarefas.length ? `<ul class="lista">${abertas.map(x => itemTarefaV(c, x)).join('')}${feitas.map(x => itemTarefaV(c, x)).join('')}</ul>`
    : `<div class="vazio"><p class="vazio-t">Quer o passo a passo pronto?</p><p>O painel traz a lista do que fazer depois da compra, na ordem, para ${ORIGENS[c.origem].toLowerCase()}.</p><button class="btn btn-sec" type="button" data-a="v-roteiro" data-id="${c.id}">${ic('tarefas')}Trazer o passo a passo</button></div>`),
  c.tarefas.length ? `<span class="conta-n neutra">${feitas.length}/${c.tarefas.length}</span>` : '');
  const papeis = bloco('Papéis prontos', `<ul class="lista">${Object.entries(CARTAS).map(([k, [nome, para]]) => `<li><button class="item" type="button" data-a="v-carta" data-id="${c.id}" data-k="${k}"><span class="item-ic">${ic('doc')}</span><span class="item-txt"><span class="item-t">${nome}</span><span class="item-s">${para}</span></span>${ic('dir', 'seta')}</button></li>`).join('')}</ul>${nota('São modelos simples, já com os dados desta casa. Complete os espaços em branco antes de usar.')}`);
  return `<div class="duas">${tarefas}${papeis}</div>`;
}
function formTarefa(casaId, id) {
  const c = casaPor(casaId), x = c?.tarefas.find(y => y.id === id); if (!x) return;
  folha('Editar tarefa', `${campo('O que precisa ser feito', `<input name="titulo" maxlength="120" required value="${esc(x.titulo)}">`)}${campo('Prazo', `<input name="data" type="date" value="${esc(x.data || '')}">`, 'Com prazo, o painel avisa se atrasar.')}${campo('Anotação', `<input name="dica" maxlength="160" value="${esc(x.dica || '')}">`)}`,
    { rodape: peV(x.id, 'v-excluir-tarefa', `data-casa="${c.id}"`), enviar: fd => {
      const titulo = txt(fd, 'titulo', 120), data = fd.get('data') || '';
      if (!titulo) { erro('Escreva a tarefa.'); return false; }
      if (data && !ehData(data)) { erro('Essa data não existe.'); return false; }
      mudar(() => { Object.assign(x, { titulo, data, dica: txt(fd, 'dica', 160) }); }, 'Tarefa atualizada');
    } });
}

/* ---------- venda: as saídas, o anúncio e as propostas ---------- */
function venderPor(c, valor) {
  const r = realDe(c), corr = n(valor) * n(c.p.corretagem) / 100, ded = soma(c.custos.filter(x => catDe(x.cat).ded), x => x.valor);
  const imposto = Math.max(0, n(valor) - corr - r.compra - ded) * n(c.p.imposto) / 100, lucro = n(valor) - corr - imposto - r.investido;
  return { corr, imposto, lucro, roi: r.investido > 0 ? lucro / r.investido : 0, investido: r.investido };
}
function saidas(c) {
  const r = realDe(c), { p, cen } = previsao(c), s = cen.real, sd = c.saida, base = Math.max(s.investido - s.parado + r.porGrupo.mensais, r.investido);
  const agora = n(sd.comoEsta) > 0 ? venderPor(c, sd.comoEsta) : null;
  const aluguelAno = n(sd.aluguel) * 12, tempMes = n(sd.diaria) * 30 * n(sd.ocupacao) / 100 * (1 - n(sd.taxa) / 100) - n(sd.custoTemp);
  return { r, s, base, agora, faltaInvestir: Math.max(0, s.investido - r.investido), mesesRest: Math.max(0, n(p.meses) - r.meses),
    aluguel: n(sd.aluguel) > 0 ? { mes: n(sd.aluguel), ano: aluguelAno, yield: base > 0 ? aluguelAno / base : 0, anos: aluguelAno > 0 ? base / aluguelAno : 0 } : null,
    temporada: n(sd.diaria) > 0 ? { mes: tempMes, ano: tempMes * 12, yield: base > 0 ? tempMes * 12 / base : 0, anos: tempMes > 0 ? base / (tempMes * 12) : 0 } : null,
    cdiMes: base * (Math.pow(1 + cfg().cdi / 100, 1 / 12) - 1) };
}
function subVenda(c) {
  const cv = cfg(), r = realDe(c), sa = saidas(c), s = sa.s, preco = n(c.anuncio.preco) || n(c.p.venda);
  const cartao = (titulo, linhas, extra = '') => `<div class="saida"><h3>${titulo}</h3>${linhas.length ? `<dl>${linhas.map(([a, b, cls]) => `<div${cls ? ` class="${cls}"` : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : ''}${extra}</div>`;
  const falta = t => `<p class="calmo">${t}</p>`;
  const decisor = r.comprou ? bloco('Vender, alugar ou pôr no Airbnb', `<div class="saidas">
      ${cartao('Vender agora, como está', sa.agora ? [['Lucro', din0(sa.agora.lucro), sa.agora.lucro < 0 ? 'negativo' : ''], ['Retorno', pc(sa.agora.roi, 1)], ['Dinheiro de volta', 'na venda']] : [], sa.agora ? '' : falta('Escreva por quanto venderia hoje, sem terminar a obra.'))}
      ${cartao('Terminar e vender', n(s.venda) > 0 ? [['Lucro', din0(s.lucro), s.lucro < 0 ? 'negativo' : ''], ['Retorno', pc(s.roi, 1)], ['Ainda falta', `${din0(sa.faltaInvestir)}${sa.mesesRest >= 0.5 ? ` e ${rotMeses(sa.mesesRest)}` : ''}`]] : [], n(s.venda) > 0 ? '' : falta('Preencha as contas da casa.'))}
      ${cartao('Alugar por mês', sa.aluguel ? [['Renda', `${din0(sa.aluguel.mes)} por mês`], ['Rende ao ano', pc(sa.aluguel.yield, 1)], ['O investido volta em', `${String(Math.round(sa.aluguel.anos * 10) / 10).replace('.', ',')} anos`]] : [], sa.aluguel ? '' : falta('Escreva o aluguel que a casa pega na região.'))}
      ${cartao('Alugar por temporada', sa.temporada ? [['Sobra', `${din0(sa.temporada.mes)} por mês`, sa.temporada.mes < 0 ? 'negativo' : ''], ['Rende ao ano', pc(sa.temporada.yield, 1)], ['O investido volta em', sa.temporada.mes > 0 ? `${String(Math.round(sa.temporada.anos * 10) / 10).replace('.', ',')} anos` : 'não volta']] : [], sa.temporada ? (c.temporada && st().imoveis.some(i => i.id === c.temporada) ? `<p class="calmo">${ic('check')} Esta casa já está na área de Temporada.</p>` : `<button class="btn-mini" type="button" data-a="v-levar-temporada" data-id="${c.id}">${ic('calendario')}Levar para a Temporada</button>`) : falta('Escreva a diária e a ocupação esperada.'))}
    </div>${nota(`Alugando, a conta usa ${din0(sa.base)}: o que a casa custa pronta. Para comparar, esse dinheiro numa aplicação de ${numPct(cv.cdi)}% ao ano renderia cerca de ${din0(sa.cdiMes)} por mês, antes do imposto.`)}`, linkAcao('Preencher', 'v-form-saidas', `data-id="${c.id}"`)) : '';
  const fin = preco > 0 ? financiamento(preco, cv.fin.entrada, cv.fin.juros, cv.fin.prazo) : null;
  const anuncio = bloco('Anúncio', preco > 0 ? `<dl class="conta-res">${linhaConta('Preço anunciado', n(c.anuncio.preco) ? din0(c.anuncio.preco) : `${din0(preco)} (das contas)`, 'forte')}${linhaConta(`Entrada de ${numPct(cv.fin.entrada)}%`, din0(fin.entrada))}${linhaConta('Primeira parcela (SAC)', din0(fin.sac1))}${linhaConta('Parcela fixa (Price)', din0(fin.price))}${linhaConta('Renda da família, a partir de', din0(fin.renda))}</dl>
      ${nota(`Simulação com juros de ${numPct(cv.fin.juros)}% ao ano em ${cv.fin.prazo} meses, sem seguros e taxas do banco. A parcela costuma poder ir até 30% da renda. <button type="button" class="link" data-a="v-form-fin">Mudar</button>`)}
      <div class="botoes"><button class="btn btn-sec" type="button" data-a="v-ficha" data-id="${c.id}">${ic('balao')}Texto do anúncio</button>${site(c.anuncio.link) ? `<a class="btn btn-sec" href="${esc(site(c.anuncio.link))}" target="_blank" rel="noopener">${ic('link')}Abrir o anúncio</a>` : ''}</div>`
    : `<p class="calmo">Escreva o preço para ver a parcela que o comprador pagaria e montar o texto do anúncio.</p>`, linkAcao(n(c.anuncio.preco) ? 'Mudar' : 'Preencher', 'v-form-anuncio', `data-id="${c.id}"`));
  const props = c.propostas.slice().sort((a, b) => n(b.valor) - n(a.valor));
  const propostas = bloco('Propostas', props.length ? `<ul class="lista">${props.map(x => { const v = venderPor(c, x.valor); return `<li><button class="item" type="button" data-a="v-editar-proposta" data-casa="${c.id}" data-id="${x.id}"><span class="item-ic">${ic('usuario')}</span>
      <span class="item-txt"><span class="item-t">${esc(x.nome)}</span><span class="item-s">${[{ avista: 'À vista', financiado: 'Financiado', permuta: 'Com permuta' }[x.forma] || '', rotData(x.data), r.comprou ? `lucro de ${din0(v.lucro)}` : ''].filter(Boolean).join(' · ')}</span><span class="item-m">${x.status === 'aceita' ? tag('Aceita', 'tag-ok', 'check') : x.status === 'recusada' ? tag('Recusada') : tag('Esperando resposta', 'tag-aviso', 'relogio')}</span></span>
      <span class="item-v">${din0(x.valor)}</span></button></li>`; }).join('')}</ul>` : `<p class="calmo">Anote cada proposta que chegar. O painel mostra o lucro que cada uma deixa.</p>`, linkAcao('Anotar', 'v-nova-proposta', `data-id="${c.id}"`));
  const vender = c.etapa === 'vendida' ? '' : `<div class="botoes"><button class="btn" type="button" data-a="v-registrar-venda" data-id="${c.id}">${ic('check')}Registrar a venda</button></div>`;
  return decisor + `<div class="duas">${anuncio}${propostas}</div>` + vender;
}
function formSaidas(id) {
  const c = casaPor(id); if (!c) return; const sd = c.saida;
  folha('Comparar as saídas', `
    <h3 class="folha-sub">Vender agora</h3>${campo('Por quanto venderia hoje, como está (R$)', inputValor('comoEsta', sd.comoEsta))}
    <h3 class="folha-sub">Alugar por mês</h3>${campo('Aluguel na região (R$ por mês)', inputValor('aluguel', sd.aluguel), 'Já sem a taxa da imobiliária, se usar uma.')}
    <h3 class="folha-sub">Alugar por temporada</h3>
    <div class="linha2">${campo('Diária média (R$)', inputValor('diaria', sd.diaria))}${campo('Ocupação esperada (%)', inputPct('ocupacao', sd.ocupacao))}</div>
    <div class="linha2">${campo('Taxa da plataforma (%)', inputPct('taxa', sd.taxa))}${campo('Custos por mês (R$)', inputValor('custoTemp', sd.custoTemp), 'limpeza, contas e condomínio')}</div>`,
  { enviar: fd => { mudar(() => { c.saida = { comoEsta: valorOu0(fd.get('comoEsta')), aluguel: valorOu0(fd.get('aluguel')), diaria: valorOu0(fd.get('diaria')), ocupacao: lerPct(fd.get('ocupacao')), taxa: lerPct(fd.get('taxa')), custoTemp: valorOu0(fd.get('custoTemp')) }; }, 'Comparação atualizada'); } });
}
function formAnuncio(id) {
  const c = casaPor(id); if (!c) return; const a = c.anuncio;
  folha('Anúncio', `${campo('Preço anunciado (R$)', inputValor('preco', a.preco || c.p.venda))}
    ${campo('Link do anúncio ou do site do imóvel', `<input name="link" type="url" inputmode="url" maxlength="300" placeholder="https://" value="${esc(a.link)}">`)}
    ${campo('Destaques', `<textarea name="destaques" rows="4" maxlength="600" placeholder="Um por linha. Ex.: reformado, 2 vagas, perto do metrô">${esc(a.destaques)}</textarea>`, 'Entram no texto do anúncio.')}`,
  { enviar: fd => {
    const link = txt(fd, 'link', 300);
    if (link && !/^https?:\/\//i.test(link)) { erro('O link precisa começar com https://'); return false; }
    mudar(() => { c.anuncio = { preco: valorOu0(fd.get('preco')), link, destaques: txt(fd, 'destaques', 600) }; }, 'Anúncio guardado');
  } });
}
function textoAnuncio(c) {
  const cv = cfg(), preco = n(c.anuncio.preco) || n(c.p.venda), fin = financiamento(preco, cv.fin.entrada, cv.fin.juros, cv.fin.prazo);
  const fatos = [TIPOS[c.tipo], c.quartos ? plural(c.quartos, 'quarto', 'quartos') : '', c.area ? `${String(c.area).replace('.', ',')} m²` : ''].filter(Boolean).join(' · ');
  const destaques = String(c.anuncio.destaques || '').split('\n').map(x => x.trim()).filter(Boolean);
  return [`*${c.nome}*`, [c.cidade, fatos].filter(Boolean).join(' · '), '', ...destaques.map(x => `• ${x}`), destaques.length ? '' : null,
    preco ? `Valor: ${din0(preco)}` : null, preco ? `Aceita financiamento: entrada a partir de ${din0(fin.entrada)} e parcelas a partir de ${din0(fin.price)}*` : null,
    c.anuncio.link ? `\nFotos e detalhes: ${c.anuncio.link}` : null, '', 'Quer visitar? Me chame por aqui.',
    preco ? `\n*Simulação com parcelas fixas (tabela Price), em ${cv.fin.prazo} meses, com juros de ${numPct(cv.fin.juros)}% ao ano, sem seguros e taxas. Sujeita à análise do banco.` : null].filter(x => x !== null).join('\n');
}
function formProposta(casaId, id) {
  const c = casaPor(casaId); if (!c) return;
  const x = id ? c.propostas.find(y => y.id === id) : null, v = x || { nome: '', fone: '', valor: 0, forma: 'financiado', data: hoje(), status: 'aberta', obs: '' };
  folha(x ? 'Editar proposta' : 'Anotar proposta', `
    <div class="linha2">${campo('Quem fez', `<input name="nome" maxlength="60" required value="${esc(v.nome)}" ${x ? '' : 'autofocus'}>`)}${campo('WhatsApp', `<input name="fone" type="tel" inputmode="tel" maxlength="20" value="${esc(v.fone)}">`)}</div>
    <div class="linha2">${campo('Valor oferecido (R$)', inputValor('valor', v.valor))}${campo('Data', `<input name="data" type="date" required value="${esc(v.data)}">`)}</div>
    <fieldset class="campo"><legend>Como paga</legend><div class="chips">${radios('forma', [['avista', 'À vista'], ['financiado', 'Financiado'], ['permuta', 'Com permuta']], v.forma, 'chip')}</div></fieldset>
    <fieldset class="campo"><legend>Situação</legend><div class="chips">${radios('status', [['aberta', 'Esperando resposta'], ['aceita', 'Aceita'], ['recusada', 'Recusada']], v.status, 'chip')}</div></fieldset>
    ${campo('Observações', `<textarea name="obs" rows="2" maxlength="300" placeholder="Ex.: tem carta de crédito aprovada">${esc(v.obs)}</textarea>`)}
    ${x && c.etapa !== 'vendida' ? `<button class="btn btn-sec" type="button" data-a="v-vender-proposta" data-casa="${c.id}" data-id="${x.id}">${ic('check')}Fechar a venda por este valor</button>` : ''}`,
  { rodape: peV(x ? x.id : '', 'v-excluir-proposta', `data-casa="${c.id}"`), enviar: fd => {
    const nome = txt(fd, 'nome', 60), valor = valorOu0(fd.get('valor')), data = fd.get('data');
    if (!nome) { erro('Escreva quem fez a proposta.'); return false; }
    if (!valor) { erro('Escreva o valor oferecido.'); return false; }
    if (!ehData(data)) { erro('Escolha a data.'); return false; }
    const dados = { nome, fone: txt(fd, 'fone', 20), valor, data, forma: ['avista', 'financiado', 'permuta'].includes(fd.get('forma')) ? fd.get('forma') : 'avista', status: ['aberta', 'aceita', 'recusada'].includes(fd.get('status')) ? fd.get('status') : 'aberta', obs: txt(fd, 'obs', 300) };
    mudar(() => { if (x) Object.assign(x, dados); else c.propostas.push({ id: uid(), ...dados }); }, x ? 'Proposta atualizada' : 'Proposta anotada');
  } });
}
function formVenda(id, pre = {}) {
  const c = casaPor(id); if (!c) return;
  const v = c.vendido || { valor: pre.valor || n(c.anuncio.preco) || n(c.p.venda), data: hoje(), corretagem: null };
  const corr = v.corretagem ?? r2(n(v.valor) * n(c.p.corretagem) / 100);
  folha('Registrar a venda', `<div class="linha2">${campo('Vendida por (R$)', inputValor('valor', v.valor, 'autofocus'))}${campo('Data da venda', `<input name="data" type="date" required value="${esc(v.data)}">`)}</div>
    ${campo('Corretagem paga (R$)', inputValor('corretagem', corr), `As contas previam ${numPct(c.p.corretagem)}%. Sem corretor, deixe zero.`)}`,
  { botao: 'Registrar a venda', enviar: fd => {
    const valor = valorOu0(fd.get('valor')), data = fd.get('data'), corretagem = valorOu0(fd.get('corretagem'));
    if (!valor) { erro('Escreva o valor da venda.'); return false; }
    if (!ehData(data)) { erro('Escolha a data da venda.'); return false; }
    if (corretagem >= valor) { erro('A corretagem está maior que a venda.'); return false; }
    mudar(() => { c.vendido = { valor, data, corretagem }; c.etapa = 'vendida'; if (!c.dataCompra) c.dataCompra = data; if (pre.proposta) for (const x of c.propostas) x.status = x.id === pre.proposta ? 'aceita' : x.status === 'aberta' ? 'recusada' : x.status; }, 'Venda registrada');
    ui.vSub = 'resumo'; A.render();
  } });
}

/* ---------- sócios ---------- */
function subSocios(c) {
  const vend = c.etapa === 'vendida', lucro = numeroCasa(c), r = realDe(c), aportes = soma(c.socios, x => x.aporte), partes = soma(c.socios, x => x.pct);
  if (!c.socios.length) return `<section class="passo"><span class="passo-ic">${ic('pessoas')}</span><h2>Comprou com sócio?</h2><p>Anote quem pôs quanto e a parte de cada um no lucro. Na venda, o painel mostra quanto cada um recebe, sem discussão.</p><button class="btn" type="button" data-a="v-novo-socio" data-id="${c.id}">${ic('mais')}Adicionar sócio</button></section>`;
  const tabela = `<div class="tabela-rolo"><table class="tabela empilha um"><thead><tr><th>Sócio</th><th>Pôs</th><th>Parte do lucro</th><th>${vend ? 'Lucro' : 'Lucro previsto'}</th><th>Recebe na venda</th></tr></thead><tbody>
    ${c.socios.map(x => { const parte = lucro * n(x.pct) / 100; return `<tr><th scope="row"><button type="button" class="link" data-a="v-editar-socio" data-casa="${c.id}" data-id="${x.id}">${esc(x.nome)}</button></th>${td('Pôs', din0(x.aporte))}${td('Parte do lucro', `${numPct(x.pct)}%`)}${td(vend ? 'Lucro' : 'Lucro previsto', din0(parte), parte < 0 ? 'negativo' : '')}${td('Recebe na venda', din0(n(x.aporte) + parte))}</tr>`; }).join('')}
  </tbody><tfoot><tr><th scope="row">Total</th>${td('Pôs', din0(aportes))}${td('Parte do lucro', `${numPct(partes)}%`)}${td(vend ? 'Lucro' : 'Lucro previsto', din0(lucro * partes / 100))}${td('Recebe na venda', din0(aportes + lucro * partes / 100))}</tr></tfoot></table></div>`;
  const avisos = [Math.abs(partes - 100) > 0.01 ? nota(`As partes do lucro somam ${numPct(partes)}%. O certo é fechar em 100%.`, 'alerta') : '',
    r.comprou && Math.abs(aportes - r.investido) > 1 ? nota(aportes < r.investido ? `Os sócios puseram ${din0(aportes)}, mas a casa já recebeu ${din0(r.investido)}. Faltam ${din0(r.investido - aportes)} para anotar.` : `Os sócios puseram ${din0(aportes)} e a casa recebeu ${din0(r.investido)} até agora. Sobram ${din0(aportes - r.investido)} em caixa.`) : ''].join('');
  return bloco('Sócios nesta casa', tabela + avisos, linkAcao('Adicionar', 'v-novo-socio', `data-id="${c.id}"`)) + `<div class="botoes"><button class="btn btn-sec" type="button" data-a="v-relatorio" data-id="${c.id}">${ic('doc')}Prestação de contas para os sócios</button></div>`;
}
function formSocio(casaId, id) {
  const c = casaPor(casaId); if (!c) return;
  const x = id ? c.socios.find(y => y.id === id) : null, resto = Math.max(0, 100 - soma(c.socios.filter(y => y !== x), y => y.pct));
  const v = x || { nome: c.socios.length ? '' : st().perfil.nome.trim(), aporte: 0, pct: resto };
  folha(x ? 'Editar sócio' : 'Novo sócio', `${campo('Nome', `<input name="nome" maxlength="50" required value="${esc(v.nome)}" ${x ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Quanto pôs (R$)', inputValor('aporte', v.aporte), 'na compra e nos custos')}${campo('Parte do lucro (%)', inputPct('pct', v.pct))}</div>`,
  { rodape: peV(x ? x.id : '', 'v-excluir-socio', `data-casa="${c.id}"`), enviar: fd => {
    const nome = txt(fd, 'nome', 50); if (!nome) { erro('Escreva o nome do sócio.'); return false; }
    const dados = { nome, aporte: valorOu0(fd.get('aporte')), pct: lerPct(fd.get('pct')) };
    mudar(() => { if (x) Object.assign(x, dados); else c.socios.push({ id: uid(), ...dados }); }, x ? 'Sócio atualizado' : 'Sócio adicionado');
  } });
}

/* ---------- prestação de contas ---------- */
function relatorio(c) {
  const vend = c.etapa === 'vendida', r = realDe(c), f = vend ? fechamento(c) : null, s = vend ? null : previsao(c).cen.real, lucro = vend ? f.lucro : s.lucro;
  const porCat = new Map(); for (const x of c.custos) porCat.set(x.cat, (porCat.get(x.cat) || 0) + n(x.valor));
  const cats = [...porCat].sort((a, b) => b[1] - a[1]), titulo = `Prestação de contas: ${c.nome}`;
  const resumo = vend
    ? [['Vendida por', din(f.v.valor)], ['Corretagem', `− ${din(f.v.corretagem)}`], ['Compra', `− ${din(r.compra)}`], ['Custos', `− ${din(r.semImposto)}`], [f.pago ? 'Imposto pago' : 'Imposto estimado', `− ${din(f.imposto)}`], ['Lucro', din(f.lucro)]]
    : [['Compra', r.comprou ? din(r.compra) : `${din(c.p.compra)} (ainda não comprada)`], ['Custos até agora', din(r.gastos)], ['Investido até agora', din(r.investido)], ['Venda esperada', din(s.venda)], ['Total previsto até vender', din(s.investido)], ['Lucro previsto', din(s.lucro)]];
  const texto = [`*${titulo}*`, [c.cidade, etapaNome(c.etapa)].filter(Boolean).join(' · '), '', ...resumo.map(([a, b]) => `${a}: ${b}`),
    ...(cats.length ? ['', 'Custos por categoria:', ...cats.map(([k, v]) => `- ${catDe(k).nome}: ${din(v)}`)] : []),
    ...(c.socios.length ? ['', 'Sócios:', ...c.socios.map(x => `- ${x.nome}: pôs ${din(x.aporte)}, ${numPct(x.pct)}% do lucro, recebe ${din(n(x.aporte) + lucro * n(x.pct) / 100)}${vend ? '' : ' (previsto)'}`)] : [])].join('\n').replace(/^(Lucro[^:]*: .*)$/m, '*$1*');
  const linha = (a, b, cls = '') => `<tr class="${cls}"><th scope="row">${a}</th><td>${b}</td></tr>`;
  const html = `<article class="rel"><header><p class="rel-olho">${esc([c.cidade, ORIGENS[c.origem], etapaNome(c.etapa)].filter(Boolean).join(' · '))}</p><h3>${esc(titulo)}</h3><p class="rel-data">Feito em ${rotDataLonga(hoje())}${st().perfil.nome ? ` por ${esc(st().perfil.nome)}` : ''}</p></header>
    <table class="rel-t"><tbody>${resumo.map(([a, b], i) => linha(a, b, i === resumo.length - 1 ? 'forte' : '')).join('')}</tbody></table>
    ${c.socios.length ? `<h4>Sócios</h4><table class="rel-t cols empilha"><thead><tr><th>Sócio</th><th>Pôs</th><th>Parte do lucro</th><th>Recebe${vend ? '' : ' (previsto)'}</th></tr></thead><tbody>${c.socios.map(x => `<tr><th scope="row">${esc(x.nome)}</th>${td('Pôs', din(x.aporte))}${td('Parte do lucro', `${numPct(x.pct)}%`)}${td('Recebe', din(n(x.aporte) + lucro * n(x.pct) / 100))}</tr>`).join('')}</tbody></table>` : ''}
    ${c.custos.length ? `<h4>Custos</h4><table class="rel-t cols empilha um"><thead><tr><th>Data</th><th>Com o que foi</th><th>Categoria</th><th>Comprovante</th><th>Valor</th></tr></thead><tbody>${c.custos.slice().sort((a, b) => a.data.localeCompare(b.data)).map(x => `<tr><th scope="row">${rotDataBR(x.data)}</th>${td('Com o que foi', esc(x.desc || ''))}${td('Categoria', catDe(x.cat).nome)}${td('Comprovante', x.nota ? 'sim' : 'não')}${td('Valor', din(x.valor))}</tr>`).join('')}</tbody></table>` : ''}
    <p class="rel-nota">${vend ? 'Conta final da venda.' : 'O lucro previsto usa o cenário realista das contas da casa.'}</p></article>`;
  return { titulo, texto, html };
}
function verRelatorio(id) {
  const c = casaPor(id); if (!c) return; const rel = relatorio(c);
  folha(esc(rel.titulo), `<div class="rel-previa">${rel.html}</div>`, { cls: 'larga', rodape: `<footer class="folha-pe triplo"><button class="btn btn-sec" type="button" data-a="v-rel-copiar" data-id="${c.id}">${ic('copiar')}Copiar resumo</button><button class="btn btn-sec" type="button" data-a="v-rel-whats" data-id="${c.id}">${ic('balao')}WhatsApp</button><button class="btn" type="button" data-a="v-rel-imprimir" data-id="${c.id}">${ic('imprimir')}Imprimir ou PDF</button></footer>` });
}

/* ---------- formulários da casa e das contas ---------- */
function formCasa(id, pre = {}) {
  const c = id ? casaPor(id) : null, v = c || { nome: pre.nome || '', cidade: pre.cidade || '', endereco: pre.endereco || '', tipo: 'casa', origem: pre.origem || 'particular', area: '', quartos: '', link: pre.link || '', obs: '', dataCompra: '' };
  const p = pre.p || {};
  folha(c ? 'Editar casa' : 'Nova casa', `
    ${campo('Nome da casa', `<input name="nome" maxlength="60" required placeholder="Ex.: Apartamento do Centro" value="${esc(v.nome)}" ${c ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Cidade', `<input name="cidade" maxlength="60" placeholder="Ex.: Belo Horizonte, MG" value="${esc(v.cidade)}">`)}${campo('Como comprou', `<select name="origem">${Object.entries(ORIGENS).map(([k, nome]) => `<option value="${k}" ${k === v.origem ? 'selected' : ''}>${nome}</option>`).join('')}</select>`)}</div>
    ${campo('Endereço', `<input name="endereco" maxlength="120" placeholder="Entra nos papéis prontos" value="${esc(v.endereco)}">`)}
    <fieldset class="campo"><legend>Tipo</legend><div class="chips">${radios('tipo', Object.entries(TIPOS), v.tipo, 'chip')}</div></fieldset>
    <div class="linha2">${campo('Área (m²)', inputNum('area', v.area || '', 'min="0" step="any"'))}${campo('Quartos', inputNum('quartos', v.quartos || '', 'min="0" max="30"'))}</div>
    ${c ? campo('Data da compra', `<input name="dataCompra" type="date" value="${esc(v.dataCompra || '')}">`, 'Conta o tempo com a casa e o dinheiro parado.') : `
    <h3 class="folha-sub">Os números, por alto</h3>
    <div class="linha2">${campo('Preço de compra (R$)', inputValor('compra', p.compra || 0))}${campo('Venda esperada (R$)', inputValor('venda', p.venda || 0))}</div>
    <div class="linha2">${campo('Obra (R$)', inputValor('reforma', p.reforma || 0))}${campo('Meses até vender', inputNum('meses', p.meses || 8, 'min="0" max="120"'))}</div>
    <label class="marcar"><input type="checkbox" name="comprei" ${pre.comprei ? 'checked' : ''}><span>Já comprei esta casa</span></label>`}
    ${campo('Link do edital ou do anúncio', `<input name="link" type="url" inputmode="url" maxlength="300" placeholder="https://" value="${esc(v.link)}">`)}
    ${campo('Observações', `<textarea name="obs" rows="2" maxlength="600">${esc(v.obs)}</textarea>`)}`,
  { rodape: peV(c ? c.id : '', 'v-excluir-casa'), enviar: fd => {
    const nome = txt(fd, 'nome', 60), link = txt(fd, 'link', 300), dataCompra = fd.get('dataCompra') || '';
    if (!nome) { erro('Dê um nome à casa.'); return false; }
    if (link && !/^https?:\/\//i.test(link)) { erro('O link precisa começar com https://'); return false; }
    if (dataCompra && !ehData(dataCompra)) { erro('Essa data não existe.'); return false; }
    const origem = ORIGENS[fd.get('origem')] ? fd.get('origem') : 'particular';
    const dados = { nome, cidade: txt(fd, 'cidade', 60), endereco: txt(fd, 'endereco', 120), tipo: TIPOS[fd.get('tipo')] ? fd.get('tipo') : 'casa', origem, area: Math.max(0, n(lerValor(fd.get('area')))), quartos: Math.max(0, parseInt(fd.get('quartos'), 10) || 0), link, obs: txt(fd, 'obs', 600) };
    if (c) { mudar(() => { Object.assign(c, dados, { dataCompra }); if (!ehLeilao(origem)) c.p.leiloeiro = 0; else if (!n(c.p.leiloeiro)) c.p.leiloeiro = cfg().leiloeiro; }, 'Casa atualizada'); return; }
    const comprei = !!fd.get('comprei');
    const nova = casaNova({ ...dados, ...(pre.extra || {}), etapa: comprei ? 'compra' : 'analise', dataCompra: comprei ? (pre.dataCompra || hoje()) : '', p: { ...p, compra: valorOu0(fd.get('compra')), venda: valorOu0(fd.get('venda')), reforma: valorOu0(fd.get('reforma')), meses: Math.max(0, parseInt(fd.get('meses'), 10) || 0) } });
    if (comprei) nova.tarefas = roteiroDe(origem);
    mudar(() => { st().casas.push(nova); if (pre.aoCriar) pre.aoCriar(nova); }, 'Casa cadastrada', false);
    A.irPara('v-casas', { vCasa: nova.id, vSub: 'resumo' });
  } });
}
const camposContas = (p, leilao) => `
    <h3 class="folha-sub">Compra</h3>
    <div class="linha2">${campo(leilao ? 'Lance ou preço de compra (R$)' : 'Preço de compra (R$)', inputValor('compra', p.compra))}${campo('Comissão do leiloeiro (%)', inputPct('leiloeiro', p.leiloeiro), 'Em leilão, 5% por fora do lance.')}</div>
    <div class="linha2">${campo('ITBI (%)', inputPct('itbi', p.itbi), 'De 2% a 3%, conforme a cidade.')}${campo('Cartório e registro (%)', inputPct('registro', p.registro), 'Pela tabela do estado. Em geral, de 0,5% a 1,5%.')}</div>
    <div class="linha2">${campo('Advogado e desocupação (R$)', inputValor('juridico', p.juridico))}${campo('Dívidas que ficam com você (R$)', inputValor('dividas', p.dividas), 'IPTU e condomínio atrasados.')}</div>
    <h3 class="folha-sub">Obra e tempo</h3>
    <div class="linha2">${campo('Obra (R$)', inputValor('reforma', p.reforma))}${campo('Meses até vender', inputNum('meses', p.meses, 'min="0" max="120"'))}</div>
    <div class="linha2">${campo('Condomínio (R$ por mês)', inputValor('cond', p.cond))}${campo('IPTU (R$ por mês)', inputValor('iptu', p.iptu))}</div>
    ${campo('Luz, água e outras contas (R$ por mês)', inputValor('outrosMes', p.outrosMes))}
    <h3 class="folha-sub">Venda</h3>
    ${campo('Valor de venda esperado (R$)', inputValor('venda', p.venda), 'Use o preço de imóveis parecidos já vendidos, não o dos anúncios.')}
    <div class="linha2">${campo('Corretagem (%)', inputPct('corretagem', p.corretagem), 'O costume é de 6% a 8%.')}${campo('Imposto sobre o lucro (%)', inputPct('imposto', p.imposto), 'Pessoa física: 15%. Se for isento, zero.')}</div>`;
const lerContas = fd => ({ compra: valorOu0(fd.get('compra')), venda: valorOu0(fd.get('venda')), reforma: valorOu0(fd.get('reforma')), meses: Math.min(120, Math.max(0, parseInt(fd.get('meses'), 10) || 0)), cond: valorOu0(fd.get('cond')), iptu: valorOu0(fd.get('iptu')), outrosMes: valorOu0(fd.get('outrosMes')),
  leiloeiro: lerPct(fd.get('leiloeiro'), 0, 30), itbi: lerPct(fd.get('itbi'), 0, 30), registro: lerPct(fd.get('registro'), 0, 30), juridico: valorOu0(fd.get('juridico')), dividas: valorOu0(fd.get('dividas')), corretagem: lerPct(fd.get('corretagem'), 0, 30), imposto: lerPct(fd.get('imposto'), 0, 50) });
function formContas(id) {
  const c = casaPor(id); if (!c) return;
  folha('As contas da casa', camposContas(c.p, ehLeilao(c.origem)), { cls: 'larga', enviar: fd => { mudar(() => { c.p = lerContas(fd); }, 'Contas atualizadas'); } });
}
function formPadroes() {
  const cv = cfg();
  folha('Padrões das contas', `<p class="calmo">Valem para a calculadora, para os leilões e para as casas novas. Cada casa guarda as próprias contas.</p>
    <h3 class="folha-sub">Retorno que você quer</h3>${campo('Retorno mínimo sobre o que você põe (%)', inputPct('margem', cv.margem), 'Serve para calcular até quanto pagar.')}
    <h3 class="folha-sub">Cenário pessimista</h3>
    <div class="linha3">${campo('Venda (%)', `<input name="pv" inputmode="text" value="${numPct(cv.cen.pess.venda)}">`)}${campo('Obra (%)', `<input name="pr" inputmode="text" value="${numPct(cv.cen.pess.reforma)}">`)}${campo('Meses a mais', `<input name="pm" inputmode="text" value="${numPct(cv.cen.pess.meses)}">`)}</div>
    <h3 class="folha-sub">Cenário otimista</h3>
    <div class="linha3">${campo('Venda (%)', `<input name="ov" inputmode="text" value="${numPct(cv.cen.otim.venda)}">`)}${campo('Obra (%)', `<input name="or" inputmode="text" value="${numPct(cv.cen.otim.reforma)}">`)}${campo('Meses a menos', `<input name="om" inputmode="text" value="${numPct(cv.cen.otim.meses)}">`)}</div>
    <p class="dica">Use o sinal de menos para diminuir. Ex.: venda −10 quer dizer vender 10% abaixo do esperado.</p>
    <h3 class="folha-sub">Custos de costume</h3>
    <div class="linha2">${campo('Comissão do leiloeiro (%)', inputPct('leiloeiro', cv.leiloeiro))}${campo('ITBI (%)', inputPct('itbi', cv.itbi))}</div>
    <div class="linha2">${campo('Cartório e registro (%)', inputPct('registro', cv.registro))}${campo('Corretagem (%)', inputPct('corretagem', cv.corretagem))}</div>
    <div class="linha2">${campo('Imposto sobre o lucro (%)', inputPct('imposto', cv.imposto))}${campo('Rendimento de uma aplicação (% ao ano)', inputPct('cdi', cv.cdi), 'Perto do CDI. Mede o custo do dinheiro parado.')}</div>`,
  { cls: 'larga', enviar: fd => {
    const d = (k, min, max) => lerPct(String(fd.get(k) || '').replace('−', '-'), min, max);
    mudar(() => { st().cv = { ...cv, margem: d('margem', 0, 500), leiloeiro: d('leiloeiro', 0, 30), itbi: d('itbi', 0, 30), registro: d('registro', 0, 30), corretagem: d('corretagem', 0, 30), imposto: d('imposto', 0, 50), cdi: d('cdi', 0, 100),
      cen: { pess: { venda: d('pv', -90, 100), reforma: d('pr', -90, 500), meses: d('pm', -60, 120) }, otim: { venda: d('ov', -90, 100), reforma: d('or', -90, 500), meses: d('om', -60, 120) } } }; }, 'Padrões guardados');
  } });
}
function formFin() {
  const cv = cfg();
  folha('Simulação do financiamento', `<p class="calmo">Para mostrar ao comprador a parcela que ele pagaria. Em dezembro de 2026, os bancos grandes cobram perto de 11% a 13% ao ano, mais a TR, e financiam até 80% do imóvel.</p>
    <div class="linha3">${campo('Entrada (%)', inputPct('entrada', cv.fin.entrada))}${campo('Juros (% ao ano)', inputPct('juros', cv.fin.juros))}${campo('Prazo (meses)', inputNum('prazo', cv.fin.prazo, 'min="12" max="420"'))}</div>`,
  { enviar: fd => { mudar(() => { st().cv = { ...cv, fin: { entrada: lerPct(fd.get('entrada'), 0, 95), juros: lerPct(fd.get('juros'), 0, 60), prazo: Math.min(420, Math.max(12, parseInt(fd.get('prazo'), 10) || 360)) } }; }, 'Simulação atualizada'); } });
}

/* ---------- leilões ---------- */
const lanceMinimo = l => { const d = proximaData(l); return d && d === l.data2 && n(l.lance2) ? n(l.lance2) : n(l.lance1) || n(l.lance2); };
const itensChk = l => CHK_LOTE.filter(([k]) => k !== 'processo' || l.tipo === 'judicial');
function riscoLote(l) {
  const itens = itensChk(l), riscos = itens.filter(([k]) => l.chk[k] === 'risco').length, faltam = itens.filter(([k]) => !l.chk[k]).length;
  if (riscos) return { texto: plural(riscos, 'ponto de risco', 'pontos de risco'), cls: 'tag-aviso', ic: 'alerta', riscos, faltam };
  if (faltam) return { texto: `${faltam} sem conferir`, cls: '', ic: 'info', riscos, faltam };
  return { texto: 'Tudo conferido', cls: 'tag-ok', ic: 'check', riscos, faltam };
}
const pLote = (l, compra) => { const cv = cfg(); return { compra: n(compra), venda: n(l.venda), reforma: n(l.reforma), meses: n(l.meses) || 8, cond: n(l.mensal), iptu: 0, outrosMes: 0, leiloeiro: l.tipo === 'direta' ? 0 : cv.leiloeiro, itbi: cv.itbi, registro: cv.registro, juridico: n(l.juridico), dividas: n(l.dividas), corretagem: cv.corretagem, imposto: cv.imposto }; };
const naMao = s => [['Lance ou preço', s.compra], ['Comissão do leiloeiro', s.leiloeiro], ['ITBI', s.itbi], ['Cartório e registro', s.registro], ['Advogado, desocupação e dívidas', s.aquisPrev - s.leiloeiro - s.itbi - s.registro]].filter(x => x[1] > 0);
function blocoNaMao(s) {
  const linhas = naMao(s), total = soma(linhas, x => x[1]);
  return bloco('Dinheiro para ter na mão', `<dl class="conta-res">${linhas.map(([a, b]) => linhaConta(a, din0(b))).join('')}${linhaConta('Total para comprar', din0(total), 'forte')}${s.reforma > 0 ? linhaConta('Depois, para a obra', din0(s.reforma)) : ''}</dl>${nota('O lance e a comissão costumam ser pagos em até 24 horas. Confira o prazo no edital.')}`);
}
function viewLeiloes() {
  const s = st(), l = lotePor(ui.vLote);
  if (l) return viewLote(l);
  ui.vLote = null;
  const seg = ['lista', 'fim', 'guia'].includes(ui.vLeilao) ? ui.vLeilao : 'lista';
  const cab = cabeca('Leilões', 'Os imóveis que você está de olho, com a data, o risco e o lance máximo.') + `<div class="filtros">${segs([['lista', 'Acompanhando'], ['fim', 'Encerrados'], ['guia', 'Guia do leilão']], seg, 'v-leilao-seg', 'Mostrar')}</div>`;
  if (seg === 'guia') return cab + guia();
  const abertos = s.leiloes.filter(x => ['analisando', 'lance'].includes(x.status)).sort((a, b) => (proximaData(a) || '9').localeCompare(proximaData(b) || '9'));
  const fim = s.leiloes.filter(x => !['analisando', 'lance'].includes(x.status));
  if (seg === 'fim') return cab + (fim.length ? bloco('Encerrados', `<ul class="lista">${fim.map(itemLote).join('')}</ul>`, `<span class="conta-n neutra">${fim.length}</span>`) : A.vazioBox('Nada encerrado ainda', 'Os leilões que você arrematou, perdeu ou desistiu ficam guardados aqui.'));
  if (!abertos.length) return cab + `<section class="passo"><span class="passo-ic">${ic('alvo')}</span><h2>Guarde os leilões que você está de olho</h2><p>Para cada imóvel, o painel calcula até quanto dar de lance, quanto dinheiro você precisa ter no dia e mostra o que falta conferir no edital.</p><div class="botoes"><button class="btn" type="button" data-a="v-novo-lote">${ic('mais')}Acompanhar um leilão</button><button class="btn btn-sec" type="button" data-a="v-leilao-seg" data-seg="guia">${ic('info')}Ler o guia do leilão</button></div></section>`;
  return cab + bloco('Acompanhando', `<ul class="lista">${abertos.map(itemLote).join('')}</ul>`, `<span class="conta-n neutra">${abertos.length}</span>`);
}
function viewLote(l) {
  const cv = cfg(), minimo = lanceMinimo(l), d = proximaData(l), rs = riscoLote(l), base = n(l.lanceMax) || minimo, p = pLote(l, base), cen = cenarios(p);
  const sugerido = compraMaxima(pLote(l, 0), cv.margem / 100), fechado = !['analisando', 'lance'].includes(l.status);
  const cab = `<header class="cabeca cabeca-det"><div class="cabeca-txt"><button class="voltar" type="button" data-a="v-voltar">${ic('esq')}Leilões</button><h1 tabindex="-1">${esc(l.nome)}</h1><p class="sub">${[esc(l.cidade), TIPOS_LOTE[l.tipo], esc(l.leiloeiro || '')].filter(Boolean).join(' · ')}</p></div><button class="btn-mini" type="button" data-a="v-editar-lote" data-id="${l.id}">${ic('lapis')}Editar</button></header>`;
  const status = `<div class="chips" role="group" aria-label="Situação">${Object.entries(ST_LOTE).filter(([k]) => k !== 'arrematei' || l.status === 'arrematei').map(([k, nome]) => `<button type="button" class="chip-b" aria-pressed="${l.status === k}" data-a="v-lote-status" data-id="${l.id}" data-v="${k}">${nome}</button>`).join('')}</div>`;
  const painel = `<section class="painel-mes" aria-label="Números do leilão">
    <div class="pm-heroi"><p class="rot">${n(l.lanceMax) ? 'Seu lance máximo' : `Lance máximo para ${numPct(cv.margem)}% de retorno`}</p><p class="heroi-num">${n(l.lanceMax) ? din0(l.lanceMax) : sugerido ? din0(sugerido) : 'R$ —'}</p>
      <p class="pm-sub">${n(l.lanceMax) ? (sugerido ? `A conta indica até ${din0(sugerido)} para ${numPct(cv.margem)}% de retorno` : 'Preencha o valor de venda para a conta sugerir um limite') : sugerido ? 'Decida o seu limite antes do leilão e não passe dele' : n(l.venda) ? 'Com esses números, a conta não fecha em nenhum lance' : 'Preencha o valor de venda esperado para calcular'}</p>
      ${!fechado && sugerido && n(l.lanceMax) !== sugerido ? `<button type="button" class="btn-mini" data-a="v-lote-max" data-id="${l.id}" data-v="${sugerido}">${ic('alvo')}Usar ${din0(sugerido)} como meu limite</button>` : ''}</div>
    <div class="pm-kpis">
      <div class="kpi"><p class="rot">Lance mínimo</p><p class="kpi-v">${minimo ? din0(minimo) : '—'}</p><p class="kpi-s">${minimo && n(l.avaliacao) ? `${pc(minimo / n(l.avaliacao))} da avaliação` : 'sem avaliação anotada'}</p></div>
      <div class="kpi"><p class="rot">Abaixo do valor de venda</p><p class="kpi-v">${minimo && n(l.venda) ? pc(1 - minimo / n(l.venda)) : '—'}</p><p class="kpi-s">${n(l.venda) ? `venda esperada de ${din0(l.venda)}` : 'sem valor de venda'}</p></div>
      <div class="kpi"><p class="rot">Próxima data</p><p class="kpi-v">${d ? rotData(d) : '—'}</p><p class="kpi-s">${d ? emDias(d) : 'sem data anotada'}</p></div>
    </div></section>`;
  const fatos = bloco('O imóvel e as datas', `<dl class="fatos">${fato('Endereço', esc(l.endereco))}${fato('Avaliação', n(l.avaliacao) ? din0(l.avaliacao) : '')}${fato(l.tipo === 'direta' ? 'Prazo da proposta' : '1ª data', l.data1 ? `${rotDataBR(l.data1)}${n(l.lance1) ? ` · mínimo de ${din0(l.lance1)}` : ''}` : '')}${fato('2ª data', l.data2 ? `${rotDataBR(l.data2)}${n(l.lance2) ? ` · mínimo de ${din0(l.lance2)}` : ''}` : '')}${fato('Ocupação', { sim: 'Ocupado', nao: 'Vazio' }[l.ocupado] || 'Não sei ainda')}${fato('Lance dado', n(l.lanceDado) ? din0(l.lanceDado) : '')}</dl>
    ${l.obs ? `<div class="det-obs"><p class="rot">Observações</p><p>${esc(l.obs).replace(/\n/g, '<br>')}</p></div>` : ''}
    ${site(l.link) ? `<div class="botoes"><a class="btn btn-sec" href="${esc(site(l.link))}" target="_blank" rel="noopener">${ic('link')}Abrir o edital</a></div>` : ''}`);
  const chk = bloco('Antes do lance', `<ul class="chk3">${itensChk(l).map(([k, t, dica]) => `<li><div class="chk3-txt"><b>${t}</b><span>${dica}</span></div><div class="chk3-b" role="group" aria-label="${esc(t)}">
      <button type="button" aria-pressed="${l.chk[k] === 'ok'}" data-a="v-lote-chk" data-id="${l.id}" data-k="${k}" data-v="ok">${ic('check')}Ok</button><button type="button" class="risco" aria-pressed="${l.chk[k] === 'risco'}" data-a="v-lote-chk" data-id="${l.id}" data-k="${k}" data-v="risco">${ic('alerta')}Risco</button></div></li>`).join('')}</ul>
    ${nota(rs.riscos ? `Você marcou ${rs.texto}. Ponha o custo de cada um na conta antes de decidir o lance.` : rs.faltam ? `Faltam ${rs.faltam} conferências. Cada uma que fica para depois vira surpresa.` : 'Tudo conferido. Mesmo assim, guarde uma reserva para o que não dá para ver sem entrar no imóvel.', rs.riscos ? 'alerta' : 'info')}`, tag(rs.texto, rs.cls, rs.ic));
  const conta = n(l.venda) > 0 && base > 0 ? bloco(`A conta ${n(l.lanceMax) ? 'no seu lance máximo' : 'no lance mínimo'}`, tabelaCenarios(cen), linkAcao('Ajustar', 'v-editar-lote', `data-id="${l.id}"`)) + `<div class="duas">${blocoNaMao(cen.real)}${chk}</div>`
    : bloco('A conta do lance', `<p class="calmo">Preencha o lance mínimo, o valor de venda esperado e o custo da obra. O painel mostra o lucro em três cenários e o dinheiro que você precisa ter no dia.</p><div class="botoes"><button class="btn btn-sec" type="button" data-a="v-editar-lote" data-id="${l.id}">${ic('lapis')}Preencher os números</button></div>`) + chk;
  const casa = l.casa && casaPor(l.casa);
  const fim = l.status === 'arrematei' ? (casa ? `<div class="botoes"><button class="btn" type="button" data-a="v-abrir-casa" data-id="${casa.id}">${ic('casa')}Abrir a casa arrematada</button></div>` : '')
    : `<div class="botoes"><button class="btn" type="button" data-a="v-arrematei" data-id="${l.id}">${ic('check')}Arrematei este imóvel</button></div>`;
  return cab + status + painel + fatos + conta + fim + `<p class="rodape-app">${AVISO_LEGAL}</p>`;
}
function formLote(id, pre = {}) {
  const l = id ? lotePor(id) : null, v = l || { nome: '', cidade: '', endereco: '', link: '', leiloeiro: '', tipo: 'judicial', avaliacao: 0, lance1: 0, data1: '', lance2: 0, data2: '', venda: 0, reforma: 0, meses: 8, mensal: 0, dividas: 0, juridico: 0, ocupado: '', lanceMax: 0, lanceDado: 0, obs: '', ...pre };
  folha(l ? 'Editar leilão' : 'Acompanhar um leilão', `
    ${campo('Apelido do imóvel', `<input name="nome" maxlength="60" required placeholder="Ex.: Casa do bairro Jardim" value="${esc(v.nome)}" ${l ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Cidade', `<input name="cidade" maxlength="60" value="${esc(v.cidade)}">`)}${campo('Leiloeiro ou banco', `<input name="leiloeiro" maxlength="60" value="${esc(v.leiloeiro)}">`)}</div>
    ${campo('Endereço', `<input name="endereco" maxlength="120" value="${esc(v.endereco)}">`)}
    <fieldset class="campo"><legend>Tipo</legend><div class="chips">${radios('tipo', Object.entries(TIPOS_LOTE), v.tipo, 'chip')}</div></fieldset>
    ${campo('Link do edital ou do anúncio', `<input name="link" type="url" inputmode="url" maxlength="300" placeholder="https://" value="${esc(v.link)}">`)}
    <h3 class="folha-sub">Datas e lances</h3>
    <div class="linha2">${campo('1ª data', `<input name="data1" type="date" value="${esc(v.data1)}">`)}${campo('Lance mínimo da 1ª (R$)', inputValor('lance1', v.lance1))}</div>
    <div class="linha2">${campo('2ª data', `<input name="data2" type="date" value="${esc(v.data2)}">`)}${campo('Lance mínimo da 2ª (R$)', inputValor('lance2', v.lance2))}</div>
    <div class="linha2">${campo('Avaliação (R$)', inputValor('avaliacao', v.avaliacao))}${campo('Meu lance máximo (R$)', inputValor('lanceMax', v.lanceMax), 'Decida antes e não passe dele.')}</div>
    <h3 class="folha-sub">Para a conta</h3>
    <div class="linha2">${campo('Valor de venda esperado (R$)', inputValor('venda', v.venda))}${campo('Obra, por alto (R$)', inputValor('reforma', v.reforma))}</div>
    <div class="linha2">${campo('Meses até vender', inputNum('meses', v.meses, 'min="0" max="120"'))}${campo('Contas por mês (R$)', inputValor('mensal', v.mensal), 'condomínio, IPTU, luz')}</div>
    <div class="linha2">${campo('Dívidas que ficam com você (R$)', inputValor('dividas', v.dividas))}${campo('Advogado e desocupação (R$)', inputValor('juridico', v.juridico))}</div>
    <fieldset class="campo"><legend>O imóvel está ocupado?</legend><div class="chips">${radios('ocupado', [['', 'Não sei ainda'], ['sim', 'Ocupado'], ['nao', 'Vazio']], v.ocupado, 'chip')}</div></fieldset>
    ${campo('Observações', `<textarea name="obs" rows="2" maxlength="600">${esc(v.obs)}</textarea>`)}`,
  { cls: 'larga', rodape: peV(l ? l.id : '', 'v-excluir-lote'), enviar: fd => {
    const nome = txt(fd, 'nome', 60), link = txt(fd, 'link', 300), data1 = fd.get('data1') || '', data2 = fd.get('data2') || '';
    if (!nome) { erro('Dê um apelido ao imóvel.'); return false; }
    if ((data1 && !ehData(data1)) || (data2 && !ehData(data2))) { erro('Confira as datas.'); return false; }
    if (data1 && data2 && data2 < data1) { erro('A 2ª data precisa ser depois da 1ª.'); return false; }
    if (link && !/^https?:\/\//i.test(link)) { erro('O link precisa começar com https://'); return false; }
    const dados = { nome, cidade: txt(fd, 'cidade', 60), endereco: txt(fd, 'endereco', 120), leiloeiro: txt(fd, 'leiloeiro', 60), link, tipo: TIPOS_LOTE[fd.get('tipo')] ? fd.get('tipo') : 'judicial', data1, data2, lance1: valorOu0(fd.get('lance1')), lance2: valorOu0(fd.get('lance2')), avaliacao: valorOu0(fd.get('avaliacao')), lanceMax: valorOu0(fd.get('lanceMax')),
      venda: valorOu0(fd.get('venda')), reforma: valorOu0(fd.get('reforma')), meses: Math.min(120, Math.max(0, parseInt(fd.get('meses'), 10) || 0)), mensal: valorOu0(fd.get('mensal')), dividas: valorOu0(fd.get('dividas')), juridico: valorOu0(fd.get('juridico')), ocupado: ['sim', 'nao'].includes(fd.get('ocupado')) ? fd.get('ocupado') : '', obs: txt(fd, 'obs', 600) };
    if (l) { mudar(() => { Object.assign(l, dados); }, 'Leilão atualizado'); return; }
    const novo = { id: uid(), status: 'analisando', lanceDado: 0, chk: {}, casa: '', criada: hoje(), ...dados };
    mudar(() => { st().leiloes.push(novo); }, 'Leilão guardado', false);
    A.irPara('v-leiloes', { vLote: novo.id, vLeilao: 'lista' });
  } });
}
function formArrematei(id) {
  const l = lotePor(id); if (!l) return;
  folha('Arrematei este imóvel', `<p class="calmo">O painel cria a casa com os números deste leilão e já traz o passo a passo do que fazer agora.</p>
    <div class="linha2">${campo('Valor do lance (R$)', inputValor('lance', n(l.lanceDado) || n(l.lanceMax) || lanceMinimo(l), 'autofocus'))}${campo('Data do leilão', `<input name="data" type="date" required value="${esc(proximaData(l) && proximaData(l) <= hoje() ? proximaData(l) : hoje())}">`)}</div>`,
  { botao: 'Criar a casa', enviar: fd => {
    const lance = valorOu0(fd.get('lance')), data = fd.get('data');
    if (!lance) { erro('Escreva o valor do lance.'); return false; }
    if (!ehData(data)) { erro('Escolha a data.'); return false; }
    const origem = l.tipo === 'direta' ? 'direta' : l.tipo, p = pLote(l, lance);
    const nova = casaNova({ nome: l.nome, cidade: l.cidade, endereco: l.endereco, link: l.link, obs: l.obs, origem, etapa: 'compra', dataCompra: data, p });
    nova.tarefas = roteiroDe(origem); nova.posse.ocupado = l.ocupado || '';
    mudar(() => { st().casas.push(nova); l.status = 'arrematei'; l.lanceDado = lance; l.casa = nova.id; }, 'Casa criada. Parabéns pelo arremate!', false);
    ui.vLote = null; A.irPara('v-casas', { vCasa: nova.id, vSub: 'papeis' });
  } });
}

/* ---------- guia do leilão ---------- */
const GUIA = [
  ['Leilão judicial e leilão de banco: qual a diferença', ['<b>Judicial:</b> o imóvel vai a leilão dentro de um processo, para pagar uma dívida do dono. Quem manda é o juiz e as regras estão no edital.', 'Na 1ª data, o lance mínimo é o valor da avaliação. Na 2ª, aceita menos, mas não um preço muito baixo: o piso é o que o edital fixar ou, se ele não disser nada, metade da avaliação.', '<b>De banco (extrajudicial):</b> o banco retoma o imóvel de quem não pagou o financiamento e vende. No 1º leilão, o mínimo é o valor do imóvel. No 2º, é o valor da dívida mais as despesas; se ninguém cobrir, o banco pode aceitar a partir de metade da avaliação.', 'No leilão de banco, o antigo dono ainda pode ficar com o imóvel pagando a dívida até a data do 2º leilão.']],
  ['Quanto custa além do lance', ['<b>Comissão do leiloeiro:</b> 5% do lance, paga por fora, por quem arremata.', '<b>ITBI:</b> de 2% a 3% conforme a cidade, calculado sobre o valor do arremate.', '<b>Cartório e registro:</b> seguem a tabela de cada estado. Em imóveis de valor médio, ficam entre 0,5% e 1,5%. No leilão judicial, a carta de arrematação é o título: não precisa de escritura.', '<b>Advogado, desocupação e dívidas:</b> dependem do caso. Ponha na conta antes do lance, não depois.']],
  ['Como se paga', ['<b>Judicial:</b> o pagamento é à vista, no prazo do edital, que costuma ser de 24 horas.', 'Dá para propor parcelamento por escrito antes do leilão: pelo menos 25% à vista e o resto em até 30 meses, corrigido, com o próprio imóvel de garantia. Uma proposta à vista sempre ganha da parcelada.', 'Banco não costuma financiar imóvel de leilão judicial.', '<b>Caixa:</b> financiamento e FGTS só valem nos imóveis em que o anúncio diz que aceita, e o crédito precisa estar aprovado antes. O FGTS segue as regras de moradia própria.']],
  ['Dívidas de IPTU e de condomínio', ['<b>IPTU no leilão judicial:</b> a dívida anterior ao leilão sai do dinheiro pago no arremate. Em 2024, o STJ decidiu que o edital não pode passar essa dívida para quem arremata (Tema 1134). Vale para editais publicados depois do julgamento.', '<b>Condomínio:</b> a dívida acompanha o imóvel. Se o edital informou o débito, ou se você sabia dele, a conta é sua.', '<b>Leilão de banco:</b> vale o que o edital diz. Na Caixa, no 1º e no 2º leilão as dívidas ficam com o comprador. Nas outras modalidades, leia o anúncio: o padrão atual é o comprador pagar o condomínio até 10% da avaliação e os impostos.', 'Peça a certidão de IPTU na prefeitura e o valor do condomínio na administradora antes do lance.']],
  ['Imóvel ocupado', ['Quem arremata recebe o direito ao imóvel, não as chaves. Tirar o morador é por conta de quem comprou.', '<b>Leilão de banco:</b> a lei dá ao comprador uma ordem para desocupar em 60 dias. <b>Judicial:</b> a ordem de posse sai no próprio processo, depois da carta de arrematação.', 'Na prática, escritórios falam em 3 a 6 meses no leilão de banco e de 4 a 12 meses no judicial. Com resistência, pode passar de um ano.', 'Um acordo de saída, com ajuda para a mudança, costuma ser mais rápido e mais barato. Na casa, a parte Posse faz essa conta.']],
  ['As modalidades da Caixa', ['<b>Leilão (1º e 2º):</b> imóveis retomados, com leiloeiro e comissão de 5%. Raramente aceita financiamento.', '<b>Licitação Aberta:</b> disputa pela internet, no site do leiloeiro. Leva o maior lance, com 5% de comissão.', '<b>Venda Online:</b> disputa no site da Caixa, com cronômetro.', '<b>Compra Direta:</b> leva a primeira proposta válida igual ou acima do mínimo.', 'Em todas, a desocupação costuma ser por conta do comprador. Confira no anúncio de cada imóvel.']],
  ['O imposto quando você vende', ['Pessoa física paga 15% sobre o lucro da venda (ganho de até R$ 5 milhões). O lucro é a venda, menos a corretagem, menos o custo do imóvel.', 'Entram no custo: o preço pago, o ITBI, o cartório e as obras, com nota ou recibo. Sem comprovante, não entra.', 'O imposto é pago até o último dia útil do mês seguinte ao do recebimento, pelo programa de ganhos de capital da Receita (GCAP).', '<b>Isenções mais comuns:</b> venda do único imóvel por até R$ 440 mil, ou usar o dinheiro para comprar outro imóvel residencial em até 180 dias. Cada uma só vale uma vez a cada 5 anos.']],
  ['Se você compra e vende com frequência', ['A Receita pode tratar como empresa a pessoa que compra e vende imóveis com frequência para lucrar. Não existe um número fixo: é caso a caso, e a cobrança pode voltar no tempo, com multa.', 'Com a reforma tributária, quem vende mais de 3 imóveis num ano pode passar a pagar os novos impostos sobre a venda (IBS e CBS). As fontes indicam efeito a partir de 2027.', 'Se o plano é fazer várias operações por ano, converse com um contador sobre abrir uma empresa antes de começar.']],
];
function guia() {
  return bloco('Guia do leilão', GUIA.map(([t, ps], i) => `<details class="guia" data-k="g${i}"><summary>${t}</summary>${ps.map(x => `<p>${x}</p>`).join('')}</details>`).join('') + nota(`Conferido em dezembro de 2026. ${AVISO_LEGAL}`, 'alerta'))
    + `<div class="botoes"><button class="btn btn-sec" type="button" data-a="v-novo-lote">${ic('mais')}Acompanhar um leilão</button><button class="btn btn-sec" type="button" data-a="ir" data-aba="v-calc">${ic('notas')}Calcular um lance</button></div>`;
}

/* ---------- calculadora ---------- */
const CALC0 = () => { const cv = cfg(); return { tipo: 'leilao', compra: 0, venda: 0, reforma: 0, meses: 8, cond: 0, iptu: 0, outrosMes: 0, leiloeiro: cv.leiloeiro, itbi: cv.itbi, registro: cv.registro, juridico: 0, dividas: 0, corretagem: cv.corretagem, imposto: cv.imposto }; };
const calcP = () => (ui.vCalc ||= CALC0());
function resultadoCalc() {
  const p = calcP(), cv = cfg();
  if (!(n(p.venda) > 0)) return `<div class="vazio"><p class="vazio-t">Escreva o valor de venda esperado</p><p>Com ele, a calculadora mostra até quanto pagar. Com o preço de compra, mostra o lucro em três cenários.</p></div>`;
  const maximo = blocoMaximo(p, p.tipo === 'leilao' ? 'Até quanto dar de lance' : 'Até quanto pagar');
  if (!(n(p.compra) > 0)) return maximo;
  const cen = cenarios(p), s = cen.real;
  return `<section class="painel-mes" aria-label="Resultado da conta"><div class="pm-heroi"><p class="rot">Lucro no cenário realista</p><p class="heroi-num ${s.lucro < 0 ? 'negativo' : ''}">${din0(s.lucro)}</p><p class="pm-sub">Retorno de ${pc(s.roi, 1)} sobre ${din0(s.investido)}${s.meses > 0 ? `, ou ${pc(s.roiMes, 1)} ao mês` : ''}</p></div>
    <div class="pm-kpis"><div class="kpi"><p class="rot">No pessimista</p><p class="kpi-v ${cen.pess.lucro < 0 ? 'negativo' : ''}">${din0(cen.pess.lucro)}</p><p class="kpi-s">retorno de ${pc(cen.pess.roi, 1)}</p></div>
      <div class="kpi"><p class="rot">No otimista</p><p class="kpi-v">${din0(cen.otim.lucro)}</p><p class="kpi-s">retorno de ${pc(cen.otim.roi, 1)}</p></div>
      <div class="kpi"><p class="rot">Numa aplicação</p><p class="kpi-v">${din0(rendeCDI(s.investido, s.meses))}</p><p class="kpi-s">o mesmo dinheiro, a ${numPct(cv.cdi)}% ao ano</p></div></div></section>`
    + bloco('Três cenários', tabelaCenarios(cen)) + `<div class="duas">${maximo}${blocoNaMao(s)}</div>`
    + `<div class="botoes"><button class="btn" type="button" data-a="v-calc-casa">${ic('casa')}Guardar como casa</button><button class="btn btn-sec" type="button" data-a="v-calc-lote">${ic('alvo')}Guardar como leilão</button><button class="btn btn-sec" type="button" data-a="v-calc-limpar">Limpar</button></div>`;
}
function viewCalc() {
  const p = calcP();
  return cabeca('Calculadora', 'A conta do lucro antes de comprar, em três cenários.')
    + `<form class="bloco calc" data-vform="calc" autocomplete="off" novalidate>
      <div class="opcs" role="radiogroup" aria-label="Tipo de compra">${radios('tipo', [['leilao', 'Leilão'], ['comum', 'Compra comum']], p.tipo, 'opc-seg')}</div>
      <div class="calc-grade">${campo(p.tipo === 'leilao' ? 'Lance (R$)' : 'Preço de compra (R$)', inputValor('compra', p.compra))}${campo('Venda esperada (R$)', inputValor('venda', p.venda))}${campo('Obra (R$)', inputValor('reforma', p.reforma))}${campo('Meses até vender', inputNum('meses', p.meses, 'min="0" max="120"'))}</div>
      <details class="calc-mais" data-k="calc-mais" ${ui.vCalcMais ? 'open' : ''}><summary>Mais custos e porcentagens</summary>
        <div class="calc-grade">${campo('Condomínio por mês (R$)', inputValor('cond', p.cond))}${campo('IPTU e contas por mês (R$)', inputValor('outrosMes', p.outrosMes))}${campo('Dívidas que ficam com você (R$)', inputValor('dividas', p.dividas))}${campo('Advogado e desocupação (R$)', inputValor('juridico', p.juridico))}
        ${campo('Comissão do leiloeiro (%)', inputPct('leiloeiro', p.leiloeiro))}${campo('ITBI (%)', inputPct('itbi', p.itbi))}${campo('Cartório e registro (%)', inputPct('registro', p.registro))}${campo('Corretagem (%)', inputPct('corretagem', p.corretagem))}${campo('Imposto sobre o lucro (%)', inputPct('imposto', p.imposto))}</div></details>
    </form><div id="v-calc-res" aria-live="polite">${resultadoCalc()}</div><p class="rodape-app">${AVISO_LEGAL}</p>`;
}
function lerCalc(f) {
  const fd = new FormData(f), antes = calcP(), tipo = fd.get('tipo') === 'comum' ? 'comum' : 'leilao';
  ui.vCalc = { tipo, ...lerContas(fd) };
  ui.vCalcMais = !!$('.calc-mais', f)?.open;
  if (tipo !== antes.tipo) { ui.vCalc.leiloeiro = tipo === 'leilao' ? cfg().leiloeiro : 0; return true; }
  return false;
}

/* ---------- financeiro ---------- */
function viewFinanceiro() {
  const s = st(), ano = hoje().slice(0, 4);
  const cab = cabeca('Financeiro', 'O dinheiro que está nas casas e o lucro de cada venda.');
  if (!s.casas.length) return cab + primeiroPasso();
  const andamento = s.casas.filter(c => !['analise', 'vendida'].includes(c.etapa)), vendidas = s.casas.filter(c => c.etapa === 'vendida').sort((a, b) => String(b.vendido?.data || '').localeCompare(String(a.vendido?.data || '')));
  const doAno = vendidas.filter(c => String(c.vendido?.data || '').startsWith(ano)), fs = doAno.map(fechamento), lucroAno = soma(fs, f => f.lucro), invAno = soma(fs, f => f.r.investido);
  const prevs = andamento.map(c => ({ c, r: realDe(c), s: previsao(c).cen.real }));
  const painel = `<section class="painel-mes" aria-label="Resumo financeiro"><div class="pm-heroi"><p class="rot">Lucro das vendas de ${ano}</p><p class="heroi-num ${lucroAno < 0 ? 'negativo' : ''}">${din0(lucroAno)}</p><p class="pm-sub">${doAno.length ? `${plural(doAno.length, 'casa vendida', 'casas vendidas')}, retorno de ${pc(invAno > 0 ? lucroAno / invAno : 0, 1)} sobre ${din0(invAno)}` : 'Nenhuma venda registrada neste ano'}</p></div>
    <div class="pm-kpis"><div class="kpi"><p class="rot">Investido agora</p><p class="kpi-v">${din0(soma(prevs, x => x.r.investido))}</p><p class="kpi-s">${plural(andamento.length, 'casa', 'casas')} em andamento</p></div>
      <div class="kpi"><p class="rot">Falta investir</p><p class="kpi-v">${din0(soma(prevs, x => Math.max(0, x.s.investido - x.r.investido)))}</p><p class="kpi-s">até vender, pelas contas</p></div>
      <div class="kpi"><p class="rot">Lucro previsto</p><p class="kpi-v">${din0(soma(prevs, x => x.s.lucro))}</p><p class="kpi-s">das casas em andamento</p></div></div></section>`;
  const nomeCasa = c => `<button type="button" class="link" data-a="v-abrir-casa" data-id="${c.id}">${esc(c.nome)}</button>`;
  const tabAnd = prevs.length ? `<div class="tabela-rolo"><table class="tabela empilha um"><thead><tr><th>Casa</th><th>Etapa</th><th>Investido</th><th>Venda esperada</th><th>Lucro previsto</th><th>Retorno</th></tr></thead><tbody>
      ${prevs.map(({ c, r, s: x }) => `<tr><th scope="row">${nomeCasa(c)}</th>${td('Etapa', etapaNome(c.etapa))}${td('Investido', din0(r.investido))}${td('Venda esperada', din0(x.venda))}${td('Lucro previsto', din0(x.lucro), x.lucro < 0 ? 'negativo' : '')}${td('Retorno', pc(x.roi, 1))}</tr>`).join('')}</tbody></table></div>` : `<p class="calmo">Nenhuma casa comprada em andamento.</p>`;
  const tabVend = vendidas.length ? `<div class="tabela-rolo"><table class="tabela empilha um"><thead><tr><th>Casa</th><th>Vendida em</th><th>Venda</th><th>Investido</th><th>Imposto</th><th>Lucro</th><th>Retorno</th></tr></thead><tbody>
      ${vendidas.map(c => { const f = fechamento(c); return `<tr><th scope="row">${nomeCasa(c)}</th>${td('Vendida em', f.v.data ? rotDataBR(f.v.data) : '')}${td('Venda', din0(f.v.valor))}${td('Investido', din0(f.r.investido))}${td('Imposto', `${din0(f.imposto)}${f.pago ? '' : f.devido > 0 ? ' (a pagar)' : ''}`)}${td('Lucro', din0(f.lucro), f.lucro < 0 ? 'negativo' : '')}${td('Retorno', pc(f.roi, 1))}</tr>`; }).join('')}</tbody></table></div>` : `<p class="calmo">As casas vendidas aparecem aqui com a conta final.</p>`;
  const maior = Math.max(1, ...prevs.map(x => x.r.investido));
  const onde = prevs.length ? `<ul class="rank" aria-label="Investido por casa">${prevs.slice().sort((a, b) => b.r.investido - a.r.investido).map(({ c, r }) => `<li><span class="rank-n">${ic('casa')}${esc(c.nome)}</span><span class="rank-b"><i style="width:${(r.investido / maior * 100).toFixed(1)}%"></i></span><span class="rank-v">${din0(r.investido)}</span></li>`).join('')}</ul>` : '';
  return cab + painel + bloco('Casas em andamento', onde + tabAnd) + bloco('Casas vendidas', tabVend) + blocoPadroes() + `<p class="rodape-app">${AVISO_LEGAL}</p>`;
}
function blocoPadroes() {
  const cv = cfg();
  return bloco('Padrões das contas de compra e venda', `<p class="calmo">Retorno mínimo de ${numPct(cv.margem)}% · leiloeiro ${numPct(cv.leiloeiro)}% · ITBI ${numPct(cv.itbi)}% · cartório ${numPct(cv.registro)}% · corretagem ${numPct(cv.corretagem)}% · imposto ${numPct(cv.imposto)}% · aplicação a ${numPct(cv.cdi)}% ao ano.</p>`, linkAcao('Mudar', 'v-cenarios'));
}

/* ---------- ações ---------- */
const idDe = b => b?.dataset?.id || '';
const casaDe = b => casaPor(b?.dataset?.casa || idDe(b) || ui.vCasa);
const topo = () => { window.scrollTo(0, 0); $('#v h1')?.focus({ preventScroll: true }); };
const tirar = (c, lista, id, titulo, msg) => { const x = c?.[lista].find(y => y.id === id); if (x) excluirCom(titulo, esc(x.nome || x.titulo || x.desc || ''), () => { c[lista] = c[lista].filter(y => y.id !== id); }, msg); };
const ACOES = {
  'v-nova-casa': () => formCasa(),
  'v-editar-casa': b => formCasa(idDe(b)),
  'v-excluir-casa': b => { const c = casaPor(idDe(b)); if (c) excluirCom(`Excluir ${esc(c.nome)}?`, 'Os custos, a obra, as propostas e as tarefas desta casa vão junto.', () => { st().casas = st().casas.filter(x => x.id !== c.id); for (const l of st().leiloes) if (l.casa === c.id) l.casa = ''; ui.vCasa = null; }, 'Casa excluída'); },
  'v-abrir-casa': b => { fechar(); A.irPara('v-casas', { vCasa: idDe(b), vSub: b.dataset.sub || 'resumo' }); topo(); },
  'v-voltar': () => { ui.vCasa = null; ui.vLote = null; A.render(); topo(); },
  'v-sub': b => { ui.vSub = b.dataset.sub; A.render(); if (!b.closest('.seg')) topo(); },
  'v-filtro': b => { ui.vFiltro = b.dataset.etapa || ''; if (ui.aba === 'v-casas') A.render(); else A.irPara('v-casas'); },
  'v-etapa': b => {
    const c = casaPor(idDe(b)), k = b.dataset.etapa; if (!c || c.etapa === k) return;
    if (k === 'vendida') { formVenda(c.id); return; }
    mudar(() => { const antes = c.etapa; c.etapa = k; if (antes === 'analise') { if (!c.dataCompra) c.dataCompra = hoje(); if (!c.tarefas.length) c.tarefas = roteiroDe(c.origem); } }, `Etapa: ${etapaNome(k)}`);
  },
  'v-contas': b => formContas(idDe(b) || ui.vCasa),
  'v-cenarios': formPadroes, 'v-margem': formPadroes,
  'v-relatorio': b => verRelatorio(idDe(b)),
  'v-rel-copiar': b => { const c = casaPor(idDe(b)); if (c) copiar(relatorio(c).texto.replace(/\*/g, ''), 'Resumo copiado'); },
  'v-rel-whats': b => { const c = casaPor(idDe(b)); if (c) window.open(linkWhats('', relatorio(c).texto), '_blank', 'noopener'); },
  'v-rel-imprimir': b => { const c = casaPor(idDe(b)); if (c) A.imprimir(relatorio(c).html); },

  'v-novo-custo': b => { const c = casaDe(b); if (c) formCusto(c.id); },
  'v-editar-custo': b => formCusto(b.dataset.casa, idDe(b)),
  'v-excluir-custo': b => tirar(casaPor(b.dataset.casa), 'custos', idDe(b), 'Excluir este custo?', 'Custo excluído'),
  'v-nova-etapa': b => formEtapa(idDe(b) || ui.vCasa),
  'v-editar-etapa': b => formEtapa(b.dataset.casa, idDe(b)),
  'v-excluir-etapa': b => { const c = casaPor(b.dataset.casa), e = c?.etapas.find(y => y.id === idDe(b)); if (e) excluirCom(`Excluir a etapa ${esc(e.nome)}?`, 'Os custos anotados nela continuam na casa, sem etapa.', () => { c.etapas = c.etapas.filter(y => y.id !== e.id); for (const x of c.custos) if (x.etapa === e.id) x.etapa = ''; }, 'Etapa excluída'); },
  'v-etapas-padrao': b => { const c = casaPor(idDe(b)); if (!c || c.etapas.length) return; const cada = Math.round(n(c.p.reforma) / ETAPAS_OBRA.length / 100) * 100; mudar(() => { c.etapas = ETAPAS_OBRA.map(nome => ({ id: uid(), nome, previsto: cada, status: 'afazer', quem: '', fim: '' })); }, cada ? `Etapas criadas, com ${din0(cada)} em cada. Ajuste os valores.` : 'Etapas criadas. Escreva o previsto de cada uma.'); },
  'v-pagar-etapa': b => pagarEtapa(b.dataset.casa, idDe(b)),
  'v-pagar-etapa-ja': b => { const c = casaPor(b.dataset.casa), e = c?.etapas.find(y => y.id === idDe(b)); if (e) formCusto(c.id, '', { cat: 'obra', etapa: e.id, desc: `Adiantamento: ${e.nome}` }); },
  'v-etapa-pronta': b => { const c = casaPor(b.dataset.casa), e = c?.etapas.find(y => y.id === idDe(b)); if (!e) return; mudar(() => { e.status = 'pronta'; }, null); formCusto(c.id, '', { cat: 'obra', etapa: e.id, desc: e.nome, valor: Math.max(0, n(e.previsto) - gastoEtapa(c, e)) }); },
  'v-novo-forn': b => formForn(idDe(b) || ui.vCasa),
  'v-editar-forn': b => formForn(b.dataset.casa, idDe(b)),
  'v-excluir-forn': b => { const c = casaPor(b.dataset.casa), f = c?.forn.find(y => y.id === idDe(b)); if (f) excluirCom(`Excluir ${esc(f.nome)}?`, 'Os preços dele saem da comparação.', () => { c.forn = c.forn.filter(y => y.id !== f.id); for (const i of c.itens) delete i.precos[f.id]; }, 'Profissional excluído'); },
  'v-novo-item': b => formItem(idDe(b) || ui.vCasa),
  'v-editar-item': b => formItem(b.dataset.casa, idDe(b)),
  'v-excluir-item': b => tirar(casaPor(b.dataset.casa), 'itens', idDe(b), 'Excluir este item?', 'Item excluído'),

  'v-ocupado': b => { const c = casaPor(idDe(b)); if (c && c.posse.ocupado !== b.dataset.v) mudar(() => { c.posse.ocupado = b.dataset.v; }, null); },
  'v-ajustar-posse': b => formAjustarPosse(idDe(b)),
  'v-msg-posse': b => { const c = casaPor(idDe(b)), m = MSG_POSSE[b.dataset.k]; if (c && m) folhaTexto(m[0], m[1](c, negociacao(c))); },
  'v-excluir-contato': b => { const c = casaPor(b.dataset.casa); if (c) mudar(() => { c.posse.contatos = c.posse.contatos.filter(x => x.id !== idDe(b)); }, 'Anotação apagada'); },
  'v-vistoria': b => { const c = casaPor(idDe(b)), item = VISTORIA[Number(b.dataset.i)]; if (!c || !item) return; mudar(() => { if (c.posse.vist[item]) delete c.posse.vist[item]; else { c.posse.vist[item] = true; if (!c.posse.vistData) c.posse.vistData = hoje(); } }, null); $(`[data-a="v-vistoria"][data-i="${b.dataset.i}"]`)?.focus({ preventScroll: true }); },
  'v-form-vistoria': b => formVistoria(idDe(b)),
  'v-carta': b => { const c = casaPor(idDe(b)), k = CARTAS[b.dataset.k]; if (c && k) folhaTexto(k[0], k[2](c), { dica: 'Complete os espaços em branco antes de usar. Pode mudar o texto.' }); },
  'v-txt-copiar': b => copiar(b.closest('form').elements.texto.value, 'Texto copiado'),
  'v-txt-whats': b => { const f = b.closest('form'); window.open(linkWhats(f.dataset.fone || '', f.elements.texto.value), '_blank', 'noopener'); },
  'v-txt-imprimir': b => { const f = b.closest('form'); A.imprimir(`<article class="rel carta"><p>${esc(f.elements.texto.value)}</p></article>`); },
  'v-roteiro': b => { const c = casaPor(idDe(b)); if (c && !c.tarefas.length) mudar(() => { c.tarefas = roteiroDe(c.origem); }, 'Passo a passo trazido'); },
  'v-tarefa-feita': b => { const c = casaPor(b.dataset.casa), x = c?.tarefas.find(y => y.id === idDe(b)); if (x) mudar(() => { x.feita = !x.feita; x.feitaEm = x.feita ? hoje() : null; }, null); },
  'v-editar-tarefa': b => formTarefa(b.dataset.casa, idDe(b)),
  'v-excluir-tarefa': b => tirar(casaPor(b.dataset.casa), 'tarefas', idDe(b), 'Excluir esta tarefa?', 'Tarefa excluída'),

  'v-form-saidas': b => formSaidas(idDe(b)),
  'v-form-anuncio': b => formAnuncio(idDe(b)),
  'v-form-fin': formFin,
  'v-ficha': b => { const c = casaPor(idDe(b)); if (c) folhaTexto('Texto do anúncio', textoAnuncio(c)); },
  'v-levar-temporada': b => {
    const c = casaPor(idDe(b)); if (!c) return;
    if (!A.podeNovoImovel()) { A.folhaMais(); return; } // a liberação cobre um número de imóveis
    const id = uid();
    mudar(() => { st().imoveis.push({ id, nome: c.nome, cidade: c.cidade, endereco: c.endereco, capacidade: 0, diaria: n(c.saida.diaria), limpeza: 0, entradaHora: '15:00', saidaHora: '11:00', site: c.anuncio.link || '', calendarios: [] }); c.temporada = id; }, 'A casa entrou na área de Temporada. Troque de área no topo para ver.');
  },
  'v-nova-proposta': b => formProposta(idDe(b) || ui.vCasa),
  'v-editar-proposta': b => formProposta(b.dataset.casa, idDe(b)),
  'v-excluir-proposta': b => tirar(casaPor(b.dataset.casa), 'propostas', idDe(b), 'Excluir esta proposta?', 'Proposta excluída'),
  'v-vender-proposta': b => { const c = casaPor(b.dataset.casa), x = c?.propostas.find(y => y.id === idDe(b)); if (x) formVenda(c.id, { valor: x.valor, proposta: x.id }); },
  'v-registrar-venda': b => formVenda(idDe(b)),
  'v-pagar-imposto': b => { const c = casaPor(idDe(b)); if (!c) return; const f = fechamento(c); formCusto(c.id, '', { cat: 'imposto', desc: 'Imposto sobre o lucro da venda', valor: r2(f.devido) }); },
  'v-novo-socio': b => formSocio(idDe(b) || ui.vCasa),
  'v-editar-socio': b => formSocio(b.dataset.casa, idDe(b)),
  'v-excluir-socio': b => tirar(casaPor(b.dataset.casa), 'socios', idDe(b), 'Excluir este sócio?', 'Sócio excluído'),

  'v-novo-lote': () => formLote(),
  'v-editar-lote': b => formLote(idDe(b)),
  'v-excluir-lote': b => { const l = lotePor(idDe(b)); if (l) excluirCom(`Excluir ${esc(l.nome)}?`, 'O leilão sai da lista. Se ele virou uma casa, a casa continua.', () => { st().leiloes = st().leiloes.filter(x => x.id !== l.id); ui.vLote = null; }, 'Leilão excluído'); },
  'v-ver-lote': b => { fechar(); A.irPara('v-leiloes', { vLote: idDe(b) }); topo(); },
  'v-leilao-seg': b => { ui.vLeilao = b.dataset.seg; ui.vLote = null; A.render(); if (!b.closest('.seg')) topo(); },
  'v-lote-status': b => { const l = lotePor(idDe(b)), k = b.dataset.v; if (l && ST_LOTE[k] && l.status !== k) mudar(() => { l.status = k; }, null); },
  'v-lote-chk': b => { const l = lotePor(idDe(b)), k = b.dataset.k, v = b.dataset.v; if (!l) return; mudar(() => { if (l.chk[k] === v) delete l.chk[k]; else l.chk[k] = v; }, null); $(`[data-a="v-lote-chk"][data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true }); },
  'v-lote-max': b => { const l = lotePor(idDe(b)), v = n(b.dataset.v); if (l && v > 0) mudar(() => { l.lanceMax = v; }, `Lance máximo: ${din0(v)}`); },
  'v-arrematei': b => formArrematei(idDe(b)),

  'v-calc-casa': () => { const p = calcP(); formCasa('', { origem: p.tipo === 'leilao' ? 'judicial' : 'particular', p: { ...p } }); },
  'v-calc-lote': () => { const p = calcP(); formLote('', { lance1: p.compra, venda: p.venda, reforma: p.reforma, meses: p.meses, mensal: n(p.cond) + n(p.iptu) + n(p.outrosMes), dividas: p.dividas, juridico: p.juridico }); },
  'v-calc-limpar': () => { ui.vCalc = null; ui.vCalcMais = false; A.render(); },
};

/* formulários que ficam na tela (fora das folhas) */
function aoEnviar(e) {
  const f = e.target.closest('[data-vform]'); if (!f) return false;
  e.preventDefault();
  const tipo = f.dataset.vform, c = casaPor(f.dataset.id), texto = String(new FormData(f).get(tipo === 'contato' ? 'texto' : 'titulo') || '').trim();
  if (tipo === 'calc' || !c) return true;
  if (!texto) { f.querySelector('input').focus(); return true; }
  f.reset(); // anotado: o campo começa limpo (o que ainda não foi anotado continua no campo quando a tela se atualiza)
  if (tipo === 'contato') { mudar(() => { c.posse.contatos.push({ id: uid(), data: hoje(), texto: texto.slice(0, 300) }); }, 'Conversa anotada', false); $('#v-contato')?.focus(); }
  if (tipo === 'tarefa') { mudar(() => { c.tarefas.unshift({ id: uid(), titulo: texto.slice(0, 120), dica: '', data: '', feita: false }); }, 'Tarefa anotada', false); $('#v-tarefa')?.focus(); }
  return true;
}
function aoDigitar(e) {
  const f = e.target.closest('form[data-vform="calc"]'); if (!f) return false;
  if (lerCalc(f)) { A.render(); return true; } // trocou entre leilão e compra comum: a comissão muda e o formulário é refeito
  const res = $('#v-calc-res'); if (res) res.innerHTML = resultadoCalc();
  return true;
}

/* ---------- exemplo ---------- */
function exemplo(s) {
  const t = hoje(), cv = CV0(), d = k => addDias(t, k);
  const custo = (dias, cat, desc, valor, nota = true, etapa = '') => ({ id: uid(), data: d(dias), cat, desc, valor, nota, etapa });
  const base = (dados, p) => { const c = { id: uid(), nome: '', cidade: '', endereco: '', tipo: 'casa', area: 0, quartos: 0, link: '', obs: '', etapa: 'analise', criada: t, dataCompra: '', custos: [], etapas: [], forn: [], itens: [], tarefas: [], socios: [], propostas: [],
    posse: { ocupado: 'nao', contatos: [], vist: {}, vistData: '', fotos: '', justMeses: 8, justCusto: 6000 }, saida: { comoEsta: 0, aluguel: 0, diaria: 0, ocupacao: 50, custoTemp: 0, taxa: 16 }, anuncio: { preco: 0, link: '', destaques: '' }, vendido: null, origem: 'particular', ...dados };
    c.p = { ...P0(cv, c.origem), ...p }; return c; };
  const roteiro = (origem, feitas) => roteiroDe(origem).map((x, i) => ({ ...x, feita: i < feitas, feitaEm: i < feitas ? d(-10) : null }));
  s.cv = cv;

  // 1. apartamento arrematado de banco, em obra, com sócio
  const eA = ['Demolição e limpeza', 'Elétrica', 'Hidráulica', 'Pisos e revestimentos', 'Pintura', 'Louças e metais'].map((nome, i) => ({ id: `ex-e${i}`, nome, previsto: [3000, 5500, 7000, 11000, 6500, 5000][i], status: ['pronta', 'pronta', 'andamento', 'afazer', 'afazer', 'afazer'][i], quem: ['Equipe do Jorge', 'Seu Nilton, eletricista', 'Equipe do Jorge', '', '', ''][i], fim: i === 2 ? d(6) : '' }));
  const A1 = base({ id: 'cv-a', nome: 'Apartamento do Centro', cidade: 'Belo Horizonte, MG', endereco: 'Rua dos Timbiras, 1200, apto 804', tipo: 'apto', area: 68, quartos: 2, origem: 'extra', etapa: 'obra', dataCompra: d(-72), etapas: eA,
    custos: [custo(-71, 'leiloeiro', 'Comissão do leiloeiro', 9250), custo(-58, 'itbi', 'ITBI', 5550), custo(-50, 'registro', 'Registro na matrícula', 2140), custo(-45, 'juridico', 'Acordo de saída com o antigo morador', 4000, false), custo(-44, 'juridico', 'Advogado', 2500),
      custo(-40, 'mensais', 'Condomínio', 420, false), custo(-10, 'mensais', 'Condomínio', 420, false), custo(-38, 'dividas', 'Condomínio atrasado', 3100),
      custo(-30, 'obra', 'Demolição e caçambas', 2800, true, 'ex-e0'), custo(-21, 'obra', 'Material elétrico', 2900, true, 'ex-e1'), custo(-16, 'obra', 'Mão de obra da elétrica', 3300, false, 'ex-e1'), custo(-8, 'obra', 'Tubos e conexões', 1850, true, 'ex-e2')],
    forn: [{ id: 'ex-f1', nome: 'Reformas Silva', fone: '' }, { id: 'ex-f2', nome: 'JR Acabamentos', fone: '' }, { id: 'ex-f3', nome: 'Seu Jorge', fone: '' }],
    itens: [{ id: 'ex-i1', nome: 'Piso vinílico, 68 m²', precos: { 'ex-f1': 9800, 'ex-f2': 11200, 'ex-f3': 10400 } }, { id: 'ex-i2', nome: 'Pintura completa', precos: { 'ex-f1': 6900, 'ex-f2': 6200, 'ex-f3': 6500 } }, { id: 'ex-i3', nome: 'Troca de louças e metais', precos: { 'ex-f1': 4800, 'ex-f3': 4300 } }],
    socios: [{ id: 'ex-s1', nome: 'Você', aporte: 150000, pct: 60 }, { id: 'ex-s2', nome: 'Marcos (sócio)', aporte: 80000, pct: 40 }],
    tarefas: roteiro('extra', 8), saida: { comoEsta: 255000, aluguel: 1900, diaria: 260, ocupacao: 55, custoTemp: 1100, taxa: 16 },
    posse: { ocupado: 'nao', contatos: [{ id: 'ex-c1', data: d(-60), texto: 'Primeira conversa. Pediu ajuda com a mudança.' }, { id: 'ex-c2', data: d(-46), texto: 'Fechamos: R$ 4.000 na entrega das chaves, em 15 dias.' }], vist: Object.fromEntries(VISTORIA.slice(0, 6).map(x => [x, true])), vistData: d(-44), fotos: '', justMeses: 8, justCusto: 6000 } },
  { compra: 185000, venda: 335000, reforma: 38000, meses: 8, cond: 420, iptu: 95, outrosMes: 110, juridico: 6500, dividas: 3100 });
  A1.tarefas[8].data = d(-3); // uma tarefa atrasada, para o alerta aparecer

  // 2. casa de leilão judicial, ocupada, negociando a saída
  const B1 = base({ id: 'cv-b', nome: 'Casa do Jardim das Flores', cidade: 'Contagem, MG', endereco: 'Rua das Acácias, 85', area: 140, quartos: 3, origem: 'judicial', etapa: 'posse', dataCompra: d(-26),
    custos: [custo(-25, 'leiloeiro', 'Comissão do leiloeiro', 7100), custo(-12, 'itbi', 'ITBI', 4260)], tarefas: roteiro('judicial', 4),
    posse: { ocupado: 'sim', contatos: [{ id: 'ex-c3', data: d(-18), texto: 'Fui até lá e deixei meu telefone com o morador.' }], vist: {}, vistData: '', fotos: '', justMeses: 9, justCusto: 7000 } },
  { compra: 142000, venda: 268000, reforma: 32000, meses: 10, cond: 0, iptu: 110, outrosMes: 90, juridico: 7000, dividas: 0 });

  // 3. casa pronta, à venda, com propostas
  const C1 = base({ id: 'cv-c', nome: 'Casa do Bairro Planalto', cidade: 'Belo Horizonte, MG', endereco: 'Rua Itaperuna, 310', area: 180, quartos: 3, origem: 'particular', etapa: 'venda', dataCompra: d(-212),
    custos: [custo(-205, 'itbi', 'ITBI', 9300), custo(-198, 'registro', 'Escritura e registro', 6100), custo(-150, 'obra', 'Reforma completa, 1ª parte', 28000), custo(-95, 'obra', 'Reforma completa, 2ª parte', 26500), custo(-60, 'obra', 'Jardim e pintura externa', 4200, false), custo(-40, 'venda', 'Fotos profissionais', 450, false),
      ...[...Array(6)].map((_, i) => custo(-190 + i * 30, 'mensais', 'IPTU, luz e água', 310, false))],
    anuncio: { preco: 495000, link: '', destaques: 'Toda reformada, elétrica e hidráulica novas\n3 quartos, sendo 1 suíte\n2 vagas cobertas\nQuintal com área gourmet' },
    propostas: [{ id: 'ex-p1', nome: 'Renata e Paulo', fone: '', valor: 470000, forma: 'financiado', data: d(-4), status: 'aberta', obs: 'Crédito já aprovado na Caixa.' }, { id: 'ex-p2', nome: 'Sr. Otávio', fone: '', valor: 440000, forma: 'avista', data: d(-9), status: 'recusada', obs: '' }],
    tarefas: roteiro('particular', 11), saida: { comoEsta: 470000, aluguel: 2600, diaria: 420, ocupacao: 45, custoTemp: 1400, taxa: 16 } },
  { compra: 310000, venda: 490000, reforma: 55000, meses: 7, cond: 0, iptu: 160, outrosMes: 150, juridico: 0, dividas: 0 });

  // 4. vendida há pouco, com imposto a pagar
  const D1 = base({ id: 'cv-d', nome: 'Apartamento da Savassi', cidade: 'Belo Horizonte, MG', tipo: 'apto', area: 75, quartos: 2, origem: 'direta', etapa: 'vendida', dataCompra: d(-250),
    custos: [custo(-245, 'itbi', 'ITBI', 6300), custo(-240, 'registro', 'Registro', 2900), custo(-200, 'obra', 'Reforma', 31000), custo(-150, 'obra', 'Marcenaria', 8500), ...[...Array(7)].map((_, i) => custo(-235 + i * 30, 'mensais', 'Condomínio e IPTU', 780, false))],
    vendido: { valor: 358000, data: d(-24), corretagem: 21480 }, tarefas: roteiro('direta', 12) },
  { compra: 210000, venda: 350000, reforma: 38000, meses: 7, cond: 650, iptu: 130, outrosMes: 0 });

  // 5. em análise
  const E1 = base({ id: 'cv-e', nome: 'Casa na Pampulha (em estudo)', cidade: 'Belo Horizonte, MG', area: 220, quartos: 4, origem: 'particular', etapa: 'analise', obs: 'O dono pede 420 mil. Precisa de telhado novo.' },
  { compra: 420000, venda: 610000, reforma: 70000, meses: 9, cond: 0, iptu: 230, outrosMes: 150 });
  s.casas = [A1, B1, C1, D1, E1];

  const lote = (dados) => ({ id: uid(), nome: '', cidade: '', endereco: '', link: '', leiloeiro: '', tipo: 'judicial', avaliacao: 0, lance1: 0, data1: '', lance2: 0, data2: '', venda: 0, reforma: 0, meses: 8, mensal: 0, dividas: 0, juridico: 0, ocupado: '', status: 'analisando', lanceMax: 0, lanceDado: 0, obs: '', chk: {}, casa: '', criada: t, ...dados });
  s.leiloes = [
    lote({ id: 'lt-a', nome: 'Sobrado no Eldorado', cidade: 'Contagem, MG', leiloeiro: 'Leilão do TJMG', tipo: 'judicial', avaliacao: 380000, lance1: 380000, data1: d(-11), lance2: 190000, data2: d(4), venda: 360000, reforma: 45000, meses: 10, mensal: 180, dividas: 0, juridico: 8000, ocupado: 'sim', status: 'lance', lanceMax: 198000,
      chk: { edital: 'ok', matricula: 'ok', ocupacao: 'risco', iptu: 'ok', visita: 'ok', mercado: 'ok', caixa: 'ok' }, obs: 'Ex-dono mora no imóvel. Vizinho disse que ele aceita conversar.' }),
    lote({ id: 'lt-b', nome: 'Apartamento no Buritis', cidade: 'Belo Horizonte, MG', leiloeiro: 'Caixa', tipo: 'direta', avaliacao: 290000, lance1: 203000, data1: d(13), venda: 300000, reforma: 25000, meses: 7, mensal: 620, dividas: 9000, juridico: 3000, ocupado: 'nao', chk: { edital: 'ok', ocupacao: 'ok' } }),
    lote({ id: 'lt-c', nome: 'Casa no Barreiro', cidade: 'Belo Horizonte, MG', leiloeiro: 'Banco', tipo: 'extra', avaliacao: 240000, lance1: 240000, data1: d(-40), lance2: 150000, data2: d(-25), venda: 250000, reforma: 30000, meses: 8, status: 'perdi', lanceMax: 158000, lanceDado: 158000, obs: 'Saiu por 171 mil.' }),
  ];
}

/* ---------- a primeira tela de quem chega por esta área ---------- */
function intro(preco, marca) {
  return `<section class="bv intro">
    <div class="intro-topo">
      <p class="intro-marca" aria-hidden="true">${marca}Chave</p>
      <p class="intro-selo">Para quem compra, reforma e vende imóveis</p>
      <h1 tabindex="-1">Do lance à venda, com a conta na mão</h1>
      <p class="bv-sub">O lucro de cada casa em três cenários, a obra etapa por etapa, o custo de cada mês parado e os leilões que você está de olho. Tudo num painel só.</p>
      <form id="bv-form" class="bv-form" novalidate>
        <label class="campo"><span>Como podemos te chamar?</span><input name="nome" autocomplete="given-name" maxlength="40" placeholder="Seu nome"></label>
        <div class="bv-botoes">
          <button class="btn largo" type="submit" name="modo" value="exemplo">Ver como funciona, com um exemplo</button>
          <button class="btn btn-sec largo" type="submit" name="modo" value="zero">Começar com as minhas casas</button>
          <button class="btn-mini intro-outro" type="button" data-a="entrar-conta">${ic('usuario')}Já tenho conta</button>
        </div>
      </form>
    </div>
    <figure class="intro-tela intro-tela-1"><img src="${RAIZ_APP}intro-v-casa.jpg" width="624" height="1216" alt="A tela de uma casa: o lucro previsto, o que já foi investido e os três cenários."></figure>
    <div class="intro-bloco">
      <h2>O que o painel faz por você</h2>
      <ul class="intro-lista">
        <li>${ic('notas')}<div><b>Até quanto pagar</b><span>A calculadora mostra o lance máximo para o retorno que você quer, nos cenários pessimista, realista e otimista.</span></div></li>
        <li>${ic('relogio')}<div><b>Quanto custa cada mês parado</b><span>Condomínio, IPTU e o que o dinheiro deixou de render, somados, casa por casa.</span></div></li>
        <li>${ic('ferramenta')}<div><b>Obra sem susto</b><span>Etapas com previsto e gasto, pagamento só com a etapa pronta e orçamentos comparados lado a lado.</span></div></li>
        <li>${ic('chave')}<div><b>Casa ocupada</b><span>Quanto vale oferecer para o morador sair, a proposta pronta e o termo de entrega das chaves.</span></div></li>
        <li>${ic('doc')}<div><b>Menos imposto na venda</b><span>A pasta do imposto mostra quanto cada nota guardada economiza e quando o imposto vence.</span></div></li>
        <li>${ic('pessoas')}<div><b>Sócios e prestação de contas</b><span>Quem pôs quanto, quanto cada um recebe e um relatório pronto para mandar.</span></div></li>
      </ul>
    </div>
    <div class="intro-bloco">
      <h2>Veja por dentro</h2>
      <div class="intro-galeria" tabindex="0" role="group" aria-label="Telas do painel. Role para o lado para ver todas.">
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-v-leilao.jpg" width="624" height="1216" loading="lazy" alt="Um leilão: o lance máximo, a data e o que falta conferir."><figcaption>O lance máximo de cada leilão, antes do dia</figcaption></figure>
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-v-obra.jpg" width="624" height="1216" loading="lazy" alt="A obra: as etapas com o previsto e o gasto."><figcaption>A obra, etapa por etapa, com o previsto e o gasto</figcaption></figure>
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-v-venda.jpg" width="624" height="1216" loading="lazy" alt="A venda: vender, alugar ou pôr no Airbnb, lado a lado."><figcaption>Vender, alugar ou pôr no Airbnb: a conta lado a lado</figcaption></figure>
      </div>
    </div>
    <div class="intro-bloco">
      <h2>Como começar</h2>
      <ol class="intro-passos">
        <li><span><b>Veja o exemplo.</b> Cinco casas inventadas e três leilões, para você mexer à vontade.</span></li>
        <li><span><b>Comece com as suas casas.</b> Cadastre a que você comprou ou o leilão que está de olho.</span></li>
        <li><span><b>Libere o painel.</b> ${esc(preco)}.</span></li>
      </ol>
      <div class="bv-botoes">
        <button class="btn largo" type="submit" form="bv-form" name="modo" value="exemplo">Ver o exemplo</button>
        <button class="btn btn-sec largo" type="submit" form="bv-form" name="modo" value="zero">Começar com as minhas casas</button>
      </div>
    </div>
    <p class="bv-nota">${ic('cadeado')}Tudo fica guardado no seu aparelho. O mesmo painel também cuida de casas de temporada.</p>
  </section>`;
}

const fabDe = aba => (aba === 'v-leiloes' ? (lotePor(ui.vLote) ? null : ['Novo leilão', 'v-novo-lote']) : aba === 'v-casas' && casaPor(ui.vCasa) ? ['Anotar custo', 'v-novo-custo'] : ['v-inicio', 'v-casas'].includes(aba) ? ['Nova casa', 'v-nova-casa'] : null);
return {
  ABAS: ['v-inicio', 'v-casas', 'v-leiloes', 'v-calc', 'v-financeiro'],
  VIEWS: { 'v-inicio': viewInicio, 'v-casas': viewCasas, 'v-leiloes': viewLeiloes, 'v-calc': viewCalc, 'v-financeiro': viewFinanceiro },
  ACOES, fabDe, aoEnviar, aoDigitar, migrar, exemplo, intro, alertas, blocoPadroes, padrao: CV0,
  contas: { simular, cenarios, compraMaxima, financiamento, venceImposto }, // para os testes
};
};
