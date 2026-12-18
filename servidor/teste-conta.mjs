// Depois de publicar, confere no servidor de verdade o caminho da conta: criar, ler, senha errada, trocar a senha,
// o descanso por tentativas e apagar. Usa uma conta de mentira, com número sorteado, e apaga no fim.
//   node teste-conta.mjs [https://endereço-do-servidor] [origem do painel]
const base = (process.argv[2] || 'https://painel-servidor.jgg190310.workers.dev').replace(/\/+$/, '');
const origem = process.argv[3] || 'https://painelchave.com.br';
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const id = hex(16), senha1 = 'teste-' + hex(24), senha2 = 'teste-' + hex(24), meu = 'aparelho-' + hex(8), outro = 'aparelho-' + hex(8);
const dados = v => `p1.teste.${v}`;

async function pede(caminho, { m = 'GET', auth, aparelho = meu, corpo } = {}) {
  const h = { 'x-cofre-auth': auth };
  if (aparelho) h['x-cofre-aparelho'] = aparelho;
  if (corpo) h['content-type'] = 'application/json';
  const r = await fetch(base + caminho, { method: m, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
  let d = {};
  try { d = await r.json(); } catch (e) { /* sem corpo */ }
  return { s: r.status, ...d };
}
let feitos = 0;
function confere(ok, nome, veio) {
  if (!ok) throw new Error(`${nome} (veio ${JSON.stringify(veio)})`);
  feitos++;
}

let senhaAtual = senha1, criada = false, falha = null;
try {
  // o navegador pergunta antes se pode mandar os cabeçalhos da conta a partir do endereço do painel
  const pre = await fetch(`${base}/cofre/${id}`, { method: 'OPTIONS', headers: { origin: origem, 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type,x-cofre-auth,x-cofre-aparelho' } });
  const deixa = (pre.headers.get('access-control-allow-headers') || '').toLowerCase();
  confere(pre.headers.get('access-control-allow-origin') === origem, `o servidor aceita pedidos de ${origem}`, pre.headers.get('access-control-allow-origin'));
  confere(deixa.includes('x-cofre-auth') && deixa.includes('x-cofre-aparelho'), 'o servidor aceita os cabeçalhos da conta', deixa);

  let r = await pede(`/cofre/${id}`, { auth: senha1 });
  confere(r.s === 404, 'conta que não existe: 404', r.s);
  r = await pede(`/cofre/${id}`, { m: 'PUT', auth: senha1, corpo: { base: 0, dados: dados(1) } });
  confere(r.s === 200 && r.versao === 1, 'cria a conta', r);
  criada = true;
  r = await pede(`/cofre/${id}`, { auth: senha1 });
  confere(r.s === 200 && r.dados === dados(1), 'lê o que guardou', r.s);
  r = await pede(`/cofre/${id}`, { m: 'PUT', auth: 'outra-' + hex(24), aparelho: outro, corpo: { base: 0, dados: dados(9) } });
  confere(r.s === 403, 'com outra senha, ninguém cria por cima', r.s); // 1ª senha errada
  r = await pede(`/cofre/${id}/senha`, { m: 'PUT', auth: senha1, corpo: { nova: senha2, base: 1, dados: dados(2) } });
  confere(r.s === 200 && r.versao === 2, 'troca a senha', r);
  senhaAtual = senha2;
  r = await pede(`/cofre/${id}`, { auth: senha1 });
  confere(r.s === 403, 'a senha antiga deixa de entrar', r.s); // 2ª senha errada
  r = await pede(`/cofre/${id}`, { auth: senha2 });
  confere(r.s === 200 && r.dados === dados(2), 'a senha nova entra e lê os dados novos', r.s);
  for (let i = 0; i < 8; i++) { // da 3ª à 10ª senha errada
    r = await pede(`/cofre/${id}`, { auth: 'chute-' + hex(24), aparelho: outro });
    confere(r.s === 403, `senha errada nº ${i + 3}: recusada`, r.s);
  }
  r = await pede(`/cofre/${id}`, { auth: 'chute-' + hex(24), aparelho: outro });
  confere(r.s === 429, 'depois de 10 senhas erradas, a conta descansa', r.s);
  r = await pede(`/cofre/${id}`, { auth: senha2, aparelho: outro });
  confere(r.s === 429, 'no descanso, um aparelho novo não entra nem com a senha certa', r.s);
  r = await pede(`/cofre/${id}`, { auth: senha2, aparelho: '' });
  confere(r.s === 429, 'nem um pedido sem número de aparelho', r.s);
  r = await pede(`/cofre/${id}`, { auth: senha2 });
  confere(r.s === 200, 'o aparelho que já tinha entrado segue entrando', r.s);
  r = await pede(`/cofre/${id}`, { m: 'PUT', auth: senha2, corpo: { base: 2, dados: dados(3) } });
  confere(r.s === 200 && r.versao === 3, 'e segue gravando', r);
} catch (e) {
  falha = e;
} finally {
  if (criada) {
    const r = await pede(`/cofre/${id}`, { m: 'DELETE', auth: senhaAtual });
    const depois = await pede(`/cofre/${id}`, { auth: senhaAtual });
    if (r.s !== 200 || depois.s !== 404) { console.error(`ATENÇÃO: a conta de teste ${id} não foi apagada (${r.s}/${depois.s}).`); process.exitCode = 1; }
    else feitos++;
  }
}
// no GitHub Actions, a linha com "::error::" aparece como aviso de erro na execução
if (falha) { console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}conta: falhou em "${falha.message}" (${feitos} conferências tinham passado em ${base})`); process.exit(1); }
console.log(`conta: ${feitos} conferências passaram em ${base}`);
