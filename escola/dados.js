// Escola Chave: o que fica guardado, os exemplos e a regra única da reserva (sinal, contrato, mensagens). Quem desenha é o ferramentas.js
window.DADOS = (() => {
  /* ---------- números e textos ---------- */
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = t => { if (typeof t === 'number') return isFinite(t) && t > 0 ? t : 0; const v = parseFloat(String(t ?? '').replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
  const vazio = v => v == null || v === '' || (typeof v === 'string' && !v.trim());
  const mil = n => Math.round(n).toLocaleString('pt-BR');
  const din = n => `R$\u00a0${mil(n || 0)}`;
  /* com centavos só quando eles existem: 1.200,50 não vira 1.201 */
  const fmt = v => { const x = Math.round((+v || 0) * 100) / 100; return x.toLocaleString('pt-BR', Number.isInteger(x) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  /* número que não é dinheiro: 15,5 continua 15,5 */
  const fmtN = v => (Math.round((+v || 0) * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const dinC = n => `R$\u00a0${fmt(n)}`;
  const plural = (n, um, v) => `${n} ${n === 1 ? um : v}`;
  const eLista = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
  const maius = t => t.charAt(0).toUpperCase() + t.slice(1), minus = t => t.charAt(0).toLowerCase() + t.slice(1);

  /* ---------- datas ---------- */
  const DIAS = 864e5, HORA = 36e5, SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const dia = t => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(t || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const so = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  const mais = (d, n) => { const x = so(d); x.setDate(x.getDate() + n); return x; };
  const dif = (a, b) => Math.round((so(a) - so(b)) / DIAS);
  const ext = (d, mes = true) => `${d.getDate()}${mes ? ' de ' + d.toLocaleDateString('pt-BR', { month: 'long' }) : ''}`;
  const aHora = d => (d.getHours() === 1 ? 'à 1h' : `às ${d.getHours()}h`);
  const quando = (d, agora) => { const k = dif(d, agora); return k === 0 ? `hoje, ${aHora(d)}` : k === 1 ? `amanhã, ${ext(d)}, ${aHora(d)}` : `${SEMANA[d.getDay()]}, ${ext(d)}, ${aHora(d)}`; };
  const cheia = d => { const x = new Date(d); if (x.getMinutes() || x.getSeconds() || x.getMilliseconds()) x.setHours(x.getHours() + 1, 0, 0, 0); return x; };

  /* ---------- começa tudo vazio ---------- */
  const CONTAS = [['luz', 'Luz', 220], ['agua', 'Água', 90], ['gas', 'Gás', 70], ['net', 'Internet', 100], ['cond', 'Condomínio', 500], ['iptu', 'IPTU do ano todo', 1440], ['fin', 'Financiamento', null], ['fax', 'Faxina mensal', null], ['pis', 'Piscina', 200], ['jar', 'Jardim', 150], ['con', 'Consertos', 350], ['ir', 'Imposto de renda do aluguel', null], ['troca', 'Troca de enxoval e louça', null], ['out', 'Outras contas', null]];
  const cinco5 = () => [null, null, null, null, null];
  const PADRAO = {
    v: 4, conferir: {}, casas: [], qual: 0, tom: 'caloroso', quem: { nivel: '', tipo: '', pulou: 0 }, /* quem: as duas perguntas do Início */
    contas: Object.fromEntries(CONTAS.map(([k]) => [k, null])), noites: null, naosei: false, meta: null, limpeza: null, cobra: null, epoca: 1, nivel: 0, parecidas: [cinco5(), cinco5(), cinco5(), cinco5()],
    taxa: { quero: null, pct: 16, vezes: null }, vesp: { luz: null, roupa: null, normal: null, sobra: 50, diaria: null, air: false },
    lucro: { noites: null, diaria: null, estadias: null, cobrada: null, onde: '', air: null, com: null },
    casa: { nome: '', tipo: 'Casa', cidade: '', pessoas: null, entra: '', sai: '', melhor: '', perto: '', liga: '', piscina: '', titulo: '', modelo: null, boas: '' }, desc: ['', '', '', '', ''],
    regras: { oi: null, max: null, hora: null, som: null, festa: null, visita: null, dia: null, pet: null, fumar: null, crianca: null, danos: null, lixo: null, livre: '' }, cinco: [], achou: {}, treino: {}, site: {},
    msg: { nome: '', ini: '', fim: '', pessoas: null, total: null, pix: '' }, sinal: { pct: 30, prazo: 24, regra: 1, caucao: null, minha: 0 }, dificil: 0, resp: { desc: 0, pct: 10, tarde: 0, ate: '', valor: null },
    relato: { saiu: '', como: null, entrou: '', pagou: '', chaves: '', valor: null, dia: '', hora: '', chave: '', quem: '', contato: '' },
    /* cursos 7 e 8 */
    lista12: '', pronto: {}, porque: {}, fax: { tira: {}, livre: '' }, conv: { nome: '', livre: '', noite: null }, sind: { nome: '', uni: '' }, cont: { mes: '', rec: null, cond: null, iptu: null, com: null, cob: null, outra: '' },
    dupla: { caso: '', pagou: '', nome: '', data: '', outra: '', sinal: null, mais: null }, pac: { noite: null, noites: null, desc: 15, nome: '', quando: '' }, gru: { quem: '', dormem: null, dia: null, ate: '', cau: null, limpa: null, som: null, festa: '' },
    pres: { casa: '', mes: '', dia: null, limpa: null, site: null, fax: null, con: null, out: null, pct: null, base: '', quando: '' },
  };

  /* ---------- a casa de exemplo: só aparece com a etiqueta "Isto é um exemplo" ---------- */
  const PIX_EX = 'casadapraia@exemplo.com';
  const feriado = () => { const h = new Date(), c = new Date(2027, 1, 5, 12); if (dif(c, h) > 12) return c; const x = mais(h, 40); return mais(x, (5 - x.getDay() + 7) % 7); };
  const reservaEx = () => { const a = feriado(); return { nome: 'Renata', ini: iso(a), fim: iso(mais(a, 5)), pessoas: 6, total: 4080, pix: PIX_EX }; };
  const parecidasEx = () => [[300, 340, 380, 420, 500], [420, 480, 520, 590, 750], [650, 700, 780, 850, 990], [900, 1100, 1250, 1400, 1900]];
  const DESC_EX = ['Casa com piscina pé na areia. Boa para família grande ou para duas famílias juntas.', '3 quartos e 12 lugares para dormir. No primeiro, cama de casal e ar-condicionado. No segundo, cama de casal, um beliche e ventilador. No terceiro, três beliches. 3 banheiros, sala com TV, cozinha completa e Wi-Fi.', 'Piscina de 9 metros, churrasqueira coberta com mesa para 12 e duas vagas na garagem.', 'Padaria a 3 minutos a pé. Mercado a 5 minutos de carro. Centro a 15 minutos.', 'A piscina não é aquecida e os quartos ficam no segundo andar, com escada. Roupa de cama está incluída. Traga toalha de praia.'];
  const DESC_MOSTRA = DESC_EX.map((x, i) => (i === 3 ? 'Padaria na rua de trás. Mercado a 5 minutos de carro. Centro a 15 minutos.' : x)); /* o texto antigo continua em DESC_EX, para reconhecer quem nunca mexeu */
  const CASA_EX = { nome: 'Casa da Praia', tipo: 'Casa', cidade: 'Cabo Frio', pessoas: 12, entra: '15:00', sai: '11:00', melhor: 'piscina', perto: 'pé na areia', liga: '', piscina: 'sim', titulo: '', modelo: null, boas: '' }, casaEx = () => ({ ...CASA_EX });
  /* quem respondeu “Apartamento” no Início vê os exemplos num studio pequeno, e não na casa com piscina */
  const STUDIO = { nome: 'Studio do Centro', tipo: 'Studio', pessoas: 3, melhor: 'varanda', perto: 'a duas quadras da praia', piscina: 'nao' };
  const DESC_STUDIO = ['Studio com varanda, a duas quadras da praia. Bom para casal ou para casal com uma criança.', 'Um ambiente só, com cama de casal e sofá-cama. 3 lugares para dormir. Ar-condicionado, banheiro com box, cozinha compacta com fogão de duas bocas e Wi-Fi.', 'Varanda com mesa para dois e uma vaga na garagem do prédio.', 'Padaria na esquina. Mercado a 4 minutos a pé. Praia a 6 minutos a pé.', 'O prédio não tem elevador, e o studio fica no segundo andar. Silêncio depois das 22h. Roupa de cama está incluída. Traga toalha de praia.'];
  const STUDIO_EX = { casa: () => ({}), titulo: () => ({}), regras: () => ({}), sinal: () => ({ msg: { pessoas: 2, total: 1930 }, sinal: { caucao: 300 } }), mensagens: () => ({ msg: { pessoas: 2, total: 1930 }, sinal: { caucao: 300 } }), dificil: () => ({ msg: { pessoas: 2, total: 1930 }, sinal: { caucao: 300 } }), descricao: () => ({ desc: [...DESC_STUDIO] }), amigos: () => ({ conv: { noite: 260 } }), contador: () => ({}), dupla: () => ({}), pacote: () => ({}) };
  const EXEMPLO = {
    casa: () => ({ casa: casaEx(), regras: { pet: 1 }, tom: 'caloroso' }),
    minimo: () => ({ contas: { ...Object.fromEntries(CONTAS.map(([k, , v]) => [k, v])) }, noites: 12, naosei: false, meta: 1200, limpeza: 180, cobra: 200, vesp: { roupa: 30 } }),
    lucro: () => ({ contas: { ...Object.fromEntries(CONTAS.map(([k, , v]) => [k, v])) }, limpeza: 180, vesp: { roupa: 30 }, taxa: { pct: 16 }, lucro: { noites: 12, diaria: 520, estadias: 5, cobrada: 180, onde: 'site', air: null, com: 10 } }),
    parecidas: () => ({ parecidas: parecidasEx(), nivel: 0 }),
    epocas: () => ({ parecidas: parecidasEx(), nivel: 0 }),
    taxa: () => ({ taxa: { quero: 2000, pct: 16, vezes: 12 } }),
    vespera: () => ({ limpeza: 180, vesp: { luz: 25, roupa: 30, normal: 700, sobra: 50, diaria: null, air: false } }),
    titulo: () => ({ casa: casaEx() }),
    descricao: () => ({ desc: [...DESC_MOSTRA], casa: casaEx() }),
    regras: () => ({ casa: casaEx(), regras: { oi: 1, max: 1, hora: 1, som: 1, festa: 0, visita: 2, dia: 4, pet: 1, fumar: 2, crianca: 1, danos: 1, lixo: 1, livre: '' } }),
    mensagens: () => ({ casa: casaEx(), msg: reservaEx(), sinal: { pct: 30, prazo: 24, regra: 1, caucao: 500, minha: 1 } }),
    sinal: () => ({ casa: casaEx(), msg: reservaEx(), sinal: { pct: 30, prazo: 24, regra: 1, caucao: 500, minha: 1 } }),
    dificil: () => ({ casa: casaEx(), regras: { som: 1, festa: 0 }, msg: reservaEx(), sinal: { pct: 30, prazo: 24, regra: 1, caucao: 500, minha: 1 }, resp: { desc: 0, pct: 10, tarde: 0, ate: '16:00', valor: 150 } }),
    relato: () => ({ relato: { saiu: 'sim', como: 1, entrou: 'nao', pagou: '', chaves: 'nao', valor: 1000, dia: iso(mais(new Date(), -1)), hora: '15:40', chave: 'Banco Exemplo', quem: 'Maria Exemplo', contato: '' } }),
    amigos: () => ({ casa: casaEx(), limpeza: 180, conv: { nome: 'Carlos', livre: 'de 10 a 20 de março', noite: 380 } }),
    sindico: () => ({ nome: 'Ana', sind: { nome: 'Marta', uni: 'apartamento 302' } }),
    contador: () => ({ casa: casaEx(), cont: { mes: 'março', rec: 4200, cond: 650, iptu: 180, com: 672, cob: null, outra: 'sal' } }),
    dupla: () => ({ casa: casaEx(), dupla: { caso: 'bd', pagou: 'sim', nome: 'Renata', data: 'de 5 a 10 de fevereiro', outra: 'de 12 a 17 de fevereiro', sinal: 900, mais: null } }),
    pacote: () => ({ casa: casaEx(), nome: 'Ana', contas: { ...Object.fromEntries(CONTAS.map(([k, , v]) => [k, v])) }, noites: 12, naosei: false, limpeza: 180, vesp: { luz: 25, roupa: 30 }, pac: { noite: 380, noites: 4, desc: 15, nome: 'Renata', quando: 'em maio, de segunda a quinta' } }),
    grupo: () => ({ casa: casaEx(), gru: { quem: 'Renata Farias', dormem: 12, dia: 8, ate: '22:00', cau: 1000, limpa: 200, som: 22, festa: 'nao' } }),
    prestacao: () => ({ pres: { casa: 'Casa da Praia', mes: 'março', dia: 5000, limpa: 540, site: 800, fax: 540, con: 120, out: null, pct: 20, base: 'liq', quando: 'dia 5' } }),
  };
  const copia = o => JSON.parse(JSON.stringify(o));
  const mescla = (a, b) => { for (const k of Object.keys(b)) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') mescla(a[k], b[k]); else a[k] = b[k]; } return a; };
  /* apartamento: respondeu no Início, ou escolheu esse tipo em Minha casa */
  const ehApto = E => !!(E && ((E.quem && E.quem.tipo === 'apto') || /^(Apartamento|Flat|Studio)$/.test((E.casa || {}).tipo)));
  const comExemplo = (E, n) => { const x = mescla(copia({ ...E, conferir: {}, casas: [], qual: 0, dois: null }), EXEMPLO[n]()); if (ehApto(E) && STUDIO_EX[n]) mescla(x, { casa: { ...STUDIO }, ...STUDIO_EX[n]() }); x.ex = true; return x; };

  /* ---------- nomes dos campos, para dizer o que falta e o que conferir ---------- */
  const NOMES = {
    minimo: [...CONTAS.map(([k, t]) => [`contas.${k}`, t]), ['noites', 'noites alugadas'], ['meta', 'quanto você quer que sobre'], ['limpeza', 'limpeza']],
    parecidas: [0, 1, 2, 3].flatMap(e => [0, 1, 2, 3, 4].map(i => [`parecidas.${e}.${i}`, `casa ${i + 1} (${['semana', 'fim de semana', 'feriado', 'Réveillon'][e]})`])),
    taxa: [['taxa.quero', 'quanto quer receber'], ['taxa.vezes', 'reservas por ano']],
    vespera: [['limpeza', 'limpeza'], ['vesp.luz', 'luz, água e gás'], ['vesp.roupa', 'roupa de cama e itens']],
    casa: [['casa.melhor', 'o que ela tem de melhor'], ['casa.pessoas', 'quantas pessoas'], ['casa.perto', 'o que fica perto']],
    titulo: [['casa.melhor', 'o que ela tem de melhor'], ['casa.pessoas', 'quantas pessoas'], ['casa.perto', 'o que fica perto']],
    regras: [['casa.pessoas', 'quantas pessoas']],
    mensagens: [['msg.nome', 'nome do hóspede'], ['msg.ini', 'dia da entrada'], ['msg.fim', 'dia da saída'], ['msg.pessoas', 'pessoas'], ['msg.total', 'valor total'], ['sinal.caucao', 'caução']],
    sinal: [['msg.total', 'valor total'], ['sinal.caucao', 'caução']],
    amigos: [['casa.pessoas', 'quantas pessoas'], ['casa.melhor', 'o que ela tem de melhor'], ['limpeza', 'limpeza']],
    pacote: [['limpeza', 'limpeza'], ['vesp.luz', 'luz, água e gás'], ['vesp.roupa', 'roupa de cama e itens']],
  };
  const pega = (o, k) => k.split('.').reduce((x, q) => (x == null ? undefined : x[q]), o);
  const poe = (o, k, v) => { const p = k.split('.'), u = p.pop(), a = p.reduce((x, q) => x[q], o); a[u] = v; };
  const conferir = (E, n) => (E.ex ? [] : (NOMES[n] || []).filter(([k]) => E.conferir && E.conferir[k]));

  /* ---------- quem já usava: até dezembro de 2026 os campos vinham preenchidos com a casa de exemplo ----------
     O que a pessoa mudou fica. O que ela nunca tocou volta a ser vazio. O que não dá para saber fica, com um pedido para conferir. */
  const ANTES = {
    contas: { iptu: 1440, cond: 500, luz: 220, agua: 90, gas: 70, net: 100, pis: 200, jar: 150, con: 350, ir: 0, troca: 0, out: 0 }, noites: 12, meta: 1200, limpeza: 180, parecidas: parecidasEx(),
    taxa: { quero: 2000, vezes: 12 }, vesp: { limpeza: 180, luz: 25, roupa: 30, diaria: 320 }, casa: { tipo: 'Casa', melhor: 'piscina', pessoas: 12, perto: 'pé na areia' }, desc: DESC_EX,
    regras: { som: 1, festa: 0, pet: 1, visita: 1, fumar: 1, crianca: 1, lixo: 1, max: 1, pessoas: 12 }, msg: { nome: 'Renata', ini: '2027-02-05', fim: '2027-02-10', pessoas: 6, total: 4080, pix: PIX_EX }, sinal: { total: 4080, pct: 30, prazo: 24, regra: 1, caucao: 500 },
  };
  /* a limpeza ficava em duas ferramentas; agora é uma só, e o que a pessoa colocou em qualquer uma vale nas duas */
  const umaLimpeza = n => {
    n.v = 3; if (!n.conferir || typeof n.conferir !== 'object') n.conferir = {}; const c = n.conferir, w = n.vesp;
    if (n.doisTotais) { n.dois = { ...n.dois, 'msg.total': [n.doisTotais.msg, n.doisTotais.sinal] }; delete n.doisTotais; }
    if (w && typeof w === 'object') {
      const a = n.limpeza, b = w.limpeza, ca = c.limpeza, cb = c['vesp.limpeza']; delete w.limpeza; delete c['vesp.limpeza'];
      if (!vazio(b)) { if (vazio(a) || (ca && !cb)) { n.limpeza = b; if (cb) c.limpeza = 1; else delete c.limpeza; } else if (a !== b && !cb && !ca) n.dois = { ...n.dois, limpeza: [a, b] }; }
    }
    return n;
  };
  /* a lotação ficava no título e nas regras, e a piscina só nas regras. Agora as duas são de Minha casa */
  const minhaCasa = n => {
    const muda = (x, guardada) => {
      const c = x.casa, r = x.regras; if (!x.conferir || typeof x.conferir !== 'object') x.conferir = {}; const f = x.conferir; if (!r || typeof r !== 'object') return; const b = r.pessoas, cb = f['regras.pessoas']; delete r.pessoas; delete f['regras.pessoas'];
      const lugar = c && typeof c === 'object' ? c : (x.casa = {}), a = lugar.pessoas, ca = f['casa.pessoas'];
      if (!vazio(b)) { if (vazio(a) || (ca && !cb)) { lugar.pessoas = b; if (cb) f['casa.pessoas'] = 1; else delete f['casa.pessoas']; } else if (a !== b && !ca && !cb && !guardada) n.dois = { ...n.dois, 'casa.pessoas': [a, b] }; }
      if (!lugar.piscina && !vazio(r.crianca)) lugar.piscina = +r.crianca ? 'sim' : 'nao';
    };
    muda(n); if (Array.isArray(n.casas)) n.casas.forEach(x => x && x.d && typeof x.d === 'object' && muda(x.d, 1)); n.v = 4; return n;
  };
  const migra = velho => {
    if (!velho || typeof velho !== 'object') return velho;
    if (velho.v >= 4) { if (velho.lucro !== undefined && (typeof velho.lucro !== 'object' || !velho.lucro)) { velho = copia(velho); delete velho.lucro; } return velho; } // outro aparelho com a página antiga aberta
    if (velho.v === 3) return minhaCasa(copia(velho));
    if (velho.v === 2) return minhaCasa(umaLimpeza(copia(velho)));
    const n = copia(velho), conf = n.conferir = {};
    /* na Escola de dentro do painel, “lucro” era só o valor que a pessoa queria que sobrasse no mês */
    if (typeof n.lucro === 'number' || typeof n.lucro === 'string') { n.meta = num(n.lucro) || null; delete n.lucro; }
    const vz = k => { const p = pega(PADRAO, k); return p === undefined ? null : p; };
    /* um grupo é tudo o que a pessoa via junto na mesma ferramenta */
    const grupo = (campos, { olha = [], fica = false } = {}) => {
      const tem = k => pega(n, k) !== undefined, igual = k => !tem(k) || pega(n, k) === pega(ANTES, k);
      const tocou = fica || [...campos, ...olha].some(k => !igual(k));
      campos.forEach(k => { if (!tem(k)) return; const v = pega(n, k); if (!tocou || v === 0 || v === '') poe(n, k, vz(k)); else if (igual(k)) conf[k] = 1; });
      return tocou;
    };
    const fez = id => !!((n.feitas || {})[id] || Object.keys(n.tarefas || {}).some(k => k.startsWith(`${id}.`) && n.tarefas[k]));
    if (n.contas) grupo([...CONTAS.map(([k]) => `contas.${k}`), 'noites', 'meta', 'limpeza']); else { delete n.noites; delete n.meta; delete n.limpeza; }
    if (Array.isArray(n.parecidas)) n.parecidas.forEach((l, e) => { if (Array.isArray(l)) grupo(l.map((_, i) => `parecidas.${e}.${i}`)); });
    if (n.taxa) grupo(['taxa.quero', 'taxa.vezes']);
    if (n.vesp) { grupo(['vesp.limpeza', 'vesp.luz', 'vesp.roupa'], { olha: ['vesp.diaria'] }); if (n.vesp.diaria === ANTES.vesp.diaria) n.vesp.diaria = null; }
    if (n.casa) grupo(['casa.melhor', 'casa.pessoas', 'casa.perto'], { olha: ['casa.tipo'] });
    if (Array.isArray(n.desc)) n.desc = n.desc.map((t, i) => (t === DESC_EX[i] ? '' : t));
    if (n.regras) { const R = Object.keys(ANTES.regras).filter(k => k !== 'pessoas').map(k => `regras.${k}`), usou = fez('2-5') || [...R, 'regras.pessoas'].some(k => pega(n, k) !== undefined && pega(n, k) !== pega(ANTES, k)); if (!usou) Object.keys(n.regras).forEach(k => { n.regras[k] = null; }); else if (n.regras.pessoas === 12) conf['regras.pessoas'] = 1; }
    const m = n.msg, s = n.sinal;
    if (m) { if (m.pix === PIX_EX) m.pix = ''; grupo(['msg.nome', 'msg.ini', 'msg.fim', 'msg.pessoas', 'msg.total'], { fica: !!m.pix }); }
    if (s) { grupo(['sinal.total', 'sinal.caucao'], { olha: ['sinal.pct', 'sinal.prazo', 'sinal.regra'] }); if (s.total === undefined) s.total = null; if ((s.pct || 30) !== 30 || (s.prazo || 24) !== 24 || (s.regra ?? 1) !== 1) s.minha = 1; }
    /* antes eram dois totais, um em cada ferramenta; agora é um só */
    if (m && s && !vazio(s.total)) {
      const cM = conf['msg.total'], cS = conf['sinal.total'];
      if (vazio(m.total) || (cM && !cS)) { m.total = s.total; if (cS) conf['msg.total'] = 1; else delete conf['msg.total']; } else if (m.total !== s.total && !cS) n.dois = { 'msg.total': [m.total, s.total] };
    }
    delete conf['sinal.total'];
    if (n.relato) { const r = n.relato; r.valor = num(r.valor) || null; r.saiu = ''; if (r.valor == null && !r.dia && !r.hora && !r.chave && !r.como) r.como = null; }
    return minhaCasa(umaLimpeza(n));
  };

  /* ---------- mais de uma casa: a que está aberta fica no lugar de sempre; as outras ficam guardadas inteiras em casas ---------- */
  const DA_CASA = ['contas', 'noites', 'naosei', 'meta', 'limpeza', 'cobra', 'parecidas', 'nivel', 'vesp', 'casa', 'desc', 'regras', 'sinal', 'lucro', 'pronto', 'porque', 'fax', 'conv', 'sind', 'pac', 'gru', 'pres'], daCasa = k => DA_CASA.includes(k.split('.')[0]);
  const retrato = E => ({ ...Object.fromEntries(DA_CASA.map(k => [k, copia(E[k])])), conferir: Object.fromEntries(Object.keys(E.conferir || {}).filter(daCasa).map(k => [k, 1])) });
  const veste = (E, d) => { DA_CASA.forEach(k => { const p = copia(PADRAO[k]), x = d && d[k]; E[k] = x === undefined || x === null ? p : p && typeof p === 'object' && !Array.isArray(p) ? mescla(p, copia(x)) : copia(x); }); E.conferir = { ...Object.fromEntries(Object.keys(E.conferir || {}).filter(k => !daCasa(k)).map(k => [k, 1])), ...((d && d.conferir) || {}) }; };
  const nomeCasa = (E, i) => { const d = i === E.qual ? E : (E.casas[i] || {}).d; return ((d && d.casa && d.casa.nome) || '').trim() || `Casa ${i + 1}`; };
  const novaCasa = (E, aqui, nova) => { if (!E.casas.length) { E.casas = [{}]; E.qual = 0; } if (aqui) E.casa.nome = aqui; E.casas[E.qual] = { d: retrato(E) }; E.casas.push({ d: null }); E.qual = E.casas.length - 1; veste(E, null); E.casa.nome = nova; };
  const trocaCasa = (E, i) => { if (!E.casas[i] || i === E.qual) return; E.casas[E.qual] = { d: retrato(E) }; veste(E, E.casas[i].d); E.qual = i; };
  const tiraCasa = E => { if (E.casas.length < 2) return; E.casas.splice(E.qual, 1); E.qual = Math.min(E.qual, E.casas.length - 1); veste(E, E.casas[E.qual].d); if (E.casas.length === 1) { E.casas = []; E.qual = 0; } };

  /* ---------- Minha casa: preenchida uma vez, usada em tudo ---------- */
  const TIPOS = [['Casa', 'a'], ['Apartamento', 'o'], ['Flat', 'o'], ['Studio', 'o'], ['Chalé', 'o'], ['Chácara', 'a'], ['Sítio', 'o'], ['Cobertura', 'a'], ['Cabana', 'a']];
  /* a casa, o apartamento, da casa, no apartamento */
  const lug = E => { const [n, g] = TIPOS.find(x => x[0] === ((E && E.casa) || {}).tipo) || TIPOS[0], w = n.toLowerCase(); return { n: w, m: g, o: `${g} ${w}`, O: `${g.toUpperCase()} ${w}`, do: `d${g} ${w}`, no: `n${g} ${w}`, pel: `pel${g} ${w}`, meu: g === 'a' ? `a minha ${w}` : `o meu ${w}`, ele: g === 'a' ? 'ela' : 'ele' }; };
  const hr = v => { const m = /^(\d\d?):(\d\d)$/.exec(v || ''); return m ? `${+m[1]}h${m[2] === '00' ? '' : m[2]}` : ''; };
  const as = h => (/^1h/.test(h) ? `a ${h}` : `as ${h}`), das = h => (/^1h/.test(h) ? `da ${h}` : `das ${h}`), aas = h => (/^1h/.test(h) ? `à ${h}` : `às ${h}`);
  const horas = E => { const a = hr(E.casa.entra), b = hr(E.casa.sai); return a && b ? `Entrada a partir ${das(a)} e saída até ${as(b)}.` : a ? `Entrada a partir ${das(a)}.` : b ? `Saída até ${as(b)}.` : ''; };
  const COM_ARTIGO = { 'rio de janeiro': 'no', rio: 'no', guaruja: 'no', recife: 'no', crato: 'no', conde: 'no', serra: 'na', lapa: 'na', chapada: 'na' };
  const semAcento = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const naCidade = E => { const c = (E.casa.cidade || '').trim(); return !c ? '' : /^(em|no|na) /i.test(c) ? c : `${COM_ARTIGO[semAcento(c)] || 'em'} ${c}`; };
  /* a ligação certa: perto da Praia do Forte, no centro de Gonçalves */
  const LIGAS = ['perto da', 'perto do', 'perto de', 'perto das', 'perto dos', 'na', 'no', 'em', 'de frente para a', 'de frente para o'];
  const ELA = 'praia prainha lagoa cachoeira praca avenida rua estacao igreja catedral trilha vila ilha represa pista feira universidade faculdade escola rodovia rodoviaria ponte marina gruta pedra arena baia enseada barra mata reserva fazenda vinicola cervejaria basilica costa estrada ladeira fonte piscina escadaria area torre'.split(' '), ELE = 'parque shopping aeroporto hospital estadio mercado museu morro pico rio mar metro porto lago pier teatro jardim bosque mirante cristo santuario vale cais aquario zoologico terminal bondinho clube campo resort farol forte canal corrego acude autodromo sambodromo calcadao mosteiro convento circuito polo'.split(' ');
  const ligaAuto = v => {
    const p = (v || '').trim(); if (!p) return ''; if (/^\d/.test(p)) return 'a'; if (/^(perto|pr[óo]xim|p[ée]s? |a \d|à |às |ao |aos |na |no |nas |nos |em |de frente|frente|junto|com |vista|beira-mar)/i.test(p)) return '';
    const w = semAcento(p.split(/\s+/)[0]), s = w.replace(/oes$/, 'ao').replace(/s$/, ''); if (/^(centro|coracao|alto)$/.test(w)) return 'no'; if (/^(orla|beira|serra)$/.test(w)) return 'na'; const v2 = w !== s;
    return ELA.includes(w) || ELA.includes(s) ? (v2 && !ELA.includes(w) ? 'perto das' : 'perto da') : ELE.includes(w) || ELE.includes(s) ? (v2 && !ELE.includes(w) ? 'perto dos' : 'perto do') : 'perto de';
  };
  /* “Centro de Gonçalves” no meio da frase vira “no centro de Gonçalves”; nome próprio fica como a pessoa escreveu */
  const perto = E => { const c = E.casa || {}, p = (c.perto || '').trim(), l = c.liga === '-' ? '' : c.liga || ligaAuto(p); return !p ? '' : !l ? p : `${l} ${/^(Centro|Orla|Beira|Alto|Coração)\b/.test(p) ? minus(p) : p}`; };
  /* o título: 50 letras no anúncio, umas 32 na busca do celular */
  const LIMITE = 50, CORTE = 32, letras = v => [...(v || '')];
  const modelos = E => {
    const c = E.casa, m = (c.melhor || '').trim().replace(/^com /i, ''), n = num(c.pessoas), p = perto(E), t0 = c.tipo || 'Casa', com = m && ` com ${m}`, pp = n && ` para ${plural(n, 'pessoa', 'pessoas')}`, pc = n && ` para ${n}`; if (!m && !n && !p) return [];
    const J = (...l) => l.filter(Boolean).join(''), l = [J(t0, com, pp, p && ` ${p}`), pc && p && J(t0, com, pc, `, ${p}`), p && J(t0, com, ` ${p}`), p && pp && J(t0, pp, ` ${p}`), J(t0, com, pp), com && J(t0, com)];
    return l.filter((x, i) => x && x !== t0 && l.indexOf(x) === i);
  };
  const cabem = E => modelos(E).filter(x => letras(x).length <= LIMITE);
  const tituloAuto = E => { const c = cabem(E), i = E.casa.modelo; return c[i == null ? 0 : Math.min(i, c.length - 1)] || modelos(E)[0] || ''; };
  const tituloDe = E => (E.casa.titulo || '').trim().replace(/\s+/g, ' ') || tituloAuto(E);
  /* frase de boas-vindas: a da pessoa ou a do tom escolhido */
  const formal = E => E.tom === 'formal';
  const boasPadrao = (E, um) => (formal(E) ? `Será um prazer receber ${um ? 'você' : 'vocês'}.` : `Vai ser uma alegria receber ${um ? 'você' : 'vocês'}!`);
  const boas = (E, um) => { const b = (E.casa.boas || '').trim(); return b ? (/[.!?…]$/.test(b) ? b : `${b}.`) : boasPadrao(E, um); };

  /* ---------- as regras da casa ---------- */
  const SOM = { 1: '22h', 2: '20h', 3: '21h', 4: '23h' };
  const regrasCasa = E => {
    const r = E.regras, L = lug(E), n = num(E.casa.pessoas), falta = [], G = (k, nome, ops, x) => ({ k, nome, ops, x: r[k] == null || r[k] === '' ? '' : x[+r[k]] || '' });
    const g = [
      G('oi', 'Frase de boas-vindas', [[0, 'Sem frase'], [1, 'Começar com ela']], ['', boas(E)]),
      G('max', 'Limite de pessoas', [[0, 'Não falar disso'], [1, 'Pôr o limite']], ['', n ? `${L.O} recebe até ${plural(n, 'pessoa', 'pessoas')}, contando as crianças.` : '']),
      G('hora', 'Entrada e saída', [[0, 'Não falar disso'], [1, 'Pôr os horários']], ['', horas(E)]),
      G('som', 'Som', [[0, 'Não falar disso'], [2, 'Até as 20h'], [3, 'Até as 21h'], [1, 'Até as 22h'], [4, 'Até as 23h'], [5, 'Sempre baixinho']], ['', ...[1, 2, 3, 4].map(i => `Som à vontade até as ${SOM[i]}. Depois disso, baixinho: a vizinhança é de família.`), 'Som baixinho a qualquer hora, por causa dos vizinhos.']),
      G('festa', 'Festa', [[0, 'Não pode'], [1, 'Só combinando']], ['Festa com gente de fora não pode.', 'Vai comemorar alguma coisa? Combine com a gente antes, e a gente vê o que dá para fazer.']),
      G('visita', 'Convidados do dia', [[0, 'Não pode'], [1, 'Pode, avisando'], [2, 'Pode, com limite']], [`${L.O} é só para quem está na reserva, também durante o dia.`, 'Convidado pode passar o dia, avisando antes. Para dormir, só quem está na reserva.', num(r.dia) ? `Dá para receber até ${plural(num(r.dia), 'convidado', 'convidados')} de dia, avisando antes. Para dormir, só quem está na reserva.` : '']),
      G('pet', 'Animais', [[0, 'Não aceita'], [1, 'Porte pequeno'], [2, 'Aceita']], ['Aqui não dá para trazer pet.', 'Pet de porte pequeno é bem-vindo. Traga a caminha dele e não deixe subir nas camas.', 'Pet é bem-vindo. Recolha a sujeira dele e não deixe subir nas camas.']),
      G('fumar', 'Cigarro', [[0, 'Não falar disso'], [1, 'Só do lado de fora'], [2, 'Não pode fumar']], ['', 'Cigarro, só do lado de fora.', `Não pode fumar ${L.no}, nem na área de fora.`]),
      G('crianca', 'Regra da piscina', [[0, 'Não falar disso'], [1, 'Criança com adulto'], [2, 'Das 8h às 22h']], E.casa.piscina === 'sim' ? ['', 'Criança na piscina, sempre com um adulto por perto. A piscina não tem salva-vidas.', 'Piscina das 8h às 22h. Criança, sempre com um adulto por perto. A piscina não tem salva-vidas.'] : []),
      G('danos', 'Se quebrar alguma coisa', [[0, 'Não falar disso'], [1, 'Avisar e combinar'], [2, 'Quem quebrou paga']], ['', 'Quebrou alguma coisa? Avise no mesmo dia, e a gente combina o conserto.', 'O que quebrar ou sumir é pago por quem fez a reserva, pelo valor do conserto. Avise no mesmo dia.']),
      G('lixo', 'Lixo', [[0, 'Não falar disso'], [1, 'Deixar na lixeira da casa']], ['', `Na saída, deixe o lixo fechado na lixeira ${L.do}.`]),
    ];
    if (+r.max === 1 && !n) falta.push(['casa.pessoas', 'quantas pessoas cabem']); if (+r.hora === 1 && !horas(E)) falta.push(['casa.entra', 'os horários de entrada e saída']); if (+r.visita === 2 && !num(r.dia)) falta.push(['regras.dia', 'quantos convidados por dia']);
    const livre = String(r.livre || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => (/[.!?…]$/.test(x) ? x : `${x}.`)), l = [...g.map(x => x.x).filter(Boolean), ...livre];
    if (!l.length && !falta.length) falta.push(['', 'pelo menos uma regra']); return { g, l, falta };
  };
  /* primeiras frases da descrição, com o que já está em Minha casa */
  const rascunho = E => {
    const c = E.casa, L = lug(E), n = num(c.pessoas), p = perto(E), cid = naCidade(E), pet = ['Não aceita pet.', 'Aceita pet de porte pequeno.', 'Aceita pet.'][E.regras.pet] || '';
    return [n || cid || c.melhor.trim() ? `${c.tipo}${cid && ` ${cid}`}${c.melhor.trim() && ` com ${c.melhor.trim()}`}${n ? `, para até ${plural(n, 'pessoa', 'pessoas')}` : ''}.` : '', '', c.piscina === 'sim' && !/piscina/i.test(c.melhor) ? `${L.O} tem piscina.` : '', p ? `Fica ${p}.` : '', [horas(E), pet].filter(Boolean).join(' ')];
  };

  /* ---------- a regra única: porcentagem, prazo, cancelamento e caução ---------- */
  const REGRAS = [
    { n: 'Flexível', f: [[15, 'Avisando 15 dias antes ou mais, o sinal volta inteiro.'], [4, 'Entre 14 e 4 dias, volta metade do sinal.'], [0, 'Com 3 dias ou menos, o sinal fica @.']] },
    { n: 'Meio-termo', f: [[30, 'Avisando 30 dias antes ou mais, o sinal volta inteiro.'], [8, 'Entre 29 e 8 dias, volta metade do sinal.'], [0, 'Com 7 dias ou menos, o sinal fica @.']] },
    { n: 'Firme', f: [[60, 'Avisando 60 dias antes ou mais, o sinal volta inteiro.'], [30, 'Entre 59 e 30 dias, volta metade do sinal.'], [0, 'Com menos de 30 dias, o sinal fica @.']] },
  ];
  const PCTS = [30, 40, 50], PRAZOS = [24, 48];
  const regra = E => { const s = E.sinal || {}; return { pct: num(s.pct) || 30, h: num(s.prazo) || 24, k: REGRAS[+s.regra] ? +s.regra : 1, cau: num(s.caucao) }; };
  /* só as faixas que ainda podem acontecer: para quem entra em 3 dias, "30 dias antes" não faz sentido */
  const cancela = (E, quem, faltam = null) => REGRAS[regra(E).k].f.filter(([min]) => faltam == null || min <= faltam).map(([, t]) => t.replace('@', quem)).join(' ');
  const regraCurta = E => { const r = regra(E); return `Sinal de ${r.pct}%, em até ${r.h} horas. Restante até 2 dias antes da entrada. Cancelamento: ${REGRAS[r.k].n}. ${r.cau ? `Caução de ${dinC(r.cau)}.` : 'Sem caução.'}`; };

  /* contas e prazos de uma reserva. Nenhum prazo fica no passado nem depois da entrada */
  const reserva = (E, agora = new Date()) => {
    const m = E.msg || {}, r = regra(E), a = dia(m.ini), b = dia(m.fim), T = num(m.total), noites = a && b ? dif(b, a) : 0, faltam = a ? dif(a, agora) : null;
    const S = Math.round(T * r.pct / 100), R = Math.round((T - S) * 100) / 100, prazo = cheia(+agora + r.h * HORA), lim = a ? mais(a, -2) : null;
    const inteiro = !!a && faltam >= 0 && dif(lim, prazo) <= 0; /* o prazo do restante já passou, ou cai antes do prazo do sinal */
    let ate = prazo; if (inteiro) { const teto = mais(a, -1); teto.setHours(20, 0, 0, 0); if (ate > teto) ate = teto; if (ate - agora < HORA) ate = null; }
    const erro = a && faltam < 0 ? 'passou' : a && b && noites < 1 ? 'ordem' : '';
    return { ...r, a, b, T, S, R, noites, faltam, prazo, lim, inteiro, ate, erro, pessoas: num(m.pessoas), nome: (m.nome || '').trim(), pix: (m.pix || '').trim() };
  };
  const chega = f => (f === 0 ? 'é hoje' : f === 1 ? 'é amanhã' : `é daqui a ${f} dias`);
  const DEPOIS = 'o endereço completo, o Wi-Fi e como pegar a chave';

  /* as quatro mensagens e, antes do Pix, o contrato, em dois tons. O que falta aparece entre colchetes */
  const mensagens = (E, agora = new Date()) => {
    const c = reserva(E, agora); if (c.erro) return null;
    const F = formal(E), t = (a, b) => (F ? b : a), L = lug(E), um = c.pessoas === 1;
    const q = c.nome || '[nome]', T = c.T ? dinC(c.T) : '[valor total]', S = c.T ? dinC(c.S) : '[valor do sinal]', R = c.T ? dinC(c.R) : '[valor do restante]', C = dinC(c.cau), pix = c.pix || '[sua chave Pix]';
    const per = c.a && c.b ? `${ext(c.a, c.a.getMonth() !== c.b.getMonth())} a ${ext(c.b)}` : '[entrada e saída]', v = c.lim ? ext(c.lim) : '[2 dias antes da entrada]';
    const nt = c.noites === 1 ? 'a noite fica' : c.noites ? `as ${c.noites} noites ficam` : 'as noites ficam', preco = c.pessoas ? `Para ${plural(c.pessoas, 'pessoa', 'pessoas')}, ${nt}` : maius(nt);
    const canc = cancela(E, 'comigo', c.faltam), hs = horas(E), hora = hs && `${hs} `, abre = t(`Oi, ${q}! Que bom que você chamou. ${L.O} está livre de ${per}. ${preco} em ${T}, já com a limpeza.`, `Olá, ${q}. Agradeço o contato. ${L.O} está disponível de ${per}. ${preco} em ${T}, com a limpeza incluída.`), le = t('Quer que eu mande o contrato para você ler?', 'Posso enviar o contrato para a sua leitura?'), cau1 = c.cau ? t(` Tem também uma caução de ${C}, que volta depois da saída.`, ` Há também uma caução de ${C}, devolvida depois da saída.`) : '', conferida = `com ${L.o} conferid${L.m}`, viu = t('Quando cair no extrato, eu confirmo', 'Assim que o valor aparecer no extrato, eu confirmo'), mando = t('mando', 'envio'), Se = t('Se precisar cancelar', 'Em caso de cancelamento');
    const ct = { k: 'contrato', t: 'Antes do Pix: o contrato', x: t(`${q}, este é o contrato, para você ler antes de pagar. Nele estão as datas, os valores, as regras ${L.do} e o que acontece se alguém desistir.\n\nPara preencher, eu preciso do seu nome completo e do CPF, que mostram quem está assinando. E do nome de quem vem junto, para eu saber quem vai entrar ${L.no}.\n\nSe estiver tudo certo, me responda “de acordo”, e eu mando a chave Pix.`, `${q}, segue o contrato para a sua leitura antes do pagamento. Nele estão as datas, os valores, as regras ${L.do} e o que acontece em caso de desistência.\n\nPara preencher, preciso do seu nome completo e do CPF, que mostram quem está assinando. E do nome de quem vem junto, para eu saber quem vai entrar ${L.no}.\n\nSe estiver de acordo, responda “de acordo”, e eu envio a chave Pix.`) };
    if (c.inteiro) {
      const tot = c.cau ? `${dinC(c.T + c.cau)} por Pix, que são ${T} da reserva e ${C} da caução` : `${T} por Pix`, ja = c.faltam <= 1;
      return [
        { t: '1. Preço', x: `${abre}\n\n${hora}Como a entrada ${chega(c.faltam)}, o pagamento é do valor total, de uma vez.${cau1}\n\n${le}` }, ct,
        { t: '2. Pagamento', x: `${t(`Combinado, ${q}!`, `Certo, ${q}.`)} Como a entrada ${chega(c.faltam)}, o pagamento é do valor total, ${ja ? 'agora' : 'de uma vez'}: ${c.T ? tot : '[valor total] por Pix'}${c.ate ? `, até ${quando(c.ate, agora)}` : ''}.\n\nChave Pix: ${pix}\n\n${c.cau ? `A caução é uma garantia: devolvo em até 2 dias depois da saída, ${conferida}.\n\n` : ''}Desse valor, ${S} são o sinal. ${Se}: ${minus(canc)} O resto do que você pagou volta inteiro.\n\n${viu} e ${mando} ${DEPOIS}.` },
        { t: '3. Confirmação', x: `${t(`Caiu aqui, ${q}!`, `Pagamento recebido, ${q}.`)} A sua reserva de ${per} está confirmada e paga. ${boas(E, um)}\n\n${t('Já mando', 'Em seguida, envio')} ${DEPOIS}.` },
        { t: '4. Restante', nao: 'Nesta reserva não precisa. A entrada está perto, e o valor já entra inteiro na mensagem 2.' },
      ];
    }
    const junto = c.cau ? ` Com a caução de ${C}, são ${c.T ? dinC(c.R + c.cau) : '[total]'}.` : '';
    return [
      { t: '1. Preço', x: `${abre}\n\n${hora}${t(`Para reservar, o sinal é de ${c.pct}%`, `A reserva é feita com um sinal de ${c.pct}%`)}, e o restante pode ser pago até ${v}.${cau1}\n\n${le}` }, ct,
      { t: '2. Sinal', x: `${t(`Combinado, ${q}!`, `Certo, ${q}.`)} O sinal é de ${S}, que são ${c.pct}% de ${T}, por Pix, em até ${c.h} horas: até ${quando(c.prazo, agora)}. Sem o sinal nesse prazo, a data volta a ficar ${t('livre', 'disponível')}.\n\nChave Pix: ${pix}\n\nRestante: ${R}, até ${v}.${c.cau ? `\nCaução: ${C}, junto com o restante. É uma garantia: devolvo em até 2 dias depois da saída, ${conferida}.` : ''}\n${Se}: ${minus(canc)} O restante que já foi pago volta inteiro.\n\n${viu} por aqui.` },
      { t: '3. Confirmação', x: `${t(`Caiu aqui, ${q}!`, `Pagamento recebido, ${q}.`)} A sua reserva de ${per} está confirmada. ${boas(E, um)}\n\n${t('Agora só falta o restante', 'Falta o restante')}: ${R}, até ${v}, na mesma chave Pix.${junto} Assim que ${t('cair', 'ele entrar')}, eu ${mando} ${DEPOIS}.` },
      { t: '4. Restante', x: `${t(`Oi, ${q}! Está chegando o dia.`, `Olá, ${q}. O dia da sua entrada está chegando.`)} O restante é de ${R}, até ${v}, na mesma chave Pix: ${pix}${junto ? `\n${junto.trim()}` : ''}\n\nAssim que ${t('cair', 'ele entrar')}, eu ${mando} ${DEPOIS}.` },
    ];
  };

  /* o mesmo combinado, escrito para o contrato */
  const contrato = (E, agora = new Date()) => {
    const c = reserva(E, agora), T = c.T ? dinC(c.T) : '[valor total]', S = c.T ? dinC(c.S) : '[valor do sinal]', R = c.T ? dinC(c.R) : '[valor do restante]', L = lug(E), dono = `com o dono ${L.do}`, l = [];
    if (c.inteiro && !c.erro) l.push(`Pagamento: ${T} de uma vez, por Pix, ${c.ate ? `até ${ext(c.ate)}, ${aHora(c.ate)}` : 'na hora em que o contrato for aceito'}, porque a entrada é em ${ext(c.a)}. Desse valor, ${S} são o sinal (${c.pct}% do total).`, `Endereço completo e chave: vão depois que o pagamento cair na conta do dono ${L.do}.`);
    else l.push(`Sinal: ${S} (${c.pct}% do total de ${T}), por Pix, em até ${c.h} horas depois que o hóspede aceitar este contrato. Sem o sinal nesse prazo, a data volta a ficar livre.`, `Restante: ${R}, até ${c.lim && !c.erro ? `${ext(c.lim)}, 2 dias antes da entrada` : '2 dias antes da entrada'}. O endereço completo e a chave vão depois desse pagamento.`);
    l.push(`Se o hóspede cancelar: ${minus(cancela(E, dono, c.inteiro && !c.erro ? c.faltam : null))} O restante que já tiver sido pago volta inteiro, sempre.`, `Se o dono ${L.do} cancelar: ele devolve tudo o que o hóspede pagou e paga mais uma vez o valor do sinal, como diz o artigo 418 do Código Civil.`);
    if (c.cau) l.push(`Caução: ${dinC(c.cau)}, paga junto com o ${c.inteiro && !c.erro ? 'valor da reserva' : 'restante'}. É uma garantia e fica numa poupança. Volta com o rendimento em até 2 dias depois da saída, com ${L.o} conferid${L.m}. Só é descontado o que quebrou ou sumiu, com foto e valor.`);
    if (horas(E)) l.push(horas(E)); if (num(E.casa.pessoas)) l.push(`Lotação: até ${plural(num(E.casa.pessoas), 'pessoa', 'pessoas')}, contando as crianças. Só entra quem está na lista deste contrato.`);
    return l.join('\n\n');
  };
  /* resposta para "Segura a data para mim?", com a mesma regra */
  const segura = (E, agora = new Date()) => {
    const c = reserva(E, agora), t = (a, b) => (formal(E) ? b : a), le = t('Quer que eu mande o contrato para você ler?', 'Posso enviar o contrato para a sua leitura?');
    if (!c.erro && c.inteiro) return `Como a entrada ${chega(c.faltam)}, eu só consigo segurar com o pagamento do valor total${c.T ? `, de ${dinC(c.T)}` : ''}${c.ate ? `, até ${quando(c.ate, agora)}` : ', agora'}. ${le}`;
    return t(`Seguro, sim, por ${c.h} horas: até ${quando(c.prazo, agora)}. Nesse prazo eu preciso do sinal de ${c.pct}%${c.T ? `, que dá ${dinC(c.S)}` : ' do total'}. Sem ele, a data volta a ficar livre. ${le}`, `A data fica reservada por ${c.h} horas, até ${quando(c.prazo, agora)}. Nesse prazo, preciso do sinal de ${c.pct}%${c.T ? `, no valor de ${dinC(c.S)}` : ' do total'}. Sem ele, a data volta a ficar disponível. ${le}`);
  };

  /* ---------- pedidos difíceis: a resposta usa os dados de Minha casa e o tom escolhido ---------- */
  const PEDIDOS = [0, 1, 2, 3, 8, 4, 5, 6, 7];
  const pedido = (E, i, agora = new Date()) => {
    const L = lug(E), c = E.casa, R = E.resp, t = (a, b) => (formal(E) ? b : a), n = num(c.pessoas), ent = hr(c.entra), sai = hr(c.sai), ate = hr(R.ate), falta = [], pc = num(R.pct) || 10, V = num(R.valor), pede = (k, nome, sem) => { falta.push([k, nome]); return `[${sem || nome}]`; }, som = SOM[E.regras.som];
    const N = n ? n + (n < 4 ? 1 : n < 8 ? 2 : 4) : 0, pt = perto(E), cid = naCidade(E), onde = [c.cidade && semAcento(pt).includes(semAcento(c.cidade)) ? '' : cid, pt].filter(Boolean).join(', ');
    const o = [
      () => ({ q: 'Faz por menos?', ops: ['resp.desc', 'Duas saídas para o desconto', [[0, 'Mais uma noite'], [1, 'De domingo a quinta']]], pct: 1, x: +R.desc === 1 ? t(`Oi! No fim de semana, esse é o melhor preço que eu consigo. De domingo a quinta, a diária sai ${pc}% mais barata. Quer ver os dias livres?`, `Para o fim de semana, este é o valor final. De domingo a quinta, a diária tem ${pc}% de desconto. Deseja ver as datas disponíveis?`) : t(`Oi! Esse já é o valor da época. O que eu consigo é melhorar no tempo: fechando mais uma noite, a diária cai ${pc}%. Quer que eu refaça a conta?`, `Este já é o valor da época. Com mais uma noite, posso dar ${pc}% de desconto na diária. Deseja que eu refaça a conta?`) }),
      () => ({ q: 'Segura a data para mim?', regra: 1, x: segura(E, agora) }),
      () => { const k = n || pede('casa.pessoas', 'quantas pessoas cabem'); return { q: n ? `Somos ${N}, e ${L.o} é para ${n}` : 'Vamos em mais gente do que cabe', x: t(`${L.O} dorme ${n ? plural(n, 'pessoa', 'pessoas') : k} com conforto, e esse é o limite del${L.m === 'a' ? 'a' : 'e'}. Se vierem até ${k}, eu fecho agora. Para mais gente, posso indicar um lugar maior aqui perto?`, `${L.O} recebe ${n ? plural(n, 'pessoa', 'pessoas') : k}, e esse é o limite. Com até ${k}, posso confirmar agora. Para um grupo maior, posso indicar outro lugar na região?`) }; },
      () => { const h = ent ? aas(ent) : pede('casa.entra', 'horário de entrada'); return { q: 'Dá para entrar mais cedo?', x: t(`${L.O} fica pront${L.m} ${h}, por causa da limpeza. Se a noite anterior ficar livre, eu aviso e libero mais cedo, sem custo. E as malas podem ficar guardadas aqui, combinado?`, `${L.O} fica pront${L.m} ${h}, depois da limpeza. Se a noite anterior ficar livre, eu aviso e libero a entrada mais cedo, sem custo. As malas podem ficar guardadas aqui.`) }; },
      () => ({ q: 'Vai ter uma festinha', x: +E.regras.festa === 1 ? t(`Dá para conversar! Me conta: quantas pessoas viriam e até que horas?${som ? ` O som alto vai só até as ${som}, por causa da vizinhança.` : ''}`, `É possível, combinando antes. Quantas pessoas viriam, e até que horas?${som ? ` O som alto é permitido até as ${som}, por causa da vizinhança.` : ''}`) : t(`Comemorar com quem está hospedado, à vontade! Festa com gente de fora não dá, por causa da vizinhança. Quantas pessoas vão dormir ${L.no}?`, `A comemoração entre os hóspedes da reserva é bem-vinda. Festa com gente de fora não é permitida, por causa da vizinhança. Quantas pessoas vão dormir ${L.no}?`) }),
      () => ({ q: 'Qual é o endereço?', x: `${onde ? `${L.O} fica ${onde}. ` : ''}${t(`O endereço completo eu mando assim que o restante cair na conta, junto com o Wi-Fi e a chave. Antes disso, posso mostrar o bairro no mapa e um vídeo ${L.do}. Quer ver?`, `O endereço completo é enviado assim que o restante entrar na conta, junto com o Wi-Fi e a chave. Antes disso, posso mostrar o bairro no mapa e um vídeo ${L.do}. Deseja ver?`)}` }),
      () => ({ q: 'Você existe mesmo?', x: t(`Boa pergunta, eu também ficaria com o pé atrás. Posso fazer uma chamada de vídeo andando ${L.pel}. E a chave Pix está no mesmo nome do contrato, para você conferir.`, `A pergunta é justa. Posso fazer uma chamada de vídeo e mostrar ${L.o} por dentro. A chave Pix está no mesmo nome do contrato, para a sua conferência.`) }),
      () => ({ q: 'Preciso cancelar', regra: 1, x: t(`Tudo bem, valeu por avisar. O combinado é este: ${cancela(E, 'comigo')} O restante que já foi pago volta inteiro. Vou conferir quantos dias faltam e já te digo quanto volta. Se preferir mudar a data, eu guardo o sinal para a próxima.`, `Certo, agradeço o aviso. O combinado é este: ${cancela(E, 'comigo')} O restante que já foi pago volta inteiro. Vou conferir quantos dias faltam e informo o valor da devolução. Se preferir mudar a data, o sinal fica guardado para a próxima.`) }),
      () => {
        const k = +R.tarde, ops = ['resp.tarde', 'Dá para liberar?', [[0, 'Pode'], [1, 'Pode, pagando'], [2, 'Não pode: entra outro hóspede']]], v = k === 1 && (V ? dinC(V) : pede('resp.valor', 'quanto cobrar', 'valor'));
        const x = k === 2 ? t(`Nesse dia eu não consigo: outro hóspede entra ${ent ? aas(ent) : 'no mesmo dia'}, e a limpeza começa ${sai ? `logo depois ${das(sai)}` : 'na hora da saída'}. As malas podem ficar guardadas aqui enquanto vocês aproveitam o dia. Ajuda?`, `Nesse dia não é possível: outro hóspede entra ${ent ? aas(ent) : 'no mesmo dia'}, e a limpeza começa ${sai ? `logo depois ${das(sai)}` : 'na hora da saída'}. As malas podem ficar guardadas aqui durante o dia.`)
          : k === 1 ? t(`Dá, sim. ${sai ? `A saída é até ${as(sai)}. ` : ''}Para ficar ${ate ? `até ${as(ate)}` : 'até o fim da tarde'}, eu cobro ${v}, porque a limpeza muda de horário. Quer que eu deixe combinado?`, `É possível. ${sai ? `A saída é até ${as(sai)}. ` : ''}Para ficar ${ate ? `até ${as(ate)}` : 'até o fim da tarde'}, o valor é de ${v}, porque a limpeza muda de horário. Posso confirmar?`)
            : t(`Pode, sim! Ninguém entra nesse dia. ${ate ? `Fiquem até ${as(ate)}, sem custo, e só me avisem quando saírem. Combinado?` : 'Não tem custo. Até que horas vocês querem ficar?'}`, `Sem problema, ninguém entra nesse dia. ${ate ? `A saída pode ser até ${as(ate)}, sem custo. Peço só que me avisem quando saírem.` : 'Não há custo. Até que horas vocês desejam ficar?'}`);
        return { q: 'Posso sair mais tarde?', ops, ate: k < 2, valor: k === 1, x };
      },
    ][i] || (() => pedido(E, 0, agora));
    const r = o(); return { i, falta, ...r };
  };

  /* o que falta para poder copiar */
  const faltaMsg = E => { const c = reserva(E), l = []; if (!c.nome) l.push(['msg.nome', 'nome do hóspede']); if (!c.a) l.push(['msg.ini', 'dia da entrada']); if (!c.b) l.push(['msg.fim', 'dia da saída']); if (!c.T) l.push(['msg.total', 'valor total']); if (!c.pix || pixExemplo(c.pix)) l.push(['msg.pix', 'sua chave Pix']); return l; };
  const pixExemplo = p => /exemplo|example/i.test(p || ''), pixDeExemplo = t => /@(exemplo|example)\./i.test(t || '');
  const pixEstranho = p => { const t = (p || '').trim(); if (!t) return false; if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return false; if (/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(t)) return false; const n = t.replace(/[\s().+\/-]/g, ''); return !/^(\d{10,11}|\d{12,13}|[0-9A-Z]{12}\d{2})$/i.test(n); };

  /* ---------- relato de golpe: para a polícia sempre, para o banco só se saiu dinheiro ---------- */
  const CASOS = ['Comprovante falso ou agendado', 'Pediram devolução em outra chave', 'Tomaram o meu WhatsApp', 'Casa que não existe'];
  const relato = E => {
    const r = E.relato, d = dia(r.dia), V = num(r.valor), val = V ? dinC(V) : '[valor]', data = d ? d.toLocaleDateString('pt-BR') : '[dia]', hora = r.hora ? `, por volta das ${r.hora}` : '', quem = (r.quem || '').trim(), onde = (r.chave || '').trim(), cont = (r.contato || '').trim();
    const zap = r.como === 2, saiu = zap ? (r.pagou === 'eu' ? 'sim' : r.pagou ? 'nao' : '') : r.saiu, para = `${quem || '[nome de quem recebeu]'}${onde ? ` (${onde})` : ''}`, falou = quem ? `, ${/[a-z]{3}/i.test(quem) ? 'com o nome de' : 'pelo número'} ${quem},` : '';
    const abre = `No dia ${data}${hora},`, provas = 'Tenho a conversa, o número de telefone e as imagens guardados.', L = lug(E), chave = r.chaves === 'sim' && r.como < 2 ? ` Eu já tinha entregado a chave ${L.do} a essa pessoa.` : '';
    const pede = 'Peço a contestação desse Pix por golpe, pelo Mecanismo Especial de Devolução, e o bloqueio do valor na conta que recebeu. Tenho a conversa e o comprovante guardados.';
    const textos = [], falta = [], f = (k, n) => falta.push([`relato.${k}`, n]);
    const pronto = r.como != null && !!saiu && (r.como !== 1 || !!r.entrou);
    if (!pronto) return { saiu, zap, textos, falta, pronto, passos: [] };
    if (!d) f('dia', 'dia');
    if (saiu === 'sim') {
      if (!V) f('valor', 'valor que saiu da sua conta'); if (!quem) f('quem', 'nome de quem recebeu');
      const H = [`${abre} fiz um Pix de ${val} para ${para}. Quem me pediu o dinheiro se passou por hóspede e mandou um comprovante de Pix de um pagamento que não existia.`,
        r.entrou === 'sim' ? `${abre} fiz um Pix de ${val} para ${para}. Antes, eu tinha recebido um Pix de uma pessoa que disse ter mandado dinheiro a mais e pediu a devolução em outra chave. Fiz um Pix novo, em vez de usar a opção Devolver do Pix que entrou.` : `${abre} fiz um Pix de ${val} para ${para}. Uma pessoa disse que tinha me mandado dinheiro a mais e pediu a devolução nessa chave. Depois vi no extrato que o valor dela nunca entrou na minha conta.`,
        `${abre} fiz um Pix de ${val} para ${para}. Uma pessoa tomou a minha conta do WhatsApp e me levou a fazer esse pagamento.`,
        `${abre} fiz um Pix de ${val} para ${para}, para reservar uma casa anunciada para temporada. Depois descobri que a casa não existe, ou que o anúncio não é do dono.`][r.como];
      textos.push({ k: 'banco', t: 'Para o banco', x: `Fui vítima de golpe. ${H}\n\n${pede}` }, { k: 'boletim', t: 'Para o boletim de ocorrência', x: `${H}${chave}\n\n${provas}` });
    } else if (zap) {
      if (r.pagou === 'contato') {
        if (!V) f('valor', 'valor que o contato pagou'); if (!cont) f('contato', 'nome do contato que pagou'); if (!quem) f('quem', 'nome de quem recebeu');
        textos.push({ k: 'boletim', t: 'Para o seu boletim de ocorrência', x: `${abre} uma pessoa tomou a minha conta do WhatsApp e passou a pedir dinheiro em meu nome. ${cont || '[nome do contato]'} acreditou que era eu e fez um Pix de ${val} para ${para}. Eu não pedi nem recebi esse dinheiro.\n\n${provas}` },
          { k: 'contato', t: 'Para o seu contato mandar ao banco dele', x: `Fui vítima de golpe. ${abre} fiz um Pix de ${val} para ${para}. O pedido veio pelo WhatsApp de uma pessoa que eu conheço, mas a conta dela tinha sido tomada por um golpista.\n\n${pede}` });
      } else textos.push({ k: 'boletim', t: 'Para o boletim de ocorrência', x: `${abre} uma pessoa conseguiu o código do meu WhatsApp, tomou a minha conta e passou a pedir dinheiro em meu nome. Até agora, não sei de ninguém que tenha pago. Eu também não paguei nada.\n\n${provas}` });
    } else {
      const H = [`${abre} uma pessoa que se apresentou como hóspede${falou} me mandou o comprovante de um Pix${V ? ` de ${val}` : ''} para reservar ${L.meu}. Conferi o extrato, e esse dinheiro não entrou na minha conta. Eu não fiz nenhum pagamento a essa pessoa.`,
        r.entrou === 'sim' ? `${abre} recebi um Pix${V ? ` de ${val}` : ''} de uma pessoa que se apresentou como hóspede${falou.replace(/,$/, '')}. Ela disse que mandou dinheiro a mais e pediu a diferença em outra chave, no nome de outra pessoa. Eu não fiz Pix para essa outra chave.` : `${abre} uma pessoa que se apresentou como hóspede${falou} disse que tinha me mandado dinheiro a mais e pediu a diferença em outra chave. Conferi o extrato, e o valor dela nunca entrou na minha conta. Eu não mandei nada.`, '',
        `${abre} encontrei o anúncio de uma casa de temporada feito por alguém que não é o dono${quem ? `, com o nome de ${quem}` : ''}. Pediram um sinal, e eu não paguei.`][r.como];
      textos.push({ k: 'boletim', t: 'Para o boletim de ocorrência', x: `${H}${chave}\n\n${provas}` });
    }
    /* o que fazer, na ordem */
    const passos = [], P = (t, x) => passos.push([t, x]);
    if (saiu === 'sim') { P('Abra o aplicativo do seu banco e conteste o Pix agora', 'Contestar é pedir ao banco que tente pegar o dinheiro de volta. O prazo é de 80 dias, mas os primeiros minutos valem mais.'); if (r.como === 1 && r.entrou === 'sim') P('Conte ao banco sobre os dois Pix', 'O que entrou e o que saiu. A pessoa pode contestar o primeiro.'); P('Registre o boletim', 'Dá para fazer na delegacia online do seu estado.'); }
    else if (r.como === 0) P('Você não perdeu dinheiro, então não há o que pedir ao banco', `${r.chaves === 'sim' ? 'Não devolva nada.' : 'Não entregue a chave e não devolva nada.'} O boletim ajuda a polícia a chegar em quem aplica o golpe.`);
    else if (r.como === 1 && r.entrou === 'sim') P('Se o dinheiro não é seu, use a opção Devolver', 'Ela fica dentro do Pix que entrou, e o valor volta para a conta de onde saiu. Não faça um Pix novo.');
    else if (r.como === 1) P('Não devolva nada', 'O dinheiro dela nunca entrou. Guarde a conversa e bloqueie o número.');
    else if (r.como === 3) P('Não pague, e denuncie o anúncio no site', 'Guarde os prints antes, porque o anúncio pode sumir.');
    if (zap) { P('Entre de novo no seu WhatsApp', 'Coloque o seu número e peça um código novo. Isso derruba quem entrou.'); if (r.pagou === 'contato') P('Quem contesta é quem pagou', 'O seu contato precisa falar com o banco dele. Mande o segundo texto para essa pessoa.'); P('Avise os seus contatos por ligação', 'Diga que os pedidos de dinheiro não são seus.'); }
    const entregou = r.chaves === 'sim' && r.como < 2 ? [['Se houver risco, ligue 190', 'Se a pessoa está na casa e não quer sair, não vá sem companhia e não entre à força. Espere a polícia.'], ['Com a casa vazia, troque a senha ou a fechadura', 'No mesmo dia, antes da próxima reserva.'], ['Guarde as provas', 'A conversa, o comprovante, o número e fotos de como a casa ficou.'], ['Registre o boletim', 'O texto daqui já diz que a chave foi entregue.']] : null;
    return { saiu, zap, textos, falta, pronto, passos, entregou };
  };

  return { esc, num, vazio, mil, din, dinC, fmt, fmtN, plural, eLista, maius, dia, iso, so, mais, dif, ext, quando, CONTAS, PADRAO, EXEMPLO, ehApto, comExemplo, NOMES, conferir, migra, REGRAS, PCTS, PRAZOS, regra, regraCurta, cancela, reserva, mensagens, contrato, segura, PEDIDOS, pedido, TIPOS, LIGAS, lug, hr, horas, naCidade, perto, ligaAuto, LIMITE, CORTE, letras, modelos, cabem, tituloAuto, tituloDe, formal, boas, boasPadrao, regrasCasa, rascunho, faltaMsg, pixExemplo, pixDeExemplo, pixEstranho, CASOS, relato, copia, mescla, pega, poe, retrato, veste, nomeCasa, novaCasa, trocaCasa, tiraCasa };
})();
