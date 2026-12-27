// Escola Chave: a busca. Aceita erro de digitação, palavra pela metade e os vários nomes da mesma coisa
window.BUSCA = (() => {
  const limpo = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bcheck[\s-]*(in|out)\b/g, 'check$1').replace(/\bwi[\s-]*fi\b/g, 'wifi').replace(/[^a-z0-9]+/g, ' ').trim();
  const PEQUENAS = new Set('a o e as os um uma uns umas de da do das dos em no na nos nas para pra por pelo pela com sem que se eu me meu minha meus minhas seu sua seus suas voce ele ela isso esse essa este esta ao aos como onde quando qual quais ser estar ter tem tenho vai vou posso pode fazer faco faz quero preciso saber la ja'.split(' '));
  const raiz = w => (w.length < 5 ? w : w.replace(/oes$/, 'ao').replace(/([aeo])is$/, '$1l').replace(/([aeiou])s$/, '$1'));

  /* Os nomes que a pessoa costuma escrever e para onde ir, do mais útil ao menos. a = aula, f = ferramenta, p = pedido difícil */
  const ASSUNTOS = [
    ['reserva dupla|duas reservas|dupla reserva|reserva duplicada|reserva repetida|mesma data|data repetida|overbooking|vendi duas vezes|duas famílias|dois hóspedes no mesmo dia', 'a6-2 a4-2 p1'],
    ['apartamento|apto|apê|flat|studio|estúdio|kitnet|quitinete|loft|cobertura|tipo da casa', 'fcasa ftitulo a2-1 fdescricao'],
    ['condomínio|prédio|síndico|portaria|porteiro|vizinho|assembleia|convenção', 'a2-5 fregras fminimo a1-1'],
    ['check-in|chegada|horário de entrada|entrar mais cedo|chegar mais cedo|chegar antes|receber o hóspede', 'p3 fcasa a6-5 fmensagens a4-4'],
    ['check-out|saída|horário de saída|sair mais tarde|sair depois|ficar mais um pouco|hora de sair', 'p8 fcasa a2-5 a4-4'],
    ['faxina|faxineira|limpeza|diarista|limpar|camareira|lavanderia|roupa de cama|enxoval|toalha', 'fminimo fvespera flucro a2-5 a3-1'],
    ['piscina|banheira|jacuzzi', 'fregras a3-2 fcasa a2-5'],
    ['som|som alto|barulho|música|silêncio|caixa de som|bagunça|reclamação do vizinho', 'fregras a2-5 p4'],
    ['dano|quebrou|quebrar|quebraram|estragou|estragaram|prejuízo|conserto|sumiu|roubaram', 'fregras a4-3 fsinal a2-5'],
    ['multa|cancelar|cancelou|cancelamento|desistiu|desistir|desistência|reembolso|devolver o dinheiro', 'fsinal a4-3 fmensagens a2-5'],
    ['recibo|comprovante de pagamento|provar que pagou', 'a4-3 fmensagens a4-2'],
    ['imposto de renda|imposto|irpf|carnê-leão|leão|receita federal|nota fiscal|contador|cnpj|mei|declarar', 'flucro a1-1 a4-3'],
    ['baixa temporada|mês fraco|mês parado|casa vazia|casa parada|noite vazia|noite parada|sem reserva|inverno|dia de semana', 'a1-5 a1-1 fvespera fminimo a1-3'],
    ['quanto cobrar|quanto pedir|quanto vale|preço|diária|valor da diária|tarifa', 'fminimo a1-2 fparecidas a1-1 a1-3'],
    ['por onde começo|por onde começar|começar|começo|nunca aluguei|primeira vez|iniciante|do zero|primeiro aluguel|primeiro anúncio|quero alugar', 'a1-1 fminimo a2-1 plano'],
    ['polícia|boletim|boletim de ocorrência|delegacia|190|crime|denúncia', 'a5-4 frelato a5-1'],
    ['quanto custa|grátis|gratuito|de graça|plano|planos|assinatura|assinar|mensalidade|preço do painel|preço do chave', 'custo a6-1'],
    ['suporte|ajuda|falar com alguém|atendimento|contato|dúvida|quem faz|quem são vocês|telefone', 'custo a6-6 a5-1'],
    ['golpe|golpista|fraude|comprovante falso|pix falso|pix agendado|clonaram|clonado', 'a5-1 a5-2 fgolpe a5-4'],
    ['contrato|caução|sinal|adiantamento|garantia|depósito', 'a4-3 fsinal fmensagens a4-2'],
    ['cachorro|pet|gato|animal|animais|bicho', 'fregras fcasa a2-5'],
    ['criança|bebê|berço', 'fregras a2-5'],
    ['festa|evento|aniversário|churrasco|casamento|grupo grande|muita gente|convidado', 'p4 p2 fregras a2-5'],
    ['desconto|mais barato|abaixar o preço|pechincha|faz por menos', 'p0 a1-5 fvespera a4-4'],
    ['foto|celular|câmera|fotografar', 'a3-2 a3-3 fcapa fdoze'],
    ['título|nome do anúncio', 'ftitulo a2-1'],
    ['descrição|texto do anúncio|anúncio', 'fdescricao a2-2 a2-1 ftitulo'],
    ['taxa|comissão|porcentagem|16%', 'ftaxa a1-4 flucro'],
    ['calendário|agenda|sincronizar|ical|ligar o airbnb', 'a6-2 a6-1'],
    ['endereço|localização|onde fica', 'p5 a4-2 a4-4'],
    ['mais gente|gente a mais|quantas pessoas|lotação|limite de pessoas', 'p2 fcasa fregras'],
    ['certificado|diploma', 'certs'],
    ['prova|teste|pergunta|questão', 'certs a5-1'],
    ['plano de 7 dias|plano da semana|sete dias', 'plano'],
    ['avaliação|nota ruim|reclamação|estrelas|superhost', 'a2-4 a2-2 a2-5'],
    ['whatsapp|zap|código|sms|pin|clonar', 'a5-3 a5-1 fmensagens'],
    ['iptu|luz|água|internet|contas|gasto|despesa|financiamento', 'fminimo flucro a1-1'],
    ['várias casas|muitas casas|casa dos outros|administrar|administrador|prestação de contas|lucro', 'flucro fminimo a6-4'],
    ['assistente|inteligência artificial|robô', 'a6-6'],
    ['cigarro|fumar|fumante', 'fregras a2-5'],
    ['lixo|lixeira', 'a2-5 fregras'],
    ['advogado|lei|90 dias|inquilino|não quer sair', 'a4-3 a5-4'],
    ['feriado|carnaval|réveillon|ano novo|natal|páscoa|férias|janeiro|alta temporada|fim de semana', 'a1-3 fparecidas a6-3'],
    ['letra maior|letra grande|aumentar a letra|não enxergo|óculos', 'letra'],
    ['mensagem|mensagens prontas|responder|resposta', 'fmensagens fdificil a2-4 a6-5'],
    ['instagram|site|divulgar|placa', 'a4-5 fsite a4-1'],
  ].map(([n, v]) => ({ n: n.split('|').map(x => ({ p: limpo(x).split(' ').map(raiz), j: limpo(x).replace(/ /g, '') })), v: v.split(' ') }));

  /* quantas letras separam duas palavras: troca, falta, sobra ou duas letras invertidas */
  const dist = (a, b, lim) => {
    if (Math.abs(a.length - b.length) > lim) return 9;
    let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const l = [i]; let m = i;
      for (let j = 1; j <= b.length; j++) { l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], p2[j - 2] + 1); m = Math.min(m, l[j]); }
      if (m > lim) return 9; p2 = p; p = l;
    }
    return p[b.length];
  };
  const folga = n => (n < 4 ? 0 : n < 8 ? 1 : 2);
  const bate = (q, w) => { if (q === w) return 1; if (q.length > 2 && w.length > q.length && w.startsWith(q)) return q.length > 3 ? .85 : .6; const f = folga(Math.min(q.length, w.length)); return f && dist(q, w, f) <= f ? .62 : 0; };
  /* o quanto duas escritas se parecem, de 0 a 1: serve para sugerir quando nada bateu */
  const pares = s => { const r = []; for (let i = 0; i < s.length - 1; i++) r.push(s.slice(i, i + 2)); return r; };
  const parece = (a, b) => { const x = pares(a), y = pares(b); if (!x.length || !y.length) return 0; let n = 0; const z = [...y]; x.forEach(p => { const i = z.indexOf(p); if (i >= 0) { n++; z.splice(i, 1); } }); return 2 * n / (x.length + y.length); };

  /* itens: { id, t (título), d (linha de baixo), k (palavras-chave), b (texto todo) } */
  const cria = itens => {
    const voc = new Map(), onde = new Map(itens.map((x, i) => [x.id, i]));
    itens.forEach((x, i) => [[x.t, 4], [x.k, 3], [x.d, 2], [x.b, 1]].forEach(([s, peso]) => limpo(s).split(' ').map(raiz).forEach(w => { if (w.length < 2 || PEQUENAS.has(w)) return; let m = voc.get(w); if (!m) voc.set(w, m = new Map()); if (peso > (m.get(i) || 0)) m.set(i, peso); })));
    const assunto = (tudo, junto) => {
      const vale = w => (PEQUENAS.has(w) ? .3 : 1), total = tudo.reduce((s, w) => s + vale(w), 0);
      return ASSUNTOS.map(a => ({ a, v: Math.max(...a.n.map(({ p, j }) => {
        const livre = [...tudo]; let s = 0, v = 0;
        if (p.every(n => { let k = -1, m = 0; livre.forEach((w, i) => { const b = bate(w, n); if (b > m) { m = b; k = i; } }); if (k < 0) return false; s += m * vale(livre[k]); livre.splice(k, 1); return true; })) v = s / total;
        const f = folga(Math.min(junto.length, j.length)); if (v < .9 && junto.length > 3 && f && dist(junto, j, f) <= f) v = .9; return v;
      })) })).filter(x => x.v > .15).map((x, _, l) => ({ ...x, v: x.v < .99 && l.some(y => y.v >= .99) ? x.v * .4 : x.v })); // escreveu certo: o parecido perde força
    };
    return txt => {
      const tudo = limpo(txt).split(' ').filter(Boolean).map(raiz), junto = limpo(txt).replace(/ /g, ''), ps = tudo.filter(w => !PEQUENAS.has(w)); if (!tudo.length) return { l: [], achou: false };
      const nota = itens.map(() => 0), soma = itens.map(() => 0), bateu = itens.map(() => 0), as = assunto(tudo, junto);
      as.forEach(({ a, v }) => a.v.forEach((id, k) => { const i = onde.get(id); if (i != null) nota[i] += 30 * v * (1 - k * .12); }));
      ps.forEach(w => { const m = new Map(); voc.forEach((em, v) => { const b = bate(w, v); if (b && (b >= .85 || !voc.has(w))) em.forEach((peso, i) => { if (b * peso > (m.get(i) || 0)) m.set(i, b * peso); }); }); m.forEach((s, i) => { soma[i] += s; bateu[i]++; }); });
      itens.forEach((x, i) => { if (bateu[i]) nota[i] += soma[i] * (bateu[i] / ps.length) ** 2; });
      const topo = Math.max(...nota), l = itens.map((x, i) => [x, nota[i]]).filter(x => x[1] > 0 && x[1] >= topo * .24).sort((a, b) => b[1] - a[1]).map(x => x[0]);
      if (l.length && (as.some(x => x.v >= .5) || itens.some((x, i) => bateu[i] === ps.length && ps.length))) return { l, achou: true };
      if (l.length) return { l: l.slice(0, 5), achou: false };
      /* nada bateu: as aulas com o nome mais parecido */
      const s = itens.map(() => 0); ASSUNTOS.forEach(a => { const v = Math.max(...a.n.map(n => parece(junto, n.j))); a.v.slice(0, 2).forEach((id, k) => { const i = onde.get(id); if (i != null) s[i] = Math.max(s[i], v * (1 - k * .1)); }); });
      itens.forEach((x, i) => { limpo(x.t).split(' ').forEach(w => { if (w.length > 3) s[i] = Math.max(s[i], parece(junto, w) * .9); }); });
      return { l: itens.map((x, i) => [x, s[i]]).filter(x => x[1] >= .5).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]), achou: false };
    };
  };
  return { cria, limpo };
})();
