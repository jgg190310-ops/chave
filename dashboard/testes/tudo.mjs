/* Teste de ponta a ponta, tudo local: site, checkout, painel, coleta, Mercado Pago de mentira e dashboard com o passe do Access de mentira
   (assinado de verdade: o caminho conferido é o mesmo do ar). Nada sai deste computador.
     node dashboard/testes/tudo.mjs PASTA_DA_LANDING PASTA_DOS_PRINTS      (antes: npm ci em servidor/; precisa do playwright) */
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, existsSync, statSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const RAIZ = resolve(import.meta.dirname, '../..'), LANDING = resolve(process.argv[2] || '../landing'), PRINTS = resolve(process.argv[3] || join(tmpdir(), 'prints')); mkdirSync(PRINTS, { recursive: true });
const TMP = mkdtempSync(join(tmpdir(), 'dash-')), ESTADO = join(TMP, 'estado'), WR = join(RAIZ, 'servidor/node_modules/.bin/wrangler');
const MP = 8898, EQ = 8899, PS = 8887, CO = 8888, DA = 8889, DIA = 864e5, dia = n => new Date(Date.now() - 108e5 + n * DIA).toISOString().slice(0, 10), iso = n => new Date(Date.now() + n * DIA).toISOString();
let feitos = 0; const ok = (c, m) => { assert.ok(c, m); feitos++; console.log('  ok', m); };

/* --- Mercado Pago de mentira --- */
const subs = [], pags = []; let mpFora = false;
const lerCorpo = q => new Promise(r => { let t = ''; q.on('data', x => { t += x; }).on('end', () => r(t)); });
createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), j = (d, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(d)); };
  if (mpFora) return j({}, 500);
  if (q.method === 'POST' && u.pathname === '/preapproval') { const c = JSON.parse(await lerCorpo(q)), s = { id: 'sub' + subs.length, status: 'authorized', reason: c.reason, external_reference: c.external_reference, auto_recurring: c.auto_recurring, date_created: iso(0), last_modified: iso(0), next_payment_date: c.auto_recurring.start_date }; subs.push(s); return j(s, 201); }
  const lista = u.pathname === '/preapproval/search' ? subs : u.pathname === '/v1/payments/search' ? pags : null;
  if (lista) { const o = Number(u.searchParams.get('offset')) || 0; return j({ paging: { total: lista.length, offset: o, limit: 7 }, results: lista.slice(o, o + 7) }); } // páginas menores do que o pedido, de propósito
  j({}, 404);
}).listen(MP);
/* --- Access de mentira --- */
const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), falso = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', par.publicKey);
createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ keys: [{ ...jwk, kid: 'k1' }] })); }).listen(EQ);
const b = x => Buffer.from(x).toString('base64url');
async function passe({ email = 'joao@exemplo.com', aud = ['AUD'], iss = `http://127.0.0.1:${EQ}`, exp = 600, alg = 'RS256', chave = par.privateKey } = {}) {
  const t = `${b(JSON.stringify({ alg, kid: 'k1' }))}.${b(JSON.stringify({ email, aud, iss, exp: Math.floor(Date.now() / 1000) + exp }))}`;
  return `${t}.${alg === 'none' ? '' : b(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(t))))}`;
}

/* --- os três servidores --- */
const cfg = (pasta, nome, extra = '') => { let t = readFileSync(join(RAIZ, pasta, 'wrangler.toml'), 'utf8').replace(/^main = "(.*)"/m, (_, m) => `main = "${join(RAIZ, pasta, m)}"`).replace('PREENCHIDO_NO_DEPLOY', '00000000-0000-0000-0000-000000000001').replace('"../migracoes"', `"${join(RAIZ, 'dashboard/migracoes')}"`); const a = join(TMP, nome + '.toml'); writeFileSync(a, t + extra); return a; };
const cServ = cfg('servidor', 'serv', '\n[[services]]\nbinding = "COLETA"\nservice = "chave-coleta"\n'), cCol = cfg('dashboard/coleta', 'col'), cDash = cfg('dashboard/site', 'dash');
const amb = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' }, filhos = [];
execFileSync(WR, ['d1', 'migrations', 'apply', 'chave-dados', '--local', '-c', cCol, '--persist-to', ESTADO], { env: amb, stdio: 'pipe' });
function sobe(c, porta, vars, mais = []) {
  const p = spawn(WR, ['dev', '-c', c, '--port', String(porta), '--inspector-port', String(porta + 1000), '--persist-to', ESTADO, '--show-interactive-dev-session=false', ...mais, ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { env: amb, detached: true });
  let log = ''; p.stdout.on('data', x => { log += x; }); p.stderr.on('data', x => { log += x; }); p.log = () => log; filhos.push(p); return p;
}
const fim = () => filhos.forEach(p => { try { process.kill(-p.pid); } catch (e) { /* já saiu */ } });
process.on('exit', fim);
const col = sobe(cCol, CO, { MP_API_BASE: `http://127.0.0.1:${MP}`, MP_ACCESS_TOKEN: 'x', CONTAS_IGNORADAS: 'socio@exemplo.com' }, ['--test-scheduled']);
const serv = sobe(cServ, PS, { MP_API_BASE: `http://127.0.0.1:${MP}`, MP_ACCESS_TOKEN: 'x', MP_PUBLIC_KEY: 'x' });
sobe(cDash, DA, { EQUIPE: `http://127.0.0.1:${EQ}`, PUBLICO: 'AUD', EMAILS_AUTORIZADOS: 'joao@exemplo.com,socio@exemplo.com' });
const espera = async (f, m, t = 40) => { for (let i = 0; i < t * 4; i++) { try { if (await f()) return; } catch (e) { /* ainda não */ } await new Promise(r => setTimeout(r, 250)); } console.log(serv.log().slice(-900)); throw new Error('não aconteceu: ' + m); };
await Promise.all([[PS, '/ping'], [CO, '/'], [DA, '/']].map(([p, c]) => espera(async () => (await fetch(`http://127.0.0.1:${p}${c}`)).status > 0, 'servidor ' + p)));
const pasta = join(ESTADO, 'v3/d1/miniflare-D1DatabaseObject'), bd = new DatabaseSync(join(pasta, readdirSync(pasta).find(a => a.endsWith('.sqlite') && a !== 'metadata.sqlite'))); // o arquivo do banco local, direto
bd.exec('PRAGMA busy_timeout = 4000');
const sql = q => bd.prepare(q).all();
const conferir = () => fetch(`http://127.0.0.1:${CO}/__scheduled?cron=*/30+*+*+*+*`).then(r => r.text());
const numeros = async (de = dia(-6), ate = dia(0)) => (await fetch(`http://127.0.0.1:${DA}/api/dados?de=${de}&ate=${ate}`, { headers: { 'cf-access-jwt-assertion': await passe() } })).json();

let nav;
try {
  console.log('Acesso');
  const da = async h => (await fetch(`http://127.0.0.1:${DA}/api/dados?de=${dia(0)}&ate=${dia(0)}`, { headers: h })).status, com = async o => da({ 'cf-access-jwt-assertion': await passe(o) });
  ok(await da({}) === 403, 'sem passe: 403');
  ok(await da({ 'cf-access-authenticated-user-email': 'joao@exemplo.com' }) === 403, 'e-mail escrito à mão no cabeçalho: 403');
  ok(await com({ email: 'outro@exemplo.com' }) === 403, 'e-mail fora da lista: 403');
  ok(await com({ exp: -10 }) === 403, 'passe vencido: 403');
  ok(await com({ aud: ['OUTRO'] }) === 403, 'passe de outro aplicativo: 403');
  ok(await com({ iss: 'https://outra.cloudflareaccess.com' }) === 403, 'passe de outra equipe: 403');
  ok(await com({ chave: falso.privateKey }) === 403, 'assinatura falsa: 403');
  ok(await com({ alg: 'none' }) === 403, 'passe sem assinatura: 403');
  ok(await com({}) === 200, 'autorizado: 200');
  for (const m of ['POST', 'PUT', 'DELETE']) ok((await fetch(`http://127.0.0.1:${DA}/api/dados`, { method: m, headers: { 'cf-access-jwt-assertion': await passe() } })).status === 405, `${m} recusado: só leitura`);
  const v0 = await numeros(); ok(Object.values(v0.resumo).every(x => x === null), 'banco vazio: nenhum número inventado');

  console.log('Site e checkout');
  nav = await chromium.launch();
  const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };
  const erros = [], pjs = readFileSync(join(RAIZ, 'painel.js'), 'utf8'), corte = pjs.lastIndexOf('})();'); // o painel fecha tudo por dentro: só aqui no teste, uma janela para o estado dele
  const GANCHO = pjs.slice(0, corte) + 'window.P={get S(){return S},med,vazio,migrar,salvar,sincronizar,chaves,api};' + pjs.slice(corte);
  async function contexto(opc = {}) { // os endereços de verdade, servidos daqui; o que não é nosso não sai
    const c = await nav.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...opc });
    await c.route('**/*', async r => {
      const u = new URL(r.request().url()), pasta = { 'chavetemporada.com.br': LANDING, 'painelchave.com.br': RAIZ }[u.hostname], porta = { 'chave-coleta.jgg190310.workers.dev': CO, 'painel-servidor.jgg190310.workers.dev': PS }[u.hostname];
      if (porta) { const h = await r.request().allHeaders(); delete h.host; for (const k of Object.keys(h)) if (k.startsWith(':')) delete h[k]; const x = await fetch(`http://127.0.0.1:${porta}${u.pathname}${u.search}`, { method: r.request().method(), headers: h, body: r.request().postData() || undefined }); return r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: Buffer.from(await x.arrayBuffer()) }); }
      if (u.hostname === 'sdk.mercadopago.com') return r.fulfill({ contentType: 'text/javascript', body: 'window.MercadoPago=function(){return{bricks:()=>({create:async(a,b,c)=>{c.callbacks.onReady();return{getFormData:async()=>({token:"tok1234567890"}),unmount(){}}}})}}' });
      if (!pasta) return r.abort();
      let a = join(pasta, decodeURIComponent(u.pathname)); if (existsSync(a) && statSync(a).isDirectory()) a = join(a, 'index.html');
      return existsSync(a) ? r.fulfill({ contentType: TIPO[extname(a)] || 'application/octet-stream', body: u.pathname === '/painel.js' ? GANCHO : readFileSync(a) }) : r.fulfill({ status: 404, body: '' });
    });
    c.on('page', p => p.on('pageerror', e => erros.push(e.message)));
    return c;
  }
  const c1 = await contexto(), p1 = await c1.newPage();
  await p1.goto('https://chavetemporada.com.br/?utm_source=instagram&utm_medium=bio&utm_campaign=perfil');
  await p1.locator('[data-hero-cta]').click(); await p1.waitForURL(/comecar/);
  await espera(() => sql('SELECT COUNT(*) n FROM eventos')[0].n >= 4, 'visitas no banco');
  const ev = sql('SELECT * FROM eventos ORDER BY id');
  ok(ev.filter(e => e.nome === 'visita').length === 2 && ev.filter(e => e.entrada).length === 1, 'duas páginas, uma visita só');
  ok(ev.filter(e => e.nome === 'clique_principal').length === 1 && ev.every(e => e.origem === 'instagram' && e.aparelho === 'celular'), 'clique no botão, origem Instagram, celular');
  ok(new Set(ev.map(e => e.visitante)).size === 1 && !JSON.stringify(ev).includes('127.0.0.1'), 'uma pessoa só, sem IP guardado');
  await p1.fill('#email', 'maria@exemplo.com'); await p1.fill('#senha', 'casa na praia 9'); await p1.click('#add-zap'); await p1.fill('#zap', '31999998888'); await p1.click('#b1');
  await p1.locator('#f2').waitFor({ state: 'visible' });
  await espera(() => sql('SELECT * FROM clientes').length === 1, 'cadastro');
  let m = sql('SELECT * FROM clientes')[0]; ok(m.cadastro_em && !m.email && !m.whatsapp, 'antes de aceitar os termos: cadastro sem e-mail nem WhatsApp');
  await p1.click('#b2'); await p1.locator('#pronto').waitFor({ state: 'visible' });
  await espera(() => sql('SELECT * FROM clientes')[0].email, 'contato');
  m = sql('SELECT * FROM clientes')[0]; ok(m.email === 'maria@exemplo.com' && m.whatsapp === '31999998888' && m.origem === 'instagram', 'depois de assinar: contato e origem');
  const nao = await contexto(), p2 = await nao.newPage(), n0 = sql('SELECT COUNT(*) n FROM eventos')[0].n;
  await p2.goto('https://chavetemporada.com.br/?nao-contar'); await p2.goto('https://chavetemporada.com.br/oferta/'); await p2.waitForTimeout(800);
  ok(sql('SELECT COUNT(*) n FROM eventos')[0].n === n0, 'aparelho marcado com ?nao-contar não conta');
  const post = (corpo, h = {}) => fetch(`http://127.0.0.1:${CO}/v`, { method: 'POST', body: corpo, headers: { origin: 'https://chavetemporada.com.br', 'user-agent': 'Mozilla/5.0 Chrome', ...h } }).then(r => r.status);
  ok(await post('{"n":"visita"}', { origin: 'https://outro.com' }) === 403 && await post('{"n":"cadastro"}') === 400 && await post('x'.repeat(5000)) === 413 && await post('{"n":"visita"}', { 'user-agent': 'Googlebot' }) === 204, 'coleta recusa outro site, evento que não é do site e corpo grande; robô não conta');
  ok(sql('SELECT COUNT(*) n FROM eventos')[0].n === n0, 'nada disso entrou no banco');

  console.log('Painel');
  const c3 = await contexto(), p3 = await c3.newPage();
  await p3.goto('https://painelchave.com.br/?entrar=1&email=maria%40exemplo.com');
  await p3.locator('dialog input[type=password]').first().fill('casa na praia 9'); await p3.locator('dialog button[type=submit]').first().click();
  await espera(async () => sql("SELECT COUNT(*) n FROM eventos WHERE nome = 'login'")[0].n === 1, 'login');
  ok(sql("SELECT COUNT(*) n FROM uso WHERE ferramenta = 'inicio'")[0].n === 1, 'login e tela aberta contados');
  // casa, calendário e reserva pelo próprio estado do painel; o segundo envio espera os 10 minutos, então o relógio anda
  await p3.evaluate(() => { const { S, med, migrar, vazio, salvar, sincronizar } = P; S.imoveis.push({ ...migrar({ ...vazio(), imoveis: [{ id: 'i1', nome: 'Casa Secreta' }] }).imoveis[0], calendarios: [{ id: 'c1', url: 'https://www.airbnb.com.br/x.ics', canal: 'airbnb' }] }); S.reservas.push({ id: 'r1', imovel: 'i1', hospede: 'Hospede Sigiloso', canal: 'direto', entrada: '2027-01-05', saida: '2027-01-08', total: 987.65, recebido: 0, taxa: 0, pessoas: 2, status: 'confirmada' }); S.perfil.nome = 'Maria Teste'; med.em = 0; return salvar().then(() => sincronizar()); });
  await espera(() => sql('SELECT * FROM clientes')[0].casas === 1, 'contagens');
  m = sql('SELECT * FROM clientes')[0]; ok(m.calendarios === 1 && m.reservas === 1 && m.nome === 'Maria Teste' && m.primeira_casa_em && m.primeiro_calendario_em, 'casa, calendário, reserva e nome');
  ok(sql("SELECT nome FROM eventos WHERE nome IN ('imovel_cadastrado','calendario_conectado','reserva_criada')").length === 3, 'os três eventos do painel');
  const banco = JSON.stringify(['eventos', 'clientes', 'uso', 'assinaturas', 'ligacoes', 'pagamentos'].map(t => sql(`SELECT * FROM ${t}`)));
  ok(!/Secreta|Sigiloso|987|2027-01-05|casa na praia/.test(banco), 'nada de casa, hóspede, valor, data ou senha no banco');
  const conta = m.conta, serv8 = (o, corpo = {}) => fetch(`http://127.0.0.1:${PS}/cofre/${conta}/medida`, { method: 'POST', headers: { 'content-type': 'application/json', ...o }, body: JSON.stringify(corpo) }).then(r => r.status);
  ok(await serv8({ 'x-cofre-auth': 'errada-'.repeat(7) }, { contato: { nome: 'Invasor' } }) === 403 && sql('SELECT nome FROM clientes')[0].nome === 'Maria Teste', 'sem a senha da conta ninguém escreve nela');
  ok(erros.length === 0, 'nenhum erro de script nas páginas ' + erros.join(' | '));

  console.log('Mercado Pago');
  const sub = (id, valor, criada, primeira, extra = {}) => subs.push({ id, status: 'authorized', reason: 'Chave: mensalidade', external_reference: 'ref-' + id, auto_recurring: { transaction_amount: valor, start_date: iso(primeira) }, date_created: iso(criada), last_modified: iso(0), next_payment_date: iso(primeira > 0 ? primeira : primeira + 30), ...extra });
  const pag = (id, s, valor, d, status, extra = {}) => pags.push({ id, status, status_detail: status === 'rejected' ? 'cc_rejected_insufficient_amount' : 'accredited', currency_id: 'BRL', external_reference: 'ref-' + s, transaction_amount: valor, transaction_amount_refunded: 0, date_created: iso(d), date_approved: status === 'rejected' ? null : iso(d), date_last_updated: iso(d), ...extra });
  sub('pagante1', 79.9, -40, -25); pag(1, 'pagante1', 79.9, -25, 'approved'); sub('pagante2', 49.9, -20, -3); pag(2, 'pagante2', 49.9, -3, 'approved');
  sub('recusada', 109.9, -18, -2); pag(3, 'recusada', 109.9, -2, 'rejected'); sub('acabando', 49.9, -13, 2);
  sub('cancelada', 119.9, -30, -15, { status: 'cancelled', last_modified: iso(-1) }); pag(4, 'cancelada', 119.9, -15, 'approved');
  sub('devolvida', 49.9, -22, -4); pag(5, 'devolvida', 49.9, -4, 'refunded', { transaction_amount_refunded: 49.9 });
  sub('teste1real', 1, -5, -4); subs.push({ id: 'alheia', reason: 'Academia', status: 'authorized', auto_recurring: { transaction_amount: 99 }, date_created: iso(-3) }); pag(6, 'alheia', 99, -1, 'approved');
  await conferir();
  let d = await numeros();
  assert.deepEqual([d.resumo.pagantes, d.resumo.mrr, d.resumo.testes[0], d.resumo.cancelamentos[0]], [[2, 2], [129.8, 199.8], 2, 1]); ok(true, 'pagantes 2 (antes 2), receita mensal 129,80 (antes 199,80), testes 2, cancelamento 1');
  ok(d.financeiro.recebido[0] === 49.9 && d.financeiro.recusado[0] === 109.9 && d.financeiro.devolvido === 49.9, 'recebido 49,90, recusado 109,90, devolvido 49,90');
  ok(!JSON.stringify(d).includes('Academia') && d.financeiro.pagamentos.length === 3, 'cobrança que não é do Chave fica fora');
  ok(d.alertas.some(a => /recusado: 1/.test(a.texto)) && d.alertas.some(a => /acabando.*1 cliente/.test(a.texto)), 'alertas de recusa e de teste acabando');
  ok(d.clientes.find(c => c.nome === 'Maria Teste').situacao === 'teste', 'a assinatura do checkout está ligada à cliente certa');
  ok(d.funil.map(f => f.n).slice(1).join() === '1,1,1,1,0', 'funil 1, 1, 1, 1, 0');
  await conferir(); const d2 = await numeros(); ok(JSON.stringify(d2.financeiro) === JSON.stringify(d.financeiro), 'conferir de novo não soma em dobro');
  mpFora = true; await conferir(); d = await numeros(); ok(d.alertas.some(a => /Mercado Pago: fonte parada/.test(a.texto)) && d.resumo.mrr[0] === 129.8, 'Mercado Pago fora: alerta, e os números antigos ficam'); mpFora = false; await conferir();

  console.log('Telas');
  sql(`INSERT INTO eventos (em, dia, nome, visitante, entrada, pagina, origem, cidade, aparelho) SELECT 0, date('${dia(0)}', '-' || (value % 6) || ' day'), 'visita', 'v' || (value % 37), value % 2, '/', CASE value % 4 WHEN 0 THEN 'instagram' WHEN 1 THEN 'direto' WHEN 2 THEN 'olx' ELSE 'anuncio' END, 'Belo Horizonte, MG', CASE value % 3 WHEN 0 THEN 'computador' ELSE 'celular' END FROM (WITH RECURSIVE s(value) AS (SELECT 1 UNION ALL SELECT value + 1 FROM s WHERE value < 160) SELECT value FROM s)`);
  sql(`INSERT INTO clientes (conta, nome, email, casas, cadastro_em, ultimo_acesso, origem) VALUES ('x1', '<img src=x onerror=alert(1)>', '=cmd()@x.com', 3, ${Date.now() - 20 * DIA}, ${Date.now() - 9 * DIA}, 'olx')`);
  d = await numeros(); ok(d.site.origens.every(o => o.n > 0), 'origem sem visita não aparece');
  for (const [nome, o] of [['celular', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['computador', { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 }]]) {
    const c = await nav.newContext({ ...o, extraHTTPHeaders: { 'cf-access-jwt-assertion': await passe() } }), p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message)); p.on('console', x => { if (x.type() === 'error' && !/fonts\.g|ERR_|Failed to load/.test(x.text())) er.push(x.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(`http://127.0.0.1:${DA}/`); await p.locator('.nums').waitFor();
    for (const t of ['geral', 'funil', 'site', 'clientes', 'uso', 'financeiro', 'curso', 'instagram', 'anuncios']) {
      await p.locator(`nav [data-t=${t}]`).click(); await p.locator('#v h1').waitFor();
      const larg = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(larg <= 0, `${nome}/${t} vaza ${larg}px`);
      await p.screenshot({ path: join(PRINTS, `${nome}-${t}.png`), fullPage: true });
    }
    await p.locator('nav [data-t=clientes]').click(); await p.fill('[data-f=q]', 'maria'); ok(await p.locator('.cli tbody tr').count() === 1, `${nome}: busca por nome`);
    await p.fill('[data-f=q]', ''); await p.selectOption('[data-f=sit]', 'parado'); ok(await p.locator('.cli tbody tr').count() === 1 && await p.locator('.cli img').count() === 0, `${nome}: filtro de parados; nome com código não roda`);
    const [arq] = await Promise.all([p.waitForEvent('download'), p.click('[data-csv]')]), csv = readFileSync(await arq.path(), 'utf8'); ok(csv.includes("'=cmd()@x.com"), `${nome}: CSV sai e não executa fórmula`);
    for (const k of ['hoje', 'd30', 'mes', 'd7']) { const r = p.waitForResponse(/api\/dados/); await p.click(`[data-p=${k}]`); assert.equal((await r).status(), 200); }
    ok(er.length === 0, `${nome}: nove telas sem erro e sem vazar da largura ${er.join(' | ')}`);
    await c.close();
  }

  console.log('Quem fica fora e quem vai embora');
  sql(`UPDATE clientes SET interno = 1 WHERE conta = 'x1'`); d = await numeros(dia(-29)); ok(!d.clientes.some(c => c.origem === 'olx'), 'conta interna some de tudo');
  const a = await p3.evaluate(async () => { const k = await P.chaves(); return P.api(`/cofre/${k.id}`, { metodo: 'DELETE', auth: k.auth }); });
  ok(a.ok && !JSON.stringify([sql('SELECT * FROM clientes'), sql('SELECT * FROM eventos'), sql('SELECT * FROM assinaturas')]).match(/maria|31999998888/i) && !sql(`SELECT 1 FROM clientes WHERE conta = '${conta}'`).length, 'apagar a conta tira o contato do dashboard');
  await conferir(); ok(!sql(`SELECT 1 FROM assinaturas WHERE conta = '${conta}'`).length, 'e a conferência seguinte não traz de volta');
  console.log(`\nTudo certo: ${feitos} conferências. Prints em ${PRINTS}`);
} catch (e) { console.error('\nFALHOU:', e.message, '\n', e.stack?.split('\n').slice(1, 4).join('\n')); process.exitCode = 1; }
finally { await nav?.close(); fim(); process.exit(process.exitCode || 0); }
