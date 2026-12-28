// Escola Chave: as páginas, o progresso, a prova e o certificado. O conteúdo está em conteudo.js; as ferramentas, em ferramentas.js
// O mesmo arquivo serve nos dois lugares: dentro do painel (assinantes) e no link do João (aberto). O que muda de um para o
// outro (quem entra, onde o progresso fica, de onde vêm os vídeos) está no acesso.js de cada lugar.
(() => {
  const { cursos, fontes, semana, trilhas, ferramentas } = ESCOLA, { F: PECAS, PADRAO, util: U } = FER, { esc, num, mil, fmt, fmtN, plural, ic } = U;
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], main = $('#conteudo'), CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const AULAS = []; cursos.forEach(c => c.aulas.forEach((a, i) => { a.c = c; a.i = i + 1; a.gravada = !!a.video && !!(window.MIDIA || {})[a.id]; AULAS.push(a); }));
  const dizVideo = () => AULAS.forEach(a => { a.video = a.gravada && ACESSO.temVideo(a.id); }); dizVideo(); // no painel, a aula só aparece em vídeo depois que o vídeo está no servidor
  const aula = id => AULAS.find(a => a.id === id), curso = id => cursos.find(c => c.id === id), seg = a => (a.video ? MIDIA[a.id].dur : a.min * 60), mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, minutos = l => Math.round(l.reduce((s, a) => s + seg(a), 0) / 60), rot = a => a.id.replace('-', '.');

  const QTD = 5, MIN = 4; // cada prova sorteia 5 das 10 perguntas do curso. Com 4 certas, a pessoa passa

  /* ---------- quem vê o quê (acesso.js) ----------
     livre: assinante ou nos 15 dias grátis. amostra: exemplo do painel e versão de teste, com a abertura e a aula 1.1.
     fechado: sem liberação, a tela do brinde. */
  const { PAINEL, COMECAR } = ACESSO, NO_LINK = ACESSO.LUGAR === 'link', AMOSTRA = ['1-1'];
  let A = { modo: 'fechado', motivo: 'sem', nome: '' };
  const livre = () => A.modo === 'livre', pode = a => livre() || (A.modo === 'amostra' && AMOSTRA.includes(a.id)), podeFer = f => pode(aula(f[1]));
  const nomeCert = () => (E.nome || '').trim() || A.nome || '';

  /* ---------- o que fica guardado: o progresso vai para a conta pelo painel; vídeo, velocidade e fotos ficam no aparelho ---------- */
  const base = () => ({ ...JSON.parse(JSON.stringify(PADRAO)), feitas: {}, tarefas: {}, provas: {}, nome: '', ultimo: '', tempo: {}, vel: 1, leg: true, laudo: null, tent: {}, vistas: {}, fim: {}, naProva: '', letra: false, total: AULAS.length });
  let E = base(), F = {}, espera = 0;
  const junta = (a, b) => { if (b && typeof b === 'object') for (const k of Object.keys(b)) { const x = b[k], y = a[k]; if (x == null || k === '__proto__') continue; if (Array.isArray(y)) { if (Array.isArray(x) && (x.length === y.length || k === 'cinco' || k === 'casas')) a[k] = x; } else if (y && typeof y === 'object') junta(y, x); else if (y == null || typeof y === typeof x || k === 'air') a[k] = x; } return a; };
  const grava = () => { clearTimeout(espera); E.total = AULAS.length; return ACESSO.gravar(E, A.modo); };
  const guarda = () => { clearTimeout(espera); espera = setTimeout(grava, 200); }; addEventListener('pagehide', grava);
  const poeFotos = () => { ACESSO.fotos.gravar(F).then(ok => { if (!ok) aviso('A foto fica só enquanto esta página estiver aberta.', 'alerta'); }); return true; };
  const feita = a => !!E.feitas[a.id], nf = c => c.aulas.filter(feita).length, passou = c => ((E.provas[c.id] || {}).nota || 0) >= MIN, hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /* concluiu o curso quem fez todas as aulas e passou na prova. A data fica anotada e vale mesmo se o curso ganhar aula nova */
  const concluiu = c => passou(c) && !!E.fim[c.id], confere = c => { if (passou(c) && !E.fim[c.id] && nf(c) === c.aulas.length) E.fim[c.id] = [E.provas[c.id].em, ...c.aulas.map(a => E.feitas[a.id])].filter(x => typeof x === 'string').sort().pop() || hoje(); };
  /* prova começada e ainda sem resultado */
  const aberta = c => { const p = c && E.tent[c.id]; return !!p && !p.fim && p.r.length > 0; };
  /* por onde começar: as duas perguntas do Início escolhem quatro aulas. Só para quem vê o curso inteiro */
  const trilha = () => (livre() && E.quem.nivel && E.quem.tipo ? trilhas[`${E.quem.nivel}-${E.quem.tipo}`] || [] : []).map(aula);
  /* de onde continuar: a prova começada, a aula aberta, o caminho escolhido no Início, o resto das aulas e a prova do mesmo curso. Só depois os outros cursos: primeiro os cinco do começo, depois os dois novos, com o do painel por último */
  const segue = () => {
    const np = curso(E.naProva), u = aula(E.ultimo); if (aberta(np)) return { c: np }; if (u && !feita(u) && pode(u)) return { c: u.c, a: u };
    const tr = trilha(), t1 = tr.find(x => !feita(x)); if (t1 && (!u || tr.includes(u))) return { c: t1.c, a: t1 };
    const i0 = u ? cursos.indexOf(u.c) : 0, fim = ['comecar', 'rotina', 'chave', 'mexer'], gira = [...cursos.slice(i0), ...cursos.slice(0, i0)], ord = [gira[0], ...gira.slice(1).filter(c => !fim.includes(c.id)), ...fim.map(curso).filter(c => c !== gira[0])];
    for (const c of ord) { if (t1 && c !== u.c) return { c: t1.c, a: t1 }; const l = u && c === u.c ? [...c.aulas.slice(u.i), ...c.aulas.slice(0, u.i)] : c.aulas, a = l.find(x => !feita(x) && pode(x)); if (a) return { c, a }; if (livre() && !passou(c)) return { c }; }
    return null;
  };
  const ondeProva = c => { const n = E.tent[c.id].r.length; return n < QTD ? `Você parou na pergunta ${n + 1} de ${QTD}` : 'Falta só ver o resultado'; };

  /* ---------- peças repetidas ---------- */
  const img = (s, w, h, alt = '', o = '') => `<img src="${s}" alt="${alt}" width="${w}" height="${h}" ${o || 'loading="lazy"'}>`;
  const thumb = (a, o = {}) => `<span class="thumb">${img(`aula/${a.id}.webp`, 800, 450, '', o.ja && 'decoding="async"')}${a.video && !o.p ? `<span class="tocar">${ic('play')}</span>` : ''}${feita(a) ? `<span class="ok">${ic('certo')}</span>` : !pode(a) && !o.p ? `<span class="tranca">${ic('cadeado')}</span>` : ''}</span>`;
  const dura = a => (a.video ? `vídeo de ${mm(seg(a))}` : `${a.min} min de leitura`);
  /* figura da prova (pv) e do certificado (ce) de cada curso */
  const figura = (p, c, o = {}) => `<span class="thumb">${img(`aula/${p}-${c.id}.webp`, 800, 450)}${passou(c) ? `<span class="ok">${ic('certo')}</span>` : p === 'ce' && !o.p ? `<span class="tranca">${ic('cadeado')}</span>` : ''}</span>`;
  const cartao = (h, th, t, s) => `<li><a class="cv" href="#${h}">${th}<div><h3>${t}</h3>${s}</div></a></li>`;
  const barra = c => { const n = nf(c); return n ? `<div class="barra" role="img" aria-label="${n} de ${c.aulas.length} aulas feitas"><i style="width:${n / c.aulas.length * 100}%"></i></div>` : ''; };
  const ensina = (c, t) => `<section class="sec ensina"><h2>${t}</h2><ol>${c.aulas.map(a => `<li><b>${a.i}</b><span>${a.ap || a.t}</span></li>`).join('')}</ol></section>`;
  const meta = c => `<div class="meta"><span>${ic('cursos')}${c.aulas.length} aulas</span><span>${ic('relogio')}${minutos(c.aulas)} min</span><span>${ic('selo')}${passou(c) ? 'Certificado pronto' : 'Com certificado'}</span></div>`;
  const anel = (p, w = 52) => `<svg class="anel" viewBox="0 0 100 100" width="${w}" height="${w}" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - p * 100}"/></svg>`;
  const MENU = [['inicio', 'casa', 'Início'], ['cursos', 'cursos', 'Cursos'], ['ferramentas', 'fer', 'Ferramentas'], ['progresso', 'prog', 'Progresso']];
  const pintaMenu = r => { const on = /^(curso|aula|prova|certificado)-/.test(r) ? 'cursos' : /^fer-/.test(r) ? 'ferramentas' : r, h = MENU.map(([k, i, t]) => `<a href="#${k}" ${k === on ? 'aria-current="page"' : ''}>${ic(i)}<span>${t}</span></a>`).join(''); $('#menu-lado').innerHTML = h; $('#menu-baixo').innerHTML = h; pintaLado(); };
  const pintaLado = () => { const n = AULAS.filter(feita).length, s = segue(); $('#lado-prog').innerHTML = `${anel(n / AULAS.length)}<span><b>${n} de ${AULAS.length} aulas</b>${s ? `Agora: ${s.a ? rot(s.a) : 'a prova'}` : livre() ? 'Tudo feito' : 'Amostra vista'}</span>`; };
  /* acao: [nome do botão, o que fazer], como o Desfazer */
  const aviso = (t, i = 'certo', acao) => { const e = $('#aviso'); e.innerHTML = `${ic(i)}<span>${esc(t)}</span>${acao ? `<button type="button" data-acao>${acao[0]}</button>` : ''}`; aviso.f = acao && acao[1]; e.classList.toggle('al', i === 'alerta'); e.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => { e.hidden = true; }, acao ? 9000 : Math.max(3200, t.length * 75)); };
  const capa = (c, h = 'h3') => `<a class="cc k k-${c.id}" href="#curso-${c.id}"><picture>${h === 'h2' ? `<source media="(min-width:680px) and (max-width:1080px)" srcset="capas/l-${c.id}.webp">` : ''}${img(`capas/${c.id}.webp`, 810, 1080)}</picture><div><${h}>${c.t}</${h}><p>${c.d}</p>${meta(c)}${barra(c)}</div></a>`;
  const linhaAula = a => `<li><a class="al" href="#aula-${a.id}">${thumb(a)}<div><span class="al-n">Aula ${rot(a)}, ${dura(a)}</span><h3>${a.t}</h3><p class="d">${a.d}</p></div>${ic('dir')}</a></li>`;

  /* ---------- páginas ---------- */
  /* as ferramentas, pelo que a pessoa quer resolver */
  const GRUPOS = [['Para começar', ['casa', 'pronto', 'amigos', 'sindico']], ['Preço e dinheiro', ['minimo', 'lucro', 'parecidas', 'taxa', 'vespera', 'pacote', 'contador', 'prestacao']], ['Anúncio e fotos', ['porque', 'titulo', 'descricao', 'regras', 'doze', 'capa', 'site']], ['Reserva e hóspede', ['mensagens', 'sinal', 'dificil', 'grupo', 'faxina', 'dupla']], ['Golpe', ['golpe', 'relato']]];
  const HORAS = [['sol', 'Terça', 380, 'dia'], ['tarde', 'Sábado', 520, 'tarde'], ['fogos', 'Réveillon', 1250, 'noite']];
  const rodape = () => `<footer class="pe"><div class="pe-l"><a class="pe-p" href="${PAINEL}"><svg aria-hidden="true"><use href="#i-logo"/></svg><span>${NO_LINK ? 'Abrir o painel Chave' : 'Voltar ao painel Chave'}<small>${NO_LINK ? `Agenda, preço e mensagens. ${valeOferta() ? 'É pago depois do período grátis' : 'É pago, a partir de R$&nbsp;49,90 por mês'}` : 'Agenda, preço e mensagens da sua casa'}</small></span>${ic('dir')}</a><a class="pe-p" href="#quanto-custa">${ic('conta')}<span>Quem faz e quanto custa<small>${NO_LINK ? 'A Escola é grátis, e o painel tem planos' : 'Os planos do Chave e o que acontece com os seus dados'}</small></span>${ic('dir')}</a></div><p>As imagens, a narração e a Casa da Praia dos exemplos foram feitas com inteligência artificial. Nenhuma casa mostrada aqui é de cliente. As regras e as taxas foram conferidas em dezembro de 2026 e podem mudar.</p><details><summary>${ic('dir')}De onde vêm as regras</summary><ul>${fontes.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul></details></footer>`;
  const guardaTxt = () => (NO_LINK ? 'O que você preenche fica guardado só neste aparelho.' : livre() ? 'O que você preenche fica guardado na sua conta do Chave. As fotos ficam só neste aparelho.' : 'Na amostra, o que você preenche fica só neste aparelho.');
  /* a faixa da amostra: exemplo do painel e versão de teste */
  const faixa = () => (A.modo !== 'amostra' ? '' : `<div class="faixa-amostra" role="note">${ic('selo')}<p>${A.motivo === 'teste' ? '<b>Versão de teste.</b> <span class="fa-mais">A abertura e a aula 1.1 ficam abertas como amostra do curso.</span><span class="fa-curta">Abertura e aula 1.1 abertas.</span>' : '<b>Amostra do exemplo.</b> <span class="fa-mais">A abertura e a aula 1.1 estão abertas. O curso inteiro vem de brinde com a assinatura do Chave.</span><span class="fa-curta">Abertura e aula 1.1 abertas. O resto vem com a assinatura.</span>'}</p>${A.motivo === 'teste' ? `<a class="bt bt-mini" href="${PAINEL}">Voltar ao teste</a>` : `<a class="bt bt-mini bt-ouro" href="${COMECAR}"><span class="fa-mais">Começar 15 dias grátis</span><span class="fa-curta">15 dias grátis</span></a>`}</div>`);
  /* o que vem com o Chave (a mesma pilha da página de vendas): "vale", nunca "de… por…" */
  /* os textos são os da ficha oficial (~/chave/marca-premium/OFERTA.md): mudou lá, muda aqui */
  const PILHA = [['balao', 'Assistente com IA', 'Pergunte por texto ou voz sobre as suas casas, reservas e dinheiro', 'vale R$ 120/mês'], ['cubo', 'Modelo 3D da casa', 'Maquete 3D fiel à planta, para o anúncio, o WhatsApp e o Instagram', 'vale R$ 479,90'], ['casas', 'Gestão de Airbnb e Booking', 'Calendário único, reservas, dinheiro, faxina e link do hóspede', 'vale R$ 129,90/mês'], ['selo', 'Escola Chave', `${cursos.length} cursos, ${AULAS.length} aulas, ${ferramentas.length} ferramentas, provas e certificado com o seu nome`, 'vale R$ 96,50']];
  const tem = () => [[cursos.length, 'cursos'], [AULAS.length, 'aulas'], [ferramentas.length, 'ferramentas'], [cursos.length, 'provas']];
  /* o botão de ouro: quem não tem conta vai para a página de vendas; quem já tem painel neste aparelho libera no próprio
     painel (a tela de liberação dele); assinatura que parece vencida abre o painel, que atualiza o código sozinho */
  const chamada = (o = {}) => `<div class="bts">${A.motivo === 'venceu' ? `<a class="bt bt-forte" href="${PAINEL}"><span>Abrir o painel</span>${ic('seta')}</a>` : `<a class="bt bt-ouro" href="${A.motivo === 'conta' ? PAINEL : COMECAR}"><span>Começar 15 dias grátis</span>${ic('seta')}</a>`}${o.sem || A.motivo === 'venceu' || A.motivo === 'conta' ? '' : A.motivo === 'teste' ? `<a class="bt bt-calmo" href="${PAINEL}">Voltar ao teste</a>` : `<a class="bt bt-calmo" href="${PAINEL}">Já assino: entrar no painel</a>`}</div>${A.motivo === 'venceu' ? '' : `<p class="bt-letra">${o.curta ? '' : 'Tudo isso a partir de R$&nbsp;49,90 por mês. '}Cancele quando quiser.</p>`}`;
  /* a aula que vem com a assinatura (amostra) */
  const trancada = (titulo, sub, h, figura, volta) => `<div class="pg estreita">${volta}<figure class="capa-a tr-capa">${figura}<span class="tr-sel">${ic('cadeado')}</span></figure><header class="au-t"><h1>${titulo}</h1><p>${sub}</p></header>
    <section class="brinde brinde-aula"><p class="olho">${ic('selo')}Vem com a assinatura do Chave</p><p>${h} A Escola Chave inteira vale R$&nbsp;96,50 e vem de brinde para quem assina, inclusive nos 15 dias grátis. Tudo isso a partir de R$&nbsp;49,90 por mês.</p>${chamada({ sem: true, curta: true })}<p class="miudo"><a href="#aula-1-1">Ver a aula aberta: 1.1 Quanto custa uma noite vazia</a></p></section>${rodape()}</div>`;
  /* ---------- o começo da pessoa: duas perguntas, e a resposta escolhe as aulas e os exemplos ---------- */
  const NIVEL = [['nunca', 'Nunca aluguei', 'aula/7-1.webp'], ['uma', 'Já alugo uma', 'aula/1-1.webp'], ['varias', 'Tenho várias', 'aula/8-5.webp']], IMOVEL = [['casa', 'Casa', 'img/frente-dia.webp'], ['apto', 'Apartamento', 'aula/7-4.webp']];
  const pergunta = () => { const q = E.quem, dois = !!q.nivel; return `<section class="quem" aria-labelledby="quem-t"><div><h2 id="quem-t" tabindex="-1">${dois ? 'É casa ou apartamento?' : 'Você já aluga por temporada?'}</h2><p>${dois ? 'Os exemplos e a lista de fotos mudam conforme a resposta.' : 'São duas perguntas. Com elas, a Escola escolhe por onde você começa.'}</p></div><div class="quem-o">${(dois ? IMOVEL : NIVEL).map(([k, t, f]) => `<button type="button" data-quem="${dois ? 'tipo' : 'nivel'}:${k}"><span class="thumb">${img(f, 800, 450, '', 'decoding="async"')}</span><b>${t}</b></button>`).join('')}</div><button class="bt-texto" type="button" data-quem="pular">Pular</button></section>`; };
  const cartaoSegue = () => {
    const s = segue(), comecou = AULAS.some(feita) || E.ultimo;
    return s && s.a ? `<a class="segue" href="#aula-${s.a.id}">${thumb(s.a, { ja: 1 })}<div><span>${comecou ? 'Continue de onde parou' : 'Comece por aqui'}</span><h2>${s.a.t}</h2><p>${s.c.t}, aula ${s.a.i} de ${s.c.aulas.length}. ${s.a.d}</p></div><span class="bt bt-forte">${s.a.video ? ic('play') : ''}<span>${comecou ? 'Continuar' : 'Começar'}</span></span></a>` : s ? `<a class="segue" href="#prova-${s.c.id}">${figura('pv', s.c)}<div><span>Continue de onde parou</span><h2>Prova: ${s.c.t}</h2><p>${aberta(s.c) ? `${ondeProva(s.c)}. As suas respostas estão guardadas.` : `As aulas deste curso já estão feitas. São ${QTD} perguntas, e com ${MIN} certas você passa.`}</p></div><span class="bt bt-forte">${aberta(s.c) ? 'Continuar a prova' : 'Fazer a prova'}</span></a>` : livre() ? `<a class="segue so" href="#progresso"><div><h2>Você terminou a Escola</h2><p>As ${AULAS.length} aulas e as ${cursos.length} provas estão feitas. Os certificados ficam em Progresso.</p></div><span class="bt bt-forte">Ver os certificados</span></a>` : `<a class="segue" href="${A.motivo === 'teste' ? PAINEL : COMECAR}"><div></div><div><h2>Você viu a amostra</h2><p>As outras ${AULAS.length - AMOSTRA.length} aulas, as provas e o certificado vêm com a assinatura do Chave.</p></div><span class="bt ${A.motivo === 'teste' ? 'bt-forte' : 'bt-ouro'}">${A.motivo === 'teste' ? 'Voltar ao teste' : 'Começar 15 dias grátis'}</span></a>`;
  };
  const comeco = () => {
    const q = E.quem, falta = !(q.nivel && q.tipo), l = trilha(), f = l.filter(feita).length, muda = t => `<button class="bt-texto" type="button" data-quem="mudar">${t}</button>`;
    if (!livre()) return cartaoSegue();
    if (falta && !q.pulou) return `${AULAS.some(feita) || E.ultimo || aberta(curso(E.naProva)) || cursos.some(passou) ? cartaoSegue() : ''}${pergunta()}`;
    if (falta || f === l.length) return `${cartaoSegue()}${segue() ? `<p class="quem-p">${muda(falta ? 'Escolher as aulas pelo meu caso' : 'Escolher outro começo')}</p>` : ''}`;
    const T = { nunca: 'Do zero à primeira reserva', uma: `Para ${q.tipo === 'apto' ? 'o apartamento' : 'a casa'} que você já aluga render mais`, varias: 'Para cuidar de várias sem confusão' }[q.nivel];
    return `${cartaoSegue()}<section class="sec tri-s"><div class="sec-c"><div><h2 id="quem-t" tabindex="-1">O seu começo</h2><p>${T}. ${f ? `${f} de ${l.length} aulas feitas.` : `São ${l.length} aulas, nesta ordem.`}</p></div>${muda('Mudar')}</div><ul class="gc-l tri">${l.map(a => cartao(`aula-${a.id}`, thumb(a), a.t, `Aula ${rot(a)}, ${dura(a)}`)).join('')}</ul></section>`;
  };
  const poeQuem = v => {
    const q = E.quem, [k, x] = v.split(':'), c = E.casa;
    if (k === 'mudar') Object.assign(q, { nivel: '', tipo: '', pulou: 0 }); else if (k === 'pular') q.pulou = 1; else q[k] = x;
    /* o tipo só muda sozinho enquanto a pessoa não preencheu a casa dela */
    if (k === 'tipo' && !c.nome && ['Casa', 'Apartamento'].includes(c.tipo)) c.tipo = x === 'apto' ? 'Apartamento' : 'Casa';
    guarda(); $('#comeco').innerHTML = comeco(); $('#plano').innerHTML = plano(); pintaLado(); ($('#quem-t') || $('#comeco a'))?.focus({ preventScroll: true });
    const y = $('#comeco').getBoundingClientRect().top; if (y < 60) scrollTo({ top: scrollY + y - 90, behavior: 'auto' });
  };
  /* o plano de 7 dias: cada dia abre as aulas que ensinam o que ele promete, e o primeiro dia por fazer já vem aberto */
  const plano = () => {
    const ap = E.quem.tipo === 'apto', D = semana.map(d => ({ t: (ap && d.ta) || d.t, l: ((ap && d.apto) || d.a).map(aula) })), ok = d => d.l.every(feita), hj = D.findIndex(d => !ok(d));
    return `<h2>O plano de 7 dias</h2><p class="d7-p">${hj < 0 ? 'Os sete dias estão feitos.' : 'Meia hora por dia. No fim da semana, o preço, o anúncio e a agenda estão prontos.'}</p><div class="d7">${D.map((d, i) => { const n = d.l.filter(feita).length; return `<details class="${ok(d) ? 'feito' : ''}" ${i === hj ? 'open' : ''}><summary><i>Dia ${i + 1}</i><span>${d.t}<small>${ok(d) ? 'Feito' : n ? `${n} de ${d.l.length} aulas feitas` : d.l.length === 1 ? '1 aula' : `${d.l.length} aulas`}</small></span>${ic(ok(d) ? 'certo' : 'dir')}</summary><ul>${d.l.map(a => `<li><a class="pi" href="#aula-${a.id}">${thumb(a, { p: 1 })}<span><b>${a.t}</b>Aula ${rot(a)}, ${dura(a)}</span></a></li>`).join('')}</ul>${NO_LINK && d.l.some(a => a.c.id === 'chave') ? '<p class="miudo">A aula 6.2 é para quem usa o painel Chave.</p>' : ''}</details>`; }).join('')}</div>`;
  };
  const pedidos = () => `<section class="sec ped"><h2>Um hóspede me pediu…</h2><p>Toque no pedido e veja a resposta pronta, com os dados da sua casa.</p><div class="ped-l">${DADOS.PEDIDOS.map(n => `<a href="#fer-dificil" data-pedido="${n}">${esc(DADOS.pedido(E, n).q)}</a>`).join('')}</div></section>`;
  /* o espaço do dono de verdade (conteudo.js, dono): sem material, não aparece */
  const dono = () => { const d = ESCOLA.dono; return !d ? '' : `<section class="sec dono">${d.foto ? img(d.foto, 800, 800, `${esc(d.nome)}, ${esc(d.casa)}`) : ''}<div><blockquote>${esc(d.frase)}</blockquote><p><b>${esc(d.nome)}</b>${esc(d.casa)}, ${esc(d.cidade)}</p>${d.numeros && d.numeros.length ? `<ul>${d.numeros.map(([v, t]) => `<li><b>${esc(v)}</b>${esc(t)}</li>`).join('')}</ul>` : ''}</div></section>`; };

  /* ---------- o convite para o painel, só no link ---------- */
  /* o cadastro como ele é hoje: 15 dias sem cobrança, e depois o preço de 1 casa. A oferta pode mudar: depois de OFERTA.ate, o texto deixa de falar em dias grátis sozinho */
  const OFERTA = { dias: 15, ate: '2027-01-02' }, valeOferta = () => hoje() < OFERTA.ate, diaCobra = () => DADOS.mais(new Date(), OFERTA.dias).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const letraOferta = () => (valeOferta() ? `Os primeiros ${OFERTA.dias} dias são grátis. Depois, são R$&nbsp;49,90 por mês para 1 casa. Começando hoje, a primeira cobrança é em ${diaCobra()}, e dá para cancelar antes.` : 'É pago: R$&nbsp;49,90 por mês para 1 casa. O dia da primeira cobrança aparece na tela antes de você confirmar.');
  if (NO_LINK && !valeOferta()) $$('.lado-volta small').forEach(e => { e.textContent = 'É pago, a partir de R$\u00a049,90 por mês'; });
  const convite = t => (!NO_LINK ? '' : `<section class="convite"><div><h2>${t}</h2><p>O painel Chave junta agenda, reservas, mensagens e dinheiro da sua casa.</p></div><a class="bt bt-forte" href="${COMECAR}"><span>Cadastrar minha casa${valeOferta() ? ' grátis' : ''}</span>${ic('seta')}</a><p class="miudo">${letraOferta()} <a href="#quanto-custa">Ver os outros planos</a></p></section>`);
  const PG = {
    /* sem liberação: o curso é brinde de quem assina */
    brinde() {
      const venceu = A.motivo === 'venceu';
      return `<section class="hero hero-brinde"><div class="hero-f"><img class="on" src="hero/brinde.webp" alt="Casa de temporada com piscina ao anoitecer" width="1600" height="900"></div>
        <div class="hero-c"><div><p class="olho">${ic('selo')}Curso de brinde do Chave</p><h1>Entenda o mundo da casa de temporada.</h1><p>${venceu ? 'Abra o painel para atualizar a sua assinatura. O curso volta na hora, com o seu progresso.' : A.motivo === 'conta' ? 'O seu painel já está neste aparelho. Comece os 15 dias grátis nele e o curso abre aqui na hora. Nove cursos curtos: do primeiro anúncio à reserva dupla, passando por preço, fotos, reserva direta, golpe e o painel inteiro, tela por tela.' : 'Nove cursos curtos: do primeiro anúncio à reserva dupla, passando por preço, fotos, reserva direta, golpe e o painel inteiro, tela por tela. Você vê a aula, faz na sua casa e aplica no mesmo dia.'}</p>${chamada()}</div></div></section>
      <div class="pg">
        <section class="brinde"><div class="brinde-vale"><p class="olho">O curso vale</p><p class="vale"><b>R$&nbsp;96,50</b></p><p>e vem de brinde para quem assina o Chave, inclusive nos 15 dias grátis.</p></div>
          <ul class="brinde-tem">${tem().map(([n, t]) => `<li><b>${n}</b>${t}</li>`).join('')}<li><b>${ic('selo')}</b>certificado com o seu nome</li></ul>
          <div class="brinde-ab"><button class="bt bt-vidro" type="button" data-cinema>${ic('play')}<span>Assistir à abertura</span></button></div></section>
        <section class="sec"><div class="sec-c"><div><h2>Os nove cursos</h2><p>Comece pelo que a sua casa precisa agora.</p></div></div><div class="capas capas-tr">${cursos.map(c => `<div class="cc k k-${c.id}"><picture>${img(`capas/${c.id}.webp`, 810, 1080)}</picture><div><h3>${c.t}</h3><p>${c.d}</p>${meta(c)}</div></div>`).join('')}</div></section>
        <section class="sec pilha"><h2>O que vem com o Chave</h2><ul>${PILHA.map(([i, t, d, v], k) => `<li${k === 3 ? ' class="pilha-brinde"' : ''}><span class="ico">${ic(i)}</span><span><b>${t}${k === 3 ? '<span class="pilula">De brinde</span>' : ''}</b>${d}</span><em>${v}</em></li>`).join('')}<li class="pilha-soma"><span></span><span><b>Somando</b></span><em>passa de R$ 800</em></li></ul><p class="pilha-t">Tudo isso a partir de <b>R$&nbsp;49,90</b> por mês, com 15 dias grátis.</p>${chamada({ curta: true })}<p class="miudo pilha-letra">Modelo 3D: um por casa do plano. Libera com a 1ª mensalidade e fica pronto em até 2 dias úteis. Condição de lançamento, por tempo limitado. A Escola é um curso livre: o certificado é de conclusão do Chave, não é diploma.</p></section>
        ${rodape()}</div>`;
    },
    trancada: a => trancada(a.t, a.d, `${a.c.t}, aula ${a.i} de ${a.c.aulas.length}.`, a.video ? img(`midia/${a.id}.webp`, 1600, 900, '', 'decoding="async"') : img(`aula/g-${a.id}.webp`, 1600, 900, '', 'decoding="async"'), `<a class="migalha" href="#curso-${a.c.id}">${ic('esq')}${a.c.t}</a>`),
    provaTrancada: c => trancada(`Prova e certificado: ${c.t}`, 'Cinco perguntas. Com quatro certas, o certificado sai na hora, com o seu nome.', 'A prova e o certificado fazem parte do curso completo.', img(`aula/ce-${c.id}.webp`, 800, 450, '', 'decoding="async"'), `<a class="migalha" href="#curso-${c.id}">${ic('esq')}${c.t}</a>`),
    inicio() {
      const s = segue(), vs = AULAS.filter(a => a.video).sort((a, b) => (a === (s && s.a)) - (b === (s && s.a))); // a aula do cartão de cima vai para o fim da fileira
      return `<section class="hero"><div class="hero-f"><img class="on" data-h="1" src="${ACESSO.hero('tarde')}" alt="Casa com piscina no fim da tarde, luzes acesas" width="1440" height="810" fetchpriority="high"><img data-h="0" data-src="${ACESSO.hero('dia')}" alt=""><img data-h="2" data-src="${ACESSO.hero('noite')}" alt=""><canvas aria-hidden="true"></canvas></div>
        <div class="hero-c"><div><h1>Casa cheia<br>se aprende.</h1><p>Nove cursos curtos para quem aluga ou quer alugar por temporada. Você vê a aula, faz na sua casa e sai com o preço, o anúncio e as mensagens prontas.</p><div class="bts"><button class="bt bt-forte" type="button" data-cinema>${ic('play')}<span>Assistir à abertura</span></button><a class="bt bt-vidro" href="#cursos">Ver os cursos</a></div></div>
        <fieldset class="hora"><legend>A mesma casa, por noite</legend><div>${HORAS.map(([i, t, v], k) => `<button type="button" data-hora="${k}" aria-pressed="${k === 1}">${ic(i)}<span>${t}</span><b>R$&nbsp;${mil(v)}</b></button>`).join('')}</div><p>Toque e veja a casa mudar. Preços de exemplo.</p></fieldset></div></section>
      <div class="pg">
        <div id="comeco">${comeco()}</div>
        ${livre() ? `${pedidos()}<section class="sec" id="plano">${plano()}</section>` : ''}
        <section class="sec"><div class="sec-c"><div><h2>Videoaulas</h2><p>Dois minutos cada. No meio, o vídeo para e faz uma pergunta para você.</p></div><div class="bts"><button class="bt-i" type="button" data-fila="-1" aria-label="Anteriores" disabled>${ic('esq')}</button><button class="bt-i" type="button" data-fila="1" aria-label="Próximas">${ic('dir')}</button></div></div>
          <ul class="fila" tabindex="0" aria-label="Videoaulas">${vs.map(a => cartao(`aula-${a.id}`, thumb(a), a.t, `${a.c.t}, ${mm(seg(a))}`)).join('')}</ul></section>
        <section class="sec"><div class="sec-c"><div><h2>Os nove cursos</h2><p>Comece pelo que a sua casa precisa agora. Dá para entrar em qualquer um.</p></div></div><div class="capas">${cursos.map(c => capa(c)).join('')}</div></section>
        <section class="sec como"><div><h2>Você sai de cada aula com alguma coisa pronta</h2><ol><li><i>${ic('play')}</i><div><b>Veja a aula</b>${(n => n === AULAS.length ? 'Todas são em vídeo, com uma pergunta no meio. Se preferir ler, o texto fica embaixo.' : n ? `${[, 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez', 'Onze', 'Doze'][n] || n} ${n === 1 ? 'é' : 'são'} em vídeo, com uma pergunta no meio. As outras você lê em poucos minutos.` : 'Você lê em poucos minutos.')(AULAS.filter(a => a.video).length)}</div></li><li><i>${ic('fer')}</i><div><b>Faça na sua casa</b>Embaixo de cada aula tem uma conta, um montador ou uma mensagem para copiar.</div></li><li><i>${ic('prova')}</i><div><b>Passe na prova</b>Cinco perguntas por curso. Com quatro certas, você passa.</div></li><li><i>${ic('selo')}</i><div><b>Pegue o certificado</b>Sai na hora, com o seu nome.</div></li></ol></div>
          <div class="mostra" aria-hidden="true"><div class="thumb">${img('img/frente-noite.webp', 1200, 675)}<div class="q"><h3>Quanto uma casa vazia gasta por dia?</h3><span>R$ 20</span><span class="c">R$ 60</span></div></div><canvas class="cert" width="800" height="565"></canvas></div></section>
        <section class="sec"><div class="sec-c"><div><h2>Ferramentas para usar hoje</h2><p>Funcionam sozinhas, mesmo sem ver a aula. ${guardaTxt()}</p></div></div><div class="fers">${ferramentas.slice(0, 8).map(fer1).join('')}</div><p style="margin-top:14px"><a class="bt-texto" href="#ferramentas">Ver as ${ferramentas.length} ferramentas ${ic('dir')}</a></p></section>
        ${dono()}${rodape()}</div>`;
    },
    cursos: () => `<div class="pg pg-t"><h1>Todos os cursos</h1><p class="abre">${(n => `${AULAS.length} aulas curtas em ${cursos.length} cursos${n === AULAS.length ? ', todas em vídeo,' : n ? `. ${n} ${n === 1 ? 'é' : 'são'} em vídeo e as outras são para ler,` : ', para ler,'} com as contas e as mensagens prontas para usar na sua casa.`)(AULAS.filter(a => a.video).length)}</p><div class="grade">${cursos.map(c => `<article class="gc">${capa(c, 'h2')}<ul class="gc-l" aria-label="Aulas de ${c.t}">${[...c.aulas.map(a => cartao(`aula-${a.id}`, thumb(a), a.t, `Aula ${rot(a)}, ${dura(a)}`)), cartao(`prova-${c.id}`, figura('pv', c), 'Prova do curso', passou(c) ? 'Você passou' : 'Com 4 certas, você passa'), cartao(`certificado-${c.id}`, figura('ce', c), 'Certificado', passou(c) ? 'Pronto para pegar' : 'Abre depois da prova')].slice(0, Math.max(6, c.aulas.length)).join('')}</ul></article>`).join('')}</div>${rodape()}</div>`,
    curso(c) {
      const n = nf(c), s = c.aulas.find(a => !feita(a)), v = c.aulas.filter(a => a.video).length, ab = aberta(c);
      return `<div class="pg pg-t"><a class="migalha" href="#cursos">${ic('esq')}Todos os cursos</a>
        <header class="ch k k-${c.id}"><picture class="ch-f"><source media="(max-width:679px)" srcset="capas/${c.id}.webp"><img src="capas/l-${c.id}.webp" alt="" width="2000" height="800" decoding="async"></picture><div class="ch-t"><h1>${c.t}</h1><p>${c.d}</p>${meta(c)}<a class="bt bt-capa" href="#${ab ? `prova-${c.id}` : s ? `aula-${s.id}` : passou(c) ? `certificado-${c.id}` : `prova-${c.id}`}">${s && !ab ? ic('play') : ic('selo')}<span>${ab ? 'Continuar a prova' : s ? (n ? `Continuar na aula ${rot(s)}` : 'Começar o curso') : passou(c) ? 'Ver o certificado' : 'Fazer a prova'}</span></a></div></header>
        <div class="duas"><section><h2>As aulas</h2><ol class="als">${c.aulas.map(linhaAula).join('')}
        <li class="meio"><a class="al" href="#prova-${c.id}">${figura('pv', c)}<div><span class="al-n">${ab ? ondeProva(c) : E.provas[c.id] ? `Sua melhor nota: ${E.provas[c.id].nota} de ${QTD}` : 'Leva uns 3 minutos'}</span><h3>Prova do curso</h3><p class="d">${QTD} perguntas sobre o que você viu. Com ${MIN} certas, você passa.</p></div>${ic('dir')}</a></li>
        <li class="meio"><a class="al" href="#certificado-${c.id}">${figura('ce', c)}<div><span class="al-n">${passou(c) ? 'Pronto para pegar' : 'Abre depois da prova'}</span><h3>Certificado</h3><p class="d">Sai na hora, com o seu nome.</p></div>${ic('dir')}</a></li></ol></section>
        <aside><h2>No fim do curso você tem</h2><ul class="lista">${c.sai.map(x => `<li>${x}</li>`).join('')}</ul>${n ? `<div>${barra(c)}<p class="miudo" style="margin-top:8px">${n} de ${c.aulas.length} aulas feitas</p></div>` : `<p class="miudo">${v === c.aulas.length ? `${v} aulas em vídeo. Se preferir ler, o texto fica embaixo de cada uma.` : v ? `${v === 1 ? 'Uma aula em vídeo' : `${v} aulas em vídeo`} e ${c.aulas.length - v} para ler.` : `${c.aulas.length} aulas para ler, com ${c.id === 'mexer' ? 'um treino na tela do painel' : 'conta, lista ou mensagem pronta'} em cada uma.`}</p>`}</aside></div>${rodape()}</div>`;
    },
    aula(a) {
      const c = a.c, px = c.aulas[a.i], ir = px ? `aula-${px.id}` : `prova-${c.id}`, faca = `<section class="faca"><h2>Para fazer na sua casa</h2><div class="trilho"><i></i></div><ul class="marca-l">${a.faca.map((x, i) => `<li><button type="button" role="checkbox" aria-checked="${!!E.tarefas[`${a.id}.${i}`]}" data-tarefa="${a.id}.${i}"><i>${ic('certo')}</i><span>${x}</span></button></li>`).join('')}</ul></section>`;
      /* a ferramenta da aula: com vídeo, fica em "Faça agora", e o texto aponta para lá; sem vídeo, fica no lugar dela no texto (ou no fim, quando o texto não diz onde) */
      const peca = a.fer ? `<div data-fer="${a.fer}"></div>` : '', noTexto = peca && a.corpo.includes(peca), corpo = !peca ? a.corpo : a.video ? a.corpo.replace(peca, `<p><button class="bt-texto" type="button" data-faca><span>Abrir em “Faça agora”</span>${ic('seta')}</button></p>`) : noTexto ? a.corpo : a.corpo + peca;
      return `<div class="pg"><div class="sala"><div><a class="migalha" href="#curso-${c.id}">${ic('esq')}${c.t}, aula ${a.i} de ${c.aulas.length}</a>
        ${a.video ? '<div class="tela-pl"></div>' : `<figure class="capa-a">${img(`aula/g-${a.id}.webp`, 1600, 900, '', 'decoding="async"')}<figcaption>${ic('livro')}Aula para ler, uns ${a.min} minutos</figcaption></figure>`}
        <header class="au-t"><h1>${a.t}</h1><p>${a.d}</p></header>
        ${a.av && !(window.MIDIA[a.id] || {}).novo ? `<p class="nota av"><span>${a.av}</span></p>` : ''}${a.video ? `<div class="abas" role="tablist" aria-label="Partes da aula">${[['faca', 'Faça agora'], ['resumo', 'Resumo'], ['fala', 'Transcrição']].map(([k, t], i) => `<button type="button" role="tab" id="aba-${k}" aria-controls="pa-${k}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-aba="${k}">${t}</button>`).join('')}</div>
          <div id="pa-faca" role="tabpanel" aria-labelledby="aba-faca"><div data-fer="${a.fer}"></div>${faca}</div>
          <div id="pa-resumo" role="tabpanel" aria-labelledby="aba-resumo" hidden><div class="texto">${corpo}</div></div>
          <div id="pa-fala" role="tabpanel" aria-labelledby="aba-fala" hidden><p class="miudo" style="margin-bottom:12px">Transcrição é tudo o que o vídeo fala, por escrito. Toque numa frase para ir até ela.</p><div class="fala">${MIDIA[a.id].leg.map(([t, , , x]) => `<button type="button" data-vai="${t}"><time>${mm(t)}</time><span>${esc(x)}</span></button>`).join('')}</div></div>`
          : `<div class="texto" style="margin-top:28px">${corpo}</div>${faca}`}${a.mais ? `<div class="texto mais-a">${a.mais}</div>` : ''}${a.id === '6-1' ? convite('Faça junto com a aula') : ''}
        <div class="fim-a"><a class="prox" href="#${ir}" data-fiz="${a.id}">${px ? thumb(px) : figura('pv', c, { p: 1 })}<div>${px ? `Aula ${rot(px)}` : `${QTD} perguntas`}<h3>${px ? px.t : `Prova: ${c.t}`}</h3></div><span class="bt bt-forte"><span>${px ? 'Próxima aula' : 'Fazer a prova'}</span>${ic('seta')}</span></a><p class="miudo"><span></span> <button class="bt-texto" type="button" data-conclui="${a.id}"></button></p></div></div>
        <aside class="sala-l" aria-label="Aulas do curso"><header><a href="#curso-${c.id}">${c.t}</a><div class="barra"><i style="width:${nf(c) / c.aulas.length * 100}%"></i></div><small>${nf(c)} de ${c.aulas.length} aulas feitas</small></header><div>${c.aulas.map(x => `<a class="pi" href="#aula-${x.id}" ${x === a ? 'aria-current="page"' : ''}>${thumb(x, { p: 1 })}<span><b>${x.t}</b>${x.video ? `Vídeo, ${mm(seg(x))}` : `${x.min} min`}</span></a>`).join('')}<a class="pi" href="#prova-${c.id}">${figura('pv', c, { p: 1 })}<span><b>Prova e certificado</b>${QTD} perguntas</span></a></div></aside></div>${rodape()}</div>`;
    },
    prova: c => `<div class="pg estreita"><a class="migalha" href="#curso-${c.id}">${ic('esq')}${c.t}</a><header class="pv-h">${figura('pv', c, { p: 1 })}<h1>Prova do curso</h1></header><section class="pv" aria-live="polite"></section></div>`,
    certificado(c) {
      if (!passou(c)) return `<div class="pg estreita"><a class="migalha" href="#curso-${c.id}">${ic('esq')}${c.t}</a><header class="pv-h">${figura('ce', c, { p: 1 })}<h1>Falta a prova</h1></header><section class="pv"><p style="font-size:18px;max-width:52ch">O certificado de ${c.t} abre quando você acerta ${MIN} das ${QTD} perguntas. Leva uns 3 minutos, e dá para tentar de novo na hora.</p><div class="bts"><a class="bt bt-forte" href="#prova-${c.id}">${aberta(c) ? 'Continuar a prova' : 'Fazer a prova'}</a><a class="bt bt-calmo" href="#curso-${c.id}">Rever as aulas</a></div></section>${ensina(c, 'O que vai estar no certificado')}</div>`;
      const falta = c.aulas.filter(a => !feita(a)), ok = concluiu(c);
      return `<div class="pg"><a class="migalha" href="#curso-${c.id}">${ic('esq')}${c.t}</a><h1>Seu certificado</h1><p class="abre">${ok ? 'Você fez todas as aulas e passou na prova. O certificado diz que você concluiu o curso.' : `Você passou na prova, e o certificado diz “aprovado na prova”. ${falta.length === 1 ? 'Falta 1 aula' : `Faltam ${falta.length} aulas`} para ele dizer que você concluiu o curso.`}</p>${ok ? '' : `<p style="margin-top:6px"><a class="bt-texto" href="#aula-${falta[0].id}">Ir para a aula ${rot(falta[0])} ${ic('dir')}</a></p>`}<div class="ce"><div class="ce-i"><canvas class="ce-v" width="1600" height="1130" role="img" aria-label="Certificado do curso ${c.t}"></canvas></div><div><label class="campo" for="c-nome"><span>Seu nome, como deve sair no certificado</span><i class="caixa"><input id="c-nome" type="text" data-k="nome" maxlength="120" autocomplete="name" value="${esc(nomeCert())}" placeholder="${esc(A.nome || 'Seu nome completo')}"></i></label>${A.nome ? '<p class="miudo">Veio do seu perfil no painel. Se quiser o nome completo, é só mudar aqui.</p>' : ''}<div class="bts"><button class="bt bt-forte" type="button" data-baixa="${c.id}">${ic('baixar')}<span>Baixar</span></button><button class="bt bt-calmo" type="button" data-manda="${c.id}">${ic('manda')}<span>Compartilhar</span></button></div><p class="miudo">É um certificado de curso livre: mostra o que você estudou aqui, e não vale como diploma.</p></div></div>${c.id === 'chave' ? convite('Agora com a sua casa de verdade') : ''}${ensina(c, 'O que este certificado mostra')}</div>`;
    },
    ferramentas: () => `<div class="pg pg-t"><h1>Ferramentas</h1><p class="abre">Contas, montadores e mensagens das aulas, para abrir direto. ${guardaTxt()}</p>${GRUPOS.map(([g, l]) => `<section class="fcg"><h2>${g}</h2><div class="fcs">${ferramentas.filter(x => l.includes(x[0])).map(([k, id, t, d, i, f]) => `<a class="fc" href="#fer-${k}"><span class="thumb">${img(f || `aula/${id}.webp`, 800, 450)}</span><div><span class="ico">${ic(i)}</span><div><h3>${t}</h3><p>${d}</p></div></div></a>`).join('')}</div></section>`).join('')}${rodape()}</div>`,
    fer(f) { const a = aula(f[1]); return `<div class="pg estreita"><a class="migalha" href="#ferramentas">${ic('esq')}Ferramentas</a><h1 class="so-leitor">${f[2]}</h1><div data-fer="${f[0]}"></div><a class="prox" href="#aula-${a.id}">${thumb(a)}<div>Faz parte da aula<h3>${rot(a)} ${a.t}</h3></div>${ic('seta')}</a></div>`; },
    progresso() {
      const n = AULAS.filter(feita).length, p = cursos.filter(passou).length;
      return `<div class="pg pg-t"><h1>Seu progresso</h1><div class="nums"><div class="forte"><b>${n} de ${AULAS.length}</b>aulas feitas</div><div><b>${minutos(AULAS.filter(feita))} min</b>de conteúdo visto</div><div><b>${p} de ${cursos.length}</b>provas com certificado</div></div>
        <section class="sec" id="plano">${plano()}</section>
        <section class="sec" id="certs"><h2>Certificados</h2><div class="certs">${cursos.map(c => `<a href="#${passou(c) ? 'certificado' : 'prova'}-${c.id}" class="${passou(c) ? '' : 'nao'}">${figura('ce', c)}<span><b>${c.t}</b>${concluiu(c) ? 'Curso concluído' : passou(c) ? 'Aprovado na prova' : aberta(c) ? ondeProva(c) : E.provas[c.id] ? `Nota ${E.provas[c.id].nota} de ${QTD}. Tente de novo` : 'Falta fazer a prova'}</span></a>`).join('')}</div></section>
        <section class="sec"><p class="miudo">${NO_LINK ? 'O progresso fica guardado neste aparelho. Em outro celular ou computador, ele começa do zero.' : livre() ? 'O seu progresso fica guardado na sua conta do Chave, junto com o painel. Ele vai para a conta quando o painel abre neste aparelho e aparece nos outros aparelhos em que você entra.' : 'Na amostra, o progresso fica só neste aparelho.'}</p><button class="bt-texto" type="button" data-zera>Apagar o meu progresso</button></section></div>`;
    },
  };
  /* quem faz e quanto custa: só o que está confirmado. O período grátis do link vem de OFERTA */
  const PLANOS = [['1 casa', '49,90'], ['2 a 5 casas', '79,90'], ['6 a 10 casas', '109,90'], ['Mais de 10 casas', '119,90']];
  const tabela = () => `<table class="tab"><thead><tr><th>Quantas casas</th><th>Por mês</th></tr></thead><tbody>${PLANOS.map(([n, v]) => `<tr><td>${n}</td><td><b>R$&nbsp;${v}</b></td></tr>`).join('')}</tbody></table>`;
  PG['quanto-custa'] = () => `<div class="pg estreita custo"><h1>Quem faz e quanto custa</h1>${NO_LINK ? `<p class="abre">A Escola é grátis. O painel Chave, que é outra coisa, é pago.</p>
    <section class="sec"><h2>A Escola Chave</h2><p>Aulas, ferramentas, provas e certificados: tudo grátis, sem cadastro e sem cartão. Quem faz é a Chave, a mesma do painel, e as aulas servem também para quem não usa o painel.</p></section>
    <section class="sec"><h2>O painel Chave</h2><p>É o aplicativo que junta agenda, reservas, mensagens e dinheiro da sua casa. O preço depende de quantas casas você tem.</p>${tabela()}<p>${valeOferta() ? `<b>Os primeiros ${OFERTA.dias} dias são grátis.</b> Começando hoje, a primeira cobrança é em ${diaCobra()}, e dá para cancelar antes.` : 'O dia da primeira cobrança aparece na tela antes de você confirmar.'}</p><p><a class="bt-texto" href="${PAINEL}">Abrir o painel Chave ${ic('dir')}</a></p></section>` : `<p class="abre">A Escola vem de brinde com a assinatura do painel Chave, inclusive nos 15 dias grátis.</p>
    <section class="sec"><h2>A Escola Chave</h2><p>Aulas, ferramentas, provas e certificados. Quem faz é a Chave, a mesma do painel. Não tem cobrança à parte.</p></section>
    <section class="sec"><h2>O painel Chave</h2><p>É o aplicativo que junta agenda, reservas, mensagens e dinheiro da sua casa. O preço depende de quantas casas você tem.</p>${tabela()}<p>Os primeiros 15 dias são grátis. A mensalidade começa depois deles, e dá para cancelar antes.</p><p><a class="bt-texto" href="${PAINEL}">Voltar ao painel ${ic('dir')}</a></p></section>`}
    <section class="sec"><h2>Precisa de ajuda?</h2><p>Nas aulas, toque em Buscar e escreva a dúvida do seu jeito. No painel, a Assistente responde perguntas sobre a sua casa e escreve mensagens para o hóspede.</p><p><a class="bt-texto" href="#aula-6-6">Ver como a Assistente funciona ${ic('dir')}</a></p></section>
    <section class="sec"><h2>O que acontece com os seus dados</h2><p>${NO_LINK ? 'O que você preenche aqui, as fotos dos testes e as notas ficam guardados só neste aparelho. Nada disso é enviado para nós. Em outro celular, a Escola começa do zero. Se você limpar os dados do navegador, tudo some.' : livre() ? 'As aulas feitas, as notas e o que você preenche nas ferramentas ficam na sua conta do Chave, junto com o painel, e aparecem nos seus outros aparelhos. As fotos dos testes ficam só neste aparelho e nunca são enviadas.' : 'Na amostra, o que você preenche fica só neste aparelho.'}</p></section>${rodape()}</div>`;
  function fer1([k, , t, d, i]) { return `<a href="#fer-${k}"><span class="ico">${ic(i)}</span><span><b>${t}</b>${d}</span></a>`; }

  /* ---------- ferramentas dentro das páginas ---------- */
  const PONTOS = [[12, 24, 14, 16, 'Toalha'], [50, 27, 15, 16, 'Toalha'], [54, 36, 35, 23, 'Toalha'], [21, 35, 11, 21, 'Produtos'], [0, 40, 7, 18, 'Balde'], [5, 78, 25, 22, 'Fio'], [68, 83, 32, 17, 'Caixa']];
  const reduz = (im, M, q) => { const k = Math.min(1, M / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  const claridade = im => { const c = document.createElement('canvas'); c.width = 48; c.height = 36; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 48, 36); const d = g.getImageData(0, 0, 48, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; return Math.round(s / (d.length / 4)); };
  const foto = async (k, arq) => { if (!arq) return; const url = URL.createObjectURL(arq), im = new Image(); try { im.src = url; await im.decode(); F[k] = reduz(im, k === 'capa' ? 1100 : 720, .8); if (k === 'capa') E.laudo = { w: im.naturalWidth, h: im.naturalHeight, luz: claridade(im) }; guarda(); poeFotos(); aviso('Foto colocada'); } catch (e) { aviso('Esse arquivo não abriu como foto. Tente outra.', 'alerta'); } finally { URL.revokeObjectURL(url); } };
  let montadas = []; const exemplos = new Set();
  /* "Abrir no painel": a ferramenta da aula e a tela do painel onde aquilo vira rotina (o painel entende #aba/parte) */
  const EPOCAS = ['ajustes/epocas', 'Preços por época'], MSGS = ['ajustes/mensagens', 'Mensagens prontas'], CASA = ['ajustes/imoveis', 'Ajustes, Imóveis'];
  const NO_PAINEL = { casa: CASA, lucro: ['dinheiro', 'Dinheiro'], minimo: EPOCAS, parecidas: EPOCAS, epocas: EPOCAS, taxa: ['ajustes/taxas', 'Taxas das plataformas'], regras: CASA, mensagens: MSGS, dificil: MSGS, primeira: MSGS, sinal: ['reservas', 'Reservas'], dupla: ['calendario', 'Agenda'], pacote: EPOCAS, grupo: ['reservas', 'Reservas'], faxina: ['tarefas', 'Tarefas'], contador: ['financeiro', 'Dinheiro'], prestacao: ['financeiro', 'Dinheiro'],
    'telas:6-1': CASA, 'telas:6-2': CASA, 'telas:6-3': EPOCAS, 'telas:6-4': ['reservas', 'Reservas'], 'telas:6-5': MSGS, 'telas:6-6': ['assistente', 'Assistente'],
    ...Object.fromEntries([['inicio', 'Início'], ['calendario', 'Agenda'], ['reservas', 'Reservas'], ['reservas', 'Reservas'], ['assistente', 'Assistente'], ['assistente', 'Assistente'], ['inicio', 'Início'], ['calendario', 'Agenda'], ['tarefas', 'Tarefas'], CASA, ['financeiro', 'Dinheiro'], ['financeiro', 'Dinheiro'], CASA, ['reservas', 'Reservas'], ['ajustes', 'Ajustes']].map((d, i) => [`sim:9-${i + 1}`, d])) };
  const noPainel = k => { const d = NO_PAINEL[k] || NO_PAINEL[k.split(':')[0]]; return d && !NO_LINK && A.modo !== 'fechado' ? `<p class="no-painel"><a class="bt bt-mini bt-painel" href="${PAINEL}#${d[0]}">${ic('seta')}<span>Abrir no painel: ${d[1]}</span></a></p>` : ''; };
  /* cada ferramenta trabalha com o que é da pessoa ou, no modo de exemplo, com uma cópia que não é guardada */
  const liga = m => { const [n, arg] = m.el.dataset.fer.split(':'); m.n = n; m.E = exemplos.has(n) && DADOS.EXEMPLO[n] ? DADOS.comExemplo(E, n) : E; m.api = { guarda: m.E.ex ? () => {} : guarda, F, foto, tira: k => { delete F[k]; if (k === 'capa') E.laudo = null; poeFotos(); guarda(); }, pontos: PONTOS, remonta: () => remonta(m) }; m.f = PECAS[n](m.el, m.E, m.api, arg) || (() => {}); m.f(); };
  const montaFer = el => { const m = { el }; montadas.push(m); liga(m); const l = noPainel(m.el.dataset.fer); if (l) m.el.insertAdjacentHTML('afterend', l); };
  const remonta = m => { const x = m.el.cloneNode(false); m.el.replaceWith(x); m.el = x; liga(m); };
  const refaz = () => montadas.forEach(m => m.f()), dona = x => montadas.find(m => m.el.contains(x));
  const rumo = (k, v, X = E) => { const p = k.split('.'), u = p.pop(), o = p.reduce((x, q) => x[q], X); if (v === undefined) return o[u]; o[u] = v; if (k === 'casa.perto') X.casa.liga = ''; /* lugar novo, ligação nova */ if (X === E && E.conferir[k]) { delete E.conferir[k]; if (!Object.keys(E.conferir).length) E.conferir = {}; } };
  const exemplo = (m, sim, foco) => { exemplos[sim ? 'add' : 'delete'](m.n); remonta(m); if (foco) { const c = $(`#${foco}`, m.el); if (c) { c.focus({ preventScroll: true }); return; } } $(`[data-exemplo="${sim ? 0 : 1}"]`, m.el)?.focus({ preventScroll: true }); };

  /* ---------- certificado ---------- */
  const imagem = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
  const LATAO = '#9A7420', LATAO_TEXTO = '#80601A', OURO_TINTA = '#1A1508', MO = '"JetBrains Mono", ui-monospace, monospace';
  async function certificado(cv, c, nome, pv, fim) { // fim: a data em que concluiu o curso. Vazio = passou só na prova
    const vez = cv.vez = (cv.vez || 0) + 1, g = cv.getContext('2d'), k = cv.width / 1600, [ob] = await Promise.all([imagem(`capas/${c.id}.webp`), document.fonts.load('600 60px Sora'), document.fonts.load('600 30px "Inter Tight"'), document.fonts.load('400 30px "Inter Tight"'), document.fonts.load('600 20px "JetBrains Mono"')]).catch(() => [null]); if (cv.vez !== vez) return;
    const papel = '#FBF5E7', preto = '#171614', cinza = '#5E5747'; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = papel; g.fillRect(0, 0, 1600, 1130); g.strokeStyle = LATAO; g.lineWidth = 5; g.strokeRect(46, 46, 1508, 1038); g.lineWidth = 1.5; g.strokeRect(60, 60, 1480, 1010);
    if (ob) { g.save(); g.beginPath(); g.roundRect ? g.roundRect(1106, 112, 376, 470, 30) : g.rect(1106, 112, 376, 470); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(ob, 0, 0, ob.width, ob.width * 470 / 376, 1106, 112, 376, 470); g.restore(); }
    /* o selo de metal, no canto da foto (guia da marca, 6.4): miolo de metal, a casa no meio e o texto em volta */
    const metal = (x0, y0, x1, y1) => { const m = g.createLinearGradient(x0, y0, x1, y1); [[0, '#FCEBB4'], [.38, '#F5C96B'], [.7, '#E3B252'], [1, '#C99A3C']].forEach(([o, c]) => m.addColorStop(o, c)); return m; };
    const mx = 1112, my = 548, r = 78; g.save(); g.shadowColor = 'rgba(60,40,10,.28)'; g.shadowBlur = 0; g.shadowOffsetY = 4; g.fillStyle = papel; g.beginPath(); g.arc(mx, my, r + 8, 0, 7); g.fill(); g.restore();
    g.fillStyle = metal(mx - r, my - r, mx + r, my + r); g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(26,21,8,.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(mx, my, r - 26, 0, 7); g.stroke();
    { const roda = fim ? 'ESCOLA CHAVE · CURSO CONCLUÍDO · ' : 'ESCOLA CHAVE · APROVADO NA PROVA · '; g.save(); g.translate(mx, my); g.fillStyle = OURO_TINTA; g.font = `600 13px ${MO}`; g.textAlign = 'center'; if ('letterSpacing' in g) g.letterSpacing = '0px'; const passo = Math.PI * 2 / roda.length; [...roda].forEach((ch, i) => { g.save(); g.rotate(-Math.PI / 2 + i * passo + passo / 2 + Math.PI / 2); g.fillText(ch, 0, -(r - 17)); g.restore(); }); g.restore(); g.textAlign = 'left'; }
    { const casaS = new Path2D('M96 232 256 96l160 136v168a26 26 0 0 1-26 26H122a26 26 0 0 1-26-26Z'), furo = new Path2D('M296 232a40 40 0 1 1-80 0a40 40 0 1 1 80 0'), haste = new Path2D('M256 272v120M256 332h40M256 384h32'); g.save(); g.translate(mx - 33, my - 36); g.scale(.13, .13); g.fillStyle = OURO_TINTA; g.strokeStyle = OURO_TINTA; g.lineWidth = 26; g.lineJoin = 'round'; g.fill(casaS); g.stroke(casaS); g.strokeStyle = '#F5C96B'; g.lineWidth = 28; g.lineCap = 'round'; g.stroke(furo); g.stroke(haste); g.restore(); }
    const ouro = g.createLinearGradient(96, 96, 416, 426); ouro.addColorStop(0, '#F3D58B'); ouro.addColorStop(.5, '#DDB15A'); ouro.addColorStop(1, '#A97F2B');
    const casa = new Path2D('M96 232 256 96l160 136v168a26 26 0 0 1-26 26H122a26 26 0 0 1-26-26Z'), chave = new Path2D('M256 272v120M256 332h40M256 384h32'), fura = new Path2D('M296 232a40 40 0 1 1-80 0a40 40 0 1 1 80 0'); g.save(); g.translate(102, 88); g.scale(.16, .16); g.fillStyle = ouro; g.strokeStyle = ouro; g.lineWidth = 26; g.lineCap = 'round'; g.fill(casa); g.stroke(casa); g.strokeStyle = '#14130F'; g.lineWidth = 28; g.stroke(fura); g.stroke(chave); g.restore();
    const T = (s, x, y, f, cor, esp = 0) => { g.font = f; g.fillStyle = cor; if ('letterSpacing' in g) g.letterSpacing = `${esp}px`; g.fillText(s, x, y); }, SE = 'Sora, "Inter Tight", Arial, sans-serif', SA = '"Inter Tight", Arial, sans-serif';
    const rotulo = (s, x, y) => T(s.toUpperCase(), x, y, `600 19px ${MO}`, LATAO_TEXTO, 2.6); // rótulo do guia: mono, caixa alta, espaçado
    const quebra = (s, f, w) => { const l = parte(s, f, w); let u = w; while (l.length === 2 && u > w * .5 && parte(s, f, u - 20).length === 2) u -= 20; return parte(s, f, u); };
    const parte = (s, f, w) => { g.font = f; if ('letterSpacing' in g) g.letterSpacing = '0px'; const l = ['']; for (const p of s.split(' ')) { const t = l[l.length - 1] ? `${l[l.length - 1]} ${p}` : p; if (g.measureText(t).width > w && l[l.length - 1]) l.push(p); else l[l.length - 1] = t; } return l; };
    T('Escola Chave', 194, 140, `600 32px ${SE}`, preto, -1); T('Certificado', 113, 288, `600 104px ${SE}`, preto, -6); rotulo('Entregue a', 120, 350);
    /* o nome nunca é cortado: uma linha grande, ou duas ou três menores. Palavra maior que a linha é partida */
    const n = (nome || '').trim().replace(/\s+/g, ' ') || 'Seu nome aqui', cor = (nome || '').trim() ? preto : '#A1967F', mede = (x, z) => { g.font = `600 ${z}px ${SE}`; if ('letterSpacing' in g) g.letterSpacing = '-1px'; return g.measureText(x).width; };
    const linhasDe = (z, w) => { const l = ['']; n.split(' ').forEach(p => { while (mede(p, z) > w) { let k = p.length - 1; while (k > 1 && mede(p.slice(0, k), z) > w) k--; if (l[l.length - 1]) l.push(''); l[l.length - 1] = p.slice(0, k); l.push(''); p = p.slice(k); } const j = l[l.length - 1] ? `${l[l.length - 1]} ${p}` : p; if (mede(j, z) > w) l.push(p); else l[l.length - 1] = j; }); return l; };
    let ls = [n], z = 60; for (const [q, de, ate] of [[1, 60, 42], [2, 40, 28], [3, 30, 16]]) { for (z = de; z >= ate; z -= 2) { ls = linhasDe(z, 850); if (ls.length <= q) break; } if (ls.length <= q) break; }
    if (ls.length > 1) { let w = 850; while (w > 400 && linhasDe(z, w - 20).length === ls.length) w -= 20; ls = linhasDe(z, w); }
    ls.forEach((x, i) => T(x, 118, ls.length > 2 ? 380 + i * 33 : ls.length > 1 ? 396 + i * 44 : 424, `600 ${z}px ${SE}`, cor, -1)); g.fillStyle = 'rgba(23,22,20,.22)'; g.fillRect(120, 460, 850, 2);
    rotulo(fim ? 'que concluiu o curso' : 'com o resultado: aprovado na prova do curso', 120, 510); T(c.t, 118, 570, `600 52px ${SE}`, preto, -2); quebra(c.d, `400 26px ${SA}`, 850).slice(0, 2).forEach((x, i) => T(x, 120, 614 + i * 34, `400 26px ${SA}`, cinza));
    /* o que o curso ensina: uma linha por aula, em duas colunas */
    g.fillStyle = 'rgba(23,22,20,.13)'; g.fillRect(120, 694, 1362, 2); rotulo('O que este curso ensina', 120, 746); const tres = c.aulas.length > 10, met = Math.ceil(c.aulas.length / (tres ? 3 : 2)), alt = tres ? 43 : met > 2 ? 75 : 92, topo = tres ? 796 : met > 2 ? 800 : 812; // curso comprido: três colunas, uma linha por aula
    if (tres) c.aulas.forEach((a, i) => { const x = 120 + Math.floor(i / met) * 462, y = topo + (i % met) * alt; g.fillStyle = LATAO; g.beginPath(); g.arc(x + 15, y - 8, 15, 0, 7); g.fill(); g.textAlign = 'center'; T(String(i + 1), x + 15, y - 1.500, `600 17px ${SA}`, papel); g.textAlign = 'left'; T(a.ap || a.t, x + 42, y, `500 22px ${SA}`, preto); });
    else c.aulas.forEach((a, i) => { const x = i < met ? 120 : 826, y = topo + (i % met) * alt; g.fillStyle = LATAO; g.beginPath(); g.arc(x + 18, y - 9, 18, 0, 7); g.fill(); g.textAlign = 'center'; T(String(i + 1), x + 18, y - 1, `600 21px ${SA}`, papel); g.textAlign = 'left'; quebra(a.ap || a.t, `500 25px ${SA}`, 590).slice(0, 2).forEach((l, j) => T(l, x + 54, y + j * 31, `500 25px ${SA}`, preto)); });
    const d = U.dia(fim) || U.dia(pv && pv.em) || new Date(); T(d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), 120, 1034, `600 25px ${SA}`, preto); g.textAlign = 'center'; T(`${fim ? `${c.aulas.length} aulas, ${minutos(c.aulas)} minutos, ` : ''}nota ${pv ? pv.nota : QTD} de ${QTD} na prova`, 801, 1034, `400 25px ${SA}`, cinza); g.textAlign = 'left';
    /* a etiqueta de metal (guia da marca, 6.2): o chaveiro de hotel, com o furo à esquerda */
    { const ex = 1262, ey = 990, ew = 220, eh = 64; g.save(); g.fillStyle = metal(ex, ey, ex + ew, ey + eh); g.beginPath(); g.roundRect ? g.roundRect(ex, ey, ew, eh, 12) : g.rect(ex, ey, ew, eh); g.fill(); g.fillStyle = papel; g.beginPath(); g.arc(ex + 22, ey + eh / 2, 7, 0, 7); g.fill(); g.restore();
      T('ESCOLA CHAVE', ex + 42, ey + 25, `600 13px ${MO}`, OURO_TINTA, 2); T('Curso livre', ex + 42, ey + 51, `500 22px ${SE}`, OURO_TINTA, -.5); }
  }

  /* ---------- prova: cada resposta fica salva, e refazer troca as perguntas e a ordem ---------- */
  /* E.tent[curso] = { q: as 5 sorteadas, o: a ordem das respostas de cada uma, r: o que a pessoa marcou, fim: a data do resultado } */
  let PV = null;
  const baralha = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, ponto = s => (/[.!?…”]$/.test(s) ? s : `${s}.`);
  const inteira = (c, p) => !!p && [p.q, p.o, p.r].every(Array.isArray) && p.q.length === QTD && p.q.every(i => c.prova[i]) && p.o.length === QTD && p.o.every(x => /^(012|021|102|120|201|210)$/.test(x)) && p.r.length <= QTD && p.r.every(x => x === 0 || x === 1 || x === 2);
  const novaProva = c => {
    const v = E.vistas[c.id] || {}, ant = inteira(c, E.tent[c.id]) ? E.tent[c.id] : null, livre = baralha(c.prova.map((_, i) => i)), q = [];
    /* primeiro as que a pessoa ainda não viu; entre elas, uma de cada aula */
    while (q.length < QTD) { const rep = i => q.filter(k => c.prova[k][4] === c.prova[i][4]).length; livre.sort((a, b) => (v[a] || 0) - (v[b] || 0) || rep(a) - rep(b)); q.push(livre.shift()); }
    baralha(q); if (ant && ant.q[0] === q[0]) q.push(q.shift());
    /* pergunta repetida volta com a resposta certa em outro lugar */
    const o = q.map(i => { const k = ant ? ant.q.indexOf(i) : -1, onde = x => x.indexOf(c.prova[i][2]); let x; do x = baralha([0, 1, 2]).join(''); while (k >= 0 && onde(x) === onde(ant.o[k])); return x; });
    E.tent[c.id] = { q, o, r: [] }; return E.tent[c.id];
  };
  const certas = (c, p) => p.r.filter((x, k) => x === c.prova[p.q[k]][2]).length;
  const fechaProva = () => { const { c, p } = PV, n = certas(c, p), v = E.provas[c.id]; if (p.fim) return; p.fim = hoje(); if (!v || n > v.nota) E.provas[c.id] = { nota: n, em: hoje() }; if (E.naProva === c.id) E.naProva = ''; confere(c); grava(); pintaLado(); };
  /* quem fechou a página volta na primeira pergunta sem resposta */
  const abreProva = c => { let p = E.tent[c.id]; if (p && !inteira(c, p)) { delete E.tent[c.id]; p = null; } if (!p && !passou(c)) p = novaProva(c); PV = { c, p, i: p ? p.r.length : 0, volta: !!p && !p.fim && p.r.length > 0 && p.r.length < QTD }; if (p && !p.fim && p.r.length === QTD) fechaProva(); pintaProva(); };
  /* uma mensagem para cada nota */
  const RECADO = [
    c => ['Nenhuma certa desta vez', `As ${c.aulas.length} aulas deste curso levam uns ${minutos(c.aulas)} minutos. Comece por elas e volte aqui depois.`],
    () => ['Só uma certa', 'As aulas explicam cada uma destas respostas. Veja com calma antes de tentar de novo.'],
    () => ['Duas certas', `Para passar são ${MIN}. Reveja as aulas das três que escaparam e tente de novo.`],
    () => ['Faltou uma', `Foram 3 certas, e com ${MIN} você passa. Olhe as duas que escaparam e tente de novo.`],
    () => ['Você passou', 'Só uma escapou. Veja qual foi, aqui embaixo.'],
    () => ['Acertou todas', 'Você passou com a nota cheia.'],
  ];
  const pintaProva = () => {
    const { c, p, i } = PV, box = $('.pv'); if (!box) return; const cert = t => `<a class="bt bt-forte" href="#certificado-${c.id}">${ic('selo')}<span>${t}</span></a>`;
    if (!p) { const n = E.provas[c.id].nota; box.innerHTML = `<div class="pv-r"><p class="nota-g">${n}<small> de ${QTD}</small></p><h2>Você já passou nesta prova</h2><p>O certificado está guardado. Se fizer de novo, vale a sua melhor nota.</p><div class="bts">${cert('Ver o certificado')}<button class="bt bt-calmo" type="button" data-denovo>Fazer de novo</button></div></div>`; return; }
    const Q = p.q.map(k => c.prova[k]), falta = c.aulas.length - nf(c);
    if (!p.fim) { const [q, ops, certa, porque] = Q[i], x = p.r[i];
      box.innerHTML = `<div class="pv-c"><p>Pergunta ${i + 1} de ${QTD}</p><div class="pv-n" aria-hidden="true">${Q.map((_, k) => `<i class="${k === i && x == null ? 'a' : p.r[k] == null ? '' : p.r[k] === Q[k][2] ? 'c' : 'e'}"></i>`).join('')}</div></div>${PV.volta && x == null ? '<p class="miudo">Você parou aqui. As respostas anteriores estão guardadas.</p>' : !i && x == null && falta ? `<p class="miudo">Você ainda tem ${plural(falta, 'aula', 'aulas')} por ver neste curso. Dá para tentar mesmo assim.</p>` : ''}<h2>${q}</h2><div class="pv-o">${[...p.o[i]].map((o, k) => `<button type="button" data-resp="${o}" ${x == null ? '' : 'disabled'} class="${x == null ? '' : +o === certa ? 'certa' : +o === x ? 'errada' : ''}"><b>${'ABC'[k]}</b><span>${ops[o]}</span></button>`).join('')}</div>${x == null ? '' : `<div class="pv-r"><p><b>${x === certa ? 'Certo.' : 'Não foi dessa vez.'}</b> ${porque}</p><button class="bt bt-forte" type="button" data-passa><span>${i + 1 < QTD ? 'Próxima pergunta' : 'Ver o resultado'}</span>${ic('seta')}</button></div>`}`; return; }
    const n = certas(c, p), ok = n >= MIN, ja = !ok && passou(c), er = Q.map((q, k) => [q, p.r[k]]).filter(([q, x]) => q[2] !== x), [tt, tx] = RECADO[n](c), rev = [...new Set(er.map(([q]) => q[4]))].sort().map(aula), denovo = f => `<button class="bt ${f ? 'bt-forte' : 'bt-calmo'}" type="button" data-denovo>${ok ? 'Fazer de novo' : 'Tentar de novo'}</button>`, rever = f => `<a class="bt ${f ? 'bt-forte' : 'bt-calmo'}" href="#aula-${rev[0].id}">Rever a aula ${rot(rev[0])}</a>`;
    box.innerHTML = `<div class="pv-r"><p class="nota-g">${n}<small> de ${QTD}</small></p><h2>${tt}</h2><p>${tx}</p>${ok ? `<p>${concluiu(c) ? 'O certificado está pronto. É só pôr o seu nome.' : `O certificado já sai como “aprovado na prova”. Com ${falta === 1 ? 'a aula que falta' : `as ${falta} aulas que faltam`}, ele passa a dizer que você concluiu o curso.`}</p>` : ja ? `<p>O seu certificado continua valendo, com a sua melhor nota: ${E.provas[c.id].nota} de ${QTD}.</p>` : ''}<div class="bts">${ok ? cert('Pegar o certificado') + denovo() : n === 3 ? denovo(1) + rever() : rever(1) + denovo()}</div><p class="miudo">A cada vez, mudam as perguntas e a ordem das respostas.</p>${er.length ? `<ul class="rev">${er.map(([q, x]) => `<li class="e">${ic('alerta')}<div><b>${q[0]}</b><br>Você marcou: ${ponto(q[1][x])}<br><b>Certa:</b> ${ponto(q[1][q[2]])} ${q[3]} <a href="#aula-${q[4]}">Rever a aula ${q[4].replace('-', '.')}</a></div></li>`).join('')}</ul>` : ''}</div>${ok && c.id === 'chave' ? convite('Agora com a sua casa de verdade') : ''}`;
  };

  /* ---------- a casa da capa ---------- */
  let casa = null, giro = 0, T = null, TC = null;
  const hora = v => { $$('[data-hora]').forEach((b, k) => b.setAttribute('aria-pressed', k === v)); if (casa) casa.hora(v); $$('.hero-f img').forEach(i => { const on = +i.dataset.h === v; if (on && i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } if (!casa) i.classList.toggle('on', on); }); };
  /* A casa viva (WebGL) baixa mais três imagens: só depois que a página terminou de carregar, e nunca com economia de
     dados ou rede lenta. Sem ela, as fotos trocam sozinhas e cada uma só baixa na hora de aparecer. */
  const lenta = () => { const c = navigator.connection; return !!c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '')); };
  const depois = f => { const vai = () => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 3000 }) : setTimeout(f, 800)); if (document.readyState === 'complete') vai(); else addEventListener('load', vai, { once: true }); };
  /* enquanto a entrada (entrada.js) está na tela, a casa da capa fica de noite e parada, no mesmo ponto em que o filme termina */
  const entrando = () => { const c = document.documentElement.classList; return c.contains('entrando') && !c.contains('curta'); };
  addEventListener('entrada:perto', () => { if (casa) casa.espera = false; }); addEventListener('entrou', () => { if (casa) casa.quieta = casa.espera = false; });
  const ligaCasa = () => { const cv = $('.hero-f canvas'); if (!cv) return; let v = entrando() ? 2 : 1; if (v === 2) hora(2);
    if (!CALMO) { const roda = () => { clearInterval(giro); giro = setInterval(() => { if (document.hidden || entrando() || scrollY > innerHeight * .7) return; v = (v + 1) % 3; hora(v); }, 7000); }; roda(); if (entrando()) addEventListener('entrou', () => { if (cv.isConnected) roda(); }, { once: true }); }
    if (CALMO || lenta()) return;
    depois(() => { if (!cv.isConnected || casa) return; try { const nova = new Viva(cv, { fotos: ['dia', 'tarde', 'noite'].map(ACESSO.hero), mapa: ACESSO.hero('mapa'), zmin: 4.2618, f: .6111 }); nova.foco = .64; nova.alvo = nova.luz = v; if (entrando()) { nova.quieta = true; nova.calma = 0; } nova.liga().then(() => { if (!cv.isConnected) return nova.desliga(); casa = nova; if (entrando()) setTimeout(() => { if (entrando()) nova.espera = true; }, 500); casa.hora(v); $('.hero-f').classList.add('viva'); }).catch(() => {}); } catch (e) { /* sem WebGL, ficam as fotos */ } }); };
  const solta = () => { clearInterval(giro); if (casa) { casa.desliga(); casa = null; } if (T) { T.para(); T = null; } montadas = []; };

  /* ---------- troca de página ---------- */
  const lugar = new Map(); let atual = '', clicou = false;
  const abre = () => {
    let r = location.hash.slice(1) || 'inicio', h, depois = () => {}; const [, tipo, id] = /^(curso|aula|prova|certificado|fer)-(.+)$/.exec(r) || [];
    if (atual) lugar.set(atual, scrollY); $$('dialog[open]').forEach(d => d.close()); solta();
    const c = curso(id), a = tipo === 'aula' && aula(id), f = tipo === 'fer' && ferramentas.find(x => x[0] === id);
    if (A.modo === 'fechado') { r = 'brinde'; h = PG.brinde(); }
    else if (a && !pode(a)) h = PG.trancada(a);
    else if ((tipo === 'prova' || tipo === 'certificado') && c && !livre()) h = PG.provaTrancada(c);
    else if (f && !podeFer(f)) h = PG.trancada(aula(f[1]));
    else if (a) { h = PG.aula(a); depois = () => abreAula(a); } else if (tipo === 'curso' && c) h = PG.curso(c); else if (tipo === 'prova' && c) { h = PG.prova(c); depois = () => abreProva(c); } else if (tipo === 'certificado' && c) { h = PG.certificado(c); depois = () => abreCert(c); } else if (f) h = PG.fer(f); else if (['cursos', 'ferramentas', 'progresso', 'quanto-custa'].includes(r)) h = PG[r](); else { r = 'inicio'; h = PG.inicio(); depois = () => { ligaCasa(); const cv = $('.mostra .cert'); if (cv) certificado(cv, cursos[0], '', null, hoje()); const fi = $('.fila'); if (fi) { fi.addEventListener('scroll', setas, { passive: true }); setas(); } }; }
    const troca = atual && atual !== r; atual = r; main.innerHTML = faixa() + h; document.title = titulo(r, { a, c, f, tipo }); document.body.classList.toggle('casa', r === 'inicio' || r === 'brinde'); document.body.classList.toggle('com-faixa', A.modo === 'amostra'); pintaMenu(r); $$('[data-fer]').forEach(montaFer); depois();
    scrollTo(0, !clicou && lugar.get(r) || 0); clicou = false; if (troca) main.focus({ preventScroll: true }); rolou();
  };
  /* o nome da aba muda com a página: o leitor de tela anuncia e o histórico do navegador fica legível */
  const titulo = (r, { a, c, f, tipo }) => `${a ? `Aula ${rot(a)} ${a.t}` : f ? f[2] : tipo === 'prova' && c ? `Prova: ${c.t}` : tipo === 'certificado' && c ? `Certificado: ${c.t}` : tipo === 'curso' && c ? c.t : { cursos: 'Todos os cursos', ferramentas: 'Ferramentas', progresso: 'Seu progresso', 'quanto-custa': 'Quem faz e quanto custa', brinde: 'Curso de brinde do Chave' }[r] || 'Início'} · Escola Chave`;
  const rolou = () => document.body.classList.toggle('rolou', scrollY > 30); addEventListener('scroll', rolou, { passive: true });
  const setas = () => { const f = $('.fila'); if (!f) return; const [a, b] = $$('[data-fila]'); if (!a) return; a.disabled = f.scrollLeft < 8; b.disabled = f.scrollLeft > f.scrollWidth - f.clientWidth - 8; }, rolaFila = d => { const f = $('.fila'); f.scrollBy({ left: d * Math.max(280, f.clientWidth * .7), behavior: CALMO ? 'auto' : 'smooth' }); };
  const pintaConclui = a => { const b = $(`[data-conclui="${a.id}"]`); if (b) { b.textContent = feita(a) ? 'Desmarcar' : 'Só marcar como feita'; b.previousElementSibling.textContent = feita(a) ? 'Esta aula está marcada como feita.' : 'Ao tocar no botão, esta aula fica marcada como feita.'; } const l = $('.sala-l'), t = l && $(`[href="#aula-${a.id}"] .thumb`, l); if (t) { const c = a.c; $('header .barra i', l).style.width = `${nf(c) / c.aulas.length * 100}%`; $('header small', l).textContent = `${nf(c)} de ${c.aulas.length} aulas feitas`; const k = $('.ok', t); if (feita(a) && !k) t.insertAdjacentHTML('beforeend', `<span class="ok">${ic('certo')}</span>`); else if (!feita(a) && k) k.remove(); } pintaLado(); };
  /* a rolagem só vale depois que a tela cheia fechou: antes disso o navegador cancela */
  const semTelaCheia = f => { if (!(document.fullscreenElement || document.webkitFullscreenElement)) return f(); let foi = false; const g = () => { if (!foi) { foi = true; setTimeout(f, 80); } }; ['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, g, { once: true })); setTimeout(g, 700); };
  const conclui = (a, sim, calado) => { if (sim === feita(a)) return; if (sim) E.feitas[a.id] = hoje(); else { delete E.feitas[a.id]; delete E.fim[a.c.id]; } confere(a.c); guarda(); pintaConclui(a); if (!calado) aviso(sim ? (nf(a.c) === a.c.aulas.length && !passou(a.c) ? `Você terminou as aulas de ${a.c.t}. Falta a prova.` : 'Aula feita') : 'Aula desmarcada'); };
  /* a pessoa tocou em Próxima aula: a que ela terminou fica feita, e dá para voltar atrás */
  const passaAula = a => { if (feita(a)) return; conclui(a, true, true); aviso(`Aula ${rot(a)} marcada como feita`, 'certo', ['Desfazer', () => { conclui(a, false, true); aviso(`A aula ${rot(a)} voltou para a lista do que falta`); }]); };
  const pintaTarefas = a => { const n = a.faca.filter((x, i) => E.tarefas[`${a.id}.${i}`]).length, b = $('.faca .trilho i'); if (b) b.style.width = `${n / a.faca.length * 100}%`; };
  const abaVai = (k, foca) => { $$('[data-aba]').forEach(b => { const on = b.dataset.aba === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && foca) b.focus({ preventScroll: true }); $(`#pa-${b.dataset.aba}`).hidden = !on; }); };
  function abreAula(a) {
    E.ultimo = a.id; if (E.naProva && E.naProva !== a.c.id) E.naProva = ''; guarda(); pintaConclui(a); pintaTarefas(a); const cx = $('.tela-pl'); if (!cx) return; const px = a.c.aulas[a.i];
    T = Tocador(cx, a.id, { E, guarda, poster: `midia/${a.id}.webp`, src: ACESSO.video(a.id), aoFim: () => conclui(a, true, true), fim: () => `<div><span class="pl-tag feito">${ic('certo')}${nf(a.c) === a.c.aulas.length ? 'Você terminou as aulas deste curso' : 'Aula feita'}</span><h3>Agora é a vez da sua casa</h3><div class="bts"><button class="bt bt-forte" type="button" data-faca>${ic('fer')}<span>Fazer agora</span></button><a class="bt bt-vidro" href="#${px ? `aula-${px.id}` : `prova-${a.c.id}`}">${px ? 'Próxima aula' : 'Fazer a prova'}</a></div><button class="bt-texto" type="button" data-dnv>Ver de novo</button></div>` });
    const fs = $$('.fala button'); let u = -1; cx.addEventListener('tempo', e => { let k = -1; fs.forEach((b, i) => { if (e.detail >= +b.dataset.vai - .1) k = i; }); if (k !== u) { fs[u]?.classList.remove('on'); fs[k]?.classList.add('on'); u = k; } });
  }
  /* a imagem do certificado, no tamanho de imprimir */
  const png = async c => { const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1130; await certificado(cv, c, nomeCert(), E.provas[c.id], E.fim[c.id]); return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('sem imagem'))), 'image/png')); };
  const comNome = () => { if (nomeCert()) return true; const i = $('#c-nome'); aviso('Escreva o seu nome antes.', 'alerta'); i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center', behavior: CALMO ? 'auto' : 'smooth' }); return false; };
  const folha = h => { $('#folha-c').innerHTML = h; $('#folha').showModal(); };
  const imgCert = c => `<img src="${$('.ce-i img')?.src || ''}" alt="Certificado do curso ${c.t}" width="1600" height="1130">`;
  /* onde a página não pode salvar sozinha, o próprio aparelho salva a imagem */
  const comoGuarda = c => { const n = navigator, ios = /iP(hone|ad|od)/.test(n.userAgent) || (/Mac/.test(n.userAgent) && n.maxTouchPoints > 1), cel = ios || /Android/.test(n.userAgent); folha(`<h2 id="folha-t">Baixar o certificado</h2><ol class="lista-n">${(cel ? ['Segure o dedo na imagem por um segundo.', ios ? 'Toque em “Salvar em Fotos”.' : 'Toque em “Fazer download da imagem”.'] : ['Clique na imagem com o botão direito.', 'Escolha “Salvar imagem como”.']).map(x => `<li>${x}</li>`).join('')}</ol>${imgCert(c)}<p class="miudo">Se o menu não aparecer, tire um print desta tela.</p>`); };
  const baixaCert = async c => { if (!comNome()) return; try { if (!await ACESSO.baixar(`certificado-escola-chave-${c.id}.png`, () => png(c))) return comoGuarda(c); aviso('Certificado baixado'); } catch (e) { comoGuarda(c); } };
  const recado = c => `${concluiu(c) ? 'Concluí o curso' : 'Passei na prova do curso'} ${c.t}, da Escola Chave, com nota ${E.provas[c.id].nota} de ${QTD}. ${ACESSO.CONVITE}`;
  const mandaCert = async c => {
    if (!comNome()) return; const pol = document.permissionsPolicy || document.featurePolicy;
    if (navigator.canShare && (!pol || pol.allowsFeature('web-share'))) try { const f = new File([await png(c)], `certificado-escola-chave-${c.id}.png`, { type: 'image/png' }); if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: recado(c) }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    folha(`<h2 id="folha-t">Compartilhar o certificado</h2>${imgCert(c)}<div class="bts">${window.ClipboardItem ? `<button class="bt bt-forte" type="button" data-copia-img="${c.id}">${ic('copia')}<span>Copiar a imagem</span></button>` : ''}<a class="bt bt-calmo" href="https://wa.me/?text=${encodeURIComponent(recado(c))}" target="_blank" rel="noopener">${ic('balao')}<span>Abrir o WhatsApp</span></a></div><p class="miudo">O WhatsApp abre com um recado pronto. Para a imagem ir junto, copie e cole na conversa, ou baixe e anexe como foto.</p>`);
  };
  const copiaImg = async (b, c) => { $('span', b).textContent = 'Copiando…'; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(c) })]); $('span', b).textContent = 'Imagem copiada'; } catch (e) { $('#folha').close(); comoGuarda(c); } };
  const abreCert = c => { const cv = $('.ce-v'); if (!cv) return; const pinta = async () => { await certificado(cv, c, nomeCert(), E.provas[c.id], E.fim[c.id]); try { let i = $('.ce-i img'); if (!i) { i = new Image(); i.alt = `Certificado do curso ${c.t}`; i.width = 1600; i.height = 1130; $('.ce-i').append(i); } i.src = cv.toDataURL('image/png'); cv.hidden = true; } catch (e) { cv.hidden = false; } }; abreCert.pinta = pinta; pinta(); };

  /* ---------- procurar ---------- */
  const semTag = s => String(s || '').replace(/<[^>]+>/g, ' '), ico = i => `<span class="ico">${ic(i)}</span>`;
  const INDICE = () => [
    ...AULAS.map(a => ({ id: `a${a.id}`, h: `#aula-${a.id}`, t: a.t, r: `${rot(a)} ${a.t}`, d: a.c.t + (a.video ? ', com vídeo' : ''), i: () => thumb(a, { p: 1 }), k: `${a.busca} ${a.d}`, b: `${semTag(a.corpo)} ${a.faca.join(' ')} ${a.video ? MIDIA[a.id].leg.map(x => x[3]).join(' ') : ''}` })),
    ...ferramentas.map(([k, , t, d, i]) => ({ id: `f${k}`, h: `#fer-${k}`, t, d: `Ferramenta. ${d}`, i: () => ico(i), k: 'ferramenta calculadora' })),
    ...DADOS.PEDIDOS.map(n => ({ id: `p${n}`, h: '#fer-dificil', p: n, t: `“${DADOS.pedido(base(), n).q}”`, d: 'Resposta pronta para copiar, em dois tons', i: () => ico('balao2'), k: 'responder hóspede' })),
    { id: 'custo', h: '#quanto-custa', t: 'Quem faz e quanto custa', d: NO_LINK ? 'A Escola é grátis. O painel é pago' : 'Os planos do Chave e os seus dados', i: () => ico('conta'), k: 'preço planos mensalidade dados suporte ajuda' },
    { id: 'plano', h: '#progresso', t: 'O plano de 7 dias', d: 'Meia hora por dia, com as aulas de cada dia', i: () => ico('prog'), k: 'começar semana' },
    { id: 'certs', h: '#progresso', t: 'Provas e certificados', d: 'O que já saiu e o que falta', i: () => ico('selo'), k: 'nota diploma' },
    { id: 'letra', t: 'Letra maior', d: 'Aumenta o texto da Escola neste aparelho', i: () => ico('aa'), k: 'tamanho enxergar' },
  ], PROCURADOS = ['a1-1', 'a2-1', 'a5-2', 'fmensagens', 'fminimo', 'a6-2']; let naBusca = INDICE(), acha = BUSCA.cria(naBusca); // refeito quando a lista de vídeos do servidor muda
  const achado = x => `<${x.h ? `a href="${x.h}"${x.p == null ? '' : ` data-pedido="${x.p}"`}` : 'button type="button" data-letra'}>${x.i()}<span><b>${x.r || x.t}</b>${x.d}</span></${x.h ? 'a' : 'button'}>`;
  const procura = () => {
    const v = $('#busca-in').value, limpo = BUSCA.limpo(v), { l, achou } = limpo ? acha(v) : { l: [], achou: false }, mais = PROCURADOS.map(id => naBusca.find(x => x.id === id));
    $('#busca-r').innerHTML = !limpo ? `<p>Mais procurados</p>${mais.map(achado).join('')}` : achou ? l.slice(0, 12).map(achado).join('') : `<p>Não achei “${esc(v.trim())}”. ${l.length ? 'Uma destas pode ajudar:' : 'Estas são as mais procuradas:'}</p>${[...l, ...mais.filter(x => !l.includes(x))].slice(0, Math.max(5, l.length)).map(achado).join('')}`;
    $('#busca-r').scrollTop = 0;
  };
  const abreBusca = () => { const d = $('#busca'); $('#busca-in').value = ''; procura(); d.showModal(); $('#busca-in').focus(); };

  /* ---------- cliques e campos ---------- */
  const copiar = async b => { if (b.dataset.trava) { aviso(b.dataset.trava, 'alerta'); const c = b.dataset.alvo && $(`#${b.dataset.alvo}`); if (c) { c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'center', behavior: CALMO ? 'auto' : 'smooth' }); } return; } const t = b.pega && b.pega(); if (!t) return; if (DADOS.pixDeExemplo(t)) return aviso('Este texto ainda tem a chave Pix do exemplo. Coloque a sua.', 'alerta'); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { /* fica o aviso */ } a.remove(); b.focus({ preventScroll: true }); } if (!ok) return aviso('Não consegui copiar. Segure o dedo no texto e copie.', 'alerta'); const s = $('span', b), v = s.textContent; if (!b.t) b.v = v; s.textContent = 'Copiado'; clearTimeout(b.t); b.t = setTimeout(() => { s.textContent = b.v; b.t = 0; }, 1800); };
  /* mais de uma casa: criar, mudar o nome e apagar */
  const casaForm = (b, tipo) => {
    const m = dona(b), velho = $('.casa-n', m.el), lugar = velho || $('.casas-b', m.el) || $('.ex-f:not(.conf)', m.el); if (velho && velho.dataset.t === tipo) { velho.remove(); return; }
    const cp = (id, r, v, ex) => `<label class="campo" for="${id}"><span>${r}</span><i class="caixa"><input id="${id}" type="text" maxlength="30" value="${esc(v)}" placeholder="Ex.: ${ex}" autocomplete="off"></i></label>`, sai = '<button class="bt bt-mini" type="button" data-casa-fecha>Cancelar</button>', n = DADOS.nomeCasa(E, E.qual);
    const h = tipo === 'nova' ? `${E.casa.nome ? '' : cp('c-casa-aqui', 'Nome da casa que já está aqui', '', 'Casa da Praia')}${cp('c-casa-nova', 'Nome da outra casa', '', 'Chalé da Serra')}<div class="bts"><button class="bt bt-mini bt-forte" type="submit">Criar a casa</button>${sai}</div>` : tipo === 'nome' ? `${cp('c-casa-aqui', 'Nome desta casa', E.casa.nome, 'Casa da Praia')}<div class="bts"><button class="bt bt-mini bt-forte" type="submit">Guardar o nome</button><button class="bt bt-mini" type="button" data-casa-tira>Apagar esta casa</button>${sai}</div>` : `<p><b>Apagar ${esc(n)}?</b> As contas, os preços e os textos dela somem ${livre() && !NO_LINK ? 'da Escola' : 'deste aparelho'}. As outras casas ficam.</p><div class="bts"><button class="bt bt-mini bt-forte" type="button" data-casa-apaga>Apagar</button>${sai}</div>`;
    lugar.insertAdjacentHTML('afterend', `<form class="casa-n" data-t="${tipo}">${h}</form>`); if (velho) velho.remove(); $('.casa-n input,.casa-n [data-casa-fecha]', m.el).focus();
  };
  /* o aviso sai da frente assim que a pessoa toca em outra coisa (este ouvinte roda antes dos outros: o aviso novo aparece normal) */
  document.addEventListener('click', e => { if (!e.target.closest('#aviso')) $('#aviso').hidden = true; }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('a,button'); if (!b) { if (e.target.tagName === 'DIALOG') e.target.close(); return; } const d = b.dataset;
    if (b.tagName === 'A') { const h = b.getAttribute('href') || ''; if ('pular' in d) { e.preventDefault(); main.focus(); scrollTo(0, 0); return; } if (d.fiz) passaAula(aula(d.fiz)); if (d.pedido) { E.dificil = +d.pedido; guarda(); if (h === location.hash) montadas.forEach(remonta); } if (h[0] === '#') { clicou = true; if (h === location.hash || (h === '#inicio' && !location.hash)) { e.preventDefault(); $$('dialog[open]').forEach(x => x.close()); scrollTo({ top: 0, behavior: CALMO ? 'auto' : 'smooth' }); clicou = false; } } return; }
    if ('copia' in d) copiar(b);
    else if (d.poe) { const v = d.v, m = dona(b); rumo(d.poe, v === 'true' ? true : v === 'false' ? false : /^-?\d+$/.test(v) ? +v : v, m && m.E); if (m && m.api.mudou) m.api.mudou(d.poe); if (m && m.api.refaz) { m.api.refaz(); $(`[data-poe="${d.poe}"][data-v="${v}"]`, m.el)?.focus({ preventScroll: true }); } refaz(); guarda(); }
    else if (d.quem) poeQuem(d.quem);
    else if (d.exemplo) exemplo(dona(b), d.exemplo === '1');
    else if (d.casa) { const m = dona(b); DADOS.trocaCasa(E, +d.casa); guarda(); montadas.forEach(remonta); $(`[data-casa="${d.casa}"]`, m.el)?.focus({ preventScroll: true }); aviso(`Agora é ${DADOS.nomeCasa(E, E.qual)}`); }
    else if ('casaNova' in d) casaForm(b, 'nova');
    else if ('casaEd' in d) casaForm(b, 'nome');
    else if ('casaTira' in d) casaForm(b, 'tira');
    else if ('casaFecha' in d) { const m = dona(b); b.closest('.casa-n').remove(); $('[data-casa][aria-pressed=true],[data-casa-nova]', m.el)?.focus({ preventScroll: true }); }
    else if ('casaApaga' in d) { const n = DADOS.nomeCasa(E, E.qual); DADOS.tiraCasa(E); guarda(); montadas.forEach(remonta); aviso(`${n} foi apagada${livre() && !NO_LINK ? '' : ' deste aparelho'}.`); }
    else if (d.conf) { const m = dona(b); DADOS.conferir(E, m.n).forEach(([k]) => { if (d.conf === 'limpa') rumo(k, /^(msg\.(nome|ini|fim)|casa\.(melhor|perto))$/.test(k) ? '' : null); else delete E.conferir[k]; }); guarda(); remonta(m); refaz(); aviso(d.conf === 'limpa' ? 'Campos limpos. Agora coloque os seus.' : 'Combinado, os valores ficam'); }
    else if (d.hora) { clearInterval(giro); hora(+d.hora); }
    else if ('cinema' in d) { const x = $('#cinema'); x.showModal(); TC = Tocador($('#cinema-pl'), 'abertura', { E, guarda, poster: 'midia/abertura.webp', src: ACESSO.video('abertura'), fim: () => `<div><h3>Pronto para a primeira aula?</h3><div class="bts"><a class="bt bt-forte" href="#aula-1-1">${ic('play')}<span>Quanto custa uma noite vazia</span></a><button class="bt bt-vidro" type="button" data-dnv>Ver de novo</button></div></div>` }); TC.toca(); }
    else if ('fecha' in d) b.closest('dialog').close();
    else if ('busca' in d) abreBusca();
    else if (d.fila) rolaFila(+d.fila);
    else if (d.conclui) { const a = aula(d.conclui); conclui(a, !feita(a)); }
    else if (d.tarefa) { E.tarefas[d.tarefa] = !E.tarefas[d.tarefa]; b.setAttribute('aria-checked', !!E.tarefas[d.tarefa]); guarda(); pintaTarefas(aula(d.tarefa.split('.')[0])); }
    else if (d.aba) abaVai(d.aba);
    else if (d.vai) { T?.vai(+d.vai + .02); $('.tela-pl').scrollIntoView({ block: 'center', behavior: CALMO ? 'auto' : 'smooth' }); }
    else if ('faca' in d) { abaVai('faca'); semTelaCheia(() => $('.abas')?.scrollIntoView({ block: 'start', behavior: CALMO ? 'auto' : 'smooth' })); }
    else if (d.resp) { const { c, p, i } = PV; if (p.r[i] != null) return; p.r[i] = +d.resp; const v = E.vistas[c.id] || (E.vistas[c.id] = {}); v[p.q[i]] = (v[p.q[i]] || 0) + 1; E.naProva = c.id; grava(); pintaProva(); $('[data-passa]')?.focus({ preventScroll: true }); const r = $('.pv .pv-r'); if (r && r.getBoundingClientRect().bottom > innerHeight - 90) r.scrollIntoView({ block: 'center', behavior: CALMO ? 'auto' : 'smooth' }); }
    else if ('passa' in d) { PV.volta = false; if (PV.i + 1 < QTD) PV.i++; else fechaProva(); pintaProva(); const y = $('.pv').getBoundingClientRect().top; if (y < 70) scrollTo({ top: scrollY + y - 84, behavior: 'auto' }); ($('.pv [data-resp],.pv .bt'))?.focus({ preventScroll: true }); }
    else if ('denovo' in d) { PV = { c: PV.c, p: novaProva(PV.c), i: 0, volta: false }; grava(); pintaProva(); scrollTo(0, 0); $('.pv [data-resp]')?.focus({ preventScroll: true }); }
    else if (d.baixa) baixaCert(curso(d.baixa));
    else if (d.manda) mandaCert(curso(d.manda));
    else if (d.copiaImg) copiaImg(b, curso(d.copiaImg));
    else if ('acao' in d) { const f = aviso.f; $('#aviso').hidden = true; if (f) f(); }
    else if ('letra' in d) { E.letra = !E.letra; guarda(); letra(); if (b.closest('dialog')) b.closest('dialog').close(); aviso(E.letra ? 'Letra maior ligada' : 'Letra no tamanho normal'); }
    else if ('zera' in d) { if (!b.certeza) { b.certeza = 1; b.textContent = 'Toque de novo para apagar tudo'; setTimeout(() => { b.certeza = 0; b.textContent = 'Apagar o meu progresso'; }, 4000); } else { Object.assign(E, { feitas: {}, tarefas: {}, provas: {}, tent: {}, vistas: {}, fim: {}, naProva: '', ultimo: '', tempo: {} }); grava(); PV = null; abre(); aviso('Progresso apagado'); } }
  });
  const lido = t => (/\d/.test(t) && !/^\s*-/.test(t) ? num(t) : null);
  main.addEventListener('input', e => { const i = e.target, k = i.dataset.k, av = $('#aviso'); if (av.classList.contains('al')) av.hidden = true; if (!k) return; const m = dona(i), X = m ? m.E : E; rumo(k, 'num' in i.dataset ? lido(i.value) : i.value, X); if (m && m.api.mudou) m.api.mudou(k); i.closest('.campo')?.classList.remove('conf'); $$(`[data-k="${k}"]`).forEach(o => { if (o !== i && o.type !== 'range' && (dona(o) || {}).E === X) o.value = i.type === 'range' ? fmt(+i.value) : i.value; }); if (k === 'nome') { clearTimeout(abreCert.t); abreCert.t = setTimeout(() => abreCert.pinta?.(), 220); } refaz(); guarda(); });
  main.addEventListener('submit', e => {
    const f = e.target; if (!f.classList.contains('casa-n')) return; e.preventDefault(); const v = s => ($(s, f)?.value || '').trim();
    if (f.dataset.t === 'nome') { const n = v('#c-casa-aqui'); if (!n) { $('#c-casa-aqui', f).focus(); return aviso('Escreva o nome da casa.', 'alerta'); } E.casa.nome = n; guarda(); montadas.forEach(remonta); return aviso('Nome guardado.'); }
    const n = v('#c-casa-nova'); if (!n) { $('#c-casa-nova', f).focus(); return aviso('Escreva o nome da outra casa.', 'alerta'); } DADOS.novaCasa(E, v('#c-casa-aqui'), n); guarda(); montadas.forEach(remonta); aviso(`${n} foi criada. Os campos começam vazios, e a outra casa continua guardada.`);
  });
  main.addEventListener('focusout', e => { const i = e.target; if (i.dataset && 'num' in i.dataset && i.type !== 'range') { const v = lido(i.value); i.value = v == null ? '' : i.dataset.num === 'rs' ? fmt(v) : fmtN(v); } });
  /* tocar num campo do exemplo troca para os dados da pessoa, já com o cursor nele */
  main.addEventListener('click', e => { const i = e.target.closest('input[readonly],textarea[readonly]'), m = i && dona(i); if (m && m.E.ex) exemplo(m, false, i.id); });
  main.addEventListener('keydown', e => { const a = e.target.closest('[role=tab]'), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; if (a) { const l = $$('[data-aba]'); abaVai(l[(l.indexOf(a) + d + l.length) % l.length].dataset.aba, true); } else if (e.target.classList.contains('fila')) { e.preventDefault(); rolaFila(d); } });
  main.addEventListener('pointermove', e => { const h = e.target.closest('.hero'); if (h && casa && e.pointerType === 'mouse') { const r = h.getBoundingClientRect(); casa.olha((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); } });
  $('#busca-in').addEventListener('input', procura); $('#busca form').addEventListener('submit', e => { if (e.submitter && e.submitter.value === 'x') return; e.preventDefault(); $('#busca-r a,#busca-r button')?.click(); });
  $('#cinema').addEventListener('close', () => { TC?.para(); TC = null; $('#cinema-pl').innerHTML = ''; });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('dialog[open]')) { e.preventDefault(); abreBusca(); } });
  addEventListener('hashchange', abre);

  /* ---------- começo: primeiro quem pode ver (acesso.js), depois o progresso deste aparelho e o da conta ---------- */
  const letra = () => { document.documentElement.classList.toggle('letra', !!E.letra); $$('.topo [data-letra]').forEach(b => { b.setAttribute('aria-pressed', !!E.letra); $('span', b).textContent = E.letra ? 'Letra normal' : 'Letra maior'; }); };
  /* quem já usava a versão antiga: guarda uma cópia do jeito que estava e passa os dados para o jeito novo, sem perder nada */
  const novo = x => { if (x && typeof x === 'object' && !(x.v >= PADRAO.v)) ACESSO.antes(x); return DADOS.migra(x); };
  const arruma = () => { if (![1, 1.25, 1.5, .75].includes(E.vel)) E.vel = 1; [['epoca', 0, 3], ['dificil', 0, 8]].forEach(([k, a, b]) => { if (!(E[k] >= a && E[k] <= b)) E[k] = PADRAO[k]; }); if (!E.casas.every(x => x && typeof x === 'object')) E.casas = []; if (!(E.qual >= 0 && E.qual < E.casas.length)) E.qual = 0; if (!['caloroso', 'formal'].includes(E.tom)) E.tom = 'caloroso'; if (!F.capa) E.laudo = null; cursos.forEach(confere); letra(); };
  /* o progresso que o painel trouxe da conta (outro aparelho), com a escola aberta: troca o que é da conta, mantém o que é do aparelho */
  const daConta = () => { const o = {}; for (const k of Object.keys(E)) if (!ACESSO.SO_AQUI.includes(k)) o[k] = E[k]; return JSON.stringify(o); };
  const trocaConta = veio => { const antes = daConta(), b = base(); for (const k of Object.keys(b)) if (!ACESSO.SO_AQUI.includes(k)) E[k] = b[k]; junta(E, novo(veio)); arruma(); if (daConta() === antes) return; pintaLado();
    const a = /^aula-(.+)$/.exec(atual); if (a) { const x = aula(a[1]); if (x) { pintaConclui(x); pintaTarefas(x); $$('[data-tarefa]').forEach(t => t.setAttribute('aria-checked', !!E.tarefas[t.dataset.tarefa])); } return; } // aula aberta: só repinta, para não cortar o vídeo
    if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) abre(); };
  /* antes de saber quem é (o painel fica no IndexedDB), a moldura da página já aparece: nada de tela preta */
  main.innerHTML = '<div class="espera-pg" aria-busy="true" aria-label="Abrindo a Escola Chave"><i></i><i></i><i></i></div>';
  const inicia = async () => {
    const lista = ACESSO.lista ? ACESSO.lista().catch(() => false) : false; // os vídeos que o servidor já tem
    try { A = await ACESSO.entrar(); } catch (e) { /* fica a tela do brinde */ }
    if (await lista) { dizVideo(); naBusca = INDICE(); acha = BUSCA.cria(naBusca); }
    const g = ACESSO.ler(A.modo, A.painelE, A.pid); junta(E, g.ap); junta(E, novo(g.E)); if (g.mais) junta(E, novo(g.mais)); (g.ex || []).forEach(n => exemplos.add(n));
    F = await ACESSO.fotos.ler(); arruma();
    document.body.dataset.modo = A.modo; $$('[data-painel]').forEach(l => { l.href = PAINEL; });
    abre(); guarda(); if (A.modo === 'livre') ACESSO.liga(() => E, trocaConta, () => [...exemplos]);
  };
  /* para a entrada mostrar "Continuar": a aula ou a prova em que a pessoa parou */
  window.ESCOLA.parou = () => { if (!livre() || !(E.ultimo || E.naProva)) return null; const s = segue(); return s && s.a ? { t: s.a.t, href: `#aula-${s.a.id}` } : s && s.c ? { t: `a prova de ${s.c.t}`, href: `#prova-${s.c.id}` } : null; };
  inicia();
})();
