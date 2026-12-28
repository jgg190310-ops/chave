/* não abre dentro de página de outro site (golpe de clique disfarçado). A escola do próprio Chave pode, e as cópias locais de teste também. */
if (window.top !== window.self) {
  let mesmoSite = false;
  try { mesmoSite = window.top.location.origin === location.origin; } catch (e) { /* outro site: o navegador nem deixa ler */ }
  if (!mesmoSite && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    document.documentElement.innerHTML = '<body style="font:16px system-ui;padding:24px"><a href="' + location.href.replace(/"/g, '%22') + '" target="_top" rel="noopener">Abrir o Chave</a></body>';
    throw new Error('Chave aberto dentro de outro site');
  }
}
/* Chave — painel do imóvel de temporada.
   Calendário único, reservas, tarefas e financeiro num lugar só.
   Fica salvo neste aparelho (IndexedDB e localStorage). Com a nuvem ligada, vai
   também, cifrado, para o servidor do painel (pasta servidor/), que sincroniza
   os aparelhos, busca os calendários das plataformas e pede o resumo à IA. */
(() => {
'use strict';

/* Versão de teste (painelchave.com.br/teste/): o mesmo painel, liberado sem pagamento, com os dados guardados à parte do
   painel de verdade (outro prefixo no aparelho e outro número de conta no servidor). O index da pasta teste/ deixa em
   window.CHAVE_TESTE um par de chaves só dessa versão: o painel de verdade não confia nele. */
const MODO_TESTE = /\/teste\/(index\.html)?$/.test(location.pathname) && !!(window.CHAVE_TESTE && window.CHAVE_TESTE.pub);
const PREFIXO = MODO_TESTE ? 'painel-teste:' : 'painel:';
const RAIZ_APP = location.pathname.replace(/teste\/(index\.html)?$/, '').replace(/[^/]*$/, ''); // a pasta do painel de verdade (termos.html, h/ e f/)
const KEY = PREFIXO + 'v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const soma = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- dinheiro ---------- */
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, minimumFractionDigits: 0 });
const BRLc = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
const din = v => BRL.format(v || 0);
const din0 = v => BRL0.format(Math.round(v || 0));
const dinC = v => BRLc.format(v || 0);
const num2 = v => r2(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numCampo = v => (v ? num2(v) : '');
function lerValor(s) {
  s = String(s || '').trim().replace(/[^\d,.\-]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1 || /^-?\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  return r2(parseFloat(s));
}
const valorOu0 = s => { const v = lerValor(s); return Number.isFinite(v) && v > 0 ? v : 0; };
const pct = p => `${Math.round((p || 0) * 100)}%`;

/* ---------- datas (sempre no fuso do aparelho) ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoje = () => iso(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const ehData = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && iso(parse(s)) === s;
const addDias = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const difDias = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
const mesDe = s => s.slice(0, 7);
const addMes = (ym, n) => { let [y, m] = ym.split('-').map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return `${y}-${pad(m)}`; };
const diasNoMes = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIA_C = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIA_L = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const rotData = s => { const d = parse(s); return `${d.getDate()} ${MES_C[d.getMonth()]}`; };
const rotDataLonga = s => { const d = parse(s); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const rotDataBR = s => s.split('-').reverse().join('/');
function rotDia(s) {
  const t = hoje();
  if (s === t) return 'Hoje';
  if (s === addDias(t, 1)) return 'Amanhã';
  if (s === addDias(t, -1)) return 'Ontem';
  const d = parse(s);
  const base = `${DIA_C[d.getDay()]}, ${d.getDate()} ${MES_C[d.getMonth()]}`;
  return d.getFullYear() !== parse(t).getFullYear() ? `${base} ${d.getFullYear()}` : base;
}
function rotPeriodo(a, b) {
  const da = parse(a), db = parse(b), ano = db.getFullYear() !== parse(hoje()).getFullYear() ? ` ${db.getFullYear()}` : '';
  if (da.getMonth() === db.getMonth() && da.getFullYear() === db.getFullYear()) return `${da.getDate()} a ${db.getDate()} ${MES_C[db.getMonth()]}${ano}`;
  return `${da.getDate()} ${MES_C[da.getMonth()]} a ${db.getDate()} ${MES_C[db.getMonth()]}${ano}`;
}
const rotMes = ym => { const [y, m] = ym.split('-').map(Number); return `${MESES[m - 1]} de ${y}`; };
const rotMesC = ym => MES_C[Number(ym.slice(5, 7)) - 1];
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- feriados e datas fortes ---------- */
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return iso(new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
}
const FERIADOS_FIXOS = { '01-01': 'Ano-Novo', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '09-07': 'Independência', '10-12': 'Nossa Senhora Aparecida', '11-02': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal', '12-31': 'Réveillon' };
const cacheFer = {};
function feriados(y) {
  if (cacheFer[y]) return cacheFer[y];
  const p = pascoa(y), f = {};
  for (const [k, n] of Object.entries(FERIADOS_FIXOS)) f[`${y}-${k}`] = n;
  f[addDias(p, -48)] = 'Carnaval'; f[addDias(p, -47)] = 'Carnaval';
  f[addDias(p, -2)] = 'Sexta-feira Santa'; f[p] = 'Páscoa'; f[addDias(p, 60)] = 'Corpus Christi';
  return (cacheFer[y] = f);
}
const feriado = d => feriados(Number(d.slice(0, 4)))[d] || '';
function datasFortes(de, n = 6) {
  const out = [];
  // vai até achar a data seguinte à última: só assim a última já tem todos os dias dela (o Carnaval são dois)
  for (let i = 0, d = de; i < 400 && out.length <= n; i++, d = addDias(d, 1)) {
    const f = feriado(d);
    if (f && !(out.length && out[out.length - 1].nome === f && difDias(d, out[out.length - 1].fim) <= 1)) out.push({ nome: f, data: d, fim: d });
    else if (f) out[out.length - 1].fim = d;
  }
  return out.slice(0, n);
}
/* as noites que o painel sugere para cada data: a véspera, o dia e o dia seguinte. No Carnaval, de sexta a terça, que é quando a casa enche */
const noitesFortes = f => (f.nome === 'Carnaval' ? [addDias(f.data, -3), f.fim] : [addDias(f.data, -1), addDias(f.fim, 1)]);

/* ---------- ícones (traço, 24×24) ---------- */
const IC = {
  selo: '<circle cx="12" cy="9.5" r="6"/><path d="m9.6 9.7 1.7 1.7 3.2-3.3M8.5 14.7 7 21l5-2.5L17 21l-1.5-6.3"/>',
  cubo: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  casa: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  cama: '<path d="M3.5 18.5v-12M3.5 14.5h17v4M20.5 14.5v-2a3 3 0 0 0-3-3H10v5"/><circle cx="6.8" cy="11" r="1.6"/>',
  tarefas: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="m8 12.2 2.8 2.8L16.2 9"/>',
  grafico: '<path d="M5 20v-8M12 20V5M19 20v-11M3 20h18"/>',
  ajustes: '<path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2.2"/><circle cx="9" cy="16.5" r="2.2"/>',
  chave: '<circle cx="8.2" cy="8.2" r="4.2"/><path d="m11.2 11.2 9 9M16.5 16.5l2.6-2.6M19.4 19.4l2-2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  check: '<path d="m5.5 12.5 4 4 9-9.5"/>',
  esq: '<path d="m14.5 6-6 6 6 6"/>',
  dir: '<path d="m9.5 6 6 6-6 6"/>',
  alerta: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 16.8v.2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  balao: '<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.4-4.2A7.5 7.5 0 1 1 20 11.5z"/>',
  notas: '<rect x="3" y="6.5" width="18" height="11" rx="1.6"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>',
  brilho: '<path d="M11 3.5c.6 4.4 2.4 6.2 6.8 6.8-4.4.6-6.2 2.4-6.8 6.8-.6-4.4-2.4-6.2-6.8-6.8 4.4-.6 6.2-2.4 6.8-6.8z"/><path d="M18.5 15.5v5M16 18h5"/>',
  ferramenta: '<path d="M14.6 6.3a4.2 4.2 0 0 0-5.2 5.2L4 17v3h3l5.5-5.4a4.2 4.2 0 0 0 5.2-5.2l-2.8 2.8-2.6-.6-.6-2.6z"/>',
  sacola: '<path d="M5.5 8h13l-1 12.5h-11z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  predio: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M9 8h.01M12 8h.01M15 8h.01M9 12h.01M12 12h.01M15 12h.01M10.5 20.5v-4h3v4"/>',
  raio: '<path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12z"/>',
  doc: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M10 12h5M10 16h5"/>',
  pessoas: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c.5-3.2 2.7-5 5.5-5s5 1.8 5.5 5"/><path d="M16 6a3 3 0 0 1 0 5.5M17.5 14.8c1.7.6 2.7 2.2 3 4.7"/>',
  usuario: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.6-3.6 3.3-5.5 7-5.5s6.4 1.9 7 5.5"/>',
  pontos: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
  lapis: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  lixo: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  imprimir: '<path d="M7 8V4h10v4M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 5 8h14a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 19 17h-2"/><path d="M7 14h10v6H7z"/>',
  entra: '<path d="M11 4.5h7.5v15H11M4 12h10M10.5 8.5 14 12l-3.5 3.5"/>',
  sai: '<path d="M13 4.5H5.5v15H13M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"/>',
  cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  cartao: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 14.5h3.5"/>',
  estrela: '<path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
  alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.3"/><path d="M12 12v.01"/>',
  baixar: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  nuvem: '<path d="M7.2 18.5h10.3a4 4 0 0 0 .7-7.94A5.6 5.6 0 0 0 7.4 9.2a4.7 4.7 0 0 0-.2 9.3z"/>',
  atualizar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
  subir: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>',
  busca: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  foto: '<rect x="3.5" y="6.5" width="17" height="13" rx="2.5"/><circle cx="12" cy="13" r="3.5"/><path d="M8.5 6.5 10 4h4l1.5 2.5"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ''}</svg>`;

/* ---------- o que o painel conhece ---------- */
const CANAIS = {
  airbnb: { nome: 'Airbnb', longo: 'Airbnb', desc: 'o hóspede paga pela plataforma' },
  booking: { nome: 'Booking', longo: 'Booking', desc: 'reserva pela plataforma' },
  direto: { nome: 'Direto', longo: 'Direto (site ou WhatsApp)', desc: 'site, WhatsApp ou indicação' },
  outro: { nome: 'Outro', longo: 'Outro canal', desc: 'outro site ou anúncio' },
};
const canalDe = r => CANAIS[r.canal] || CANAIS.outro;
const CATS = {
  limpeza: { nome: 'Limpeza', ic: 'brilho' },
  manutencao: { nome: 'Manutenção', ic: 'ferramenta' },
  compras: { nome: 'Compras e reposição', ic: 'sacola' },
  condominio: { nome: 'Condomínio', ic: 'predio' },
  contas: { nome: 'Luz, água e internet', ic: 'raio' },
  impostos: { nome: 'IPTU e impostos', ic: 'doc' },
  comissao: { nome: 'Comissões', ic: 'pessoas' },
  outros: { nome: 'Outros', ic: 'pontos' },
};
const catDe = k => CATS[k] || CATS.outros;
const TIPOS_TAREFA = {
  limpeza: { nome: 'Limpeza', ic: 'brilho', cat: 'limpeza' },
  manutencao: { nome: 'Manutenção', ic: 'ferramenta', cat: 'manutencao' },
  compra: { nome: 'Compras', ic: 'sacola', cat: 'compras' },
  outro: { nome: 'Outra', ic: 'tarefas', cat: 'outros' },
};
const tipoTarefa = k => TIPOS_TAREFA[k] || TIPOS_TAREFA.outro;
const CHK_ENTRADA = ['Casa limpa e arejada', 'Roupa de cama e banho no lugar', 'Gás, água quente e Wi-Fi funcionando', 'Chaves ou senha entregues', 'Regras da casa explicadas'];
const CHK_SAIDA = ['Chaves devolvidas', 'Vistoria: nada quebrado ou faltando', 'Lixo retirado', 'Portas e janelas trancadas', 'Gás e luzes desligados'];
const MENSAGENS_PADRAO = [
  { id: 'confirma', nome: 'Confirmação da reserva', texto: 'Olá, {nome}! Sua reserva está confirmada.\n\n{imovel}\nEntrada: {entrada}, a partir das {hora_entrada}\nSaída: {saida}, até as {hora_saida}\nTotal: {total}\n\nQualquer dúvida, é só chamar por aqui.' },
  { id: 'pre', nome: 'Cobrança do sinal (pré-reserva)', texto: 'Oi, {nome}! Guardei as datas para você.\n\n{imovel}\nEntrada: {entrada}\nSaída: {saida}\nTotal: {total}\n\nPara confirmar, é só fazer o sinal de {sinal} até {prazo}.\nChave Pix: {pix}\n\nDepois desse prazo as datas liberam. Me manda o comprovante por aqui, combinado?' },
  { id: 'link', nome: 'Link para o hóspede preencher', texto: 'Oi, {nome}! Para deixar tudo pronto para a sua chegada em {imovel}, preencha neste link os dados de quem vai se hospedar (nome e documento): {link_hospede}\n\nLá também estão o endereço, o Wi-Fi e as regras da casa. Qualquer dúvida, é só chamar por aqui.' },
  { id: 'chegada', nome: 'Instruções de chegada', texto: 'Oi, {nome}! Está chegando o dia.\n\n{imovel}\nEntrada: {entrada}, a partir das {hora_entrada}\nEndereço: {endereco}\n\nMe avise quando estiver a caminho, combinado?' },
  { id: 'saldo', nome: 'Cobrança do restante', texto: 'Oi, {nome}! Passando para lembrar do restante da sua reserva ({imovel}): {falta}.\n\nChave Pix: {pix}\n\nAssim que fizer, me manda o comprovante por aqui. Obrigado!' },
  { id: 'saida', nome: 'Lembrete de saída', texto: 'Bom dia, {nome}! Só lembrando que a saída é hoje, até as {hora_saida}.\n\nAntes de sair, é só fechar portas e janelas e deixar as chaves no lugar combinado. Boa viagem de volta!' },
  { id: 'obrigado', nome: 'Agradecimento e avaliação', texto: 'Oi, {nome}! Obrigado pela estadia. Espero que tenha sido ótima.\n\nSe puder deixar uma avaliação, ajuda muito. E quando quiser voltar, é só chamar direto por aqui.' },
];

/* ---------- estado ---------- */
let CV = null; // a área de compra e venda (casas.js), ligada mais abaixo
function vazio() {
  return {
    v: 2, exemplo: false, boasVindas: false,
    perfil: { nome: '', tema: 'sistema', meta: 0, pix: '', ia: true },
    imoveis: [], reservas: [], tarefas: [], despesas: [], contas: [], epocas: [],
    taxas: { airbnb: 16, booking: 15, direto: 0, outro: 0 },
    mensagens: MENSAGENS_PADRAO.map(m => ({ ...m })),
    checklist: { entrada: [...CHK_ENTRADA], saida: [...CHK_SAIDA] },
    hospedes: {},
    casas: [], leiloes: [], cv: null, // compra, reforma e venda: quem cuida é o casas.js
    modelos3d: {}, // pedido do modelo 3D de cada casa: id do imóvel -> o que a pessoa contou e quando pediu
  };
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Dados de exemplo: duas casas com seis meses de histórico, tudo relativo a hoje. */
function exemplo() {
  const s = vazio(), t = hoje(), rnd = rng(11);
  s.exemplo = true;
  s.perfil.meta = 11000;
  const A = { id: 'im-a', nome: 'Casa da Praia', cidade: 'Ubatuba, SP', endereco: 'Rua das Conchas, 120', capacidade: 8, diaria: 520, limpeza: 160, entradaHora: '15:00', saidaHora: '11:00', site: '' };
  const B = { id: 'im-b', nome: 'Chalé da Serra', cidade: 'Monte Verde, MG', endereco: 'Estrada do Pinhal, km 3', capacidade: 4, diaria: 340, limpeza: 110, entradaHora: '14:00', saidaHora: '12:00', site: '' };
  s.imoveis = [A, B];
  const custoLimpeza = { 'im-a': 150, 'im-b': 110 }, quem = { 'im-a': 'Dona Lúcia', 'im-b': 'Seu Antônio' };
  const nomes = ['Marina Lopes', 'Paulo Teixeira', 'Família Andrade', 'Ana e Rui Campos', 'Carla Mendes', 'Diego Prado', 'Helena Costa', 'Léo e amigos', 'Renata Farias', 'Bruno Sato', 'Isabela Nunes', 'Tiago Rocha', 'Sofia Bastos', 'Família Queiroz', 'Otávio Lima', 'Júlia Marques', 'Vera e Nilo', 'Caio Barreto'];
  let iNome = 0;
  const nome = () => nomes[iNome++ % nomes.length];
  const canais = ['airbnb', 'airbnb', 'booking', 'direto', 'airbnb', 'direto', 'booking'];
  function reserva(im, entrada, n, canal, extra = {}) {
    const fds = [...Array(n)].filter((_, i) => [5, 6].includes(parse(addDias(entrada, i)).getDay())).length;
    const total = Math.round((im.diaria * n + im.diaria * 0.2 * fds + im.limpeza) / 10) * 10;
    const r = { id: uid(), imovel: im.id, hospede: nome(), fone: '', canal, entrada, saida: addDias(entrada, n), pessoas: 2 + Math.floor(rnd() * (im.capacidade - 2)), total, taxa: r2(total * s.taxas[canal] / 100), recebido: total, obs: '', status: 'confirmada', bloqueio: false, chkE: {}, chkS: {}, msgs: [], criada: addDias(entrada, -20), ...extra };
    s.reservas.push(r);
    return r;
  }
  function limpezaDe(r, feita) {
    const tar = { id: uid(), imovel: r.imovel, tipo: 'limpeza', titulo: `Limpeza depois de ${r.hospede}`, data: r.saida, feita, feitaEm: feita ? r.saida : null, reserva: r.id, quem: quem[r.imovel], custo: custoLimpeza[r.imovel], criada: r.criada };
    s.tarefas.push(tar);
    if (feita) s.despesas.push({ id: uid(), imovel: r.imovel, cat: 'limpeza', desc: tar.titulo, valor: tar.custo, data: r.saida, tarefa: tar.id });
  }
  // histórico: anda para trás a partir de alguns dias atrás
  for (const [im, fim] of [[A, addDias(t, -9)], [B, addDias(t, -4)]]) {
    let saida = fim, primeiro = true;
    while (difDias(t, saida) < 165) {
      const n = 2 + Math.floor(rnd() * 4), entrada = addDias(saida, -n);
      const r = reserva(im, entrada, n, primeiro && im === B ? 'direto' : canais[Math.floor(rnd() * canais.length)]);
      if (primeiro && im === B) { r.recebido = r.total - 300; r.hospede = 'Diego Prado'; }
      limpezaDe(r, true);
      primeiro = false;
      saida = addDias(entrada, -Math.floor(rnd() * 13));
    }
  }
  // em volta de hoje
  const a1 = reserva(A, addDias(t, -2), 3, 'airbnb'); a1.chkE = Object.fromEntries(CHK_ENTRADA.map(x => [x, true])); limpezaDe(a1, false);
  const a2 = reserva(A, addDias(t, 1), 3, 'direto', { recebido: 0, obs: 'Pediu berço. Vai pagar o sinal por Pix.' }); limpezaDe(a2, false);
  reserva(A, addDias(t, 9), 4, 'booking', { recebido: 0 }); // sem limpeza marcada: vira alerta
  const a4 = reserva(A, addDias(t, 20), 5, 'airbnb', { recebido: 0 }); limpezaDe(a4, false);
  const b1 = reserva(B, t, 3, 'direto'); b1.recebido = r2(b1.total / 2); limpezaDe(b1, false);
  s.reservas.push({ id: uid(), imovel: B.id, hospede: 'Uso da família', fone: '', canal: 'outro', entrada: addDias(t, 6), saida: addDias(t, 8), pessoas: 0, total: 0, taxa: 0, recebido: 0, obs: '', status: 'confirmada', bloqueio: true, chkE: {}, chkS: {}, msgs: [], criada: t });
  const b3 = reserva(B, addDias(t, 14), 3, 'airbnb', { recebido: 0 }); limpezaDe(b3, false);
  // contas fixas e o que já foi pago
  s.contas = [
    { id: 'ct-cond', imovel: A.id, nome: 'Condomínio', cat: 'condominio', valor: 480, dia: 10, pagos: {} },
    { id: 'ct-luz-a', imovel: A.id, nome: 'Luz', cat: 'contas', valor: 260, dia: 15, pagos: {} },
    { id: 'ct-net-a', imovel: A.id, nome: 'Internet', cat: 'contas', valor: 120, dia: 20, pagos: {} },
    { id: 'ct-luz-b', imovel: B.id, nome: 'Luz', cat: 'contas', valor: 140, dia: 12, pagos: {} },
    { id: 'ct-iptu-b', imovel: B.id, nome: 'IPTU (parcela)', cat: 'impostos', valor: 95, dia: 5, pagos: {} },
  ];
  const mesAtual = mesDe(t), diaHoje = parse(t).getDate();
  for (let k = 5; k >= 0; k--) {
    const ym = addMes(mesAtual, -k);
    for (const c of s.contas) {
      if (k === 0 && c.dia >= diaHoje - 1) continue; // o que vence a partir de ontem fica em aberto
      const valor = c.cat === 'contas' && c.nome === 'Luz' ? Math.round(c.valor * (0.85 + rnd() * 0.4)) : c.valor;
      const d = { id: uid(), imovel: c.imovel, cat: c.cat, desc: c.nome, valor, data: `${ym}-${pad(Math.min(c.dia, diasNoMes(ym)))}`, conta: c.id };
      s.despesas.push(d); c.pagos[ym] = d.id;
    }
    if (k % 2 === 1) s.despesas.push({ id: uid(), imovel: k % 4 === 1 ? A.id : B.id, cat: 'manutencao', desc: ['Conserto da bomba da piscina', 'Dedetização', 'Troca do chuveiro'][Math.floor(k / 2)], valor: [380, 240, 190][Math.floor(k / 2)], data: `${ym}-18` });
    if (k > 0) s.despesas.push({ id: uid(), imovel: A.id, cat: 'compras', desc: 'Reposição: café, papel e sabonete', valor: 90 + Math.round(rnd() * 60), data: `${ym}-08` });
  }
  s.tarefas.push(
    { id: uid(), imovel: A.id, tipo: 'compra', titulo: 'Repor papel, sabonete e café', data: t, feita: false, feitaEm: null, reserva: '', quem: '', custo: 110, criada: t },
    { id: uid(), imovel: A.id, tipo: 'manutencao', titulo: 'Trocar o chuveiro do banheiro social', data: addDias(t, 5), feita: false, feitaEm: null, reserva: '', quem: 'Seu Jorge', custo: 220, criada: t },
    { id: uid(), imovel: B.id, tipo: 'compra', titulo: 'Comprar 2 jogos de lençol', data: addDias(t, -2), feita: false, feitaEm: null, reserva: '', quem: '', custo: 0, criada: addDias(t, -6) },
    { id: uid(), imovel: B.id, tipo: 'outro', titulo: 'Renovar o seguro do chalé', data: '', feita: false, feitaEm: null, reserva: '', quem: '', custo: 0, criada: addDias(t, -10) },
  );
  const ano = parse(t).getFullYear();
  const anoRev = t <= `${ano}-01-02` ? ano - 1 : ano, anoVerao = t <= `${ano}-01-31` ? ano : ano + 1;
  s.epocas = [
    { id: uid(), imovel: '', nome: 'Réveillon', inicio: `${anoRev}-12-27`, fim: `${anoRev + 1}-01-02`, diaria: 900 },
    { id: uid(), imovel: A.id, nome: 'Alta temporada (verão)', inicio: `${anoVerao}-01-03`, fim: `${anoVerao}-01-31`, diaria: 680 },
  ];
  s.hospedes[norm('Família Andrade')] = { nota: 'Sempre vem em julho. Gosta de check-in mais cedo.' };
  if (vendasNoAparelho()) CV.exemplo(s);
  return s;
}

function migrar(s) {
  const base = vazio();
  const out = { ...base, ...s, perfil: { ...base.perfil, ...(s.perfil || {}) }, taxas: { ...base.taxas, ...(s.taxas || {}) } };
  for (const k of ['imoveis', 'reservas', 'tarefas', 'despesas', 'contas', 'epocas']) if (!Array.isArray(out[k])) out[k] = [];
  if (!Array.isArray(out.mensagens)) out.mensagens = base.mensagens;
  out.checklist = { entrada: Array.isArray(s.checklist?.entrada) ? s.checklist.entrada : base.checklist.entrada, saida: Array.isArray(s.checklist?.saida) ? s.checklist.saida : base.checklist.saida };
  if (!out.hospedes || typeof out.hospedes !== 'object') out.hospedes = {};
  if (!out.modelos3d || typeof out.modelos3d !== 'object' || Array.isArray(out.modelos3d)) out.modelos3d = {};
  for (const r of out.reservas) { r.chkE ||= {}; r.chkS ||= {}; r.msgs ||= []; r.status ||= 'confirmada'; }
  // as mensagens novas entram uma vez nas contas antigas (quem apagar depois não as vê voltar)
  if (!out.mensagens.some(m => m.id === 'pre') && !out.perfil.msgPreOk) { const i = out.mensagens.findIndex(m => m.id === 'confirma'); out.mensagens.splice(i + 1, 0, { ...MENSAGENS_PADRAO.find(m => m.id === 'pre') }); out.perfil.msgPreOk = true; }
  if (!out.mensagens.some(m => m.id === 'link') && !out.perfil.msgLinkOk) { const i = out.mensagens.findIndex(m => m.id === 'chegada'); out.mensagens.splice(i < 0 ? out.mensagens.length : i, 0, { ...MENSAGENS_PADRAO.find(m => m.id === 'link') }); out.perfil.msgLinkOk = true; }
  if (!out.perfil.desde) out.perfil.desde = hoje(); // desde quando o painel é usado (a avaliação é pedida depois de 30 dias)
  for (const c of out.contas) c.pagos ||= {};
  for (const im of out.imoveis) if (!Array.isArray(im.calendarios)) im.calendarios = [];
  // versão 1 sugeria 3% para o Airbnb (taxa dividida). No Brasil, em 2026, o padrão virou a taxa única de 16%.
  if (!(s.v >= 2) && out.taxas.airbnb === 3) out.taxas.airbnb = 16;
  out.v = 2;
  for (const k of ['casas', 'leiloes']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.pubFora || typeof out.pubFora !== 'object' || Array.isArray(out.pubFora)) out.pubFora = {}; // links tirados do ar: { endereço: dia }
  if (CV) CV.migrar(out);
  return out;
}

/* ---------- onde fica guardado ----------
   Duas cópias: IndexedDB (espaço grande, separado) e localStorage (rápido).
   O localStorage deste endereço é dividido com os outros apps do site: se ele
   encher, o IndexedDB continua guardando. Ao abrir, vale a cópia mais nova. */
const armaz = { ls: null, idb: null, privado: false };
let bancoIDB = null;
function abrirIDB() {
  if (bancoIDB) return bancoIDB;
  bancoIDB = new Promise((ok, falha) => {
    if (!('indexedDB' in window)) { falha(new Error('sem IndexedDB')); return; }
    let r;
    try { r = indexedDB.open('painel', 1); } catch (e) { falha(e); return; }
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('estado')) r.result.createObjectStore('estado'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error || new Error('IndexedDB'));
    r.onblocked = () => falha(new Error('IndexedDB bloqueado'));
  });
  bancoIDB.catch(() => { bancoIDB = null; });
  return bancoIDB;
}
async function idbLer(k = KEY) {
  const db = await abrirIDB();
  return new Promise((ok, falha) => {
    const g = db.transaction('estado', 'readonly').objectStore('estado').get(k);
    g.onsuccess = () => ok(g.result ?? null); g.onerror = () => falha(g.error);
  });
}
async function idbGravar(txt, k = KEY) {
  const db = await abrirIDB();
  return new Promise((ok, falha) => {
    const tx = db.transaction('estado', 'readwrite');
    tx.objectStore('estado').put(txt, k); // texto, não Blob: o Safari em aba privada falha calado com Blob
    tx.oncomplete = () => ok(); tx.onerror = () => falha(tx.error); tx.onabort = () => falha(tx.error || new Error('abortado'));
  });
}
const comPrazo = (p, ms) => Promise.race([p, new Promise((_, f) => setTimeout(() => f(new Error('demorou')), ms))]);
function lerJSON(raw) { try { const d = raw ? JSON.parse(raw) : null; return d && typeof d === 'object' ? d : null; } catch (e) { return null; } }
async function carregar() {
  let deLS = null, deIDB = null;
  try { deLS = lerJSON(localStorage.getItem(KEY)); } catch (e) { /* bloqueado */ }
  try { deIDB = lerJSON(await comPrazo(idbLer(), 2000)); } catch (e) { /* sem IndexedDB */ }
  const melhor = [deLS, deIDB].filter(Boolean).sort((a, b) => (b.salvoEm || 0) - (a.salvoEm || 0))[0];
  if (melhor && melhor.exemplo) { // o exemplo é só para ver: nada do que foi mexido nele fica guardado
    const novo = exemplo(); novo.perfil.nome = String(melhor.perfil?.nome || ''); novo.perfil.tema = melhor.perfil?.tema || 'sistema'; novo.boasVindas = false;
    return novo;
  }
  if (melhor) return migrar(melhor);
  const novo = vazio(); novo.boasVindas = true;
  return novo;
}
let S = vazio(); S.boasVindas = true;
let pronto = false, falhouSalvar = false, filaIDB = Promise.resolve(), aplicando = false;
function salvar() {
  if (!pronto) return Promise.resolve();
  S.salvoEm = Date.now();
  if (!aplicando) agendarSinc();
  const txt = JSON.stringify(S.exemplo ? { v: 2, exemplo: true, perfil: S.perfil, salvoEm: S.salvoEm } : S); // do exemplo, só se guarda o nome e o tema
  try { localStorage.setItem(KEY, txt); armaz.ls = true; } catch (e) { armaz.ls = false; }
  darEscola();
  filaIDB = filaIDB.then(() => idbGravar(txt)).then(() => { armaz.idb = true; }, () => { armaz.idb = false; }).then(() => {
    const falhou = !armaz.ls && !armaz.idb;
    if (falhou && !falhouSalvar) { toast('O navegador não deixou guardar. O que você anotar pode sumir ao fechar.'); falhouSalvar = true; render(); return; }
    if (falhouSalvar && !falhou) { falhouSalvar = false; render(); }
  });
  return filaIDB;
}
async function conferirArmazenamento() {
  // aba privada do Safari: a pasta de arquivos do site não abre ("unknown transient reason")
  try { if (navigator.storage?.getDirectory) await navigator.storage.getDirectory(); }
  catch (e) { if (/unknown transient reason/i.test(String(e?.message))) armaz.privado = true; }
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch (e) { /* opcional */ }
}
function avisoArmazenamento() {
  if (armaz.privado) return `<div class="aviso-topo" role="alert">${ic('alerta')}<p><b>Aba privada.</b> O navegador apaga tudo o que você anotar quando esta aba fechar. Abra o painel numa aba normal.</p></div>`;
  if (falhouSalvar) return `<div class="aviso-topo" role="alert">${ic('alerta')}<p><b>Não está salvando.</b> O navegador recusou guardar os seus dados neste aparelho. Baixe um backup em Ajustes para não perder o que anotou.</p></div>`;
  return '';
}
function mudar(fn, msg, comDesfazer = true) {
  const antes = JSON.stringify(S);
  fn(); salvar(); render();
  if (msg) toast(msg, comDesfazer ? () => { S = JSON.parse(antes); salvar(); render(); refazerFolha(); } : null);
}

/* ---------- nuvem: o mesmo painel em vários aparelhos ----------
   A conta é um e-mail e uma senha. Deles saem, no aparelho, o número da conta, o
   segredo que o servidor confere e a chave AES que cifra os dados. O servidor só
   guarda o embrulho cifrado: sem a senha, ninguém lê, nem quem cuida do servidor.
   (As contas antigas são um código de 20 letras, que faz o papel dos dois.)
   Cada aparelho guarda a última versão que sincronizou (a "base") e junta as
   mudanças dos dois lados a partir dela. */
const SERVIDOR_PADRAO = 'https://painel-servidor.jgg190310.workers.dev';
const K_NUVEM = PREFIXO + 'nuvem', K_BASE = PREFIXO + 'nuvem:base', K_SERV = PREFIXO + 'servidor', K_CAL = PREFIXO + 'cal', K_AG = PREFIXO + 'agendas';
const SO_DO_APARELHO = ['salvoEm', 'boasVindas'];
const lsLer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsGravar = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* cheio ou bloqueado */ } };
const servidor = () => (lsLer(K_SERV) || SERVIDOR_PADRAO).replace(/\/+$/, '');
let nuvem = null, baseNuvem = null, chavesCache = null, infoServidor = null;
const sinc = { rodando: null, pendente: false, timer: 0 };

const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function limparCodigo(s) {
  const c = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return c.length === 20 && [...c].every(x => B32.includes(x)) ? c : '';
}
const fmtCodigo = c => String(c || '').replace(/(.{4})(?=.)/g, '$1-');
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const novoToken = () => b64url(crypto.getRandomValues(new Uint8Array(16)));
/* Um número sorteado em cada aparelho, que vai junto com os pedidos da conta. Se a conta descansar por causa de senha
   errada, o servidor deixa os aparelhos que já entraram seguirem sincronizando, e segura só quem está chutando. */
const K_AP = PREFIXO + 'aparelho';
let apCache = '';
function aparelho() {
  if (!apCache) {
    const a = lsLer(K_AP);
    apCache = /^[A-Za-z0-9_-]{16,64}$/.test(a || '') ? a : novoToken();
    if (apCache !== a) lsGravar(K_AP, apCache);
  }
  return apCache;
}
/* hash curto e estável (cyrb53), para ids e para saber se algo mudou */
function hashTexto(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
const temCripto = () => !!(window.isSecureContext && crypto?.subtle);
async function chavesDe(codigo) {
  if (!temCripto()) throw new Error('Este navegador não deixa cifrar os dados. Abra o painel pelo endereço com https.');
  const dig = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const id = [...(await dig('painel:id:' + codigo))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
  const auth = b64url(await dig('painel:auth:' + codigo));
  const chave = await crypto.subtle.importKey('raw', await dig('painel:chave:' + codigo), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { id, auth, chave };
}
/* Conta com e-mail e senha. O número da conta sai do e-mail; a senha passa por uma conta lenta (PBKDF2) e vira o segredo
   que confere a conta no servidor e cifra os dados. A senha não é guardada nem enviada: fica no aparelho só esse segredo.
   Por isso ninguém mais lê os dados, e por isso a senha não tem como ser recuperada por e-mail. */
const limparEmail = s => { const e = String(s || '').trim().toLowerCase(); return e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : ''; };
async function mestreDe(email, senha) {
  if (!temCripto()) throw new Error('Este navegador não deixa cifrar os dados. Abra o painel pelo endereço com https.');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']); // NFKC: o mesmo acento dá os mesmos bytes em qualquer teclado
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('painel:senha:' + email), iterations: 310000 }, base, 256)));
}
async function chavesDeEmail(email, mestre) {
  const dig = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const id = [...(await dig(PREFIXO + 'conta:' + email))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32); // na versão de teste, a conta é outra
  const auth = b64url(await dig('painel:auth:' + mestre));
  const chave = await crypto.subtle.importKey('raw', await dig('painel:chave:' + mestre), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { id, auth, chave };
}
const marcaConta = n => (n.email ? `e:${n.email}:${n.mestre}` : n.codigo);
/* Chave de recuperação: 20 letras e números sorteados (100 bits), que a pessoa guarda ao criar a conta. No servidor ficam
   dois textos cifrados que ele não abre: a senha-mestre fechada com a chave (rec, para quem esqueceu a senha) e a chave
   fechada com a senha (recK, para os aparelhos da conta mostrarem a chave e refazerem o rec quando a senha muda). */
const novaChaveRec = () => [...crypto.getRandomValues(new Uint8Array(20))].map(x => B32[x & 31]).join('');
async function chaveDoRec(email, rk) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`painel:rec:${email}:${rk}`)));
  return crypto.subtle.importKey('raw', d, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
/* Cópia do suporte: a mesma chave de recuperação fechada com a chave pública do suporte da Chave (ECDH P-256, recAdm). Só o
   arquivo da chave mestra, guardado fora do servidor e do GitHub, abre. Serve para quem perdeu a senha e a chave: o suporte
   confere quem é pelo WhatsApp e manda a chave. A mesma conta está no checkout da landing (comecar/index.html). */
const ADM_PUB = { kty: 'EC', crv: 'P-256', x: 'WkhPwj_Tfnk8sabGeUzfu_IY35aFhU0TFLPLZsAsX7w', y: 'NLQ3yWR3DEfH8q3ZuDd2EeSkocBGxNHjnaJEd5eGnNQ' };
async function copiaSuporte(email, rk) {
  try {
    const pub = await crypto.subtle.importKey('jwk', ADM_PUB, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, eph.privateKey, 256));
    const k = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new Uint8Array([...new TextEncoder().encode('painel:adm:'), ...bits])), 'AES-GCM', false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify({ e: email, k: rk }))));
    return `a1.${b64(new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey)))}.${b64(iv)}.${b64(ct)}`;
  } catch (e) { return ''; } // navegador sem ECDH: segue sem a cópia (a chave da pessoa continua valendo)
}
const pacoteRec = async (email, mestre, rk, chaveConta) => ({ rec: await cifrar(mestre, await chaveDoRec(email, rk)), recK: await cifrar(rk, chaveConta), recAdm: await copiaSuporte(email, rk) });
async function chaves() {
  const marca = marcaConta(nuvem);
  if (!chavesCache || chavesCache.marca !== marca) chavesCache = { marca, ...(nuvem.email ? await chavesDeEmail(nuvem.email, nuvem.mestre) : await chavesDe(nuvem.codigo)) };
  return chavesCache;
}
/* a senha da conta: comprida o bastante e fora das mais batidas (o servidor ainda limita as tentativas) */
const SENHAS_FRACAS = ['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', 'password', 'senha123', 'senha1234', 'qwertyui', 'abcdefgh', 'abc12345', '12341234', 'brasil123'];
function senhaRuim(senha, email) {
  if (senha.length < 8) return 'A senha precisa de 8 letras ou números, ou mais.';
  if (/^\d+$/.test(senha)) return 'Use também letras na senha, não só números.';
  if (SENHAS_FRACAS.includes(senha.toLowerCase()) || senha.toLowerCase() === email.split('@')[0]) return 'Essa senha é fácil demais de adivinhar. Escolha outra.';
  return '';
}
const passaPor = (bytes, fluxo) => new Response(new Blob([bytes]).stream().pipeThrough(fluxo)).arrayBuffer().then(b => new Uint8Array(b));
async function cifrar(txt, chave) {
  let bytes = new TextEncoder().encode(txt), tipo = 'p1';
  if (typeof CompressionStream === 'function') { try { bytes = await passaPor(bytes, new CompressionStream('gzip')); tipo = 'g1'; } catch (e) { /* vai sem comprimir */ } }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, bytes));
  return `${tipo}.${b64(iv)}.${b64(ct)}`;
}
async function decifrar(s, chave) {
  const [tipo, iv, ct] = String(s || '').split('.');
  let bytes;
  try { bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv) }, chave, deB64(ct))); }
  catch (e) { throw new Error('Não consegui abrir os dados guardados na conta.'); }
  if (tipo === 'g1') {
    if (typeof DecompressionStream !== 'function') throw new Error('Atualize o navegador para abrir os dados guardados na conta.');
    bytes = await passaPor(bytes, new DecompressionStream('gzip'));
  }
  return new TextDecoder().decode(bytes);
}

async function api(caminho, { metodo = 'GET', auth, id, corpo, aceitar = [], espera = 30000, lic = false } = {}) {
  const h = {};
  if (auth) { h['x-cofre-auth'] = auth; h['x-cofre-aparelho'] = aparelho(); }
  if (lic && S.pid && S.licenca && !S.exemplo) { h['x-painel'] = S.pid; h['x-licenca'] = S.licenca; } // o servidor confere a assinatura antes do que custa dinheiro ou fica público
  if (id) h['x-cofre-id'] = id;
  if (corpo) h['content-type'] = 'application/json';
  let res;
  try {
    res = await fetch(servidor() + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined, cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(espera) : undefined });
  } catch (e) { throw new Error(navigator.onLine === false ? 'Sem internet agora.' : 'Não consegui falar com o servidor.'); }
  let d = {};
  try { d = await res.json(); } catch (e) { /* sem corpo */ }
  if (res.ok || aceitar.includes(res.status)) return { ...d, status: res.status };
  throw Object.assign(new Error(d.erro || `O servidor respondeu com erro ${res.status}.`), { status: res.status, ...(d.gratisUsado ? { gratisUsado: true } : {}) });
}
/* versão nova no ar: quem deixou a aba aberta vê o aviso para atualizar */
const VERSAO_PAGINA = Number((/[?&]v=(\d+)/.exec(document.querySelector('script[src*="painel.js"]')?.src || '') || [])[1]) || 0;
let versaoVista = Date.now(), versaoNova = false;
async function olharVersao() {
  if (!VERSAO_PAGINA || versaoNova || Date.now() - versaoVista < 15 * 60 * 1000) return;
  versaoVista = Date.now();
  try {
    const html = await (await fetch(location.pathname, { cache: 'no-store' })).text();
    const v = Number((/painel\.js\?v=(\d+)/.exec(html) || [])[1]) || 0;
    if (v > VERSAO_PAGINA) { versaoNova = true; avisoVersao(); }
  } catch (e) { /* sem internet: olha de novo depois */ }
}
function avisoVersao() {
  if ($('#versao-nova')) return;
  document.body.insertAdjacentHTML('beforeend', `<div class="versao-nova" id="versao-nova" role="status"><span>Saiu uma versão nova.</span><button class="btn-mini" type="button" data-a="recarregar">Atualizar agora</button><button class="versao-fechar" type="button" data-a="versao-fechar" aria-label="Fechar o aviso">${ic('x')}</button></div>`);
}
async function conferirServidor() {
  // pagamento: só vale se o servidor assina com uma chave que este painel conhece (senão o código dele não abriria nada)
  // O servidor responde para o painel que pergunta: o pagamento pode estar aberto para todos ou só para o painel de teste.
  const pid = S.pid || '';
  try { const r = await api('/ping' + (pid ? `?p=${pid}` : '')); infoServidor = { ok: !!r.ok, ia: !!r.ia, assistente: !!r.assistente, codigo: !!r.codigo, pagamento: !!r.pagamento && LIC_PUBS.includes(r.licpub), assinatura: !!r.assinatura && LIC_PUBS.includes(r.licpub), teste: !!r.teste, gratis: !!r.gratis && LIC_PUBS.includes(r.licpub), casas: !!r.casas && LIC_PUBS.includes(r.licpub), diasGratis: Math.max(0, Number(r.diasGratis) || 0), pid }; }
  catch (e) { infoServidor = { ok: false, ia: false, codigo: false, pagamento: false, assinatura: false, erro: e.message, pid }; }
  return infoServidor;
}
/* ---------- entrar com o código do e-mail ----------
   O jeito universal de entrar: o e-mail recebe um código de 6 números e o mesmo e-mail abre o painel em qualquer aparelho.
   O servidor guarda a chave de cada conta (fechada com um segredo dele) e devolve ao painel depois do código. */
const codigoLigado = () => !!(infoServidor && infoServidor.ok && infoServidor.codigo);
const corpoTeste = () => (MODO_TESTE ? { teste: true } : {});
async function pedirCodigo(email) {
  if (!infoServidor) await conferirServidor();
  if (!codigoLigado()) throw Object.assign(new Error('A entrada por código ainda não está ligada. Entre com a senha.'), { semCodigo: true });
  await api('/entrar/pedir', { metodo: 'POST', corpo: { email, ...corpoTeste() } });
}
/* o código conferiu: entra na conta (ou cria a conta, se o e-mail é novo). Devolve o que o painel faz em seguida. */
async function confirmarCodigo({ email, codigo, inicio, nome, modo }) {
  const r = await api('/entrar/confirmar', { metodo: 'POST', corpo: { email, codigo, ...corpoTeste() } });
  if (r.precisaSenha) return { precisaSenha: true, email, modo };
  if (r.nova) { // conta nova: nasce com a chave que o servidor mandou, sem senha
    if (inicio || S.boasVindas || S.exemplo) { const s = novoPainel(); s.boasVindas = false; s.perfil.nome = String(nome || '').trim().slice(0, 40); s.perfil.tema = S.perfil.tema; S = s; }
    await criarContaEmail(email, '', r.mestre, false);
    nuvem.semSenha = true; nuvem.codigoOk = true; guardarNuvem();
    return { nova: true };
  }
  await entrarComMestre(email, r.mestre, modo);
  nuvem.codigoOk = true; guardarNuvem();
  return { entrou: true };
}
async function entrarComMestre(email, mestre, modo) {
  if (MODO_TESTE) throw new Error(SEM_NUVEM_TESTE);
  const k = await chavesDeEmail(email, mestre);
  const r = await api(`/cofre/${k.id}`, { auth: k.auth, aceitar: [403, 404, 429] });
  if (r.status === 404) throw new Error('Não achei essa conta. Confira o e-mail.');
  if (r.status === 403) throw new Error('A chave desta conta mudou. Entre com a senha uma vez, ou chame no WhatsApp.');
  if (r.status === 429) throw new Error(MUITAS_SENHAS);
  const remoto = JSON.parse(await decifrar(r.dados, k.chave));
  nuvem = { email, mestre, versao: r.versao, ultimo: Date.now(), erro: '', rec: !!r.recK };
  chavesCache = { marca: marcaConta(nuvem), ...k };
  lsGravar(K_AG, null);
  baseNuvem = remoto;
  guardarNuvem(); guardarBase();
  aplicarNoAparelho(modo === 'juntar' ? paraNuvem(migrar(arrumarMescla(mesclar(undefined, paraNuvem(S), remoto)))) : remoto);
  med.login = true;
  agendarSinc(300);
}
/* a chave da conta vai para o servidor uma vez (e de novo quando a senha muda): é o que deixa entrar só com o código */
async function garantirMestreServ({ forcar = false } = {}) {
  if (!nuvem?.email || nuvem.pausa || !nuvem.mestre || (nuvem.codigoOk && !forcar)) return;
  if (!infoServidor) await conferirServidor();
  if (!codigoLigado()) return;
  const k = await chaves();
  const r = await api(`/cofre/${k.id}/mestre`, { metodo: 'PUT', auth: k.auth, corpo: { mestre: nuvem.mestre }, aceitar: [428] });
  if (r.status === 428) return; // a conta ainda não confirmou o e-mail: liga na primeira vez que entrar com o código
  nuvem.codigoOk = true; guardarNuvem();
}

/* --- juntar as mudanças: base (última sincronizada), local e remoto --- */
function mesmo(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && mesmo(a[k], b[k]));
}
const ehObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const listaComIds = xs => Array.isArray(xs) && xs.every(x => ehObj(x) && typeof x.id === 'string');
function mesclar(b, l, r) {
  if (mesmo(l, r)) return l;
  if (b !== undefined && mesmo(b, l)) return r;
  if (b !== undefined && mesmo(b, r)) return l;
  if (listaComIds(l) && listaComIds(r)) return mesclarLista(listaComIds(b) ? b : [], l, r);
  if (ehObj(l) && ehObj(r)) {
    const bo = ehObj(b) ? b : null, out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const bv = bo ? bo[k] : undefined;
      if (k in l && k in r) out[k] = mesclar(bv, l[k], r[k]);
      else { const v = k in l ? l[k] : r[k]; if (!(bo && k in bo && mesmo(bv, v))) out[k] = v; } // apagado de um lado e intocado do outro: fica apagado
    }
    return out;
  }
  return l; // mexeram no mesmo valor nos dois aparelhos: vale o deste
}
function mesclarLista(b, l, r) {
  const B = new Map(b.map(x => [x.id, x])), L = new Map(l.map(x => [x.id, x])), R = new Map(r.map(x => [x.id, x])), out = [];
  for (const id of [...L.keys(), ...[...R.keys()].filter(k => !L.has(k))]) {
    const bx = B.get(id), lx = L.get(id), rx = R.get(id);
    if (lx && rx) { out.push(venceuDeUmLado(bx, lx, rx, mesclar(bx, lx, rx))); continue; }
    const so = lx || rx;
    if (bx && mesmo(bx, so)) continue; // apagado num aparelho e não mexido no outro
    out.push(so); // novo, ou mudado num lado e apagado no outro: guarda
  }
  return out;
}
/* Uma pré-reserva vence sozinha quando o prazo acaba, em cada aparelho. Se o outro aparelho fez alguma coisa com ela
   (confirmou porque o sinal caiu, cancelou, mudou o prazo), vale o que a pessoa fez, não o vencimento automático.
   Sem isso, o aparelho que ficou dias fechado desfaz a confirmação e libera as datas de uma reserva já paga. */
function venceuDeUmLado(b, l, r, junto) {
  if (!ehObj(b) || !ehObj(l) || !ehObj(r) || !ehObj(junto) || b.status !== 'pre') return junto;
  const auto = x => x.status === 'expirada' && !!x.expirouEm, mexeu = x => !mesmo(b, x);
  const humano = auto(l) && !auto(r) && mexeu(r) ? r : auto(r) && !auto(l) && mexeu(l) ? l : null;
  if (!humano) return junto;
  const out = { ...junto, status: humano.status, prazo: humano.prazo };
  if ('expirouEm' in humano) out.expirouEm = humano.expirouEm; else delete out.expirouEm;
  if (humano.prazo === undefined) delete out.prazo;
  return out;
}
/* a mesma reserva do Airbnb trazida por dois aparelhos ao mesmo tempo vira uma só */
function arrumarMescla(s) {
  const vistos = new Map();
  s.reservas = (s.reservas || []).filter(r => {
    if (!r.uid) return true;
    const k = `${r.imovel}|${r.uid}`, outra = vistos.get(k);
    if (!outra) { vistos.set(k, r); return true; }
    if (!outra.total && r.total) Object.assign(outra, r, { id: outra.id });
    return false;
  });
  return s;
}
const paraNuvem = s => { const o = JSON.parse(JSON.stringify(s)); for (const k of SO_DO_APARELHO) delete o[k]; return o; };
function aplicarNoAparelho(alvo) {
  S = migrar(JSON.parse(JSON.stringify(alvo))); // cópia: a base guardada não pode mudar junto com o painel
  S.boasVindas = false;
  aplicando = true; salvar(); aplicando = false;
  render();
}

/* ---------- Escola Chave: o curso de brinde (pasta escola/) ----------
   A escola é outra página, no mesmo endereço. Ela guarda o progresso em K_ESCOLA ({ E, em, de }) e o painel leva para
   S.escola, que vai para a conta com o resto: a mescla de sempre junta as aulas feitas em cada aparelho.
   de: 'escola' = mudança feita na escola que o painel ainda não pegou; de: 'painel' = o que o painel tem (da conta).
   A escola manda junto a versão do painel em que se baseou (base): o painel JUNTA (mescla de três vias), não substitui.
   Assim uma escola parada há horas (aba esquecida, página guardada pelo botão de voltar) não apaga o que veio de outro
   aparelho depois. A escola só lê o painel: o nome do perfil, o exemplo e o código de liberação, que ela confere sozinha. */
const K_ESCOLA = PREFIXO + 'escola', K_ESCOLA_PASSE = PREFIXO + 'escola:acesso', K_ESCOLA_SINC = PREFIXO + 'escola:sinc';
const ESCOLA_AULAS = 54, ESCOLA_FERRAMENTAS = 27, ESCOLA_VALOR = 96.5;
let escolaVista = 0;
function pegarEscola() { // a escola mudou o progresso neste aparelho: entra em S (e a nuvem leva para os outros)
  const k = lerJSON(lsLer(K_ESCOLA));
  if (!k || k.de !== 'escola' || !ehObj(k.E) || !(Number(k.em) > escolaVista)) return false;
  escolaVista = Number(k.em);
  if (S.boasVindas || (k.pid && S.pid && k.pid !== S.pid)) return false; // o progresso de outro painel neste aparelho não entra
  const junto = ehObj(S.escola) ? mesclar(ehObj(k.base) ? k.base : undefined, k.E, S.escola) : k.E; // sem base (escola antiga), só junta
  if (mesmo(junto, S.escola)) return false;
  S.escola = JSON.parse(JSON.stringify(junto));
  return true;
}
function darEscola() { // o progresso que está em S (veio da conta, de um backup ou de outro aparelho) vai para a escola ver
  if (S.boasVindas || S.exemplo) return;
  const k = lerJSON(lsLer(K_ESCOLA));
  if (k && k.de === 'escola' && Number(k.em) > escolaVista) { agendarSinc(800); return; } // a escola mexeu no meio do caminho: o painel pega primeiro
  if (!ehObj(S.escola)) { if (k && k.de === 'painel') lsGravar(K_ESCOLA, null); return; } // painel zerado ou outra conta: o progresso velho sai
  if (k && ehObj(k.E) && k.pid === S.pid && mesmo(k.E, S.escola)) return;
  const em = Date.now();
  lsGravar(K_ESCOLA, JSON.stringify({ v: 1, E: S.escola, em, de: 'painel', pid: S.pid || '' }));
  escolaVista = em;
}
function escolaMudou() { // a escola gravou (outra aba, ou a pessoa voltou da escola para o painel)
  if (!pronto) return;
  if (!pegarEscola()) { darEscola(); return; } // a escola não trouxe nada novo, mas pode não ter visto o que veio da conta
  salvar();
  if (!dlg.open && ui.aba === 'inicio') render();
}
/* tirar do aparelho tudo o que a escola guardou (sair da conta, apagar tudo): o progresso, o do aparelho e as fotos */
function limparEscolaAqui() {
  for (const k of [K_ESCOLA, K_ESCOLA_PASSE, K_ESCOLA_SINC, K_ESCOLA + ':aparelho', K_ESCOLA + ':antes']) lsGravar(k, null);
  try { indexedDB.deleteDatabase('escola'); } catch (e) { /* sem IndexedDB */ }
}
/* A escola sem painel aberto neste aparelho abre o painel escondido (?sinc-escola) para levar o progresso para a conta.
   Ele pega o progresso, sincroniza e avisa a escola. Nada aparece na tela. Se depois uma aba velha do painel volta
   (botão de voltar, aba congelada no celular), ela recarrega: senão gravaria por cima o que ficou para trás. */
const SINC_ESCOLA = new URLSearchParams(location.search).has('sinc-escola') && window.parent !== window;
async function sincParaEscola() {
  const fim = r => { try { parent.postMessage({ chave: 'sinc-escola', r }, location.origin); } catch (e) { /* a escola fecha sozinha */ } };
  try {
    S = await carregar();
    if (S.boasVindas || S.exemplo || MODO_TESTE) return fim('sem-painel');
    await carregarNuvem();
    pronto = true;
    const veio = pegarEscola();
    aplicando = true; await salvar(); aplicando = false;
    if (!nuvem || nuvem.pausa) return fim('sem-conta');
    await sincronizar();
    lsGravar(K_ESCOLA_SINC, JSON.stringify({ em: S.salvoEm || Date.now() }));
    fim(nuvem && !nuvem.erro ? (veio ? 'ok' : 'igual') : 'erro');
  } catch (e) { fim('erro'); }
}
const painelFicouVelho = () => { const m = lerJSON(lsLer(K_ESCOLA_SINC)); return !SINC_ESCOLA && pronto && !dlg.open && !!m && Number(m.em) > (S.salvoEm || 0); };
if ('BroadcastChannel' in window && !SINC_ESCOLA) { // "tem painel aberto aqui?": com ele aberto, a escola não precisa do escondido
  try { const bc = new BroadcastChannel(PREFIXO + 'painel'); bc.onmessage = e => { if (e.data && e.data.quem && pronto && !S.boasVindas) bc.postMessage({ eu: e.data.quem }); /* aba congelada não responde a tempo: aí vale o escondido */ }; } catch (e) { /* sem canal: a escola abre o escondido */ }
}
const linkEscola = () => `${RAIZ_APP}escola/${MODO_TESTE ? '?teste' : ''}`;
function cartaoEscola() {
  const e = ehObj(S.escola) ? S.escola : {}, total = Number(e.total) || ESCOLA_AULAS;
  const feitas = Math.min(total, ehObj(e.feitas) ? Object.keys(e.feitas).length : 0), certs = ehObj(e.provas) ? Object.values(e.provas).filter(p => (Number(p?.nota) || 0) >= 4).length : 0;
  const amostra = S.exemplo || MODO_TESTE, comecou = feitas > 0 || !!e.ultimo;
  const vale = amostra || liberado();
  const estado = amostra ? `${MODO_TESTE ? 'Na versão de teste' : 'No exemplo'}, a abertura e a aula <b>1.1</b> ficam abertas.`
    : !vale ? (comecou || S.licenca ? 'O curso volta junto com a assinatura, com o seu progresso guardado.' : 'O curso abre junto com a assinatura, já nos 15 dias grátis.')
    : feitas >= total ? `As <b>${total}</b> aulas estão feitas${certs ? `, com <b>${certs}</b> ${certs === 1 ? 'certificado' : 'certificados'}` : ''}.`
    : comecou ? `<b>${feitas}</b> de <b>${total}</b> aulas feitas${certs ? `, <b>${certs}</b> ${certs === 1 ? 'certificado' : 'certificados'}` : ''}` : `<b>${total}</b> aulas curtas, no seu ritmo`;
  return `<section class="escola-cartao" aria-labelledby="ec-t"><a class="ec" href="${linkEscola()}">
    <span class="ec-img"><img src="${RAIZ_APP}img/escola-cartao.webp" alt="" width="720" height="900" loading="lazy" decoding="async">
      <span class="ec-etq" aria-hidden="true"><span class="ec-etq-i">Escola Chave</span><span class="ec-etq-v">vale <b>R$&nbsp;${numP(ESCOLA_VALOR)}</b></span></span></span>
    <span class="ec-txt"><span class="ec-rot">Seu curso de brinde</span>
      <span class="ec-t" id="ec-t">Escola Chave</span>
      <span class="ec-d">9 cursos para entender o mundo da casa de temporada e aplicar no mesmo dia: preço, anúncio, fotos, reserva direta, golpe, imposto, condomínio e este painel, tela por tela.</span>
      <span class="ec-tem"><span><b>${ESCOLA_AULAS}</b> aulas</span><span><b>${ESCOLA_FERRAMENTAS}</b> ferramentas</span><span>provas</span></span>
      <span class="ec-cert">${ic('selo')}Certificado com o seu nome</span>
      <span class="ec-vale">Vale R$&nbsp;${numP(ESCOLA_VALOR)} e vem de brinde ${amostra ? 'com a assinatura do Chave, inclusive nos 15 dias grátis' : 'com a sua assinatura'}.</span>
      ${!amostra && vale && comecou ? `<span class="ec-barra" role="img" aria-label="${feitas} de ${total} aulas feitas"><i style="width:${Math.max(2, feitas / total * 100).toFixed(1)}%"></i></span>` : ''}
      <span class="ec-pe"><span class="ec-estado">${estado}</span><span class="ec-bt">${ic('play')}${amostra ? 'Ver a amostra' : !vale ? 'Ver a escola' : comecou && feitas < total ? 'Continuar o curso' : feitas >= total ? 'Abrir a escola' : 'Começar o curso'}</span></span>
    </span></a></section>`;
}

function guardarNuvem() {
  const txt = nuvem ? JSON.stringify(nuvem) : null;
  lsGravar(K_NUVEM, txt);
  idbGravar(txt || '', K_NUVEM).catch(() => {});
}
function guardarBase() { idbGravar(baseNuvem ? JSON.stringify(baseNuvem) : '', K_BASE).catch(() => {}); }
async function carregarNuvem() {
  if (MODO_TESTE) return; // a versão de teste fica só neste aparelho: sem conta, sem IA e sem links
  let n = lerJSON(lsLer(K_NUVEM));
  if (!n) { try { n = lerJSON(await comPrazo(idbLer(K_NUVEM), 2000)); } catch (e) { /* sem IndexedDB */ } }
  const codigo = limparCodigo(n?.codigo), email = limparEmail(n?.email);
  if (!n || (!codigo && !(email && typeof n.mestre === 'string' && n.mestre.length > 20))) return;
  nuvem = { ...(codigo ? { codigo } : { email, mestre: n.mestre }), versao: Number(n.versao) || 0, ultimo: Number(n.ultimo) || 0, erro: String(n.erro || ''), ...(n.pausa ? { pausa: true } : {}), ...(typeof n.rec === 'boolean' ? { rec: n.rec } : {}), ...(n.codigoOk ? { codigoOk: true } : {}), ...(n.semSenha ? { semSenha: true } : {}) };
  try { baseNuvem = lerJSON(await comPrazo(idbLer(K_BASE), 2000)); } catch (e) { baseNuvem = null; }
}

function agendarSinc(ms = 2000) {
  if (!nuvem) return;
  clearTimeout(sinc.timer);
  sinc.timer = setTimeout(() => { sincronizar(); }, ms);
}
/* ---------- o que o Chave conta do uso (termos, 10.12) ----------
   Vai para o Chave, junto com a sincronização: o contato do dono, QUANTAS casas, calendários e reservas existem e quais telas
   foram abertas. Nunca vai nome de casa, hóspede, valor ou data. Só de quem aceitou os termos que explicam isso; o exemplo e a
   versão de teste não contam. No máximo a cada 10 minutos, e falha calada: ninguém espera por isto. */
const K_NAO_CONTAR = PREFIXO + 'nao-contar', TELA_USO = a => (a.startsWith('v-') ? 'vendas' : a);
const med = { uso: {}, tela: '', em: 0, login: false, indo: false };
function contarTela(aba) {
  if (S.exemplo || S.boasVindas || MODO_TESTE || !pronto) return;
  const t = TELA_USO(aba);
  if (t === med.tela) return;
  med.tela = t; med.uso[t] = (med.uso[t] || 0) + 1;
}
async function medir() {
  if (MODO_TESTE || S.exemplo || S.boasVindas || !nuvem?.email || !aceitou() || med.indo || (!med.login && Date.now() - med.em < 10 * 60 * 1000)) return;
  const uso = med.uso, login = med.login, asn = S.assinaAuto?.pid === S.pid ? S.assinaAuto.id : '';
  med.indo = true; med.uso = {}; med.login = false; med.em = Date.now();
  try {
    const k = await chaves();
    await api(`/cofre/${k.id}/medida`, { metodo: 'POST', auth: k.auth, corpo: {
      painel: S.pid || '', login, uso, ...(asn ? { ref: asn } : {}), ...(lsLer(K_NAO_CONTAR) ? { interno: true } : {}),
      contato: { nome: S.perfil.nome || '', email: nuvem.email, whatsapp: S.perfil.fone || '' },
      contagens: { casas: S.imoveis.length, calendarios: S.imoveis.reduce((t, im) => t + (im.calendarios || []).length, 0), reservas: S.reservas.length },
    } });
  } catch (e) { for (const [t, n] of Object.entries(uso)) med.uso[t] = (med.uso[t] || 0) + n; med.login ||= login; } // sem internet ou servidor antigo: fica para a próxima
  finally { med.indo = false; }
}
const ADIADO = 'adiado';
function sincronizar() {
  if (!nuvem || nuvem.pausa || !pronto || S.boasVindas || S.exemplo) return Promise.resolve();
  if (sinc.rodando) { sinc.pendente = true; return sinc.rodando; }
  clearTimeout(sinc.timer);
  if (pegarEscola()) { aplicando = true; salvar(); aplicando = false; } // o progresso da escola entra na mesma ida à conta
  mostrarEstadoNuvem();
  sinc.rodando = (async () => {
    try { await passoSinc(); if (nuvem) { nuvem.erro = ''; nuvem.ultimo = Date.now(); } }
    catch (e) {
      if (e.message === ADIADO) sinc.pendente = true;
      else if (nuvem && nuvem.email && e.status === 403) { nuvem.pausa = true; nuvem.erro = 'A senha desta conta mudou em outro aparelho. Entre de novo com a senha nova.'; if (!dlg.open) setTimeout(render, 0); }
      else if (nuvem && nuvem.email && e.apagada) { // apagaram a conta em outro aparelho: este fica com o que tem, fora da conta
        desligarNuvem(); toast('A conta foi apagada em outro aparelho. O painel continua guardado neste aparelho.');
        if (!dlg.open) setTimeout(render, 0);
      }
      else if (nuvem) nuvem.erro = e.message || 'Não sincronizou.';
    }
    finally {
      if (nuvem) guardarNuvem();
      sinc.rodando = null; mostrarEstadoNuvem();
      if (sinc.pendente && nuvem && !dlg.open) { sinc.pendente = false; agendarSinc(400); } // com folha aberta, espera ela fechar
    }
    if (nuvem && !nuvem.erro) { publicarAgendas().catch(() => {}); publicarPublicos().then(() => buscarRespostas()).catch(() => {}); encherPool().catch(() => {}); registrarIndicacao().catch(() => {}); garantirMestreServ().catch(() => {}); medir().catch(() => {}); }
  })();
  return sinc.rodando;
}
async function passoSinc() {
  const k = await chaves();
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const r = await api(`/cofre/${k.id}?desde=${nuvem.versao || 0}`, { auth: k.auth, aceitar: [404] });
    if (!nuvem) return; // desligaram a nuvem no meio do caminho
    if (nuvem.email && r.status === 200 && 'recK' in r && nuvem.rec !== !!r.recK) { nuvem.rec = !!r.recK; guardarNuvem(); }
    if (nuvem.email && r.status === 200 && r.recK && r.adm === false && !copiaFeita) { copiaFeita = true; darCopiaSuporte(r.recK).catch(() => { copiaFeita = false; }); }
    if (r.status === 404 && nuvem.versao > 0) throw Object.assign(new Error('Esta conta foi apagada da nuvem. Desligue este aparelho em Ajustes.'), { apagada: true });
    const versaoR = r.status === 404 ? 0 : r.versao;
    const remoto = r.dados ? JSON.parse(await decifrar(r.dados, k.chave)) : null;
    if (!nuvem) return;
    const local = paraNuvem(S);
    const alvo = remoto ? paraNuvem(migrar(arrumarMescla(mesclar(baseNuvem ?? undefined, local, remoto)))) : local;
    if (!mesmo(alvo, local)) {
      if (dlg.open) throw new Error(ADIADO); // não troca os dados por baixo de uma folha aberta
      aplicarNoAparelho(alvo);
    }
    const naNuvem = remoto ?? (r.status === 404 ? null : baseNuvem);
    if (naNuvem && mesmo(alvo, naNuvem)) { nuvem.versao = versaoR; baseNuvem = alvo; guardarBase(); return; }
    const env = await api(`/cofre/${k.id}`, { metodo: 'PUT', auth: k.auth, corpo: { base: versaoR, dados: await cifrar(JSON.stringify(alvo), k.chave) }, aceitar: [409] });
    if (env.status === 409) continue; // outro aparelho gravou no meio do caminho: busca de novo
    if (!nuvem) return;
    nuvem.versao = env.versao; baseNuvem = alvo; guardarBase();
    return;
  }
  throw new Error('Muitas mudanças ao mesmo tempo. Tento de novo daqui a pouco.');
}

const JA_EXISTE = 'Já existe uma conta com esse e-mail. Se ela é sua, feche aqui e toque em "Já tenho conta".';
const MUITAS_SENHAS = 'Muitas tentativas com a senha errada. Espere 15 minutos e tente de novo.';
const FORA_DE_DIA = 'Chegaram mudanças de outro aparelho que ainda não entraram neste. Feche esta janela, toque em Sincronizar agora e tente de novo.';
const SEM_NUVEM_TESTE = 'Na versão de teste não tem conta na nuvem: o que você anota fica só neste aparelho. A conta, a IA e os links funcionam no painel de verdade.';
async function criarContaEmail(email, senha, mestre = '', comRec = true) {
  if (MODO_TESTE) throw new Error(SEM_NUVEM_TESTE);
  if (S.exemplo) throw new Error('Comece o seu painel antes de criar a conta: o exemplo não vai para a conta.');
  mestre ||= await mestreDe(email, senha);
  const k = await chavesDeEmail(email, mestre), dados = paraNuvem(S);
  const r = await api(`/cofre/${k.id}`, { metodo: 'PUT', auth: k.auth, corpo: { base: 0, dados: await cifrar(JSON.stringify(dados), k.chave) }, aceitar: [403, 409, 429] });
  if (r.status === 403 || r.status === 409) throw new Error(JA_EXISTE);
  if (r.status === 429) throw new Error(MUITAS_SENHAS);
  nuvem = { email, mestre, versao: r.versao, ultimo: Date.now(), erro: '', rec: false };
  chavesCache = { marca: marcaConta(nuvem), ...k }; baseNuvem = dados;
  guardarNuvem(); guardarBase(); lsGravar(K_AG, null);
  if (!comRec) return ''; // conta que entra pelo código do e-mail: não precisa de chave de recuperação
  // a chave de recuperação nasce junto; se o servidor falhar agora, o painel pede para criar depois (Ajustes e Início)
  try { const rk = novaChaveRec(); await api(`/cofre/${k.id}/rec`, { metodo: 'PUT', auth: k.auth, corpo: await pacoteRec(email, mestre, rk, k.chave) }); nuvem.rec = true; guardarNuvem(); return rk; }
  catch (e) { return ''; }
}
async function entrarComEmail(email, senha, modo) {
  if (MODO_TESTE) throw new Error(SEM_NUVEM_TESTE);
  const mestre = await mestreDe(email, senha), k = await chavesDeEmail(email, mestre);
  const r = await api(`/cofre/${k.id}`, { auth: k.auth, aceitar: [403, 404, 429] });
  if (r.status === 404) throw new Error('Não achei conta com esse e-mail. Confira se digitou igual ao do cadastro.');
  if (r.status === 403) throw new Error('A senha não confere com a desta conta.');
  if (r.status === 429) throw new Error(MUITAS_SENHAS);
  const remoto = JSON.parse(await decifrar(r.dados, k.chave));
  nuvem = { email, mestre, versao: r.versao, ultimo: Date.now(), erro: '', rec: !!r.recK };
  if (r.recK && r.adm === false && !copiaFeita) { copiaFeita = true; setTimeout(() => darCopiaSuporte(r.recK).catch(() => { copiaFeita = false; }), 0); }
  chavesCache = { marca: marcaConta(nuvem), ...k };
  lsGravar(K_AG, null);
  baseNuvem = remoto;
  guardarNuvem(); guardarBase();
  aplicarNoAparelho(modo === 'juntar' ? paraNuvem(migrar(arrumarMescla(mesclar(undefined, paraNuvem(S), remoto)))) : remoto);
  med.login = true;
  agendarSinc(300);
}
/* a senha nova cifra tudo de novo. Só dá para trocar de um aparelho que ainda está na conta (é ele que tem a chave atual). */
async function trocarSenha(senha) {
  await sincronizar();
  if (!nuvem || nuvem.erro) throw new Error(nuvem?.erro || 'Este aparelho não está em uma conta.');
  const k = await chaves(), mestre = await mestreDe(nuvem.email, senha), kn = await chavesDeEmail(nuvem.email, mestre), dados = paraNuvem(S);
  // a chave de recuperação continua a mesma: só o que ela abre muda para a senha nova
  const atual = await api(`/cofre/${k.id}?desde=${nuvem.versao || 0}`, { auth: k.auth });
  const rk = atual.recK ? await decifrar(atual.recK, k.chave) : '';
  const r = await api(`/cofre/${k.id}/senha`, { metodo: 'PUT', auth: k.auth, corpo: { nova: kn.auth, base: nuvem.versao, dados: await cifrar(JSON.stringify(dados), kn.chave), ...(rk ? await pacoteRec(nuvem.email, mestre, rk, kn.chave) : {}) }, aceitar: [409] });
  if (r.status === 409) throw new Error(FORA_DE_DIA);
  nuvem.mestre = mestre; nuvem.versao = r.versao; nuvem.rec = !!rk;
  chavesCache = { marca: marcaConta(nuvem), ...kn }; baseNuvem = dados;
  guardarNuvem(); guardarBase();
  garantirMestreServ({ forcar: true }).catch(() => {}); // a chave nova vai para o servidor, para o código do e-mail continuar entrando
}
/* A senha mudou em outro aparelho: este entra de novo com a nova e segue de onde parou (a base dele continua valendo).
   Quem chama fecha a folha e sincroniza em seguida: com a folha aberta, o que veio dos outros aparelhos esperaria. */
async function reentrar(senha) {
  const email = nuvem.email, mestre = await mestreDe(email, senha), k = await chavesDeEmail(email, mestre);
  const r = await api(`/cofre/${k.id}?desde=${nuvem.versao || 0}`, { auth: k.auth, aceitar: [403, 404, 429] });
  if (r.status === 403) throw new Error('A senha não confere com a desta conta.');
  if (r.status === 429) throw new Error(MUITAS_SENHAS);
  if (!nuvem || nuvem.email !== email) return;
  if (r.status === 404) { desligarNuvem(); throw Object.assign(new Error('Esta conta foi apagada em outro aparelho. O painel continua guardado neste aparelho.'), { semConta: true }); }
  nuvem.mestre = mestre; nuvem.erro = ''; delete nuvem.pausa;
  chavesCache = { marca: marcaConta(nuvem), ...k };
  guardarNuvem();
  garantirMestreServ({ forcar: true }).catch(() => {});
}
/* Sair da conta neste aparelho: o painel sai daqui (continua na conta) e o aparelho volta para a tela de início.
   A liberação lembrada no aparelho sai junto: ela mora na conta e volta quando a pessoa entra de novo. */
function sairDaConta() {
  const tema = S.perfil.tema;
  desligarNuvem(); largarPedido();
  for (const k of [K_LIC, K_CAL]) lsGravar(k, null);
  limparEscolaAqui(); // o progresso da escola mora na conta e volta quando a pessoa entra de novo; as fotos das ferramentas saem do aparelho
  S = vazio(); S.boasVindas = true; S.perfil.tema = tema;
  LIC.k = null;
  salvar();
  irPara('inicio');
}
/* Antes de sair, tudo o que está neste aparelho precisa estar na conta. A pergunta muda quando não está, e a conferência
   se repete na hora de sair, porque entre a pergunta e o toque pode ter entrado uma mudança. */
const tudoNaConta = () => !!nuvem && !nuvem.pausa && !nuvem.erro && mesmo(paraNuvem(S), baseNuvem);
async function pedirSaida(b) {
  if (!nuvem?.email || b?.disabled) return;
  if (b) b.disabled = true;
  if (!nuvem.pausa) await sincronizar();
  if (b) b.disabled = false;
  if (!nuvem) return render(); // a conta tinha sido apagada em outro aparelho
  const emDia = tudoNaConta();
  const falta = nuvem.pausa ? 'A senha da conta mudou em outro aparelho e este não sincroniza desde então. <b>Se sair agora, o que foi anotado aqui depois disso se perde.</b> Para não perder, volte e toque em Entrar de novo.'
    : `As últimas mudanças deste aparelho ainda não subiram para a conta${nuvem.erro ? ` (${esc(nuvem.erro)})` : ''}. <b>Se sair agora, elas se perdem.</b>`;
  confirmar('Sair da conta neste aparelho?', emDia ? 'O painel sai deste aparelho e continua guardado na conta. Para voltar, você entra com o e-mail e a senha. <b>Confira se você tem a senha ou a chave de recuperação</b> antes de sair: sem nenhuma das duas, não dá para entrar de novo.' : falta,
    emDia ? 'Sair' : 'Sair mesmo assim', async () => {
      if (emDia) { await sincronizar(); if (nuvem && !tudoNaConta()) return pedirSaida(); }
      if (nuvem) { sairDaConta(); toast('Você saiu da conta neste aparelho.'); } else render();
    });
}
/* Conta antiga, do código de 20 letras, vira conta com e-mail e senha. A antiga sai do ar (os links de agenda são dela e
   precisam ficar livres para a nova) e os dados deste aparelho sobem para a nova. Em qualquer ponto, o aparelho tem tudo. */
async function migrarParaEmail(email, senha) {
  await sincronizar();
  if (!nuvem || nuvem.erro) throw new Error(nuvem?.erro || 'Este aparelho não está em uma conta.');
  const k = await chaves();
  // Com esta janela aberta, o que veio de outro aparelho espera para entrar: apagar a conta antiga agora perderia essas mudanças.
  // (O que mudou só neste aparelho não corre risco: é daqui que os dados sobem para a conta nova.)
  const emDia = await api(`/cofre/${k.id}?desde=${nuvem.versao || 0}`, { auth: k.auth });
  if (!emDia.igual) throw new Error(FORA_DE_DIA);
  const mestre = await mestreDe(email, senha), kn = await chavesDeEmail(email, mestre);
  const livre = await api(`/cofre/${kn.id}`, { auth: kn.auth, aceitar: [403, 404, 429] });
  if (livre.status === 429) throw new Error(MUITAS_SENHAS);
  if (livre.status !== 404) throw new Error(JA_EXISTE);
  await api(`/cofre/${k.id}`, { metodo: 'DELETE', auth: k.auth });
  desligarNuvem();
  try { return await criarContaEmail(email, senha, mestre); }
  catch (e) { throw Object.assign(new Error(`A conta do código saiu do ar, mas a nova não foi criada: ${e.message} O painel continua guardado neste aparelho. Toque em Criar conta para tentar de novo.`), { semConta: true }); }
}
/* Esqueci a senha: a chave de recuperação abre a senha-mestre guardada (rec); com ela o painel lê a conta, cifra tudo de novo
   com a senha nova e refaz o rec, numa ida só ao servidor. A chave continua a mesma. */
async function recuperarConta(email, rk, senha, modo) {
  const id = (await chavesDeEmail(email, '-')).id; // o número da conta sai só do e-mail
  const r = await api(`/cofre/${id}/rec`, { aceitar: [404, 429] });
  if (r.status === 404) throw new Error('Não achei chave de recuperação para esse e-mail. Confira o e-mail ou chame no WhatsApp.');
  if (r.status === 429) throw new Error('Muitas tentativas hoje com esta conta. Tente de novo amanhã ou chame no WhatsApp.');
  let velho;
  try { velho = await decifrar(r.rec, await chaveDoRec(email, rk)); } catch (e) { throw new Error('A chave de recuperação não confere com este e-mail. Confira as letras.'); }
  const k = await chavesDeEmail(email, velho);
  const atual = await api(`/cofre/${k.id}`, { auth: k.auth, aceitar: [403, 404, 429] });
  if (atual.status !== 200) throw new Error(atual.status === 429 ? MUITAS_SENHAS : 'Não consegui abrir a conta com essa chave. Chame no WhatsApp.');
  const remoto = JSON.parse(await decifrar(atual.dados, k.chave));
  const mestre = await mestreDe(email, senha), kn = await chavesDeEmail(email, mestre);
  const t = await api(`/cofre/${k.id}/senha`, { metodo: 'PUT', auth: k.auth, corpo: { nova: kn.auth, base: atual.versao, dados: await cifrar(JSON.stringify(remoto), kn.chave), ...(await pacoteRec(email, mestre, rk, kn.chave)) }, aceitar: [409] });
  if (t.status === 409) throw new Error('A conta mudou agora mesmo em outro aparelho. Tente de novo.');
  nuvem = { email, mestre, versao: t.versao, ultimo: Date.now(), erro: '', rec: true };
  chavesCache = { marca: marcaConta(nuvem), ...kn };
  lsGravar(K_AG, null);
  baseNuvem = remoto;
  guardarNuvem(); guardarBase();
  aplicarNoAparelho(modo === 'juntar' ? paraNuvem(migrar(arrumarMescla(mesclar(undefined, paraNuvem(S), remoto)))) : remoto);
  agendarSinc(300);
  garantirMestreServ({ forcar: true }).catch(() => {});
}
let copiaFeita = false;
async function darCopiaSuporte(recK) { // conta criada antes da cópia do suporte: refaz o pacote com a mesma chave
  const k = await chaves(), rk = await decifrar(recK, k.chave);
  await api(`/cofre/${k.id}/rec`, { metodo: 'PUT', auth: k.auth, corpo: await pacoteRec(nuvem.email, nuvem.mestre, rk, k.chave) });
}
async function lerChaveRec() {
  const k = await chaves(), r = await api(`/cofre/${k.id}?desde=${nuvem.versao || 0}`, { auth: k.auth });
  nuvem.rec = !!r.recK; guardarNuvem();
  return r.recK ? decifrar(r.recK, k.chave) : '';
}
async function gerarChaveRec() {
  const k = await chaves(), rk = novaChaveRec();
  await api(`/cofre/${k.id}/rec`, { metodo: 'PUT', auth: k.auth, corpo: await pacoteRec(nuvem.email, nuvem.mestre, rk, k.chave) });
  nuvem.rec = true; guardarNuvem();
  return rk;
}
function desligarNuvem() {
  clearTimeout(sinc.timer);
  nuvem = null; baseNuvem = null; chavesCache = null;
  guardarNuvem(); guardarBase(); lsGravar(K_AG, null);
}
function mostrarEstadoNuvem() {
  const el = $('#nuvem-estado'); if (!el) return;
  const e = estadoNuvem();
  el.className = `estado-nuvem e-${e.k}`; el.querySelector('span').textContent = e.txt;
}
function quando(ms) {
  if (!ms) return '';
  const d = new Date(ms), dia = iso(d), hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (Date.now() - ms < 90 * 1000) return 'agora há pouco';
  return dia === hoje() ? `hoje às ${hm}` : dia === addDias(hoje(), -1) ? `ontem às ${hm}` : `${rotData(dia)} às ${hm}`;
}
// "em 20 dez às 14:00", mas "hoje às 14:00" e "agora há pouco", sem o "em"
const emQuando = ms => { const q = quando(ms); return /^\d/.test(q) ? `em ${q}` : q; };
function estadoNuvem() {
  if (!nuvem) return { k: 'off', txt: 'Desligada' };
  if (sinc.rodando) return { k: 'vai', txt: 'Sincronizando…' };
  if (nuvem.erro) return { k: 'erro', txt: nuvem.erro };
  return { k: 'ok', txt: nuvem.ultimo ? `Sincronizado ${quando(nuvem.ultimo)}` : 'Ligada' };
}
const linkConvite = () => `${location.origin}${location.pathname}#entrar=${fmtCodigo(nuvem.codigo)}`;

/* --- agendas: o painel vira um calendário (.ics) que o Airbnb e o Booking leem --- */
async function publicarAgendas() {
  if (!nuvem || S.exemplo) return;
  // cada casa ganha o link sozinha, assim que a conta existe: o dono só copia e cola nas plataformas
  const semLink = S.imoveis.filter(im => !im.agenda);
  if (semLink.length) { for (const im of semLink) im.agenda = novoToken(); salvar(); if (!dlg.open) render(); }
  const k = await chaves(), corte = addDias(hoje(), -1), agendas = {};
  for (const im of S.imoveis) {
    if (!im.agenda) continue;
    // reservas, bloqueios e pré-reservas dentro do prazo: tudo o que ocupa a casa fecha as datas lá fora
    const eventos = S.reservas.filter(r => ativa(r) && r.imovel === im.id && r.saida >= corte && r.saida > r.entrada)
      .sort((a, b) => a.entrada.localeCompare(b.entrada)).slice(0, 2000).map(r => [r.entrada, r.saida, r.canal || 'outro']);
    agendas[im.agenda] = { nome: 'Painel do imóvel', eventos };
  }
  const marca = `${chavesCache.id}:${hashTexto(JSON.stringify(agendas))}`;
  if (lsLer(K_AG) === marca) return;
  await api(`/cofre/${k.id}/agendas`, { metodo: 'PUT', auth: k.auth, corpo: { agendas } });
  lsGravar(K_AG, marca);
}
const linkAgenda = (im, sem) => `${servidor()}/agenda/${im.agenda}.ics${sem ? `?sem=${sem}` : ''}`;

/* --- páginas públicas: o link do hóspede (uma reserva) e o link da faxineira (uma casa) ---
   O painel publica no servidor, sem cifrar, só o que cada página precisa mostrar (quem abre o link não tem a chave da conta).
   O que chega de volta (os dados que o hóspede preencheu, as saídas que a faxineira marcou) entra no painel sozinho. */
const K_PUB = PREFIXO + 'publicos', K_POOL = PREFIXO + 'publicos:livres';
let pubErro = ''; // a última falha ao publicar os links: aparece nas folhas dos links, nunca some calada
/* o endereço de cada link é sorteado pelo servidor; o aparelho guarda alguns de reserva para criar o link na hora */
// cada endereço guardado vale 30 dias aqui (o servidor guarda por 60): um endereço velho nunca vira link que não abre
function poolDe(id) { try { const x = JSON.parse(lsLer(K_POOL) || '{}'), corte = Date.now() - 30 * 864e5; return x.id === id && Array.isArray(x.t) ? x.t.filter(e => Array.isArray(e) && e[1] > corte).map(e => e[0]) : []; } catch (e) { return []; } }
const gravarPool = (id, t) => { const antes = (() => { try { return JSON.parse(lsLer(K_POOL) || '{}'); } catch (e) { return {}; } })(), em = new Map((antes.id === id && Array.isArray(antes.t) ? antes.t : []).filter(Array.isArray)); lsGravar(K_POOL, JSON.stringify({ id, t: t.map(x => [x, em.get(x) || Date.now()]) })); };
let enchendo = null;
async function encherPool(min = 3) {
  if (!temPublicos() || !liberado()) return [];
  const k = await chaves(); let livres = poolDe(k.id);
  if (livres.length >= min) return livres;
  if (enchendo) return enchendo; // um pedido de cada vez: dois juntos sorteariam endereços à toa
  enchendo = (async () => {
    const r = await api(`/cofre/${k.id}/publicos`, { metodo: 'POST', auth: k.auth, lic: true, corpo: { novos: 5 } });
    const todos = [...poolDe(k.id), ...(r.tokens || [])]; gravarPool(k.id, todos);
    return todos;
  })().finally(() => { enchendo = null; });
  return enchendo;
}
async function tokenLivre() {
  if (!liberado()) throw new Error('Os links do hóspede e da faxineira são para quem assina o Chave.');
  const k = await chaves(); let livres = poolDe(k.id);
  if (!livres.length) livres = await encherPool(1);
  const t = livres.shift(); if (!t) throw new Error('Não consegui criar o link agora. Tente de novo em instantes.');
  gravarPool(k.id, livres); encherPool().catch(() => {});
  return t;
}
const urlPublica = (tipo, token) => `${location.origin}${RAIZ_APP}${tipo}/?t=${token}`;
const primeiroNomeDono = () => String(S.perfil.nome || '').trim().split(/\s+/)[0] || '';
const msgFaxineira = im => `Oi! Este é o link das limpezas de ${im.nome}: ${urlPublica('f', im.linkF)}\n\nNele você vê as próximas saídas. Quando terminar uma limpeza, toque em "Marcar como feita" e mande as fotos por lá.`;
const temPublicos = () => !!(nuvem && nuvem.email && !nuvem.pausa && !S.exemplo && !MODO_TESTE);
const tirarDoAr = (...tokens) => { S.pubFora ||= {}; for (const t of tokens) if (t) S.pubFora[t] = hoje(); }; // o link para de abrir na próxima publicação
/* os links que o servidor confirmou no ar, guardados neste aparelho: o aviso "ainda não publicado" vale só para os outros */
const K_PUB_VIVOS = PREFIXO + 'publicos:vivos';
let publicadosAqui = (() => { try { return new Set(JSON.parse(lsLer(K_PUB_VIVOS) || '[]')); } catch (e) { return new Set(); } })();
const naoPublicado = t => !!(t && pubErro && !publicadosAqui.has(t));
function refazerLinks() { // depois de publicar: só as telas dos links mudam (nunca uma folha onde a pessoa está digitando)
  refazerLinkF();
  if (dlg.open) { if ($('#folha-t', dlg)?.textContent === 'Link do hóspede') refazerFolha(); }
  else render();
}
function dadosPublicos() {
  const t = hoje(), corte = addDias(t, -7), fim = addDias(t, 14), out = {}; // a faxineira vê só as saídas das próximas 2 semanas
  const casa = im => ({ nome: im.nome, endereco: im.endereco || '', cidade: im.cidade || '', dono: primeiroNomeDono(), fone: S.perfil.fone || '' });
  for (const im of S.imoveis) {
    if (im.linkF) {
      const rs = S.reservas.filter(r => fechada(r) && r.imovel === im.id && r.saida >= corte && r.saida <= fim);
      const saidas = rs.map(r => ({ id: r.id, data: r.saida, hora: im.saidaHora || '', hospede: comoChamar(r.hospede), pessoas: r.pessoas || 0, proxima: S.reservas.filter(o => ativa(o) && o.imovel === im.id && o.entrada >= r.saida).map(o => o.entrada).sort()[0] || '' }));
      out[im.linkF] = { tipo: 'f', dados: { casa: casa(im), saidas, ate: addDias(t, 90) } };
    }
    for (const r of S.reservas.filter(r => r.linkH && !r.bloqueio && r.imovel === im.id && r.saida >= corte)) {
      if (!ativa(r)) { out[r.linkH] = { tipo: 'h', dados: { casa: casa(im), entrada: r.entrada, saida: r.saida, hospede: r.hospede, pessoas: 0, cancelada: true, ate: addDias(r.saida, 7) } }; continue; }
      out[r.linkH] = { tipo: 'h', dados: { casa: { ...casa(im), regras: im.regras || '', wifi: im.wifi || '', wifiSenha: im.wifiSenha || '', entradaHora: im.entradaHora || '', saidaHora: im.saidaHora || '' }, entrada: r.entrada, saida: r.saida, hospede: r.hospede, pessoas: r.pessoas || 0, ate: addDias(r.saida, 7) } };
    }
  }
  for (const t of Object.keys(S.pubFora || {})) delete out[t]; // tirado do ar pelo dono: não volta
  return out;
}
let publicando = null, pubFila = null, pubVisto = 0;
function publicarPublicos() { // uma de cada vez; o que pedir no meio entra numa segunda rodada, que já leva o que mudou
  if (publicando) return (pubFila ||= publicando.catch(() => {}).then(() => { pubFila = null; return publicarPublicos(); }));
  publicando = publicarAgora().finally(() => { publicando = null; });
  return publicando;
}
async function publicarAgora(tentativa = 0) {
  if (!temPublicos() || !liberado()) return; // o servidor só publica para quem tem liberação válida
  // tirados do ar há mais de 60 dias: todos os aparelhos já mandaram, a anotação sai
  const velho = addDias(hoje(), -60), fora = Object.entries(S.pubFora || {});
  if (fora.some(([, d]) => d < velho)) { for (const [t, d] of fora) if (d < velho) delete S.pubFora[t]; salvar(); }
  const k = await chaves(), publicos = dadosPublicos(), tokens = Object.keys(publicos), remover = Object.keys(S.pubFora || {});
  const hashes = Object.fromEntries(tokens.map(t => [t, hashTexto(JSON.stringify(publicos[t]))]));
  const marca = `${k.id}:${hashTexto(JSON.stringify([hashes, remover]))}`;
  // nada mudou aqui: confere com o servidor no máximo a cada 10 minutos (outro aparelho pode ter publicado uma versão mais velha)
  if (lsLer(K_PUB) === marca && Date.now() - pubVisto < 10 * 60 * 1000) return;
  try {
    // 1º manda só a lista e a marca de cada página; o servidor responde quais páginas ele não tem como estão aqui
    let r = await api(`/cofre/${k.id}/publicos`, { metodo: 'PUT', auth: k.auth, lic: true, corpo: { tokens, hashes, publicos: {}, remover } });
    for (let volta = 0; r.faltam?.length && volta < 8; volta++) {
      const parte = Object.fromEntries(r.faltam.slice(0, 40).map(t => [t, publicos[t]]).filter(([, v]) => v));
      if (!Object.keys(parte).length) break;
      const recusados = r.recusados || [];
      r = await api(`/cofre/${k.id}/publicos`, { metodo: 'PUT', auth: k.auth, lic: true, corpo: { tokens, hashes, publicos: parte, remover } });
      r.recusados = [...new Set([...recusados, ...(r.recusados || [])])];
    }
    const recusados = (r.recusados || []).filter(t => !remover.includes(t));
    pubVisto = Date.now();
    publicadosAqui = new Set(r.vivos || []); lsGravar(K_PUB_VIVOS, JSON.stringify([...publicadosAqui]));
    if (recusados.length && tentativa < 2) {
      // o servidor não reconhece o link: nunca foi ao ar (painel antigo) ou foi tirado do ar em outro aparelho.
      // O do hóspede ganha um endereço novo, e o dono fica sabendo que precisa mandar de novo; o da faxineira sai.
      for (const t of recusados) {
        S.imoveis.forEach(im => { if (im.linkF === t) delete im.linkF; });
        if (S.reservas.some(x => x.linkH === t)) {
          const novo = await tokenLivre();
          S.reservas.forEach(x => { if (x.linkH === t) { x.linkH = novo; x.linkTrocadoEm = Date.now(); if (ativa(x)) toast(`O link do hóspede de ${comoChamar(x.hospede)} mudou. Se você já tinha mandado, mande o novo.`); } }); // o painel antigo não guardava se o link foi mandado: avisa sempre
        }
      }
      salvar(); refazerLinks();
      return publicarAgora(tentativa + 1);
    }
    const tinhaErro = !!pubErro; pubErro = '';
    if (!recusados.length) lsGravar(K_PUB, marca);
    if (tinhaErro) refazerLinks();
  } catch (e) {
    pubErro = e.message || 'Não consegui publicar os links agora.';
    refazerLinks();
    throw e;
  }
}
const respostaLimpa = a => ({ em: a.em, nome: String(a.nome || '').slice(0, 80), doc: String(a.doc || '').slice(0, 30), fone: String(a.fone || '').slice(0, 20), chegada: String(a.chegada || '').slice(0, 12),
  acompanhantes: (a.acompanhantes || []).map(y => ({ nome: String(y.nome || '').slice(0, 80), doc: String(y.doc || '').slice(0, 30) })).slice(0, 20) });
const mesmaResposta = (r, a) => (a.nome || r.hospede) === r.hospede && (a.doc || r.doc || '') === (r.doc || '') && (a.chegada || r.chegada || '') === (r.chegada || '')
  && JSON.stringify(a.acompanhantes) === JSON.stringify((r.acompanhantes || []).map(y => ({ nome: y.nome || '', doc: y.doc || '' })));
function aplicarResposta(res, a) {
  res.hRespEm = a.em; res.hAplicadoEm = a.em; if (a.nome) res.hospede = a.nome; if (a.doc) res.doc = a.doc; if (a.fone && !res.fone) res.fone = a.fone; if (a.chegada) res.chegada = a.chegada;
  res.acompanhantes = a.acompanhantes.map(y => ({ ...y }));
  if (res.acompanhantes.length + 1 > (res.pessoas || 0)) res.pessoas = res.acompanhantes.length + 1;
  const lim = limpezaDa(res); if (lim && !lim.feita) lim.titulo = `Limpeza depois de ${res.hospede}`;
  delete res.hNova;
}
/* os dados que chegaram de novo pelo link, lado a lado com os de agora: valem só se o dono aceitar */
function blocoDadosNovos(r) {
  const a = r.hNova, gente = (nome, doc, acs) => [`${nome}${doc ? ` (${doc})` : ''}`, ...acs.map(y => `${y.nome}${y.doc ? ` (${y.doc})` : ''}`)].filter(Boolean);
  const agora = gente(r.hospede, r.doc, (r.acompanhantes || []).filter(y => y.nome || y.doc)), novo = gente(a.nome || r.hospede, a.doc, a.acompanhantes.filter(y => y.nome || y.doc));
  return `<div class="pre-caixa dados-novos">
    <p class="pre-caixa-t">${ic('alerta')}<span>Chegaram dados novos pelo link (${quando(a.em)}). Só valem se você aceitar: quem tem o link pode ter mexido.</span></p>
    <div class="linha2"><div><p class="rot">Agora</p><p class="calmo">${agora.map(esc).join('<br>') || '-'}</p></div><div><p class="rot">Chegou</p><p class="calmo">${novo.map(esc).join('<br>') || '-'}</p></div></div>
    <div class="det-acoes"><button class="btn" type="button" data-a="h-aceitar" data-id="${r.id}">${ic('check')}Usar os dados novos</button><button class="btn btn-sec" type="button" data-a="h-recusar" data-id="${r.id}">Manter os de agora</button></div>
  </div>`;
}
let respEm = 0, buscandoResp = false, novidadesEm = 0, novidadesUlt = [];
/* o que chegou pelos links: o hóspede preencheu, a faxineira marcou. Pergunta ao servidor no máximo a cada minuto e meio. */
async function buscarRespostas({ forcar = false, avisar = true } = {}) {
  if (!temPublicos() || buscandoResp || (!forcar && Date.now() - respEm < 45 * 1000)) return [];
  if (!S.imoveis.some(im => im.linkF) && !S.reservas.some(r => r.linkH)) return [];
  buscandoResp = true;
  try {
    const k = await chaves(), vk = PREFIXO + 'respostas:v:' + k.id, v0 = lsLer(vk);
    const r = await api(`/cofre/${k.id}/respostas${v0 !== null && v0 !== '' && !forcar ? `?v=${encodeURIComponent(v0)}` : ''}`, { auth: k.auth });
    respEm = Date.now();
    if (r.igual) return [];
    const avisos = []; let mudou = false;
    for (const [token, x] of Object.entries(r.respostas || {})) {
      if (x.tipo === 'h' && x.resposta) {
        const res = S.reservas.find(y => y.linkH === token); if (!res || !(x.resposta.em > (res.hRespEm || 0))) continue;
        const a = respostaLimpa(x.resposta);
        if (res.hRespEm) { // já tinha resposta: quem tem o link pode ter mudado a lista, então só vale depois que o dono conferir
          res.hRespEm = a.em; mudou = true;
          if (mesmaResposta(res, a)) { delete res.hNova; continue; }
          res.hNova = a; avisos.push(`${comoChamar(res.hospede)}: chegaram dados novos dos hóspedes. Confira na reserva`); continue;
        }
        aplicarResposta(res, a);
        avisos.push(`${comoChamar(res.hospede)} preencheu os dados dos hóspedes`); mudou = true;
      }
      if (x.tipo === 'f') {
        const im = S.imoveis.find(y => y.linkF === token); if (!im) continue;
        for (const [rid, f] of Object.entries(x.feitas || {})) {
          const res = reservaPor(rid); if (!res || res.imovel !== im.id) continue;
          let lim = limpezaDa(res);
          if (!lim) { criarLimpeza(res); lim = limpezaDa(res); }
          if (!lim || !(f.em > (lim.fRespEm || 0))) continue;
          lim.fRespEm = f.em; lim.fObs = f.obs || ''; lim.fFotos = f.fotos || 0; lim.fToken = token;
          if (!lim.feita) { lim.feita = true; lim.feitaEm = iso(new Date(f.em)); if (lim.custo > 0 && !S.despesas.some(d => d.tarefa === lim.id)) S.despesas.push({ id: uid(), imovel: lim.imovel || '', cat: 'limpeza', desc: lim.titulo, valor: lim.custo, data: diaDaDespesa(lim, lim.feitaEm), tarefa: lim.id }); }
          avisos.push(`Limpeza depois de ${comoChamar(res.hospede)}: feita pela faxineira${f.fotos ? ` (${plural(f.fotos, 'foto', 'fotos')})` : ''}`); mudou = true;
        }
      }
    }
    if (r.v !== undefined) lsGravar(vk, String(r.v));
    if (mudou) { salvar(); refazerLinks(); novidadesEm = Date.now(); novidadesUlt = avisos; if (avisar) toast(avisosTxt(avisos)); }
    return avisos;
  } finally { buscandoResp = false; }
}
const avisosTxt = avisos => (avisos.length === 1 ? avisos[0] : `${avisos.length} novidades pelos links: ${avisos.join('; ')}`);
/* --- indicação: um código por conta. Quem chega pelo link e paga a 1ª mensalidade dá um mês grátis a quem indicou --- */
const LINK_INDICACAO = 'https://chavetemporada.com.br/comecar/?ind=';
const novoCodigoInd = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => B32[x & 31]).join('');
const linkIndicacao = () => (S.indicacao?.codigo ? LINK_INDICACAO + S.indicacao.codigo : '');
const msgIndicacao = () => `Uso o Chave para cuidar das minhas casas de temporada: calendário com Airbnb e Booking juntos, cobranças, limpeza e o lucro do mês. Dá 15 dias grátis por este link: ${linkIndicacao()}`;
let indCache = null, indVisto = 0;
async function registrarIndicacao() { // o código nasce com a conta e é registrado no servidor uma vez
  if (!temPublicos() || !S.pid) return;
  if (!S.indicacao) { S.indicacao = { codigo: novoCodigoInd() }; salvar(); }
  if (S.indicacao.ok) return;
  if (!S.licenca) return; // a prova de que o painel é desta pessoa é o código de liberação dele
  const k = await chaves();
  try { await api(`/cofre/${k.id}/indicacao`, { metodo: 'PUT', auth: k.auth, lic: true, corpo: { codigo: S.indicacao.codigo, pid: S.pid } }); }
  catch (e) { if (e.status === 409) { S.indicacao = { codigo: novoCodigoInd() }; salvar(); } throw e; } // o código já era de alguém: sorteia outro na próxima
  S.indicacao.ok = true; salvar();
  if (!dlg.open && ui.aba === 'ajustes') render();
}
async function olharIndicacoes({ forcar = false } = {}) { // quem veio pelo link, e o mês grátis que pode ter chegado
  if (!temPublicos() || !S.indicacao?.ok || !S.pid || (!forcar && Date.now() - indVisto < 10 * 60 * 1000)) return indCache;
  const k = await chaves();
  const r = await api(`/cofre/${k.id}/indicacao?codigo=${S.indicacao.codigo}&pid=${S.pid}`, { auth: k.auth, lic: true });
  indVisto = Date.now(); indCache = r;
  if (r.bonus?.codigo && liberado()) { // o mês grátis chegou: entra se estende a liberação
    const novo = await codigoVale(S.pid, r.bonus.codigo);
    if (novo && novo.ate && (!LIC.ate || novo.ate > LIC.ate)) { await liberarCom(r.bonus.codigo, true, true); setTimeout(() => toast(`Você ganhou um mês grátis pela indicação: liberado até ${dataBR(novo.ate)}.`), 700); } // o aviso vem depois do da liberação
  }
  if (ui.aba === 'ajustes' && !dlg.open) render();
  return r;
}
function blocoIndicacao() {
  if (!temPublicos() || !S.indicacao?.codigo) return '';
  // o link só aparece depois que o código está registrado no servidor: antes disso, alguém poderia tomar o código
  if (!S.indicacao.ok) { registrarIndicacao().catch(() => {}); return bloco('Indique e ganhe um mês grátis', '<p class="calmo">Preparando o seu link de indicação…</p>'); }
  const ind = indCache?.indicados || [], teste = ind.filter(x => x.status === 'teste').length, pagos = ind.filter(x => x.status === 'pagou' || x.status === 'bonus').length, meses = ind.filter(x => x.status === 'bonus').length;
  if (!indCache && S.indicacao.ok) olharIndicacoes().catch(() => {});
  return bloco('Indique e ganhe um mês grátis', `<p class="calmo">Cada pessoa que assinar o Chave pelo seu link e pagar a primeira mensalidade te dá <b>um mês grátis</b>. Sem limite: indicou cinco, ganhou cinco meses.</p>
    <div class="link-publico"><code>${esc(linkIndicacao())}</code><div class="botoes"><button class="btn-mini" type="button" data-a="copiar-link" data-link="${esc(linkIndicacao())}">${ic('copiar')}Copiar o link</button><a class="btn-mini" href="${esc(linkWhats('', msgIndicacao()))}" target="_blank" rel="noopener" data-a="lic-link-livre">${ic('balao')}Mandar no WhatsApp</a></div></div>
    <p class="calmo">${ind.length ? `Pelo seu link: ${plural(ind.length, 'pessoa', 'pessoas')} (${teste} no teste grátis, ${pagos} ${pagos === 1 ? 'pagou' : 'pagaram'}) · ${plural(meses, 'mês ganho', 'meses ganhos')}.` : 'Ninguém chegou pelo seu link ainda.'} <button type="button" class="link" data-a="ind-atualizar">Atualizar</button></p>`);
}
/* --- avaliação: depois de 30 dias de uso, uma nota de 1 a 5 e um comentário, com a permissão de mostrar na página --- */
const pedirAvaliacao = () => !!(temPublicos() && liberado() && !S.avaliacao && S.perfil.desde && difDias(hoje(), S.perfil.desde) >= 30 && (!S.perfil.avaliacaoAdiada || difDias(hoje(), S.perfil.avaliacaoAdiada) >= 30) && S.imoveis.length);
function blocoAvaliacao() {
  if (!pedirAvaliacao()) return '';
  return `<section class="bloco aval" aria-label="Avaliação do Chave"><div class="bloco-topo"><h2>Como está sendo usar o Chave?</h2></div>
    <p class="calmo">Já faz um mês. Uma nota e uma frase ajudam a gente a melhorar, e podem ajudar outros donos a conhecer o painel.</p>
    <form class="aval-form" data-form="avaliacao" novalidate>
      <div class="estrelas" role="radiogroup" aria-label="Nota de 1 a 5">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="nota" data-rascunho value="${n}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}"><span>${ic('estrela')}</span></label>`).join('')}</div>
      <label class="campo"><span>O que você diria para outro dono de casa de temporada?</span><textarea name="texto" data-rascunho rows="2" maxlength="600" placeholder="Opcional"></textarea></label>
      <label class="marcar"><input type="checkbox" name="publicar" data-rascunho checked><span>Pode mostrar na página do Chave, com o meu primeiro nome${S.imoveis[0]?.cidade ? ` e a cidade (${esc(S.imoveis[0].cidade)})` : ''}</span></label>
      <p class="dica erro" id="aval-erro" hidden>Escolha uma nota de 1 a 5.</p>
      <div class="botoes"><button class="btn" type="submit">Enviar</button><button class="btn btn-sec" type="button" data-a="aval-depois">Agora não</button></div>
    </form></section>`;
}
async function enviarAvaliacao(f) {
  const fd = new FormData(f), nota = Number(fd.get('nota')), texto = String(fd.get('texto') || '').trim().slice(0, 600), publicar = !!fd.get('publicar');
  if (!(nota >= 1 && nota <= 5)) { const e = $('#aval-erro', f); if (e) e.hidden = false; return; }
  const b = $('button[type=submit]', f); if (b) { b.disabled = true; b.textContent = 'Enviando…'; }
  try {
    const k = await chaves();
    await api(`/cofre/${k.id}/avaliacao`, { metodo: 'POST', auth: k.auth, lic: true, corpo: { nota, texto, publicar, nome: primeiroNomeDono(), cidade: S.imoveis[0]?.cidade || '' } });
    mudar(() => { S.avaliacao = { nota, em: hoje(), publicar }; }, nota >= 4 ? 'Obrigado! Isso ajuda muito.' : 'Obrigado pela sinceridade. A gente vai melhorar.', false);
  } catch (e) { if (b) { b.disabled = false; b.textContent = 'Enviar'; } toast(e.message); }
}
let casaGuardada = null;
function confirmarNaCasa(id, titulo, texto, botao, fn) {
  // guarda o que está digitado no formulário da casa, pergunta, e volta para o formulário (com o link já trocado)
  const f = $('#folha-form', dlg), valores = f ? [...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value]) : [];
  const voltar = () => { formImovel(id); const g = $('#folha-form', dlg); if (!g) return; const usados = {}; for (const [n, v] of valores) { const els = [...g.elements].filter(e => e.name === n), i = usados[n] = (usados[n] ?? -1) + 1, e = els[i]; if (!e) continue; if (e.type === 'checkbox' || e.type === 'radio') e.checked = v; else e.value = v; } refazerLinkF(); };
  casaGuardada = voltar;
  folha(titulo, `<p class="calmo">${esc(texto)}</p>`, { rodape: `<footer class="folha-pe duplo"><button class="btn btn-sec" type="button" data-a="casa-voltar">Voltar</button><button class="btn" type="button" data-a="confirmar-ok">${esc(botao)}</button></footer>` });
  confirmarFn = async () => { casaGuardada = null; await fn(); voltar(); };
}
function refazerLinkF() { // troca só o bloco do link no formulário da casa: o que a pessoa já digitou fica
  const el = $('#linkf-bloco', dlg); if (!el) return;
  const im = imovelPor(el.dataset.id); if (im) el.outerHTML = blocoLinkF(im);
}
async function linkFNovo(id, aviso) {
  const im = imovelPor(id); if (!im || !temPublicos()) return;
  if (!liberado()) { toast('O link da faxineira é para quem assina o Chave.'); return; }
  try {
    const t = await tokenLivre(), antigo = im.linkF;
    mudar(() => { if (antigo) tirarDoAr(antigo); im.linkF = t; }, aviso, false); refazerLinkF();
    await publicarPublicos();
  } catch (e) { toast(e.message); } finally { refazerLinkF(); }
}
async function linkFDesligar(id) {
  const im = imovelPor(id); if (!im || !im.linkF) return;
  const antigo = im.linkF;
  mudar(() => { tirarDoAr(antigo); delete im.linkF; }, 'Link da faxineira desligado', false); refazerLinkF();
  try { await publicarPublicos(); } catch (e) { toast('Desligado aqui. A página sai do ar assim que o painel conseguir falar com o servidor.'); }
}
/* o link de uma reserva nasce na hora em que o dono pede, e sai do ar 7 dias depois da saída */
async function garantirLinkH(r) {
  if (r.linkH) return true;
  if (!temPublicos()) return false;
  if (!ativa(r)) throw new Error('Esta reserva está cancelada: o link do hóspede não vale para ela.');
  if (r.saida < addDias(hoje(), -7)) throw new Error('Esta estadia já acabou: o link do hóspede vale até 7 dias depois da saída.');
  const t = await tokenLivre();
  if (r.linkH) return true; // outro toque chegou antes
  r.linkH = t; salvar();
  publicarPublicos().catch(() => {});
  return true;
}

/* --- calendários do Airbnb e do Booking, buscados sozinhos a cada 30 minutos ---
   Vale com a nuvem ligada ou desligada. A nuvem só é precisa para o caminho de
   volta: o link do painel que as plataformas leem para fechar as datas. */
const HOSTS_ICS = ['airbnb.com', 'airbnb.com.br', 'airbnb.pt', 'booking.com', 'vrbo.com', 'homeaway.com', 'expedia.com', 'hotels.com', 'tripadvisor.com', 'google.com', 'googleusercontent.com', 'icloud.com', 'outlook.com', 'live.com', 'office365.com', 'hostfully.com', 'temporadalivre.com', 'decolar.com', 'hospedin.com', 'stays.net'];
function urlCalendario(txt) {
  let s = String(txt || '').trim().replace(/^webcals?:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(s) && /^[\w.-]+\.[a-z]{2,}\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch (e) { return { erro: 'Isso não parece um link. Copie o link inteiro, começando com https://' }; }
  if (u.protocol !== 'https:') return { erro: 'O link precisa começar com https://' };
  const host = u.hostname.toLowerCase();
  if (!HOSTS_ICS.some(h => host === h || host.endsWith('.' + h))) return { erro: 'Por enquanto o painel busca calendários do Airbnb, Booking, Vrbo, Google e alguns outros. Esse endereço não está na lista.' };
  const canal = /(^|\.)airbnb\./.test(host) ? 'airbnb' : /(^|\.)booking\.com$/.test(host) ? 'booking' : '';
  return { url: u.href, host, canal };
}
const lerCalStatus = () => lerJSON(lsLer(K_CAL)) || {};
const gravarCalStatus = st => lsGravar(K_CAL, JSON.stringify(st));
async function buscarICSRemoto(url) {
  let res;
  try { res = await fetch(`${servidor()}/ics?url=${encodeURIComponent(url)}`, { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(40000) : undefined }); }
  catch (e) { throw new Error(navigator.onLine === false ? 'Sem internet agora.' : 'Não consegui falar com o servidor.'); }
  if (!res.ok) { let d = {}; try { d = await res.json(); } catch (e) { /* texto */ } throw new Error(d.erro || `Erro ${res.status} ao buscar o calendário.`); }
  return res.text();
}
let buscandoCal = null;
function atualizarCalendarios({ forcar = false, so = '', avisar = false } = {}) {
  if (buscandoCal) return buscandoCal;
  buscandoCal = (async () => {
    if (S.exemplo || !pronto || S.boasVindas || travado()) return null; // o servidor só repassa o calendário: não precisa de conta
    const st = lerCalStatus(), agora = Date.now(), fila = [];
    for (const im of S.imoveis) for (const c of im.calendarios || []) {
      if (so && c.id !== so) continue;
      const x = st[c.id];
      if (forcar || so || !x || agora - (x.em || 0) > 30 * 60 * 1000) fila.push({ imovel: im.id, c });
    }
    if (!fila.length) return null;
    const lidos = [];
    for (const { imovel, c } of fila) {
      try {
        const eventos = lerICS(await buscarICSRemoto(c.url));
        lidos.push({ imovel, c, eventos });
        st[c.id] = { em: Date.now(), ok: Date.now(), erro: '', n: eventos.length, falhas: 0 };
      } catch (e) { st[c.id] = { ...(st[c.id] || {}), em: Date.now(), erro: e.message, falhas: (st[c.id]?.falhas || 0) + 1 }; }
    }
    gravarCalStatus(st);
    return lidos;
  })();
  return buscandoCal.then(lidos => { buscandoCal = null; if (lidos) aplicarCalendarios(lidos, avisar); else refazerCal(); return lidos; }, e => { buscandoCal = null; refazerCal(); throw e; });
}
const folhaDeCal = () => dlg.open && !!$('#folha-form[data-form="calendarios"]', dlg);
const refazerCal = () => { if (folhaDeCal()) refazerFolha(); else if (['ajustes', 'calendario', 'inicio'].includes(ui.aba) && !dlg.open && !S.boasVindas) render(); };
let calPendente = null;
function aplicarCalendarios(lidos, avisar = false) {
  // com outra folha aberta (uma reserva sendo editada, por exemplo), espera ela fechar
  if (dlg.open && !folhaDeCal()) { calPendente = (calPendente || []).concat(lidos); return; }
  let novos = 0, mudaram = 0, sairam = 0, sumiram = 0;
  const canais = new Set(), t = hoje();
  const antes = JSON.stringify(S.reservas);
  aplicando = true; // um só salvar no fim
  for (const { imovel, c, eventos } of lidos) {
    if (!imovelPor(imovel) || !(imovelPor(imovel).calendarios || []).some(x => x.id === c.id)) continue;
    const p = planoICS(eventos, imovel, c.canal, c.id);
    for (const n of p.novos) S.reservas.push(n);
    for (const [r, ev] of p.mudaram) {
      if (r.canal !== c.canal) continue; // venda de outro canal presa por engano a este calendário: a data dela não muda por causa dele
      r.entrada = ev.entrada; r.saida = ev.saida; const lim = limpezaDa(r); if (lim && !lim.feita) lim.data = ev.saida;
    }
    for (const [r, id] of p.ligar) { r.uid = id; r.fonte = c.id; }
    const mudouDeVerdade = p.mudaram.filter(([r]) => r.canal === c.canal).length;
    novos += p.novos.filter(r => !r.bloqueio).length; mudaram += mudouDeVerdade;
    if (p.novos.length || mudouDeVerdade) canais.add((CANAIS[c.canal] || CANAIS.outro).nome);
    // o que sumiu do calendário: reserva futura cancelada, bloqueio apagado
    if (!eventos.length) continue; // calendário vazio de repente: melhor não cancelar nada
    const vivos = new Set(eventos.map(ev => ev.uid || `${ev.entrada}/${ev.saida}`));
    for (const r of S.reservas.filter(x => x.fonte === c.id && x.imovel === imovel && vivos.has(x.uid) && x.sumiuCal)) delete r.sumiuCal; // voltou
    for (const r of S.reservas.filter(x => x.fonte === c.id && x.imovel === imovel && ativa(x) && x.entrada > t && !vivos.has(x.uid))) {
      if (r.bloqueio) { S.reservas = S.reservas.filter(x => x.id !== r.id); continue; }
      // uma venda direta presa por engano ao calendário (painel antigo): solta, nunca cancela
      if (r.canal !== c.canal) { delete r.uid; delete r.fonte; delete r.sumiuCal; continue; }
      // com dinheiro anotado na mão do dono, quem decide é ele: fica o alerta "sumiu do calendário".
      // Airbnb e Booking: o calendário deles é quem manda, e sumir é cancelamento (o dinheiro nunca passou pelo dono)
      if (pagoPeloHospede(r)) { if (!r.sumiuCal) { r.sumiuCal = { em: t, canal: c.canal }; sumiram++; } continue; }
      r.status = 'cancelada';
      r.obs = `${r.obs ? r.obs + '\n' : ''}Saiu do calendário do ${(CANAIS[c.canal] || CANAIS.outro).nome} em ${rotDataBR(t)}.`;
      S.tarefas = S.tarefas.filter(x => !(x.reserva === r.id && !x.feita));
      sairam++; canais.add((CANAIS[c.canal] || CANAIS.outro).nome);
    }
  }
  aplicando = false;
  if (JSON.stringify(S.reservas) === antes) {
    refazerCal();
    if (avisar) toast(lidos.length ? 'Nada novo nos calendários.' : 'Não consegui buscar o calendário. Veja o aviso na lista.');
    return;
  }
  salvar(); render(); if (folhaDeCal()) refazerFolha();
  const partes = [];
  if (novos) partes.push(plural(novos, 'reserva nova', 'reservas novas'));
  if (mudaram) partes.push(plural(mudaram, 'mudou de data', 'mudaram de data'));
  if (sairam) partes.push(plural(sairam, 'cancelada', 'canceladas'));
  const extra = sumiram ? ` ${plural(sumiram, 'reserva com pagamento anotado sumiu', 'reservas com pagamento anotado sumiram')} do calendário: veja em Atenção.` : '';
  if (partes.length || extra) toast(`${partes.length ? `${lista([...canais])}: ${lista(partes)}.` : ''}${extra}`.trim());
}

/* --- resumo do dia escrito pela IA (Claude), com os números do painel --- */
let iaPedindo = null, iaErro = '';
const primeiroNome = r => r.bloqueio ? 'bloqueio' : comoChamar(r.hospede);
function vaosLivres(imId, de, dias) {
  const out = []; let ini = null;
  for (let i = 0; i <= dias; i++) {
    const d = addDias(de, i);
    const ocupado = i < dias && S.reservas.some(r => ativa(r) && r.imovel === imId && r.entrada <= d && d < r.saida);
    if (!ocupado && i < dias) { if (ini === null) ini = d; }
    else if (ini !== null) { out.push({ de: ini, ate: d, noites: difDias(d, ini) }); ini = null; }
  }
  return out;
}
/* Para a IA vai só o jeito curto de chamar o hóspede, sem sobrenome: "Ana e Rui Campos" vira "Ana e Rui". */
function nomeIA(r) {
  if (r.bloqueio) return 'bloqueio';
  const n = String(r.hospede || '').trim(), m = /^(.+?) e (\S+)(?:\s+\S+)+$/.exec(n);
  return m && !/^(fam[ií]lia|grupo|casal)\b/i.test(n) ? `${m[1].split(/\s+/)[0]} e ${m[2]}` : comoChamar(n);
}
/* troca, em qualquer texto que vá para a IA (aviso, tarefa, despesa), o nome completo de cada hóspede pelo nome curto */
function semSobrenome(txt) {
  let s = String(txt || '');
  for (const r of [...S.reservas].sort((a, b) => String(b.hospede || '').length - String(a.hospede || '').length)) {
    const n = String(r.hospede || '').trim(); if (n.length < 3 || !s.includes(n)) continue;
    const c = nomeIA(r); if (c && c !== n) s = s.split(n).join(c);
  }
  return s;
}
function fatosIA() {
  const t = hoje(), amanha = addDias(t, 1), ym = mesDe(t), d = parse(t);
  const rs = S.reservas.filter(fechada);
  const ev = r => ({ hospede: nomeIA(r), imovel: nomeImovel(r.imovel), entrada: r.entrada, saida: r.saida, noites: noites(r), pessoas: r.pessoas || 0, canal: canalDe(r).nome, valor: r.total || 0, falta_receber: falta(r), limpeza_marcada: !!limpezaDa(r), ...(caucaoEmMaos(r) ? { caucao_em_maos: r.caucao } : {}) });
  const m = resumoMes(ym), oc = ocupacao(ym), ant = resumoMes(addMes(ym, -1)), passado = resumoMes(addMes(ym, -12));
  const nomes = new Map(S.reservas.map(r => [r.id, r]));
  const al = alertas().map(a => semSobrenome(`${a.titulo} (${a.sub})`));
  return {
    hoje: `${DIAS[d.getDay()]}, ${t}`,
    dono: String(S.perfil.nome || '').trim().split(/\s+/)[0] || '',
    imoveis: S.imoveis.map(im => ({ nome: im.nome, cidade: im.cidade || '', diaria_padrao: im.diaria || 0, hora_entrada: im.entradaHora || '', hora_saida: im.saidaHora || '' })),
    mes: { nome: MESES[d.getMonth()], valor_reservas: Math.round(m.bruto), liquido_apos_taxas: Math.round(m.liquido), despesas: Math.round(m.desp), lucro: Math.round(m.lucro), ocupacao_pct: Math.round(oc.p * 100), noites_ocupadas: oc.noites, noites_no_mes: oc.total, meta: S.perfil.meta || 0, mes_anterior_valor: Math.round(ant.bruto), mesmo_mes_ano_passado_valor: Math.round(passado.bruto) },
    entram_hoje: rs.filter(r => r.entrada === t).map(ev),
    saem_hoje: rs.filter(r => r.saida === t).map(ev),
    hospedados_agora: rs.filter(r => r.entrada < t && t < r.saida).map(ev),
    entram_amanha: rs.filter(r => r.entrada === amanha).map(ev),
    saem_amanha: rs.filter(r => r.saida === amanha).map(ev),
    entradas_proximos_7_dias: rs.filter(r => r.entrada > amanha && r.entrada <= addDias(t, 7)).map(ev),
    pre_reservas_esperando_sinal: S.reservas.filter(ehPre).map(r => ({ hospede: nomeIA(r), imovel: nomeImovel(r.imovel), entrada: r.entrada, saida: r.saida, sinal: r.sinal || 0, prazo: rotPrazo(r) })),
    alertas: al.slice(0, 12),
    tarefas_de_hoje: S.tarefas.filter(x => !x.feita && x.data === t).map(x => semSobrenome(x.titulo)),
    tarefas_atrasadas: S.tarefas.filter(x => !x.feita && x.data && x.data < t).length,
    noites_livres_proximos_30_dias: S.imoveis.map(im => ({ imovel: im.nome, periodos: vaosLivres(im.id, t, 30).slice(0, 6) })),
    feriados_e_datas_fortes: datasFortes(t, 4).map(f => ({ nome: f.nome, de: f.data, ate: f.fim })),
  };
}
const chaveFatos = () => hashTexto(JSON.stringify(fatosIA()));
const iaLigada = () => !!(nuvem && S.perfil.ia !== false && !S.exemplo && !MODO_TESTE && S.imoveis.length && infoServidor?.ia);
function pedirResumoIA({ forcar = false } = {}) {
  if (iaPedindo || !iaLigada()) return iaPedindo;
  const fatos = fatosIA(), chave = hashTexto(JSON.stringify(fatos)), t = hoje(), atual = S.ia;
  if (!forcar && atual?.dia === t && (atual.chave === chave || Date.now() - (atual.em || 0) < 3 * 3600 * 1000)) return null;
  iaErro = '';
  iaPedindo = (async () => {
    try {
      const k = await chaves();
      const r = await api('/ia', { metodo: 'POST', id: k.id, auth: k.auth, lic: true, corpo: { fatos } });
      if (!r.resumo) throw new Error('A IA não mandou o resumo.');
      S.ia = { dia: t, resumo: String(r.resumo), dicas: (Array.isArray(r.dicas) ? r.dicas : []).slice(0, 3).map(String), em: Date.now(), chave };
      salvar();
    } catch (e) { iaErro = e.message; if (forcar) toast(e.message); }
    finally { iaPedindo = null; if (ui.aba === 'inicio' && !S.boasVindas) render(); }
  })();
  if (ui.aba === 'inicio' && !S.boasVindas) render();
  return iaPedindo;
}
const horaDe = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function blocoResumo() {
  const ia = S.ia, t = hoje();
  if (ia?.dia === t && ia.resumo && S.perfil.ia !== false) {
    const velho = ia.chave !== chaveFatos();
    return `<section class="resumo resumo-ia" aria-label="Resumo de hoje" aria-busy="${iaPedindo ? 'true' : 'false'}">
      <div class="resumo-topo"><p class="rot"><img class="chavinha" src="${RAIZ_APP}chavinha.svg" alt="" width="28" height="28">Resumo da Assistente · ${horaDe(ia.em)}</p>${infoServidor?.ia ? `<button class="btn-mini" type="button" data-a="ia-atualizar" ${iaPedindo ? 'disabled' : ''}>${iaPedindo ? 'Escrevendo…' : 'Atualizar'}</button>` : ''}</div>
      <p class="resumo-txt">${esc(ia.resumo)}</p>
      ${ia.dicas?.length ? `<ul class="resumo-dicas">${ia.dicas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="resumo-nota">${velho ? 'Os números mudaram depois deste resumo. ' : ''}Escrito pela Assistente (IA) com os números do painel. Confira antes de agir.</p>
    </section>`;
  }
  const extra = iaPedindo ? `<p class="resumo-nota">${ic('brilho')}A IA está escrevendo o resumo de hoje…</p>` : iaErro && iaLigada() ? `<p class="resumo-nota">A IA não respondeu agora (${esc(iaErro)}). <button class="link" type="button" data-a="ia-atualizar">Tentar de novo</button></p>` : '';
  return `<section class="resumo" aria-label="Resumo de hoje"><p class="rot">Resumo de hoje</p><p class="resumo-txt">${esc(resumoDia())}</p>${extra}</section>`;
}

/* ---------- contas do painel ---------- */
const imovelPor = id => S.imoveis.find(i => i.id === id);
const nomeImovel = id => imovelPor(id)?.nome || (id ? 'Imóvel apagado' : 'Geral');
const reservaPor = id => S.reservas.find(r => r.id === id);
const noites = r => Math.max(0, difDias(r.saida, r.entrada));
/* status: confirmada, pre (pré-reserva, segura as datas até o prazo), expirada (pré-reserva que venceu) e cancelada.
   "ativa" ocupa o calendário e fecha as datas (pré-reserva inclusa); "fechada" é a reserva confirmada, a que conta no financeiro. */
const ativa = r => r.status !== 'cancelada' && r.status !== 'expirada';
const ehPre = r => r.status === 'pre';
const ehReserva = r => ativa(r) && !r.bloqueio;
const fechada = r => ehReserva(r) && !ehPre(r);
const liquido = r => r2((r.total || 0) - (r.taxa || 0));
/* Airbnb e Booking cobram o hóspede e repassam ao dono: nessas reservas não existe sinal nem saldo a cobrar do hóspede */
const plataforma = r => r.canal === 'airbnb' || r.canal === 'booking';
const pagoPeloHospede = r => !plataforma(r) && (r.recebido || 0) > 0; // sinal ou pagamento anotado numa reserva direta ou de outro canal
const falta = r => (plataforma(r) ? 0 : Math.max(0, r2((r.total || 0) - (r.recebido || 0))));
/* ---------- pré-reserva: o prazo do sinal ---------- */
const PRAZOS_PRE = [['24', '24 horas'], ['48', '48 horas']];
const msPrazo = r => (r.prazo ? r.prazo - Date.now() : 0);
function rotPrazo(r) {
  const ms = msPrazo(r);
  if (ms <= 0) return 'venceu';
  const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  if (h >= 48) return `vence em ${Math.round(h / 24)} dias`;
  if (h >= 1) return `vence em ${h}h${m ? ` ${pad(m)}min` : ''}`;
  return `vence em ${Math.max(1, m)} min`;
}
const prazoFalado = r => { if (!r.prazo) return ''; const d = new Date(r.prazo), dia = iso(d); return `${dia === hoje() ? 'hoje' : dia === addDias(hoje(), 1) ? 'amanhã' : `${DIA_C[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`} às ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/* venceu o prazo e o sinal não veio: a pré-reserva sai do calendário sozinha e as datas liberam (fica no histórico como vencida) */
function expirarPreReservas() {
  if (!pronto || S.boasVindas) return false;
  const agora = Date.now(), noPrazo = S.reservas.filter(r => ehPre(r) && r.prazo && r.prazo <= agora);
  if (!noPrazo.length) return false;
  // com dinheiro recebido, a pré-reserva não some: o sinal caiu, então ela vira reserva confirmada
  const pagas = noPrazo.filter(pagoPeloHospede), vencidas = noPrazo.filter(r => !pagoPeloHospede(r));
  for (const r of pagas) virarConfirmada(r);
  for (const r of vencidas) { r.status = 'expirada'; r.expirouEm = agora; S.tarefas = S.tarefas.filter(x => !(x.reserva === r.id && !x.feita)); }
  salvar();
  if (dlg.open) refazerFolha(); else render();
  const avisos = [];
  if (vencidas.length) avisos.push(vencidas.length === 1 ? `A pré-reserva de ${vencidas[0].hospede} venceu: as datas liberaram.` : `${vencidas.length} pré-reservas venceram: as datas liberaram.`);
  if (pagas.length) avisos.push(pagas.length === 1 ? `A pré-reserva de ${pagas[0].hospede} tinha sinal pago: virou reserva confirmada.` : `${pagas.length} pré-reservas tinham sinal pago: viraram reservas confirmadas.`);
  toast(avisos.join(' '));
  return true;
}
/* caução: o que está com o dono e ainda não voltou para o hóspede */
const caucaoEmMaos = r => !!(r.caucao > 0 && r.caucaoSit === 'em-maos');
const sinalDe = r => (plataforma(r) ? 0 : r.sinal > 0 ? r.sinal : r.recebido > 0 && r.recebido < (r.total || 0) ? r.recebido : 0);
const emCasa = (r, d) => r.entrada <= d && d < r.saida;
const limpezaDa = r => S.tarefas.find(x => x.reserva === r.id && x.tipo === 'limpeza');
function noitesNoMes(r, ym) {
  const ini = `${ym}-01`, fim = `${addMes(ym, 1)}-01`;
  const a = r.entrada > ini ? r.entrada : ini, b = r.saida < fim ? r.saida : fim;
  return Math.max(0, difDias(b, a));
}
function ocupacao(ym, imovel) {
  const ims = imovel ? [imovel] : S.imoveis.map(i => i.id);
  const total = diasNoMes(ym) * ims.length;
  const n = soma(S.reservas.filter(r => fechada(r) && ims.includes(r.imovel)), r => noitesNoMes(r, ym));
  return { noites: n, total, p: total ? Math.min(1, n / total) : 0 };
}
/* A receita de uma reserva conta inteira no mês da entrada. A caução que ficou com o dono entra como receita no mês em que ficou. */
function resumoMes(ym, imovel) {
  const reservas = S.reservas.filter(r => fechada(r) && mesDe(r.entrada) === ym && (imovel === undefined || r.imovel === imovel));
  const despesas = S.despesas.filter(d => mesDe(d.data) === ym && (imovel === undefined || (d.imovel || '') === imovel));
  const retidas = S.reservas.filter(r => !r.bloqueio && r.caucaoSit === 'retida' && r.caucao > 0 && mesDe(r.caucaoEm || r.saida) === ym && (imovel === undefined || r.imovel === imovel));
  const caucoes = r2(soma(retidas, r => r.caucao));
  const canceladas = S.reservas.filter(r => r.status === 'cancelada' && r.retido > 0 && mesDe(r.canceladaEm || r.entrada) === ym && (imovel === undefined || r.imovel === imovel));
  const sinaisRetidos = r2(soma(canceladas, r => r.retido)); // o sinal que ficou com o dono quando a reserva foi cancelada
  const bruto = r2(soma(reservas, r => r.total) + caucoes + sinaisRetidos), taxas = r2(soma(reservas, r => r.taxa)), desp = r2(soma(despesas, d => d.valor));
  return { reservas, despesas, bruto, taxas, liquido: r2(bruto - taxas), desp, lucro: r2(bruto - taxas - desp), caucoes, retidas, sinaisRetidos, canceladas };
}
/* sinais, saldos e cauções em aberto, para o financeiro e os avisos */
function dinheiroEmAberto() {
  const t = hoje(), rs = S.reservas.filter(fechada);
  const saldos = rs.filter(r => falta(r) > 0), emMaos = S.reservas.filter(r => ehReserva(r) && caucaoEmMaos(r));
  return { saldos, aReceber: r2(soma(saldos, falta)), emMaos, caucoes: r2(soma(emMaos, r => r.caucao)), aDevolver: emMaos.filter(r => r.saida < t) };
}
function resumoAno(ano) {
  let bruto = 0, taxas = 0, desp = 0;
  for (let m = 1; m <= 12; m++) { const r = resumoMes(`${ano}-${pad(m)}`); bruto += r.bruto; taxas += r.taxas; desp += r.desp; }
  return { bruto: r2(bruto), taxas: r2(taxas), desp: r2(desp), lucro: r2(bruto - taxas - desp) };
}
function conflitoDe(r, lista = S.reservas) { return conflitosDe(r, lista)[0] || null; }
function conflitosDe(r, lista = S.reservas) {
  if (!ativa(r)) return [];
  return lista.filter(o => o.id !== r.id && ativa(o) && o.imovel === r.imovel && o.entrada < r.saida && r.entrada < o.saida);
}
const vencimento = (c, ym) => `${ym}-${pad(Math.min(c.dia || 1, diasNoMes(ym)))}`;
function statusConta(c, ym) {
  const venc = vencimento(c, ym), despesa = S.despesas.find(d => d.id === c.pagos?.[ym]);
  if (despesa) return { st: 'paga', venc, despesa };
  return { st: venc < hoje() ? 'vencida' : 'aberta', venc };
}
function diariaEm(im, d) {
  const e = S.epocas.filter(x => x.inicio <= d && d <= x.fim && (!x.imovel || x.imovel === im.id))
    .sort((a, b) => (b.imovel ? 1 : 0) - (a.imovel ? 1 : 0) || difDias(a.fim, a.inicio) - difDias(b.fim, b.inicio))[0];
  return e ? { valor: e.diaria || 0, epoca: e.nome } : { valor: im.diaria || 0, epoca: '' };
}
function sugestaoPreco(im, entrada, saida) {
  let diarias = 0; const epocas = new Set();
  for (let d = entrada; d < saida; d = addDias(d, 1)) { const x = diariaEm(im, d); diarias += x.valor; if (x.epoca) epocas.add(x.epoca); }
  return { n: difDias(saida, entrada), diarias, total: diarias ? diarias + (im.limpeza || 0) : 0, epocas: [...epocas] };
}

/* ---------- alertas ---------- */
const NIVEIS = { critico: 0, serio: 1, aviso: 2 };
function alertas() {
  const t = hoje(), out = [], vistos = new Set();
  for (const r of S.reservas) {
    if (!ativa(r) || r.saida < t) continue;
    const o = conflitoDe(r);
    if (o && !vistos.has(o.id + r.id)) {
      vistos.add(r.id + o.id);
      out.push({ nivel: 'critico', titulo: `Datas em conflito na ${nomeImovel(r.imovel)}`, sub: `${r.hospede} (${rotPeriodo(r.entrada, r.saida)}) e ${o.hospede} (${rotPeriodo(o.entrada, o.saida)})`, acao: 'ver-reserva', id: r.id, botao: 'Ver' });
    }
  }
  for (const r of S.reservas) { // pré-reservas: o prazo do sinal está acabando
    if (!ehPre(r) || !r.prazo) continue;
    const ms = msPrazo(r);
    out.push(ms <= 6 * 36e5 ? { nivel: 'serio', titulo: `Pré-reserva de ${r.hospede} ${rotPrazo(r)}`, sub: `${nomeImovel(r.imovel)} · ${rotPeriodo(r.entrada, r.saida)} · confirme ou cobre o sinal antes de o prazo acabar`, acao: 'ver-reserva', id: r.id, botao: 'Ver' }
      : { nivel: 'aviso', titulo: `Pré-reserva: ${r.hospede} (${rotPrazo(r)})`, sub: `${nomeImovel(r.imovel)} · ${rotPeriodo(r.entrada, r.saida)}${r.sinal ? ` · sinal de ${din0(r.sinal)}` : ''}`, acao: 'ver-reserva', id: r.id, botao: 'Ver' });
  }
  for (const r of S.reservas) {
    if (!fechada(r)) continue;
    if (r.linkTrocadoEm && ativa(r) && r.saida >= hoje() && !(r.linkMandadoEm > r.linkTrocadoEm) && !(r.hRespEm > r.linkTrocadoEm) && !(r.linkTrocadoVisto > r.linkTrocadoEm)) out.push({ nivel: 'aviso', titulo: `O link do hóspede mudou: ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · ${rotPeriodo(r.entrada, r.saida)} · o endereço anterior parou de abrir. Se você já tinha mandado, mande o novo.`, acao: 'link-hospede', id: r.id, botao: 'Ver link' });
    if (r.hNova) out.push({ nivel: 'aviso', titulo: `Dados novos dos hóspedes: ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · ${rotPeriodo(r.entrada, r.saida)} · chegaram pelo link e só valem se você aceitar`, acao: 'link-hospede', id: r.id, botao: 'Conferir' });
    const f = falta(r), d = difDias(r.entrada, t), direto = !plataforma(r);
    if (r.sumiuCal && ativa(r)) out.push({ nivel: 'serio', titulo: `Sumiu do calendário do ${(CANAIS[r.sumiuCal.canal] || CANAIS.outro).nome}: ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · ${rotPeriodo(r.entrada, r.saida)} · tem pagamento anotado. Foi cancelada?`, acao: 'ver-reserva', id: r.id, botao: 'Ver' });
    if (f > 0 && r.saida < t) out.push({ nivel: 'serio', titulo: `Falta receber ${din0(f)} de ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · saiu ${rotDia(r.saida).toLowerCase()}`, acao: 'pagamento', id: r.id, botao: 'Registrar' });
    else if (f > 0 && direto && d >= 0 && d <= 3) out.push({ nivel: 'serio', titulo: `Saldo pendente: ${din0(f)} de ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · entra ${rotDia(r.entrada).toLowerCase()} · ${r.recebido > 0 ? `sinal de ${din0(r.recebido)} pago, falta o restante` : 'nada recebido ainda'}`, acao: 'pagamento', id: r.id, botao: 'Registrar' });
    else if (f > 0 && direto && d < 0 && r.saida >= t) out.push({ nivel: 'serio', titulo: `Saldo pendente: ${din0(f)} de ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · já está na casa`, acao: 'pagamento', id: r.id, botao: 'Registrar' });
    else if (f > 0 && !(r.recebido > 0) && ['direto', 'outro'].includes(r.canal) && d <= 7) out.push({ nivel: 'aviso', titulo: `Reserva sem pagamento: ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · entra ${rotDia(r.entrada).toLowerCase()} · ${din0(r.total)}`, acao: 'pagamento', id: r.id, botao: 'Registrar' });
    if (caucaoEmMaos(r) && r.saida < t) out.push({ nivel: 'aviso', titulo: `Caução de ${din0(r.caucao)} ainda não devolvida: ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · saiu ${rotDia(r.saida).toLowerCase()} · devolva ou marque que ficou com você`, acao: 'pagamento', id: r.id, botao: 'Resolver' });
    if (r.saida >= t && difDias(r.saida, t) <= 30 && !limpezaDa(r)) out.push({ nivel: difDias(r.saida, t) <= 2 ? 'serio' : 'aviso', titulo: `Sem limpeza marcada: saída de ${r.hospede}`, sub: `${nomeImovel(r.imovel)} · ${rotDia(r.saida).toLowerCase()}`, acao: 'marcar-limpeza', id: r.id, botao: 'Marcar' });
  }
  const ym = mesDe(t);
  for (const c of S.contas) {
    const s = statusConta(c, ym);
    if (s.st === 'vencida') out.push({ nivel: 'serio', titulo: `Conta vencida: ${c.nome}`, sub: `${nomeImovel(c.imovel)} · venceu ${rotDia(s.venc).toLowerCase()} · ${din0(c.valor)}`, acao: 'pagar-conta', id: c.id, botao: 'Pagar' });
    else if (s.st === 'aberta' && difDias(s.venc, t) <= 3) out.push({ nivel: 'aviso', titulo: `${c.nome} vence ${rotDia(s.venc).toLowerCase()}`, sub: `${nomeImovel(c.imovel)} · ${din0(c.valor)}`, acao: 'pagar-conta', id: c.id, botao: 'Pagar' });
  }
  if (!S.exemplo && liberado() && LIC.ate && difDias(LIC.ate, t) <= 5) {
    const d = difDias(LIC.ate, t);
    out.push({ nivel: d <= 1 ? 'serio' : 'aviso', titulo: `A mensalidade do painel vence ${d <= 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`}`, sub: `Está paga até ${dataLonga(LIC.ate)}. Renove para o painel não travar.`, acao: 'renovar', botao: 'Renovar' });
  }
  if (!S.exemplo && liberado() && !aceitou()) out.push({ nivel: 'aviso', titulo: S.termos ? 'Os termos e condições do Chave mudaram' : 'O Chave agora tem termos e condições', sub: 'Leia e confirme o aceite. Leva um minuto.', acao: 'ver-termos', botao: 'Ver' });
  const semValor = S.reservas.filter(r => ehReserva(r) && r.uid && !r.total && r.saida >= t).length;
  if (semValor) out.push({ nivel: 'aviso', titulo: `${plural(semValor, 'reserva importada', 'reservas importadas')} sem valor`, sub: 'Abra cada uma e complete nome, valor e pagamento.', acao: 'ir', aba: 'reservas', botao: 'Ver' });
  const atrasadas = S.tarefas.filter(x => !x.feita && x.data && x.data < t).length;
  if (atrasadas) out.push({ nivel: 'aviso', titulo: `${plural(atrasadas, 'tarefa atrasada', 'tarefas atrasadas')}`, sub: 'Conclua ou mude a data.', acao: 'ir', aba: 'tarefas', botao: 'Ver' });
  if (nuvem?.erro && Date.now() - (nuvem.ultimo || 0) > 6 * 3600 * 1000) out.push({ nivel: 'aviso', titulo: 'A nuvem não está sincronizando', sub: `${nuvem.erro}${nuvem.ultimo ? ` Última vez: ${quando(nuvem.ultimo)}.` : ''}`, acao: 'ir', aba: 'ajustes', botao: 'Ver' });
  if (nuvem) {
    const st = lerCalStatus();
    for (const im of S.imoveis) for (const c of im.calendarios || []) {
      const x = st[c.id];
      if (x?.erro && (x.falhas || 0) >= 2) out.push({ nivel: 'aviso', titulo: `O calendário do ${(CANAIS[c.canal] || CANAIS.outro).nome} não está atualizando`, sub: `${im.nome}: ${x.erro}`, acao: 'ver-calendarios', id: im.id, botao: 'Ver' });
    }
  }
  return out.sort((a, b) => NIVEIS[a.nivel] - NIVEIS[b.nivel]);
}

/* ---------- resumo do dia (regras fixas em cima dos dados, não é um modelo de IA) ---------- */
const lista = xs => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`;
const variosNomes = nome => /\s(e|&)\s/i.test(nome || ''); // "Ana e Rui Campos" numa reserva só: o verbo vai para o plural (entram, saem)
function resumoDia() {
  const t = hoje(), ym = mesDe(t), frases = [];
  const rs = S.reservas.filter(fechada);
  const entram = rs.filter(r => r.entrada === t), saem = rs.filter(r => r.saida === t), ficam = rs.filter(r => r.entrada < t && t < r.saida);
  const comHora = (r, campo) => { const h = imovelPor(r.imovel)?.[campo]; return `${r.hospede} (${nomeImovel(r.imovel)}${h ? `, ${h}` : ''})`; };
  const um = xs => xs.length === 1 && !variosNomes(xs[0].hospede);
  if (entram.length) frases.push(`Hoje ${um(entram) ? 'entra' : 'entram'} ${lista(entram.map(r => comHora(r, 'entradaHora')))}.`);
  if (saem.length) frases.push(`${entram.length ? 'E' : 'Hoje'} ${um(saem) ? 'sai' : 'saem'} ${lista(saem.map(r => comHora(r, 'saidaHora')))}.`);
  if (!entram.length && !saem.length) frases.push('Hoje não tem entrada nem saída.');
  if (ficam.length) frases.push(`${lista(ficam.map(r => r.hospede))} ${um(ficam) ? 'segue' : 'seguem'} na casa.`);
  const prox = rs.filter(r => r.entrada > t).sort((a, b) => a.entrada.localeCompare(b.entrada))[0];
  if (prox && !entram.length) frases.push(`A próxima entrada é ${rotDia(prox.entrada).toLowerCase()}: ${prox.hospede}, ${nomeImovel(prox.imovel)}.`);
  const oc = ocupacao(ym), m = resumoMes(ym), meta = S.perfil.meta || 0;
  let mes = `${maiuscula(MESES[parse(t).getMonth()])} está com ${pct(oc.p)} de ocupação e ${din0(m.bruto)} em reservas`;
  if (meta > 0) mes += m.bruto >= meta ? `, acima da meta de ${din0(meta)}` : `, ${pct(m.bruto / meta)} da meta de ${din0(meta)}`;
  frases.push(mes + '.');
  return frases.join(' ');
}

/* ---------- hóspedes ---------- */
const soDigitos = s => String(s || '').replace(/\D/g, '');
const chaveHospede = r => { const f = soDigitos(r.fone); return f.length >= 8 ? 'f' + f.slice(-9) : norm(r.hospede); };
function listaHospedes() {
  const m = new Map();
  for (const r of S.reservas) {
    if (r.bloqueio) continue;
    const k = chaveHospede(r); if (!k) continue;
    const h = m.get(k) || { chave: k, reservas: [] };
    h.reservas.push(r); m.set(k, h);
  }
  return [...m.values()].map(h => {
    h.reservas.sort((a, b) => b.entrada.localeCompare(a.entrada));
    const validas = h.reservas.filter(fechada);
    h.nome = h.reservas[0].hospede; h.fone = h.reservas.find(r => r.fone)?.fone || '';
    h.estadias = validas.length; h.total = soma(validas, r => r.total); h.pago = soma(validas, r => r.recebido); h.noites = soma(validas, noites); h.ultima = h.reservas[0];
    h.direto = h.reservas.some(r => !plataforma(r)); // já reservou direto alguma vez: só esse pode receber o convite para voltar
    h.voltou = validas.length >= 2; // já se hospedou mais de uma vez: vale oferecer datas antes de todo mundo
    h.imovel = (validas[0] || h.reservas[0]).imovel;
    return h;
  }).filter(h => h.estadias > 0 || h.reservas.some(ehPre)).sort((a, b) => b.ultima.entrada.localeCompare(a.ultima.entrada)); // quem só cancelou não vira hóspede
}
/* as noites livres de uma casa nos próximos dias, escritas para mandar no WhatsApp */
function datasLivresTxt(imId, dias = 60, max = 4) {
  const im = imovelPor(imId); if (!im) return '';
  const vaos = vaosLivres(imId, addDias(hoje(), 1), dias).filter(v => v.noites >= 2).slice(0, max);
  return vaos.map(v => `${rotPeriodo(v.de, v.ate)} (${plural(v.noites, 'noite', 'noites')})`).join(', ');
}

/* ---------- mensagens prontas ---------- */
function linkWhats(fone, texto) {
  let f = soDigitos(fone);
  if (f.length === 10 || f.length === 11) f = '55' + f;
  return `https://wa.me/${f}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}
function comoChamar(nome) {
  const n = String(nome || '').trim();
  return /^(fam[ií]lia|grupo|casal)\b/i.test(n) || / e /.test(n) ? n : n.split(/\s+/)[0] || 'tudo bem';
}
const dataFalada = s => { const d = parse(s); return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
function preencher(texto, r) {
  const im = imovelPor(r.imovel) || {};
  const mapa = {
    nome: comoChamar(r.hospede), imovel: im.nome || 'casa', entrada: dataFalada(r.entrada), saida: dataFalada(r.saida),
    hora_entrada: im.entradaHora || '15:00', hora_saida: im.saidaHora || '11:00', noites: String(noites(r)),
    total: din(r.total), recebido: din(r.recebido), falta: din(falta(r)),
    sinal: din(sinalDe(r) || r.sinal || 0), prazo: r.prazo ? prazoFalado(r) : '(defina o prazo da pré-reserva)', caucao: din(r.caucao || 0),
    datas_livres: datasLivresTxt(r.imovel) || 'poucas datas livres nos próximos dois meses',
    link_hospede: r.linkH ? urlPublica('h', r.linkH) : '(abra "Link do hóspede" na reserva para criar o link)',
    endereco: im.endereco || '(preencha o endereço do imóvel em Ajustes)', pix: S.perfil.pix || '(preencha a sua chave Pix em Ajustes)',
  };
  const txt = String(texto || '').replace(/\{(\w+)\}/g, (m, k) => (k in mapa ? mapa[k] : m));
  return plataforma(r) ? semConviteDireto(txt) : txt;
}
/* Airbnb e Booking proíbem chamar o hóspede para fechar por fora, até "da próxima vez". Na reserva de plataforma, a frase
   que convida a voltar direto sai sozinha da mensagem (a do agradecimento tem uma). Na reserva direta, fica. */
const semConviteDireto = t => t.replace(/[ \t]*[^.!?\n]*\b(?:chamar|falar|reservar|fechar|combinar)\s+(?:direto|diretamente)\b[^.!?\n]*[.!?]+/gi, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/* ---------- peças da interface ---------- */
const ui = { aba: 'inicio', mes: mesDe(hoje()), finMes: mesDe(hoje()), resSeg: 'proximas', tarTipo: '', busca: '', calScroll: null, vCasa: null, vSub: 'resumo', vFiltro: '', vLote: null, vLeilao: 'lista', vCalc: null };
const ABAS = ['inicio', 'calendario', 'reservas', 'assistente', 'tarefas', 'financeiro', 'modelo3d', 'ajustes'];
/* Duas áreas no mesmo painel: temporada (as abas de sempre) e compra e venda (abas que começam com "v-"). */
const K_AREA = PREFIXO + 'area', K_VENDAS = PREFIXO + 'vendas';
/* A área de compra e venda fica escondida de quem usa o painel de temporada. Ela só
   aparece para quem chegou pelo link com #vendas (o aparelho lembra) ou para quem
   já tem casas ou leilões guardados (por exemplo, o segundo aparelho da mesma conta). */
const vendasNoAparelho = () => !!CV && (!!ui.vendas || lsLer(K_VENDAS) === '1');
const vendasLigada = () => vendasNoAparelho() || (!!CV && !S.exemplo && (S.casas.length > 0 || S.leiloes.length > 0));
const ligarVendas = () => { if (!CV) return; ui.vendas = true; lsGravar(K_VENDAS, '1'); };
const areaV = () => vendasLigada() && (ui.aba.startsWith('v-') || (ui.aba === 'ajustes' && ui.areaAjustes === 'v'));
const inicioDaArea = () => (areaV() ? 'v-inicio' : 'inicio');
/* #aba ou #aba/parte (a Escola abre, por exemplo, #ajustes/epocas): a parte rola até o bloco certo depois de abrir */
let partePedida = '';
const abaDoEndereco = () => { const [h, parte = ''] = location.hash.slice(1).split('/'); partePedida = /^[a-z0-9-]{2,20}$/.test(parte) ? parte : ''; if (h !== 'vendas') return h; ligarVendas(); return 'v-inicio'; };
function irParaParte() {
  const p = partePedida; partePedida = '';
  if (!p || !$(`#v .parte-${p}`)) return;
  // o painel pode desenhar de novo logo depois de abrir (servidor, conta): o bloco é buscado na hora de rolar, não antes
  const rola = (suave = true) => { const el = $(`#v .parte-${p}`); if (!el) return; el.scrollIntoView({ block: 'start', behavior: suave && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); el.classList.add('parte-luz'); setTimeout(() => el.classList.remove('parte-luz'), 2400); };
  setTimeout(rola, 60);
  setTimeout(() => { const el = $(`#v .parte-${p}`); if (el && Math.abs(el.getBoundingClientRect().top) > innerHeight * .4 && scrollY < 40) rola(false); }, 700); // ainda no topo: o primeiro desenho foi trocado no meio
}

const limita = p => Math.min(1, Math.max(0, p || 0));
const medidor = (p, rotulo) => `<div class="medidor" role="meter" aria-label="${esc(rotulo)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(limita(p) * 100)}"><span style="width:${(limita(p) * 100).toFixed(1)}%"></span></div>`;
const pillCanal = r => r.bloqueio ? `<span class="canal">${ic('cadeado')}Bloqueado</span>` : `<span class="canal"><i class="ponto c-${esc(r.canal)}"></i>${canalDe(r).nome}</span>`;
function tagPagamento(r) {
  if (r.bloqueio) return '';
  if (r.status === 'expirada') return `<span class="tag">${ic('relogio')}Pré-reserva vencida</span>`;
  if (!ativa(r)) return `<span class="tag">Cancelada</span>`;
  if (ehPre(r)) return `<span class="tag tag-pre">${ic('relogio')}Pré-reserva · ${rotPrazo(r)}</span>`;
  if (plataforma(r)) return `<span class="tag tag-ok">${ic('check')}Pago pelo ${canalDe(r).nome}</span>`;
  if (!r.total) return `<span class="tag">${ic('info')}Sem valor</span>`;
  const f = falta(r), caucao = caucaoEmMaos(r) ? `<span class="tag">${ic('cadeado')}Caução ${din0(r.caucao)}</span>` : '';
  if (f <= 0) return `<span class="tag tag-ok">${ic('check')}Pago</span>${caucao}`;
  return `<span class="tag tag-aviso">${ic('relogio')}${r.recebido > 0 ? `Sinal pago · falta ${din0(f)}` : 'A receber'}</span>${caucao}`;
}
/* Imagens da casa 3D de exemplo (a mesma da página de vendas), para as telas não ficarem só em texto: de dia no tema claro,
   de noite no escuro (a troca é no CSS). Para desligar as imagens e a foto da casa de uma vez, troque por false. */
const VISUAL = true;
const i3d = (qual, cls = '') => (VISUAL ? `<span class="i3d i3d-${qual}${cls ? ' ' + cls : ''}" aria-hidden="true"></span>` : '');
const fotoOk = f => typeof f === 'string' && f.length < 200000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f);
/* a "cara" de um imóvel: a foto que o dono mandou ou, sem foto, as iniciais do nome (Casa da Praia: CP) */
const PALAVRA_MIUDA = /^(d[aeo]s?|e|a|o|em|no|na|n[ao]s)$/i;
const iniciais = nome => {
  const ps = String(nome || '').trim().split(/\s+/).filter(Boolean), boas = ps.filter(x => !PALAVRA_MIUDA.test(x));
  const us = boas.length ? boas : ps; if (!us.length) return '';
  return (us.length > 1 ? us[0][0] + us[us.length - 1][0] : us[0].slice(0, 2)).toUpperCase();
};
const semFoto = (nome, c = '') => { const t = iniciais(nome); return `<span class="im-foto im-inicial${c}" aria-hidden="true">${t ? `<span>${esc(t)}</span>` : ic('casa')}</span>`; };
const fotoIm = (im, cls = '') => {
  const c = cls ? ' ' + cls : '';
  return fotoOk(im.foto) ? `<span class="im-foto${c}" aria-hidden="true"><img src="${im.foto}" alt="" decoding="async"></span>` : semFoto(im.nome, c);
};
const icImovel = im => (VISUAL ? fotoIm(im) : `<span class="item-ic">${ic('casa')}</span>`);
/* A foto é reduzida no próprio aparelho antes de guardar: recorte 4:3 pelo centro, 480×360, JPEG leve (uns 30 KB).
   Assim ela cabe nos dados da conta e vai junto para os outros aparelhos sem pesar. */
function reduzirFoto(arq) {
  return new Promise((ok, falha) => {
    if (!arq || !/^image\//.test(arq.type || '')) return falha(new Error('Escolha um arquivo de foto.'));
    const url = URL.createObjectURL(arq), im = new Image(), fim = () => URL.revokeObjectURL(url);
    im.onload = () => {
      try {
        const W = 480, H = 360, iw = im.naturalWidth, ih = im.naturalHeight; if (!iw || !ih) throw new Error('vazia');
        const esc = Math.max(W / iw, H / ih), sw = W / esc, sh = H / esc, sx = (iw - sw) / 2, sy = (ih - sh) / 2;
        const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); return [c, g]; };
        let fonte = im, fx = sx, fy = sy, fw = sw, fh = sh;
        if (sw > W * 2.2) { const [c2, g2] = tela(W * 2, H * 2); g2.drawImage(im, sx, sy, sw, sh, 0, 0, W * 2, H * 2); fonte = c2; fx = 0; fy = 0; fw = W * 2; fh = H * 2; } // foto grande: reduz em dois passos, fica mais nítida
        const [c, g] = tela(W, H); g.drawImage(fonte, fx, fy, fw, fh, 0, 0, W, H);
        let q = 0.8, d = c.toDataURL('image/jpeg', q);
        while (d.length > 62000 && q > 0.42) { q -= 0.08; d = c.toDataURL('image/jpeg', q); }
        fim(); if (!fotoOk(d)) throw new Error('formato'); ok(d);
      } catch (e) { fim(); falha(new Error('Não consegui usar essa foto. Tente outra.')); }
    };
    im.onerror = () => { fim(); falha(new Error('Não consegui abrir essa foto. Tente outra.')); };
    im.src = url;
  });
}
const campoFoto = (im, k) => `<div class="foto-campo">
    <span class="foto-previa">${im && fotoOk(im.foto) ? `<span class="im-foto" aria-hidden="true"><img src="${im.foto}" alt=""></span>` : semFoto(im?.nome)}</span>
    <div class="foto-txt"><b>Foto da casa</b><span class="foto-dica">${im && fotoOk(im.foto) ? 'Aparece no Início, nas listas e na Assistente.' : 'Sem foto, a casa aparece com as iniciais do nome.'}</span>
      <div class="foto-botoes"><label class="btn-mini">${ic('mais')}<span class="foto-rot">${im && fotoOk(im.foto) ? 'Trocar a foto' : 'Escolher foto'}</span><input type="file" id="arq-foto" accept="image/*" hidden></label><button type="button" class="btn-mini" data-a="foto-tirar" data-k="${k}" ${im && fotoOk(im.foto) ? '' : 'hidden'}>Tirar a foto</button></div></div>
    <input type="hidden" name="foto" value="${im && fotoOk(im.foto) ? im.foto : ''}"></div>`;
async function fotoEscolhida(alvo) {
  const cx = alvo.closest('.foto-campo'), arq = alvo.files[0]; alvo.value = ''; if (!cx || !arq) return;
  try {
    const d = await reduzirFoto(arq);
    cx.querySelector('[name=foto]').value = d;
    cx.querySelector('.foto-previa').innerHTML = `<span class="im-foto" aria-hidden="true"><img src="${d}" alt=""></span>`;
    cx.querySelector('.foto-rot').textContent = 'Trocar a foto'; cx.querySelector('[data-a="foto-tirar"]').hidden = false;
    cx.querySelector('.foto-dica').textContent = 'Foto escolhida. Toque em Salvar para guardar.';
  } catch (e) { erro(e.message); }
}
function capaImagem() {
  if (!VISUAL) return '';
  const fs = S.imoveis.filter(im => fotoOk(im.foto)).slice(0, 2);
  // sem foto das casas: a chave do Chave girando devagar (parada para quem pediu menos movimento no aparelho)
  return fs.length ? `<span class="capa-fotos n${fs.length}" aria-hidden="true">${fs.map(im => `<img src="${im.foto}" alt="" decoding="async">`).join('')}</span>`
    : `<span class="capa-chave" aria-hidden="true"><picture><source srcset="${RAIZ_APP}img/chave-parada.webp" media="(prefers-reduced-motion: reduce)"><img src="${RAIZ_APP}img/chave-giro.webp" alt="" width="360" height="360" decoding="async" fetchpriority="low"></picture></span>`;
}
/* como a casa está hoje, em poucas palavras */
function situacaoCasa(im) {
  const t = hoje(), rs = S.reservas.filter(r => ativa(r) && r.imovel === im.id);
  const agora = rs.find(r => r.entrada <= t && t < r.saida);
  if (agora) return [agora.bloqueio ? `Bloqueada até ${rotDia(agora.saida).toLowerCase()}` : agora.entrada === t ? 'Entrada hoje' : `Ocupada até ${rotDia(agora.saida).toLowerCase()}`, true];
  const prox = rs.filter(r => r.entrada > t && !r.bloqueio).sort((x, y) => (x.entrada < y.entrada ? -1 : 1))[0];
  return [prox ? `Livre · entra ${rotDia(prox.entrada).toLowerCase()}` : 'Livre, sem reserva à vista', false];
}
/* fileira com as casas, cada uma com a sua imagem (no Início) */
function faixaCasas() {
  if (!VISUAL || !S.imoveis.length) return '';
  const ym = mesDe(hoje());
  return `<section class="casas-faixa" aria-label="Suas casas"><ul>${S.imoveis.map(im => { const [sit, on] = situacaoCasa(im); return `<li><button class="casa-cartao${on ? ' on' : ''}" type="button" data-a="editar-imovel" data-id="${im.id}">${fotoIm(im, 'casa-f')}<span class="casa-t"><b>${esc(im.nome)}</b><span>${esc(sit)}</span></span><span class="casa-o" title="Ocupação do mês">${pct(ocupacao(ym, im.id).p)}</span></button></li>`; }).join('')}</ul></section>`;
}
const vazioBox = (titulo, texto, botao, acao) => { const corpo = `<p class="vazio-t">${titulo}</p><p>${texto}</p>${botao ? `<button class="btn btn-sec" type="button" data-a="${acao}">${ic('mais')}${botao}</button>` : ''}`; return `<div class="vazio">${corpo}</div>`; };
const cabeca = (titulo, sub = '', extra = '') => `<header class="cabeca"><div class="cabeca-txt"><h1 tabindex="-1">${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${extra}</header>`;
const bloco = (titulo, corpo, acao = '', cls = '') => `<section class="bloco ${cls}"><div class="bloco-topo"><h2>${titulo}</h2>${acao}</div>${corpo}</section>`;
const linkAcao = (txt, acao, attrs = '') => `<button class="topo-link" type="button" data-a="${acao}" ${attrs}>${txt}${ic('dir')}</button>`;
const navMes = (ym, acao) => `<div class="mesnav" role="group" aria-label="Mês"><button type="button" class="ic-btn" data-a="${acao}" data-d="-1" aria-label="Mês anterior">${ic('esq')}</button><span class="mesnav-m" aria-live="polite">${maiuscula(rotMes(ym))}</span><button type="button" class="ic-btn" data-a="${acao}" data-d="1" aria-label="Próximo mês">${ic('dir')}</button>${ym !== mesDe(hoje()) ? `<button type="button" class="btn-mini" data-a="${acao}" data-d="0">Hoje</button>` : ''}</div>`;
function bannerExemplo() {
  // fica preso no alto de todas as telas: quem está no exemplo precisa saber, o tempo todo, que não é o painel dele
  return `<div class="exemplo-faixa" role="note"><p><b>Você está no exemplo.</b> O que você anotar aqui não fica guardado.</p><button class="btn-mini" type="button" data-a="comecar-zero">Começar o meu painel</button></div>`;
}
/* a faixa da versão de teste: fica em todas as telas, para ninguém confundir com o painel de verdade */
const bannerTeste = () => (MODO_TESTE ? `<div class="exemplo-faixa faixa-teste" role="note"><p><b>Versão de teste, liberada.</b> Nada é cobrado, e o que você anota aqui fica só neste aparelho, separado do painel de verdade. Aqui não tem conta na nuvem, IA, links nem pedido do Modelo 3D.</p><a class="btn-mini" href="${RAIZ_APP}">Painel de verdade</a></div>` : '');
function primeiroPasso() {
  const passos = [
    ['Cadastre o seu imóvel', 'Nome, diária e os horários de entrada e saída.', false],
    ['Ligue o Airbnb e o Booking', 'Você cola o link do calendário de cada anúncio, uma vez. As reservas entram sozinhas e o painel monta o calendário, os alertas e o financeiro.', false],
  ];
  const agora = passos.findIndex(x => !x[2]);
  return `<section class="passo passos-ini"><h2>Vamos deixar o painel pronto</h2>
    <p class="passos-sub">São dois passos. O primeiro leva um minuto.</p>
    <ol class="passos-lista">${passos.map(([t, d, feito], k) => `<li class="${feito ? 'feito' : k === agora ? 'agora' : 'depois'}"><span class="passos-n" aria-hidden="true">${feito ? ic('check') : k + 1}</span><div><b>${t}</b><span>${d}</span>${k === agora && k === 0 ? `<button class="btn" type="button" data-a="novo-imovel">${ic('mais')}Cadastrar imóvel</button>` : ''}</div></li>`).join('')}</ol></section>`;
}
function itemReserva(r, comImovel = true) {
  const d = parse(r.entrada);
  const sub = [comImovel ? esc(nomeImovel(r.imovel)) : '', rotPeriodo(r.entrada, r.saida), plural(noites(r), 'noite', 'noites')].filter(Boolean).join(' · ');
  return `<li><button class="item item-res ${ativa(r) ? '' : 'cancelada'}" type="button" data-a="ver-reserva" data-id="${r.id}">
    <span class="res-dia" aria-hidden="true"><b>${d.getDate()}</b><small>${MES_C[d.getMonth()]}</small></span>
    <span class="item-txt"><span class="item-t">${esc(r.hospede)}</span><span class="item-s">${sub}</span><span class="item-m">${pillCanal(r)}${tagPagamento(r)}</span></span>
    ${r.bloqueio ? '' : `<span class="item-v">${r.total ? din0(r.total) : ''}</span>`}
  </button></li>`;
}
function itemTarefa(x, comData = true) {
  const t = hoje(), tp = tipoTarefa(x.tipo), atrasada = !x.feita && x.data && x.data < t;
  const sub = [tp.nome, x.imovel ? esc(nomeImovel(x.imovel)) : '', esc(x.quem || ''), comData && x.data ? rotDia(x.data) : '', x.custo ? din0(x.custo) : ''].filter(Boolean).join(' · ');
  return `<li class="tarefa ${x.feita ? 'feita' : ''} ${atrasada ? 'atrasada' : ''}">
    <button class="caixa" type="button" role="checkbox" aria-checked="${x.feita ? 'true' : 'false'}" aria-label="${x.feita ? 'Desmarcar' : 'Concluir'}: ${esc(x.titulo)}" data-a="tarefa-feita" data-id="${x.id}">${ic('check')}</button>
    <button class="tarefa-txt" type="button" data-a="editar-tarefa" data-id="${x.id}"><span class="item-t">${esc(x.titulo)}</span><span class="item-s">${ic(tp.ic)}${sub}${atrasada ? ' · atrasada' : ''}</span></button>
  </li>`;
}

/* ---------- conta obrigatória ----------
   O painel só abre com e-mail e senha. Quem já usava sem conta (ou com o código antigo de 20 letras) cria a conta aqui,
   e o que está no aparelho vai junto. O exemplo continua aberto para quem só quer olhar. */
const precisaConta = () => pronto && !S.boasVindas && !S.exemplo && !MODO_TESTE && !nuvem?.email; // a versão de teste não tem conta: fica só no aparelho
function viewPrecisaConta() {
  const tem = S.imoveis.length > 0 || S.reservas.length > 0;
  return `<section class="bv intro bv-t bv-conta">
    <div class="intro-topo">
      <p class="intro-marca" aria-hidden="true">${MARCA_SVG}Chave</p>
      <h1 tabindex="-1">Crie a sua conta para continuar</h1>
      <p class="bv-sub">Agora o painel abre com o seu e-mail. Assim ele fica guardado e você entra em qualquer celular ou computador.${tem ? ' <b>O que já está neste aparelho vai junto para a conta.</b>' : ''}</p>
      <div class="bv-botoes">${botoesEntrar('precisa')}</div>
    </div>
  </section>`;
}

/* ---------- boas-vindas ---------- */
const MARCA_SVG = '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="7.2" class="marca-bg"/><g transform="translate(4.125 3.94) scale(.04637)"><path class="marca-casa" d="M96 232 256 96l160 136v168a26 26 0 0 1-26 26H122a26 26 0 0 1-26-26Z"/><g class="marca-fura"><circle cx="256" cy="232" r="40"/><path d="M256 272v120M256 332h40M256 384h32"/></g></g></svg>';
function viewBoasVindas() {
  const preco = `${diasGratis()} dias grátis, depois a partir de R$ ${numP(PIX.casas[0].valor)} por mês, pelo número de casas`;
  if (areaV()) return CV.intro(preco, MARCA_SVG);
  return `<section class="bv intro bv-t">
    <div class="intro-topo">
      <p class="intro-marca" aria-hidden="true"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="7.2" class="marca-bg"/><g transform="translate(4.125 3.94) scale(.04637)"><path class="marca-casa" d="M96 232 256 96l160 136v168a26 26 0 0 1-26 26H122a26 26 0 0 1-26-26Z"/><g class="marca-fura"><circle cx="256" cy="232" r="40"/><path d="M256 272v120M256 332h40M256 384h32"/></g></g></svg>Chave</p>
      <p class="intro-selo">Para quem aluga casa por temporada</p>
      <h1 tabindex="-1">O painel do seu imóvel</h1>
      <p class="bv-sub">Airbnb, Booking e reservas diretas num calendário só. Você vê quem chega, quanto falta receber, a limpeza da semana e o lucro do mês, sem planilha e sem caderno.</p>
      <form id="bv-form" class="bv-form" novalidate>
        <div class="bv-botoes">
          ${botoesEntrar('inicio')}
          <button class="btn btn-sec largo" type="submit" name="modo" value="exemplo">Ver o exemplo</button>
          <p class="bvt-dica">${codigoLigado() ? 'Para entrar ou criar a conta, basta o e-mail: chega um código nele, sem senha. O exemplo são duas casas inventadas, para mexer à vontade.' : 'Duas casas inventadas, com meses de reservas, para você mexer à vontade. Não pede cadastro e não cobra nada.'}</p>
        </div>
      </form>
      ${codigoLigado() || MODO_TESTE ? '' : `<p class="bvt-entrar-linha"><button class="bvt-entrar" type="button" data-a="entrar-conta">${ic('usuario')}Já tenho conta</button></p>`}
    </div>

    <div class="bvt-palco">
      <p class="bvt-leg">O Início do painel, com dados de exemplo</p>
      <figure class="intro-tela intro-tela-1"><img src="${RAIZ_APP}intro-inicio.jpg" width="780" height="1520" alt="A tela de início do painel: o resumo do dia, com quem entra e quanto já entrou no mês, e a lista do que pede atenção."></figure>
    </div>

    <div class="intro-bloco">
      <h2>Tudo o que a casa pede, num lugar só</h2>
      <ul class="intro-lista">
        <li>${ic('calendario')}<div><b>Um calendário para todos os canais</b><span>Airbnb, Booking e reservas diretas juntas, uma linha por imóvel. Data ocupada não aceita reserva nova.</span></div></li>
        <li>${ic('grafico')}<div><b>O dinheiro na ponta do lápis</b><span>Sinal, restante, as taxas de cada plataforma, as despesas e o lucro de verdade de cada mês.</span></div></li>
        <li>${ic('tarefas')}<div><b>Limpeza e manutenção em dia</b><span>Checklist de entrada e de saída, quem limpa, quanto custa e as contas que vencem.</span></div></li>
        <li>${ic('balao')}<div><b>Mensagens prontas para o WhatsApp</b><span>Confirmação, instruções de chegada, cobrança do restante e agradecimento, com um toque.</span></div></li>
      </ul>
    </div>

    <div class="intro-bloco">
      <h2>Veja por dentro</h2>
      <div class="intro-galeria" tabindex="0" role="group" aria-label="Telas do painel. Role para o lado para ver todas.">
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-calendario.jpg" width="780" height="1520" loading="lazy" alt="O calendário: as reservas de cada casa, coloridas por canal."><figcaption>O mês inteiro de cada casa, com a cor de cada canal</figcaption></figure>
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-assistente.jpg" width="780" height="1520" loading="lazy" alt="A Assistente: quanto há a receber, o que cobrar hoje e perguntas prontas, como qual casa está parada."><figcaption>A Assistente responde com os números da sua casa</figcaption></figure>
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-financeiro.jpg" width="780" height="1520" loading="lazy" alt="O financeiro: o lucro do mês, já sem as taxas e as despesas."><figcaption>O lucro do mês, já sem as taxas e as despesas</figcaption></figure>
        <figure class="intro-tela"><img src="${RAIZ_APP}intro-tarefas.jpg" width="780" height="1520" loading="lazy" alt="As tarefas: limpeza, manutenção e compras de cada casa, por dia."><figcaption>Limpeza, manutenção e compras de cada casa</figcaption></figure>
      </div>
    </div>

    <div class="intro-bloco">
      <h2>Como começar</h2>
      <ol class="intro-passos">
        <li><span><b>Veja o exemplo.</b> Duas casas inventadas, com meses de reservas, para você mexer à vontade.</span></li>
        <li><span><b>Entre com o seu e-mail.</b> ${codigoLigado() ? 'Chega um código nele e a conta nasce na hora. Depois' : 'Crie a conta com e-mail e senha. Depois'} cadastre a casa e traga as reservas do Airbnb e do Booking.</span></li>
        <li><span><b>Escolha o plano.</b> ${esc(preco)}.</span></li>
      </ol>
      <div class="bv-botoes">
        ${MODO_TESTE ? '<button class="btn largo" type="submit" form="bv-form" name="modo" value="zero">Começar o teste</button>' // na versão de teste não há conta: o painel começa direto neste aparelho
          : `<button class="btn largo" type="button" data-a="${codigoLigado() ? 'entrar-email' : 'criar-conta-inicio'}" data-inicio="1">${codigoLigado() ? 'Entrar com e-mail' : 'Criar minha conta'}</button>`}
        <button class="btn btn-sec largo" type="submit" form="bv-form" name="modo" value="exemplo">Ver o exemplo</button>
      </div>
    </div>

    <p class="bv-nota">${ic('cadeado')}${codigoLigado() ? 'Você entra com o seu e-mail em qualquer celular ou computador, e os dados ficam cifrados na sua conta.' : 'Você entra com e-mail e senha em qualquer celular ou computador, e os dados vão cifrados.'}</p>
    <p class="bv-termos">${linkTermos('Termos e condições')}</p>
  </section>`;
}

/* ---------- início ---------- */
function saudacao() { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function agenda(dias = 7) {
  const t = hoje(), out = [];
  for (let i = 0; i < dias; i++) {
    const d = addDias(t, i), ev = [];
    for (const r of S.reservas) {
      if (!ehReserva(r)) continue;
      const im = imovelPor(r.imovel);
      if (r.saida === d) ev.push({ k: 'sai', hora: im?.saidaHora || '', r });
      if (r.entrada === d) ev.push({ k: 'entra', hora: im?.entradaHora || '', r });
    }
    const tars = S.tarefas.filter(x => !x.feita && x.data === d);
    if (ev.length || tars.length) out.push({ d, ev: ev.sort((a, b) => a.hora.localeCompare(b.hora)), tars });
  }
  return out;
}
function blocoAlertas(al, cls = '') {
  if (!al.length) return bloco('Atenção', `<p class="tudo-ok">${ic('check')}Tudo em ordem. Nenhuma reserva sem pagamento, sem limpeza marcada ou conta vencendo.</p>`, '', cls);
  const icone = { critico: 'alerta', serio: 'alerta', aviso: 'info' };
  return bloco('Atenção', `<ul class="alertas">${al.map(a => `<li class="alerta n-${a.nivel}">
    <span class="alerta-ic">${ic(icone[a.nivel])}</span>
    <div class="alerta-txt"><p class="alerta-t">${esc(a.titulo)}</p><p class="alerta-s">${esc(a.sub)}</p></div>
    <button class="btn-mini" type="button" data-a="${a.acao}" ${a.id ? `data-id="${a.id}"` : ''} ${a.aba ? `data-aba="${a.aba}"` : ''}>${a.botao}</button>
  </li>`).join('')}</ul>`, `<span class="conta-n" aria-label="${plural(al.length, 'alerta', 'alertas')}">${al.length}</span>`, cls);
}
function viewInicio() {
  const t = hoje(), ym = mesDe(t), d = parse(t), mesNome = MESES[d.getMonth()];
  const capaImg = capaImagem(), cab = `<header class="cabeca${VISUAL ? ' capa' + (capaImg.includes('capa-fotos') ? '' : ' capa-texto') : ''}"><div class="cabeca-txt"><p class="olho">${maiuscula(DIAS[d.getDay()])}, ${d.getDate()} de ${mesNome}</p><h1 tabindex="-1">${saudacao()}${S.perfil.nome ? `, ${esc(S.perfil.nome.trim().split(/\s+/)[0])}` : ''}</h1>${S.perfil.nome || S.exemplo ? '' : '<button type="button" class="link link-nome" data-a="perfil">Como podemos te chamar?</button>'}</div>${capaImg}</header>`;
  if (!S.imoveis.length) return cab + primeiroPasso() + cartaoEscola();
  const m = resumoMes(ym), oc = ocupacao(ym), meta = S.perfil.meta || 0;
  const abertas = S.reservas.filter(r => fechada(r) && falta(r) > 0), aReceber = soma(abertas, falta);
  const painel = `<section class="painel-mes" aria-label="${maiuscula(mesNome)} em números">
    <div class="pm-heroi">
      <p class="rot">Reservas de ${mesNome}</p>
      <p class="heroi-num">${din0(m.bruto)}</p>
      <p class="pm-sub">${m.reservas.length ? `${plural(m.reservas.length, 'reserva', 'reservas')} · ${din0(m.liquido)} depois das taxas das plataformas` : 'Nenhuma reserva com entrada neste mês ainda'}</p>
      ${meta > 0 ? `<div class="pm-meta"><div class="pm-meta-l"><span>Meta do mês</span><button type="button" class="link" data-a="meta">${pct(m.bruto / meta)} de ${din0(meta)}</button></div>${medidor(m.bruto / meta, 'Meta do mês')}</div>`
        : `<button type="button" class="btn-mini" data-a="meta">${ic('alvo')}Definir meta do mês</button>`}
    </div>
    <div class="pm-kpis">
      <div class="kpi"><p class="rot">Ocupação</p><p class="kpi-v">${pct(oc.p)}</p>${medidor(oc.p, 'Ocupação do mês')}<p class="kpi-s">${oc.noites} de ${plural(oc.total, 'noite', 'noites')}</p></div>
      <div class="kpi"><p class="rot">Lucro do mês</p><p class="kpi-v">${din0(m.lucro)}</p><p class="kpi-s">${m.desp ? `depois de ${din0(m.desp)} em despesas` : 'sem despesas anotadas'}</p></div>
      <div class="kpi"><p class="rot">A receber</p><p class="kpi-v">${din0(aReceber)}</p><p class="kpi-s">${abertas.length ? `de ${plural(abertas.length, 'reserva', 'reservas')}` : 'tudo recebido'}</p></div>
    </div>
  </section>`;
  const ag = agenda(7);
  const agendaHtml = ag.length ? ag.map(g => `<div class="ag-dia"><h3>${rotDia(g.d)}${feriado(g.d) ? ` <span class="fer">${ic('estrela')}${feriado(g.d)}</span>` : ''}</h3><ul class="lista">
      ${g.ev.map(e => `<li><button class="item" type="button" data-a="ver-reserva" data-id="${e.r.id}"><span class="item-ic k-${e.k}">${ic(e.k)}</span><span class="item-txt"><span class="item-t">${e.k === 'entra' ? (variosNomes(e.r.hospede) ? 'Entram' : 'Entra') : (variosNomes(e.r.hospede) ? 'Saem' : 'Sai')} ${esc(e.r.hospede)}${ehPre(e.r) ? ' <small class="pre-mini">pré-reserva</small>' : ''}</span><span class="item-s">${esc(nomeImovel(e.r.imovel))}${e.hora ? ` · ${e.k === 'entra' ? 'a partir das' : 'até as'} ${e.hora}` : ''}${e.k === 'entra' && e.r.pessoas ? ` · ${plural(e.r.pessoas, 'pessoa', 'pessoas')}` : ''}${ehPre(e.r) ? ` · ${rotPrazo(e.r)}` : ''}</span></span>${ic('dir', 'seta')}</button></li>`).join('')}
      ${g.tars.map(x => itemTarefa(x, false)).join('')}
    </ul></div>`).join('') : `<p class="calmo">Nada marcado para os próximos 7 dias.</p>`;
  const proximas = S.reservas.filter(r => ativa(r) && r.entrada > t).sort((a, b) => a.entrada.localeCompare(b.entrada)).slice(0, 5);
  /* a ordem é a do dia: primeiro o que fazer hoje (o resumo, o que pede atenção e a agenda que começa hoje),
     depois como vai o mês, as casas, o curso de brinde e as próximas reservas. No computador (painel.css,
     .inicio-grade), as próximas reservas sobem para baixo do "Atenção", ao lado da agenda da semana. */
  return cab
    + blocoResumo()
    + (conviteConta() || conviteCalendarios())
    + `<div class="inicio-grade">${blocoAlertas(alertas(), 'ig-atencao')}
      ${bloco('Próximos 7 dias', agendaHtml, linkAcao('Calendário', 'ir', 'data-aba="calendario"'), 'ig-agenda')}
      ${painel}${faixaCasas()}${cartaoEscola()}${blocoAvaliacao()}
      ${bloco('Próximas reservas', proximas.length ? `<ul class="lista">${proximas.map(r => itemReserva(r)).join('')}</ul>` : vazioBox('Nenhuma reserva chegando', 'Anote a próxima reserva para ela entrar no calendário.', 'Nova reserva', 'nova-reserva'), linkAcao('Todas', 'ir', 'data-aba="reservas"'), 'ig-proximas')}</div>`;
}

/* ---------- calendário ---------- */
function rotulosBarra(r) {
  if (r.bloqueio) return [r.hospede || 'Bloqueado', 'Bloqueado', ''];
  const nome = String(r.hospede || '').trim(), primeiro = nome.split(/\s+/)[0] || '';
  return [...new Set([nome, primeiro, primeiro.charAt(0)])].filter(Boolean).concat('');
}
function viewCalendario() {
  const ym = ui.mes, n = diasNoMes(ym), t = hoje(), ini = `${ym}-01`, fimEx = `${addMes(ym, 1)}-01`;
  const cab = cabeca('Calendário', 'Todas as reservas, de todos os canais, numa linha por imóvel.', navMes(ym, 'cal-mes'));
  if (!S.imoveis.length) return cabeca('Calendário') + primeiroPasso();
  const dias = [...Array(n)].map((_, i) => `${ym}-${pad(i + 1)}`);
  const clsDia = d => `${[0, 6].includes(parse(d).getDay()) ? 'fds' : ''} ${d === t ? 'hoje' : ''} ${feriado(d) ? 'fer' : ''}`;
  const topo = dias.map(d => `<div class="cal-dia ${clsDia(d)}"${feriado(d) ? ` title="${esc(feriado(d))}"` : ''}><span class="cal-dl">${DIA_L[parse(d).getDay()]}</span><span class="cal-dn">${Number(d.slice(8))}</span>${feriado(d) ? '<i class="cal-fer" aria-hidden="true"></i>' : ''}</div>`).join('');
  const linhas = S.imoveis.map(im => {
    const oc = ocupacao(ym, im.id);
    const cels = dias.map(d => `<button type="button" class="cal-cel ${clsDia(d)}" data-a="nova-reserva" data-imovel="${im.id}" data-dia="${d}" aria-label="${esc(im.nome)}, ${rotDataLonga(d)}: anotar reserva"></button>`).join('');
    const barras = S.reservas.filter(r => ativa(r) && r.imovel === im.id && r.entrada < fimEx && r.saida >= ini).sort((a, b) => a.entrada.localeCompare(b.entrada)).map(r => {
      const a = Math.max(0, difDias(r.entrada, ini) + 0.5), b = Math.min(n, difDias(r.saida, ini) + 0.5);
      const cls = [r.bloqueio ? 'c-bloqueio' : `c-${r.canal}`, ehPre(r) ? 'pre' : '', r.entrada < ini ? 'corta-ini' : '', difDias(r.saida, ini) + 0.5 > n ? 'corta-fim' : '', conflitoDe(r) ? 'conflito' : ''].join(' ');
      const rot = `${r.hospede}${r.bloqueio ? ' (bloqueado)' : ehPre(r) ? ` (pré-reserva, ${rotPrazo(r)})` : `, ${canalDe(r).nome}`}, ${rotPeriodo(r.entrada, r.saida)}, ${plural(noites(r), 'noite', 'noites')}${conflitoDe(r) ? ', em conflito com outra reserva' : ''}`;
      return `<button type="button" class="cal-res ${cls}" style="left:calc(${(a / n * 100).toFixed(3)}% + 1px);width:calc(${((b - a) / n * 100).toFixed(3)}% - 2px)" data-a="ver-reserva" data-id="${r.id}" data-rot="${esc(JSON.stringify(rotulosBarra(r)))}" title="${esc(rot)}" aria-label="${esc(rot)}"><span></span></button>`;
    }).join('');
    return `<div class="cal-nome"><span class="cal-nome-t">${esc(im.nome)}</span><span class="cal-nome-s">${pct(oc.p)} ocupado</span></div><div class="cal-faixa"><div class="cal-cels" style="--n:${n}">${cels}</div>${barras}</div>`;
  }).join('');
  const doMes = S.reservas.filter(r => ativa(r) && r.entrada < fimEx && r.saida > ini).sort((a, b) => a.entrada.localeCompare(b.entrada));
  const fortes = dias.filter(feriado).map(d => `${Number(d.slice(8))} (${feriado(d)})`);
  const legenda = `<ul class="legenda" aria-label="Legenda">${Object.entries(CANAIS).map(([k, c]) => `<li><i class="quad c-${k}"></i>${c.nome}</li>`).join('')}<li><i class="quad c-bloqueio"></i>Bloqueado</li><li><i class="quad c-direto pre"></i>Pré-reserva</li></ul>`;
  return cab
    + `<section class="bloco cal-bloco"><div class="cal-rolo" id="cal-rolo" tabindex="0" role="group" aria-label="Calendário de ${rotMes(ym)}. Role para o lado para ver o mês inteiro.">
        <div class="cal-grade" style="--n:${n}"><div class="cal-canto"></div><div class="cal-dias" style="--n:${n}">${topo}</div>${linhas}</div>
      </div>
      <div class="cal-pe">${legenda}${fortes.length ? `<p class="cal-fortes">${ic('estrela')}Datas fortes: ${fortes.join(', ')}</p>` : ''}</div>
      ${estadoCalendarios()}
    </section>`
    + bloco(`Reservas de ${MESES[Number(ym.slice(5)) - 1]}`, doMes.length ? `<ul class="lista">${doMes.map(r => itemReserva(r)).join('')}</ul>` : vazioBox('Mês livre', 'Nenhuma reserva neste mês. Toque num dia do calendário para anotar.', 'Nova reserva', 'nova-reserva'), `<span class="conta-n neutra">${doMes.length}</span>`);
}
function ajustarCalendario() {
  const rolo = $('#cal-rolo'); if (!rolo) return;
  for (const b of $$('.cal-res', rolo)) {
    const sp = b.firstElementChild, cabe = b.clientWidth - 14;
    let opcoes = []; try { opcoes = JSON.parse(b.dataset.rot || '[]'); } catch (e) { /* sem rótulo */ }
    sp.textContent = '';
    for (const o of opcoes) { sp.textContent = o; if (sp.offsetWidth <= cabe) break; sp.textContent = ''; }
  }
  if (ui.calScroll != null) { rolo.scrollLeft = ui.calScroll; return; }
  const alvo = $('.cal-dia.hoje', rolo), nome = $('.cal-nome', rolo);
  rolo.scrollLeft = alvo && nome ? Math.max(0, alvo.offsetLeft - nome.offsetWidth - alvo.offsetWidth * 1.5) : 0;
}

/* ---------- reservas e hóspedes ---------- */
function viewReservas() {
  const cab = cabeca('Reservas', 'Quem vem, quem está na casa e quem já passou por ela.');
  if (!S.imoveis.length) return cabeca('Reservas') + primeiroPasso();
  const segs = [['proximas', 'Próximas'], ['passadas', 'Passadas'], ['hospedes', 'Hóspedes']];
  return cab
    + `<div class="filtros"><div class="seg" role="tablist" aria-label="Mostrar">${segs.map(([k, n]) => `<button type="button" role="tab" aria-selected="${ui.resSeg === k}" data-a="res-seg" data-seg="${k}">${n}</button>`).join('')}</div>
      <label class="busca">${ic('busca')}<span class="sr">Procurar</span><input id="busca-res" type="search" placeholder="Procurar por nome" value="${esc(ui.busca)}" autocomplete="off"></label></div>`
    + `<div id="res-lista">${listaReservas()}</div>`;
}
function listaReservas() {
  const t = hoje(), q = norm(ui.busca);
  if (ui.resSeg === 'hospedes') {
    const todos = listaHospedes(), volt = todos.filter(h => h.voltou);
    const hs = todos.filter(h => (!q || norm(h.nome).includes(q)) && (!ui.hospSo || h.voltou));
    const topo = volt.length ? `<section class="bloco hosp-topo"><div class="bloco-topo"><h2>${ic('estrela')}${plural(volt.length, 'hóspede já voltou', 'hóspedes já voltaram')}</h2><button class="btn-mini" type="button" data-a="recorrentes">Oferecer datas livres</button></div><p class="calmo">Quem já voltou costuma voltar de novo: mande as datas vazias para eles antes de todo mundo.</p><div class="botoes"><button class="btn-mini ${ui.hospSo ? 'btn-forte' : ''}" type="button" data-a="hosp-so" aria-pressed="${ui.hospSo ? 'true' : 'false'}">${ui.hospSo ? 'Mostrando só quem já voltou' : 'Mostrar só quem já voltou'}</button></div></section>` : '';
    if (!hs.length) return topo + vazioBox(q ? 'Ninguém com esse nome' : 'Ainda sem hóspedes', q ? 'Confira como o nome foi anotado na reserva.' : 'Cada pessoa que reserva aparece aqui, com o histórico de estadias.');
    return topo + `<section class="bloco"><ul class="lista">${hs.map(h => `<li><button class="item" type="button" data-a="ver-hospede" data-chave="${esc(h.chave)}">
      <span class="item-ic ${h.voltou ? 'k-entra' : ''}">${ic(h.voltou ? 'estrela' : 'usuario')}</span>
      <span class="item-txt"><span class="item-t">${esc(h.nome)}</span><span class="item-s">${plural(h.estadias, 'estadia', 'estadias')} · ${plural(h.noites, 'noite', 'noites')} · última em ${rotData(h.ultima.entrada)} ${h.ultima.entrada.slice(0, 4)}</span><span class="item-m">${h.voltou ? `<span class="tag tag-ok">${ic('estrela')}Já voltou</span>` : ''}${h.total > h.pago ? `<span class="tag tag-aviso">${ic('relogio')}Falta ${din0(h.total - h.pago)}</span>` : h.total ? `<span class="tag">${ic('check')}Pagou ${din0(h.pago)}</span>` : ''}</span>${S.hospedes[h.chave]?.nota ? `<span class="item-s nota">${esc(S.hospedes[h.chave].nota)}</span>` : ''}</span>
      <span class="item-v">${din0(h.total)}</span></button></li>`).join('')}</ul></section>`;
  }
  const casa = r => !q || norm(`${r.hospede} ${nomeImovel(r.imovel)}`).includes(q);
  if (ui.resSeg === 'passadas') {
    const rs = S.reservas.filter(r => r.saida < t && casa(r)).sort((a, b) => b.entrada.localeCompare(a.entrada));
    if (!rs.length) return vazioBox(q ? 'Nada encontrado' : 'Nenhuma reserva passada', 'As reservas que já terminaram ficam guardadas aqui.');
    const porMes = new Map();
    for (const r of rs) { const k = mesDe(r.entrada); porMes.set(k, [...(porMes.get(k) || []), r]); }
    return [...porMes].map(([ym, lst]) => bloco(maiuscula(rotMes(ym)), `<ul class="lista">${lst.map(r => itemReserva(r)).join('')}</ul>`, `<span class="conta-n neutra">${lst.length}</span>`)).join('');
  }
  const rs = S.reservas.filter(r => r.saida >= t && casa(r)).sort((a, b) => a.entrada.localeCompare(b.entrada));
  if (!rs.length) return vazioBox(q ? 'Nada encontrado' : 'Nenhuma reserva por vir', q ? 'Tente outro nome.' : 'Anote a próxima reserva e ela entra no calendário e nos alertas.', q ? '' : 'Nova reserva', 'nova-reserva');
  const agora = rs.filter(r => r.entrada <= t && ativa(r)), vem = rs.filter(r => r.entrada > t && ativa(r)), canc = rs.filter(r => !ativa(r));
  const pres = rs.filter(ehPre);
  return (pres.length ? bloco('Esperando o sinal', `<p class="calmo">${pres.length === 1 ? 'Esta pré-reserva segura as datas' : 'Estas pré-reservas seguram as datas'} até o prazo. Sem o sinal, as datas liberam sozinhas.</p><ul class="lista">${pres.map(r => itemReserva(r)).join('')}</ul>`, `<span class="conta-n">${pres.length}</span>`) : '')
    + (agora.length ? bloco('Na casa agora', `<ul class="lista">${agora.filter(r => !ehPre(r)).map(r => itemReserva(r)).join('')}</ul>`) : '')
    + (vem.length ? bloco('Chegando', `<ul class="lista">${vem.filter(r => !ehPre(r)).map(r => itemReserva(r)).join('')}</ul>`, `<span class="conta-n neutra">${vem.filter(r => !ehPre(r)).length}</span>`) : '')
    + (canc.length ? bloco(canc.some(r => r.status === 'expirada') ? 'Canceladas e vencidas' : 'Canceladas', `<ul class="lista">${canc.map(r => itemReserva(r)).join('')}</ul>`) : '');
}

/* ---------- tarefas ---------- */
function viewTarefas() {
  const t = hoje(), f = ui.tarTipo;
  const tipos = [['', 'Todas'], ...Object.entries(TIPOS_TAREFA).map(([k, v]) => [k, v.nome])];
  const doTipo = S.tarefas.filter(x => !f || x.tipo === f);
  const abertas = doTipo.filter(x => !x.feita).sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999') || a.titulo.localeCompare(b.titulo));
  const grupos = [
    ['Atrasadas', abertas.filter(x => x.data && x.data < t)],
    ['Hoje', abertas.filter(x => x.data === t)],
    ['Próximos dias', abertas.filter(x => x.data > t)],
    ['Sem data', abertas.filter(x => !x.data)],
  ].filter(g => g[1].length);
  const feitas = doTipo.filter(x => x.feita).sort((a, b) => (b.feitaEm || '').localeCompare(a.feitaEm || '')).slice(0, 15);
  const form = `<form class="rapido" data-form="tarefa-rapida" autocomplete="off"><label class="sr" for="tar-rapida">Nova tarefa</label>
    <input id="tar-rapida" name="titulo" data-rascunho maxlength="120" placeholder="${f === 'compra' ? 'Ex.: comprar lâmpadas' : f === 'manutencao' ? 'Ex.: consertar a torneira' : 'Anotar uma tarefa'}">
    <select name="quando" data-rascunho aria-label="Quando"><option value="0">Hoje</option><option value="1">Amanhã</option><option value="">Sem data</option></select>
    <button class="btn" type="submit">Anotar</button></form>`;
  return cabeca('Tarefas', 'Limpeza, manutenção e compras de cada imóvel.')
    + `<div class="filtros"><div class="seg" role="tablist" aria-label="Tipo de tarefa">${tipos.map(([k, n]) => `<button type="button" role="tab" aria-selected="${f === k}" data-a="tar-tipo" data-tipo="${k}">${n}</button>`).join('')}</div></div>`
    + form
    + (grupos.length ? grupos.map(([nome, lst]) => bloco(nome, `<ul class="lista">${lst.map(x => itemTarefa(x, nome !== 'Hoje')).join('')}</ul>`, `<span class="conta-n ${nome === 'Atrasadas' ? '' : 'neutra'}">${lst.length}</span>`)).join('')
      : vazioBox('Nada pendente', 'Quando você anota uma reserva, a limpeza da saída entra aqui sozinha.'))
    + (feitas.length ? `<details class="bloco feitas"><summary><h2>Feitas</h2><span class="conta-n neutra">${feitas.length}</span></summary><ul class="lista">${feitas.map(x => itemTarefa(x)).join('')}</ul></details>` : '');
}

/* ---------- financeiro ---------- */
function escala(max) {
  if (!(max > 0)) return { topo: 100, passos: [0, 50, 100] };
  const bruto = max / 3, pot = 10 ** Math.floor(Math.log10(bruto)), n = bruto / pot;
  const passo = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pot;
  const topo = Math.ceil(max / passo - 1e-9) * passo, passos = [];
  for (let v = 0; v <= topo + passo / 2; v += passo) passos.push(v);
  return { topo, passos };
}
const td = (rot, val, cls = '') => `<td data-r="${rot}"${cls ? ` class="${cls}"` : ''}>${val}</td>`;
function graficoMeses(ym) {
  const dados = [...Array(6)].map((_, i) => { const k = addMes(ym, i - 5); return { ym: k, ...resumoMes(k) }; });
  const { topo, passos } = escala(Math.max(...dados.map(d => Math.max(d.liquido, d.desp))));
  const alt = v => `${(Math.max(0, v) / topo * 100).toFixed(2)}%`;
  return `<figure class="graf">
    <div class="graf-area">
      <div class="graf-plot">
        ${passos.map(v => `<div class="graf-tick" style="bottom:${alt(v)}"><span>${v ? dinC(v) : 'R$ 0'}</span></div>`).join('')}
        <div class="graf-cols">${dados.map(d => `<button type="button" class="graf-col ${d.ym === ym ? 'atual' : ''}" data-a="fin-ir-mes" data-mes="${d.ym}" aria-label="${maiuscula(rotMes(d.ym))}: receita ${din(d.liquido)}, despesas ${din(d.desp)}, lucro ${din(d.lucro)}">
          ${d.liquido > 0 ? `<span class="graf-bar s1" style="height:${alt(d.liquido)}"></span>` : '<span class="graf-bar zero"></span>'}${d.desp > 0 ? `<span class="graf-bar s2" style="height:${alt(d.desp)}"></span>` : '<span class="graf-bar zero"></span>'}
          <span class="graf-tip" role="tooltip"><b>${maiuscula(rotMes(d.ym))}</b><span><i class="quad s1"></i>Receita ${din0(d.liquido)}</span><span><i class="quad s2"></i>Despesas ${din0(d.desp)}</span><span class="graf-tip-l">Lucro ${din0(d.lucro)}</span></span>
        </button>`).join('')}</div>
      </div>
      <div class="graf-x" aria-hidden="true">${dados.map(d => `<span class="${d.ym === ym ? 'atual' : ''}">${rotMesC(d.ym)}</span>`).join('')}</div>
    </div>
    <ul class="legenda"><li><i class="quad s1"></i>Receita das reservas, já sem as taxas</li><li><i class="quad s2"></i>Despesas</li></ul>
    <details class="ver-tabela"><summary>Ver em tabela</summary><div class="tabela-rolo"><table class="tabela empilha"><thead><tr><th>Mês</th><th>Receita</th><th>Despesas</th><th>Lucro</th></tr></thead><tbody>
      ${dados.map(d => `<tr><th scope="row">${maiuscula(rotMes(d.ym))}</th>${td('Receita', din(d.liquido))}${td('Despesas', din(d.desp))}${td('Lucro', din(d.lucro), d.lucro < 0 ? 'negativo' : '')}</tr>`).join('')}
    </tbody></table></div></details>
  </figure>`;
}
function viewFinanceiro() {
  const ym = ui.finMes, m = resumoMes(ym), ano = ym.slice(0, 4), a = resumoAno(ano), meta = S.perfil.meta || 0, mesNome = MESES[Number(ym.slice(5)) - 1];
  const cab = cabeca('Financeiro', 'O que entrou, o que saiu e o que sobrou em cada mês.', navMes(ym, 'fin-mes'));
  if (!S.imoveis.length) return cabeca('Financeiro') + primeiroPasso();
  const painel = `<section class="painel-mes" aria-label="${maiuscula(mesNome)} em números">
    <div class="pm-heroi">
      <p class="rot">Lucro de ${mesNome}</p>
      <p class="heroi-num ${m.lucro < 0 ? 'negativo' : ''}">${din0(m.lucro)}</p>
      <p class="pm-sub">${din0(m.bruto)} em reservas, menos ${din0(m.taxas)} de taxas e ${din0(m.desp)} de despesas</p>
      ${meta > 0 ? `<div class="pm-meta"><div class="pm-meta-l"><span>Meta de faturamento</span><button type="button" class="link" data-a="meta">${pct(m.bruto / meta)} de ${din0(meta)}</button></div>${medidor(m.bruto / meta, 'Meta de faturamento do mês')}</div>`
        : `<button type="button" class="btn-mini" data-a="meta">${ic('alvo')}Definir meta de faturamento</button>`}
    </div>
    <div class="pm-kpis">
      <div class="kpi"><p class="rot">Reservas</p><p class="kpi-v">${din0(m.bruto)}</p><p class="kpi-s">${plural(m.reservas.length, 'entrada', 'entradas')} no mês</p></div>
      <div class="kpi"><p class="rot">Despesas</p><p class="kpi-v">${din0(m.desp)}</p><p class="kpi-s">${m.taxas ? `mais ${din0(m.taxas)} de taxas` : 'sem taxas de plataforma'}</p></div>
      <div class="kpi"><p class="rot">Lucro em ${ano}</p><p class="kpi-v ${a.lucro < 0 ? 'negativo' : ''}">${din0(a.lucro)}</p><p class="kpi-s">de ${din0(a.bruto)} em reservas</p></div>
    </div>
  </section>`;
  // contas a pagar do mês
  const contas = S.contas.map(c => ({ c, s: statusConta(c, ym) })).sort((x, y) => x.s.venc.localeCompare(y.s.venc));
  const contasHtml = contas.length ? `<ul class="lista">${contas.map(({ c, s }) => `<li class="item conta-linha">
      <span class="item-ic">${ic(catDe(c.cat).ic)}</span>
      <button class="item-txt" type="button" data-a="editar-conta" data-id="${c.id}"><span class="item-t">${esc(c.nome)}</span><span class="item-s">${esc(nomeImovel(c.imovel))} · vence dia ${c.dia} · ${din0(s.despesa ? s.despesa.valor : c.valor)}</span></button>
      ${s.st === 'paga' ? `<span class="tag tag-ok">${ic('check')}Paga</span>` : `${s.st === 'vencida' ? `<span class="tag tag-aviso">${ic('alerta')}Vencida</span>` : ''}<button class="btn-mini" type="button" data-a="pagar-conta" data-id="${c.id}" data-mes="${ym}">Pagar</button>`}
    </li>`).join('')}</ul>` : `<p class="calmo">Cadastre condomínio, luz, internet e IPTU uma vez. Todo mês o painel lembra do vencimento.</p>`;
  // despesas do mês
  const porCat = new Map();
  for (const d of m.despesas) porCat.set(d.cat, (porCat.get(d.cat) || 0) + d.valor);
  const cats = [...porCat].sort((x, y) => y[1] - x[1]), maior = cats[0]?.[1] || 1;
  const rank = cats.length ? `<ul class="rank" aria-label="Despesas por categoria">${cats.map(([k, v]) => `<li><span class="rank-n">${ic(catDe(k).ic)}${catDe(k).nome}</span><span class="rank-b"><i style="width:${(v / maior * 100).toFixed(1)}%"></i></span><span class="rank-v">${din0(v)}</span></li>`).join('')}</ul>` : '';
  const despHtml = m.despesas.length ? rank + `<ul class="lista">${m.despesas.slice().sort((x, y) => y.data.localeCompare(x.data)).map(d => `<li><button class="item" type="button" data-a="editar-despesa" data-id="${d.id}">
      <span class="item-ic">${ic(catDe(d.cat).ic)}</span>
      <span class="item-txt"><span class="item-t">${esc(d.desc || catDe(d.cat).nome)}</span><span class="item-s">${catDe(d.cat).nome} · ${esc(nomeImovel(d.imovel))} · ${rotData(d.data)}</span></span>
      <span class="item-v">${din(d.valor)}</span></button></li>`).join('')}</ul>` : vazioBox('Nenhuma despesa neste mês', 'Anote limpeza, manutenção e compras para o lucro sair certo.', 'Anotar despesa', 'nova-despesa');
  // por imóvel
  const linhasIm = S.imoveis.map(im => ({ im, nome: im.nome, r: resumoMes(ym, im.id), oc: ocupacao(ym, im.id) }));
  const geral = resumoMes(ym, '');
  const linhaIm = (nome, r, oc) => `<tr><th scope="row">${nome}</th>${td('Reservas', din0(r.bruto))}${td('Taxas', din0(r.taxas))}${td('Despesas', din0(r.desp))}${td('Lucro', din0(r.lucro), r.lucro < 0 ? 'negativo' : '')}${td('Ocupação', pct(oc.p))}</tr>`;
  const tabIm = `<div class="tabela-rolo"><table class="tabela empilha"><thead><tr><th>Imóvel</th><th>Reservas</th><th>Taxas</th><th>Despesas</th><th>Lucro</th><th>Ocupação</th></tr></thead><tbody>
    ${linhasIm.map(l => linhaIm(VISUAL ? `<span class="im-linha">${fotoIm(l.im, 'mini')}${esc(l.nome)}</span>` : esc(l.nome), l.r, l.oc)).join('')}
    ${geral.desp ? `<tr><th scope="row">Geral, sem imóvel</th><td></td><td></td>${td('Despesas', din0(geral.desp))}${td('Lucro', din0(-geral.desp), 'negativo')}<td></td></tr>` : ''}
  </tbody>${S.imoveis.length > 1 || geral.desp ? `<tfoot>${linhaIm('Total', m, ocupacao(ym))}</tfoot>` : ''}</table></div>`;
  // canais
  const canais = Object.keys(CANAIS).map(k => { const rs = m.reservas.filter(r => r.canal === k); return { k, n: rs.length, bruto: soma(rs, r => r.total), taxas: soma(rs, r => r.taxa) }; }).filter(c => c.n);
  const tabCanais = canais.length ? `<div class="tabela-rolo"><table class="tabela empilha"><thead><tr><th>Canal</th><th>Reservas</th><th>Valor</th><th>Taxas</th><th>Você recebe</th></tr></thead><tbody>
    ${canais.map(c => `<tr><th scope="row"><span class="canal"><i class="ponto c-${c.k}"></i>${CANAIS[c.k].nome}</span></th>${td('Reservas', c.n)}${td('Valor', din0(c.bruto))}${td('Taxas', din0(c.taxas))}${td('Você recebe', din0(c.bruto - c.taxas))}</tr>`).join('')}
  </tbody></table></div>` : `<p class="calmo">Sem reservas com entrada neste mês.</p>`;
  // sinais, saldos e cauções: o dinheiro que ainda vai entrar e o que está com você, mas não é seu
  const ab = dinheiroEmAberto(), t = hoje();
  const saldosHtml = ab.saldos.length ? `<ul class="lista">${ab.saldos.sort((x, y) => x.entrada.localeCompare(y.entrada)).slice(0, 8).map(r => `<li><button class="item" type="button" data-a="pagamento" data-id="${r.id}"><span class="item-ic">${ic('relogio')}</span><span class="item-txt"><span class="item-t">${esc(r.hospede)}</span><span class="item-s">${esc(nomeImovel(r.imovel))} · ${r.saida < t ? `<b>já saiu ${rotDia(r.saida).toLowerCase()}</b>` : `entra ${rotDia(r.entrada).toLowerCase()}`} · ${r.recebido > 0 ? `sinal de ${din0(r.recebido)} pago` : 'nada recebido'}${difDias(r.entrada, t) <= 3 && r.entrada >= t ? ' · <b>falta pouco para a entrada</b>' : ''}</span></span><span class="item-v">${din0(falta(r))}</span></button></li>`).join('')}</ul>${ab.saldos.length > 8 ? `<p class="dica">E mais ${ab.saldos.length - 8}. Veja em Reservas.</p>` : ''}` : '<p class="calmo">Nenhum saldo pendente.</p>';
  const caucoesHtml = ab.emMaos.length ? `<ul class="lista">${ab.emMaos.sort((x, y) => x.saida.localeCompare(y.saida)).map(r => `<li><button class="item" type="button" data-a="pagamento" data-id="${r.id}"><span class="item-ic">${ic('cadeado')}</span><span class="item-txt"><span class="item-t">${esc(r.hospede)}</span><span class="item-s">${esc(nomeImovel(r.imovel))} · ${r.saida < t ? `<b>saiu ${rotDia(r.saida).toLowerCase()}: devolver</b>` : `sai ${rotDia(r.saida).toLowerCase()}`}</span></span><span class="item-v">${din0(r.caucao)}</span></button></li>`).join('')}</ul>` : '<p class="calmo">Nenhuma caução em mãos. Quando um hóspede deixar uma, anote em Pagamento, na reserva.</p>';
  const emAberto = `<div class="duas">${bloco('A receber', `<p class="calmo">${ab.saldos.length ? `<b>${din0(ab.aReceber)}</b> em ${plural(ab.saldos.length, 'reserva confirmada', 'reservas confirmadas')}, entre sinais e saldos.` : 'Tudo o que foi reservado já está recebido.'}</p>${saldosHtml}`)}${bloco('Cauções em mãos', `<p class="calmo">${ab.emMaos.length ? `<b>${din0(ab.caucoes)}</b> de ${plural(ab.emMaos.length, 'hóspede', 'hóspedes')}${ab.aDevolver.length ? `, sendo ${ab.aDevolver.length === 1 ? 'uma para devolver (o hóspede já saiu)' : `${ab.aDevolver.length} para devolver (os hóspedes já saíram)`}` : ''}. Não entra no lucro: só se ficar com você.` : 'Garantia que o hóspede deixa e recebe de volta na saída.'}${m.caucoes ? ` Em ${mesNome}, ${din0(m.caucoes)} de caução ${m.retidas.length === 1 ? 'ficou' : 'ficaram'} com você e ${m.retidas.length === 1 ? 'entrou' : 'entraram'} na receita.` : ''}</p>${caucoesHtml}`)}</div>`;
  return cab + painel
    + `<div class="fin-acoes"><button class="btn btn-sec" type="button" data-a="relatorio" data-mes="${ym}">${ic('doc')}Relatório de ${mesNome}</button></div>`
    + emAberto
    + bloco('Receita e despesa por mês', graficoMeses(ym))
    + `<div class="duas">${bloco(`Contas de ${mesNome}`, contasHtml, linkAcao('Adicionar', 'nova-conta'))}${bloco(`Despesas de ${mesNome}`, despHtml, linkAcao('Anotar', 'nova-despesa'))}</div>`
    + bloco('Por imóvel', tabIm)
    + bloco('Taxas das plataformas', tabCanais, linkAcao('Mudar as taxas', 'taxas'));
}

/* ---------- ajustes ---------- */
function viewAjustes() {
  const imoveis = S.imoveis.length ? `<ul class="lista">${S.imoveis.map(im => `<li><button class="item" type="button" data-a="editar-imovel" data-id="${im.id}">${icImovel(im)}<span class="item-txt"><span class="item-t">${esc(im.nome)}</span><span class="item-s">${[esc(im.cidade), im.capacidade ? `até ${plural(im.capacidade, 'pessoa', 'pessoas')}` : '', im.diaria ? `diária de ${din0(im.diaria)}` : ''].filter(Boolean).join(' · ') || 'Toque para completar'}</span></span>${ic('dir', 'seta')}</button></li>`).join('')}</ul>` : `<p class="calmo">Nenhum imóvel cadastrado ainda.</p>`;
  const epocas = S.epocas.slice().sort((a, b) => a.inicio.localeCompare(b.inicio));
  const fortes = datasFortes(hoje(), 5);
  const epocasHtml = (epocas.length ? `<ul class="lista">${epocas.map(e => `<li><button class="item" type="button" data-a="editar-epoca" data-id="${e.id}"><span class="item-ic">${ic('estrela')}</span><span class="item-txt"><span class="item-t">${esc(e.nome)}</span><span class="item-s">${rotPeriodo(e.inicio, e.fim)} · ${e.imovel ? esc(nomeImovel(e.imovel)) : 'todos os imóveis'}</span></span><span class="item-v">${din0(e.diaria)}</span></button></li>`).join('')}</ul>` : `<p class="calmo">Sem preço especial: vale a diária padrão de cada imóvel.</p>`)
    + `<p class="rot rot-solto">Próximas datas fortes</p><div class="fichas">${fortes.map(f => `<button type="button" class="ficha" data-a="nova-epoca" data-nome="${esc(f.nome)}" data-inicio="${noitesFortes(f)[0]}" data-fim="${noitesFortes(f)[1]}">${esc(f.nome)} · ${rotData(f.data)}</button>`).join('')}</div>`;
  const msgs = `<ul class="lista">${S.mensagens.map(mg => `<li><button class="item" type="button" data-a="editar-modelo" data-id="${mg.id}"><span class="item-ic">${ic('balao')}</span><span class="item-txt"><span class="item-t">${esc(mg.nome)}</span><span class="item-s corta">${esc(mg.texto.split('\n')[0])}</span></span>${ic('dir', 'seta')}</button></li>`).join('')}</ul>`;
  const chk = `<ul class="lista">${[['entrada', 'Entrada do hóspede', 'entra'], ['saida', 'Saída do hóspede', 'sai']].map(([k, n, i]) => `<li><button class="item" type="button" data-a="checklist" data-lado="${k}"><span class="item-ic">${ic(i)}</span><span class="item-txt"><span class="item-t">${n}</span><span class="item-s">${plural(S.checklist[k].length, 'item', 'itens')}</span></span>${ic('dir', 'seta')}</button></li>`).join('')}</ul>`;
  const taxas = `<p class="calmo">${Object.entries(CANAIS).map(([k, c]) => `${c.nome} ${String(S.taxas[k] || 0).replace('.', ',')}%`).join(' · ')}. O painel usa esses números para sugerir a taxa de cada reserva. Confira com o que cada plataforma cobra de você.</p>`;
  return cabeca('Ajustes', 'Imóveis, preços, mensagens e os seus dados.')
    + (areaV() ? CV.blocoPadroes() : '')
    + bloco(areaV() ? 'Imóveis de temporada' : 'Imóveis', imoveis, linkAcao('Adicionar', 'novo-imovel'), 'parte-imoveis')
    + `<div class="duas">${bloco('Preços por época', epocasHtml, linkAcao('Adicionar', 'nova-epoca'), 'parte-epocas')}${bloco('Mensagens prontas', msgs, linkAcao('Adicionar', 'novo-modelo'), 'parte-mensagens')}</div>`
    + `<div class="duas">${bloco('Checklists', chk)}${bloco('Taxas das plataformas', taxas, linkAcao('Mudar', 'taxas'), 'parte-taxas')}</div>`
    + blocoNuvem()
    + blocoCalendarios()
    + (!S.exemplo && liberado() ? bloco('Sua liberação', `${blocoLiberacao()}${blocoAssinatura()}<p class="dica">${linkTermos('Termos e condições')}${aceitou() ? `, aceitos em ${dataBR(S.termos.em)}.` : ''}</p>`) : '')
    + blocoIndicacao()
    + bloco('Ajuda', `<p class="calmo">Ficou com dúvida? Veja o passo a passo de novo ou chame a gente no WhatsApp.</p><div class="botoes"><button class="btn btn-sec" type="button" data-a="tour">${ic('info')}Ver o tutorial</button><a class="btn btn-sec" href="${esc(whatsPix('Oi! Estou usando o Chave e preciso de ajuda.'))}" target="_blank" rel="noopener">${ic('balao')}Chamar no WhatsApp</a></div>`)
    + bloco('Você', `<ul class="lista"><li><button class="item" type="button" data-a="perfil"><span class="item-ic">${ic('usuario')}</span><span class="item-txt"><span class="item-t">${esc(S.perfil.nome || 'Sem nome')}</span><span class="item-s">${S.perfil.pix ? `Pix: ${esc(S.perfil.pix)}` : 'Sem chave Pix'}</span></span>${ic('dir', 'seta')}</button></li></ul>`)
    + bloco('Seus dados', `<p class="calmo">${nuvem ? 'Fica guardado neste aparelho e, cifrado, na sua conta. Um backup de vez em quando não faz mal: é um arquivo que fica com você.' : 'Tudo fica guardado neste aparelho. Baixe um backup de vez em quando: se trocar de celular ou limpar o navegador, é ele que traz tudo de volta.'}</p>
      <div class="botoes"><button class="btn btn-sec" type="button" data-a="backup">${ic('baixar')}Baixar backup</button><label class="btn btn-sec">${ic('subir')}Restaurar backup<input type="file" id="arq-backup" accept=".json,application/json" hidden></label></div>
      <div class="botoes">${S.exemplo || nuvem ? '' : '<button class="btn-mini" type="button" data-a="carregar-exemplo">Ver com o exemplo</button>'}${S.exemplo ? '<button class="btn-mini" type="button" data-a="comecar-zero">Começar o meu painel</button>' : '<button class="btn-mini perigo" type="button" data-a="comecar-zero">Apagar tudo e começar do zero</button>'}</div>`)
    + `<p class="rodape-app">Chave, painel do imóvel. Versão 2. ${linkTermos('Termos e condições')}</p>`;
}

/* ---------- render ---------- */
/* ---------- modelo 3D: presente de quem assina ----------
   Cada plano dá um modelo 3D por casa do plano (1, 5, 10 ou todas). A pessoa já pode contar como é cada casa durante os dias
   grátis; o pedido só vai para a equipe (pelo WhatsApp) depois da 1ª mensalidade paga. Entrega em até 2 dias úteis. */
const M3D_EXTERNAS = [['piscina', 'Piscina'], ['area-gourmet', 'Área gourmet ou churrasqueira'], ['varanda', 'Varanda ou deck'], ['jardim', 'Jardim ou quintal'], ['garagem', 'Garagem'], ['vista', 'Vista para mar, lago ou montanha']];
const M3D_VALOR = 479.9;
function pago3d() { // a 1ª mensalidade já entrou?
  if (S.exemplo || MODO_TESTE || !liberado()) return false;
  const a = assinaturaAuto();
  if (a) return (a.pagas || 0) >= 1;
  return !LIC.ate || LIC.ate > addDias(hoje(), 20); // sem assinatura no cartão: liberação paga por Pix ou antiga
}
const cotaM3d = () => (S.exemplo ? S.imoveis.length : Number.isFinite(LIC.n) ? LIC.n : 255); // no exemplo, cada casa mostra como o presente funciona
const diasUteis = (d, n) => { let x = parse(d); while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() !== 0 && x.getDay() !== 6) n--; } return iso(x); };
const m3dDe = id => S.modelos3d[id] || {};
const m3dPronto = m => !!(m.quartos && m.banheiros && m.andares);
function viewModelo3d() {
  const pago = pago3d(), cota = cotaM3d(), casas = S.imoveis, ate = LIC.ate || '', a = assinaturaAuto();
  if (!pago && a && Date.now() - (a.visto || 0) > 20000) setTimeout(() => olharAssinatura({ forcar: true }), 0); // pagou agora? a aba confere na hora
  const dias = ate && ate >= hoje() ? Math.round((parse(ate) - parse(hoje())) / 864e5) : 0; // a 1ª cobrança cai no último dia grátis (LIC.ate), como mostra o checkout
  const topo = `<section class="bloco m3d-topo${VISUAL ? ' m3d-vis' : ''}">${VISUAL ? `<div class="m3d-cena">${i3d('ilha', 'm3d-img')}<span class="m3d-cima">${i3d('topo')}<small>Vista de cima</small></span><span class="m3d-tag">Casa de exemplo</span></div><div class="m3d-txt">` : `<div class="m3d-selo">${ic('cubo')}</div>`}
    <h2>O modelo 3D da sua casa, de presente</h2>
    <p class="calmo">Uma maquete 3D fiel à planta, para mostrar a casa no seu anúncio, no WhatsApp e no Instagram. Vale R$ ${din(M3D_VALOR).replace('R$', '').trim()} e vem com o seu plano: ${cota >= 255 ? 'um para cada casa' : cota === 1 ? '1 modelo' : `${cota} modelos, um por casa`}.</p>
    ${S.exemplo ? '<p class="dica">No exemplo dá para ver como funciona. O modelo é das suas casas, quando o seu painel estiver liberado.</p>'
      : pago ? '<p class="m3d-ok">' + ic('check') + 'Liberado. Conte como é cada casa e toque em Pedir o modelo. Entregamos em até 2 dias úteis.</p>'
      : `<p class="m3d-espera">${ic('cadeado')}Libera com a 1ª mensalidade${dias ? `, em ${dias === 1 ? '1 dia' : `${dias} dias`} (${dataBR(ate)})` : ''}. Já dá para ir contando como é cada casa.</p>`}
  ${VISUAL ? '</div>' : ''}</section>`;
  if (!casas.length) return cabeca('Modelo 3D', 'Um por casa do seu plano.') + topo + bloco('Suas casas', `<p class="calmo">Cadastre a sua casa primeiro. Depois é só contar como ela é.</p><div class="botoes"><button class="btn" type="button" data-a="novo-imovel">${ic('mais')}Cadastrar imóvel</button></div>`);
  const itens = casas.map((im, k) => {
    const m = m3dDe(im.id), dentro = k < cota;
    const est = !dentro ? ['fora', 'Fora do seu plano'] : m.entregueEm ? ['ok', `Entregue em ${dataBR(m.entregueEm)}`] : m.pedidoEm ? ['pedido', `Pedido em ${dataBR(m.pedidoEm)} · entrega até ${dataBR(diasUteis(m.pedidoEm, 2))}`] : m3dPronto(m) ? ['pronto', pago ? 'Pronto para pedir' : 'Informações prontas'] : ['falta', 'Falta contar como é a casa'];
    const botoes = !dentro ? `<button class="btn-mini" type="button" data-a="mais-imoveis">Mudar de plano</button>`
      : m.entregueEm ? `<button class="btn-mini" type="button" data-a="m3d-pedir" data-id="${im.id}">${ic('balao')}Falar sobre este modelo</button>`
      : `<button class="btn-mini" type="button" data-a="m3d-form" data-id="${im.id}">${ic('lapis')}${m3dPronto(m) ? 'Editar' : 'Contar como é'}</button>`
        + (m.pedidoEm ? `<button class="btn-mini" type="button" data-a="m3d-recebi" data-id="${im.id}">${ic('check')}Já recebi</button>`
          : `<button class="btn-mini ${pago && m3dPronto(m) ? 'btn-forte' : ''}" type="button" data-a="m3d-pedir" data-id="${im.id}" ${pago && m3dPronto(m) ? '' : 'disabled'}>${ic('balao')}Pedir o modelo</button>`);
    return `<li class="m3d-casa m3d-${est[0]}"><div class="m3d-linha">${icImovel(im)}<span class="item-txt"><span class="item-t">${esc(im.nome)}</span><span class="item-s">${est[1]}</span></span></div><div class="botoes">${botoes}</div></li>`;
  }).join('');
  return cabeca('Modelo 3D', 'Um por casa do seu plano.') + topo
    + bloco('Suas casas', `<ul class="lista m3d-lista">${itens}</ul>`)
    + bloco('O que vamos pedir no WhatsApp', `<p class="calmo">Para o modelo ficar fiel, tenha à mão: a planta da casa ou um desenho com as medidas, fotos de cada cômodo, da fachada e da área externa, e se puder um vídeo curto andando pela casa. Quem não tem planta manda as fotos e as medidas aproximadas, e a gente ajuda.</p>`);
}
function formModelo3d(id) {
  const im = S.imoveis.find(x => x.id === id); if (!im) return;
  const m = m3dDe(id), num = (n, rot, max) => campo(rot, `<input name="${n}" type="number" inputmode="numeric" min="0" max="${max}" value="${esc(m[n] ?? '')}">`);
  folha(`Modelo 3D: ${esc(im.nome)}`, `
    <p class="calmo">Conte como é a casa. A gente usa isso junto com a planta e as fotos que você manda no WhatsApp.</p>
    <div class="duas-campos">${num('quartos', 'Quartos', 40)}${num('banheiros', 'Banheiros', 40)}</div>
    <div class="duas-campos">${num('andares', 'Andares', 6)}${num('area', 'Área construída (m², aproximada)', 5000)}</div>
    <fieldset class="campo"><legend>Área externa</legend><div class="chips">${M3D_EXTERNAS.map(([v, r]) => `<label class="opc chip"><input type="checkbox" name="externas" value="${v}" ${(m.externas || []).includes(v) ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div></fieldset>
    <fieldset class="campo"><legend>Você tem a planta da casa?</legend><div class="chips">${radios('planta', [['sim', 'Tenho a planta'], ['desenho', 'Tenho um desenho com medidas'], ['nao', 'Não tenho']], m.planta || '', 'chip')}</div></fieldset>
    ${campo('Algo mais que a gente deve saber?', `<textarea name="obs" rows="3" maxlength="600" placeholder="Ex.: mezanino, suíte com hidromassagem, a casa tem dois blocos">${esc(m.obs || '')}</textarea>`)}`,
  { botao: 'Guardar', enviar: fd => {
    const n = k => Math.max(0, Math.min(5000, Math.round(Number(fd.get(k)) || 0)));
    if (!n('quartos') || !n('banheiros') || !n('andares')) { erro('Preencha quartos, banheiros e andares.'); return false; }
    mudar(() => { S.modelos3d[id] = { ...m, quartos: n('quartos'), banheiros: n('banheiros'), andares: n('andares'), area: n('area') || '', externas: fd.getAll('externas').map(String).slice(0, 10), planta: String(fd.get('planta') || ''), obs: String(fd.get('obs') || '').trim().slice(0, 600) }; }, 'Guardado', false);
  } });
}
function pedirModelo3d(id) {
  const im = S.imoveis.find(x => x.id === id), m = m3dDe(id); if (!im) return;
  const plano = PIX.casas.find(x => x.n >= (LIC.n || 1));
  const ext = (m.externas || []).map(v => (M3D_EXTERNAS.find(x => x[0] === v) || [, v])[1]).join(', ') || 'nenhuma';
  const txt = m.entregueEm ? `Olá! Quero falar sobre o modelo 3D da casa "${im.nome}" (conta ${nuvem?.email || ''}).`
    : `Olá! Quero o meu modelo 3D da casa "${im.nome}".\nConta: ${nuvem?.email || ''} · painel ${fmtPid(S.pid)}${plano ? ` · plano ${plano.nome}` : ''}\nQuartos: ${m.quartos} · Banheiros: ${m.banheiros} · Andares: ${m.andares}${m.area ? ` · Área: ${m.area} m²` : ''}\nÁrea externa: ${ext}\nPlanta: ${{ sim: 'tenho a planta', desenho: 'tenho um desenho com medidas', nao: 'não tenho' }[m.planta] || 'não informado'}${m.obs ? `\nObs.: ${m.obs}` : ''}\nVou mandar a planta e as fotos aqui.`;
  window.open(whatsPix(txt), '_blank', 'noopener');
  if (!m.pedidoEm && !m.entregueEm) mudar(() => { S.modelos3d[id] = { ...m, pedidoEm: hoje() }; }, 'Pedido aberto no WhatsApp. Mande a planta e as fotos por lá.', false);
}
/* ---------- Assistente (conversa com a IA) ----------
   Os dados do dono vão do aparelho para o servidor a cada pergunta; o servidor
   junta o prompt da Chave, chama a IA (e a busca na internet, quando precisa) e devolve texto, números, lista e texto pronto. */
const AS = { itens: [], hist: [], ocupado: false };
const AS_ID = (() => { let n = 0; return () => 'asg' + (++n); })();
const asSvg = (d, w = 20, sw = 1.9) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const AS_I = {
  seta: asSvg('<path d="M5 12h14M13 6l6 6-6 6"/>', 22, 2.3), dir: asSvg('<path d="M9 6l6 6-6 6"/>', 16, 2.2), mais: asSvg('<path d="M12 5v14M5 12h14"/>', 20, 2),
  menu: asSvg('<path d="M4 8h16M4 12h16M4 16h10"/>', 19, 1.9), x: asSvg('<path d="M6 6l12 12M18 6 6 18"/>', 20, 2),
  mic: asSvg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>', 20, 1.9),
  teclado: asSvg('<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><path d="M7 10.5h.01M10 10.5h.01M13 10.5h.01M16 10.5h.01M7.5 14h9"/>', 24, 1.7),
  carteira: asSvg('<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H19v3"/><path d="M4 8.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H6.5"/><circle cx="16.5" cy="13.5" r="1"/>', 19, 1.7),
  agenda: asSvg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', 19, 1.7),
  chat: asSvg('<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-7l-4 3v-3H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z"/>', 19, 1.7),
  copiar: asSvg('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>', 18, 1.7),
  gostei: asSvg('<path d="M8 11v8H5.5A1.5 1.5 0 0 1 4 17.5v-5A1.5 1.5 0 0 1 5.5 11zM8 11l3.2-6.2a1.7 1.7 0 0 1 3.1 1.2L13.7 9h4.6a2 2 0 0 1 2 2.4l-1.2 6.4a2 2 0 0 1-2 1.6H8"/>', 18, 1.7),
  enviar: asSvg('<path d="M12 4v11M7.5 8.5 12 4l4.5 4.5M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/>', 18, 1.7),
};
const asEmb = (girar = false, halo = false) => { const i = AS_ID(); return `<svg viewBox="0 0 100 100" class="as-emb" aria-hidden="true"><defs><linearGradient id="${i}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBE7A8"/><stop offset=".5" stop-color="#E2BD6C"/><stop offset="1" stop-color="#9A7420"/></linearGradient><radialGradient id="${i}b" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#26261f"/><stop offset="1" stop-color="#0f0f0d"/></radialGradient></defs><circle cx="50" cy="50" r="47" fill="url(#${i}b)"/><circle cx="50" cy="50" r="46" fill="none" stroke="url(#${i}a)" stroke-width="2.2" opacity=".75"/>${girar ? `<g class="as-rg"><circle cx="50" cy="50" r="46" fill="none" stroke="url(#${i}a)" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="58 231"/></g>` : ''}<path d="M25 47.5 50 25.5l25 22V76H25z" fill="url(#${i}a)"/><circle cx="50" cy="50" r="6.4" fill="#14140F"/><circle cx="50" cy="49.2" r="2.5" fill="#E2BD6C"/><path d="M48.4 55.5h3.2V70h-3.2zM51.6 61.5h4.6v2.8h-4.6zM51.6 66.2h3.6V69h-3.6z" fill="#14140F"/></svg>`; };
const asEmbG = (girar = false) => { const d = document.createElement('div'); d.className = 'as-halo'; d.innerHTML = asEmb(girar); return d; };
const asVozOk = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
const asEl = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };
const asHttps = u => (/^https:\/\/[^\s]+$/i.test(String(u || '')) ? String(u) : '');
/* texto com os valores em reais (e nomes que o chamador pedir) em negrito, sem nunca montar HTML com o que veio da IA */
function asRico(el, texto, nomes = []) {
  const alvos = nomes.filter(n => n && String(n).length > 2).map(n => String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp('(R\\$\\s?[\\d.]+(?:,\\d{2})?' + (alvos.length ? '|' + alvos.join('|') : '') + ')', 'g');
  String(texto || '').split(re).forEach((parte, i) => { if (i % 2) el.append(asEl('b', '', parte)); else if (parte) el.append(document.createTextNode(parte)); });
  return el;
}
const asBotao = (cls, html, aria) => { const b = asEl('button', cls); b.type = 'button'; b.innerHTML = html; if (aria) b.setAttribute('aria-label', aria); return b; };
const asDin = v => (Math.abs(v - Math.round(v)) < 0.005 ? din0(v) : din(v));
function viewAssistente() {
  return `<h1 class="as-h1" tabindex="-1">Assistente</h1><section class="as" id="as" aria-label="Assistente">
    <div class="as-centro">
      <div class="as-topo"><button class="as-circ as-so-cel" type="button" data-a="ir" data-aba="ajustes" aria-label="Ajustes">${AS_I.menu}</button><b>Assistente</b><button class="as-circ as-novab" type="button" data-a="as-nova" aria-label="Nova conversa">${AS_I.mais}<span>Nova conversa</span></button></div>
      <div class="as-corpo" id="as-corpo" aria-live="polite"></div>
      <form class="as-barra" id="as-form" autocomplete="off"><label class="as-campo"><button class="as-mic" type="button" data-a="as-mic" aria-label="Falar a pergunta" ${asVozOk() ? '' : 'hidden'}>${AS_I.mic}</button><input id="as-in" type="text" data-rascunho maxlength="1000" enterkeyhint="send" placeholder="Pergunte ou fale…" aria-label="Sua pergunta"></label><button class="as-env" type="submit" aria-label="Enviar">${AS_I.seta}</button></form>
    </div>
    <aside class="as-lado" id="as-lado" aria-label="Resumo de hoje"></aside></section>`;
}
function fatosAssistente() {
  const t = hoje(), d = parse(t), ym = mesDe(t), m = resumoMes(ym), oc = ocupacao(ym), rs = S.reservas.filter(fechada);
  const sit = r => (r.saida <= t ? 'saiu' : r.entrada <= t ? 'hospedado agora' : 'futura');
  const doMes = rs.filter(r => mesDe(r.entrada) === ym);
  const reserva = r => ({ hospede: nomeIA(r), imovel: nomeImovel(r.imovel), entrada: r.entrada, saida: r.saida, noites: noites(r), canal: canalDe(r).nome, valor: r.total || 0, ja_recebido: r.recebido || 0, falta_receber: falta(r), ...(r.caucao > 0 ? { caucao: r.caucao, caucao_situacao: r.caucaoSit || 'combinada' } : {}), situacao: sit(r) });
  const nomes = new Map(S.reservas.map(r => [r.id, r]));
  const al = alertas().map(a => semSobrenome(`${a.titulo} (${a.sub})`));
  const mesInfo = off => { const y = addMes(ym, off), x = resumoMes(y), o = ocupacao(y); return { mes: `${MESES[parse(y + '-01').getMonth()]}${off <= -12 ? ' do ano passado' : ''}`, valor_reservas: Math.round(x.bruto), ocupacao_pct: Math.round(o.p * 100), a_receber: Math.round(soma(rs.filter(r => mesDe(r.entrada) === y), falta)) }; };
  return {
    hoje: t, dia_da_semana: DIAS[d.getDay()],
    perfil: { dono: String(S.perfil.nome || '').trim().split(/\s+/)[0] || '', meta_mensal: S.perfil.meta || 0, chave_pix: S.perfil.pix || '' },
    imoveis: S.imoveis.map(im => ({ nome: im.nome, cidade: im.cidade || '', capacidade: im.capacidade || 0, diaria_padrao: im.diaria || 0, taxa_limpeza: im.limpeza || 0, hora_entrada: im.entradaHora || '', hora_saida: im.saidaHora || '' })),
    taxas_canais: Object.fromEntries(Object.entries(CANAIS).map(([k, c]) => [c.nome, `${String(S.taxas[k] || 0).replace('.', ',')}%`])),
    mes_atual: { nome: MESES[d.getMonth()], valor_reservas: Math.round(m.bruto), taxas_das_plataformas: Math.round(m.taxas), despesas: Math.round(m.desp), lucro: Math.round(m.lucro), ocupacao_pct: Math.round(oc.p * 100), noites_ocupadas: oc.noites, noites_no_mes: oc.total, ja_recebido: Math.round(soma(doMes, r => (r.total || 0) - falta(r))), a_receber_neste_mes: Math.round(soma(doMes, falta)), meta: S.perfil.meta || 0 },
    a_receber_total_todas_as_reservas: Math.round(dinheiroEmAberto().aReceber),
    meses: [-12, -1, 1].map(mesInfo),
    reservas: rs.filter(r => r.saida >= addDias(t, -20) || falta(r) > 0).sort((a, b) => (a.entrada < b.entrada ? -1 : 1)).slice(0, 80).map(reserva).concat(S.reservas.filter(ehPre).slice(0, 10).map(r => ({ ...reserva(r), situacao: `pré-reserva esperando o sinal (${rotPrazo(r)})` }))),
    alertas: al.slice(0, 12),
    tarefas_pendentes: S.tarefas.filter(x => !x.feita).slice(0, 30).map(x => ({ titulo: semSobrenome(x.titulo), data: x.data || '', feita: false })),
    despesas_do_mes: S.despesas.filter(x => mesDe(x.data) === ym).slice(0, 60).map(x => ({ data: x.data, categoria: catDe(x.cat).nome, descricao: semSobrenome(x.desc || ''), valor: x.valor })),
    noites_livres_proximos_45_dias: S.imoveis.map(im => ({ imovel: im.nome, periodos: vaosLivres(im.id, t, 45).slice(0, 8) })),
    datas_fortes: datasFortes(t, 4).map(f => ({ nome: f.nome, de: f.data, ate: f.fim })),
    modelos_de_mensagem: S.mensagens.slice(0, 8).map(x => ({ nome: x.nome, texto: x.texto })),
  };
}
/* as peças da tela de repouso; no computador, os números, o "Para hoje" e as casas ficam no painel do lado */
function asNumeros() {
  const t = hoje(), rs = S.reservas.filter(fechada), ab = dinheiroEmAberto(), entram = rs.filter(r => r.entrada === t).length;
  const f = asEl('div', 'as-faixa');
  [[asDin(ab.aReceber), 'A receber', plural(ab.saldos.length, 'reserva', 'reservas')], [Math.round(ocupacao(mesDe(t)).p * 100) + '%', 'Ocupação', MESES[parse(t).getMonth()]], [String(entram), 'Hoje', entram === 1 ? 'entrada' : 'entradas']].forEach(([v, a, b]) => {
    const c = asEl('div'), val = asEl('b'); if (/^R\$/.test(v)) val.append(asEl('i', '', 'R$'), document.createTextNode(v.replace(/^R\$\s?/, ''))); else val.textContent = v;
    c.append(asEl('small', '', a), val, asEl('span', '', b)); f.append(c);
  });
  return f;
}
function asParaHoje() {
  const al = alertas()[0]; if (!al) return null;
  const r = al.id ? reservaPor(al.id) : null;
  const cobravel = !!r && al.acao === 'pagamento' && !plataforma(r) && falta(r) > 0 && !/^Caução/.test(al.titulo);
  const c = asEl('div', 'as-hoje'), tx = asEl('div');
  tx.append(asEl('small', '', 'Para hoje'), asRico(asEl('p'), `${al.titulo}${al.sub ? ' · ' + al.sub.split(' · ').slice(0, 2).join(' · ') : ''}`));
  const b = asEl('button', 'as-btn', cobravel ? 'Escrever' : (al.botao || 'Ver')); b.type = 'button';
  // para a IA vai só o primeiro nome do hóspede; os outros avisos abrem a tela do próprio painel
  if (cobravel) b.onclick = () => asEnviar(`Escreve a cobrança de ${asDin(falta(r))} para ${nomeIA(r)}, da reserva em ${nomeImovel(r.imovel)}`);
  else { b.dataset.a = al.acao; if (al.id) b.dataset.id = al.id; if (al.aba) b.dataset.aba = al.aba; }
  c.append(tx, b); return c;
}
function asCasas() {
  if (!S.imoveis.length) return null;
  const ym = mesDe(hoje()), w = asEl('div', 'as-casas'); w.append(asEl('small', 'as-rotulo', S.imoveis.length === 1 ? 'Sua casa' : 'Suas casas'));
  const l = asEl('div', 'as-casas-l');
  S.imoveis.slice(0, 12).forEach(im => {
    const [sit, on] = situacaoCasa(im), b = asEl('button', 'as-casa' + (on ? ' on' : '')); b.type = 'button';
    b.innerHTML = fotoIm(im, 'as-casa-f'); // só classes fixas e a foto já conferida
    const tx = asEl('span', 'as-casa-t'); tx.append(asEl('b', '', im.nome), asEl('span', '', sit));
    b.append(tx, asEl('i', 'as-casa-o', pct(ocupacao(ym, im.id).p)));
    b.onclick = () => asEnviar(`Como está a ${im.nome} este mês?`); l.append(b);
  });
  w.append(l); return w;
}
const AS_PERGUNTAS = [[AS_I.carteira, 'Quanto vou receber este mês?', 'Quanto vou receber este mês?'], [AS_I.agenda, 'Qual casa está parada?', 'Qual casa está mais parada?'], [AS_I.chat, 'Responder um hóspede', 'Me ajuda a responder um hóspede']];
function asRepouso() {
  const saud = saudacao(), nome = String(S.perfil.nome || '').trim().split(/\s+/)[0] || '';
  const r = asEl('div', 'as-rep'); r.append(asEmbG(true));
  r.append(asEl('h2', 'as-sauda', `${saud}${nome ? ', ' + nome : ''}.`), asEl('p', 'as-sub', 'O que você precisa?'), asNumeros());
  const ph = asParaHoje(); if (ph) r.append(ph);
  const p = asEl('div', 'as-perg'); AS_PERGUNTAS.forEach(([ic, rot, q]) => { const b = asEl('button'); b.type = 'button'; b.append(asEl('span', 'as-pi')); b.firstChild.innerHTML = ic; b.append(asEl('span', 'as-pt', rot)); b.insertAdjacentHTML('beforeend', AS_I.dir); b.onclick = () => asEnviar(q); p.append(b); }); r.append(p);
  const cs = asCasas(); if (cs) r.append(cs);
  return r;
}
function asLado() {
  const el = $('#as-lado'); if (!el) return;
  el.replaceChildren(asEl('small', 'as-rotulo', 'Agora'), asNumeros());
  const ph = asParaHoje(); if (ph) el.append(ph);
  const cs = asCasas(); if (cs) el.append(cs);
}
function asCopiar(texto) { const ok = () => toast('Texto copiado'); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texto).then(ok, () => toast('Não consegui copiar. Segure o texto e copie.')); else { const ta = document.createElement('textarea'); ta.value = texto; document.body.append(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Não consegui copiar.'); } ta.remove(); } }
function asAnel(pct, rotulo) {
  const C = 2 * Math.PI * 40, w = asEl('div', 'as-anel'); const i = AS_ID();
  w.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E3A6"/><stop offset="1" stop-color="#C79A3C"/></linearGradient></defs><circle cx="50" cy="50" r="40" fill="none" stroke="#2C2C27" stroke-width="9"/><circle cx="50" cy="50" r="40" fill="none" stroke="url(#${i})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>`;
  const c = asEl('div', 'as-anel-t'); c.append(asEl('b', '', pct + '%'), asEl('small', '', rotulo || '')); w.append(c); return w;
}
function asDesenhaIA(res) {
  const w = asEl('div', 'as-ia'), q = asEl('div', 'as-quem'); const av = asEl('span', 'as-av'); av.innerHTML = asEmb(false); q.append(av, asEl('b', '', 'Assistente'), asEl('span', 'as-hora', horaDe(res.em || Date.now())));
  const cp = asEl('div', 'as-ferr'), tudo = [res.texto, res.mensagem].filter(Boolean).join('\n\n');
  const bC = asBotao('', AS_I.copiar, 'Copiar a resposta'); bC.onclick = () => asCopiar(tudo);
  const bG = asBotao('', AS_I.gostei, 'Gostei'); bG.onclick = () => { bG.classList.toggle('on'); if (bG.classList.contains('on')) toast('Obrigado! Anotei que gostou.'); };
  const bS = asBotao('', AS_I.enviar, 'Compartilhar'); bS.onclick = () => { if (navigator.share) navigator.share({ text: tudo }).catch(() => {}); else asCopiar(tudo); };
  cp.append(bC, bG, bS); q.append(cp); w.append(q);
  const d = res.destaque;
  if (d && d.valor) {
    const x = asEl('div', 'as-dest'), e = asEl('div', 'as-dest-e');
    const val = asEl('div', 'as-val'); const m = /^(R\$)\s?(.+)$/.exec(d.valor); if (m) val.append(asEl('i', '', m[1]), document.createTextNode(m[2])); else val.textContent = d.valor;
    e.append(asEl('div', 'as-rot', d.rotulo || ''), val); if (d.detalhe) e.append(asRico(asEl('div', 'as-det'), d.detalhe)); x.append(e);
    if (typeof d.percentual === 'number') x.append(asAnel(d.percentual, d.percentual_rotulo)); w.append(x);
  }
  if (res.lista?.length) {
    const itens = res.lista.slice(0, 6), tempo = itens.some(i => i.quando);
    if (res.lista_titulo) w.append(asEl('div', 'as-lt', res.lista_titulo));
    const ul = asEl('ul', 'as-lista' + (tempo ? ' com-tempo' : ''));
    itens.forEach((it, k) => { const li = asEl('li', k === 0 ? 'prim' : ''); if (tempo) li.append(asEl('span', 'as-qd', it.quando || ''));
      if (!tempo) { const alvo = `${it.titulo || ''} ${it.subtitulo || ''}`.toLowerCase(), casa = S.imoveis.find(x => x.nome && x.nome.trim().length > 2 && alvo.includes(x.nome.trim().toLowerCase())); if (casa) { const f = document.createElement('span'); f.innerHTML = fotoIm(casa, 'as-it-f'); li.classList.add('com-foto'); li.append(f.firstChild); } }
      const c = asEl('div', 'as-it-t'); const l = asHttps(it.link); const tit = l ? asEl('a', '', it.titulo || l) : asEl('b', '', it.titulo || ''); if (l) { tit.href = l; tit.target = '_blank'; tit.rel = 'noopener noreferrer'; } c.append(tit); if (it.subtitulo) c.append(asEl('span', '', it.subtitulo)); li.append(c);
      if (it.valor) li.append(asEl('b', 'as-it-v', it.valor)); ul.append(li); });
    w.append(ul);
  }
  if (res.texto) w.append(asRico(asEl('p', 'as-txt'), res.texto, (res.lista || []).map(i => i.titulo)));
  if (res.mensagem) { const m = asEl('div', 'as-msg'); m.append(asEl('small', '', 'Texto pronto'), asEl('p', '', res.mensagem)); const bs = asEl('div', 'as-acoes'); const c = asEl('button', 'as-btn', 'Copiar'); c.type = 'button'; c.onclick = () => asCopiar(res.mensagem); const wa = asEl('a', 'as-btn as-sec', 'Abrir no WhatsApp'); wa.href = 'https://wa.me/?text=' + encodeURIComponent(res.mensagem); wa.target = '_blank'; wa.rel = 'noopener noreferrer'; bs.append(c, wa); m.append(bs); w.append(m); }
  if (res.mapa) { const a = asEl('a', 'as-btn as-mapa', `Procurar no Google Maps: ${res.mapa}`); a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(res.mapa); a.target = '_blank'; a.rel = 'noopener noreferrer'; w.append(a); }
  const fs = (res.fontes || []).map(f => ({ url: asHttps(f.url), titulo: f.titulo || f.title || '' })).filter(f => f.url).slice(0, 5);
  if (fs.length) { const x = asEl('div', 'as-fontes'); x.append(asEl('small', '', 'Páginas que ela olhou')); fs.forEach(f => { const a = asEl('a', '', f.titulo || f.url); a.href = f.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; x.append(a); }); w.append(x); }
  if (res.sugestoes?.length) { const x = asEl('div', 'as-sug'); res.sugestoes.slice(0, 3).forEach((s, k) => { const b = asEl('button', k === 0 ? 'as-btn' : 'as-pill', s); b.type = 'button'; b.onclick = () => asEnviar(s); x.append(b); }); w.append(x); }
  if (typeof res.restam === 'number' && res.restam <= 10) w.append(asEl('small', 'as-restam', res.restam === 0 ? 'Essa foi a última pergunta deste mês.' : `Restam ${res.restam} ${res.restam === 1 ? 'pergunta' : 'perguntas'} neste mês.`));
  return w;
}
const AS_FASES = ['Pensando…', 'Olhando as suas reservas…', 'Montando a resposta…'];
function asPensando() {
  const p = asEl('div', 'as-pensa'), av = asEl('span', 'as-av'); av.innerHTML = asEmb(true);
  const tx = asEl('div', 'as-pensa-c'); tx.append(asEl('b', '', AS.buscando ? 'Está demorando um pouco mais. Pode ser uma busca na internet…' : AS_FASES[Math.min(AS.fase || 0, AS_FASES.length - 1)]));
  const sk = asEl('div', 'as-esq'); sk.append(asEl('i'), asEl('i'), asEl('i')); tx.append(sk);
  p.append(av, tx); return p;
}
/* o número em destaque sobe de zero até o valor (só na resposta que acabou de chegar) */
function asContar(el) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const no = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue)); if (!no) return;
  const fim = no.nodeValue, m = /^(\d{1,3}(?:\.\d{3})*|\d+)(,\d{2})?(%?)$/.exec(fim.trim()); if (!m) return;
  const alvo = Number(m[1].replace(/\./g, '')); if (!(alvo > 0)) return;
  const t0 = performance.now(), dur = 750;
  const passo = t => { const x = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - x, 3); no.nodeValue = x >= 1 ? fim : Math.round(alvo * e).toLocaleString('pt-BR') + (m[2] || '') + m[3]; if (x < 1 && no.isConnected) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
}
/* a conversa fica guardada só nesta aba do navegador: recarregou a página, ela continua; fechou a aba, some */
const asChave = () => PREFIXO + 'as:' + (nuvem?.email || ''), K_AS_OK = PREFIXO + 'as-ok';
function asGuardar() { try { sessionStorage.setItem(asChave(), JSON.stringify({ itens: AS.itens.filter(i => i.tipo === 'eu' || i.tipo === 'ia').slice(-16), hist: AS.hist.slice(-10) })); } catch (e) { /* sem espaço: segue só na memória */ } }
function asLer() {
  if (AS.lido || !nuvem?.email) return; AS.lido = true;
  try {
    const d = JSON.parse(sessionStorage.getItem(asChave()) || 'null'); if (!d || !Array.isArray(d.itens) || AS.itens.length) return;
    const itens = d.itens.filter(i => i && ((i.tipo === 'eu' && typeof i.texto === 'string') || (i.tipo === 'ia' && i.res && typeof i.res === 'object'))).map(i => (i.tipo === 'eu' ? { tipo: 'eu', texto: i.texto.slice(0, 1000) } : { tipo: 'ia', res: i.res }));
    while (itens.length && itens[itens.length - 1].tipo === 'eu') itens.pop(); // pergunta que ficou sem resposta não volta
    AS.itens = itens; AS.hist = (Array.isArray(d.hist) ? d.hist : []).filter(h => h && typeof h.texto === 'string' && (h.papel === 'eu' || h.papel === 'ia')).slice(-10);
  } catch (e) { /* guardado estragado: começa do zero */ }
}
function asRender() {
  const c = $('#as-corpo'); if (!c) return;
  c.replaceChildren();
  if (!AS.itens.length) { c.append(asRepouso()); return; }
  let novoEl = null;
  AS.itens.forEach((it, k) => {
    let el;
    if (it.tipo === 'eu') el = asEl('div', 'as-eu', it.texto);
    else if (it.tipo === 'erro') {
      el = asEl('div', 'as-erro'); el.append(asEl('p', '', it.texto));
      if (it.pergunta) { const b = asEl('button', 'as-pill', 'Tentar de novo'); b.type = 'button'; b.onclick = () => { if (AS.ocupado) return; AS.itens.splice(AS.itens[k - 1]?.tipo === 'eu' ? k - 1 : k, AS.itens[k - 1]?.tipo === 'eu' ? 2 : 1); asEnviar(it.pergunta); }; el.append(b); }
    } else if (it.tipo === 'privacidade') {
      el = asEl('div', 'as-aviso as-priv'); el.append(asEl('small', '', 'Antes da primeira pergunta'), asEl('p', '', 'Para responder, a Assistente manda para a IA (o Claude, da Anthropic) a sua pergunta e os dados do painel de que ela precisa: casas, reservas com o primeiro nome dos hóspedes, valores, despesas, tarefas, mensagens prontas e a sua chave Pix.'), asEl('p', 'as-priv-n', 'Telefones e documentos dos hóspedes não vão, nem o endereço e o Wi-Fi das casas.'));
      const b = asEl('button', 'as-btn', 'Entendi, pode perguntar'); b.type = 'button'; b.dataset.a = 'as-ok'; el.append(b);
    } else if (it.tipo === 'aviso') { el = asEl('div', 'as-aviso'); el.append(asEl('p', '', it.texto)); const b = asEl('button', 'as-btn', it.botao); b.type = 'button'; b.dataset.a = it.acao; el.append(b); }
    else el = asDesenhaIA(it.res);
    if (it.novo) { el.classList.add('as-novo'); it.novo = false; if (it.tipo === 'ia') novoEl = el; }
    c.append(el);
  });
  if (AS.ocupado) c.append(asPensando());
  if (novoEl) asContar(novoEl.querySelector('.as-val'));
  const ult = c.lastElementChild; if (ult) ult.scrollIntoView({ block: AS.ocupado ? 'end' : 'start', behavior: 'smooth' });
}
function asLigar() {
  asLer(); asRender(); asLado();
  const f = $('#as-form'); if (!f) return;
  f.onsubmit = e => { e.preventDefault(); const i = $('#as-in'), t = i.value; i.value = ''; asEnviar(t); };
  if (matchMedia('(min-width: 920px) and (pointer: fine)').matches) setTimeout(() => { if (ui.aba === 'assistente' && !dlg.open) $('#as-in')?.focus({ preventScroll: true }); }, 80); // no computador, já dá para digitar
}
async function asEnviar(texto) {
  texto = String(texto || '').trim().slice(0, 1000); if (!texto || AS.ocupado) return;
  if (S.exemplo || MODO_TESTE || !nuvem) { // sem conta não há para onde perguntar: a tela explica, em vez de um aviso que some
    AS.itens.push({ tipo: 'eu', texto, novo: true }, { tipo: 'aviso', novo: true, texto: MODO_TESTE ? 'Na versão de teste a Assistente não responde. Ela funciona no painel de verdade, para quem assina o Chave.' : S.exemplo ? 'No exemplo a Assistente não responde. Comece o seu painel para conversar com ela sobre as suas casas.' : 'Entre na sua conta para conversar com a Assistente.', acao: S.exemplo ? 'comecar-zero' : 'criar-conta', botao: S.exemplo ? 'Começar o meu painel' : 'Entrar na conta' });
    asRender(); return;
  }
  if (infoServidor && !infoServidor.assistente) { toast('A Assistente ainda não está ligada no servidor.'); return; }
  if (lsLer(K_AS_OK) !== '1') { // antes da primeira pergunta neste aparelho, o dono fica sabendo o que vai para a IA
    AS.pendente = texto; if (!AS.itens.some(i => i.tipo === 'privacidade')) AS.itens.push({ tipo: 'privacidade', novo: true });
    asRender(); return;
  }
  AS.ocupado = true; AS.buscando = false; AS.fase = 0; AS.itens.push({ tipo: 'eu', texto, novo: true }); asRender();
  const rotulo = t => { const b = $('.as-pensa b'); if (b) b.textContent = t; };
  const fases = setInterval(() => { AS.fase++; if (!AS.buscando) rotulo(AS_FASES[Math.min(AS.fase, AS_FASES.length - 1)]); }, 2600);
  const busca = setTimeout(() => { AS.buscando = true; rotulo('Está demorando um pouco mais. Pode ser uma busca na internet…'); }, 9000);
  try {
    const k = await chaves();
    const r = await api('/assistente', { metodo: 'POST', id: k.id, auth: k.auth, lic: true, espera: 120000, corpo: { pergunta: texto, historico: AS.hist.slice(-10), fatos: fatosAssistente() } });
    if (!r.texto && !r.mensagem && !r.lista?.length) throw new Error('A Assistente não respondeu. Tente de novo.');
    AS.hist.push({ papel: 'eu', texto }, { papel: 'ia', texto: String(r.texto || '') + (r.mensagem ? '\n[texto pronto escrito]' : '') });
    AS.itens.push({ tipo: 'ia', novo: true, res: { ...r, em: Date.now() } }); asGuardar();
  } catch (e) { AS.itens.push({ tipo: 'erro', novo: true, texto: e.message || 'Não consegui responder agora.', pergunta: e.status === 429 || e.status === 402 ? '' : texto }); }
  finally { clearInterval(fases); clearTimeout(busca); AS.ocupado = false; AS.buscando = false; if (ui.aba === 'assistente') asRender(); }
}
/* voz: reconhecimento do próprio navegador (nada de áudio vai para o servidor da Chave) */
let asRec = null, asRaf = 0, asT0 = 0;
function asOuveEl() {
  let e = $('#as-ouve'); if (e) return e;
  e = asEl('div', 'as-ouve'); e.id = 'as-ouve'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Ouvindo');
  e.innerHTML = `<div class="as-molde"><div class="as-o-topo"><button type="button" class="as-circ" data-a="as-ouve-x" aria-label="Cancelar">${AS_I.x}</button><div class="as-tp"><i></i><span id="as-tp">00:00</span></div><span class="as-circ-vazio"></span></div>
    <div class="as-o-emb"></div><div class="as-ouvindo">Estou ouvindo</div><p class="as-fala" id="as-fala" aria-live="polite"></p>
    <svg class="as-onda" viewBox="0 0 560 120" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="asgo" x1="0" x2="1"><stop offset="0" stop-color="#E2BD6C" stop-opacity="0"/><stop offset=".22" stop-color="#E2BD6C"/><stop offset=".6" stop-color="#FFF1C2"/><stop offset="1" stop-color="#E2BD6C" stop-opacity="0"/></linearGradient><filter id="asbl" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs>
      <g filter="url(#asbl)" opacity=".85"><path id="asg1" fill="none" stroke="url(#asgo)" stroke-width="9"/><path id="asg2" fill="none" stroke="url(#asgo)" stroke-width="6"/></g>
      <path id="aso1" fill="none" stroke="url(#asgo)" stroke-width="2.6"/><path id="aso2" fill="none" stroke="url(#asgo)" stroke-width="1.7" opacity=".7"/><path id="aso3" fill="none" stroke="url(#asgo)" stroke-width="1.1" opacity=".45"/></svg>
    <p class="as-dica">Fale normalmente. Toque no botão dourado quando terminar.</p>
    <div class="as-ctl"><button type="button" data-a="as-ouve-teclado"><i>${AS_I.teclado}</i>Teclado</button><button type="button" class="as-ok" data-a="as-ouve-ok"><i>${AS_I.seta}</i>Enviar</button><button type="button" data-a="as-ouve-x"><i>${AS_I.mic}</i>Sem som</button></div></div>`;
  e.querySelector('.as-o-emb').append(asEmbG(true));
  document.body.append(e); return e;
}
function asFala(texto) {
  const f = $('#as-fala'); if (!f) return; f.replaceChildren();
  const ps = String(texto || '').trim().split(/\s+/).filter(Boolean);
  if (!ps.length) { f.append(asEl('span', 'as-dim', 'Pode falar…')); return; }
  const k = Math.max(0, ps.length - 2); if (k) f.append(document.createTextNode(ps.slice(0, k).join(' ') + ' '));
  f.append(asEl('span', 'as-dim', ps.slice(k).join(' ')), asEl('span', 'as-cur'));
}
function asOnda(t) {
  const tt = (t - asT0) / 1000, vivo = Math.min(1, tt / .5);
  [['aso1', 'asg1'], ['aso2', 'asg2'], ['aso3']].forEach(([id, g], k) => { const p = $('#' + id); if (!p) return; let d = ''; for (let x = 0; x <= 560; x += 6) { const u = x / 560, env = Math.pow(Math.sin(Math.PI * u), 1.5) * (1 + .45 * Math.exp(-Math.pow((u - .28) / .16, 2))), a = (30 - k * 7) * vivo * env * (.6 + .4 * Math.sin(tt * (1.3 + k * .5) + k)); const y = 60 + a * (Math.sin(u * 8.4 + tt * (2.1 + k * .7) + k * 1.9) * .6 + Math.sin(u * 3.7 - tt * (1.4 + k * .3) + k) * .4); d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1); } p.setAttribute('d', d); if (g) $('#' + g)?.setAttribute('d', d); });
  const s = Math.floor(tt), tp = $('#as-tp'); if (tp) tp.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  asRaf = requestAnimationFrame(asOnda);
}
function asOuveLiga(on) { const e = asOuveEl(); e.hidden = !on; document.documentElement.classList.toggle('as-escutando', on); cancelAnimationFrame(asRaf); if (on) { asT0 = performance.now(); asFala(''); asRaf = requestAnimationFrame(asOnda); } }
function asOuvir() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Este aparelho não deixa o painel ouvir. Digite a pergunta.'); return; }
  if (asRec) return;
  const r = new SR(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = true;
  let modo = 'enviar', texto = '';
  r.onresult = e => { let f = '', p = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) f += x[0].transcript + ' '; else p += x[0].transcript; } texto = (f + p).trim(); asFala(texto); };
  r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Libere o microfone no navegador para falar com a Assistente.'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Não consegui ouvir agora. Tente de novo ou digite.'); modo = 'cancelar'; };
  r.onend = () => { asRec = null; asOuveLiga(false); if (modo === 'enviar' && texto) asEnviar(texto); else if (modo === 'teclado') { const i = $('#as-in'); if (i) { i.value = texto; i.focus(); } } };
  r._modo = m => { modo = m; };
  asRec = r; asOuveLiga(true);
  try { r.start(); } catch (e) { asRec = null; asOuveLiga(false); toast('Não consegui ligar o microfone.'); }
}
const asParar = m => { if (!asRec) return; asRec._modo(m); try { asRec.stop(); } catch (e) { asRec = null; asOuveLiga(false); } };
const VIEWS = { inicio: viewInicio, calendario: viewCalendario, reservas: viewReservas, assistente: viewAssistente, tarefas: viewTarefas, financeiro: viewFinanceiro, modelo3d: viewModelo3d, ajustes: viewAjustes };
const FAB = { inicio: ['Nova reserva', 'nova-reserva'], calendario: ['Nova reserva', 'nova-reserva'], reservas: ['Nova reserva', 'nova-reserva'], tarefas: ['Nova tarefa', 'nova-tarefa'], financeiro: ['Anotar despesa', 'nova-despesa'] };
/* Tema único claro (guia da marca, 24/12/2026): o painel não segue mais o modo escuro do aparelho. A Assistente continua
   escura por dentro, de propósito. S.perfil.tema fica guardado como estava, mas não muda mais nada. */
function aplicarTema() {
  document.documentElement.dataset.theme = 'light';
  try { localStorage.removeItem(PREFIXO + 'tema'); } catch (e) { /* sem localStorage */ }
}
/* ---------- liberação: pagamento por Pix ou cartão ----------
   O exemplo é livre. O painel de verdade abre depois do pagamento: a pessoa manda o
   comprovante com o número do painel, o João gera o código no gerador.html (com
   a chave secreta, que só ele tem) e o código só vale para aquele número.
   O número e o código andam com os dados (backup e nuvem) e ficam lembrados no
   aparelho, para o painel continuar liberado se a pessoa recomeçar do zero. */
const PIX = {
  // Para liberar: R$ 150 por imóvel, uma vez. Para manter: a mensalidade do painel, em três planos.
  // No Pix, o primeiro pagamento junta os dois. Cada valor tem o seu QR em qr/p<centavos>.svg (gerados juntos: mude juntos).
  // No cartão, cada plano é uma assinatura do Mercado Pago (o campo "cartao" é a página dela, com o mesmo valor e a mesma frequência).
  preco: 150,
  // Planos por casas (o servidor liga com PLANOS = "casas"): sem taxa de liberação; a mensalidade diz quantas casas o painel pode ter.
  // Os dias grátis valem só na primeira vez, com o cartão cadastrado antes. `modelo` e `diasGratis` são o que o painel mostra enquanto o servidor não responde.
  modelo: 'casas', diasGratis: 15,
  casas: [
    { id: 'c1', n: 1, valor: 49.9, nome: '1 casa', fala: 'plano de 1 casa', ate: 'até 1 casa' },
    { id: 'c5', n: 5, valor: 79.9, nome: '2 a 5 casas', fala: 'plano de 2 a 5 casas', ate: 'até 5 casas' },
    { id: 'c10', n: 10, valor: 109.9, nome: '6 a 10 casas', fala: 'plano de 6 a 10 casas', ate: 'até 10 casas' },
    { id: 'c99', n: 255, valor: 119.9, nome: 'Mais de 10 casas', fala: 'plano de mais de 10 casas', ate: 'quantas casas quiser' },
  ],
  // Promoção de fim de ano (o servidor liga com MES_GRATIS): o 1º imóvel é grátis, cada um a mais custa `extra`, e a mensalidade só começa depois de `fim`.
  promo: { extra: 89.9, fim: '2026-12-31' },
  planos: [
    { id: 'm', meses: 1, valor: 49.9, nome: 'Mensal', fala: 'plano mensal', vale: '1 mês', det: 'R$ 49,90 por mês', cobra: 'todo mês', cartao: 'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_plan_id=e39b31e647e94200996978e4d7349336' },
    { id: 't', meses: 3, valor: 134.9, nome: '3 meses', fala: 'plano de 3 meses', vale: '3 meses', det: 'R$ 44,97 por mês', cobra: 'a cada 3 meses', cartao: 'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_plan_id=aa4c69a6e286496dbb496b0ec28c2741' },
    { id: 'a', meses: 12, valor: 499.9, nome: '1 ano', fala: 'plano de 1 ano', vale: '1 ano', det: 'R$ 41,66 por mês', cobra: 'uma vez por ano', cartao: 'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_plan_id=cf2bcd0fbab04fc4b5acaf1eab98e20b' },
  ],
  chave: '29a5abb1-b397-43e5-9062-0d785f6b3655', nome: 'CHAVE PAINEL', cidade: 'BRASIL',
  whats: '553121810827',
  // A liberação (R$ 150 por imóvel) no cartão: o link de pagamento do Mercado Pago, em que o comprador escolhe a quantidade.
  // Enquanto não houver link, a pessoa pede o link pelo WhatsApp. Também pode ser um link por quantidade: { 1: 'https://…', 2: 'https://…' }.
  liberacaoCartao: '',
};
const centavos = v => Math.round(v * 100);
const dinP = v => (centavos(v) % 100 ? din(v) : din0(v)); // preço: "R$ 150" quando é redondo, "R$ 49,90" quando tem centavos
const numP = v => dinP(v).replace(/^R\$\s*/, '');        // o mesmo, sem o R$
const porCasas = () => true; // desde 19/12 o Chave vende só os planos por casas (sem o servidor, o pagamento cai no Pix de 1 mês)
const diasGratis = () => (ui.semGratis ? 0 : infoServidor && infoServidor.ok ? infoServidor.diasGratis || 0 : PIX.diasGratis); // semGratis: esse e-mail já usou os dias grátis
const planoCasas = id => PIX.casas.find(x => x.id === id) || null;
const casasMinimo = () => PIX.casas.find(x => x.n >= Math.max(1, S.imoveis.length)) || PIX.casas[PIX.casas.length - 1];
const plurCasas = n => (n >= 255 ? 'quantas casas quiser' : `${n} ${n === 1 ? 'casa' : 'casas'}`);
const pixValor = c => (c.casas ? c.mensal : c.valor); // no Pix à mão, quem está nos planos por casas paga 1 mês
/* Pix copia e cola (BR Code estático do Banco Central) para qualquer valor: campos "id + tamanho + conteúdo" e CRC16 no fim */
const campoPix = (id, v) => id + String(v.length).padStart(2, '0') + v;
function crcPix(txt) {
  let crc = 0xFFFF;
  for (const b of new TextEncoder().encode(txt)) { crc ^= b << 8; for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function pixCopiaECola(valor) {
  const p = campoPix('00', '01') + campoPix('26', campoPix('00', 'br.gov.bcb.pix') + campoPix('01', PIX.chave)) + campoPix('52', '0000') + campoPix('53', '986')
    + campoPix('54', Number(valor).toFixed(2)) + campoPix('58', 'BR') + campoPix('59', PIX.nome) + campoPix('60', PIX.cidade) + campoPix('62', campoPix('05', '***')) + '6304';
  return p + crcPix(p);
}
// valores que têm QR pronto, em centavos: imóveis a mais (1 a 10), cada plano, e imóveis (1 a 10) + cada plano
const QR_PIX = new Set([...Array(10)].flatMap((_, i) => [PIX.preco * (i + 1), ...PIX.planos.map(pl => PIX.preco * (i + 1) + pl.valor)]).concat(PIX.planos.map(pl => pl.valor), PIX.casas.map(x => x.valor)).map(centavos));
const linkLiberacao = q => (typeof PIX.liberacaoCartao === 'string' ? PIX.liberacaoCartao : PIX.liberacaoCartao[q] || '');
// chaves públicas aceitas. A secreta de cada uma fica só no aparelho de quem libera
// (gerador.html). Para trocar de aparelho sem chave, junte a nova e mantenha as antigas.
const LIC_PUBS = [
  'BAvY30Y/CUcJBBtELxBjefV2OiM0TfrXl0y67reB2k58mVqFayS23KsLziZT7fap8syNMx7nRfRXF+qUxSe3XYY=', // gerador do João, criada no celular dele (09/12/2026)
  'BC0YYTtUgLLI4W2oo3Ry2Xu/4lKFDleNCLjKUbPMCcpdBu21qkBcPQrdtbl21PYg6o1H4ZXKu628+rSlUKIMx1w=', // segundo gerador do João, no iPhone (09/12/2026)
  'BGFaS1ep516nzJKAShBi/S4Kf211fWC/+ElXq8S12eN4eq3xSyleYutj8r2KxQF+Vf/q4aiq8nOFzzygHJT9y04=', // o servidor do painel: assina sozinho, depois que o Mercado Pago confirma o pagamento (a secreta nasce e fica dentro dele)
];
if (MODO_TESTE) LIC_PUBS.push(window.CHAVE_TESTE.pub); // só a versão de teste confia na chave dela
const K_LIC = PREFIXO + 'licenca';
const LIC = { k: null, ok: false, n: 0, ate: '' }; // n: imóveis cobertos (Infinity nas liberações antigas); ate: último dia pago ('' = sem mensalidade, de quem liberou antes dela)
const DIA0 = '2026-01-01'; // o código guarda a validade em dias contados daqui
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
const novoPid = () => b32(crypto.getRandomValues(new Uint8Array(5)));
const fmtPid = p => (p ? `${p.slice(0, 4)}-${p.slice(4)}` : '');
const chaveLic = () => `${S.pid || ''}|${S.licenca || ''}`;
const liberado = () => LIC.k === chaveLic() && LIC.ok;
const limiteImoveis = () => (S.exemplo ? Infinity : liberado() ? LIC.n : 0);
const podeNovoImovel = () => S.imoveis.length < limiteImoveis();
const excedeu = () => pronto && !S.boasVindas && !S.exemplo && liberado() && S.imoveis.length > LIC.n;
const vencida = () => pronto && !S.boasVindas && !S.exemplo && liberado() && !!LIC.ate && hoje() > LIC.ate;
const travado = () => pronto && !S.boasVindas && !S.exemplo && (!liberado() || vencida() || excedeu());
const dataBR = d => (d ? d.split('-').reverse().join('/') : '');
const dataLonga = d => { const x = parse(d); return `${x.getDate()} de ${MESES[x.getMonth()]} de ${x.getFullYear()}`; };
const plurImoveis = n => (n >= 255 ? 'quantos imóveis quiser' : `${n} ${n === 1 ? 'imóvel' : 'imóveis'}`);
/* Termos e condições (termos.html). A data é a da versão do texto: mudou lá, mude aqui, e o painel pede o aceite de novo.
   O aceite fica guardado com os dados do painel (vai junto no backup e na nuvem) e é repetido na mensagem do pagamento. */
const TERMOS_V = '2026-12-27a'; // 2026-12-27a: contato e contagem de uso (10.2 e 10.12) e medição do site (10.13). 2026-12-21b: entrar com o código do e-mail (10.2 e 10.3). 2026-12-21a: indicação (5.7), links do hóspede e da faxineira (10.10) e avaliação (10.11). // 2026-12-21a: indicação (5.7), links do hóspede e da faxineira (10.10) e avaliação (10.11). 2026-12-19a: conta obrigatória e chave de recuperação (cláusulas 3, 10, 11 e 13). 2026-12-18a: planos por casas com dias grátis (cláusulas 5 a 7). 2026-12-16b: a promoção de fim de ano com cartão. 2026-12-15d: a conta com e-mail e senha (o que o servidor guarda e por que a senha não tem como ser recuperada)
const aceitou = () => S.termos?.v === TERMOS_V;
const aceitar = () => { S.termos = { v: TERMOS_V, em: hoje(), ts: Date.now() }; salvar(); };
const linkTermos = (txt = 'termos e condições') => `<a class="link" href="${RAIZ_APP}termos.html" target="_blank" rel="noopener">${txt}</a>`;
let pubsLic = null;
/* O código é a assinatura do número do painel com o que foi pago. Devolve { n, ate } ou null se não vale.
   São três formatos, pelo tamanho: 64 bytes (o primeiro: sem limite e sem validade), 65 (quantidade de imóveis, sem validade)
   e 67 (quantidade + validade da mensalidade, em dias desde DIA0). Os dois antigos continuam valendo como foram vendidos. */
async function codigoVale(pid, codigo) {
  const bytes = deB32(codigo || '');
  if (!pid || !bytes || ![64, 65, 67].includes(bytes.length)) return null;
  const v = bytes.length === 64 ? 1 : bytes.length === 65 ? 2 : 3;
  const n = v === 1 ? Infinity : bytes[0], dias = v === 3 ? (bytes[1] << 8) | bytes[2] : 0, sig = bytes.slice(bytes.length - 64);
  if (v > 1 && !(n >= 1)) return null;
  try {
    pubsLic ||= Promise.all(LIC_PUBS.map(b => crypto.subtle.importKey('raw', Uint8Array.from(atob(b), c => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])));
    const msg = new TextEncoder().encode(v === 1 ? `chave|1|${pid}|sempre` : v === 2 ? `chave|2|${pid}|${n}` : `chave|3|${pid}|${n}|${dias}`);
    for (const k of await pubsLic) if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, sig, msg)) return { n, ate: v === 3 ? addDias(DIA0, dias) : '' };
    return null;
  } catch (e) { pubsLic = null; return null; }
}
function licAparelho() {
  try { const o = JSON.parse(localStorage.getItem(K_LIC)); return o && typeof o.pid === 'string' && o.pid ? o : null; } catch (e) { return null; }
}
// número (e liberação) de um painel novo: o do painel atual se já está liberado, senão o do aparelho
function idNovoPainel() {
  if (S.pid && liberado()) return { pid: S.pid, licenca: S.licenca, ...(S.termos ? { termos: S.termos } : {}) };
  let a = licAparelho();
  if (!a) { a = { pid: novoPid(), codigo: '' }; lsGravar(K_LIC, JSON.stringify(a)); }
  return { pid: a.pid, licenca: a.codigo || '' };
}
const K_IND = PREFIXO + 'ind'; // quem chegou pelo link de indicação de alguém: o código fica no aparelho até o painel nascer
function novoPainel() { const s = Object.assign(vazio(), idNovoPainel()); const ind = String(lsLer(K_IND) || '').toUpperCase(); if (/^[A-Z0-9]{6,10}$/.test(ind)) s.indicadoPor = ind; return s; }
/* a liberação da versão de teste: assinada aqui mesmo, com a chave de teste, para 255 casas até o fim de 2027 */
async function licencaTeste(pid) {
  const dias = difDias('2027-12-31', DIA0), n = 255;
  const k = await crypto.subtle.importKey('jwk', window.CHAVE_TESTE.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(`chave|3|${pid}|${n}|${dias}`)));
  return b32([n, dias >> 8, dias & 255, ...sig]);
}
async function conferirLicenca() {
  if (!S.boasVindas && !S.exemplo && !S.pid) { Object.assign(S, idNovoPainel()); salvar(); }
  if (MODO_TESTE && !S.boasVindas && !S.exemplo && S.pid && !(await codigoVale(S.pid, S.licenca))) { S.licenca = await licencaTeste(S.pid); salvar(); } // na versão de teste, todo painel nasce liberado
  const k = chaveLic();
  if (LIC.k === k) return LIC.ok;
  const l = await codigoVale(S.pid, S.licenca);
  if (k === chaveLic()) {
    LIC.k = k; LIC.ok = !!l; LIC.n = l ? l.n : 0; LIC.ate = l ? l.ate : '';
    if (l) lsGravar(K_LIC, JSON.stringify({ pid: S.pid, codigo: S.licenca }));
  }
  return !!l;
}
function extrairCodigo(txt) {
  const t = String(txt || '');
  const m = /liberar=([0-9A-Za-z]+)/.exec(t) || /[0-9A-Za-z]{90,}/.exec(t);
  return m ? (m[1] || m[0]).toUpperCase() : '';
}
async function liberarCom(txt, doLink = false, troca = false) {
  const cod = extrairCodigo(txt), proprio = !S.boasVindas && !S.exemplo;
  const erro = msg => {
    const p = $('#trava-erro');
    if (p && (travado() || dlg.open)) { p.textContent = msg; p.hidden = false; const ta = $('#trava [name="codigo"]'); if (doLink && ta && cod) ta.value = cod; return false; }
    folha('Código de liberação', `<p class="calmo">${esc(msg)}</p>${cod ? `<p class="codigo-grande">${esc(cod)}</p>` : ''}`, {
      rodape: `<footer class="folha-pe">${cod ? `<button class="btn largo" type="button" data-a="lic-copiar" data-cod="${esc(cod)}">${ic('copiar')}Copiar o código</button>` : `<button class="btn largo" type="button" data-a="fechar">Entendi</button>`}</footer>`,
    });
    return false;
  };
  if (!cod) return erro('Não achei o código. Copie a mensagem inteira que você recebeu e cole aqui.');
  const ok = msg => { LIC.k = null; salvar(); if (dlg.open) fechar(); conferirLicenca().then(() => { render(); toast(msg); }); return true; };
  const novo = proprio ? await codigoVale(S.pid, cod) : null;
  if (proprio && novo) {
    if (!aceitou()) { folhaAceite(cod); return false; } // o código vale: antes de entrar, o aceite dos termos
    if (liberado() && troca && Number.isFinite(novo.n) && novo.n >= S.imoveis.length && (novo.ate || '9999') >= (LIC.ate || '9999')) { // troca de plano: o número de casas muda, a data pode ficar
      S.licenca = cod; return ok(`Plano trocado: ${plurCasas(novo.n)}${novo.ate ? `, até ${dataBR(novo.ate)}` : ''}.`);
    }
    if (liberado()) { // já tem liberação: o código novo só entra se trouxer mais imóveis ou mais tempo, sem tirar nada
      const fimA = LIC.ate || '9999', fimN = novo.ate || '9999';
      if (novo.n <= LIC.n && fimN <= fimA && !vencida()) { toast(`Este painel já está liberado para ${Number.isFinite(LIC.n) ? plurImoveis(LIC.n) : 'quantos imóveis quiser'}${LIC.ate ? `, até ${dataBR(LIC.ate)}` : ''}.`); return true; }
      if (!LIC.ate && novo.ate) return erro('Este painel foi liberado sem mensalidade, e esse código tem validade. Peça outro código pelo WhatsApp.');
      if (novo.n < LIC.n || fimN < fimA) return erro('Esse código é mais antigo do que a liberação que já está neste painel. Peça um código novo pelo WhatsApp.');
      if (fimN === fimA && novo.n === LIC.n) return erro(`Esse código é o da mensalidade que venceu em ${dataBR(LIC.ate)}. Depois de renovar, você recebe um código novo pelo WhatsApp.`);
    }
    if (novo.ate && hoje() > novo.ate) { S.licenca = cod; return ok(`Código aceito, mas a mensalidade dele venceu em ${dataBR(novo.ate)}. Renove para voltar a usar.`); }
    S.licenca = cod; return ok(`Painel liberado${Number.isFinite(novo.n) ? ` para ${plurImoveis(novo.n)}` : ''}${novo.ate ? `, até ${dataBR(novo.ate)}` : ''}. Bom trabalho!`); // a mesma frase nos dois modelos: ao voltar do pagamento o servidor ainda não respondeu
  }
  const a = licAparelho();
  if (a && a.pid !== S.pid && await codigoVale(a.pid, cod)) {
    if (proprio && !aceitou()) { folhaAceite(cod); return false; }
    lsGravar(K_LIC, JSON.stringify({ pid: a.pid, codigo: cod }));
    if (proprio) { S.pid = a.pid; S.licenca = cod; return ok('Painel liberado. Bom trabalho!'); }
    toast('Código guardado. Quando você começar o seu painel, ele já vem liberado.');
    return true;
  }
  if (proprio) return erro(`Esse código não é deste painel. O número deste painel é ${fmtPid(S.pid)}. Confira se mandou o número certo no comprovante.`);
  return erro('Este código é de um painel que não está aberto aqui. Abra o painel pelo ícone na tela inicial (ou no aparelho onde você fez o pagamento) e cole o código lá.');
}
function lerLiberacao() {
  const m = /^#liberar=([0-9A-Za-z]+)/.exec(location.hash);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search + (S.boasVindas ? '' : '#' + ui.aba));
  liberarCom(m[1], true);
  return true;
}
/* O cartão do Pix (escuro e dourado, o mesmo desenho do cartão de preço da página de vendas). Três modos:
   'novo'    ainda não pagou: R$ 150 por imóvel + o primeiro período da mensalidade, no mesmo pagamento;
   'mais'    já pagou e quer mais imóveis: só a diferença (R$ 150 por imóvel a mais);
   'renovar' a mensalidade venceu ou está para vencer: só o plano.
   No 'novo' o mínimo é o que o painel já tem: quem tem 3 imóveis não libera só 1 e fica travado de novo. */
/* o mesmo dia, um mês à frente (o servidor usa a mesma conta para o fim do mês grátis) */
function mesDepois(s) {
  const d = new Date(s + 'T00:00:00Z'), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString().slice(0, 10);
}
function contaPagar(modo) {
  if (porCasas()) { // planos por casas: só a mensalidade do plano, sem taxa por imóvel
    const precisa = modo === 'mais' ? Math.max(S.imoveis.length + 1, (LIC.n || 0) + 1) : Math.max(1, S.imoveis.length); // na troca de plano, um a mais do que cabe hoje
    const minimo = PIX.casas.find(x => x.n >= precisa) || PIX.casas[PIX.casas.length - 1], escolhido = planoCasas(ui.casas), casas = escolhido && escolhido.n >= minimo.n ? escolhido : minimo;
    const dias = modo === 'novo' ? diasGratis() : 0, agora = modo === 'renovar' || (modo === 'novo' && dias === 0);
    const inicio = modo === 'novo' ? addDias(hoje(), dias) : modo === 'mais' && LIC.ate && LIC.ate > hoje() ? LIC.ate : hoje();
    return { modo, casas: true, plano: casas, minimo, precisa, q: 0, base: LIC.n || 0, total: casas.n, imoveis: 0, gratis: !agora, dias, inicio, mensal: casas.valor, valor: agora ? casas.valor : 0 };
  }
  const base = modo === 'mais' ? LIC.n : 0, minimo = Math.max(1, S.imoveis.length - base);
  const muitos = modo !== 'renovar' && minimo > 10; // os QR prontos vão até 10 imóveis: acima disso, fica o copia e cola e a chave
  const q = modo === 'renovar' ? 0 : muitos ? minimo : Math.min(10, Math.max(minimo, ui.qtd || 1));
  const gratis = modo === 'novo' && !!infoServidor?.gratis; // primeiro mês grátis: paga só a liberação, e o cartão fica na assinatura do plano mensal
  const plano = modo === 'mais' ? null : gratis ? PIX.planos[0] : PIX.planos.find(x => x.id === ui.plano) || PIX.planos[0];
  const imoveis = PIX.preco * q;
  return { modo, base, minimo, muitos, q, total: base + q, plano, imoveis, gratis, valor: gratis ? r2(PIX.promo.extra * (q - 1)) : r2(imoveis + (plano ? plano.valor : 0)) };
}
const whatsPix = txt => `https://wa.me/${PIX.whats}?text=${encodeURIComponent(txt)}`;
/* o pedido, do jeito que vai escrito nas mensagens do WhatsApp (o gerador lê daqui o valor, a quantidade e o plano) */
function pedidoTxt(c) {
  if (c.casas) return `${dinP(c.mensal)} de 1 mês do ${c.plano.fala} (${c.plano.ate}).`;
  if (c.modo === 'renovar') return `${dinP(c.valor)} para renovar por ${c.plano.vale}. Meu painel está liberado para ${plurImoveis(LIC.n)}, com a mensalidade paga até ${dataBR(LIC.ate)}.`;
  if (c.modo === 'mais') return `${dinP(c.valor)} para passar de ${plurImoveis(c.base)} para ${plurImoveis(c.total)}.${LIC.ate ? ` A mensalidade está paga até ${dataBR(LIC.ate)}.` : ''}`;
  return `${dinP(c.valor)} (${dinP(c.imoveis)} por ${plurImoveis(c.q)} + ${dinP(c.plano.valor)} do ${c.plano.fala}).`;
}
/* O painel tem mais de um endereço. Quando está no endereço próprio, o pedido leva o endereço junto,
   para o gerador montar o link de liberação para o lugar onde o painel da pessoa está guardado. */
const ENDERECOS = ['painelchave.com.br'];
const meuEndereco = () => { const h = location.hostname.replace(/^www\./, ''); return ENDERECOS.includes(h) ? ` (${h})` : ''; };
const fimPedido = () => `O número do meu painel é ${fmtPid(S.pid)}${meuEndereco()}. Li e aceito os termos e condições.`;
// o comprovante vale para o Pix e para o cartão; o pedido de link é só da liberação no cartão, enquanto ela não tem link próprio
const msgComprovante = c => `Olá! Paguei o Chave: ${pedidoTxt(c)} ${fimPedido()} Segue o comprovante.`;
const msgCartao = c => `Olá! Quero pagar a liberação do Chave no cartão: ${dinP(c.imoveis)} por ${plurImoveis(c.q)}${c.modo === 'mais' ? ` a mais (de ${c.base} para ${c.total})` : ''}. ${fimPedido()} Pode me mandar o link de pagamento?`;
const valorPg = (rot, v, cls = 'trava-valor') => `<p class="${cls}"><span>${rot}</span><b${dinP(v).length > 8 ? ' class="longo"' : ''}>${dinP(v)}</b></p>`;
/* a caixa dos imóveis: − quantidade + e quanto dá */
function pgConta(c) {
  const mexe = c.muitos ? `<p class="pg-fixo">${c.q}</p>` : `<span class="mexe" role="group" aria-labelledby="pg-r">
        <button type="button" data-a="lic-qtd" data-foco="-" data-q="${c.q - 1}" aria-label="Um imóvel a menos" ${c.q <= c.minimo ? 'disabled' : ''}>−</button>
        <output aria-live="polite">${c.q}</output>
        <button type="button" data-a="lic-qtd" data-foco="+" data-q="${c.q + 1}" aria-label="Um imóvel a mais" ${c.q >= 10 ? 'disabled' : ''}>+</button>
      </span>`;
  const nota = c.modo === 'mais' ? `Passa de ${plurImoveis(c.base)} para ${plurImoveis(c.total)}.`
    : c.muitos ? 'Acima de 10 imóveis não tem QR pronto: use o copia e cola ou a chave, no valor total.'
    : c.q >= 10 ? `Tem mais de 10 imóveis? <a class="link" href="${whatsPix('Olá! Tenho mais de 10 imóveis e quero o Chave. O número do meu painel é ' + fmtPid(S.pid) + '.')}" target="_blank" rel="noopener">Chame no WhatsApp</a>.` : '';
  return `<div class="pg-conta">
      <p class="pg-conta-r" id="pg-r">${c.muitos ? 'Imóveis neste painel' : c.modo === 'mais' ? 'Quantos imóveis a mais?' : 'Quantos imóveis você tem?'}</p>
      <div class="pg-conta-l">${mexe}${c.modo === 'mais' ? valorPg(`${plurImoveis(c.q)} a mais`, c.valor) : `<span class="pg-parcial"><span>${plurImoveis(c.q)}</span></span>`}</div>
      ${nota ? `<p class="pg-nota">${nota}</p>` : ''}
    </div>`;
}
/* os planos da mensalidade: quanto mais tempo, mais barato */
function pgPlanos(c) {
  return `<div class="pg-conta">
      <p class="pg-conta-r" id="pg-p">Mensalidade do painel</p>
      <div class="pg-planos" role="radiogroup" aria-labelledby="pg-p">${PIX.planos.map(x => `<button type="button" class="pg-plano" role="radio" aria-checked="${x.id === c.plano.id}" data-a="lic-plano" data-foco="${x.id}" data-plano="${x.id}">
        <span class="pg-plano-n">${x.nome}<small>${x.det}</small></span><b>${dinP(x.valor)}</b></button>`).join('')}</div>
    </div>`;
}
/* os planos por casas: cada um diz até quantas casas o painel pode ter; os menores que o painel de hoje ficam apagados */
function pgCasas(c) {
  const usa = c.precisa;
  return `<div class="pg-conta">
      <p class="pg-conta-r" id="pg-p">${c.modo === 'mais' ? 'Plano novo' : 'Quantas casas você vai colocar no painel?'}</p>
      <div class="pg-planos" role="radiogroup" aria-labelledby="pg-p">${PIX.casas.map(x => `<button type="button" class="pg-plano" role="radio" aria-checked="${x.id === c.plano.id}" data-a="lic-casas" data-foco="${x.id}" data-plano="${x.id}"${x.n < usa ? ' disabled' : ''}>
        <span class="pg-plano-n">${x.nome}<small>${x.n < usa ? (x.n === LIC.n && c.modo === 'mais' ? 'o plano de hoje' : `menor que o painel (${S.imoveis.length})`) : x.ate}</small></span><b>${dinP(x.valor)}<small>/mês</small></b></button>`).join('')}</div>
    </div>`;
}
/* o total, com a conta aberta */
function pgTotal(c) {
  if (c.casas) {
    const pl = c.plano, ini = dataBR(c.inicio), agora = c.valor > 0;
    const linhas = c.modo === 'mais'
      ? `<div><dt>Plano novo: ${pl.nome}<small>${pl.ate}, por mês, a partir de ${ini}</small></dt><dd>${dinP(pl.valor)}</dd></div>
      <div><dt>Até lá<small>continua o plano atual, já pago</small></dt><dd>R$&nbsp;0</dd></div>`
      : agora ? `<div><dt>Mensalidade, ${pl.fala}<small>${pl.ate}, 1 mês, cobrado hoje no cartão</small></dt><dd>${dinP(pl.valor)}</dd></div>`
      : `<div><dt>${c.dias} dias grátis<small>até ${ini}, o painel inteiro</small></dt><dd>R$&nbsp;0</dd></div>
      <div><dt>Depois, ${pl.fala}<small>${pl.ate}, no cartão todo mês a partir de ${ini}</small></dt><dd>${dinP(pl.valor)}</dd></div>`;
    const nota = agora ? 'Depois, o Mercado Pago cobra todo mês no cartão e o painel renova sozinho. Cancele quando quiser, pelo app do Mercado Pago.'
      : `Nada é cobrado hoje. A primeira cobrança no cartão é em ${ini}; cancele antes, pelo app do Mercado Pago, e nada é cobrado.`;
    return `<div class="pg-total"><dl class="pg-recibo">${linhas}</dl>${valorPg(agora ? 'Total a pagar' : 'Total hoje', c.valor)}<p class="pg-nota">${nota}</p></div>`;
  }
  const linhas = c.modo === 'renovar'
    ? `<div><dt>Mensalidade, ${c.plano.fala}<small>renova por ${c.plano.vale}${LIC.ate && hoje() <= LIC.ate ? `, a partir de ${dataBR(addDias(LIC.ate, 1))}` : ''}</small></dt><dd>${dinP(c.plano.valor)}</dd></div>`
    : c.gratis ? `<div><dt>1º imóvel<small>promoção até ${dataBR(PIX.promo.fim)}</small></dt><dd>Grátis</dd></div>
      ${c.q > 1 ? `<div><dt>${plurImoveis(c.q - 1)} a mais<small>${dinP(PIX.promo.extra)} cada, uma vez só</small></dt><dd>${dinP(c.valor)}</dd></div>` : ''}
      <div><dt>Mensalidade<small>grátis até ${dataBR(PIX.promo.fim)}</small></dt><dd>Grátis</dd></div>`
    : `<div><dt>Liberação de ${plurImoveis(c.q)}<small>uma vez só</small></dt><dd>${dinP(c.imoveis)}</dd></div>
      <div><dt>Mensalidade, ${c.plano.fala}<small>${c.plano.vale}, pelo painel inteiro</small></dt><dd>${dinP(c.plano.valor)}</dd></div>`;
  const aviso = c.gratis ? `<p class="pg-nota">A partir de ${dataBR(addDias(PIX.promo.fim, 1))}, o cartão é cobrado em ${dinP(c.plano.valor)} por mês. Você cadastra o cartão agora e cancela quando quiser, pelo app do Mercado Pago, antes dessa data.</p>` : '';
  return `<div class="pg-total"><dl class="pg-recibo">${linhas}</dl>${valorPg(c.modo === 'renovar' ? 'Total a pagar' : c.gratis ? 'Total hoje' : 'Total para começar', c.valor)}${aviso}</div>`;
}
/* o aceite dos termos vem antes do pagamento. Marcou, fica guardado no painel; quem já aceitou esta versão e está liberado vê só o lembrete */
function pgAceite() {
  if (aceitou() && liberado()) return `<p class="pg-aceito">Vale o que está nos ${linkTermos()}, aceitos em ${dataBR(S.termos.em)}.</p>`;
  return `<div class="pg-aceite"><label><input type="checkbox" name="aceite" data-a="lic-aceite"${aceitou() ? ' checked' : ''}><span>Li e aceito os ${linkTermos()}.</span></label>
      <p class="pg-aceite-erro" role="alert" hidden>Marque esta caixa para pagar.</p></div>`;
}
/* tentou pagar sem marcar o aceite: leva até a caixa e diz o que falta */
function pedirAceite(el) {
  const cx = el.closest('.pg-corpo')?.querySelector('.pg-aceite'); if (!cx) return;
  cx.classList.add('falta'); cx.querySelector('.pg-aceite-erro').hidden = false;
  cx.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  cx.querySelector('input').focus({ preventScroll: true });
}
/* o código chegou (ou os termos mudaram) e falta o aceite: pede em uma folha e segue de onde parou */
function folhaAceite(cod = '') {
  folha('Termos e condições', `<p class="calmo">${cod ? 'Antes de liberar o painel, confirme' : 'Confirme'} que você leu e aceita os ${linkTermos('termos e condições do Chave')}.</p>
    <p class="dica">Eles dizem o que o painel faz, quanto custa, como funciona a mensalidade e até onde vai a responsabilidade de cada parte.</p>`, {
    rodape: `<footer class="folha-pe"><button class="btn largo" type="button" data-a="lic-aceitar" data-cod="${esc(cod)}">Li e aceito</button></footer>`,
  });
}
/* ---- pagamento automático: a página de pagamento do Mercado Pago (cartão ou Pix) e a liberação sem ninguém no meio ----
   Só existe quando o servidor responde que tem (ver conferirServidor). Sem servidor, sem internet ou sem resposta em poucos
   segundos, a tela mostra o caminho manual: Pix pela chave, comprovante pelo WhatsApp e código gerado à mão. */
const K_PEDIDO = PREFIXO + 'pedido';
const pg = { estado: 'esperando', pediu: '', timer: 0, vezes: 0, recusado: false, olhando: false, cartao: null }; // cartao: { pedido, ate } quando o mês grátis foi pago e falta o cartão; // estado: 'esperando' | 'auto' | 'manual'; pediu: o painel para o qual já perguntou
function repintarPagamentos() { for (const raiz of $$('.pg-corpo')) repintarPagar(raiz, '', { estado: true }); }
function verPagamento() {
  const pid = S.pid || '-';
  if (pg.pediu === pid) return; // uma pergunta por painel (quem sai da conta e começa outro painel pergunta de novo)
  pg.pediu = pid;
  const decidir = () => { // o servidor respondeu: além de automático ou manual, ele diz o modelo (planos por casas, promoção, antigo)
    const novo = infoServidor?.pagamento ? 'auto' : 'manual', marca = `${novo}|${porCasas()}|${diasGratis()}|${!!infoServidor?.gratis}`;
    if (novo !== pg.estado || marca !== pg.marca) { pg.estado = novo; pg.marca = marca; repintarPagamentos(); }
    if (novo === 'auto') olharPedido();
  };
  if (infoServidor && infoServidor.pid === (S.pid || '')) return decidir();
  setTimeout(() => { if (pg.estado === 'esperando') { pg.estado = 'manual'; repintarPagamentos(); } }, 4000); // o servidor demorou: não deixa ninguém sem ter como pagar
  conferirServidor().then(decidir);
}
function pedidoPendente() {
  try { const o = JSON.parse(lsLer(K_PEDIDO)); return o && o.id && o.pid === S.pid && Date.now() - o.criado < 3 * 864e5 ? o : null; } catch (e) { return null; }
}
function largarPedido() { lsGravar(K_PEDIDO, null); clearTimeout(pg.timer); pg.timer = 0; pg.vezes = 0; pg.recusado = false; pg.cartao = null; }
/* enquanto há um pedido aberto, pergunta ao servidor se o pagamento caiu; quando cai, o código chega e o painel libera */
async function olharPedido() {
  clearTimeout(pg.timer); pg.timer = 0;
  const ped = pedidoPendente();
  if (!ped || S.exemplo || S.boasVindas || pg.olhando) return; // uma consulta de cada vez: duas juntas aplicariam o mesmo código duas vezes
  pg.olhando = true;
  try {
    const r = await api(`/liberacao?pedido=${encodeURIComponent(ped.id)}`, { aceitar: [404] });
    if (r.status === 404) { largarPedido(); repintarPagamentos(); return; }
    if (r.situacao === 'pago' && r.cartao) { // mês grátis pago: o código só sai com o cartão cadastrado
      if (!pg.cartao || pg.cartao.pedido !== ped.id) { pg.cartao = { pedido: ped.id, ate: r.ate || '', plano: r.plano || ped.plano || '', modo: r.modo || ped.modo || 'novo', casas: !!(r.casas || ped.casas) }; render(); }
    } else if (r.situacao === 'pago' && r.codigo) { largarPedido(); await liberarCom(r.codigo, true, !!ped.casas); repintarPagamentos(); return; }
    if ((r.situacao === 'recusado') !== pg.recusado) { pg.recusado = r.situacao === 'recusado'; repintarPagamentos(); }
  } catch (e) { /* sem internet agora: tenta de novo */ }
  finally { pg.olhando = false; }
  if (!pedidoPendente()) return;
  pg.vezes++;
  pg.timer = setTimeout(olharPedido, document.hidden ? 20000 : pg.vezes < 75 ? 4000 : 20000);
}
/* Voltou da página de pagamento: o endereço traz o número do pedido em "?pago=ID", e o Mercado Pago repete o mesmo número
   em external_reference, junto com os dados dele. O formato antigo, "#pago=ID", continua valendo. */
const DO_PAGAMENTO = ['pago', 'collection_id', 'collection_status', 'payment_id', 'status', 'external_reference', 'payment_type', 'merchant_order_id', 'preference_id', 'site_id', 'processing_mode', 'merchant_account_id'];
function lerPago() {
  const q = new URLSearchParams(location.search), ehPedido = t => /^[A-Za-z0-9_-]{24,64}$/.test(t || '');
  const id = [q.get('pago'), q.get('external_reference'), (/^#pago=([A-Za-z0-9_-]{24,64})/.exec(location.hash) || [])[1]].find(ehPedido);
  if (!id) return false;
  for (const k of DO_PAGAMENTO) q.delete(k); // o endereço volta a ficar limpo; o que não é do pagamento continua nele
  const resto = q.toString();
  history.replaceState(null, '', location.pathname + (resto ? '?' + resto : '') + (S.boasVindas ? '' : '#' + ui.aba));
  const ped = pedidoPendente();
  if (ped && ped.id === id) { pg.vezes = 0; olharPedido(); toast('Conferindo o pagamento…'); }
  else folha('Pagamento', '<p class="calmo">Se o pagamento foi aprovado, o painel libera sozinho. Volte para a tela onde você começou o pagamento: é lá que ele abre.</p>', { rodape: '<footer class="folha-pe"><button class="btn largo" type="button" data-a="fechar">Entendi</button></footer>' });
  return true;
}
/* ---- renovar sozinho no cartão: uma assinatura do Mercado Pago, criada pelo servidor ----
   A mensalidade já paga continua valendo. A assinatura começa com uma carência até o fim dela, então a primeira cobrança cai
   quando o período acaba, e cada cobrança aprovada traz um código novo: o painel pergunta ao servidor ao abrir, perto do
   vencimento, e aplica sozinho. Cancelar é no app do Mercado Pago. */
const K_ASSINA = PREFIXO + 'assinatura-auto';
const asg = { timer: 0, olhando: false, vezes: 0, perguntou: false };
/* A assinatura fica no aparelho e também nos dados do painel (S.assinaAuto), que vão para a conta: assim outro aparelho,
   ou a conta criada no checkout da página de vendas, continua conferindo as cobranças e renovando a liberação sozinho. */
function assinaturaAuto() {
  let o = null;
  try { o = JSON.parse(lsLer(K_ASSINA)); } catch (e) { /* sem cópia no aparelho */ }
  if (!(o && o.id && o.pid === S.pid) && S.assinaAuto && S.assinaAuto.id && S.assinaAuto.pid === S.pid) o = { ...S.assinaAuto };
  return o && o.id && o.pid === S.pid ? o : null;
}
function guardarAssinatura(o) {
  lsGravar(K_ASSINA, o ? JSON.stringify(o) : null);
  const leve = o ? { id: o.id, pid: o.pid, plano: o.plano, ...(o.estado ? { estado: o.estado } : {}), ...(o.pagas ? { pagas: o.pagas } : {}) } : null; // na conta vai só o necessário para conferir
  if (S.exemplo || mesmo(S.assinaAuto || null, leve)) return;
  if (leve) S.assinaAuto = leve; else delete S.assinaAuto;
  salvar();
}
const repintarAssinatura = () => { if (S.boasVindas || S.exemplo || dlg.open) return; if (ui.aba === 'ajustes' || ui.aba === 'modelo3d' || travado()) render(); };
async function olharAssinatura({ forcar = false } = {}) {
  clearTimeout(asg.timer); asg.timer = 0;
  const a = assinaturaAuto();
  if (!a || S.exemplo || S.boasVindas || asg.olhando) return;
  // sem pressa: só pergunta enquanto a pessoa termina de assinar, perto do fim do período ou a cada 6 horas
  const perto = !LIC.ate || LIC.ate <= addDias(hoje(), 10);
  if (!forcar && a.estado !== 'aberta' && !perto && Date.now() - (a.visto || 0) < 6 * 3600 * 1000) return;
  asg.olhando = true;
  try {
    const r = await api(`/assinatura?id=${encodeURIComponent(a.id)}`, { aceitar: [404] });
    if (r.status === 404) { guardarAssinatura(null); repintarAssinatura(); return; }
    guardarAssinatura({ ...a, estado: r.situacao || a.estado, proxima: r.proxima || '', pagas: Number.isFinite(r.pagas) ? r.pagas : a.pagas || 0, visto: Date.now() });
    if (a.pedido && r.situacao === 'ativa') { pg.vezes = 0; olharPedido(); } // cartão cadastrado: o código do mês grátis pode sair
    if (r.codigo) { // código novo, de uma cobrança aprovada: só entra se der mais tempo e não tirar imóvel
      const novo = await codigoVale(S.pid, r.codigo);
      if (novo && novo.ate && (!LIC.ate || novo.ate > LIC.ate || (a.casas && novo.ate >= LIC.ate && novo.n !== LIC.n))) await liberarCom(r.codigo, true, !!a.casas);
    }
    repintarAssinatura();
  } catch (e) { /* sem internet agora: tenta de novo na próxima abertura */ }
  finally { asg.olhando = false; }
  const atual = assinaturaAuto();
  if (atual && atual.estado === 'aberta') { asg.vezes++; asg.timer = setTimeout(() => olharAssinatura({ forcar: true }), document.hidden ? 20000 : asg.vezes < 60 ? 5000 : 30000); }
}
async function abrirAssinatura(planoId, f, pedido = '') {
  if (!aceitou()) { fechar(); folhaAceite(); return; }
  const btn = f.matches('button') ? f : $('button[type="submit"]', f), rot = btn.textContent;
  btn.disabled = true; btn.textContent = 'Abrindo o Mercado Pago…';
  try {
    const r = await api('/assinar', { metodo: 'POST', corpo: { pid: S.pid, plano: planoId, ...(planoCasas(planoId) ? { casas: true } : {}), ...(pedido ? { pedido } : { licenca: S.licenca }), volta: location.origin + location.pathname } });
    if (!r.assinatura || !/^https?:\/\//.test(r.url || '')) throw new Error('O Mercado Pago não abriu agora.');
    guardarAssinatura({ id: r.assinatura, pid: S.pid, url: r.url, plano: planoId, valor: r.valor, meses: r.meses, estado: 'aberta', criado: Date.now(), visto: 0, ...(pedido ? { pedido } : {}), ...(planoCasas(planoId) ? { casas: true } : {}) });
    asg.vezes = 0;
    location.href = r.url;
  } catch (e) { btn.disabled = false; btn.textContent = rot; erro(e.message); }
}
function folhaAssinar() {
  if (!liberado() || !LIC.ate || !infoServidor?.assinatura) return;
  const casas = porCasas(), lista = casas ? PIX.casas.filter(x => x.n >= Math.max(1, S.imoveis.length)) : PIX.planos;
  const sel = (lista.find(x => x.id === assinaturaAuto()?.plano) || (casas ? lista.find(x => x.n >= (LIC.n || 1)) : lista.find(x => x.id === ui.plano)) || lista[0]).id;
  const venceu = LIC.ate < hoje();
  folha('Renovar sozinho no cartão', `<p class="calmo">${venceu ? 'A mensalidade deste painel venceu. A primeira cobrança é agora.' : `A mensalidade deste painel está paga até <b>${dataLonga(LIC.ate)}</b>. A primeira cobrança é nesse dia, quando o período acaba: você não paga nada agora.`} Depois, o Mercado Pago cobra no cartão a cada período e o painel renova sozinho.</p>
    <fieldset class="campo"><legend>Plano</legend><div class="opcs-col">${radios('plano', lista.map(pl => [pl.id, casas ? `<b>${pl.nome}</b> ${dinP(pl.valor)} por mês, ${pl.ate}` : `<b>${pl.nome}</b> ${dinP(pl.valor)}, ${pl.cobra}`]), sel, 'opc-linha')}</div></fieldset>
    ${casas ? '<p class="dica">Para ter mais casas no painel, use Mudar de plano em Ajustes: a troca vale assim que o cartão for cadastrado.</p>' : ''}
    ${infoServidor.teste ? '<p class="dica">Painel de teste: a assinatura cobra R$&nbsp;1,00 por mês, seja qual for o plano.</p>' : ''}
    <p class="dica">Você termina a assinatura na página do Mercado Pago e volta para cá. Cancela quando quiser, pelo app do Mercado Pago.</p>`,
  { botao: 'Continuar no Mercado Pago', attrs: 'data-form="assinar"', enviar: (fd, f) => { abrirAssinatura(String(fd.get('plano') || sel), f); return false; } });
}
/* voltou da página da assinatura: o Mercado Pago junta o número da assinatura ao endereço. Limpa o endereço e confere na hora. */
function lerAssinou() {
  const q = new URLSearchParams(location.search);
  if (!q.has('preapproval_id')) return false;
  q.delete('preapproval_id');
  const resto = q.toString();
  history.replaceState(null, '', location.pathname + (resto ? '?' + resto : '') + location.hash);
  if (assinaturaAuto()) { asg.vezes = 0; olharAssinatura({ forcar: true }); toast('Conferindo a assinatura…'); }
  return true;
}
/* o que está liberado e o que dá para fazer (mudar de plano, mais imóveis, renovar) */
function blocoLiberacao() {
  if (!infoServidor && liberado() && !asg.perguntou) { asg.perguntou = true; conferirServidor().then(() => { if (ui.aba === 'ajustes' && !dlg.open) render(); }); }
  const a = assinaturaAuto(), pl = a ? planoCasas(a.plano) : null;
  if (porCasas()) return `<p class="calmo">${pl ? `Plano <b>${pl.nome}</b> (${pl.ate}, ${dinP(pl.valor)} por mês).` : Number.isFinite(LIC.n) ? `Liberado para <b>${plurCasas(LIC.n)}</b>.` : 'Liberado, sem limite de casas.'} Você usa ${S.imoveis.length}.${LIC.ate ? ` ${a && a.estado === 'ativa' ? 'Pago' : 'Mensalidade paga'} até <b>${dataLonga(LIC.ate)}</b>.` : ''}</p>
    <div class="botoes"><button class="btn btn-sec" type="button" data-a="mais-imoveis">${ic('mais')}Mudar de plano</button></div>`;
  return `<p class="calmo">${Number.isFinite(LIC.n) ? `Liberado para <b>${plurImoveis(LIC.n)}</b>. Você usa ${S.imoveis.length}.` : 'Liberado, sem limite de imóveis.'}${LIC.ate ? ` Mensalidade paga até <b>${dataLonga(LIC.ate)}</b>.` : ''}</p>${Number.isFinite(LIC.n) || LIC.ate ? `<div class="botoes">${LIC.ate ? `<button class="btn btn-sec" type="button" data-a="renovar">${ic('atualizar')}Renovar a mensalidade</button>` : ''}${Number.isFinite(LIC.n) ? `<button class="btn btn-sec" type="button" data-a="mais-imoveis">${ic('mais')}Liberar mais imóveis</button>` : ''}</div>` : ''}`;
}
/* o pedaço de "Sua liberação" que fala da renovação sozinha */
function blocoAssinatura() {
  const a = assinaturaAuto(), oferece = !!infoServidor?.assinatura && !!LIC.ate;
  if (!infoServidor && liberado() && LIC.ate && !asg.perguntou) { asg.perguntou = true; conferirServidor().then(() => { if (ui.aba === 'ajustes' && !dlg.open) render(); }); }
  if (!a) return oferece ? `<p class="calmo assina-oferta">Prefere não ter que lembrar de renovar? Assine no cartão: o Mercado Pago cobra sozinho e o painel renova sem você fazer nada.</p><div class="botoes"><button class="btn btn-sec" type="button" data-a="assinar-abrir">${ic('cartao')}Renovar sozinho no cartão</button></div>` : '';
  const pl = PIX.planos.find(x => x.id === a.plano) || planoCasas(a.plano);
  if (a.estado === 'aberta') return `<p class="calmo assina-estado">Esperando você terminar a assinatura no Mercado Pago. Se já terminou, o painel confirma sozinho em instantes.</p><div class="botoes"><a class="btn btn-sec" href="${esc(a.url || '#')}" rel="noopener">Abrir a assinatura de novo</a><button class="btn-mini" type="button" data-a="assinar-largar">Mudar</button></div>`;
  if (a.estado === 'ativa') return `<p class="calmo assina-estado">${ic('atualizar')}<span>Renovação automática no cartão <b>ligada</b>${pl ? ` (${pl.fala})` : ''}.${a.proxima ? ` Próxima cobrança em <b>${dataBR(a.proxima)}</b>.` : ''}</span></p><p class="dica">Para cancelar, abra Assinaturas no app do Mercado Pago. O painel continua liberado até o fim do período já pago.</p>`;
  return `<p class="calmo assina-estado">A renovação automática parou: ${a.estado === 'pausada' ? 'o Mercado Pago pausou a assinatura (a cobrança no cartão não passou)' : 'a assinatura foi cancelada'}. Renove pelo botão acima, ou assine de novo.</p>${oferece ? `<div class="botoes"><button class="btn btn-sec" type="button" data-a="assinar-abrir">${ic('cartao')}Assinar de novo</button></div>` : ''}`;
}

/* o Pix direto, sem passar pela página de pagamento: QR (quando tem pronto), copia e cola e a chave */
function pgPixDireto(c) {
  const chave = `<span>${esc(PIX.chave)}</span><br><button class="btn-mini" type="button" data-a="lic-chave">${ic('copiar')}Copiar a chave</button>`;
  return `${QR_PIX.has(centavos(pixValor(c))) ? `<p class="pg-qr"><img class="trava-qr" src="${RAIZ_APP}qr/p${centavos(pixValor(c))}.svg" width="220" height="220" alt="QR Code do Pix de ${dinP(pixValor(c))}"></p>` : ''}
      <button class="btn btn-ouro largo" type="button" data-a="lic-pix" data-valor="${pixValor(c)}">${ic('copiar')}Copiar o Pix copia e cola</button>
      <p class="trava-chave">Ou faça o Pix de ${dinP(pixValor(c))} com a chave aleatória<br>${chave}</p>`;
}
/* O cartão, sem o servidor de pagamento: cada parte tem a sua página no Mercado Pago.
   A liberação (R$ 150 por imóvel) é um pagamento só; a mensalidade é uma assinatura, que o Mercado Pago cobra sozinho a cada período.
   No painel novo são os dois, nessa ordem; em "mais imóveis" só a liberação; na renovação só a assinatura. */
function pgCartao(c) {
  const passos = [];
  if (c.modo !== 'renovar') {
    const link = linkLiberacao(c.q);
    passos.push({ k: 'lib', t: `Liberação de ${plurImoveis(c.q)}${c.modo === 'mais' ? ' a mais' : ''}`, s: `${dinP(c.imoveis)}, uma vez só${link && c.q > 1 && typeof PIX.liberacaoCartao === 'string' ? `. Na página de pagamento, escolha a quantidade ${c.q}` : ''}`,
      b: link ? 'Pagar a liberação' : 'Pedir o link da liberação', href: link || whatsPix(msgCartao(c)), nota: link ? '' : 'O link de pagamento da liberação chega pelo WhatsApp.' });
  }
  const assina = c.modo === 'renovar' && S.assinatura ? PIX.planos.find(x => x.id === S.assinatura.plano) : null;
  if (assina) passos.push({ k: 'cod', t: 'Você já assina no cartão', s: `Assinatura do ${assina.fala}, feita em ${dataBR(S.assinatura.em)}. O Mercado Pago cobra sozinho: não precisa assinar de novo`,
    b: 'Pedir o código novo', href: whatsPix(`Olá! Minha assinatura do Chave no cartão foi cobrada: ${dinP(assina.valor)} para renovar por ${assina.vale}. Meu painel está liberado para ${plurImoveis(LIC.n)}, com a mensalidade paga até ${dataBR(LIC.ate)}. ${fimPedido()} Pode me mandar o código novo?`),
    nota: 'Cancelou a assinatura? <button class="link" type="button" data-a="lic-sem-assinatura">Assinar de novo</button>.' });
  else if (c.modo !== 'mais') passos.push({ k: 'ass', t: `Mensalidade, ${c.plano.fala}`, s: `${dinP(c.plano.valor)}, cobrados no cartão ${c.plano.cobra}`, b: 'Assinar a mensalidade', href: c.plano.cartao, nota: '' });
  return `<div class="pg-cartao-passos">
      <ol class="pg-passos${passos.length > 1 ? ' dois' : ''}">${passos.map((x, i) => `<li>
        <p class="pg-passo-t"><b>${x.t}</b> <span>${x.s}.</span></p>
        <a class="btn ${i === 0 ? 'btn-ouro' : 'btn-sec'} largo pg-cartao-btn" data-passo="${x.k}" href="${esc(x.href)}" target="_blank" rel="noopener" data-a="lic-link">${ic(x.k === 'cod' ? 'balao' : 'cartao')}${x.b}</a>
        ${x.nota ? `<p class="pg-nota pg-centro">${x.nota}</p>` : ''}</li>`).join('')}</ol>
      ${assina ? '' : `<p class="pg-nota">${passos.length > 1 ? 'São dois pagamentos, cada um na sua página do Mercado Pago.' : passos[0].k === 'lib' && !linkLiberacao(c.q) ? '' : 'O pagamento é feito na página do Mercado Pago.'} Depois de pagar, siga o passo 3.</p>`}
    </div>`;
}
const K_FORMA = PREFIXO + 'forma'; // a aba escolhida (Cartão ou Pix) fica lembrada neste aparelho
const formaPg = () => ((ui.pgForma || lsLer(K_FORMA)) === 'pix' ? 'pix' : 'cartao');
function pgAbas() {
  const f = formaPg();
  return `<div class="pg-abas" role="tablist" aria-label="Forma de pagamento">${[['cartao', 'Cartão', 'cartao'], ['pix', 'Pix', 'raio']].map(([k, rot, ico]) => `<button type="button" role="tab" class="pg-aba" id="pg-aba-${k}" aria-selected="${f === k}" aria-controls="pg-painel-${k}" data-a="pg-forma" data-forma="${k}" tabindex="${f === k ? 0 : -1}">${ic(ico)}${rot}</button>`).join('')}</div>`;
}
const pgPainelCartao = c => `<div class="pg-painel" role="tabpanel" id="pg-painel-cartao" aria-labelledby="pg-aba-cartao"${formaPg() === 'cartao' ? '' : ' hidden'}>${pgCartao(c)}</div>`;
const pgPainelPix = c => `<div class="pg-painel" role="tabpanel" id="pg-painel-pix" aria-labelledby="pg-aba-pix"${formaPg() === 'pix' ? '' : ' hidden'}>${pgPixDireto(c)}${c.modo === 'mais' ? '' : '<p class="pg-nota pg-centro">No Pix não há cobrança automática: você renova quando o período acabar.</p>'}</div>`;
function pgAuto(c) {
  const ped = pedidoPendente();
  if (ped && ped.casas) return `<div class="pg-pix pg-pendente">
      <p class="pg-conta-r" role="status">Falta cadastrar o cartão</p>
      <p class="pg-nota">Você escolheu o ${(planoCasas(ped.plano) || c.plano).fala}. Toque abaixo para continuar na página de assinatura do Mercado Pago.</p>
      <button class="btn btn-ouro largo" type="button" data-a="cartao-continuar">${ic('cartao')}Continuar</button>
      <button class="btn btn-sec largo" type="button" data-a="lic-desistir">Escolher outro plano</button></div>`;
  if (ped) return `<div class="pg-pix pg-pendente">
      <p class="pg-conta-r" role="status">${pg.recusado ? 'O pagamento não foi aprovado' : `Esperando o pagamento de ${dinP(ped.valor)}`}</p>
      <p class="pg-nota">${pg.recusado ? 'Abra o pagamento de novo para tentar com outro cartão ou por Pix.' : 'Assim que o Mercado Pago confirmar, o painel libera sozinho. No cartão costuma levar menos de um minuto.'}</p>
      <a class="btn btn-ouro largo" href="${esc(ped.url)}" data-a="lic-link">Abrir o pagamento de novo</a>
      <button class="btn btn-sec largo" type="button" data-a="lic-desistir">Mudar o pedido</button></div>`;
  return `<div class="pg-pix">
      <button class="btn btn-ouro largo pg-pagar" type="button" data-a="lic-pagar">${ic('cartao')}${c.casas ? (c.modo === 'mais' ? 'Mudar de plano' : c.valor === 0 ? 'Cadastrar o cartão e começar' : 'Cadastrar o cartão e pagar') : c.gratis && c.valor === 0 ? 'Cadastrar o cartão e liberar' : 'Pagar com cartão ou Pix'}</button>
      <p class="pg-nota pg-centro">${infoServidor?.teste ? `Painel de teste: ${c.casas ? 'a assinatura cobra R$&nbsp;1,00 por mês e libera por 1 dia' : 'a página de pagamento cobra R$&nbsp;1,00 e libera por 1 dia'}.` : c.casas ? 'Abre a página de assinatura do Mercado Pago. Cadastrou o cartão, o painel libera sozinho.' : 'Abre a página de pagamento do Mercado Pago. Pagou, o painel libera sozinho.'}</p>
      ${c.modo === 'renovar' && infoServidor?.assinatura ? `<button class="btn btn-sec largo pg-assinar" type="button" data-a="assinar-abrir">${ic('cartao')}Ou assine no cartão e renove sozinho</button>` : ''}
      <p class="dica erro" id="pg-erro" role="alert" hidden></p>
      <details class="pg-manual"><summary>Outras formas de pagar</summary>
        <div class="pg-pix">
          <p class="pg-nota">${c.casas ? 'Sem cartão? Pague 1 mês por Pix e mande o comprovante: a liberação chega pelo WhatsApp.' : 'Nestas formas, a liberação chega pelo WhatsApp, depois que o pagamento é conferido.'}</p>
          ${c.casas ? pgPixDireto(c) : pgAbas() + pgPainelCartao(c) + pgPainelPix(c)}
          <a class="btn btn-sec largo" href="${whatsPix(msgComprovante(c))}" target="_blank" rel="noopener" data-a="lic-link">${ic('balao')}Já paguei: mandar o comprovante</a>
        </div>
      </details></div>`;
}
/* as formas de pagamento do valor certo */
function pgPix(c) {
  if (pg.estado === 'esperando') return '<div class="pg-pix"><p class="pg-nota pg-centro pg-espera" role="status">Carregando as formas de pagamento…</p></div>';
  if (pg.estado === 'auto') return pgAuto(c);
  // manual: o cartão vem primeiro (é o que a maioria escolhe); o Pix está na outra aba, com o QR do valor inteiro
  if (c.casas) return `<div class="pg-pix"><p class="pg-nota">O servidor não respondeu. Pague 1 mês por Pix (${dinP(c.mensal)}) e mande o comprovante: a liberação chega pelo WhatsApp. Ou tente de novo em instantes.</p>${pgPixDireto(c)}</div>`;
  return `<div class="pg-pix">${pgAbas()}${pgPainelCartao(c)}${pgPainelPix(c)}</div>`;
}
const pgMeioA = c => c.casas ? `${pgCasas(c)}${pgTotal(c)}${pgAceite()}` : `${c.modo === 'renovar' ? '' : pgConta(c)}${c.modo === 'mais' ? '' : (c.gratis ? '' : pgPlanos(c)) + pgTotal(c)}${pgAceite()}`;
const pgMeioB = c => pgPix(c);
const pgTituloA = modo => (porCasas() ? (modo === 'mais' ? 'Escolha o plano novo' : 'Escolha o plano') : modo === 'renovar' ? 'Escolha o plano' : modo === 'mais' ? 'Liberar mais imóveis' : 'O que você vai liberar');
/* depois de pagar: no caminho manual, o comprovante vai pelo WhatsApp e o código volta por lá; no automático, só quem já tem um código precisa disto */
function pgDepois(c, emFolha, aberto) {
  return `<details class="pg-sec pg-depois"${aberto ? ' open' : ''}>
      <summary class="pg-h"><span class="pg-n">3</span><span class="so-manual">Depois de pagar</span><span class="so-auto">Já tenho um código de liberação</span></summary>
      <div class="pg-depois-corpo">
        <div class="pg-depois-manual">
          <p class="pg-nota">Mande o comprovante pelo WhatsApp, com o número do seu painel. O código de liberação chega por lá.</p>
          <div class="trava-num"><span>Número do seu painel</span><b>${fmtPid(S.pid)}</b></div>
          <a class="btn btn-sec largo pg-comprovante" href="${whatsPix(msgComprovante(c))}" target="_blank" rel="noopener" data-a="lic-link">${ic('balao')}Já paguei: mandar o comprovante</a>
        </div>
        ${emFolha ? '<div class="trava-form">' : '<form class="trava-form" data-form="liberar" novalidate>'}
          <label class="campo"><span>Recebeu o código de liberação?</span><textarea name="codigo" rows="3" class="codigo-in" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Cole aqui o código ou a mensagem inteira"></textarea></label>
          <p class="dica erro" id="trava-erro" role="alert" hidden></p>
          <button class="btn largo" type="submit">${ic('cadeado')}Liberar</button>
        ${emFolha ? '</div>' : '</form>'}
      </div>
    </details>`;
}
/* No computador, a trava tem duas colunas: à esquerda o cabeçalho e o que liberar; à direita como pagar e o que fazer depois. */
function corpoPagar(modo, emFolha = false, cabecalho = '') {
  const c = contaPagar(modo);
  verPagamento();
  return `<div class="pg-corpo${aceitou() ? ' aceito' : ''}${pg.estado === 'auto' ? ' auto' : ''}" data-modo="${modo}">
    <div class="pg-col pg-col-a">${cabecalho}
      <section class="pg-sec pg-sec-a"><h3 class="pg-h"><span class="pg-n">1</span>${pgTituloA(modo)}</h3><div class="pg-meio pg-meio-a">${pgMeioA(c)}</div></section>
    </div>
    <div class="pg-col pg-col-b">
      <section class="pg-sec pg-sec-b"><h3 class="pg-h"><span class="pg-n">2</span>Como pagar</h3><div class="pg-meio pg-meio-b">${pgMeioB(c)}</div></section>
      ${pgDepois(c, emFolha, pg.estado !== 'auto')}
    </div>
  </div>`;
}
/* mudou a quantidade, o plano ou a forma de pagar: troca só a conta e o pagamento. O que a pessoa já colou no campo do código fica. */
function repintarPagar(raiz, foco, { estado = false } = {}) {
  const c = contaPagar(raiz.dataset.modo), aberto = !!raiz.querySelector('.pg-manual[open]');
  raiz.classList.toggle('auto', pg.estado === 'auto');
  raiz.querySelector('.pg-meio-a').innerHTML = pgMeioA(c);
  raiz.querySelector('.pg-meio-b').innerHTML = pgMeioB(c);
  if (aberto) raiz.querySelector('.pg-manual')?.setAttribute('open', ''); // quem abriu as outras formas continua com elas abertas ao mudar a conta
  if (estado) { // o servidor respondeu: o topo também muda (planos por casas, promoção, modelo antigo)
    const [titulo, preco, sub] = topoTrava(raiz.dataset.modo), cab = raiz.querySelector('.pg-cab');
    if (cab) { const h = cab.querySelector('#trava-t'); if (h) h.textContent = titulo; cab.querySelector('.pg-preco')?.insertAdjacentHTML('afterend', preco); cab.querySelector('.pg-preco')?.remove(); const se = cab.querySelector('.pg-sub'); if (se) se.innerHTML = sub; }
  }
  const dep = raiz.querySelector('.pg-depois');
  if (estado && dep) dep.open = pg.estado !== 'auto'; // o servidor respondeu: no automático isto fica recolhido, no manual aberto
  const comp = raiz.querySelector('.pg-comprovante'); if (comp) comp.href = whatsPix(msgComprovante(c));
  if (foco) (raiz.querySelector(`[data-foco="${foco}"]:not(:disabled)`) || raiz.querySelector('.mexe button:not(:disabled)'))?.focus({ preventScroll: true });
  if (foco) raiz.querySelector('.trava-valor b')?.classList.add('pula');
}
const precoPagar = (valor, rot, mais = '') => `<p class="pg-preco"><b>R$&nbsp;${valor}</b> <span>${rot}</span>${mais ? `<i>${mais}</i>` : ''}</p>`;
const modoTrava = () => (!liberado() ? 'novo' : vencida() ? 'renovar' : 'mais');
const topoTrava = modo => {
  if (porCasas()) {
    const c = contaPagar(modo), pl = c.plano, dias = diasGratis();
    return {
      novo: ['Comece a usar o Chave', dias > 0 ? precoPagar('0', 'hoje', `${dias} dias grátis, depois a mensalidade do plano`) : precoPagar(numP(pl.valor), 'por mês', 'cobrado no cartão'),
        `${dias > 0 ? `Escolha o plano pelo número de casas e cadastre o cartão: você usa o painel inteiro por ${dias} dias sem pagar nada, e a primeira cobrança é só em ${dataBR(addDias(hoje(), dias))}. Cancele antes e nada é cobrado.` : 'Escolha o plano pelo número de casas e cadastre o cartão. A cobrança é feita agora e o painel abre em seguida.'} Todo plano tem a gestão do Airbnb e do Booking, a Assistente com IA e a Escola Chave de brinde${dias > 0 ? ', já nos dias grátis' : ''}. O modelo 3D de cada casa do plano libera com a 1ª mensalidade.`],
      renovar: ['Renove o seu painel', precoPagar(numP(pl.valor), 'por mês'), `A mensalidade venceu${LIC.ate ? ` em ${dataLonga(LIC.ate)}` : ''}. Escolha o plano e cadastre o cartão: a cobrança é agora e o painel abre em seguida. Os seus dados continuam guardados neste aparelho.`],
      mais: ['Mude de plano', precoPagar(numP(pl.valor), 'por mês', 'no plano novo'), `O seu plano cobre ${plurCasas(LIC.n)} e o painel tem ${S.imoveis.length}. Escolha um plano maior: a mensalidade nova vale a partir de ${dataBR(c.inicio)}.`],
    }[modo];
  }
  const mensal = numP(PIX.planos[0].valor);
  return {
    novo: ['Libere o seu painel', infoServidor?.gratis ? precoPagar('0', 'no 1º imóvel', `+ R$&nbsp;${numP(PIX.promo.extra)} por imóvel a mais`) : precoPagar(PIX.preco, 'por imóvel', `+ R$&nbsp;${mensal} por mês`), `${infoServidor?.gratis ? `Promoção até ${dataBR(PIX.promo.fim)}: o primeiro imóvel é grátis e cada imóvel a mais custa R$&nbsp;${numP(PIX.promo.extra)}. Você cadastra o cartão agora, e a mensalidade de R$&nbsp;${mensal} só é cobrada a partir de ${dataBR(addDias(PIX.promo.fim, 1))}.` : 'Uma vez por imóvel, mais uma mensalidade pelo painel inteiro.'} Calendário, financeiro, tarefas e mensagens estão incluídos.${S.imoveis.length > 1 ? ` Este painel já tem ${S.imoveis.length} imóveis.` : ''}`],
    renovar: ['Renove o seu painel', precoPagar(mensal, 'por mês'), `Você não renovou a mensalidade deste mês: ela venceu em ${LIC.ate ? dataLonga(LIC.ate) : ''}. Os seus dados continuam guardados neste aparelho.`],
    mais: ['Libere mais imóveis', precoPagar(PIX.preco, 'por imóvel a mais'), `A liberação deste painel cobre ${plurImoveis(LIC.n)} e ele tem ${S.imoveis.length}. Você paga só a diferença.`],
  }[modo];
};
/* o código já existe no servidor, mas só sai com o cartão cadastrado: esta tela é o último passo (mês grátis, planos por casas, troca de plano) */
function viewCartaoGratis() {
  const { ate, plano, modo, casas } = pg.cartao, pl = casas ? planoCasas(plano) || casasMinimo() : PIX.planos[0], agora = !ate || ate <= hoje();
  const titulo = modo === 'plano' ? 'Último passo: o cartão do plano novo' : 'Último passo: o cartão';
  const sub = !casas ? 'Falta só o cartão para abrir o painel com a promoção. Ele fica guardado no Mercado Pago, que cobra a mensalidade quando a promoção acabar.'
    : modo === 'plano' ? `Para o painel passar para o ${pl.fala}, cadastre o cartão da mensalidade nova. ${agora ? 'A cobrança é agora.' : `Até ${dataBR(ate)} vale o plano atual, já pago, e a assinatura antiga é cancelada sozinha.`}`
    : `Falta só o cartão para abrir o painel. ${agora ? 'A primeira cobrança é agora.' : `Nada é cobrado agora: a primeira cobrança é em ${dataBR(ate)}.`}`;
  const linhas = agora ? `<div><dt>Hoje<small>${pl.fala}, 1 mês</small></dt><dd>${dinP(pl.valor)}</dd></div><div><dt>Depois<small>todo mês, no mesmo valor</small></dt><dd>${dinP(pl.valor)}</dd></div>`
    : `<div><dt>Hoje<small>nada é cobrado agora</small></dt><dd>R$&nbsp;0</dd></div><div><dt>Primeira cobrança<small>no dia ${dataBR(ate)}, depois todo mês</small></dt><dd>${dinP(pl.valor)}</dd></div>`;
  return `<div class="trava-caixa pg">
    <div class="pg-cab"><div class="pg-topo"><svg class="bv-marca" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7.2" class="marca-bg"/><g transform="translate(4.125 3.94) scale(.04637)"><path class="marca-casa" d="M96 232 256 96l160 136v168a26 26 0 0 1-26 26H122a26 26 0 0 1-26-26Z"/><g class="marca-fura"><circle cx="256" cy="232" r="40"/><path d="M256 272v120M256 332h40M256 384h32"/></g></g></svg><h2 id="trava-t">${titulo}</h2></div>
      <p class="pg-sub">${sub}</p></div>
    <section class="pg-sec"><h3 class="pg-h"><span class="pg-n">✓</span>Como funciona</h3>
      <dl class="pg-recibo">${linhas}</dl>
      <p class="pg-nota">${agora ? 'Você cancela quando quiser, pelo app do Mercado Pago, e o painel segue até o fim do mês pago.' : 'Você cancela quando quiser, pelo app do Mercado Pago. Cancelando antes da primeira cobrança, nada é cobrado.'} Você termina o cadastro na página do Mercado Pago e volta para cá, e o painel abre sozinho.</p>
      <button class="btn btn-ouro largo pg-pagar" type="button" data-a="cartao-gratis">${ic('cartao')}Cadastrar o cartão</button>
      <p class="pg-nota" id="pg-erro" role="alert" hidden></p></section>
    <p class="pg-nota pg-centro"><button class="btn-mini" type="button" data-a="lic-desistir">${ic('esq')}Escolher outro plano</button></p>
    <p class="pg-nota">Algum problema? <a class="link" href="${whatsPix('Olá! Estou cadastrando o cartão do Chave e preciso de ajuda. O número do meu painel é ' + fmtPid(S.pid) + '.')}" target="_blank" rel="noopener">Chame no WhatsApp</a>.</p>
  </div>`;
}
function viewTrava() {
  if (pg.cartao) return viewCartaoGratis();
  const modo = modoTrava(), topo = topoTrava(modo);
  const cab = `<div class="pg-cab">
    <div class="pg-topo"><svg class="bv-marca" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7.2" class="marca-bg"/><g transform="translate(4.125 3.94) scale(.04637)"><path class="marca-casa" d="M96 232 256 96l160 136v168a26 26 0 0 1-26 26H122a26 26 0 0 1-26-26Z"/><g class="marca-fura"><circle cx="256" cy="232" r="40"/><path d="M256 272v120M256 332h40M256 384h32"/></g></g></svg><h2 class="pg-olho" id="trava-t" tabindex="-1">${topo[0]}</h2></div>
    ${topo[1]}
    <p class="pg-sub">${topo[2]}</p>
    </div>`;
  return `<div class="trava-caixa pg">
    ${corpoPagar(modo, false, cab)}
    <div class="trava-pe">${S.imoveis.length ? `<button class="btn-mini" type="button" data-a="backup">${ic('baixar')}Baixar backup</button>` : ''}<button class="btn-mini" type="button" data-a="carregar-exemplo">Voltar ao exemplo</button>${nuvem?.email ? `<button class="btn-mini" type="button" data-a="sair-conta">${ic('sai')}Sair da conta</button>` : ''}</div>
  </div>`;
}
/* chamada quando alguém tenta passar do limite: mostra o preço do que falta */
const abrirMais = () => { ui.qtd = 1; folhaMais(); };
function folhaMais() {
  if (porCasas()) {
    const c = contaPagar('mais');
    return folha('Mude de plano', `<div class="pg pg-cartao">
      ${precoPagar(numP(c.plano.valor), 'por mês', 'no plano novo')}
      <p class="pg-sub">O seu plano cobre ${plurCasas(LIC.n)} e o painel ${S.imoveis.length > LIC.n ? 'já tem' : 'tem'} ${S.imoveis.length}. Escolha o plano novo e cadastre o cartão: a mensalidade nova vale a partir de ${dataBR(c.inicio)}, e a assinatura antiga é cancelada sozinha.</p>
      ${corpoPagar('mais', true)}
    </div>`, { attrs: 'data-form="liberar"', refazer: folhaMais, rodape: `<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="fechar">Agora não</button></footer>` });
  }
  folha('Libere mais imóveis', `<div class="pg pg-cartao">
      ${precoPagar(PIX.preco, 'por imóvel a mais')}
      <p class="pg-sub">O seu painel está liberado para ${plurImoveis(LIC.n)}, e você já usa ${S.imoveis.length}. Você paga só a diferença. A mensalidade não muda.</p>
      ${corpoPagar('mais', true)}
    </div>`, { attrs: 'data-form="liberar"', refazer: folhaMais, rodape: `<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="fechar">Agora não</button></footer>` });
}
/* renovar antes de vencer (pelo aviso do Início ou pelos Ajustes): o período novo começa quando o atual termina */
function folhaRenovar() {
  folha('Renovar a mensalidade', `<div class="pg pg-cartao">
      ${precoPagar(numP((PIX.casas.find(x => x.n >= (LIC.n || 1)) || PIX.casas[0]).valor), 'por mês')}
      <p class="pg-sub">A mensalidade deste painel está paga até ${dataLonga(LIC.ate)}. Renovando agora, o período novo começa quando este terminar.</p>
      ${corpoPagar('renovar', true)}
    </div>`, { attrs: 'data-form="liberar"', refazer: folhaRenovar, rodape: `<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="fechar">Agora não</button></footer>` });
}
function mostrarTrava(on) {
  let el = $('#trava');
  for (const x of $$('.app > *')) x.inert = on;
  document.body.classList.toggle('travado', on);
  if (!on) { el?.remove(); return; }
  const marca = `${S.pid}|${modoTrava()}|${LIC.ate}|${pg.cartao ? 'cartao' : ''}`;
  if (el && el.dataset.pid === marca) return; // já está na tela: não apaga o que a pessoa está colando
  const novo = !el;
  if (novo) {
    el = document.createElement('div');
    el.id = 'trava'; el.className = 'trava';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'trava-t');
    document.body.appendChild(el);
  }
  el.dataset.pid = marca;
  el.innerHTML = viewTrava();
  if (novo && !dlg.open) $('#trava-t').focus();
}

function render() {
  if (SINC_ESCOLA) return; // o painel escondido da escola não desenha nada
  const v = areaV();
  $$('[data-a="ir"][data-nav]').forEach(a => a.setAttribute('aria-current', a.dataset.aba === ui.aba ? 'page' : 'false'));
  $$('[data-a="area"]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.area === 'v') === v)));
  document.body.classList.toggle('area-v', v);
  document.body.classList.toggle('sem-vendas', !vendasLigada());
  $$('.marca[data-a="ir"]').forEach(a => { a.dataset.aba = v ? 'v-inicio' : 'inicio'; a.setAttribute('href', v ? '#v-inicio' : '#inicio'); });
  $$('.nav-as').forEach(a => { a.hidden = false; }); // a página guardada de antes ainda traz a aba escondida
  $$('[data-escola]').forEach(a => { if (a.getAttribute('href') !== linkEscola()) a.setAttribute('href', linkEscola()); });
  { const rot = { calendario: 'Agenda', financeiro: 'Dinheiro' }; $$('[data-nav]').forEach(a => { const n = rot[a.dataset.aba]; const s = n && a.querySelector('span'); if (s && s.textContent !== n) s.textContent = n; }); } // nomes curtos, para as 7 abas caberem no celular
  document.body.classList.toggle('as-tela', ui.aba === 'assistente' && !S.boasVindas && !precisaConta() && !travado());
  const inicial = S.perfil.nome.trim().charAt(0).toUpperCase();
  $('#avatar').innerHTML = inicial ? `<span>${esc(inicial)}</span>` : ic('ajustes');
  document.body.classList.toggle('modo-bv', !!S.boasVindas || precisaConta());
  if (!pronto) return;
  aplicarTema();
  const fab = $('#fab');
  if (S.boasVindas) { mostrarTrava(false); $('#v').innerHTML = avisoArmazenamento() + bannerTeste() + viewBoasVindas(); fab.hidden = true; return; }
  if (precisaConta()) { mostrarTrava(false); $('#v').innerHTML = avisoArmazenamento() + bannerTeste() + viewPrecisaConta(); fab.hidden = true; return; }
  if (!S.exemplo && LIC.k !== chaveLic()) { conferirLicenca().then(() => render()); return; } // confere em milissegundos e volta
  contarTela(ui.aba);
  const devolver = guardarRascunho($('#v'), '[data-rascunho]');
  $('#v').innerHTML = (ui.aba === 'assistente' ? '' : avisoArmazenamento() + bannerTeste() + (S.exemplo ? bannerExemplo() : '')) + VIEWS[ui.aba]();
  devolver();
  const f = ui.aba.startsWith('v-') ? CV.fabDe(ui.aba) : FAB[ui.aba];
  fab.hidden = !f || (!ui.aba.startsWith('v-') && !S.imoveis.length);
  if (f) { fab.setAttribute('aria-label', f[0]); $('#fab-txt').textContent = f[0]; fab.dataset.acao = f[1]; }
  if (ui.aba === 'calendario') ajustarCalendario();
  if (ui.aba === 'assistente') asLigar();
  mostrarTrava(travado());
}
function irPara(aba, extra = {}) {
  if (aba === 'vendas') { ligarVendas(); aba = 'v-inicio'; }
  if (!ABAS.includes(aba) || (aba.startsWith('v-') && !vendasLigada())) aba = 'inicio';
  const mudou = ui.aba !== aba;
  if (aba === 'ajustes') ui.areaAjustes = extra.areaAjustes || (ui.aba === 'ajustes' ? ui.areaAjustes : areaV() ? 'v' : '');
  ui.aba = aba;
  if (aba === 'v-casas') ui.vCasa = null; // tocar na aba volta para a lista; para abrir uma casa, vem no "extra"
  if (aba === 'v-leiloes') ui.vLote = null;
  Object.assign(ui, extra);
  lsGravar(K_AREA, areaV() ? 'v' : '');
  if (mudou) { ui.busca = ''; ui.calScroll = null; }
  if (location.hash.slice(1) !== aba) history.replaceState(null, '', '#' + aba);
  render();
  if (mudou) { window.scrollTo(0, 0); $('#v h1')?.focus({ preventScroll: true }); }
}

/* ---------- folhas (diálogos) ---------- */
const dlg = $('#folha');
let aoEnviar = null, confirmarFn = null, folhaAtual = null, voltar = null;
function folha(titulo, corpo, { enviar, rodape, cls = '', botao = 'Salvar', attrs = '', refazer = null } = {}) {
  folhaAtual = refazer; voltar = null;
  const molde = document.createElement('template');
  molde.innerHTML = `<form class="folha ${cls}" id="folha-form" novalidate autocomplete="off" ${attrs}>
    <header class="folha-topo"><h2 id="folha-t">${titulo}</h2><button type="button" class="ic-btn" data-a="fechar" aria-label="Fechar">${ic('x')}</button></header>
    <div class="folha-corpo">${corpo}<p class="folha-erro" role="alert" hidden></p></div>
    ${rodape ?? (enviar ? `<footer class="folha-pe"><button class="btn largo" type="submit">${botao}</button></footer>` : '')}
  </form>`;
  const velho = $('#folha-form', dlg);
  if (velho) velho.replaceWith(molde.content); else dlg.prepend(molde.content);
  dlg.setAttribute('aria-labelledby', 'folha-t');
  aoEnviar = enviar || null;
  if (!dlg.open) { dlg.showModal(); document.documentElement.classList.add('folha-aberta'); }
  acomodarToast();
  // o foco vai para o primeiro campo, a não ser que a pessoa já esteja digitando em outro campo desta folha (num aparelho lento, o foco chegaria atrasado e levaria o texto para o campo errado)
  const foco = $('[autofocus]', dlg);
  if (foco) setTimeout(() => { const a = document.activeElement; if (a && a !== foco && a.form && a.form === foco.form && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; foco.focus(); }, 30);
}
function fechar() { if (dlg.open) dlg.close(); aoEnviar = null; folhaAtual = null; voltar = null; acomodarToast(); }
/* Com uma folha aberta, o resto da página fica travado: o aviso precisa estar dentro dela para o "Desfazer" funcionar. */
function acomodarToast() {
  const el = $('#toast'), casa = dlg.open ? dlg : document.body;
  if (!el || el.parentNode === casa) return;
  const visivel = !el.hidden;
  casa.appendChild(el);
  if (visivel && el.showPopover) { try { el.showPopover(); } catch (e) { /* sem popover */ } }
}
/* Abre uma folha por cima de outra e, depois de salvar, volta para a primeira. */
function abrirDentro(fn) { const volta = dlg.open ? folhaAtual : null; fn(); voltar = volta; }
function erro(msg) { const e = $('.folha-erro', dlg); if (!e) return; e.textContent = msg; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); }
/* A tela se redesenha sozinha (um calendário que chegou, outro aparelho que sincronizou, um link que foi publicado) e isso pode
   acontecer com a pessoa no meio de um campo. Guarda o que ela já mexeu e ainda não salvou, com o cursor, e devolve depois do desenho. */
function guardarRascunho(raiz, campos) {
  const marca = c => /^(checkbox|radio)$/.test(c.type);
  const lista = () => {
    const vez = {};
    return $$(campos, raiz).filter(c => (c.name || c.id) && !/^(file|hidden|submit|button)$/.test(c.type)).map(c => {
      const k = (c.name || c.id) + (marca(c) ? '=' + c.value : '');
      vez[k] = (vez[k] ?? -1) + 1;
      return [k + '#' + vez[k], c];
    });
  };
  const mexido = c => (marca(c) ? c.checked !== c.defaultChecked : c.tagName === 'SELECT' ? c.value !== ([...c.options].find(o => o.defaultSelected) || c.options[0])?.value : c.value !== c.defaultValue);
  const antes = lista(), valores = antes.filter(([, c]) => mexido(c)).map(([k, c]) => [k, c.value, c.checked]);
  const noCampo = antes.find(([, c]) => c === document.activeElement), cursor = noCampo ? [noCampo[0], noCampo[1].selectionStart, noCampo[1].selectionEnd] : null;
  return () => {
    if (!valores.length && !cursor) return;
    const novos = new Map(lista());
    for (const [k, v, marcado] of valores) { const c = novos.get(k); if (!c) continue; if (marca(c)) c.checked = marcado; else c.value = v; }
    const c = cursor && novos.get(cursor[0]);
    if (!c || c === document.activeElement) return;
    c.focus({ preventScroll: true });
    if (cursor[1] != null) { try { c.setSelectionRange(cursor[1], cursor[2]); } catch (e) { /* campo sem cursor de texto */ } }
  };
}
/* Reabre a folha que está na tela com os dados novos, sem perder a posição da rolagem nem o que já foi digitado. */
function refazerFolha() {
  if (!folhaAtual || !dlg.open) return;
  const y = $('.folha-corpo', dlg)?.scrollTop || 0, abertos = $$('details[open]', dlg).map(d => d.dataset.k), devolver = guardarRascunho(dlg, 'input,textarea,select');
  folhaAtual();
  devolver();
  for (const d of $$('details', dlg)) if (abertos.includes(d.dataset.k)) d.open = true;
  const corpo = $('.folha-corpo', dlg); if (corpo) corpo.scrollTop = y;
}
dlg.addEventListener('click', e => { if (e.target === dlg) fechar(); });
// o navegador avisa o fechamento um instante depois: se outra folha já abriu nesse meio-tempo (fechar e abrir em seguida, como
// entrar e logo as boas-vindas), o aviso atrasado não pode desligar o botão da folha nova
let renderAoFechar = false; // algo que aparece no Início mudou dentro de uma folha: redesenha quando ela fechar
dlg.addEventListener('close', () => { if (dlg.open) return; document.documentElement.classList.remove('folha-aberta'); aoEnviar = null; folhaAtual = null; voltar = null; acomodarToast(); if (renderAoFechar) { renderAoFechar = false; render(); } });
/* No iPhone, "overflow: hidden" não segura a rolagem por toque: o dedo só pode rolar o miolo da folha, e só até onde ele tem conteúdo.
   Fora do miolo (ou quando ele não tem o que rolar), o arrasto é cancelado, senão a página de trás e a barra do Safari se mexem junto. */
let toqueX = 0, toqueY = 0;
dlg.addEventListener('touchstart', e => { toqueX = e.touches[0]?.clientX ?? 0; toqueY = e.touches[0]?.clientY ?? 0; }, { passive: true });
dlg.addEventListener('touchmove', e => {
  if (e.touches.length > 1) return; // pinça para dar zoom
  const dx = (e.touches[0]?.clientX ?? 0) - toqueX, dy = (e.touches[0]?.clientY ?? 0) - toqueY;
  if (!dx && !dy) return;
  // procura, do ponto tocado para cima, algo que ainda possa rolar no sentido do dedo (o miolo da folha, uma caixa de texto…)
  for (let el = e.target; el && el !== dlg; el = el.parentElement) {
    if (el.nodeType !== 1 || el.tagName === 'SELECT') continue;
    const cs = getComputedStyle(el);
    if (/auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && ((dy > 0 && el.scrollTop > 0) || (dy < 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1))) return;
    if (/auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && Math.abs(dx) > Math.abs(dy) && ((dx > 0 && el.scrollLeft > 0) || (dx < 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1))) return;
  }
  e.preventDefault();
}, { passive: false });
dlg.addEventListener('submit', e => {
  e.preventDefault();
  if (!aoEnviar) return;
  const f = e.target, volta = voltar, ok = aoEnviar(new FormData(f), f);
  if (ok === false) return;
  fechar();
  if (volta) volta();
});
function confirmar(titulo, texto, botao, fn, cls = 'btn-perigo') {
  folha(titulo, `<p class="calmo">${texto}</p>`, {
    rodape: `<footer class="folha-pe duplo"><button class="btn btn-sec" type="button" data-a="fechar">Voltar</button><button class="btn ${cls}" type="button" data-a="confirmar-ok">${botao}</button></footer>`,
  });
  confirmarFn = fn;
}
const radios = (nome, opcoes, atual, cls = '') => opcoes.map(([v, rot]) => `<label class="opc ${cls}"><input type="radio" name="${nome}" value="${v}" ${String(v) === String(atual) ? 'checked' : ''}><span>${rot}</span></label>`).join('');
const campo = (rot, html, dica = '') => `<label class="campo"><span>${rot}</span>${html}${dica ? `<small>${dica}</small>` : ''}</label>`;
/* os canais como cartões: a cor do canal (a mesma do calendário), o nome e uma linha explicando; o escolhido ganha a borda e o fundo na cor */
const chipsCanal = (atual, chaves = Object.keys(CANAIS)) => `<div class="chips canais">${chaves.map(k => `<label class="opc chip chip-canal" data-canal="${k}"><input type="radio" name="canal" value="${k}" ${k === atual ? 'checked' : ''}><span><i class="canal-marca"></i><b>${CANAIS[k].nome}</b><small>${CANAIS[k].desc}</small>${ic('check', 'canal-ok')}</span></label>`).join('')}</div>`;
const opcoesImoveis = (sel, vazioRot) => (vazioRot ? `<option value="">${vazioRot}</option>` : '') + S.imoveis.map(i => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.nome)}</option>`).join('');
const pe = (id, acaoExcluir, rotExcluir = 'Excluir') => `<footer class="folha-pe ${id ? 'duplo' : ''}">${id ? `<button class="btn btn-sec perigo" type="button" data-a="${acaoExcluir}" data-id="${id}">${ic('lixo')}${rotExcluir}</button>` : ''}<button class="btn ${id ? '' : 'largo'}" type="submit">Salvar</button></footer>`;
const inputValor = (nome, v, extra = '') => `<input name="${nome}" inputmode="decimal" placeholder="0,00" value="${numCampo(v)}" ${extra}>`;

/* ---------- imóvel ---------- */
/* o link da faxineira: só existe se o dono pedir, e pode ser trocado (o antigo para de abrir) ou desligado */
function blocoLinkF(im) {
  if (!im || S.exemplo) return '';
  const cab = '<p class="rot">Link da faxineira</p>';
  if (MODO_TESTE) return `<div class="link-publico" id="linkf-bloco" data-id="${im.id}">${cab}<p class="dica">Na versão de teste não tem link da faxineira. Quem assina o Chave cria um link para quem limpa a casa: ela vê as saídas das próximas 2 semanas e marca "feita" com fotos.</p></div>`;
  if (!temPublicos() && im.linkF && nuvem?.pausa) return `<div class="link-publico" id="linkf-bloco" data-id="${im.id}">${cab}<code>${esc(urlPublica('f', im.linkF))}</code><p class="dica">Entre de novo na conta para trocar ou desligar este link.</p></div>`;
  if (!temPublicos()) return `<div class="link-publico" id="linkf-bloco" data-id="${im.id}">${cab}<p class="dica">Com a sua conta ligada, você pode criar um link para quem limpa a casa: ela vê as saídas das próximas 2 semanas e marca "feita" com fotos.</p></div>`;
  if (!im.linkF) return `<div class="link-publico" id="linkf-bloco" data-id="${im.id}">${cab}<p class="calmo">Um link para quem limpa a casa: ela vê as saídas das próximas 2 semanas, o endereço e o seu WhatsApp, e marca "feita" com fotos. Você vê tudo aqui no painel.</p><div class="botoes"><button class="btn-mini" type="button" data-a="linkf-criar" data-id="${im.id}">${ic('mais')}Criar o link da faxineira</button></div></div>`;
  const url = urlPublica('f', im.linkF);
  return `<div class="link-publico" id="linkf-bloco" data-id="${im.id}">${cab}<p class="calmo">Mande uma vez para quem limpa a casa. Nele aparecem as saídas das próximas 2 semanas, e ela marca "feita" e manda fotos: você vê aqui no painel.</p><code>${esc(url)}</code>
    <div class="botoes"><button class="btn-mini" type="button" data-a="copiar-link" data-link="${esc(url)}">${ic('copiar')}Copiar o link</button><a class="btn-mini" href="${esc(linkWhats('', msgFaxineira(im)))}" target="_blank" rel="noopener" data-a="lic-link-livre">${ic('balao')}Mandar no WhatsApp</a></div>
    ${naoPublicado(im.linkF) ? `<p class="erro-linha">${ic('alerta')}<span>O link ainda não foi publicado: ${esc(pubErro)}</span></p>` : ''}
    <p class="dica">Trocou de faxineira ou o link foi parar onde não devia? <button type="button" class="link" data-a="linkf-trocar" data-id="${im.id}">Trocar o link</button> (o antigo para de abrir; as fotos que já chegaram ficam) ou <button type="button" class="link" data-a="linkf-desligar" data-id="${im.id}">desligar o link</button>.</p></div>`;
}
function formImovel(id) {
  if (!id && !podeNovoImovel()) { abrirMais(); return; } // a liberação cobre um número de imóveis: para ter mais, paga a diferença
  const im = id ? imovelPor(id) : null, v = im || { nome: '', cidade: '', endereco: '', capacidade: '', diaria: 0, limpeza: 0, entradaHora: '15:00', saidaHora: '11:00', site: '', regras: '', wifi: '', wifiSenha: '' };
  const linkF = blocoLinkF(im);
  folha(im ? 'Editar imóvel' : 'Novo imóvel', `
    ${VISUAL ? campoFoto(im, (im ? Math.max(0, S.imoveis.indexOf(im)) : S.imoveis.length) % 3 + 1) : ''}
    ${campo('Nome do imóvel', `<input name="nome" maxlength="60" required placeholder="Ex.: Casa da Praia" value="${esc(v.nome)}" ${im ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Cidade', `<input name="cidade" maxlength="60" placeholder="Ex.: Ubatuba, SP" value="${esc(v.cidade)}">`)}${campo('Cabem até', `<input name="capacidade" type="number" inputmode="numeric" min="1" max="99" placeholder="pessoas" value="${esc(v.capacidade)}">`)}</div>
    ${campo('Endereço', `<input name="endereco" maxlength="120" placeholder="Vai na mensagem de chegada" value="${esc(v.endereco)}">`)}
    <div class="linha2">${campo('Diária padrão (R$)', inputValor('diaria', v.diaria))}${campo('Taxa de limpeza (R$)', inputValor('limpeza', v.limpeza), 'cobrada do hóspede')}</div>
    <div class="linha2">${campo('Entrada a partir de', `<input name="entradaHora" type="time" value="${esc(v.entradaHora)}">`)}${campo('Saída até', `<input name="saidaHora" type="time" value="${esc(v.saidaHora)}">`)}</div>
    ${campo('Link do site do imóvel', `<input name="site" type="url" inputmode="url" maxlength="200" placeholder="https://" value="${esc(v.site)}">`)}
    <details class="como" data-k="casa-hospede"><summary>Para a página do hóspede: Wi-Fi e regras da casa</summary>
      <div class="linha2" style="margin-top:10px">${campo('Rede Wi-Fi', `<input name="wifi" maxlength="60" value="${esc(v.wifi || '')}" autocomplete="off">`)}${campo('Senha do Wi-Fi', `<input name="wifiSenha" maxlength="60" value="${esc(v.wifiSenha || '')}" autocomplete="off">`)}</div>
      ${campo('Regras da casa', `<textarea name="regras" rows="4" maxlength="1500" placeholder="Ex.: sem festas; silêncio depois das 22h; lixo na lixeira da rua; não fumar dentro de casa">${esc(v.regras || '')}</textarea>`, 'aparecem no link que você manda ao hóspede, junto com o endereço')}
    </details>
    ${linkF}`,
  { rodape: pe(id, 'excluir-imovel'), enviar: fd => {
    const nome = String(fd.get('nome') || '').trim();
    if (!nome) { erro('Dê um nome ao imóvel.'); return false; }
    const dados = { nome, cidade: String(fd.get('cidade') || '').trim(), endereco: String(fd.get('endereco') || '').trim(), capacidade: Math.max(0, parseInt(fd.get('capacidade'), 10) || 0), diaria: valorOu0(fd.get('diaria')), limpeza: valorOu0(fd.get('limpeza')), entradaHora: fd.get('entradaHora') || '15:00', saidaHora: fd.get('saidaHora') || '11:00', site: String(fd.get('site') || '').trim(), wifi: String(fd.get('wifi') || '').trim(), wifiSenha: String(fd.get('wifiSenha') || '').trim(), regras: String(fd.get('regras') || '').trim().slice(0, 1500) };
    const novoId = uid();
    if (VISUAL) { // a foto só muda por aqui; fora do visual novo, a que já existe fica como está
      const foto = String(fd.get('foto') || '');
      if (foto && !fotoOk(foto)) { erro('Não consegui guardar essa foto. Escolha outra.'); return false; }
      if (JSON.stringify(S).length + foto.length - String(im?.foto || '').length > 2300000) { erro('As fotos já ocupam muito espaço nesta conta. Tire a foto de outra casa antes de guardar esta.'); return false; }
      dados.foto = foto;
    }
    mudar(() => { if (im) Object.assign(im, dados); else S.imoveis.push({ id: novoId, ...dados, calendarios: [] }); }, im ? 'Imóvel atualizado' : 'Imóvel cadastrado', !!im);
    // no primeiro imóvel, o passo seguinte já abre: trazer o Airbnb e o Booking. Nos outros, o convite fica no Início e em Ajustes.
    if (!im && S.imoveis.length === 1 && !S.exemplo) setTimeout(() => {
      if (!dlg.open && imovelPor(novoId) && !S.perfil.semCal) verCalendarios(novoId);
      tourDaCasaSeFaltar(); // quando a tela do Airbnb e do Booking fechar, o painel mostra o que tem em cada parte
    }, 80);
  } });
}

/* ---------- reserva ---------- */
function criarLimpeza(r) {
  const ultima = S.tarefas.filter(x => x.tipo === 'limpeza' && x.imovel === r.imovel).sort((a, b) => (b.data || '').localeCompare(a.data || ''))[0];
  S.tarefas.push({ id: uid(), imovel: r.imovel, tipo: 'limpeza', titulo: `Limpeza depois de ${r.hospede}`, data: r.saida, feita: false, feitaEm: null, reserva: r.id, quem: ultima?.quem || '', custo: ultima?.custo || 0, criada: hoje() });
}
/* quem está ocupando as datas, do jeito que a pessoa lê */
const quemOcupa = o => `${o.bloqueio ? 'o bloqueio' : ehPre(o) ? 'a pré-reserva de' : 'a reserva de'} ${o.hospede} (${rotPeriodo(o.entrada, o.saida)}${o.bloqueio ? '' : `, ${canalDe(o).nome}`})`;
/* sinal sugerido: 30% do total, em dezenas */
const sinalSugerido = total => (total > 0 ? Math.max(10, Math.round(total * 0.3 / 10) * 10) : 0);
function formReserva(id, pre = {}) {
  if (!S.imoveis.length) { formImovel(); return; }
  const r = id ? reservaPor(id) : null;
  const v = r || { imovel: imovelPor(pre.imovel) ? pre.imovel : S.imoveis[0].id, hospede: '', fone: '', canal: 'direto', entrada: pre.dia || '', saida: pre.dia ? addDias(pre.dia, 2) : '', pessoas: '', total: 0, taxa: 0, recebido: 0, sinal: 0, obs: '', bloqueio: !!pre.bloqueio };
  const tipoDe = x => (x.bloqueio ? 'bloqueio' : ehPre(x) ? 'pre' : 'reserva'), tipo0 = r ? tipoDe(r) : pre.pre ? 'pre' : v.bloqueio ? 'bloqueio' : 'reserva';
  const auto = r ? '' : '1';
  const prazoOpcoes = r && ehPre(r) ? [['', `Manter (${rotPrazo(r)})`], ...PRAZOS_PRE.map(([h, n]) => [h, `Mais ${n}`])] : PRAZOS_PRE;
  folha(r ? (r.bloqueio ? 'Editar bloqueio' : ehPre(r) ? 'Editar pré-reserva' : 'Editar reserva') : 'Nova reserva', `
    ${r ? `<input type="hidden" name="tipo" value="${tipo0}">` : `<div class="opcs" role="radiogroup" aria-label="O que você quer anotar">${radios('tipo', [['reserva', 'Reserva'], ['pre', 'Pré-reserva'], ['bloqueio', 'Bloquear']], tipo0, 'opc-seg')}</div>`}
    ${S.imoveis.length > 1 ? campo('Imóvel', `<select name="imovel">${opcoesImoveis(v.imovel)}</select>`) : `<input type="hidden" name="imovel" value="${esc(v.imovel)}">`}
    <div class="linha2">${campo('Entrada', `<input name="entrada" type="date" required value="${esc(v.entrada)}">`)}${campo('Saída', `<input name="saida" type="date" required value="${esc(v.saida)}">`)}</div>
    <p class="dica" id="dica-res" aria-live="polite"></p>
    <div class="conflito-caixa" id="res-conflito" role="alert" hidden></div>
    <div class="so-pre">
      <p class="pre-explica">${ic('relogio')}<span>A pré-reserva segura as datas enquanto o hóspede faz o sinal. Se o prazo acabar sem o sinal, as datas liberam sozinhas.</span></p>
      <fieldset class="campo"><legend>${r && ehPre(r) ? 'Prazo do sinal' : 'Segurar as datas por'}</legend><div class="chips">${radios('prazoH', prazoOpcoes, r && ehPre(r) ? '' : String(pre.prazoH || '24'), 'chip')}</div></fieldset>
    </div>
    <div class="so-reserva">
      ${campo('Quem reservou', `<input name="hospede" maxlength="80" placeholder="Nome do hóspede" value="${r && !r.bloqueio ? esc(v.hospede) : ''}" ${r ? '' : 'autofocus'}>`)}
      <div class="linha2">${campo('WhatsApp', `<input name="fone" type="tel" inputmode="tel" maxlength="20" placeholder="(11) 90000-0000" value="${esc(v.fone)}">`)}${campo('Pessoas', `<input name="pessoas" type="number" inputmode="numeric" min="1" max="99" value="${esc(v.pessoas || '')}">`)}</div>
      <fieldset class="campo"><legend>Por onde veio</legend>${chipsCanal(CANAIS[v.canal] ? v.canal : 'direto')}</fieldset>
      <div class="linha2">${campo('Valor total (R$)', inputValor('total', v.total, `data-auto="${auto}"`))}<label class="campo ${v.taxa > 0 ? '' : 'so-plataforma'}"><span>Taxa da plataforma (R$)</span>${inputValor('taxa', v.taxa, `data-auto="${auto}"`)}</label><label class="campo so-direto ${v.sinal > 0 ? '' : 'so-sinal'}"><span>Sinal (R$)</span>${inputValor('sinal', v.sinal, `data-auto="${v.sinal ? '' : auto}"`)}<small>vai na mensagem de cobrança</small></label><label class="campo so-direto"><span>Já recebido (R$)</span>${inputValor('recebido', v.recebido)}<small>sinal ou pagamento inteiro</small></label></div>
      <p class="dica so-plat-dica">${ic('check')}Nas reservas do Airbnb e do Booking o hóspede paga pela plataforma: não tem sinal nem saldo para cobrar.</p>
    </div>
    <div class="so-bloqueio">${campo('Motivo', `<input name="motivo" maxlength="80" placeholder="Ex.: uso da família, reforma" value="${r && r.bloqueio ? esc(v.hospede) : ''}">`)}</div>
    ${campo('Observações', `<textarea name="obs" rows="2" maxlength="500" placeholder="Pedidos, combinados, horário de chegada">${esc(v.obs)}</textarea>`)}
    ${r ? '' : `<label class="marcar so-reserva"><input type="checkbox" name="limpeza" checked><span>Marcar a limpeza no dia da saída</span></label>`}`,
  { attrs: `data-form="reserva" data-id="${r ? r.id : ''}" data-tipo="${tipo0}" data-canal="${esc(v.canal || 'direto')}"`, rodape: pe(r ? r.id : '', 'excluir-reserva'), enviar: (fd, f) => {
    const tipo = String(fd.get('tipo') || 'reserva'), bloqueio = tipo === 'bloqueio', ehPreNova = tipo === 'pre', imovel = fd.get('imovel'), entrada = fd.get('entrada'), saida = fd.get('saida');
    const hospede = String(fd.get(bloqueio ? 'motivo' : 'hospede') || '').trim() || (bloqueio ? 'Bloqueado' : '');
    if (!imovelPor(imovel)) { erro('Escolha o imóvel.'); return false; }
    if (!ehData(entrada) || !ehData(saida)) { erro('Preencha a entrada e a saída.'); return false; }
    if (saida <= entrada) { erro('A saída precisa ser depois da entrada.'); return false; }
    if (!hospede) { erro('Escreva o nome de quem reservou.'); return false; }
    // um campo de dinheiro escondido pelo canal (taxa numa reserva direta, sinal no Airbnb) não entra na reserva, mesmo que o painel tenha sugerido um valor nele
    const escondido = n => { const c = f.elements[n]?.closest('.campo'); return !c || getComputedStyle(c).display === 'none'; };
    const plat = !bloqueio && ['airbnb', 'booking'].includes(fd.get('canal')); // pago pela plataforma: sem sinal, e o valor conta como recebido
    const total = bloqueio ? 0 : valorOu0(fd.get('total')), recebido = bloqueio ? 0 : plat ? total : valorOu0(fd.get('recebido')), taxa = bloqueio || escondido('taxa') ? 0 : valorOu0(fd.get('taxa')), sinal = bloqueio || plat || escondido('sinal') ? 0 : valorOu0(fd.get('sinal'));
    if (total && recebido > total) { erro('O valor recebido está maior que o total da reserva.'); return false; }
    if (total && sinal > total) { erro('O sinal está maior que o total da reserva.'); return false; }
    if (taxa > total) { erro('A taxa da plataforma está maior que o total da reserva.'); return false; }
    const dados = { imovel, hospede, fone: bloqueio ? '' : String(fd.get('fone') || '').trim(), canal: bloqueio ? 'outro' : (CANAIS[fd.get('canal')] ? fd.get('canal') : 'outro'), entrada, saida, pessoas: bloqueio ? 0 : Math.max(0, parseInt(fd.get('pessoas'), 10) || 0), total, taxa, recebido, sinal, obs: String(fd.get('obs') || '').trim(), bloqueio };
    // datas ocupadas por qualquer canal: não salva. Só passa quando as datas (e a casa) são as que já estavam guardadas nesta reserva.
    const confs = conflitosDe({ id: r ? r.id : '', ...dados, status: 'confirmada' });
    const mesmasDatas = r && ativa(r) && r.imovel === imovel && r.entrada === entrada && r.saida === saida;
    // "salvar mesmo assim" só vale quando todos os conflitos são fechamentos (do calendário ou bloqueio) e são os mesmos que a pessoa viu
    const forcado = confs.length && confs.every(c => c.fonte || c.bloqueio) && f.dataset.forcar === confs.map(c => c.id).join(',');
    if (confs.length && !mesmasDatas && !forcado) { mostrarConflito(f, confs); return false; }
    const horas = Number(fd.get('prazoH')) || 0;
    const pagaJa = !bloqueio && !plat && recebido > 0, preVira = pagaJa && ((r && ehPre(r)) || (!r && ehPreNova));
    mudar(() => {
      if (r) {
        Object.assign(r, dados);
        if (ehPre(r) && horas) { r.prazo = Date.now() + horas * 36e5; r.preH = horas; }
        if (preVira) virarConfirmada(r); // o sinal já caiu: a pré-reserva vira reserva
        const lim = limpezaDa(r);
        if (lim && !lim.feita) { lim.data = saida; lim.imovel = imovel; lim.titulo = `Limpeza depois de ${hospede}`; }
      } else {
        const nova = { id: uid(), ...dados, status: ehPreNova && !preVira ? 'pre' : 'confirmada', chkE: {}, chkS: {}, msgs: [], criada: hoje() };
        if (ehPreNova && !preVira) { const h = horas || 24; nova.prazo = Date.now() + h * 36e5; nova.preH = h; if (fd.get('limpeza')) nova.limpezaDepois = true; }
        S.reservas.push(nova);
        if (!bloqueio && (!ehPreNova || preVira) && fd.get('limpeza')) criarLimpeza(nova);
      }
      if (ui.aba === 'calendario' && mesDe(entrada) !== ui.mes) { ui.mes = mesDe(entrada); ui.calScroll = null; }
    }, preVira ? 'O sinal já caiu: a pré-reserva virou reserva confirmada' : r ? (ehPre(r) ? 'Pré-reserva atualizada' : 'Reserva atualizada') : bloqueio ? 'Datas bloqueadas' : ehPreNova ? `Pré-reserva anotada. As datas estão seguras por ${horas || 24} horas.` : 'Reserva anotada');
    if (!r && ehPreNova) { const nova = S.reservas[S.reservas.length - 1]; if (nova && ehPre(nova)) setTimeout(() => verReserva(nova.id), 50); } // já abre a reserva: o próximo passo é cobrar o sinal
  } });
  atualizarFormReserva($('#folha-form'));
}
/* a caixa do conflito: diz quem está nas datas e leva até a reserva */
function mostrarConflito(f, confs) {
  const cx = $('#res-conflito', f); if (!cx) return;
  confs = [].concat(confs); const conf = confs[0];
  const outras = confs.length > 1 ? ` e com mais ${plural(confs.length - 1, 'reserva', 'reservas')} (${esc(lista(confs.slice(1).map(c => c.hospede)))})` : '';
  cx.innerHTML = `<p><b>Essas datas já estão ocupadas.</b> Batem com ${esc(quemOcupa(conf))}${outras}. Escolha outras datas ou mexa na outra reserva primeiro.</p><button class="btn-mini" type="button" data-a="ver-reserva" data-id="${conf.id}">${ic('dir')}Ver ${conf.bloqueio ? 'o bloqueio' : ehPre(conf) ? 'a pré-reserva' : 'a reserva'} de ${esc(conf.hospede)}</button>`;
  // fechou as datas à mão no Airbnb ou no Booking por causa desta venda: o calendário trouxe o fechamento como reserva
  if (confs.every(c => c.fonte || c.bloqueio)) {
    const onde = conf.fonte ? ` no ${esc(canalDe(conf).nome)}` : '';
    const isso = confs.length > 1 ? 'esses fechamentos são' : conf.bloqueio ? 'esse bloqueio é' : 'essa reserva é';
    cx.insertAdjacentHTML('beforeend', `<p class="dica">Se ${isso} só o fechamento que você fez à mão${onde} por causa desta venda, salve mesmo assim: as duas ficam no painel. Um fechamento que veio do calendário continua aparecendo enquanto as datas estiverem fechadas lá.</p><button class="btn-mini" type="button" data-a="res-forcar" data-id="${esc(confs.map(c => c.id).join(','))}">Salvar mesmo assim</button>`);
  }
  cx.hidden = false; cx.scrollIntoView({ block: 'nearest' });
}
function atualizarFormReserva(f, alvo) {
  const el = f.elements, tipo = el.tipo.value, dica = $('#dica-res', f), cx = $('#res-conflito', f);
  f.dataset.tipo = tipo; f.dataset.canal = el.canal.value; // o canal decide os campos de dinheiro: sem taxa na reserva direta, sem sinal no Airbnb (quem recebe é a plataforma)
  const plat = el.canal && ['airbnb', 'booking'].includes(el.canal.value); f.dataset.plat = plat ? '1' : ''; // Airbnb e Booking: sem sinal nem "já recebido"
  if (alvo && alvo === el.total) el.total.dataset.auto = '';
  if (alvo && alvo === el.taxa) el.taxa.dataset.auto = '';
  if (alvo && el.sinal && alvo === el.sinal) el.sinal.dataset.auto = '';
  if (alvo && alvo === el.entrada && ehData(el.entrada.value) && (!ehData(el.saida.value) || el.saida.value <= el.entrada.value)) el.saida.value = addDias(el.entrada.value, 2);
  const im = imovelPor(el.imovel.value), en = el.entrada.value, sa = el.saida.value;
  let txt = '', ruim = false, conf = null;
  if (ehData(en) && ehData(sa) && sa <= en) { txt = 'A saída precisa ser depois da entrada.'; ruim = true; }
  else if (ehData(en) && ehData(sa) && im) {
    const sg = sugestaoPreco(im, en, sa);
    conf = conflitoDe({ id: f.dataset.id || '', imovel: im.id, entrada: en, saida: sa, status: 'confirmada' });
    txt = plural(sg.n, 'noite', 'noites');
    if (tipo !== 'bloqueio' && sg.total) {
      txt += ` · pela sua tabela: ${din0(sg.total)} com a limpeza${sg.epocas.length ? ` (${sg.epocas.join(', ')})` : ''}`;
      if (el.total.dataset.auto === '1') el.total.value = num2(sg.total);
    }
    if (conf) { txt = `Essas datas já estão ocupadas: batem com ${quemOcupa(conf)}.`; ruim = true; }
  }
  dica.textContent = txt; dica.classList.toggle('erro', ruim); dica.hidden = !txt;
  if (cx && !cx.hidden && !conf) cx.hidden = true; // mudou as datas e o conflito sumiu: a caixa some junto
  if (el.taxa.dataset.auto === '1') { const t = valorOu0(el.total.value), p = S.taxas[el.canal.value] || 0; el.taxa.value = t && p ? num2(t * p / 100) : ''; }
  if (el.sinal && el.sinal.dataset.auto === '1') { const t = valorOu0(el.total.value); el.sinal.value = t && !plat ? num2(sinalSugerido(t)) : ''; }
}

/* ---------- uma reserva por dentro ---------- */
function situacao(r) {
  const t = hoje();
  if (r.status === 'expirada') return 'Pré-reserva vencida';
  if (!ativa(r)) return 'Cancelada';
  if (r.saida < t) return `Saiu ${rotDia(r.saida).toLowerCase()}`;
  if (r.saida === t) return 'Sai hoje';
  if (r.entrada < t) return 'Na casa agora';
  if (r.entrada === t) return 'Entra hoje';
  const d = difDias(r.entrada, t);
  return d === 1 ? 'Entra amanhã' : `Entra em ${d} dias`;
}
function blocoChecklist(r, lado, titulo) {
  const itens = S.checklist[lado === 'E' ? 'entrada' : 'saida'], marc = r[lado === 'E' ? 'chkE' : 'chkS'] || {};
  if (!itens.length) return '';
  const feitos = itens.filter(x => marc[x]).length;
  return `<details class="chk" data-k="chk${lado}"><summary><span>${titulo}</span><span class="chk-n">${feitos} de ${itens.length}</span></summary><ul>${itens.map((x, i) => `<li><button type="button" class="chk-i" role="checkbox" aria-checked="${marc[x] ? 'true' : 'false'}" data-a="chk" data-id="${r.id}" data-lado="${lado}" data-i="${i}"><span class="caixa">${ic('check')}</span><span>${esc(x)}</span></button></li>`).join('')}</ul></details>`;
}
function verReserva(id) {
  const r = reservaPor(id); if (!r) return;
  const im = imovelPor(r.imovel) || {}, n = noites(r), conf = conflitoDe(r), lim = limpezaDa(r), dE = parse(r.entrada), dS = parse(r.saida);
  const fato = (rot, val) => (val ? `<div><dt>${rot}</dt><dd>${val}</dd></div>` : '');
  const sinal = sinalDe(r), f = falta(r);
  const caucaoTxt = { 'em-maos': 'está com você', devolvida: `devolvida${r.caucaoEm ? ` em ${rotDataBR(r.caucaoEm)}` : ''}`, retida: `ficou com você${r.caucaoEm ? ` (${rotDataBR(r.caucaoEm)})` : ''}` }[r.caucaoSit] || '';
  const dinheiro = r.bloqueio ? '' : `<dl class="conta-res">
      <div><dt>Valor total</dt><dd>${din(r.total)}</dd></div>
      ${r.taxa ? `<div><dt>Taxa da plataforma</dt><dd>− ${din(r.taxa)}</dd></div><div class="forte"><dt>Você recebe</dt><dd>${din(liquido(r))}</dd></div>` : ''}
      ${sinal ? `<div><dt>Sinal${r.sinalEm ? `<small>recebido em ${rotDataBR(r.sinalEm)}</small>` : r.recebido >= sinal && r.recebido > 0 ? '<small>recebido</small>' : ehPre(r) ? '<small>esperando</small>' : '<small>ainda não recebido</small>'}</dt><dd>${din(sinal)}</dd></div>` : ''}
      ${sinal && r.total > sinal ? `<div><dt>Restante${r.saldoEm ? `<small>recebido em ${rotDataBR(r.saldoEm)}</small>` : f > 0 ? `<small>${r.entrada > hoje() ? `até a entrada, ${rotDia(r.entrada).toLowerCase()}` : 'pendente'}</small>` : '<small>recebido</small>'}</dt><dd>${din(r2(r.total - sinal))}</dd></div>` : ''}
      ${plataforma(r) ? `<div><dt>Pagamento<small>o hóspede paga pelo ${canalDe(r).nome}, que repassa para você</small></dt><dd>${ic('check')}</dd></div>` : `<div><dt>Já recebido</dt><dd>${din(r.recebido)}</dd></div>`}
      ${f > 0 ? `<div class="forte"><dt>Falta receber</dt><dd>${din(f)}</dd></div>` : ''}
      ${r.caucao > 0 ? `<div><dt>Caução<small>${caucaoTxt || 'combinada, ainda não recebida'}</small></dt><dd>${din(r.caucao)}</dd></div>` : ''}
    </dl>`;
  const preCaixa = !ehPre(r) ? '' : `<div class="pre-caixa">
      <p class="pre-caixa-t">${ic('relogio')}<span>Pré-reserva: as datas estão seguras até <b>${prazoFalado(r)}</b> (${rotPrazo(r)}).</span></p>
      <p class="pre-caixa-s">${r.sinal ? `Combinado o sinal de <b>${din(r.sinal)}</b>. ` : ''}Quando o sinal cair, confirme a reserva. Sem o sinal até o prazo, as datas liberam sozinhas.</p>
      <div class="det-acoes"><button class="btn" type="button" data-a="cobrar-pre" data-id="${r.id}">${ic('balao')}Cobrar o sinal</button><button class="btn btn-sec" type="button" data-a="confirmar-pre" data-id="${r.id}">${ic('check')}Confirmar reserva</button></div>
    </div>`;
  const acoes = r.bloqueio ? `<div class="det-acoes"><button class="btn btn-sec" type="button" data-a="editar-reserva" data-id="${r.id}">${ic('lapis')}Editar</button></div>`
    : `<div class="det-acoes">${ehPre(r) ? '' : `<button class="btn" type="button" data-a="mensagem" data-id="${r.id}">${ic('balao')}Mensagem</button>`}${plataforma(r) && !(r.caucao > 0) ? '' : `<button class="btn btn-sec" type="button" data-a="pagamento" data-id="${r.id}">${ic('notas')}Pagamento</button>`}<button class="btn btn-sec" type="button" data-a="editar-reserva" data-id="${r.id}">${ic('lapis')}Editar</button></div>
      ${r.hNova ? `<p class="det-linha det-aviso">${ic('alerta')}<span>Chegaram dados novos dos hóspedes pelo link. <button type="button" class="link" data-a="link-hospede" data-id="${r.id}">Conferir</button></span></p>` : ''}
      <div class="det-acoes det-acoes-2"><button class="btn btn-sec" type="button" data-a="hospedes-doc" data-id="${r.id}">${ic('pessoas')}Hóspedes e documentos${(r.acompanhantes || []).length || r.doc ? ` (${1 + (r.acompanhantes || []).length})` : ''}</button><button class="btn btn-sec" type="button" data-a="portaria" data-id="${r.id}">${ic('imprimir')}Lista da portaria</button>${ehPre(r) ? '' : `<button class="btn btn-sec" type="button" data-a="link-hospede" data-id="${r.id}">${ic('link')}Link do hóspede${r.hRespEm ? ` ${ic('check')}` : ''}</button>`}</div>`;
  const limpeza = r.bloqueio || ehPre(r) ? '' : lim
    ? `<p class="det-linha">${ic('brilho')}<span>Limpeza ${lim.feita ? (lim.fRespEm ? `feita pela faxineira em ${rotData(lim.feitaEm)}${lim.fFotos ? `, ${plural(lim.fFotos, 'foto', 'fotos')}` : ''}${lim.fObs ? `: "${esc(lim.fObs)}"` : ''}` : 'feita') : `marcada para ${rotDia(lim.data).toLowerCase()}`}${lim.quem && !lim.fRespEm ? `, com ${esc(lim.quem)}` : ''}${lim.feita && lim.fRespEm && /[.!?…]\s*$/.test(lim.fObs || '') ? '' : '.'}</span>${lim.fFotos ? `<button type="button" class="btn-mini" data-a="ver-fotos" data-id="${lim.id}">${ic('foto')}Fotos</button>` : ''}<button type="button" class="btn-mini" data-a="editar-tarefa" data-id="${lim.id}">Abrir</button></p>`
    : `<p class="det-linha falta">${ic('alerta')}<span>Sem limpeza marcada para a saída.</span><button type="button" class="btn-mini" data-a="marcar-limpeza" data-id="${r.id}">Marcar</button></p>`;
  const msgs = (r.msgs || []).length ? `<p class="det-msgs">${ic('balao')}Mensagens abertas no WhatsApp: ${r.msgs.map(m => `${esc(m.nome)} (${rotData(m.data)})`).join(', ')}.</p>` : '';
  const voltou = !r.bloqueio && listaHospedes().find(h => h.chave === chaveHospede(r))?.voltou;
  folha(esc(r.hospede), `
    <div class="det-topo">${pillCanal(r)}${tagPagamento(r)}${voltou ? `<span class="tag tag-ok">${ic('estrela')}Já voltou</span>` : ''}<span class="det-sit">${situacao(r)}</span></div>
    ${conf ? `<p class="det-linha falta">${ic('alerta')}<span>Datas em conflito com ${esc(quemOcupa(conf))}.</span></p>` : ''}
    ${r.sumiuCal && ativa(r) ? `<p class="det-linha falta">${ic('alerta')}<span>Sumiu do calendário do ${esc((CANAIS[r.sumiuCal.canal] || CANAIS.outro).nome)} em ${rotDataBR(r.sumiuCal.em)}. Como tem pagamento anotado, o painel não cancelou sozinho. Se foi cancelada, toque em <b>Cancelar reserva</b>, lá embaixo; se não, <button type="button" class="link" data-a="sumiu-manter" data-id="${r.id}">mantenha a reserva</button>.</span></p>` : ''}
    ${preCaixa}
    <dl class="fatos">
      ${fato('Imóvel', esc(im.nome || 'Imóvel apagado'))}
      ${fato('Entrada', `${DIA_C[dE.getDay()]}, ${rotData(r.entrada)}${im.entradaHora ? `, a partir das ${im.entradaHora}` : ''}`)}
      ${fato('Saída', `${DIA_C[dS.getDay()]}, ${rotData(r.saida)}${im.saidaHora ? `, até as ${im.saidaHora}` : ''}`)}
      ${fato('Noites', String(n))}
      ${fato('Pessoas', r.pessoas ? String(r.pessoas) : '')}
      ${fato('WhatsApp', esc(r.fone))}
      ${fato('Documento', esc(r.doc || ''))}
    </dl>
    ${dinheiro}${acoes}${limpeza}
    ${r.bloqueio || ehPre(r) ? '' : blocoChecklist(r, 'E', 'Checklist de entrada') + blocoChecklist(r, 'S', 'Checklist de saída')}
    ${msgs}
    ${r.obs ? `<div class="det-obs"><p class="rot">Observações</p><p>${esc(r.obs).replace(/\n/g, '<br>')}</p></div>` : ''}`,
  { refazer: () => verReserva(id), rodape: `<footer class="folha-pe duplo">${r.bloqueio ? '' : `<button class="btn btn-sec" type="button" data-a="cancelar-reserva" data-id="${r.id}">${ativa(r) ? (ehPre(r) ? 'Cancelar pré-reserva' : 'Cancelar reserva') : r.status === 'expirada' ? 'Reabrir como reserva' : 'Reativar reserva'}</button>`}<button class="btn btn-sec perigo" type="button" data-a="excluir-reserva" data-id="${r.id}">${ic('lixo')}Excluir</button></footer>` });
}
/* Cancelar: pergunta antes. Se o hóspede já tinha pago alguma coisa (sinal), a pessoa diz se ficou com ele ou devolveu:
   o que ficou com ela continua no financeiro, no mês em que cancelou. */
function cancelarReserva(r) {
  const eraPre = ehPre(r), pago = !plataforma(r) && r.recebido > 0 ? r.recebido : 0, id = r.id;
  const fazer = retido => {
    mudar(() => { r.status = 'cancelada'; r.canceladaEm = hoje(); delete r.sumiuCal; if (retido > 0) r.retido = retido; else delete r.retido; S.tarefas = S.tarefas.filter(x => !(x.reserva === r.id && !x.feita)); },
      `${eraPre ? 'Pré-reserva cancelada' : 'Reserva cancelada'}. As datas ficaram livres.${retido > 0 ? ` ${din0(retido)} continuam no financeiro.` : ''}`);
    fechar(); setTimeout(() => verReserva(id), 0);
  };
  if (!pago) { confirmar(eraPre ? 'Cancelar a pré-reserva?' : 'Cancelar a reserva?', `${esc(r.hospede)}, ${rotPeriodo(r.entrada, r.saida)}. As datas ficam livres para outra reserva. Dá para reativar depois, se as datas continuarem livres.`, eraPre ? 'Cancelar pré-reserva' : 'Cancelar reserva', () => fazer(0)); return; }
  folha(eraPre ? 'Cancelar a pré-reserva?' : 'Cancelar a reserva?', `
    <p class="calmo">${esc(r.hospede)}, ${rotPeriodo(r.entrada, r.saida)}. As datas ficam livres para outra reserva.</p>
    <fieldset class="campo"><legend>O hóspede já pagou ${din(pago)}. O que aconteceu com esse dinheiro?</legend><div class="opcs">${radios('destino', [['ficou', `Fiquei com ele (${din(pago)})`], ['parte', 'Fiquei com uma parte'], ['devolvi', 'Devolvi tudo ao hóspede']], 'ficou')}</div></fieldset>
    <div class="so-parte">${campo('Quanto ficou com você (R$)', inputValor('retido', ''), `até ${din(pago)}`)}</div>
    <p class="dica">O que ficou com você continua no financeiro, no mês de hoje.</p>`,
  { botao: eraPre ? 'Cancelar pré-reserva' : 'Cancelar reserva', enviar: fd => {
    const dest = fd.get('destino'), v = dest === 'ficou' ? pago : dest === 'parte' ? valorOu0(fd.get('retido')) : 0;
    if (dest === 'parte' && !(v > 0 && v <= pago)) { erro(`Escreva quanto ficou com você (até ${din(pago)}).`); return false; }
    fazer(r2(v)); return false;
  } });
}
/* o sinal caiu: a pré-reserva vira reserva confirmada (e a limpeza da saída entra, se foi pedida) */
function virarConfirmada(r) { // a pré-reserva passa a valer: entra no financeiro, nas mensagens, nos alertas e na limpeza
  r.status = 'confirmada'; r.confirmadaEm = hoje();
  if (r.limpezaDepois) { delete r.limpezaDepois; if (!limpezaDa(r)) criarLimpeza(r); }
}
function confirmarPre(id) {
  const r = reservaPor(id); if (!r || !ehPre(r)) return;
  const sinal = r.sinal || 0;
  folha('Confirmar a reserva', `<p class="calmo">${esc(r.hospede)} · ${esc(nomeImovel(r.imovel))} · ${rotPeriodo(r.entrada, r.saida)}${r.total ? ` · ${din(r.total)}` : ''}</p>
    ${sinal ? `<label class="marcar"><input type="checkbox" name="sinalOk" checked><span>O sinal de ${din(sinal)} foi pago</span></label>${campo('Recebido em', `<input name="sinalEm" type="date" value="${hoje()}">`)}` : campo('Já recebido (R$)', inputValor('recebido', r.recebido), 'o que o hóspede já pagou, se pagou')}
    <p class="dica">A reserva passa a valer de verdade: entra no financeiro, nas mensagens e nos alertas.</p>`,
  { botao: 'Confirmar reserva', enviar: fd => {
    const pagou = sinal ? !!fd.get('sinalOk') : false, em = ehData(fd.get('sinalEm')) ? fd.get('sinalEm') : hoje();
    mudar(() => {
      r.status = 'confirmada'; r.confirmadaEm = hoje();
      if (sinal && pagou) { r.recebido = Math.max(r.recebido || 0, sinal); r.sinalEm = em; }
      else if (!sinal) r.recebido = Math.min(r.total || Infinity, valorOu0(fd.get('recebido')));
      if (r.limpezaDepois) { delete r.limpezaDepois; if (!limpezaDa(r)) criarLimpeza(r); }
    }, 'Reserva confirmada');
    setTimeout(() => verReserva(id), 50);
  } });
}
/* sinal, restante e caução: cada parte com a sua data. "Já recebido" é a soma do que caiu. */
function formPagamento(id) {
  const r = reservaPor(id); if (!r) return;
  if (!r.total) { formReserva(id); toast('Preencha primeiro o valor total da reserva.'); return; }
  const sinal = sinalDe(r), sinalPago = !!r.sinalEm || (sinal > 0 && r.recebido >= sinal), saldoPago = r.recebido >= r.total;
  const data = (nome, v, extra = '') => `<input name="${nome}" type="date" value="${esc(v || '')}" ${extra}>`;
  folha('Pagamento da reserva', `
    <dl class="conta-res"><div><dt>${esc(r.hospede)}</dt><dd>${din(r.total)}</dd></div><div><dt>Já recebido</dt><dd id="pg-ja">${din(r.recebido)}</dd></div><div class="forte"><dt>Falta receber</dt><dd id="pg-falta">${din(falta(r))}</dd></div></dl>
    ${campo('Recebido até agora (R$)', inputValor('recebido', r.recebido || 0), 'some tudo o que já caiu, mesmo que seja parte. As caixinhas abaixo preenchem sozinhas.')}
    <p class="erro-linha" id="pg-aviso" hidden>${ic('alerta')}<span>Passou do total da reserva (${din(r.total)}).</span></p>
    ${r.status === 'expirada' ? `<p class="dica">O prazo desta pré-reserva acabou. Se o sinal caiu, registre aqui: ela volta a valer, se as datas ainda estiverem livres.</p>` : ''}
    <h3 class="folha-sub">Sinal</h3>
    <div class="linha2">${campo('Valor do sinal (R$)', inputValor('sinal', sinal, sinal ? '' : 'autofocus'))}${campo('Recebido em', data('sinalEm', r.sinalEm || (sinalPago ? '' : ''), sinalPago ? '' : 'disabled'))}</div>
    <label class="marcar"><input type="checkbox" name="sinalOk" ${sinalPago ? 'checked' : ''}><span>Sinal recebido</span></label>
    <h3 class="folha-sub">Restante</h3>
    <p class="calmo">O que falta depois do sinal: <b id="pg-resto">${din(Math.max(0, r2(r.total - sinal)))}</b>.</p>
    <label class="marcar"><input type="checkbox" name="saldoOk" ${saldoPago ? 'checked' : ''}><span>Restante recebido</span></label>
    ${campo('Recebido em', data('saldoEm', r.saldoEm, saldoPago ? '' : 'disabled'))}
    <h3 class="folha-sub">Caução</h3>
    <p class="dica">Garantia que o hóspede deixa e recebe de volta na saída. Não é receita: só entra no lucro se ficar com você.</p>
    <div class="linha2">${campo('Valor da caução (R$)', inputValor('caucao', r.caucao))}${campo('Data', data('caucaoEm', r.caucaoEm), 'de quando recebeu, devolveu ou ficou')}</div>
    <fieldset class="campo"><legend>Situação da caução</legend><div class="chips">${radios('caucaoSit', [['', 'Não pedi'], ['combinada', 'Combinada, ainda não recebi'], ['em-maos', 'Está comigo'], ['devolvida', 'Devolvida'], ['retida', 'Ficou comigo']], r.caucaoSit || (r.caucao > 0 ? 'combinada' : ''), 'chip')}</div></fieldset>`,
  { attrs: `data-form="pagamento" data-id="${r.id}"`, enviar: fd => {
    const t = r.total, s = Math.min(t, valorOu0(fd.get('sinal')));
    const digitado = r2(valorOu0(fd.get('recebido'))); // o que está no campo: o pagamento parcial não some
    if (digitado > t) { erro(`O recebido passou do total da reserva (${din(t)}). Confira o valor.`); return false; }
    let recebido = digitado;
    if (fd.get('saldoOk')) recebido = t;
    else if (fd.get('sinalOk')) { if (!(s > 0) && !(recebido > 0)) { erro('Escreva o valor do sinal que caiu.'); return false; } recebido = Math.max(recebido, s); }
    // as datas acompanham o dinheiro: sinal "recebido" só com o sinal no recebido, restante só com tudo pago
    const dataOu = n => (ehData(fd.get(n)) ? fd.get(n) : (n === 'sinalEm' ? r.sinalEm : r.saldoEm) || hoje());
    const sinalEm = recebido > 0 && (fd.get('sinalOk') || (s > 0 && recebido >= s)) ? dataOu('sinalEm') : '';
    const saldoEm = recebido >= t ? dataOu('saldoEm') : '';
    const vencida = r.status === 'expirada' && pagoPeloHospede({ ...r, recebido });
    if (vencida) { const c = conflitoDe({ ...r, status: 'confirmada' }); if (c) { erro(`O prazo desta pré-reserva acabou e as datas já estão com ${quemOcupa(c)}. Mude as datas ou fale com o hóspede antes de registrar o sinal.`); return false; } }
    const caucao = valorOu0(fd.get('caucao')), sit = caucao > 0 ? (['combinada', 'em-maos', 'devolvida', 'retida'].includes(fd.get('caucaoSit')) ? fd.get('caucaoSit') : 'combinada') : '';
    if (sit && !ehData(fd.get('caucaoEm') || hoje())) { erro('Confira a data da caução.'); return false; }
    const confirma = (ehPre(r) || vencida) && pagoPeloHospede({ ...r, recebido });
    mudar(() => {
      r.sinal = s; r.sinalEm = sinalEm; r.saldoEm = saldoEm; r.recebido = recebido;
      r.caucao = caucao; r.caucaoSit = sit; r.caucaoEm = sit ? (ehData(fd.get('caucaoEm')) ? fd.get('caucaoEm') : hoje()) : '';
      if (confirma) virarConfirmada(r); // o sinal caiu: a pré-reserva vira reserva e as datas não liberam mais
    }, confirma ? 'Sinal registrado e reserva confirmada' : recebido >= t ? 'Reserva paga' : sinalEm ? 'Sinal registrado' : recebido > 0 ? `Pagamento guardado: ${din(recebido)} recebidos` : 'Pagamento guardado');
  } });
}
/* o pagamento por dentro: marcou "recebido", a data de hoje entra sozinha; o que falta se recalcula na hora */
function atualizarFormPagamento(f, alvo) {
  const el = f.elements, r = reservaPor(f.dataset.id); if (!r) return;
  const t = r.total, s = Math.min(t, valorOu0(el.sinal.value)), campo = () => r2(valorOu0(el.recebido.value));
  const pos = v => { el.recebido.value = numCampo(r2(Math.max(0, Math.min(t, v)))); };
  // a caixinha mudou: o campo acompanha, e desmarcar volta ao que estava antes de marcar
  if (alvo === el.saldoOk) {
    if (el.saldoOk.checked) { f.dataset.antesSaldo = String(campo()); pos(t); }
    else pos(f.dataset.antesSaldo != null && f.dataset.antesSaldo !== '' ? Number(f.dataset.antesSaldo) : el.sinalOk.checked ? s : 0);
    f.dataset.antesSaldo = el.saldoOk.checked ? f.dataset.antesSaldo : '';
  }
  if (alvo === el.sinalOk && !el.saldoOk.checked) {
    if (el.sinalOk.checked) { const v = campo(); f.dataset.antesSinal = String(v); if (v <= s) { pos(s); f.dataset.segue = '1'; } } // o campo passa a seguir o valor do sinal
    else { pos(f.dataset.antesSinal != null && f.dataset.antesSinal !== '' ? Number(f.dataset.antesSinal) : Math.max(0, campo() - s)); f.dataset.antesSinal = ''; f.dataset.segue = ''; }
  }
  // mudou o valor do sinal com a caixinha marcada: o recebido acompanha (se foi a caixinha que preencheu)
  if (alvo === el.sinal && el.sinalOk.checked && !el.saldoOk.checked && f.dataset.segue === '1') pos(s);
  // digitou no recebido: as caixinhas passam a mostrar o que o número diz
  if (alvo === el.recebido) {
    f.dataset.segue = ''; f.dataset.antesSinal = ''; f.dataset.antesSaldo = '';
    const v = campo();
    el.saldoOk.checked = t > 0 && v >= t;
    if (s > 0) el.sinalOk.checked = v >= s;
  }
  for (const [cx, dt] of [[el.sinalOk, el.sinalEm], [el.saldoOk, el.saldoEm]]) { dt.disabled = !cx.checked; if (cx.checked && !dt.value) dt.value = hoje(); }
  const recebido = Math.min(t, campo());
  $('#pg-resto', f).textContent = din(Math.max(0, r2(t - s)));
  $('#pg-ja', f).textContent = din(recebido); $('#pg-falta', f).textContent = din(Math.max(0, r2(t - recebido)));
  const aviso = $('#pg-aviso', f); if (aviso) aviso.hidden = !(campo() > t);
}
/* hóspedes da reserva: quem é o responsável e quem vem junto, com documento, para a portaria e o contrato */
function formHospedesDoc(id) {
  const r = reservaPor(id); if (!r || r.bloqueio) return;
  const acs = (r.acompanhantes || []).slice(0, 20), linhas = Math.max(acs.length + 1, Math.min(20, Math.max(1, (r.pessoas || 1) - 1)));
  const linha = (i, a = { nome: '', doc: '' }) => `<div class="linha2 ac-linha"><label class="campo"><span class="sr">Nome do acompanhante ${i + 1}</span><input name="ac-nome" maxlength="80" placeholder="Nome" value="${esc(a.nome)}"></label><label class="campo"><span class="sr">Documento do acompanhante ${i + 1}</span><input name="ac-doc" maxlength="30" placeholder="RG ou CPF" value="${esc(a.doc)}"></label></div>`;
  folha('Hóspedes e documentos', `<p class="calmo">${esc(nomeImovel(r.imovel))} · ${rotPeriodo(r.entrada, r.saida)}${r.pessoas ? ` · ${plural(r.pessoas, 'pessoa', 'pessoas')}` : ''}. É daqui que saem a lista da portaria e os dados do contrato.</p>
    <h3 class="folha-sub">Responsável</h3>
    <div class="linha2">${campo('Nome', `<input name="hospede" maxlength="80" required value="${esc(r.hospede)}">`)}${campo('Documento', `<input name="doc" maxlength="30" placeholder="RG ou CPF" value="${esc(r.doc || '')}" autofocus>`)}</div>
    <h3 class="folha-sub">Acompanhantes</h3>
    <div id="acs">${[...Array(linhas)].map((_, i) => linha(i, acs[i])).join('')}</div>
    <div class="botoes"><button class="btn-mini" type="button" data-a="mais-acompanhante">${ic('mais')}Mais um acompanhante</button></div>`,
  { attrs: 'data-form="hospedes"', enviar: fd => {
    const nomes = fd.getAll('ac-nome').map(x => String(x || '').trim()), docs = fd.getAll('ac-doc').map(x => String(x || '').trim());
    const lista = nomes.map((n, i) => ({ nome: n.slice(0, 80), doc: (docs[i] || '').slice(0, 30) })).filter(a => a.nome || a.doc).slice(0, 20);
    const nome = String(fd.get('hospede') || '').trim().slice(0, 80);
    if (!nome) { erro('Escreva o nome do responsável.'); return false; }
    mudar(() => { r.hospede = nome; r.doc = String(fd.get('doc') || '').trim().slice(0, 30); r.acompanhantes = lista; if (lista.length + 1 > (r.pessoas || 0)) r.pessoas = lista.length + 1; const lim = limpezaDa(r); if (lim && !lim.feita) lim.titulo = `Limpeza depois de ${nome}`; }, 'Hóspedes guardados');
    setTimeout(() => verReserva(id), 50);
  } });
}
/* a lista para a portaria ou o condomínio: quem entra, com documento, em papel ou PDF */
function htmlPortaria(r) {
  const im = imovelPor(r.imovel) || {}, acs = (r.acompanhantes || []).filter(a => a.nome || a.doc), pessoas = Math.max(r.pessoas || 0, acs.length + 1);
  const linha = (a, b) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`;
  return `<article class="rel portaria">
    <header><p class="rel-olho">Lista de hóspedes para a portaria</p><h3>${esc(im.nome || 'Imóvel')}</h3><p class="rel-data">${esc([im.endereco, im.cidade].filter(Boolean).join(' · '))}</p></header>
    <table class="rel-t"><tbody>
      ${linha('Entrada', `${rotDataBR(r.entrada)}${im.entradaHora ? `, a partir das ${im.entradaHora}` : ''}`)}
      ${linha('Saída', `${rotDataBR(r.saida)}${im.saidaHora ? `, até as ${im.saidaHora}` : ''}`)}
      ${linha('Pessoas', `${pessoas}`)}
      ${r.fone ? linha('Contato do responsável', esc(r.fone)) : ''}
    </tbody></table>
    <h4>Hóspedes autorizados</h4>
    <table class="rel-t cols"><thead><tr><th>Nome</th><th>Documento</th><th></th></tr></thead><tbody>
      <tr><th scope="row">${esc(r.hospede)}</th><td>${esc(r.doc || '')}</td><td>responsável</td></tr>
      ${acs.map(a => `<tr><th scope="row">${esc(a.nome)}</th><td>${esc(a.doc)}</td><td></td></tr>`).join('')}
      ${[...Array(Math.max(0, pessoas - 1 - acs.length))].map(() => '<tr class="vaga"><th scope="row">&nbsp;</th><td></td><td></td></tr>').join('')}
    </tbody></table>
    <p class="rel-nota">Emitida em ${rotDataLonga(hoje())}${S.perfil.nome ? ` por ${esc(S.perfil.nome)}` : ''}${S.perfil.fone ? ` · ${esc(S.perfil.fone)}` : ''}. Hóspedes de temporada: favor liberar a entrada no período acima.</p>
  </article>`;
}
function verPortaria(id) {
  const r = reservaPor(id); if (!r || r.bloqueio) return;
  const acs = (r.acompanhantes || []).filter(a => a.nome || a.doc), faltam = (!r.doc ? 1 : 0) + acs.filter(a => !a.doc).length + Math.max(0, (r.pessoas || 1) - 1 - acs.length);
  folha('Lista da portaria', `<div class="rel-previa">${htmlPortaria(r)}</div>
    ${faltam ? `<p class="dica">${faltam === 1 ? 'Falta 1 nome ou documento' : `Faltam ${faltam} nomes ou documentos`}. <button type="button" class="link" data-a="hospedes-doc" data-id="${r.id}">Completar</button> antes de imprimir, ou deixe em branco para preencher à mão.</p>` : ''}`, {
    cls: 'larga',
    rodape: `<footer class="folha-pe duplo"><button class="btn btn-sec" type="button" data-a="portaria-copiar" data-id="${r.id}">${ic('copiar')}Copiar texto</button><button class="btn" type="button" data-a="portaria-imprimir" data-id="${r.id}">${ic('imprimir')}Imprimir ou PDF</button></footer>`,
  });
}
/* o link do hóspede: a página onde ele preenche nome, documento e acompanhantes e vê endereço, Wi-Fi e regras */
function folhaLinkHospede(id) {
  const r = reservaPor(id); if (!r || r.bloqueio) return;
  if (S.exemplo) { toast('No exemplo não dá para criar o link. No seu painel, cada reserva tem o seu.'); return; }
  if (MODO_TESTE) { toast('Na versão de teste não tem link do hóspede. Quem assina o Chave manda um link para cada reserva.'); return; }
  if (!temPublicos()) { toast(nuvem?.pausa ? 'Entre de novo na conta para criar o link.' : 'O link precisa da sua conta.'); return; }
  if (!liberado()) { toast('O link do hóspede é para quem assina o Chave.'); return; }
  if (!r.linkH) {
    folha('Link do hóspede', '<p class="calmo" id="link-criando">Criando o link…</p>', { rodape: `<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="ver-reserva" data-id="${r.id}">Voltar para a reserva</button></footer>` });
    const aqui = () => dlg.open && $('#folha-t', dlg)?.textContent === 'Link do hóspede' && $('#link-criando', dlg);
    const falhou = msg => { const el = aqui(); if (el) el.innerHTML = `${esc(msg)} <button type="button" class="link" data-a="link-hospede" data-id="${r.id}">Tentar de novo</button>`; };
    garantirLinkH(r).then(ok => { if (!aqui()) return; if (ok) folhaLinkHospede(id); else falhou('Não deu para criar o link agora.'); })
      .catch(e => falhou(e.message || 'Não deu para criar o link agora.'));
    return;
  }
  if (r.linkTrocadoEm && !(r.linkTrocadoVisto > r.linkTrocadoEm)) { r.linkTrocadoVisto = Date.now(); salvar(); renderAoFechar = true; } // viu o aviso: sai do Início (a linha vermelha fica aqui até mandar)
  const im = imovelPor(r.imovel) || {}, url = urlPublica('h', r.linkH), acs = (r.acompanhantes || []).filter(a => a.nome || a.doc);
  const falta = [!im.endereco ? 'o endereço' : '', !im.wifi && !im.wifiSenha ? 'o Wi-Fi' : '', !im.regras ? 'as regras da casa' : ''].filter(Boolean);
  folha('Link do hóspede', `<p class="calmo">Mande este link para ${esc(comoChamar(r.hospede))}. Nele ${esc(comoChamar(r.hospede))} preenche o nome, o documento e os acompanhantes, e vê o endereço, o Wi-Fi e as regras da casa. O que for preenchido entra sozinho aqui, no contrato e na lista da portaria.</p>
    <div class="link-publico"><code>${esc(url)}</code><div class="botoes"><button class="btn-mini" type="button" data-a="copiar-link" data-link="${esc(url)}">${ic('copiar')}Copiar o link</button><button class="btn-mini" type="button" data-a="msg-link" data-id="${r.id}">${ic('balao')}Mandar no WhatsApp</button></div></div>
    ${r.linkTrocadoEm && !(r.hRespEm > r.linkTrocadoEm) && !(r.linkMandadoEm > r.linkTrocadoEm) ? `<p class="erro-linha">${ic('alerta')}<span>Este link é novo: o endereço anterior parou de abrir. Se você já tinha mandado para ${esc(comoChamar(r.hospede))}, mande este.</span></p>` : ''}
    ${r.hRespEm ? `<p class="ok-linha">${ic('check')}<span>Preenchido ${emQuando(r.hAplicadoEm || r.hRespEm)}: ${esc(r.hospede)}${r.doc ? ` (${esc(r.doc)})` : ''}${acs.length ? ` e ${plural(acs.length, 'acompanhante', 'acompanhantes')}` : ''}${r.chegada ? ` · chega por volta das ${esc(r.chegada)}` : ''}.</span></p>` : '<p class="dica">Ainda não preenchido. Quando preencher, aparece aqui e na lista da portaria.</p>'}
    ${r.hNova ? blocoDadosNovos(r) : ''}
    ${naoPublicado(r.linkH) ? `<p class="erro-linha">${ic('alerta')}<span>O link ainda não foi publicado: ${esc(pubErro)}</span></p>` : ''}
    ${falta.length ? `<p class="dica">Para a página ficar completa, cadastre ${esc(lista(falta))} em Ajustes › ${esc(im.nome || 'imóvel')}.</p>` : ''}
    <p class="dica">O link vale até 7 dias depois da saída. Quem abre o link não vê os documentos já enviados: para corrigir, o hóspede preenche de novo, e você confere aqui antes de valer.</p>`,
  { refazer: () => folhaLinkHospede(id), rodape: `<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="ver-reserva" data-id="${r.id}">Voltar para a reserva</button></footer>` });
}
/* as fotos que a faxineira mandou de uma limpeza */
async function verFotos(id) {
  const x = S.tarefas.find(t => t.id === id); if (!x || !x.fFotos || !x.fToken || !temPublicos()) return;
  folha('Fotos da limpeza', `<p class="calmo">${esc(x.titulo)} · feita em ${rotData(x.feitaEm || hoje())}${x.fObs ? ` · "${esc(x.fObs)}"` : ''}</p><div class="fotos-grade" id="fotos-grade"><p class="calmo">Carregando as fotos…</p></div>`,
    { rodape: '<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="fechar">Fechar</button></footer>' });
  try {
    const k = await chaves(), fotos = [];
    for (let i = 0; i < Math.min(4, x.fFotos); i++) { try { const r = await api(`/cofre/${k.id}/foto?t=${encodeURIComponent(x.fToken)}&s=${encodeURIComponent(x.reserva)}&i=${i}`, { auth: k.auth }); if (fotoOk(r.foto)) fotos.push(r.foto); } catch (e) { /* uma foto a menos */ } }
    const g = $('#fotos-grade', dlg); if (!g) return;
    g.innerHTML = fotos.length ? fotos.map(f => `<a href="${f}" target="_blank" rel="noopener"><img src="${f}" alt="Foto da limpeza"></a>`).join('') : '<p class="calmo">Não consegui abrir as fotos agora.</p>';
  } catch (e) { const g = $('#fotos-grade', dlg); if (g) g.innerHTML = `<p class="calmo">${esc(e.message)}</p>`; }
}
function textoPortaria(r) {
  const im = imovelPor(r.imovel) || {}, acs = (r.acompanhantes || []).filter(a => a.nome || a.doc);
  return [`Lista de hóspedes: ${im.nome || 'Imóvel'}`, [im.endereco, im.cidade].filter(Boolean).join(' · '), `Entrada ${rotDataBR(r.entrada)}${im.entradaHora ? ` às ${im.entradaHora}` : ''} · Saída ${rotDataBR(r.saida)}${im.saidaHora ? ` às ${im.saidaHora}` : ''}`, '',
    `${r.hospede}${r.doc ? ` · ${r.doc}` : ''} (responsável)`, ...acs.map(a => `${a.nome}${a.doc ? ` · ${a.doc}` : ''}`)].filter(x => x !== undefined).join('\n');
}
function formMensagem(id, pref = '') {
  const r = reservaPor(id); if (!r) return;
  if (!S.mensagens.length) { toast('Crie uma mensagem pronta em Ajustes.'); return; }
  const sugerida = pref || (ehPre(r) ? 'pre' : falta(r) > 0 && r.recebido > 0 ? 'saldo' : r.saida === hoje() ? 'saida' : r.saida < hoje() ? 'obrigado' : difDias(r.entrada, hoje()) <= 2 && r.entrada >= hoje() ? 'chegada' : 'confirma');
  const atual = S.mensagens.find(m => m.id === sugerida) || S.mensagens[0];
  folha(`Mensagem para ${esc(comoChamar(r.hospede))}`, `
    <fieldset class="campo"><legend>Qual mensagem</legend><div class="chips">${radios('modelo', S.mensagens.map(m => [m.id, esc(m.nome)]), atual.id, 'chip')}</div></fieldset>
    ${campo('Texto', `<textarea name="texto" id="msg-texto" rows="9">${esc(preencher(atual.texto, r))}</textarea>`, r.fone ? `Vai abrir a conversa com ${esc(r.fone)}.` : 'Sem telefone anotado: o WhatsApp vai pedir para você escolher o contato.')}
    ${!r.linkH && temPublicos() ? '<p class="dica">A mensagem "Link para o hóspede preencher" cria o link da reserva sozinha.</p>' : ''}`,
  { attrs: `data-form="mensagem" data-id="${r.id}"`, rodape: `<footer class="folha-pe duplo"><button class="btn btn-sec" type="button" data-a="copiar-msg">${ic('copiar')}Copiar</button><a class="btn" href="${esc(linkWhats(r.fone, ''))}" target="_blank" rel="noopener" data-a="abrir-whats" data-id="${r.id}">${ic('balao')}Abrir no WhatsApp</a></footer>` });
}

/* ---------- hóspede ---------- */
function verHospede(chave) {
  const h = listaHospedes().find(x => x.chave === chave); if (!h) return;
  const im = imovelPor(h.imovel), livres = im ? datasLivresTxt(im.id) : '';
  folha(esc(h.nome), `
    <div class="det-topo">${h.voltou ? `<span class="tag tag-ok">${ic('estrela')}Já voltou · ${plural(h.estadias, 'estadia', 'estadias')}</span>` : `<span class="tag">${plural(h.estadias, 'estadia', 'estadias')}</span>`}${h.total > h.pago ? `<span class="tag tag-aviso">${ic('relogio')}Falta ${din0(h.total - h.pago)}</span>` : ''}</div>
    <dl class="fatos">
      <div><dt>Estadias</dt><dd>${h.estadias}</dd></div><div><dt>Noites</dt><dd>${h.noites}</dd></div><div><dt>Total em reservas</dt><dd>${din(h.total)}</dd></div><div><dt>Total pago</dt><dd>${din(h.pago)}</dd></div>${h.fone ? `<div><dt>WhatsApp</dt><dd>${esc(h.fone)}</dd></div>` : ''}${im ? `<div><dt>Última casa</dt><dd>${esc(im.nome)}</dd></div>` : ''}
    </dl>
    ${im && soPlataforma(h) ? `<p class="dica">${avisoPlataforma(h)} Se a pessoa procurar você por conta própria, pode atender.</p>` : im ? `<div class="det-acoes"><a class="btn ${h.voltou ? '' : 'btn-sec'}" href="${esc(linkWhats(h.fone, msgOferta(h, im)))}" target="_blank" rel="noopener" data-a="lic-link-livre">${ic('balao')}Oferecer datas livres</a></div><p class="dica">${livres ? `Noites livres em ${esc(im.nome)} nos próximos 60 dias: ${esc(livres)}.` : `${esc(im.nome)} está com poucas noites livres nos próximos 60 dias.`}</p>` : ''}
    ${campo('Anotações sobre o hóspede', `<textarea name="nota" rows="3" maxlength="600" placeholder="Preferências, combinados, se voltaria a receber">${esc(S.hospedes[chave]?.nota || '')}</textarea>`)}
    <p class="rot rot-solto">Histórico</p>
    <ul class="lista">${h.reservas.map(r => itemReserva(r)).join('')}</ul>`,
  { refazer: () => verHospede(chave), enviar: fd => {
    const nota = String(fd.get('nota') || '').trim();
    mudar(() => { if (nota) S.hospedes[chave] = { nota }; else delete S.hospedes[chave]; }, 'Anotação guardada');
  } });
}
/* "da Casa da Praia", "do Chalé da Serra": a primeira palavra do nome diz se é da ou do. Nome próprio fica com "de". */
function daCasa(nome) {
  const n = String(nome || '').trim(), p = norm(n.split(/\s+/)[0] || '');
  if (!n) return 'da casa';
  if (/^(casa|casinha|chacara|cabana|pousada|suite|fazenda|fazendinha|vila|kitnet|kitinete|quitinete|cobertura|mansao|edicula|barraca|oca|toca)$/.test(p)) return `da ${n}`;
  if (/^(chale|apartamento|ape|apto|ap|flat|studio|estudio|loft|sitio|rancho|sobrado|bangalo|refugio|recanto|duplex|triplex|quarto|hotel|hostel|espaco|cantinho|canto|ninho|lar|condominio|residencial)$/.test(p)) return `do ${n}`;
  return `de ${n}`;
}
/* Airbnb e Booking proíbem chamar para fora quem veio por eles, até para a próxima vez. O convite só vale para quem já reservou direto. */
const soPlataforma = h => !h.direto;
const avisoPlataforma = h => `Só reservou ${h.reservas.some(r => r.canal === 'airbnb') ? 'pelo Airbnb' : 'pelo Booking'}. ${h.reservas.some(r => r.canal === 'airbnb') ? 'O Airbnb' : 'O Booking'} não deixa convidar o hóspede para reservar por fora, nem na próxima vez.`;
/* a mensagem para quem já se hospedou: as noites livres da casa, para ele voltar antes de todo mundo */
function msgOferta(h, im) {
  const livres = datasLivresTxt(im.id), vaos = vaosLivres(im.id, addDias(hoje(), 1), 120);
  const fortes = datasFortes(addDias(hoje(), 1), 5).filter(f => vaos.some(v => v.de <= f.data && f.data < v.ate)).slice(0, 2).map(f => `${f.nome} (${rotData(f.data)})`); // só a data que está mesmo livre
  const eu = String(S.perfil.nome || '').trim().split(/\s+/)[0];
  return `Oi, ${comoChamar(h.nome)}! Tudo bem? Aqui é ${eu ? `${eu}, ` : ''}${daCasa(im.nome)}. Foi muito bom te receber${h.estadias > 1 ? ' de novo' : ''}.\n\n${livres ? `Tenho estas datas livres por aqui: ${livres}.` : 'Os próximos dois meses estão quase cheios, mas posso ver uma data mais para a frente para você.'}${fortes.length ? ` E ainda tenho livre: ${lista(fortes)}.` : ''}\n\nSe quiser voltar, me avisa que eu seguro as datas para você. Reservando direto comigo, sai sem a taxa das plataformas.`;
}
/* a lista de quem já voltou, para oferecer datas vazias */
function folhaRecorrentes() {
  const hs = listaHospedes().filter(h => h.voltou);
  folha('Hóspedes que já voltaram', `<p class="calmo">${hs.length ? `${plural(hs.length, 'pessoa já se hospedou', 'pessoas já se hospedaram')} mais de uma vez. São os primeiros a quem vale oferecer as datas vazias. O convite aparece para quem já reservou direto com você: o Airbnb e o Booking não deixam chamar para fora quem só veio por eles.` : 'Quando alguém se hospedar pela segunda vez, aparece aqui.'}</p>
    ${hs.length ? `<ul class="lista">${hs.map(h => { const im = imovelPor(h.imovel); return `<li class="item hosp-linha"><span class="item-ic">${ic('usuario')}</span><button class="item-txt" type="button" data-a="ver-hospede" data-chave="${esc(h.chave)}"><span class="item-t">${esc(h.nome)}</span><span class="item-s">${plural(h.estadias, 'estadia', 'estadias')} · ${din0(h.total)} · última em ${rotData(h.ultima.entrada)} ${h.ultima.entrada.slice(0, 4)}${im ? ` · ${esc(im.nome)}` : ''}</span></button>${im && soPlataforma(h) ? `<span class="tag">${h.reservas.some(r => r.canal === 'airbnb') ? 'Só pelo Airbnb' : 'Só pelo Booking'}</span>` : im ? `<a class="btn-mini" href="${esc(linkWhats(h.fone, msgOferta(h, im)))}" target="_blank" rel="noopener" data-a="lic-link-livre" aria-label="Oferecer datas livres para ${esc(h.nome)}">${ic('balao')}Oferecer</a>` : ''}</li>`; }).join('')}</ul>` : ''}`,
  { rodape: '<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="fechar">Fechar</button></footer>' });
}

/* ---------- tarefa ---------- */
function formTarefa(id, pre = {}) {
  const x = id ? S.tarefas.find(t => t.id === id) : null;
  const v = x || { titulo: '', tipo: pre.tipo || ui.tarTipo || 'limpeza', imovel: S.imoveis.length === 1 ? S.imoveis[0].id : '', data: hoje(), quem: '', custo: 0 };
  folha(x ? 'Editar tarefa' : 'Nova tarefa', `
    ${campo('O que precisa ser feito', `<input name="titulo" maxlength="120" required value="${esc(v.titulo)}" ${x ? '' : 'autofocus'}>`)}
    <fieldset class="campo"><legend>Tipo</legend><div class="chips">${radios('tipo', Object.entries(TIPOS_TAREFA).map(([k, t]) => [k, ic(t.ic) + t.nome]), v.tipo, 'chip')}</div></fieldset>
    <div class="linha2">${campo('Quando', `<input name="data" type="date" value="${esc(v.data)}">`)}${campo('Imóvel', `<select name="imovel">${opcoesImoveis(v.imovel, 'Nenhum')}</select>`)}</div>
    <div class="linha2">${campo('Quem faz', `<input name="quem" maxlength="60" placeholder="Ex.: Dona Lúcia" value="${esc(v.quem)}">`)}${campo('Custo (R$)', inputValor('custo', v.custo), 'vira despesa ao concluir')}</div>
    ${x && x.fRespEm ? `<p class="ok-linha">${ic('check')}<span>Feita pela faxineira ${emQuando(x.fRespEm)}${x.fFotos ? ` · ${plural(x.fFotos, 'foto', 'fotos')}` : ''}${x.fObs ? ` · "${esc(x.fObs)}"` : ''}.</span>${x.fFotos ? `<button type="button" class="btn-mini" data-a="ver-fotos" data-id="${x.id}">Ver fotos</button>` : ''}</p>` : ''}`,
  { rodape: pe(x ? x.id : '', 'excluir-tarefa'), enviar: fd => {
    const titulo = String(fd.get('titulo') || '').trim();
    if (!titulo) { erro('Escreva o que precisa ser feito.'); return false; }
    const data = fd.get('data') || '';
    if (data && !ehData(data)) { erro('Essa data não existe.'); return false; }
    const dados = { titulo, tipo: TIPOS_TAREFA[fd.get('tipo')] ? fd.get('tipo') : 'outro', imovel: imovelPor(fd.get('imovel')) ? fd.get('imovel') : '', data, quem: String(fd.get('quem') || '').trim(), custo: valorOu0(fd.get('custo')) };
    mudar(() => {
      if (x) { Object.assign(x, dados); const d = S.despesas.find(y => y.tarefa === x.id); if (d) Object.assign(d, { valor: dados.custo, desc: titulo, imovel: dados.imovel, cat: tipoTarefa(dados.tipo).cat, data: diaDaDespesa(x, d.data) }); S.despesas = S.despesas.filter(y => !(y.tarefa === x.id && !y.valor)); }
      else S.tarefas.push({ id: uid(), ...dados, feita: false, feitaEm: null, reserva: '', criada: hoje() });
    }, x ? 'Tarefa atualizada' : 'Tarefa anotada');
  } });
}
/* o dia em que o gasto da tarefa aconteceu: o dia marcado para ela, se já chegou; senão, o dia em que foi feita */
const diaDaDespesa = (x, feita = hoje()) => (ehData(x.data) && x.data <= hoje() ? x.data : ehData(feita) ? feita : hoje());
function alternarTarefa(id) {
  const x = S.tarefas.find(t => t.id === id); if (!x) return;
  const vaiFazer = !x.feita;
  mudar(() => {
    x.feita = vaiFazer; x.feitaEm = vaiFazer ? hoje() : null;
    S.despesas = S.despesas.filter(d => d.tarefa !== x.id);
    if (vaiFazer && x.custo > 0) S.despesas.push({ id: uid(), imovel: x.imovel || '', cat: tipoTarefa(x.tipo).cat, desc: x.titulo, valor: x.custo, data: diaDaDespesa(x), tarefa: x.id });
  }, vaiFazer ? (x.custo > 0 ? `Feita. ${din0(x.custo)} entrou nas despesas.` : 'Tarefa feita') : null);
}

/* ---------- despesas, contas e meta ---------- */
const chipsCat = atual => `<fieldset class="campo"><legend>Categoria</legend><div class="chips">${radios('cat', Object.entries(CATS).map(([k, c]) => [k, ic(c.ic) + c.nome]), atual, 'chip')}</div></fieldset>`;
function formDespesa(id) {
  const d = id ? S.despesas.find(x => x.id === id) : null;
  const v = d || { desc: '', valor: 0, data: mesDe(hoje()) === ui.finMes || ui.aba !== 'financeiro' ? hoje() : `${ui.finMes}-01`, cat: 'manutencao', imovel: S.imoveis.length === 1 ? S.imoveis[0].id : '' };
  folha(d ? 'Editar despesa' : 'Anotar despesa', `
    <div class="linha2">${campo('Valor (R$)', inputValor('valor', v.valor, d ? '' : 'autofocus'))}${campo('Data', `<input name="data" type="date" required value="${esc(v.data)}">`)}</div>
    ${campo('Com o que foi', `<input name="desc" maxlength="100" placeholder="Ex.: conserto da torneira" value="${esc(v.desc)}">`)}
    ${chipsCat(v.cat)}
    ${campo('Imóvel', `<select name="imovel">${opcoesImoveis(v.imovel, 'Geral, sem imóvel')}</select>`)}`,
  { rodape: pe(d ? d.id : '', 'excluir-despesa'), enviar: fd => {
    const valor = valorOu0(fd.get('valor')), data = fd.get('data');
    if (!valor) { erro('Escreva o valor da despesa.'); return false; }
    if (!ehData(data)) { erro('Escolha a data.'); return false; }
    const dados = { valor, data, desc: String(fd.get('desc') || '').trim(), cat: CATS[fd.get('cat')] ? fd.get('cat') : 'outros', imovel: imovelPor(fd.get('imovel')) ? fd.get('imovel') : '' };
    mudar(() => { if (d) Object.assign(d, dados); else S.despesas.push({ id: uid(), ...dados }); }, d ? 'Despesa atualizada' : 'Despesa anotada');
  } });
}
function formConta(id) {
  const c = id ? S.contas.find(x => x.id === id) : null;
  const v = c || { nome: '', valor: 0, dia: 10, cat: 'contas', imovel: S.imoveis.length === 1 ? S.imoveis[0].id : '' };
  folha(c ? 'Editar conta' : 'Nova conta fixa', `
    ${campo('Nome da conta', `<input name="nome" maxlength="60" required placeholder="Ex.: Condomínio" value="${esc(v.nome)}" ${c ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Valor por mês (R$)', inputValor('valor', v.valor))}${campo('Vence todo dia', `<input name="dia" type="number" inputmode="numeric" min="1" max="31" required value="${esc(v.dia)}">`)}</div>
    ${chipsCat(v.cat)}
    ${campo('Imóvel', `<select name="imovel">${opcoesImoveis(v.imovel, 'Geral, sem imóvel')}</select>`)}`,
  { rodape: pe(c ? c.id : '', 'excluir-conta'), enviar: fd => {
    const nome = String(fd.get('nome') || '').trim(), dia = parseInt(fd.get('dia'), 10);
    if (!nome) { erro('Dê um nome à conta.'); return false; }
    if (!(dia >= 1 && dia <= 31)) { erro('O dia do vencimento vai de 1 a 31.'); return false; }
    const dados = { nome, dia, valor: valorOu0(fd.get('valor')), cat: CATS[fd.get('cat')] ? fd.get('cat') : 'outros', imovel: imovelPor(fd.get('imovel')) ? fd.get('imovel') : '' };
    mudar(() => { if (c) Object.assign(c, dados); else S.contas.push({ id: uid(), ...dados, pagos: {} }); }, c ? 'Conta atualizada' : 'Conta cadastrada');
  } });
}
function pagarConta(id, ym = mesDe(hoje())) {
  const c = S.contas.find(x => x.id === id); if (!c) return;
  folha(`Pagar ${esc(c.nome)}`, `
    <p class="calmo">${esc(nomeImovel(c.imovel))} · ${maiuscula(rotMes(ym))} · vence dia ${c.dia}</p>
    <div class="linha2">${campo('Valor pago (R$)', inputValor('valor', c.valor, 'autofocus'))}${campo('Pago em', `<input name="data" type="date" required value="${hoje()}">`)}</div>`,
  { botao: 'Marcar como paga', enviar: fd => {
    const valor = valorOu0(fd.get('valor')), data = fd.get('data');
    if (!valor) { erro('Escreva o valor pago.'); return false; }
    if (!ehData(data)) { erro('Escolha a data do pagamento.'); return false; }
    // a despesa conta no mês da conta, mesmo paga antes ou depois: a conta de novembro paga em dezembro é despesa de novembro
    const noMes = mesDe(data) === ym ? data : vencimento(c, ym);
    mudar(() => { const d = { id: uid(), imovel: c.imovel || '', cat: c.cat, desc: c.nome, valor, data: noMes, conta: c.id, ...(noMes !== data ? { pagoEm: data } : {}) }; S.despesas.push(d); c.pagos[ym] = d.id; }, `${c.nome} paga. Entrou nas despesas de ${rotMes(ym)}.`);
  } });
}
function formMeta() {
  folha('Meta de faturamento', `${campo('Quanto você quer fazer em reservas por mês (R$)', inputValor('meta', S.perfil.meta, 'autofocus'), 'Deixe vazio para não usar meta.')}`,
    { enviar: fd => { const v = valorOu0(fd.get('meta')); mudar(() => { S.perfil.meta = v; }, v ? 'Meta guardada' : 'Meta removida'); } });
}

/* ---------- preços, mensagens, checklists, taxas e perfil ---------- */
function formEpoca(id, pre = {}) {
  const e = id ? S.epocas.find(x => x.id === id) : null;
  const v = e || { nome: pre.nome || '', inicio: pre.inicio || '', fim: pre.fim || '', diaria: 0, imovel: '' };
  folha(e ? 'Editar preço' : 'Preço por época', `
    ${campo('Nome', `<input name="nome" maxlength="60" required placeholder="Ex.: Réveillon, alta temporada" value="${esc(v.nome)}" ${e || pre.nome ? '' : 'autofocus'}>`)}
    <div class="linha2">${campo('Da noite de', `<input name="inicio" type="date" required value="${esc(v.inicio)}">`)}${campo('Até a noite de', `<input name="fim" type="date" required value="${esc(v.fim)}">`)}</div>
    <div class="linha2">${campo('Diária nesta época (R$)', inputValor('diaria', v.diaria, pre.nome ? 'autofocus' : ''))}${campo('Vale para', `<select name="imovel">${opcoesImoveis(v.imovel, 'Todos os imóveis')}</select>`)}</div>`,
  { rodape: pe(e ? e.id : '', 'excluir-epoca'), enviar: fd => {
    const nome = String(fd.get('nome') || '').trim(), inicio = fd.get('inicio'), fim = fd.get('fim'), diaria = valorOu0(fd.get('diaria'));
    if (!nome) { erro('Dê um nome para a época.'); return false; }
    if (!ehData(inicio) || !ehData(fim) || fim < inicio) { erro('Confira as datas: o fim precisa ser depois do começo.'); return false; }
    if (!diaria) { erro('Escreva a diária desta época.'); return false; }
    const dados = { nome, inicio, fim, diaria, imovel: imovelPor(fd.get('imovel')) ? fd.get('imovel') : '' };
    mudar(() => { if (e) Object.assign(e, dados); else S.epocas.push({ id: uid(), ...dados }); }, e ? 'Preço atualizado' : 'Preço guardado');
  } });
}
function formModelo(id) {
  const m = id ? S.mensagens.find(x => x.id === id) : null, v = m || { nome: '', texto: '' };
  folha(m ? 'Editar mensagem' : 'Nova mensagem pronta', `
    ${campo('Nome', `<input name="nome" maxlength="60" required placeholder="Ex.: Senha do Wi-Fi" value="${esc(v.nome)}" ${m ? '' : 'autofocus'}>`)}
    ${campo('Texto', `<textarea name="texto" rows="9" required>${esc(v.texto)}</textarea>`, 'O painel troca sozinho: {nome}, {imovel}, {entrada}, {saida}, {hora_entrada}, {hora_saida}, {noites}, {total}, {recebido}, {falta}, {sinal}, {prazo}, {caucao}, {datas_livres}, {endereco} e {pix}.')}`,
  { rodape: pe(m ? m.id : '', 'excluir-modelo'), enviar: fd => {
    const nome = String(fd.get('nome') || '').trim(), texto = String(fd.get('texto') || '').trim();
    if (!nome || !texto) { erro('Preencha o nome e o texto da mensagem.'); return false; }
    mudar(() => { if (m) Object.assign(m, { nome, texto }); else S.mensagens.push({ id: uid(), nome, texto }); }, m ? 'Mensagem atualizada' : 'Mensagem guardada');
  } });
}
function formChecklist(lado) {
  const k = lado === 'saida' ? 'saida' : 'entrada';
  folha(k === 'entrada' ? 'Checklist de entrada' : 'Checklist de saída', `${campo('Um item por linha', `<textarea name="itens" rows="9" autofocus>${esc(S.checklist[k].join('\n'))}</textarea>`, 'Vale para todas as reservas. O que já foi marcado continua marcado.')}`,
    { enviar: fd => { const itens = [...new Set(String(fd.get('itens') || '').split('\n').map(x => x.trim()).filter(Boolean))].slice(0, 30); mudar(() => { S.checklist[k] = itens; }, 'Checklist guardado'); } });
}
function formTaxas() {
  folha('Taxas das plataformas', `<p class="calmo">Quanto cada canal fica de cada reserva, em porcentagem. Serve para sugerir a taxa quando você anota uma reserva.</p>
    <p class="calmo"><b>Airbnb:</b> 16% é a taxa única do anfitrião, que o Airbnb adotou no Brasil em 2026. Se a sua conta ainda está na taxa dividida (o hóspede paga uma parte), use 4%. <b>Booking:</b> 15% é o padrão. No programa Preferencial, 18%.</p>
    <p class="calmo">Na dúvida, confira o valor no extrato de pagamentos de cada plataforma.</p>
    <div class="linha2">${Object.entries(CANAIS).map(([k, c]) => campo(`${c.nome} (%)`, `<input name="${k}" inputmode="decimal" value="${String(S.taxas[k] || 0).replace('.', ',')}">`)).join('')}</div>`,
  { enviar: fd => {
    const novo = {};
    for (const k of Object.keys(CANAIS)) { const v = lerValor(fd.get(k)); novo[k] = Number.isFinite(v) && v >= 0 && v <= 100 ? v : 0; }
    mudar(() => { S.taxas = novo; }, 'Taxas guardadas');
  } });
}
function formPerfil() {
  folha('Você', `
    ${campo('Seu nome', `<input name="nome" maxlength="40" autocomplete="given-name" value="${esc(S.perfil.nome)}">`)}
    <div class="linha2">${campo('Chave Pix', `<input name="pix" maxlength="80" placeholder="Vai na mensagem de cobrança" value="${esc(S.perfil.pix)}">`)}${campo('Seu WhatsApp', `<input name="fone" type="tel" inputmode="tel" maxlength="20" placeholder="(11) 90000-0000" value="${esc(S.perfil.fone || '')}">`, 'vai nas páginas do hóspede e da faxineira')}</div>`,
  { enviar: fd => { mudar(() => { S.perfil.nome = String(fd.get('nome') || '').trim(); S.perfil.pix = String(fd.get('pix') || '').trim(); S.perfil.fone = String(fd.get('fone') || '').trim(); }, 'Guardado', false); } });
}

/* ---------- calendário do Airbnb e do Booking (.ics) ---------- */
function lerICS(txt) {
  const linhas = String(txt || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'), eventos = [];
  let ev = null;
  const dataDe = v => { const m = /(\d{4})(\d{2})(\d{2})/.exec(v || ''); return m ? `${m[1]}-${m[2]}-${m[3]}` : ''; };
  for (const l of linhas) {
    if (/^BEGIN:VEVENT/i.test(l)) ev = {};
    else if (/^END:VEVENT/i.test(l)) { if (ev && ehData(ev.entrada) && ehData(ev.saida) && ev.saida > ev.entrada) eventos.push(ev); ev = null; }
    else if (ev) {
      const i = l.indexOf(':'); if (i < 0) continue;
      const chave = l.slice(0, i).split(';')[0].toUpperCase(), valor = l.slice(i + 1).trim();
      if (chave === 'DTSTART') ev.entrada = dataDe(valor);
      else if (chave === 'DTEND') ev.saida = dataDe(valor);
      else if (chave === 'UID') ev.uid = valor;
      else if (chave === 'SUMMARY') ev.resumo = valor.replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
    }
  }
  return eventos;
}
let icsLido = null;
function formImportarICS() {
  if (!S.imoveis.length) { formImovel(); return; }
  icsLido = null;
  folha('Trazer um calendário', `
    <p class="calmo">No Airbnb: Calendário › Disponibilidade › Conectar calendários › Exportar. No Booking: Calendário › Sincronizar calendários › Exportar. Abra o link que eles dão para baixar o arquivo .ics e escolha ele aqui.</p>
    ${S.imoveis.length > 1 ? campo('De qual imóvel', `<select name="imovel">${opcoesImoveis(S.imoveis[0].id)}</select>`) : `<input type="hidden" name="imovel" value="${S.imoveis[0].id}">`}
    <fieldset class="campo"><legend>De onde vem</legend>${chipsCanal('airbnb', ['airbnb', 'booking', 'outro'])}</fieldset>
    ${campo('Arquivo do calendário', `<input type="file" id="arq-ics" accept=".ics,text/calendar">`)}
    <p class="dica" id="ics-previa" hidden></p>`,
  { attrs: 'data-form="ics"', botao: 'Trazer para o painel', enviar: fd => {
    if (!icsLido) { erro('Escolha o arquivo .ics que você baixou.'); return false; }
    const p = planoICS(icsLido, fd.get('imovel'), fd.get('canal'));
    if (!p.novos.length && !p.mudaram.length) { erro('Nada novo para trazer: o painel já tem esses períodos.'); return false; }
    mudar(() => {
      for (const n of p.novos) S.reservas.push(n);
      for (const [r, ev] of p.mudaram) { r.entrada = ev.entrada; r.saida = ev.saida; const lim = limpezaDa(r); if (lim && !lim.feita) lim.data = ev.saida; }
      const d = [...p.novos, ...p.mudaram.map(x => x[0])].map(r => r.entrada).sort()[0];
      if (d && d >= hoje()) { ui.mes = mesDe(d); ui.calScroll = null; }
    }, `${plural(p.novos.length, 'período novo', 'períodos novos')}${p.mudaram.length ? ` e ${plural(p.mudaram.length, 'data atualizada', 'datas atualizadas')}` : ''}`);
  } });
}
function planoICS(eventos, imovel, canal, fonte = '') {
  const corte = `${addMes(mesDe(hoje()), -1)}-01`, novos = [], mudaram = [], ligar = []; let iguais = 0, antigos = 0;
  const nomeCanal = (CANAIS[canal] || CANAIS.outro).nome;
  // bloqueio que só repete reservas que já estão no painel (o eco do link do painel na plataforma) não entra
  const coberto = (de, ate) => { for (let d = de; d < ate; d = addDias(d, 1)) if (!S.reservas.some(x => ativa(x) && x.imovel === imovel && (!fonte || x.fonte !== fonte) && x.entrada <= d && d < x.saida)) return false; return true; };
  for (const ev of eventos) {
    if (ev.saida < corte) { antigos++; continue; }
    const id = ev.uid || `${ev.entrada}/${ev.saida}`;
    const bloqueio = canal !== 'booking' && /not available|unavailable|blocked|indispon|bloque/i.test(ev.resumo || '');
    let r = S.reservas.find(x => x.imovel === imovel && x.uid === id);
    if (r) { if (r.entrada !== ev.entrada || r.saida !== ev.saida) mudaram.push([r, ev]); else iguais++; continue; }
    r = S.reservas.find(x => x.imovel === imovel && ativa(x) && x.entrada === ev.entrada && x.saida === ev.saida);
    if (r) { iguais++; if (fonte && !r.uid && !bloqueio && !r.bloqueio && r.canal === canal) ligar.push([r, id]); continue; }
    if (bloqueio && coberto(ev.entrada, ev.saida)) { iguais++; continue; }
    const generico = !ev.resumo || /^(reserved|reservado|closed|booked|airbnb|booking)\b/i.test(ev.resumo);
    const nova = { id: 'ics-' + hashTexto(`${imovel}|${id}`), uid: id, imovel, hospede: bloqueio ? `Bloqueado no ${nomeCanal}` : generico ? `Reserva ${nomeCanal}` : ev.resumo.slice(0, 80), fone: '', canal: CANAIS[canal] ? canal : 'outro', entrada: ev.entrada, saida: ev.saida, pessoas: 0, total: 0, taxa: 0, recebido: 0, obs: '', status: 'confirmada', bloqueio, chkE: {}, chkS: {}, msgs: [], criada: hoje() };
    if (fonte) nova.fonte = fonte;
    if (S.reservas.some(x => x.id === nova.id) || novos.some(x => x.id === nova.id)) nova.id = uid();
    novos.push(nova);
  }
  return { novos, mudaram, ligar, iguais, antigos };
}
function previaICS(f) {
  const el = $('#ics-previa', f); if (!el || !icsLido) return;
  const p = planoICS(icsLido, f.elements.imovel.value, f.elements.canal.value);
  const partes = [plural(p.novos.length, 'período novo', 'períodos novos')];
  if (p.mudaram.length) partes.push(plural(p.mudaram.length, 'com data diferente', 'com datas diferentes'));
  if (p.iguais) partes.push(`${p.iguais} que o painel já tem`);
  if (p.antigos) partes.push(`${p.antigos} antigos, que ficam de fora`);
  el.textContent = icsLido.length ? `Encontrei ${partes.join(', ')}. Depois de trazer, abra cada reserva para completar nome e valor.` : 'Não encontrei nenhum período neste arquivo. Confira se é o .ics do calendário.';
  el.classList.toggle('erro', !icsLido.length); el.hidden = false;
}

/* ---------- conta: telas ---------- */
function blocoNuvem() {
  if (MODO_TESTE) return bloco('Sua conta', `<p class="calmo">${SEM_NUVEM_TESTE}</p>`);
  if (!nuvem) {
    return bloco('Sua conta', `<p class="calmo">No seu painel, você entra com o seu e-mail em qualquer celular ou computador e não perde nada se trocar de aparelho${infoServidor?.ia ? '. Ele também fecha as datas no Airbnb e no Booking e escreve o resumo do dia com IA' : '. Ele também fecha as datas no Airbnb e no Booking'}.</p>
      <p class="nota-ic">${ic('cadeado')}<span>${codigoLigado() ? 'Os dados ficam cifrados na sua conta. Para entrar, chega um código no seu e-mail.' : 'Os dados vão cifrados com a sua senha.'}</span></p>
      <div class="botoes">${codigoLigado() ? (S.exemplo ? '' : `<button class="btn" type="button" data-a="entrar-email">${ic('usuario')}Entrar com e-mail</button>`) : `${S.exemplo ? '' : `<button class="btn" type="button" data-a="criar-conta">${ic('usuario')}Criar conta</button>`}<button class="btn btn-sec" type="button" data-a="entrar-conta">${ic('chave')}Já tenho conta</button>`}</div>
      ${S.exemplo ? '<p class="dica">Para criar a conta com os seus dados, toque antes em Começar o meu painel.</p>' : ''}`);
  }
  const e = estadoNuvem();
  const ia = S.perfil.ia === false ? 'Desligado' : !infoServidor ? 'Conferindo…' : infoServidor.ia ? 'Ligado. Escreve o resumo do Início uma vez por dia.' : 'Ainda não ligado no servidor';
  const estado = `<p id="nuvem-estado" class="estado-nuvem e-${e.k}" role="status"><i aria-hidden="true"></i><span>${esc(e.txt)}</span></p>`;
  const linhaIA = `<ul class="lista"><li><button class="item" type="button" data-a="ia-config"><span class="item-ic">${ic('brilho')}</span><span class="item-txt"><span class="item-t">Resumo do dia com IA</span><span class="item-s">${esc(ia)}</span></span>${ic('dir', 'seta')}</button></li></ul>`;
  if (nuvem.email) {
    return bloco('Sua conta', `${estado}
      <p class="calmo">Você entrou como <b class="conta-email">${esc(nuvem.email)}</b>.${nuvem.pausa ? '' : nuvem.codigoOk || codigoLigado() ? ' Para abrir o painel em outro celular ou no computador, entre com esse e-mail: chega um código nele.' : ' Para abrir o painel em outro celular ou no computador, entre com esse e-mail e a senha.'}</p>
      <div class="botoes">${nuvem.pausa ? `<button class="btn" type="button" data-a="reentrar">${ic('chave')}Entrar de novo</button>`
        : `<button class="btn btn-sec" type="button" data-a="sincronizar">${ic('atualizar')}Sincronizar agora</button>${nuvem.semSenha ? '' : `<button class="btn btn-sec" type="button" data-a="trocar-senha">${ic('cadeado')}Trocar a senha</button><button class="btn btn-sec" type="button" data-a="${nuvem.rec === false ? 'criar-chave-rec' : 'ver-chave-rec'}">${ic('chave')}${nuvem.rec === false ? 'Criar a chave de recuperação' : 'Chave de recuperação'}</button>`}`}</div>
      ${nuvem.rec === false && !nuvem.pausa && !nuvem.semSenha && !nuvem.codigoOk ? '<p class="dica erro">Sua conta ainda não tem chave de recuperação. Sem ela, quem esquece a senha perde o acesso.</p>' : ''}
      ${linhaIA}
      <div class="botoes"><button class="btn-mini" type="button" data-a="sair-conta">${ic('sai')}Sair deste aparelho</button>${nuvem.pausa ? '' : '<button class="btn-mini perigo" type="button" data-a="apagar-nuvem">Apagar a conta</button>'}</div>`);
  }
  return bloco('Nuvem e outros aparelhos', `${estado}
    <p class="calmo">Este aparelho está ligado à sua conta. Para abrir o painel em outro celular ou no computador, use o código.</p>
    <div class="botoes"><button class="btn btn-sec" type="button" data-a="ver-codigo">${ic('chave')}Ver o código</button><button class="btn btn-sec" type="button" data-a="sincronizar">${ic('atualizar')}Sincronizar agora</button></div>
    ${linhaIA}
    <p class="dica conta-passar">Prefere entrar com e-mail e senha, sem o código? <button type="button" class="link" data-a="migrar-conta">Passar para e-mail e senha</button></p>`);
}
/* o convite no Início, para quem liberou o painel e ainda não tem conta */
function conviteConta() {
  if (S.exemplo || !nuvem?.email || nuvem.pausa || nuvem.rec !== false) return '';
  return `<section class="passo passo-cal passo-conta"><span class="passo-ic">${ic('cadeado')}</span><h2>Crie a sua chave de recuperação</h2>
    <p>Se um dia você esquecer a senha, é com ela que você entra de novo sem perder nada. Leva um minuto.</p>
    <div class="botoes"><button class="btn" type="button" data-a="criar-chave-rec">${ic('chave')}Criar a chave</button></div></section>`;
}
/* como está a ligação de um imóvel com as plataformas */
function estadoCal(im) {
  const st = lerCalStatus(), cs = im.calendarios || [], xs = cs.map(c => st[c.id] || {});
  return { cs, ok: Math.max(0, ...xs.map(x => x.ok || 0)), comErro: xs.filter(x => x.erro).length, canais: [...new Set(cs.map(c => (CANAIS[c.canal] || CANAIS.outro).nome))] };
}
const semCalendario = () => S.imoveis.filter(im => !(im.calendarios || []).length);
function blocoCalendarios() {
  const linhas = S.imoveis.map(im => {
    const e = estadoCal(im);
    const sub = !e.cs.length ? 'Nenhum calendário ligado' : [lista(e.canais), e.comErro ? plural(e.comErro, 'com problema', 'com problema') : e.ok ? `atualizado ${quando(e.ok)}` : 'ainda não buscado', im.agenda && nuvem ? 'fecha as datas nas plataformas' : ''].filter(Boolean).join(' · ');
    return `<li><button class="item" type="button" data-a="ver-calendarios" data-id="${im.id}"><span class="item-ic">${ic('calendario')}</span><span class="item-txt"><span class="item-t">${esc(im.nome)}</span><span class="item-s">${sub}</span></span>${ic('dir', 'seta')}</button></li>`;
  }).join('');
  return bloco('Airbnb e Booking na agenda', `<p class="calmo">Cole uma vez o link do calendário de cada plataforma. O painel busca as reservas sozinho, sempre que você abre e a cada 30 minutos. E cada casa tem o seu <b>calendário de saída</b>: um link com tudo o que está reservado ou bloqueado aqui, para colar no Airbnb, no Booking e no Google Agenda e fechar as datas lá também.</p>
    ${linhas ? `<ul class="lista">${linhas}</ul>` : ''}
    <div class="botoes"><button class="btn-mini" type="button" data-a="importar-ics">${ic('subir')}Trazer um arquivo .ics</button></div>`);
}
/* o convite no Início e a linha de estado no Calendário */
function conviteCalendarios() {
  if (S.exemplo || !S.imoveis.length || S.perfil.semCal || !semCalendario().length) return '';
  const im = semCalendario()[0], varios = S.imoveis.length > 1;
  return `<section class="passo passo-cal"><span class="passo-ic">${ic('link')}</span><h2>Ligue o Airbnb e o Booking à agenda</h2>
    <p>Você cola o link de cada plataforma uma vez${varios ? `, começando por ${esc(im.nome)}` : ''}. Depois disso, as reservas entram sozinhas, já com a cor de onde vieram.</p>
    <div class="botoes"><button class="btn" type="button" data-a="ver-calendarios" data-id="${im.id}">${ic('link')}Ligar agora</button><button class="btn btn-sec" type="button" data-a="sem-plataformas">Não uso essas plataformas</button></div></section>`;
}
function estadoCalendarios() {
  if (!S.imoveis.length) return '';
  if (S.exemplo) return `<p class="cal-estado"><span>${ic('link')}No seu painel, as reservas do Airbnb e do Booking entram sozinhas aqui.</span><button class="btn-mini" type="button" data-a="ver-calendarios" data-id="${S.imoveis[0].id}">Ver como liga</button></p>`;
  const es = S.imoveis.map(estadoCal), ligados = es.filter(e => e.cs.length), ok = Math.max(0, ...es.map(e => e.ok)), erros = soma(es, e => e.comErro);
  const alvo = (semCalendario()[0] || S.imoveis[0]).id;
  if (!ligados.length) return `<p class="cal-estado"><span>${ic('link')}Airbnb e Booking ainda não estão ligados à agenda.</span><button class="btn-mini" type="button" data-a="ver-calendarios" data-id="${alvo}">Ligar</button></p>`;
  const canais = lista([...new Set(ligados.flatMap(e => e.canais))]);
  return `<p class="cal-estado ${erros ? 'erro' : ''}"><span>${ic(erros ? 'alerta' : 'atualizar')}${canais}: ${erros ? `${plural(erros, 'calendário', 'calendários')} com problema` : buscandoCal ? 'buscando…' : ok ? `atualizado ${quando(ok)}` : 'ainda não buscado'}${semCalendario().length ? ` · ${plural(semCalendario().length, 'imóvel sem ligação', 'imóveis sem ligação')}` : ''}</span>
    <button class="btn-mini" type="button" data-a="cal-buscar" ${buscandoCal ? 'disabled' : ''}>Atualizar</button><button class="btn-mini" type="button" data-a="ver-calendarios" data-id="${alvo}">Ligações</button></p>`;
}
function verCodigo(novo = false) {
  if (!nuvem) return;
  const c = fmtCodigo(nuvem.codigo);
  const txt = `Código do painel do imóvel: ${c}\nPara abrir em outro aparelho: ${linkConvite()}`;
  folha(novo ? 'Nuvem ligada' : 'Código da sua conta', `
    ${novo ? '<p class="calmo">Pronto: o painel deste aparelho já está guardado na nuvem, cifrado. Agora guarde o código abaixo.</p>' : ''}
    <p class="codigo-grande" id="codigo-conta">${c}</p>
    <p class="calmo">Com ele você abre o painel em outro celular ou no computador. Quem tiver o código vê e muda tudo, então não mande para outras pessoas. Se perder o código e os aparelhos, não tem como recuperar.</p>
    <div class="botoes"><button class="btn btn-sec" type="button" data-a="copiar-codigo">${ic('copiar')}Copiar código</button><button class="btn btn-sec" type="button" data-a="copiar-convite">${ic('link')}Copiar link</button></div>
    <div class="botoes"><a class="btn btn-sec" href="${esc(linkWhats('', txt))}" target="_blank" rel="noopener">${ic('balao')}Mandar para mim no WhatsApp</a></div>
    ${novo ? '' : `<p class="rot rot-solto">Este aparelho</p><div class="botoes"><button class="btn-mini" type="button" data-a="desligar-nuvem">Desligar este aparelho</button><button class="btn-mini perigo" type="button" data-a="apagar-nuvem">Apagar a conta da nuvem</button></div>`}`,
  { rodape: `<footer class="folha-pe"><button class="btn largo" type="button" data-a="fechar">${novo ? 'Já guardei o código' : 'Pronto'}</button></footer>` });
}
const JUNTAR_OU_TROCAR = `<fieldset class="campo"><legend>E o que já está neste aparelho?</legend><div class="opcs-col">${radios('modo', [['juntar', '<b>Juntar</b> com o que está na conta'], ['substituir', '<b>Trocar</b> pelo que está na conta (o deste aparelho some)']], 'juntar', 'opc-linha')}</div></fieldset>`;
function depoisDeEntrar(opc) { // também é chamada direto como resposta de enviarConta, que passa o resultado: por isso { aviso: false } e não um sim/não solto
  fechar(); irPara('inicio');
  if (opc?.aviso !== false) toast('Pronto. Este aparelho está na sua conta.');
  agendarSinc(300);
  conferirServidor().then(() => { render(); atualizarCalendarios().catch(() => {}); pedirResumoIA(); });
}
/* as folhas da conta deixam o navegador oferecer para guardar a senha (as outras folhas não têm preenchimento automático) */
function folhaConta(titulo, corpo, opcoes) {
  if (MODO_TESTE) { folha('Versão de teste', `<p class="calmo">${SEM_NUVEM_TESTE}</p>`, { rodape: `<footer class="folha-pe"><a class="btn largo" href="${RAIZ_APP}">Ir para o painel de verdade</a></footer>` }); return; }
  folha(titulo, corpo, opcoes);
  $('#folha-form', dlg).setAttribute('autocomplete', 'on');
}
const campoEmail = (extra = '') => campo('E-mail', `<input name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="120" placeholder="voce@exemplo.com" ${extra}>`);
const emailFixo = () => `<input name="email" type="email" autocomplete="username" value="${esc(nuvem.email)}" readonly hidden>`; // para o navegador guardar a senha no e-mail certo
const campoSenha = (rot, nome, auto, dica = '') => campo(rot, `<input name="${nome}" type="password" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="100">`, dica);
const MOSTRAR_SENHA = '<label class="marcar"><input type="checkbox" data-a="ver-senha"><span>Mostrar a senha</span></label>';
const notaSenha = () => `<p class="nota-ic nota-senha">${ic('cadeado')}<span><b>Guarde bem a senha.</b> É ela que cifra os seus dados, então ninguém mais consegue ler. Se esquecer, você entra de novo com a chave de recuperação, que fica em Ajustes. Perdeu as duas? Chame no WhatsApp que a gente confere que a conta é sua e te manda a chave.</span></p>`;
const enderecoPainel = () => (location.host + location.pathname).replace(/\/(index\.html)?$/, '');
/* confere e-mail e senha nova de uma folha; devolve os dois ou mostra o que falta */
function lerSenhaNova(fd, email) {
  const senha = String(fd.get('senha') || ''), ruim = senhaRuim(senha, email);
  if (ruim) { erro(ruim); return ''; }
  if (senha !== String(fd.get('senha2') || '')) { erro('As duas senhas não estão iguais. Digite de novo.'); return ''; }
  return senha;
}
/* enquanto o pedido vai, o botão da folha espera; se der errado, volta e mostra o motivo */
function enviarConta(f, rotEspera, promessa, deuCerto) {
  const btn = $('button[type="submit"]', f), rot = btn.textContent;
  btn.disabled = true; btn.textContent = rotEspera;
  promessa.then(deuCerto, e => {
    if (e.semConta) { fechar(); render(); folha('Falta um passo', `<p class="calmo">${esc(e.message)}</p>`, { rodape: '<footer class="folha-pe"><button class="btn largo" type="button" data-a="fechar">Entendi</button></footer>' }); return; }
    if (!dlg.contains(btn)) { toast(e.message); return; }
    btn.disabled = false; btn.textContent = rot; erro(e.message);
  });
  return false;
}
/* motivo "agenda": a conta está sendo criada porque o link do painel precisa dela. migrar: a conta do código vira esta. */
/* as folhas de entrar com o e-mail: o e-mail, o código, e (uma vez, nas contas antigas) a senha */
let codigoCtx = null;
function formEntrar({ inicio = false, email = '' } = {}) {
  if (S.exemplo) inicio = true; // do exemplo, a conta nasce com um painel novo
  const perguntar = S.imoveis.length > 0 && !S.exemplo && !S.boasVindas;
  folhaConta('Entrar com o e-mail', `<p class="calmo">Digite o seu e-mail: a gente manda um código de 6 números para ele e você entra. Se ainda não tem conta, ela é criada na hora, sem senha.</p>
    ${inicio ? '<label class="campo campo-nome"><span>Como podemos te chamar? <small>Opcional</small></span><input name="nome" autocomplete="given-name" maxlength="40" placeholder="Seu nome"></label>' : ''}
    ${campoEmail(email ? `value="${esc(email)}" autofocus` : 'autofocus')}
    ${perguntar ? JUNTAR_OU_TROCAR : ''}
    <p class="conta-outro"><button type="button" class="link" data-a="entrar-senha" data-inicio="${inicio ? '1' : ''}">Prefiro entrar com a senha</button></p>`,
  { botao: 'Mandar o código', attrs: 'data-form="entrar-pedir"', enviar: (fd, f) => {
    const em = limparEmail(fd.get('email'));
    if (!em) { erro('Confira o e-mail. Ele tem este formato: nome@exemplo.com'); return false; }
    const nome = String(fd.get('nome') || '').trim(), modo = perguntar ? String(fd.get('modo') || 'juntar') : 'substituir';
    const pedido = pedirCodigo(em).then(() => 'codigo', e => { if (!e.semCodigo) throw e; if (inicio) formCriarConta({ inicio: true }); else formEntrarConta(em); toast(e.message); return 'senha'; });
    return enviarConta(f, 'Mandando o código…', pedido, r => { if (r === 'codigo') formCodigo({ email: em, inicio, nome, modo, assinou: !!email && em === limparEmail(email) }); });
  } });
}
function formCodigo(ctx) {
  codigoCtx = ctx;
  folhaConta('Digite o código', `<p class="calmo">Mandei um código de 6 números para <b class="conta-email">${esc(ctx.email)}</b>. Ele vale por 10 minutos. Não chegou? Olhe a caixa de spam.</p>
    <input name="email" type="email" autocomplete="username" value="${esc(ctx.email)}" readonly hidden>
    ${campo('Código', `<input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" class="codigo-num" placeholder="000 000" autofocus>`)}
    <p class="conta-outro"><button type="button" class="link" data-a="codigo-reenviar">Mandar outro código</button> · <button type="button" class="link" data-a="codigo-voltar">Trocar o e-mail</button></p>`,
  { botao: 'Entrar', attrs: 'data-form="entrar-codigo"', enviar: (fd, f) => {
    const codigo = String(fd.get('codigo') || '').replace(/\D/g, '');
    if (codigo.length !== 6) { erro('O código tem 6 números.'); return false; }
    return enviarConta(f, 'Entrando…', confirmarCodigo({ ...ctx, codigo }), r => depoisDoCodigo(r, ctx));
  } });
}
function depoisDoCodigo(r, ctx) {
  if (r.precisaSenha) return formSenhaUmaVez(ctx);
  if (r.nova) {
    fechar(); irPara(areaV() ? 'v-inicio' : 'inicio');
    salvar().then(() => conferirLicenca()).then(() => render());
    toast('Conta criada. Você entra com este e-mail em qualquer celular ou computador.');
    agendarSinc(300); conferirServidor().then(() => { if (!dlg.open) render(); pedirResumoIA(); });
    tourSeFaltar();
    return;
  }
  depoisDeEntrar({ aviso: !ctx.assinou });
  if (ctx.assinou) boasVindasAssinante(); // entrou pelo código logo depois de assinar na página de vendas
}
function formSenhaUmaVez(ctx) {
  folhaConta('Só desta vez: a senha', `<p class="calmo">Esta conta ainda entra com senha. Digite a senha uma vez: a partir daí, o código do e-mail basta, em qualquer aparelho.</p>
    <input name="email" type="email" autocomplete="username" value="${esc(ctx.email)}" readonly hidden>
    ${campoSenha('Senha', 'senha', 'current-password')}
    ${MOSTRAR_SENHA}
    <p class="conta-outro"><button type="button" class="link" data-a="esqueci-senha">Esqueci a senha</button></p>`,
  { botao: 'Entrar', attrs: 'data-form="entrar-conta"', enviar: (fd, f) => {
    const senha = String(fd.get('senha') || '');
    if (!senha) { erro('Digite a senha.'); return false; }
    return enviarConta(f, 'Entrando…', entrarComEmail(ctx.email, senha, ctx.modo).then(() => garantirMestreServ({ forcar: true }).catch(() => {})), depoisDeEntrar);
  } });
}
/* os botões de entrar: com o código ligado no servidor, um botão só; sem ele, criar conta e já tenho conta */
function botoesEntrar(onde) {
  if (MODO_TESTE) return `<p class="dica">${SEM_NUVEM_TESTE}</p>`;
  if (codigoLigado()) return `<button class="btn largo" type="button" data-a="entrar-email" data-inicio="${onde === 'inicio' ? '1' : ''}">${ic('usuario')}Entrar com e-mail</button>${onde === 'inicio' ? '' : '<p class="bvt-dica">Se ainda não tem conta, ela é criada na hora. Sem senha: chega um código no seu e-mail.</p>'}`;
  return onde === 'inicio' ? `<button class="btn largo" type="button" data-a="criar-conta-inicio">${ic('usuario')}Criar minha conta</button>`
    : `<button class="btn largo" type="button" data-a="criar-conta">${ic('usuario')}Criar minha conta</button><button class="btn btn-sec largo" type="button" data-a="entrar-conta">${ic('chave')}Já tenho conta</button>`;
}
function formCriarConta({ depois = null, motivo = '', migrar = false, inicio = false } = {}) {
  if (S.exemplo && !inicio) { toast('Comece o seu painel antes de criar a conta: o exemplo não vai para a conta.'); return; }
  const abre = inicio ? 'Com a conta, o painel fica guardado e você entra com e-mail e senha em qualquer celular ou computador.'
    : migrar ? 'Você passa a entrar com e-mail e senha, e o código de 20 letras deixa de valer. Nos outros aparelhos, vai ser preciso entrar de novo, já com eles.'
    : motivo === 'agenda' ? 'O link do painel precisa da sua conta para ficar no ar. Crie agora: com ela, o painel também fica guardado e abre em qualquer celular ou computador.'
    : 'Com a conta, o painel fica guardado e você entra com e-mail e senha em qualquer celular ou computador.';
  folhaConta(migrar ? 'Passar para e-mail e senha' : 'Criar a sua conta', `<p class="calmo">${abre}</p>
    ${inicio ? '<label class="campo campo-nome"><span>Como podemos te chamar? <small>Opcional</small></span><input name="nome" autocomplete="given-name" maxlength="40" placeholder="Seu nome"></label>' : ''}
    ${campoEmail(inicio ? '' : 'autofocus')}
    ${campoSenha('Crie uma senha', 'senha', 'new-password', 'Com 8 letras ou números, ou mais.')}
    ${campoSenha('Repita a senha', 'senha2', 'new-password')}
    ${MOSTRAR_SENHA}
    ${notaSenha()}`,
  { botao: migrar ? 'Passar para e-mail e senha' : 'Criar conta', attrs: 'data-form="criar-conta"', enviar: (fd, f) => {
    const email = limparEmail(fd.get('email'));
    if (!email) { erro('Confira o e-mail. Ele tem este formato: nome@exemplo.com'); return false; }
    const senha = lerSenhaNova(fd, email); if (!senha) return false;
    // da tela inicial: o painel novo nasce junto com a conta (e volta para a tela inicial se a conta não sair)
    const antes = S;
    if (inicio) { const s = novoPainel(); s.boasVindas = false; s.perfil.nome = String(fd.get('nome') || '').trim().slice(0, 40); s.perfil.tema = antes.perfil.tema; S = s; }
    const pedido = (migrar ? migrarParaEmail(email, senha) : criarContaEmail(email, senha)).catch(e => { if (inicio && !nuvem) S = antes; throw e; });
    return enviarConta(f, 'Criando a conta…', pedido, rk => {
      fechar();
      if (inicio) { irPara(areaV() ? 'v-inicio' : 'inicio'); salvar().then(() => conferirLicenca()).then(() => render()); } else render();
      if (depois) depois();
      if (rk) verChaveRec(rk, true); else if (!depois) verContaCriada();
      tourSeFaltar(); // quando a folha fechar (Continuar ou o X), vem o tutorial
      conferirServidor().then(() => { if (!dlg.open) render(); pedirResumoIA(); });
    });
  } });
}
function verChaveRec(rk, nova = false) {
  const c = fmtCodigo(rk), txt = `Chave de recuperação do Chave (${nuvem?.email || ''}): ${c}\nUse em "Esqueci a senha" para entrar de novo.`;
  folha(nova ? 'Guarde a sua chave de recuperação' : 'Chave de recuperação', `
    ${nova ? '<p class="calmo">Conta criada. Agora guarde a chave abaixo: se um dia você esquecer a senha, é com ela que você entra de novo, sem perder nada.</p>' : '<p class="calmo">Se esquecer a senha, toque em Esqueci a senha na tela de entrar e use esta chave.</p>'}
    <p class="codigo-grande" id="chave-rec">${c}</p>
    <p class="calmo">Guarde num lugar seu: mande para o seu WhatsApp, tire um print ou anote. Quem tiver a chave e o seu e-mail consegue entrar na conta, então não mande para outras pessoas.</p>
    <div class="botoes"><button class="btn btn-sec" type="button" data-a="copiar-chave-rec" data-k="${c}">${ic('copiar')}Copiar a chave</button><a class="btn btn-sec" href="${esc(linkWhats('', txt))}" target="_blank" rel="noopener">${ic('balao')}Mandar para o meu WhatsApp</a></div>
    ${nova ? '' : '<p class="dica">Perdeu esta chave? <button type="button" class="link" data-a="criar-chave-rec">Gerar outra</button> (a antiga para de valer).</p>'}`,
  { rodape: `<footer class="folha-pe"><button class="btn largo" type="button" data-a="fechar">${nova ? 'Já guardei a chave' : 'Pronto'}</button></footer>` });
}

/* ---------- boas-vindas de quem acabou de assinar pela página de vendas ----------
   A página de vendas cria a conta e a chave de recuperação sem mostrar a chave (para a compra ser curta). Na 1ª entrada no
   painel, a pessoa diz como quer ser chamada (o Início dá bom dia com o nome, e as mensagens aos hóspedes usam o nome) e
   guarda a chave. Depois vem o tutorial. Só numa conta que ainda está vazia: quem volta pelo mesmo link depois não vê de novo. */
async function boasVindasAssinante() {
  if (S.exemplo || !nuvem || nuvem.pausa || S.perfil.tour || S.imoveis.length) return;
  // quem criou a conta no /comecar e parou antes do cartão também chega com ?email=: sem liberação, não diz que a
  // assinatura está ativa (a trava "Comece a usar o Chave" fica na tela para ele pôr o cartão)
  try { await conferirLicenca(); } catch (e) { /* sem rede: decide pelo que já está no aparelho */ }
  if (!liberado() || vencida()) { render(); return; }
  let rk = '';
  try { rk = await lerChaveRec(); } catch (e) { /* sem rede agora: a chave continua em Ajustes */ }
  if (dlg.open || tour) return; // a pessoa já abriu outra coisa enquanto a chave chegava
  const c = rk ? fmtCodigo(rk) : '', txt = `Chave de recuperação do Chave (${nuvem.email}): ${c}\nUse em "Esqueci a senha" para entrar de novo.`;
  folha('Sua conta está pronta', `
    <p class="calmo">A assinatura está ativa. Só dois detalhes antes de começar.</p>
    ${campo('Como podemos te chamar?', `<input name="nome" maxlength="40" autocomplete="given-name" autocapitalize="words" placeholder="Seu primeiro nome" value="${esc(S.perfil.nome)}" ${S.perfil.nome ? '' : 'autofocus'}>`)}
    ${rk ? `<p class="rot rot-solto">Guarde a sua chave de recuperação</p>
    <p class="calmo">Se um dia você esquecer a senha, é com ela que você entra de novo, sem perder nada.</p>
    <p class="codigo-grande" id="chave-rec">${c}</p>
    <div class="botoes"><button class="btn btn-sec" type="button" data-a="copiar-chave-rec" data-k="${c}">${ic('copiar')}Copiar a chave</button><a class="btn btn-sec" href="${esc(linkWhats('', txt))}" target="_blank" rel="noopener">${ic('balao')}Mandar para o meu WhatsApp</a></div>
    <p class="dica dica-solta">Ela também fica em Ajustes. Não mande para outras pessoas: com a chave e o seu e-mail, dá para entrar na conta.</p>` : ''}`,
  { botao: 'Continuar', attrs: 'data-form="boas-vindas"', enviar: fd => {
    const nome = String(fd.get('nome') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (nome && nome !== S.perfil.nome) mudar(() => { S.perfil.nome = nome; }, null);
  } });
  tourSeFaltar(); // quando a folha fechar (Continuar ou o X), vem o tutorial
}

/* ---------- tutorial: setas e uma caixa de texto, passo a passo ----------
   Em duas partes. A 1ª, na conta que acabou de nascer, é uma seta só: "comece pela sua casa". A 2ª vem depois da 1ª casa
   cadastrada (e da tela de ligar o Airbnb e o Booking) e explica cada parte do painel. Cada parte aparece uma vez; dá para
   pular a qualquer momento (Pular ou Esc) e ver de novo em Ajustes > Ajuda. Cada passo aponta para o que está na tela agora:
   no celular, a barra de baixo; no computador, o menu do lado. O passo cujo alvo não aparece fica de fora. Enquanto o
   tutorial está aberto, o painel atrás não recebe toque nem tecla. */
const navTour = aba => `.trilho .nav-i[data-aba="${aba}"], .abas [data-aba="${aba}"]`;
const TOURS = {
  inicio: { marca: 'tour', passos: [
    { alvo: '[data-a="novo-imovel"]', t: 'Comece pela sua casa', d: 'Cadastre a casa com o nome, a diária e os horários de entrada e saída. Leva um minuto. Depois, o painel mostra o que tem em cada parte.', botao: 'Cadastrar a casa', acao: 'novo-imovel' },
  ] },
  casa: { marca: 'tourCasa', passos: [
    { alvo: navTour('inicio'), t: 'Início', d: 'O seu dia: quem entra, quem sai, o que fazer hoje e o que falta receber.' },
    { alvo: navTour('calendario'), t: 'Agenda', d: 'Todas as casas num calendário só. Com o Airbnb e o Booking ligados (em Ajustes), as reservas entram sozinhas.' },
    { alvo: '#fab', t: 'Nova reserva', d: 'Reserva que chegou pelo WhatsApp ou pelo Instagram: toque aqui e anote o valor, o sinal e o que falta receber.' },
    { alvo: navTour('reservas'), t: 'Reservas', d: 'Todas as reservas numa lista, com quem já pagou e quem ainda deve. Dali sai a mensagem de cobrança e o link para o hóspede.' },
    { alvo: navTour('assistente'), t: 'Assistente', d: 'Pergunte o que quiser sobre as suas casas: quanto vai receber, qual casa está parada, ou peça um texto pronto para mandar ao hóspede.' },
    { alvo: navTour('tarefas'), t: 'Tarefas', d: 'A limpeza e os afazeres de cada saída. Dá para mandar o link das limpezas para a faxineira.' },
    { alvo: navTour('financeiro'), t: 'Dinheiro', d: 'Quanto entrou, quanto saiu e quanto sobrou no mês, casa por casa. O relatório para o dono sai daqui.' },
    { alvo: navTour('modelo3d'), t: 'Modelo 3D', d: 'Conte como é cada casa. Depois da 1ª mensalidade, você pede o modelo 3D para usar nos anúncios.' },
    { alvo: '.areas-trilho [data-area="v"], .areas-m [data-area="v"]', t: 'Compra e venda', d: 'Pensando em comprar outra casa? Aqui ficam os leilões e a conta de quanto ela rende.' },
    { alvo: '.trilho .nav-ajustes, #avatar', t: 'Ajustes e ajuda', d: 'Suas casas, os preços por época, o Airbnb e o Booking, a conta e a chave de recuperação. Este tutorial fica aqui, para ver de novo.' },
  ] },
};
let tour = null;
const naTela = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const alvoTour = p => $$(p.alvo).find(naTela) || null;
/* espera a tela ficar livre e então faz: as folhas fechadas (a pessoa pode abrir outra no meio) e a conta já conferida
   (logo depois de entrar, a liberação ainda está chegando e a tela de pagamento pode aparecer por um instante) */
function quandoLivre(fn, vezes = 0) {
  if (dlg.open) { dlg.addEventListener('close', () => setTimeout(() => quandoLivre(fn, vezes), 350), { once: true }); return; }
  if ((travado() || tour) && vezes < 20) { setTimeout(() => quandoLivre(fn, vezes + 1), 750); return; }
  fn();
}
const podeTour = () => !S.exemplo && !S.boasVindas && !travado() && !precisaConta();
function tourSeFaltar() { quandoLivre(() => { if (podeTour() && !S.perfil.tour && !S.imoveis.length) abrirTour('inicio'); }); }
function tourDaCasaSeFaltar() { quandoLivre(() => { if (podeTour() && !S.perfil.tourCasa && S.imoveis.length) abrirTour('casa'); }); }
function abrirTour(qual = S.imoveis.length ? 'casa' : 'inicio') {
  if (tour || dlg.open || travado() || S.boasVindas) return;
  irPara('inicio'); window.scrollTo(0, 0);
  const passos = TOURS[qual].passos.filter(alvoTour);
  if (!passos.length) return;
  const el = document.createElement('div');
  el.className = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'tour-t'); el.setAttribute('aria-describedby', 'tour-d');
  el.innerHTML = `<div class="tour-luz" aria-hidden="true"></div>
    <div class="tour-caixa"><span class="tour-seta" aria-hidden="true"></span>
      <p class="tour-n" aria-live="polite"></p><h2 id="tour-t"></h2><p id="tour-d"></p>
      <div class="tour-botoes"><button type="button" class="link" data-tour="pular">Pular</button><span class="tour-esp"></span><button type="button" class="btn btn-sec" data-tour="voltar">Voltar</button><button type="button" class="btn" data-tour="proximo">Próximo</button></div>
    </div>`;
  document.body.append(el);
  for (const x of $$('.app > *')) x.inert = true;
  tour = { el, qual, passos, i: 0, alvo: null, foco: document.activeElement };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tour]'); if (!b || !tour) return;
    const p = tour.passos[tour.i];
    if (b.dataset.tour === 'pular') fecharTour(false);
    else if (b.dataset.tour === 'proximo' && p.acao) { fecharTour(true, true); ACOES[p.acao]?.(b); } // o passo que já faz: abre o cadastro da casa
    else passoTour(tour.i + (b.dataset.tour === 'voltar' ? -1 : 1));
  });
  addEventListener('keydown', teclaTour, true);
  addEventListener('resize', posTour); addEventListener('scroll', posTour, true);
  document.documentElement.classList.add('tour-aberto');
  passoTour(0);
}
function passoTour(i) {
  if (!tour) return;
  if (i >= tour.passos.length) return fecharTour(true);
  tour.i = Math.max(0, i);
  const p = tour.passos[tour.i], alvo = alvoTour(p);
  if (!alvo) { tour.passos.splice(tour.i, 1); return passoTour(tour.i); } // o alvo saiu da tela: esse passo fica de fora
  const { el } = tour, ult = tour.i === tour.passos.length - 1;
  $('.tour-n', el).textContent = `${tour.i + 1} de ${tour.passos.length}`;
  $('#tour-t', el).textContent = p.t; $('#tour-d', el).textContent = p.d;
  $('[data-tour="voltar"]', el).hidden = tour.i === 0;
  $('[data-tour="proximo"]', el).textContent = p.botao || (ult ? 'Entendi' : 'Próximo');
  tour.alvo = alvo;
  const r = alvo.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) alvo.scrollIntoView({ block: 'center' });
  posTour();
  $('[data-tour="proximo"]', el).focus({ preventScroll: true });
}
function posTour() {
  if (!tour) return;
  if (!tour.alvo?.isConnected) tour.alvo = alvoTour(tour.passos[tour.i]); // o painel redesenhou a tela por trás
  const { el, alvo } = tour; if (!alvo) return;
  const luz = $('.tour-luz', el), cx = $('.tour-caixa', el), seta = $('.tour-seta', el);
  const r = alvo.getBoundingClientRect(), W = innerWidth, H = innerHeight, pad = 6, m = 12, gap = 14;
  const L = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
  Object.assign(luz.style, { left: `${L.x}px`, top: `${L.y}px`, width: `${L.w}px`, height: `${L.h}px` });
  const cw = Math.min(340, W - m * 2); cx.style.width = `${cw}px`;
  const ch = cx.offsetHeight;
  const cabe = { baixo: H - L.y - L.h >= ch + gap + m, cima: L.y >= ch + gap + m, dir: W - L.x - L.w >= cw + gap + m, esq: L.x >= cw + gap + m };
  // no menu do lado (computador), a caixa fica à direita do item; no resto, embaixo ou em cima (a barra do celular fica embaixo)
  const ordem = r.right < W * 0.3 ? ['dir', 'baixo', 'cima', 'esq'] : ['baixo', 'cima', 'dir', 'esq'];
  const lado = ordem.find(l => cabe[l]) || (L.y > H - L.y - L.h ? 'cima' : 'baixo');
  const meioX = r.left + r.width / 2, meioY = r.top + r.height / 2, entre = (v, a, b) => Math.min(Math.max(v, a), b);
  let x, y;
  if (lado === 'baixo' || lado === 'cima') {
    x = entre(meioX - cw / 2, m, W - cw - m);
    y = entre(lado === 'baixo' ? L.y + L.h + gap : L.y - gap - ch, m, H - ch - m);
    seta.style.left = `${entre(meioX - x, 20, cw - 20)}px`; seta.style.top = '';
  } else {
    x = lado === 'dir' ? L.x + L.w + gap : L.x - gap - cw;
    y = entre(meioY - ch / 2, m, H - ch - m);
    seta.style.top = `${entre(meioY - y, 20, ch - 20)}px`; seta.style.left = '';
  }
  cx.dataset.lado = lado;
  Object.assign(cx.style, { left: `${x}px`, top: `${y}px` });
}
function teclaTour(e) {
  if (!tour) return;
  const parar = () => { e.preventDefault(); e.stopPropagation(); };
  if (e.key === 'Escape') { parar(); fecharTour(false); }
  else if (e.key === 'ArrowRight') { parar(); passoTour(tour.i + 1); }
  else if (e.key === 'ArrowLeft') { parar(); passoTour(tour.i - 1); }
  else if (e.key === 'Tab') { // o foco fica nos botões da caixa
    parar();
    const bs = $$('button:not([hidden])', tour.el), k = bs.indexOf(document.activeElement);
    bs[(k + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
  } else if (e.key !== 'Enter' && e.key !== ' ') e.stopPropagation(); // os atalhos do painel (N, 1 a 5) não valem durante o tutorial
}
function fecharTour(fim, calado = false) {
  if (!tour) return;
  const { el, foco, qual } = tour; tour = null;
  removeEventListener('keydown', teclaTour, true); removeEventListener('resize', posTour); removeEventListener('scroll', posTour, true);
  el.remove(); document.documentElement.classList.remove('tour-aberto');
  if (!travado()) for (const x of $$('.app > *')) x.inert = false;
  const marca = TOURS[qual].marca;
  if (!S.perfil[marca] && !S.exemplo) { S.perfil[marca] = hoje(); salvar(); }
  window.scrollTo(0, 0);
  if (calado) return;
  if (!fim) toast('O tutorial fica em Ajustes, para ver quando quiser.');
  else { toast('Pronto. Se quiser ver de novo, está em Ajustes.'); foco?.focus?.({ preventScroll: true }); }
}

function formRecuperar() {
  const perguntar = S.imoveis.length > 0 && !S.exemplo && !S.boasVindas;
  folhaConta('Esqueci a senha', `<p class="calmo">Coloque o seu e-mail, a chave de recuperação e uma senha nova. Os seus dados continuam todos lá. A chave fica no painel, em Ajustes, Sua conta. Não tem? Veja logo abaixo.</p>
    ${campoEmail('autofocus')}
    ${campo('Chave de recuperação', '<input name="chave" class="codigo-in" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX">')}
    ${campoSenha('Senha nova', 'senha', 'new-password', 'Com 8 letras ou números, ou mais.')}
    ${campoSenha('Repita a senha nova', 'senha2', 'new-password')}
    ${MOSTRAR_SENHA}
    ${perguntar ? JUNTAR_OU_TROCAR : ''}
    <details class="como" data-k="sem-chave"><summary>Não tenho a chave</summary><p class="calmo">Se o painel ainda está aberto em outro aparelho, abra por lá Ajustes, Sua conta, Trocar a senha. Se não, <a class="link" href="${esc(whatsPix('Olá! Esqueci a senha do Chave e não tenho a chave de recuperação. Meu e-mail da conta é: '))}" target="_blank" rel="noopener">chame no WhatsApp</a>: a gente confere que a conta é sua e te manda a chave por lá. Com ela, você volta aqui e escolhe uma senha nova.</p></details>`,
  { botao: 'Salvar a senha nova e entrar', attrs: 'data-form="recuperar"', enviar: (fd, f) => {
    const email = limparEmail(fd.get('email')), rk = limparCodigo(fd.get('chave'));
    if (!email) { erro('Confira o e-mail. Ele tem este formato: nome@exemplo.com'); return false; }
    if (!rk) { erro('A chave tem 20 letras e números. Confira se copiou inteira.'); return false; }
    const senha = lerSenhaNova(fd, email); if (!senha) return false;
    return enviarConta(f, 'Entrando…', recuperarConta(email, rk, senha, perguntar ? fd.get('modo') : 'substituir'), () => { depoisDeEntrar(); toast('Senha nova salva. Você entrou na sua conta.'); });
  } });
}
function verContaCriada() {
  if (!nuvem?.email) return;
  folha('Conta criada', `<p class="calmo">Pronto: o painel deste aparelho já está guardado na sua conta, cifrado.</p>
    <p class="conta-grande" id="conta-email">${esc(nuvem.email)}</p>
    <p class="calmo">Para abrir em outro celular ou no computador, entre em <b>${esc(enderecoPainel())}</b>, toque em <b>Já tenho conta</b> e use esse e-mail e a senha.</p>`,
  { rodape: '<footer class="folha-pe"><button class="btn largo" type="button" data-a="fechar">Entendi</button></footer>' });
}
function formEntrarConta(pre = '') {
  const perguntar = S.imoveis.length > 0 && !S.exemplo && !S.boasVindas, email = limparEmail(pre);
  const assinou = !!email; // veio do "Abrir meu painel" da página de vendas, logo depois de assinar
  folhaConta('Entrar na sua conta', `
    ${email ? '<p class="calmo">Entre com a senha que você criou na página do Chave.</p>' : ''}
    ${campoEmail(email ? `value="${esc(email)}"` : 'autofocus')}
    ${campoSenha('Senha', 'senha', 'current-password').replace('<input ', email ? '<input autofocus ' : '<input ')}
    ${MOSTRAR_SENHA}
    ${perguntar ? JUNTAR_OU_TROCAR : ''}
    <p class="conta-outro"><button type="button" class="link" data-a="esqueci-senha">Esqueci a senha</button>${S.boasVindas ? ' · <button type="button" class="link" data-a="criar-conta-inicio">Ainda não tenho conta</button>' : ''}</p>`,
  { botao: 'Entrar', attrs: 'data-form="entrar-conta"', enviar: (fd, f) => {
    const email = limparEmail(fd.get('email')), senha = String(fd.get('senha') || '');
    if (!email) { erro('Confira o e-mail. Ele tem este formato: nome@exemplo.com'); return false; }
    if (!senha) { erro('Digite a senha.'); return false; }
    const mesma = nuvem?.email === email;
    if (mesma && !nuvem.pausa) { fechar(); toast('Este aparelho já está nessa conta.'); return false; }
    return enviarConta(f, 'Entrando…', mesma ? reentrar(senha) : entrarComEmail(email, senha, perguntar ? fd.get('modo') : 'substituir'), assinou ? () => { depoisDeEntrar({ aviso: false }); boasVindasAssinante(); } : depoisDeEntrar);
  } });
}
function formTrocarSenha() {
  if (!nuvem?.email || nuvem.pausa) return;
  folhaConta('Trocar a senha', `<p class="calmo">A senha nova passa a valer para a conta <b class="conta-email">${esc(nuvem.email)}</b>. Os outros aparelhos vão pedir a senha nova para continuar sincronizando.</p>
    ${emailFixo()}
    ${campoSenha('Senha nova', 'senha', 'new-password', 'Com 8 letras ou números, ou mais.')}
    ${campoSenha('Repita a senha nova', 'senha2', 'new-password')}
    ${MOSTRAR_SENHA}
    ${notaSenha()}`,
  { botao: 'Trocar a senha', attrs: 'data-form="trocar-senha"', enviar: (fd, f) => {
    const senha = lerSenhaNova(fd, nuvem.email); if (!senha) return false;
    return enviarConta(f, 'Trocando…', trocarSenha(senha), () => { fechar(); render(); toast('Senha trocada. Nos outros aparelhos, entre de novo com a senha nova.'); });
  } });
}
function formReentrar() {
  if (!nuvem?.email) return;
  folhaConta('Entrar de novo', `<p class="calmo">A senha da conta <b class="conta-email">${esc(nuvem.email)}</b> foi trocada em outro aparelho. Digite a senha nova para este aparelho voltar a sincronizar. Nada do que está aqui se perde.</p>
    ${emailFixo()}
    ${campoSenha('Senha nova', 'senha', 'current-password')}
    ${MOSTRAR_SENHA}`,
  { botao: 'Entrar', attrs: 'data-form="reentrar"', enviar: (fd, f) => {
    const senha = String(fd.get('senha') || '');
    if (!senha) { erro('Digite a senha.'); return false; }
    return enviarConta(f, 'Entrando…', reentrar(senha), async () => {
      fechar(); render();
      await sincronizar();
      if (nuvem) { toast(nuvem.erro || 'Pronto. Este aparelho voltou a sincronizar.'); if (!dlg.open) render(); }
    });
  } });
}
function formIA() {
  folha('Resumo do dia com IA', `
    <p class="calmo">Uma vez por dia, e quando você toca em Atualizar, o painel manda para a IA (o Claude, da Anthropic) os números do mês, as entradas e saídas dos próximos dias com o primeiro nome dos hóspedes, os alertas e as tarefas. Telefones, observações, o e-mail e a senha da conta não vão.</p>
    <p class="calmo">A IA devolve um resumo curto do dia e até três sugestões, que aparecem no Início.</p>
    ${infoServidor && !infoServidor.ia ? '<p class="dica erro">A IA ainda não foi ligada no servidor. Enquanto isso, o Início mostra o resumo feito pelas regras do painel.</p>' : ''}
    <fieldset class="campo"><legend>Resumo com IA</legend><div class="chips">${radios('ia', [['1', 'Ligado'], ['0', 'Desligado']], S.perfil.ia !== false ? '1' : '0', 'chip')}</div></fieldset>`,
  { enviar: fd => {
    const lig = fd.get('ia') === '1';
    mudar(() => { S.perfil.ia = lig; }, lig ? 'Resumo com IA ligado' : 'Resumo com IA desligado', false);
    if (lig) pedirResumoIA();
  } });
}
const hostDe = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const COMO_LIGAR = {
  airbnb: ['No Airbnb, onde acho o link', ['Abra o <b>Calendário</b> e escolha o anúncio.', 'Toque em <b>Disponibilidade</b> e depois em <b>Conectar calendários</b> (ou Sincronizar calendários).', 'Em <b>Exportar calendário</b>, copie o link que termina em <b>.ics</b>.'], ['No mesmo lugar, toque em <b>Importar calendário</b>.', 'Cole o link do painel e dê um nome, por exemplo "Painel".']],
  booking: ['No Booking, onde acho o link', ['No extranet, abra <b>Tarifas e disponibilidade</b> (em algumas contas, <b>Calendário</b>).', 'Toque em <b>Sincronizar calendários</b> e em <b>Adicionar conexão de calendário</b>.', 'No passo de <b>exportar</b>, copie o link do calendário do Booking.'], ['Em <b>Sincronizar calendários</b>, toque em <b>Adicionar conexão de calendário</b>.', 'No passo de <b>importar</b>, cole o link do painel e dê um nome.']],
  google: ['', [], ['No computador, abra <b>calendar.google.com</b>.', 'À esquerda, em <b>Outras agendas</b>, toque no <b>+</b> e em <b>Por URL</b>.', 'Cole o link do painel e toque em <b>Adicionar agenda</b>. No celular, a agenda aparece em seguida.']],
};
const comoLigar = (k, lado) => `<details class="como" data-k="como-${k}-${lado}"><summary>${lado === 0 ? COMO_LIGAR[k][0] : `${k === 'google' ? 'No Google Agenda' : `No ${CANAIS[k].nome}`}, onde colo o link`}</summary><ol>${COMO_LIGAR[k][lado + 1].map(x => `<li>${x}</li>`).join('')}</ol><p class="dica">${k === 'google' ? 'O Google lê o link de tempos em tempos (pode levar algumas horas para atualizar).' : 'O nome dos botões muda de vez em quando. Procure por "calendário" e "sincronizar".'}</p></details>`;
function verCalendarios(id) {
  const im = imovelPor(id); if (!im) return;
  const st = lerCalStatus(), cs = im.calendarios || [];
  const linha = c => {
    const x = st[c.id] || {}, nome = (CANAIS[c.canal] || CANAIS.outro).nome;
    const est = x.erro ? `<span class="cal-erro">${ic('alerta')}${esc(x.erro)}</span>` : x.ok ? `${plural(x.n || 0, 'período', 'períodos')} · atualizado ${quando(x.ok)}` : S.exemplo ? 'No exemplo, o painel não busca' : buscandoCal ? 'Buscando…' : 'Ainda não buscado';
    return `<li class="item cal-link"><span class="item-ic"><i class="ponto c-${esc(c.canal)}"></i></span><span class="item-txt"><span class="item-t">${nome}: ligado</span><span class="item-s corta">${esc(hostDe(c.url))}</span><span class="item-s">${est}</span></span><button class="ic-btn" type="button" data-a="cal-remover" data-id="${c.id}" data-imovel="${im.id}" aria-label="Tirar o calendário do ${nome}">${ic('lixo')}</button></li>`;
  };
  const falta = ['airbnb', 'booking'].filter(k => !cs.some(c => c.canal === k));
  const itens = `<ul class="lista">${cs.map(linha).join('')}${falta.map(k => `<li class="item cal-falta"><span class="item-ic"><i class="ponto c-${k}"></i></span><span class="item-txt"><span class="item-t">${CANAIS[k].nome}: ainda não ligado</span><span class="item-s">Cole o link abaixo.</span></span></li>`).join('')}</ul>`;
  const linkCopia = (rot, url) => `<div class="link-copia"><span class="rot">${rot}</span><code>${esc(url)}</code><button class="btn-mini" type="button" data-a="copiar-link" data-link="${esc(url)}">${ic('copiar')}Copiar</button></div>`;
  const exportar = im.agenda && nuvem ? `<p class="calmo">Este é o <b>calendário de saída</b> da casa: um link com todas as reservas, bloqueios e pré-reservas do Chave, de qualquer canal. Colado no Airbnb e no Booking, ele fecha lá as datas que você reservou por aqui. No Google Agenda, ele mostra a ocupação da casa no seu celular.</p>
      ${linkCopia('Para colar no Airbnb', linkAgenda(im, 'airbnb'))}${linkCopia('Para colar no Booking', linkAgenda(im, 'booking'))}${linkCopia('Para o Google Agenda ou outro lugar', linkAgenda(im))}
      ${comoLigar('airbnb', 1)}${comoLigar('booking', 1)}${comoLigar('google', 1)}
      <p class="dica">O link mostra só os dias ocupados, sem nomes nem valores, e o painel atualiza ele sozinho a cada mudança. As plataformas leem de tempos em tempos (o Airbnb, a cada poucas horas): numa reserva de última hora, feche as datas lá também.</p>
      <p class="nota-ic">${ic('nuvem')}<span>${nuvem.email ? `Para o link funcionar, o painel guarda uma cópia cifrada na sua conta (${esc(nuvem.email)}).` : 'Para o link funcionar, o painel guarda uma cópia cifrada na nuvem. Guarde o código da conta: é ele que abre o painel em outro aparelho. <button type="button" class="link" data-a="ver-codigo">Ver o código</button>'}</span></p>`
    : S.exemplo ? '<p class="calmo">No exemplo não dá para criar o link. No seu painel, cada casa ganha o link sozinha, para colar no Airbnb, no Booking e no Google Agenda.</p>'
    : nuvem && !nuvem.pausa ? `<p class="calmo">O link desta casa está sendo criado. Ele aparece aqui em instantes.</p><div class="botoes"><button class="btn btn-sec" type="button" data-a="agenda-criar" data-id="${im.id}">${ic('link')}Criar o link agora</button></div>`
    : `<div class="botoes"><button class="btn btn-sec" type="button" data-a="agenda-criar" data-id="${im.id}">${ic('link')}Criar o link do painel</button></div>${nuvem ? '' : '<p class="dica">O link precisa da sua conta para ficar no ar. Se você ainda não tem, o painel pede para criar agora.</p>'}`;
  folha(`${esc(im.nome)}: Airbnb e Booking`, `
    <p class="calmo">${S.exemplo ? 'Este é o exemplo, então aqui é só para ver como funciona. No seu painel, você faz isso uma vez e as reservas entram sozinhas na agenda.' : 'Você faz isso uma vez. Depois, as reservas entram sozinhas na agenda.'}</p>
    <h3 class="folha-sub"><span class="num">1</span>Trazer as reservas para o painel</h3>
    ${itens}
    ${cs.length && !S.exemplo ? `<div class="botoes"><button class="btn-mini" type="button" data-a="cal-buscar" ${buscandoCal ? 'disabled' : ''}>${ic('atualizar')}${buscandoCal ? 'Buscando…' : 'Buscar agora'}</button></div>` : ''}
    ${campo('Link do calendário do Airbnb ou do Booking', `<input name="url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://www.airbnb.com.br/calendar/ical/…">`, 'Cole um link de cada vez. O painel reconhece sozinho de qual plataforma é.')}
    ${comoLigar('airbnb', 0)}${comoLigar('booking', 0)}
    <div class="botoes"><button class="btn" type="submit">${ic('mais')}Ligar este calendário</button></div>
    <h3 class="folha-sub"><span class="num">2</span>Fechar as datas no Airbnb e no Booking</h3>
    <p class="calmo">Com o link do painel colado nas plataformas, uma reserva direta, ou de outra plataforma, fecha as datas lá também. Ninguém reserva o mesmo dia duas vezes.</p>
    ${exportar}`,
  { attrs: 'data-form="calendarios"', refazer: () => verCalendarios(id), rodape: `<footer class="folha-pe"><button class="btn btn-sec largo" type="button" data-a="fechar">Pronto</button></footer>`, enviar: fd => {
    if (S.exemplo) { erro('No exemplo, o painel não busca calendários. Toque em "Começar o meu painel", cadastre o seu imóvel e cole o link aqui.'); return false; }
    const bruto = String(fd.get('url') || '').trim();
    if (!bruto) { erro('Cole o link do calendário.'); return false; }
    const u = urlCalendario(bruto);
    if (u.erro) { erro(u.erro); return false; }
    const atual = imovelPor(id); if (!atual) return true;
    if ((atual.calendarios || []).some(c => c.url === u.url)) { erro('Esse calendário já está ligado.'); return false; }
    const canal = u.canal || 'outro', novo = { id: uid(), canal, url: u.url };
    const cx = $('[name=url]', dlg); if (cx) { cx.value = ''; cx.blur(); } // ligado: o campo volta vazio para o próximo link
    mudar(() => { const x = imovelPor(id); x.calendarios = [...(x.calendarios || []), novo]; }, `Calendário do ${(CANAIS[canal] || CANAIS.outro).nome} ligado. Buscando as reservas…`, false);
    refazerFolha();
    atualizarCalendarios({ so: novo.id, avisar: true }).catch(() => {});
    return false;
  } });
}
function lerConvite() {
  const m = /^#entrar=([A-Za-z0-9-]+)/.exec(location.hash);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search + (S.boasVindas ? '' : '#' + ui.aba));
  (infoServidor ? Promise.resolve() : conferirServidor()).then(() => (codigoLigado() ? formEntrar() : formEntrarConta())); // o link antigo, do código de 20 letras: agora a entrada é pelo e-mail
  return true;
}
function iniciarNuvem() {
  dlg.addEventListener('close', () => {
    if (calPendente) { const x = calPendente; calPendente = null; setTimeout(() => aplicarCalendarios(x), 0); }
    if (sinc.pendente && nuvem) { sinc.pendente = false; agendarSinc(300); }
  });
  setInterval(() => {
    if (document.visibilityState !== 'visible' || !pronto) return;
    // pré-reservas: a que venceu libera as datas; as outras mostram a contagem regressiva em dia
    if (S.reservas.some(ehPre) && !expirarPreReservas() && !dlg.open && ['inicio', 'reservas', 'calendario'].includes(ui.aba)) render();
    if (nuvem && !sinc.rodando && Date.now() - (nuvem.ultimo || 0) > 50 * 1000) sincronizar();
    atualizarCalendarios().catch(() => {});
    if (nuvem) pedirResumoIA();
    olharVersao().catch(() => {}); // aba que fica aberta o dia todo também fica sabendo da versão nova (no máximo a cada 15 min)
  }, 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !pronto) return;
    olharVersao().catch(() => {});
    if (!nuvem) { expirarPreReservas(); atualizarCalendarios().catch(() => {}); return; }
    sincronizar().finally(() => expirarPreReservas()).then(() => { atualizarCalendarios().catch(() => {}); pedirResumoIA(); });
  });
  window.addEventListener('online', () => { if (!pronto) return; if (nuvem) sincronizar(); else atualizarCalendarios().catch(() => {}); });
  if (!nuvem) { atualizarCalendarios().catch(() => {}); return; }
  Promise.all([conferirServidor(), sincronizar().finally(() => expirarPreReservas())]).then(() => {
    render();
    atualizarCalendarios().catch(() => {});
    pedirResumoIA();
  });
}

/* ---------- relatório do mês ---------- */
/* imovel: o id de uma casa (relatório só dela, para mandar ao dono) ou vazio (todas as casas) */
function relatorio(ym, imovel = '') {
  const so = imovel && imovelPor(imovel) ? imovel : '';
  const m = resumoMes(ym, so || undefined), oc = ocupacao(ym, so || undefined), titulo = `Relatório de ${rotMes(ym)}`, noitesMes = oc.noites;
  const lista = so ? S.imoveis.filter(i => i.id === so) : S.imoveis;
  const ims = so ? [] : S.imoveis.map(im => ({ im, r: resumoMes(ym, im.id), oc: ocupacao(ym, im.id) })), geral = so ? { desp: 0 } : resumoMes(ym, '');
  const porCat = new Map(); for (const d of m.despesas) porCat.set(d.cat, (porCat.get(d.cat) || 0) + d.valor);
  const cats = [...porCat].sort((a, b) => b[1] - a[1]);
  const canais = Object.keys(CANAIS).map(k => { const rs = m.reservas.filter(r => r.canal === k); return { k, n: rs.length, bruto: r2(soma(rs, r => r.total)), taxas: r2(soma(rs, r => r.taxa)) }; }).filter(c => c.n);
  const texto = [
    `*${titulo}*`, lista.map(i => i.nome).join(', '), '',
    `Reservas com entrada no mês: ${m.reservas.length}`, `Noites ocupadas: ${noitesMes} de ${oc.total} (${pct(oc.p)})`, '',
    `Valor das reservas: ${din(m.bruto)}${m.caucoes ? ` (com ${din(m.caucoes)} de caução que ficou com você)` : ''}${m.sinaisRetidos ? ` (com ${din(m.sinaisRetidos)} de sinal de reserva cancelada)` : ''}`, `Taxas das plataformas: ${din(m.taxas)}`, `Despesas: ${din(m.desp)}`, `*Lucro do mês: ${din(m.lucro)}*`,
    ...(ims.length > 1 ? ['', ...ims.map(x => `${x.im.nome}: ${din(x.r.lucro)} de lucro, ${pct(x.oc.p)} de ocupação`)] : []),
    ...(canais.length > 1 ? ['', 'Por canal:', ...canais.map(c => `- ${CANAIS[c.k].nome}: ${c.n} ${c.n === 1 ? 'reserva' : 'reservas'}, ${din(c.bruto)}, você recebe ${din(c.bruto - c.taxas)}`)] : []),
    ...(cats.length ? ['', 'Despesas por categoria:', ...cats.map(([k, v]) => `- ${catDe(k).nome}: ${din(v)}`)] : []),
  ].join('\n');
  const linha = (a, b, cls = '') => `<tr class="${cls}"><th scope="row">${a}</th><td>${b}</td></tr>`;
  const html = `<article class="rel">
    <header><p class="rel-olho">${esc(lista.map(i => i.nome).join(' · '))}</p><h3>${maiuscula(titulo)}</h3><p class="rel-data">Feito em ${rotDataLonga(hoje())}${S.perfil.nome ? ` por ${esc(S.perfil.nome)}` : ''}</p></header>
    <table class="rel-t"><tbody>
      ${linha('Reservas com entrada no mês', m.reservas.length)}${linha('Noites ocupadas', `${noitesMes} de ${oc.total} (${pct(oc.p)})`)}
      ${linha('Valor das reservas', din(m.bruto))}${m.caucoes ? linha('Sendo caução que ficou com você', din(m.caucoes)) : ''}${m.sinaisRetidos ? linha('Sendo sinal de reserva cancelada', din(m.sinaisRetidos)) : ''}${linha('Taxas das plataformas', `− ${din(m.taxas)}`)}${linha('Despesas', `− ${din(m.desp)}`)}${linha('Lucro do mês', din(m.lucro), 'forte')}
    </tbody></table>
    ${ims.length > 1 || geral.desp ? `<h4>Por imóvel</h4><table class="rel-t cols empilha"><thead><tr><th>Imóvel</th><th>Reservas</th><th>Taxas</th><th>Despesas</th><th>Lucro</th><th>Ocupação</th></tr></thead><tbody>
      ${ims.map(x => `<tr><th scope="row">${esc(x.im.nome)}</th>${td('Reservas', din(x.r.bruto))}${td('Taxas', din(x.r.taxas))}${td('Despesas', din(x.r.desp))}${td('Lucro', din(x.r.lucro))}${td('Ocupação', pct(x.oc.p))}</tr>`).join('')}
      ${geral.desp ? `<tr><th scope="row">Geral, sem imóvel</th><td></td><td></td>${td('Despesas', din(geral.desp))}${td('Lucro', din(-geral.desp))}<td></td></tr>` : ''}</tbody></table>` : ''}
    ${canais.length ? `<h4>Por canal</h4><table class="rel-t cols empilha"><thead><tr><th>Canal</th><th>Reservas</th><th>Valor</th><th>Taxas</th><th>Você recebe</th></tr></thead><tbody>
      ${canais.map(c => `<tr><th scope="row">${CANAIS[c.k].nome}</th>${td('Reservas', c.n)}${td('Valor', din(c.bruto))}${td('Taxas', din(c.taxas))}${td('Você recebe', din(c.bruto - c.taxas))}</tr>`).join('')}</tbody></table>` : ''}
    ${m.reservas.length ? `<h4>Reservas</h4><table class="rel-t cols empilha"><thead><tr><th>Hóspede</th><th>Imóvel</th><th>Datas</th><th>Canal</th><th>Valor</th><th>Recebido</th></tr></thead><tbody>
      ${m.reservas.slice().sort((a, b) => a.entrada.localeCompare(b.entrada)).map(r => `<tr><th scope="row">${esc(r.hospede)}</th>${td('Imóvel', esc(nomeImovel(r.imovel)))}${td('Datas', rotPeriodo(r.entrada, r.saida))}${td('Canal', canalDe(r).nome)}${td('Valor', din(r.total))}${td('Recebido', din(r.recebido))}</tr>`).join('')}</tbody></table>` : ''}
    ${m.despesas.length ? `<h4>Despesas</h4><table class="rel-t cols empilha"><thead><tr><th>Data</th><th>Com o que foi</th><th>Categoria</th><th>Imóvel</th><th>Valor</th></tr></thead><tbody>
      ${m.despesas.slice().sort((a, b) => a.data.localeCompare(b.data)).map(d => `<tr><th scope="row">${rotDataBR(d.data)}</th>${td('Com o que foi', esc(d.desc || ''))}${td('Categoria', catDe(d.cat).nome)}${td('Imóvel', esc(nomeImovel(d.imovel)))}${td('Valor', din(d.valor))}</tr>`).join('')}</tbody></table>` : ''}
    <p class="rel-nota">A receita de cada reserva conta inteira no mês da entrada.</p>
  </article>`;
  return { titulo, texto, html };
}
function verRelatorio(ym, imovel = '') {
  const so = imovel && imovelPor(imovel) ? imovel : '', rel = relatorio(ym, so), dt = `data-mes="${ym}" data-im="${so}"`;
  // com mais de uma casa, escolhe de qual é o relatório: quem administra casas de donos diferentes manda a cada um só a dele
  const escolha = S.imoveis.length > 1 ? `<div class="chips rel-casas" role="group" aria-label="De qual casa é o relatório">${[['', 'Todas as casas'], ...S.imoveis.map(i => [i.id, i.nome])].map(([id, nome]) => `<button type="button" class="chip-b" aria-pressed="${id === so ? 'true' : 'false'}" data-a="rel-casa" data-mes="${ym}" data-im="${id}">${esc(nome)}</button>`).join('')}</div>${so ? '' : '<p class="dica">Vai mandar para o dono de uma casa? Escolha a casa dele: o relatório mostra só ela.</p>'}` : '';
  folha(maiuscula(rel.titulo), `${escolha}<div class="rel-previa">${rel.html}</div>`, {
    cls: 'larga', attrs: dt, refazer: () => verRelatorio(ym, so),
    rodape: `<footer class="folha-pe triplo"><button class="btn btn-sec" type="button" data-a="rel-copiar" ${dt}>${ic('copiar')}Copiar resumo</button><button class="btn btn-sec" type="button" data-a="rel-whats" ${dt}>${ic('balao')}WhatsApp</button><button class="btn" type="button" data-a="rel-imprimir" ${dt}>${ic('imprimir')}Imprimir ou PDF</button></footer>`,
  });
}
async function copiar(texto, msg = 'Copiado') {
  try { await navigator.clipboard.writeText(texto); toast(msg); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
    (dlg.open ? dlg : document.body).appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* sem cópia */ }
    ta.remove(); toast(ok ? msg : 'Não deu para copiar. Selecione o texto e copie à mão.');
  }
}

/* ---------- arquivos ---------- */
function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function restaurar(arq) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const d = JSON.parse(fr.result);
      if (!d || typeof d !== 'object' || !Array.isArray(d.reservas) || !Array.isArray(d.imoveis)) throw new Error('formato');
      confirmar('Restaurar este backup?', `O backup tem ${plural(d.imoveis.length, 'imóvel', 'imóveis')} e ${plural(d.reservas.length, 'reserva', 'reservas')}. Ele entra no lugar de tudo o que está no painel agora.`, 'Restaurar', () => {
        mudar(() => { S = migrar(d); S.boasVindas = false; }, 'Backup restaurado');
      });
    } catch (e) { toast('Esse arquivo não é um backup do painel. Escolha o arquivo painel-backup que você baixou.'); }
  };
  fr.readAsText(arq);
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg, desfazer) {
  const el = $('#toast');
  acomodarToast();
  el.innerHTML = `<span>${esc(msg)}</span>${desfazer ? '<button type="button" class="toast-btn">Desfazer</button>' : ''}`;
  el.hidden = false;
  if (el.showPopover) { try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch (e) { /* sem popover */ } }
  el.classList.remove('sai'); void el.offsetWidth; el.classList.add('entra');
  if (desfazer) $('.toast-btn', el).onclick = () => { desfazer(); some(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(some, desfazer ? 6000 : 3200);
  function some() { el.classList.remove('entra'); el.classList.add('sai'); setTimeout(() => { el.hidden = true; try { if (el.hidePopover && el.matches(':popover-open')) el.hidePopover(); } catch (e) { /* sem popover */ } }, 220); }
}

/* ---------- ações ---------- */
const idDe = b => b?.dataset?.id || '';
function excluirCom(titulo, texto, fn, msg) {
  confirmar(titulo, texto, 'Excluir', () => { mudar(fn, msg); });
}
const ACOES = {
  'as-mic': () => asOuvir(),
  'as-ok': () => { lsGravar(K_AS_OK, '1'); const t = AS.pendente || ''; AS.pendente = ''; AS.itens = AS.itens.filter(i => i.tipo !== 'privacidade'); asRender(); if (t) asEnviar(t); },
  'as-nova': () => { if (AS.ocupado) return; AS.itens = []; AS.hist = []; AS.pendente = ''; try { sessionStorage.removeItem(asChave()); } catch (e) { /* sem sessionStorage */ } asRender(); $('#as-in')?.focus({ preventScroll: true }); },
  'as-ouve-ok': () => asParar('enviar'),
  'as-ouve-x': () => asParar('cancelar'),
  'as-ouve-teclado': () => asParar('teclado'),
  fechar,
  ir: b => { fechar(); irPara(b.dataset.aba); },
  area: b => { if (!vendasLigada() || (b.dataset.area === 'v') === areaV()) return; fechar(); irPara(b.dataset.area === 'v' ? 'v-inicio' : 'inicio'); window.scrollTo(0, 0); },
  fab: () => { const a = $('#fab').dataset.acao; if (ACOES[a]) ACOES[a]({ dataset: {} }); },
  'confirmar-ok': () => { const fn = confirmarFn; confirmarFn = null; fechar(); if (fn) fn(); },

  'nova-reserva': b => formReserva('', { imovel: b.dataset.imovel, dia: b.dataset.dia }),
  'editar-reserva': b => abrirDentro(() => formReserva(idDe(b))),
  'ver-reserva': b => verReserva(idDe(b)),
  'pagamento': b => abrirDentro(() => formPagamento(idDe(b))),
  'mensagem': b => abrirDentro(() => formMensagem(idDe(b))),
  'excluir-reserva': b => {
    const r = reservaPor(idDe(b)); if (!r) return;
    excluirCom(r.bloqueio ? 'Excluir este bloqueio?' : `Excluir a reserva de ${esc(r.hospede)}?`, r.bloqueio ? 'As datas voltam a ficar livres.' : 'Ela sai do calendário e do financeiro. Para guardar o histórico, prefira cancelar.', () => {
      tirarDoAr(r.linkH);
      S.reservas = S.reservas.filter(x => x.id !== r.id);
      S.tarefas = S.tarefas.filter(x => !(x.reserva === r.id && !x.feita));
    }, r.bloqueio ? 'Bloqueio excluído' : 'Reserva excluída');
  },
  'cancelar-reserva': b => {
    const r = reservaPor(idDe(b)); if (!r) return;
    const cancelar = ativa(r);
    if (!cancelar) { // reativar (ou reabrir uma pré-reserva vencida) só se as datas continuam livres
      const conf = conflitoDe({ ...r, status: 'confirmada' });
      if (conf) { toast(`Não dá para reativar: as datas já estão com ${quemOcupa(conf)}.`); return; }
    }
    const eraPre = ehPre(r);
    if (cancelar) { cancelarReserva(r); return; } // cancelar pergunta antes (e o que fazer com o que já foi pago)
    mudar(() => { r.status = 'confirmada'; delete r.retido; delete r.canceladaEm; delete r.sumiuCal; if (r.limpezaDepois) { delete r.limpezaDepois; if (!limpezaDa(r)) criarLimpeza(r); } }, eraPre ? 'Reserva reativada' : 'Reserva reativada');
    refazerFolha();
  },
  'cobrar-pre': b => abrirDentro(() => formMensagem(idDe(b), 'pre')),
  'confirmar-pre': b => confirmarPre(idDe(b)),
  'res-forcar': b => { const f = b.closest('form[data-form="reserva"]'); if (!f) return; f.dataset.forcar = idDe(b); f.requestSubmit(); },
  'sumiu-manter': b => {
    const r = reservaPor(idDe(b)); if (!r || !ativa(r)) return;
    const lugar = r.sumiuCal && r.sumiuCal.canal === r.canal ? (CANAIS[r.canal] || CANAIS.outro).nome : '';
    mudar(() => { delete r.sumiuCal; delete r.uid; delete r.fonte; }, lugar ? `A reserva fica. Confira se as datas continuam fechadas no ${lugar}: lá ela não aparece mais.` : 'A reserva fica. O calendário não mexe mais nela.', false);
    refazerFolha();
  },
  'hospedes-doc': b => formHospedesDoc(idDe(b)),
  'mais-acompanhante': b => {
    const cx = $('#acs', b.closest('form')); if (!cx || cx.children.length >= 20) return;
    const i = cx.children.length;
    cx.insertAdjacentHTML('beforeend', `<div class="linha2 ac-linha"><label class="campo"><span class="sr">Nome do acompanhante ${i + 1}</span><input name="ac-nome" maxlength="80" placeholder="Nome"></label><label class="campo"><span class="sr">Documento do acompanhante ${i + 1}</span><input name="ac-doc" maxlength="30" placeholder="RG ou CPF"></label></div>`);
    cx.lastElementChild.querySelector('input').focus();
  },
  portaria: b => verPortaria(idDe(b)),
  'link-hospede': b => folhaLinkHospede(idDe(b)),
  'linkf-criar': async b => linkFNovo(idDe(b), 'Link da faxineira criado'),
  'linkf-trocar': b => { const id = idDe(b), im = imovelPor(id); if (!im || !im.linkF) return; confirmarNaCasa(id, 'Trocar o link da faxineira?', 'O link de agora para de abrir na hora: quem tem ele não vê mais as saídas. As fotos que já chegaram continuam aqui no painel. Depois, mande o link novo para quem limpa a casa.', 'Trocar o link', () => linkFNovo(id, 'Link trocado: o antigo não abre mais')); },
  'linkf-desligar': b => { const id = idDe(b), im = imovelPor(id); if (!im || !im.linkF) return; confirmarNaCasa(id, 'Desligar o link da faxineira?', 'O link para de abrir na hora. As fotos que já chegaram continuam aqui no painel. Dá para criar outro quando quiser.', 'Desligar', () => linkFDesligar(id)); },
  'casa-voltar': () => { const f = casaGuardada; casaGuardada = null; if (f) f(); },
  'h-aceitar': b => { const r = reservaPor(idDe(b)); if (!r || !r.hNova) return; mudar(() => aplicarResposta(r, r.hNova), 'Dados dos hóspedes atualizados', false); refazerFolha(); },
  'h-recusar': b => { const r = reservaPor(idDe(b)); if (!r || !r.hNova) return; mudar(() => { delete r.hNova; }, 'Ficaram os dados de antes', false); refazerFolha(); },
  'msg-link': async b => { const r = reservaPor(idDe(b)); if (!r) return; try { await garantirLinkH(r); } catch (e) { toast(e.message); return; } if (r.linkH) { r.linkMandadoEm = Date.now(); salvar(); } formMensagem(r.id, 'link'); },
  'ver-fotos': b => { verFotos(idDe(b)); },
  'respostas-buscar': () => { buscarRespostas({ forcar: true }).then(() => toast('Conferido.')).catch(e => toast(e.message)); },
  'ind-atualizar': b => { b.disabled = true; olharIndicacoes({ forcar: true }).catch(e => toast(e.message)).finally(() => { b.disabled = false; }); },
  'aval-depois': () => mudar(() => { S.perfil.avaliacaoAdiada = hoje(); }, 'Combinado. Pergunto de novo daqui a um mês.', false),
  'portaria-copiar': b => { const r = reservaPor(idDe(b)); if (r) copiar(textoPortaria(r), 'Lista copiada'); },
  'portaria-imprimir': b => {
    const r = reservaPor(idDe(b)); if (!r) return;
    $('#impressao').innerHTML = htmlPortaria(r);
    fechar();
    setTimeout(() => window.print(), 60);
  },
  recorrentes: () => folhaRecorrentes(),
  'hosp-so': () => { ui.hospSo = !ui.hospSo; render(); },
  'lic-link-livre': () => {}, // o link do WhatsApp segue normalmente
  'marcar-limpeza': b => {
    const r = reservaPor(idDe(b)); if (!r || limpezaDa(r)) return;
    mudar(() => criarLimpeza(r), `Limpeza marcada para ${rotDia(r.saida).toLowerCase()}`);
    refazerFolha();
  },
  chk: b => {
    const r = reservaPor(idDe(b)); if (!r) return;
    const campoChk = b.dataset.lado === 'E' ? 'chkE' : 'chkS', item = S.checklist[b.dataset.lado === 'E' ? 'entrada' : 'saida'][Number(b.dataset.i)];
    if (!item) return;
    mudar(() => { r[campoChk] ||= {}; if (r[campoChk][item]) delete r[campoChk][item]; else r[campoChk][item] = true; });
    refazerFolha();
    $(`.chk-i[data-lado="${b.dataset.lado}"][data-i="${b.dataset.i}"]`, dlg)?.focus();
  },
  'abrir-whats': a => {
    const r = reservaPor(idDe(a)), f = a.closest('form'); if (!r || !f) return;
    a.href = linkWhats(r.fone, f.elements.texto.value);
    const modelo = S.mensagens.find(m => m.id === f.elements.modelo.value);
    r.msgs = [...(r.msgs || []), { nome: modelo?.nome || 'Mensagem', data: hoje() }].slice(-12);
    salvar();
  },
  'copiar-msg': b => copiar(b.closest('form').elements.texto.value, 'Mensagem copiada'),
  'ver-hospede': b => verHospede(b.dataset.chave),

  'nova-tarefa': b => formTarefa('', { tipo: b.dataset.tipo }),
  'editar-tarefa': b => abrirDentro(() => formTarefa(idDe(b))),
  'tarefa-feita': b => alternarTarefa(idDe(b)),
  'excluir-tarefa': b => {
    const x = S.tarefas.find(t => t.id === idDe(b)); if (!x) return;
    excluirCom('Excluir esta tarefa?', esc(x.titulo), () => { S.tarefas = S.tarefas.filter(t => t.id !== x.id); }, 'Tarefa excluída');
  },

  'nova-despesa': () => formDespesa(),
  'editar-despesa': b => formDespesa(idDe(b)),
  'excluir-despesa': b => {
    const d = S.despesas.find(x => x.id === idDe(b)); if (!d) return;
    excluirCom('Excluir esta despesa?', `${esc(d.desc || catDe(d.cat).nome)}, ${din(d.valor)}.${d.conta ? ' A conta volta a ficar em aberto neste mês.' : ''}`, () => { S.despesas = S.despesas.filter(x => x.id !== d.id); }, 'Despesa excluída');
  },
  'nova-conta': () => formConta(),
  'editar-conta': b => formConta(idDe(b)),
  'pagar-conta': b => pagarConta(idDe(b), b.dataset.mes || mesDe(hoje())),
  'excluir-conta': b => {
    const c = S.contas.find(x => x.id === idDe(b)); if (!c) return;
    excluirCom(`Excluir a conta ${esc(c.nome)}?`, 'O que já foi pago continua nas despesas.', () => { S.contas = S.contas.filter(x => x.id !== c.id); }, 'Conta excluída');
  },
  meta: formMeta,

  'novo-imovel': () => formImovel(),
  'foto-tirar': b => { const cx = b.closest('.foto-campo'); if (!cx) return; cx.querySelector('[name=foto]').value = ''; cx.querySelector('.foto-previa').innerHTML = semFoto(cx.closest('form')?.elements.nome?.value); cx.querySelector('.foto-rot').textContent = 'Escolher foto'; cx.querySelector('.foto-dica').textContent = 'Sem foto, a casa aparece com as iniciais do nome. Toque em Salvar para guardar.'; b.hidden = true; },
  'editar-imovel': b => formImovel(idDe(b)),
  'm3d-form': b => formModelo3d(idDe(b)),
  'm3d-pedir': b => { if (pago3d()) pedirModelo3d(idDe(b)); },
  'm3d-recebi': b => { const id = idDe(b); mudar(() => { S.modelos3d[id] = { ...m3dDe(id), entregueEm: hoje() }; }, 'Que bom! O modelo está guardado como entregue.', false); },
  'excluir-imovel': b => {
    const im = imovelPor(idDe(b)); if (!im) return;
    const n = S.reservas.filter(r => r.imovel === im.id).length;
    excluirCom(`Excluir ${esc(im.nome)}?`, n ? `Junto vão ${plural(n, 'reserva', 'reservas')}, as tarefas, as despesas e as contas deste imóvel.` : 'O imóvel sai do painel.', () => {
      tirarDoAr(im.linkF, ...S.reservas.filter(x => x.imovel === im.id).map(x => x.linkH));
      S.imoveis = S.imoveis.filter(x => x.id !== im.id);
      for (const k of ['reservas', 'tarefas', 'despesas', 'contas', 'epocas']) S[k] = S[k].filter(x => x.imovel !== im.id);
    }, 'Imóvel excluído');
  },
  'nova-epoca': b => formEpoca('', { nome: b.dataset.nome, inicio: b.dataset.inicio, fim: b.dataset.fim }),
  'editar-epoca': b => formEpoca(idDe(b)),
  'excluir-epoca': b => { const e = S.epocas.find(x => x.id === idDe(b)); if (e) excluirCom('Excluir este preço?', esc(e.nome), () => { S.epocas = S.epocas.filter(x => x.id !== e.id); }, 'Preço excluído'); },
  'novo-modelo': () => formModelo(),
  'editar-modelo': b => formModelo(idDe(b)),
  'excluir-modelo': b => { const m = S.mensagens.find(x => x.id === idDe(b)); if (m) excluirCom('Excluir esta mensagem?', esc(m.nome), () => { S.mensagens = S.mensagens.filter(x => x.id !== m.id); }, 'Mensagem excluída'); },
  checklist: b => formChecklist(b.dataset.lado),
  taxas: formTaxas,
  perfil: formPerfil,
  tour: () => abrirTour(),
  'importar-ics': formImportarICS,
  'ver-calendarios': b => { fechar(); verCalendarios(idDe(b)); },
  'cal-remover': b => {
    const im = imovelPor(b.dataset.imovel), c = im?.calendarios?.find(x => x.id === idDe(b)); if (!c) return;
    mudar(() => { im.calendarios = im.calendarios.filter(x => x.id !== c.id); }, 'Calendário tirado. As reservas que vieram dele continuam.');
    refazerFolha();
  },
  'cal-buscar': () => { atualizarCalendarios({ forcar: true, avisar: true }).catch(() => {}); if (dlg.open) refazerFolha(); else render(); },
  'agenda-criar': async b => {
    const id = idDe(b); if (!imovelPor(id) || b.disabled || S.exemplo) return;
    // o link precisa de um lugar na nuvem para ficar no ar: quem não tem conta cria primeiro, e o link sai em seguida
    if (!nuvem) return formCriarConta({ motivo: 'agenda', depois: () => { if (!imovelPor(id)) return; mudar(() => { imovelPor(id).agenda = novoToken(); }, 'Conta criada e link do painel pronto.', false); verCalendarios(id); sincronizar(); } });
    if (nuvem.pausa) return toast('A senha da conta mudou em outro aparelho. Entre de novo em Ajustes para criar o link.');
    b.disabled = true;
    try {
      mudar(() => { imovelPor(id).agenda = novoToken(); }, 'Link do painel criado', false);
      refazerFolha();
      await sincronizar();
    } catch (e) { toast(e.message); b.disabled = false; }
  },
  'sem-plataformas': () => mudar(() => { S.perfil.semCal = true; }, 'Combinado. Para ligar depois, vá em Ajustes.'),
  'recarregar': () => location.reload(),
  'versao-fechar': () => { $('#versao-nova')?.remove(); versaoNova = false; versaoVista = Date.now(); }, // continua na versão de agora; o aviso volta em 15 min
  'copiar-link': b => { const r = S.reservas.find(x => x.linkH && b.dataset.link?.endsWith(x.linkH)); if (r) { r.linkMandadoEm = Date.now(); salvar(); } copiar(b.dataset.link, 'Link copiado'); },

  'criar-conta': () => (codigoLigado() && !nuvem?.codigo ? formEntrar() : formCriarConta(nuvem?.codigo ? { migrar: true } : {})),
  'criar-conta-inicio': () => (codigoLigado() ? formEntrar({ inicio: true }) : formCriarConta({ inicio: true })),
  'entrar-email': b => formEntrar({ inicio: b.dataset.inicio === '1' }),
  'entrar-senha': b => { if (b.dataset.inicio === '1') formCriarConta({ inicio: true }); else formEntrarConta(); },
  'codigo-reenviar': b => { if (!codigoCtx || b.disabled) return; b.disabled = true; pedirCodigo(codigoCtx.email).then(() => toast('Mandei outro código. O anterior deixa de valer.')).catch(e => toast(e.message)).finally(() => { b.disabled = false; }); },
  'codigo-voltar': () => { if (codigoCtx) formEntrar({ inicio: codigoCtx.inicio, email: codigoCtx.email }); },
  'esqueci-senha': () => formRecuperar(),
  'copiar-chave-rec': b => copiar(b.dataset.k, 'Chave copiada'),
  'ver-chave-rec': async b => {
    if (!nuvem?.email || b.disabled) return;
    b.disabled = true;
    try { const rk = await lerChaveRec(); if (rk) verChaveRec(rk); else { render(); toast('Sua conta ainda não tem chave. Toque em Criar a chave de recuperação.'); } }
    catch (e) { toast(e.message); } finally { b.disabled = false; }
  },
  'criar-chave-rec': async b => {
    if (!nuvem?.email || nuvem.pausa || b.disabled) return;
    b.disabled = true;
    try { const rk = await gerarChaveRec(); render(); verChaveRec(rk, true); }
    catch (e) { toast(e.message); } finally { b.disabled = false; }
  },
  'migrar-conta': async b => { if (!nuvem?.codigo || b.disabled) return; b.disabled = true; await sincronizar(); b.disabled = false; if (nuvem?.codigo) formCriarConta({ migrar: true }); },
  'sem-conta': () => mudar(() => { S.perfil.semConta = true; }, 'Combinado. Para criar depois, vá em Ajustes.'),
  'entrar-conta': () => (codigoLigado() ? formEntrar() : formEntrarConta()),
  'trocar-senha': async b => { if (!nuvem?.email || b.disabled) return; b.disabled = true; await sincronizar(); b.disabled = false; formTrocarSenha(); },
  reentrar: formReentrar,
  'ver-senha': b => { for (const el of $$('input[name^="senha"]', b.closest('form'))) { el.type = b.checked ? 'text' : 'password'; if (b.checked) { const x = el.value; el.value = ''; el.value = x; } } }, // senha forte do iPhone só aparece com o valor regravado
  'sair-conta': b => pedirSaida(b),
  'ver-codigo': () => verCodigo(),
  'copiar-codigo': () => copiar(fmtCodigo(nuvem?.codigo), 'Código copiado'),
  'copiar-convite': () => copiar(linkConvite(), 'Link copiado'),
  sincronizar: async () => {
    if (!nuvem) return;
    await sincronizar();
    if (!nuvem) return; // a conta foi apagada em outro aparelho: o aviso já saiu
    const novidades = nuvem.erro ? [] : await buscarRespostas({ forcar: true, avisar: false }).catch(() => []);
    const recentes = Date.now() - novidadesEm < 4000 ? novidadesUlt : []; // o que acabou de chegar pelos links vale mais que o "Tudo sincronizado"
    toast(nuvem.erro ? nuvem.erro : novidades.length ? avisosTxt(novidades) : recentes.length ? avisosTxt(recentes) : 'Tudo sincronizado');
    atualizarCalendarios({ forcar: true }).catch(() => {});
  },
  'desligar-nuvem': () => confirmar('Desligar este aparelho da nuvem?', 'Os dados continuam neste aparelho, mas param de sincronizar. Para religar, use o código.', 'Desligar', () => { desligarNuvem(); render(); toast('Aparelho desligado da nuvem'); }),
  'apagar-nuvem': () => { const asn = assinaturaAuto(); confirmar(nuvem?.email ? 'Apagar a conta?' : 'Apagar a conta da nuvem?', `${asn ? '<b>A renovação no cartão é cancelada junto: nenhuma cobrança nova.</b> ' : ''}A cópia ${nuvem?.email ? 'guardada na conta' : 'na nuvem'} e os links de agenda somem${nuvem?.email ? ', e esse e-mail deixa de entrar' : ''}. Este e os outros aparelhos ficam com o que já têm, mas param de sincronizar. Não dá para desfazer.`, nuvem?.email ? 'Apagar a conta' : 'Apagar da nuvem', async () => {
    try { const k = await chaves(), comEmail = !!nuvem.email;
      // primeiro para a cobrança no cartão; se o Mercado Pago não confirmar, nada é apagado
      if (asn) { try { await api('/assinatura/cancelar', { metodo: 'POST', corpo: { id: asn.id, pid: asn.pid, licenca: S.licenca || '' } }); } catch (e) { if (e.status !== 404) throw new Error(`Não consegui cancelar a renovação no cartão agora. Nada foi apagado. ${e.status === 502 ? 'Tente de novo em instantes.' : 'Tente de novo ou chame no WhatsApp.'}`); } guardarAssinatura(null); } if (S.indicacao?.codigo && S.pid) await api(`/cofre/${k.id}/indicacao`, { metodo: 'DELETE', auth: k.auth, corpo: { codigo: S.indicacao.codigo, pid: S.pid } }).catch(() => {}); await api(`/cofre/${k.id}`, { metodo: 'DELETE', auth: k.auth }); desligarNuvem(); render(); toast(comEmail ? (asn ? 'Conta apagada e renovação no cartão cancelada. O painel continua neste aparelho.' : 'Conta apagada. O painel continua neste aparelho.') : 'Conta apagada da nuvem'); }
    catch (e) { toast(e.message); }
  }); },
  'ia-config': formIA,
  'ia-atualizar': () => { pedirResumoIA({ forcar: true }); },

  relatorio: b => verRelatorio(b.dataset.mes || ui.finMes),
  'rel-casa': b => verRelatorio(b.dataset.mes, b.dataset.im || ''),
  'rel-copiar': b => copiar(relatorio(b.dataset.mes, b.dataset.im || '').texto.replace(/\*/g, ''), 'Resumo copiado'),
  'rel-whats': b => { window.open(linkWhats('', relatorio(b.dataset.mes, b.dataset.im || '').texto), '_blank', 'noopener'); },
  'rel-imprimir': b => {
    $('#impressao').innerHTML = relatorio(b.dataset.mes, b.dataset.im || '').html;
    fechar();
    setTimeout(() => window.print(), 60);
  },

  backup: () => { baixar(`painel-backup-${hoje()}.json`, JSON.stringify(S, null, 1), 'application/json'); toast('Backup baixado. Guarde o arquivo num lugar seguro.'); },
  'lic-pix': b => { if (!aceitou()) return pedirAceite(b); const v = Number(b.dataset.valor); if (v > 0) copiar(pixCopiaECola(v), 'Pix copiado. Cole no app do seu banco, em Pix copia e cola.'); }, // o botão leva o valor que está na tela
  'lic-pagar': async b => {
    if (!aceitou()) return pedirAceite(b);
    const raiz = b.closest('.pg-corpo'), c = contaPagar(raiz.dataset.modo);
    b.disabled = true; b.textContent = 'Abrindo o pagamento…';
    try {
      const r = await api('/pagar', { metodo: 'POST', corpo: c.casas ? { pid: S.pid, modo: c.modo === 'mais' ? 'plano' : 'novo', casas: true, plano: c.plano.id, licenca: S.licenca || '', anterior: assinaturaAuto()?.id || '', volta: location.origin + location.pathname, ...(S.indicadoPor ? { ind: S.indicadoPor } : {}), ...(nuvem?.email ? { email: nuvem.email } : {}), ...(ui.semGratis ? { semGratis: true } : {}) }
        : { pid: S.pid, modo: c.modo, q: c.q, plano: c.plano ? c.plano.id : '', ...(c.gratis ? { gratis: true } : {}), licenca: liberado() ? S.licenca : '', volta: location.origin + location.pathname } });
      if (!r.pedido || (!r.semPagamento && !/^https?:\/\//.test(r.url || ''))) throw new Error('O pagamento não abriu agora.');
      lsGravar(K_PEDIDO, JSON.stringify({ id: r.pedido, url: r.url || '', valor: r.valor, pid: S.pid, criado: Date.now(), ...(r.gratis ? { gratis: true } : {}), ...(c.casas ? { casas: true, plano: c.plano.id, modo: c.modo === 'mais' ? 'plano' : 'novo' } : {}) }));
      pg.vezes = 0; pg.recusado = false;
      if (r.semPagamento) { // nada a pagar agora: o que falta é o cartão
        b.disabled = false;
        if (raiz.closest('#folha')) { fechar(); await abrirAssinatura(c.plano.id, b, r.pedido); return; } // mudar de plano pelos Ajustes: vai direto para a assinatura
        olharPedido(); return;
      }
      location.href = r.url;
    } catch (e) {
      if (e.gratisUsado && !ui.semGratis) { ui.semGratis = true; repintarPagar(raiz, null, { estado: true }); const el = raiz.querySelector('#pg-erro'); if (el) { el.textContent = e.message; el.hidden = false; } return; } // a tela passa a mostrar a cobrança de hoje
      repintarPagar(raiz);
      const el = raiz.querySelector('#pg-erro');
      if (el) { el.textContent = `${e.message} Se preferir, use uma das outras formas, logo abaixo.`; el.hidden = false; raiz.querySelector('.pg-manual')?.setAttribute('open', ''); }
    }
  },
  'pg-forma': b => {
    ui.pgForma = b.dataset.forma === 'pix' ? 'pix' : 'cartao'; lsGravar(K_FORMA, ui.pgForma);
    const raiz = b.closest('.pg-corpo'); if (!raiz) return;
    repintarPagar(raiz);
    raiz.querySelector(`#pg-aba-${ui.pgForma}`)?.focus({ preventScroll: true });
  },
  'lic-desistir': b => { const raiz = b.closest('.pg-corpo'); largarPedido(); if (raiz) repintarPagar(raiz); else render(); },
  'lic-link': (b, e) => { // cartão e comprovante abrem outra página, mas só depois do aceite
    if (!aceitou()) { e.preventDefault(); pedirAceite(b); return; }
    if (b.dataset.passo === 'ass') { S.assinatura = { plano: contaPagar(b.closest('.pg-corpo').dataset.modo).plano.id, em: hoje() }; salvar(); } // para não oferecer outra assinatura na renovação
  },
  'lic-sem-assinatura': b => { const raiz = b.closest('.pg-corpo'); delete S.assinatura; salvar(); repintarPagar(raiz); },
  'lic-aceite': b => {
    if (b.checked) aceitar(); else { delete S.termos; salvar(); }
    b.closest('.pg-corpo').classList.toggle('aceito', b.checked);
    const cx = b.closest('.pg-aceite'); cx.classList.remove('falta'); cx.querySelector('.pg-aceite-erro').hidden = true;
  },
  'lic-aceitar': b => { aceitar(); fechar(); if (b.dataset.cod) liberarCom(b.dataset.cod, true); else { render(); toast('Aceite registrado.'); } },
  'ver-termos': () => folhaAceite(),
  'lic-qtd': b => { const raiz = b.closest('.pg-corpo'); if (!raiz) return; ui.qtd = Number(b.dataset.q) || 1; repintarPagar(raiz, b.dataset.foco || '+'); },
  'lic-plano': b => { const raiz = b.closest('.pg-corpo'); if (!raiz) return; ui.plano = b.dataset.plano; repintarPagar(raiz, b.dataset.foco); },
  'lic-casas': b => { const raiz = b.closest('.pg-corpo'); if (!raiz) return; ui.casas = b.dataset.plano; repintarPagar(raiz, b.dataset.foco); },
  'cartao-continuar': b => { const ped = pedidoPendente(); if (ped) abrirAssinatura(ped.plano || 'm', b, ped.id).catch(() => {}); },
  renovar: () => { if (liberado() && LIC.ate) folhaRenovar(); },
  'cartao-gratis': b => { if (!pg.cartao) return; abrirAssinatura(pg.cartao.plano || 'm', b, pg.cartao.pedido).catch(() => {}); },
  'assinar-abrir': () => { if (!aceitou()) return folhaAceite(); folhaAssinar(); },
  'assinar-largar': () => { guardarAssinatura(null); asg.vezes = 0; repintarAssinatura(); if (!dlg.open) render(); },
  'lic-chave': b => { if (!aceitou()) return pedirAceite(b); copiar(PIX.chave, 'Chave Pix copiada'); },
  'mais-imoveis': abrirMais,
  'lic-copiar': b => copiar(b.dataset.cod, 'Código copiado'),
  'carregar-exemplo': () => {
    const carregar = () => { const { nome, tema } = S.perfil; mudar(() => { S = exemplo(); S.perfil.nome = nome; S.perfil.tema = tema; }, 'Exemplo carregado'); irPara(inicioDaArea()); };
    if ((S.imoveis.length || S.casas.length || S.leiloes.length) && !S.exemplo) confirmar('Trocar tudo pelo exemplo?', 'O exemplo entra no lugar do que você anotou. Baixe um backup antes, se quiser guardar.', 'Trocar pelo exemplo', carregar);
    else carregar();
  },
  'comecar-zero': () => {
    const zerar = () => {
      const { nome, tema } = S.perfil;
      if (!S.exemplo) limparEscolaAqui(); // o progresso e as fotos da Escola também saem
      mudar(() => { const s = novoPainel(); s.perfil.nome = nome; s.perfil.tema = tema; S = s; }, 'Painel zerado');
      irPara(inicioDaArea());
    };
    // saindo do exemplo: quem ainda não liberou este aparelho fica sabendo que o próximo passo é o pagamento
    if (S.exemplo) return confirmar('Começar o seu painel?', `O exemplo some e o painel fica vazio, pronto para os seus imóveis.${licAparelho()?.codigo ? '' : ` Depois você cria a sua conta e escolhe o plano: ${diasGratis()} dias grátis, e depois a partir de R$&nbsp;${numP(PIX.casas[0].valor)} por mês, pelo número de casas.`}`, 'Começar o meu painel', zerar, '');
    confirmar('Apagar tudo e começar do zero?', `Imóveis, reservas, tarefas${vendasLigada() ? ', despesas, casas à venda, leilões' : ', despesas'} e o progresso e os certificados da Escola somem deste aparelho${nuvem ? ', da sua conta e dos outros aparelhos que estão nela' : ''}. Baixe um backup antes, se quiser guardar.`, 'Apagar tudo', zerar);
  },

  'cal-mes': b => { const d = Number(b.dataset.d); ui.mes = d ? addMes(ui.mes, d) : mesDe(hoje()); ui.calScroll = null; render(); },
  'fin-mes': b => { const d = Number(b.dataset.d); ui.finMes = d ? addMes(ui.finMes, d) : mesDe(hoje()); render(); },
  'fin-ir-mes': b => { ui.finMes = b.dataset.mes; render(); },
  'res-seg': b => { ui.resSeg = b.dataset.seg; render(); },
  'tar-tipo': b => { ui.tarTipo = b.dataset.tipo || ''; render(); },
};
/* ---------- a área de compra e venda ----------
   O casas.js é carregado antes deste arquivo e deixa uma função pronta. Aqui ela
   recebe as peças do painel e devolve as abas, as telas e as ações da área. */
if (typeof window.ChaveVendas === 'function') {
  CV = window.ChaveVendas({
    estado: () => S, ui, render, irPara, mudar, folha, fechar, erro, excluirCom, toast, copiar, linkWhats, saudacao, vazioBox, podeNovoImovel, folhaMais: abrirMais,
    imprimir: html => { $('#impressao').innerHTML = html; fechar(); setTimeout(() => window.print(), 60); },
    esc, ic, uid, din, din0, lerValor, valorOu0, plural, soma, r2, hoje, parse, ehData, addDias, difDias, mesDe, addMes, diasNoMes, pad, feriado,
    rotData, rotDataBR, rotDataLonga, rotDia, MES_C, cabeca, bloco, linkAcao, medidor, campo, radios, inputValor, td, $,
  });
  ABAS.push(...CV.ABAS); Object.assign(VIEWS, CV.VIEWS); Object.assign(ACOES, CV.ACOES);
}
document.addEventListener('toggle', e => { const d = e.target; if (d && d.classList && d.classList.contains('pg-depois') && !d.open && pg.estado !== 'auto') d.open = true; }, true);
const marcaDe = b => `${b.dataset.a}|${b.dataset.id || b.dataset.d || b.dataset.seg || b.dataset.tipo || b.dataset.mes || b.dataset.sub || b.dataset.etapa || b.dataset.k || b.dataset.v || ''}`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const fn = ACOES[b.dataset.a]; if (!fn) return;
  if (b.tagName === 'A' && !['abrir-whats', 'lic-link', 'lic-link-livre'].includes(b.dataset.a)) e.preventDefault(); // esses seguem o link
  const marca = marcaDe(b);
  fn(b, e);
  // a tela foi refeita e o botão clicado sumiu: devolve o foco ao botão equivalente
  if (!document.contains(b) && !dlg.open) $$('#v [data-a]').find(x => marcaDe(x) === marca)?.focus({ preventScroll: true });
});
document.addEventListener('submit', e => {
  if (e.target.id === 'bv-form') {
    e.preventDefault();
    const nome = String(new FormData(e.target).get('nome') || '').trim(), modo = e.submitter?.value || 'zero', tema = S.perfil.tema;
    const naV = areaV();
    S = modo === 'exemplo' ? exemplo() : novoPainel();
    S.boasVindas = false; S.perfil.nome = nome; S.perfil.tema = tema;
    irPara(naV ? 'v-inicio' : 'inicio');
    salvar().then(() => (modo === 'exemplo' ? null : conferirLicenca())).then(() => { if (!falhouSalvar && !armaz.privado && !travado()) toast(modo === 'exemplo' ? 'Exemplo carregado. Para usar com os seus imóveis, toque em Começar o meu painel.' : naV ? 'Tudo pronto. Comece cadastrando uma casa ou um leilão.' : 'Tudo pronto. Comece cadastrando o seu imóvel.'); });
    return;
  }
  if (e.target.dataset.form === 'liberar') {
    e.preventDefault();
    const b = e.target.querySelector('[type=submit]'); b.disabled = true;
    liberarCom(new FormData(e.target).get('codigo')).finally(() => { b.disabled = false; });
    return;
  }
  if (e.target.dataset.form === 'avaliacao') { e.preventDefault(); enviarAvaliacao(e.target); return; }
  if (CV && CV.aoEnviar(e)) return;
  const f = e.target.closest('[data-form="tarefa-rapida"]');
  if (!f) return;
  e.preventDefault();
  const fd = new FormData(f), titulo = String(fd.get('titulo') || '').trim(), q = fd.get('quando');
  if (!titulo) { f.querySelector('input').focus(); return; }
  const data = q === '' ? '' : addDias(hoje(), Number(q));
  f.elements.titulo.value = ''; // anotada: o campo volta vazio para a próxima
  mudar(() => { S.tarefas.push({ id: uid(), titulo, tipo: ui.tarTipo || 'outro', imovel: S.imoveis.length === 1 ? S.imoveis[0].id : '', data, feita: false, feitaEm: null, reserva: '', quem: '', custo: 0, criada: hoje() }); }, data ? `Anotado para ${rotDia(data).toLowerCase()}` : 'Anotado, sem data', false);
  const novo = $('#tar-rapida'); if (novo) { novo.focus(); novo.form.elements.quando.value = q; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'busca-res') { ui.busca = e.target.value; $('#res-lista').innerHTML = listaReservas(); return; }
  if (CV && CV.aoDigitar(e)) return;
  const f = e.target.closest('form[data-form="reserva"]');
  if (f && e.target.name !== 'obs') atualizarFormReserva(f, e.target);
  const fp = e.target.closest('form[data-form="pagamento"]');
  if (fp && (e.target.name === 'sinal' || e.target.name === 'recebido')) atualizarFormPagamento(fp, e.target); // o "falta receber" acompanha o que se digita
});
document.addEventListener('change', e => {
  const alvo = e.target;
  if (alvo.id === 'arq-backup') { if (alvo.files[0]) restaurar(alvo.files[0]); alvo.value = ''; return; }
  if (alvo.id === 'arq-foto') { fotoEscolhida(alvo); return; }
  if (alvo.id === 'arq-ics') {
    const arq = alvo.files[0], f = alvo.form; if (!arq) return;
    const fr = new FileReader();
    fr.onload = () => { icsLido = lerICS(fr.result); previaICS(f); };
    fr.readAsText(arq);
    return;
  }
  const f = alvo.closest('form[data-form]'); if (!f) return;
  if (f.dataset.form === 'reserva') atualizarFormReserva(f, alvo);
  if (f.dataset.form === 'pagamento') atualizarFormPagamento(f, alvo);
  if (f.dataset.form === 'ics') previaICS(f);
  if (f.dataset.form === 'mensagem' && alvo.name === 'modelo') {
    const r = reservaPor(f.dataset.id), m = S.mensagens.find(x => x.id === alvo.value);
    if (r && m) f.elements.texto.value = preencher(m.texto, r);
    if (r && m && m.id === 'link' && !r.linkH) garantirLinkH(r).then(ok => { if (ok && f.isConnected && f.elements.modelo.value === 'link') f.elements.texto.value = preencher(m.texto, r); }).catch(e => toast(e.message)); // a mensagem do link cria o link na hora
  }
});
document.addEventListener('scroll', e => { if (e.target.id === 'cal-rolo') ui.calScroll = e.target.scrollLeft; }, true);
let ajusteTimer;
window.addEventListener('resize', () => { clearTimeout(ajusteTimer); ajusteTimer = setTimeout(() => { if (ui.aba === 'calendario' && pronto && !S.boasVindas) ajustarCalendario(); }, 120); });
window.addEventListener('afterprint', () => { $('#impressao').innerHTML = ''; });
window.addEventListener('hashchange', () => { if (lerConvite() || lerLiberacao() || lerPago()) return; if (!S.boasVindas) { irPara(abaDoEndereco()); irParaParte(); } });
// a escola (outra aba, ou a página de antes, no botão de voltar) gravou progresso: o painel leva para a conta
window.addEventListener('storage', e => { if (e.key === K_ESCOLA) escolaMudou(); });
window.addEventListener('pageshow', e => { if (e.persisted) { if (painelFicouVelho()) { location.reload(); return; } escolaMudou(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (painelFicouVelho()) { location.reload(); return; } escolaMudou(); } });
// voltou para o painel (da página de pagamento, por exemplo): confere na hora se o pagamento caiu
document.addEventListener('visibilitychange', () => { if (!document.hidden && pronto && !SINC_ESCOLA && pedidoPendente()) { pg.vezes = 0; olharPedido(); } });
document.addEventListener('keydown', e => {
  if (S.boasVindas || precisaConta() || dlg.open || travado() || e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const v = areaV();
  if (e.key === 'n' && v) { e.preventDefault(); ACOES['v-nova-casa'](); }
  else if (e.key === 'n' && S.imoveis.length) { e.preventDefault(); formReserva(''); }
  const k = (v ? { 1: 'v-inicio', 2: 'v-casas', 3: 'v-leiloes', 4: 'v-calc', 5: 'v-financeiro' } : { 1: 'inicio', 2: 'calendario', 3: 'reservas', 4: 'tarefas', 5: 'financeiro' })[e.key]; if (k) irPara(k);
});
// virou o dia com o painel aberto: atualiza
let diaVisto = hoje();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && hoje() !== diaVisto) { diaVisto = hoje(); ui.mes = mesDe(diaVisto); ui.finMes = mesDe(diaVisto); ui.calScroll = null; if (!dlg.open) render(); }
});
if (document.fonts?.ready) document.fonts.ready.then(() => { if (ui.aba === 'calendario' && pronto && !S.boasVindas) ajustarCalendario(); });

(async () => {
  if (SINC_ESCOLA) return sincParaEscola(); // o painel escondido da escola: só leva o progresso para a conta
  if (MODO_TESTE) document.title = 'Chave: versão de teste';
  const pedida = abaDoEndereco(); // com #vendas, liga a área neste aparelho
  S = await carregar();
  // veio da página de vendas para entrar ou criar a conta, mas este aparelho está no exemplo (a pessoa olhou o exemplo antes de assinar):
  // o exemplo sai (ele nunca é guardado) e a tela de entrar abre, senão quem acabou de assinar cai no exemplo e não acha a própria conta
  const qIni = new URLSearchParams(location.search);
  if (S.exemplo && (qIni.has('entrar') || qIni.has('criar'))) { const tema = S.perfil.tema; S = vazio(); S.boasVindas = true; S.perfil.tema = tema; }
  // link da página de vendas (#exemplo): quem ainda não tem painel neste aparelho cai direto no exemplo, sem passar pela apresentação
  if (pedida === 'exemplo' && S.boasVindas) { const tema = S.perfil.tema; S = exemplo(); S.boasVindas = false; S.perfil.tema = tema; }
  ui.aba = ABAS.includes(pedida) && (!pedida.startsWith('v-') || vendasLigada()) ? pedida : vendasLigada() && lsLer(K_AREA) === 'v' ? 'v-inicio' : 'inicio';
  await Promise.all([conferirArmazenamento(), carregarNuvem()]);
  pegarEscola(); // voltou da escola: o progresso de lá entra antes de tudo
  pronto = true;
  if (!S.boasVindas) await salvar(); // regrava nas duas cópias (e testa se o navegador deixa)
  await conferirLicenca();
  const q = new URLSearchParams(location.search), planoQ = q.get('plano'), abrirCriar = q.has('criar'), abrirEntrar = q.has('entrar'), emailQ = q.get('email') || '';
  if (planoCasas(planoQ)) ui.casas = planoQ;
  if (q.has('nao-contar') || q.has('contar')) { lsGravar(K_NAO_CONTAR, q.has('nao-contar') ? '1' : null); toast(q.has('nao-contar') ? 'Este aparelho não entra mais nas contas do Chave.' : 'Este aparelho voltou a contar.'); } // dono do Chave e testes
  if (/^[A-Za-z0-9]{6,10}$/.test(q.get('ind') || '')) lsGravar(K_IND, q.get('ind').toUpperCase()); // chegou pelo link de indicação de alguém
  render();
  irParaParte(); // veio da Escola com #ajustes/epocas, por exemplo
  if (!nuvem) expirarPreReservas(); // uma pré-reserva pode ter vencido com o painel fechado (com conta, vence depois de sincronizar: iniciarNuvem)
  if (['criar', 'entrar', 'plano', 'email', 'ind'].some(k => q.has(k))) { for (const k of ['criar', 'entrar', 'plano', 'email', 'ind']) q.delete(k); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  if (!nuvem) conferirServidor().then(() => { // sem conta neste aparelho: a tela inicial precisa saber se o servidor entra por código
    if (abrirCriar && S.boasVindas) (codigoLigado() ? formEntrar({ inicio: true }) : formCriarConta({ inicio: true }));
    else if (abrirEntrar && S.boasVindas) (codigoLigado() ? formEntrar({ email: emailQ }) : formEntrarConta(emailQ));
    else if (!dlg.open && (S.boasVindas || precisaConta())) render();
  });
  lerConvite();
  lerLiberacao();
  lerPago();
  if (pedidoPendente()) verPagamento(); // pedido de pagamento em aberto: acompanha até cair, com ou sem a tela de pagamento na frente
  lerAssinou();
  if (assinaturaAuto()) setTimeout(() => olharAssinatura(), 1200); // renovação no cartão: confere se a assinatura terminou ou se veio cobrança
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pronto && assinaturaAuto()) olharAssinatura(); });
  iniciarNuvem();
  if (nuvem) setTimeout(tourDaCasaSeFaltar, 2500);
})();
})();
