// Sobe os vídeos da Escola Chave para o servidor e avisa o painel. Um comando só, e pode repetir quando quiser:
//
//   cd servidor
//   npx wrangler login                          (só na primeira vez)
//   node sobe-videos.mjs ~/Downloads/videos     (a pasta com 1-1.mp4, 6-3.mp4, abertura.mp4…)
//
// Cada <aula>.mp4 da pasta vai para o Workers KV (binding VIDEOS), com o tamanho e o sha256. No fim, a chave `lista.json` do KV
// diz quais aulas já têm vídeo: a Escola do painel lê essa lista ao abrir (GET /escola/lista) e a aula passa a aparecer em vídeo
// sozinha, com a legenda certa. Não precisa mexer em código nem publicar nada. Os vídeos nunca vão para o git (o curso é pago).
//
// --mostra        só diz o que faria, sem subir nada
// --local PASTA   sobe para o KV do `wrangler dev --persist-to PASTA` (teste no computador)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const arg = process.argv.slice(2), mostra = arg.includes('--mostra'), iL = arg.indexOf('--local'), local = iL >= 0 ? arg[iL + 1] : '';
const pasta = arg.find((a, i) => !a.startsWith('--') && i !== iL + 1 || (i === 0 && !a.startsWith('--')));
if (!pasta) { console.log('Diga a pasta dos vídeos: node sobe-videos.mjs ~/Downloads/videos'); process.exit(1); }
const AQUI = dirname(fileURLToPath(import.meta.url)), ONDE = local ? ['--local', '--persist-to', local] : ['--remote'];
const wrangler = (...a) => execFileSync('npx', ['wrangler', 'kv', 'key', ...a, '--binding', 'VIDEOS', ...ONDE], { cwd: AQUI, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });

// os nomes que o servidor aceita são os da lista VIDEOS do worker.js
const w = readFileSync(join(AQUI, 'worker.js'), 'utf8'), m = /const VIDEOS = (\[[\s\S]*?\]);/.exec(w);
if (!m) throw new Error('não achei a lista VIDEOS no worker.js');
const aceitos = [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map(x => x[1]);
// estes já tinham um vídeo antes da lista: o novo só passa a valer daqui a 1 hora, quando a cópia antiga sai da borda da Cloudflare
const JA_TINHA = ['abertura', '1-1', '2-1', '3-2', '4-2', '5-2', '6-2'], ESPERA = 3700;

const arqs = readdirSync(pasta).filter(f => f.endsWith('.mp4')).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true }));
const fila = arqs.map(f => ({ f, id: f.slice(0, -4), b: readFileSync(join(pasta, f)) }));
const estranhos = fila.filter(x => !aceitos.includes(x.id)).map(x => x.f), grandes = fila.filter(x => x.b.length > 25 * 1024 * 1024).map(x => x.f), quebrados = fila.filter(x => x.b.subarray(4, 8).toString('latin1') !== 'ftyp').map(x => x.f);
if (!fila.length) { console.log('Nenhum .mp4 em', pasta); process.exit(1); }
if (estranhos.length || grandes.length || quebrados.length) {
  if (estranhos.length) console.log('Nome que o servidor não conhece:', estranhos.join(', '));
  if (grandes.length) console.log('Passa de 25 MB, o limite do KV:', grandes.join(', '));
  if (quebrados.length) console.log('Não parece um vídeo inteiro:', quebrados.join(', '));
  console.log('Nada foi enviado.'); process.exit(1);
}
let lista = {};
if (!mostra) {
  let t = ''; try { t = wrangler('get', 'lista.json', '--text'); } catch (e) { t = `${e.stdout || ''}${e.stderr || ''}`; if (!/not found|10009/i.test(t)) { console.log('Não consegui ler a lista que está no servidor. Nada foi enviado. O wrangler disse:\n' + t.trim().slice(-600)); process.exit(1); } }
  try { const d = JSON.parse(t); if (d && typeof d === 'object' && !Array.isArray(d)) lista = d; } catch (e) { console.log('Ainda não há lista no servidor: começo uma nova.'); }
}

const tmp = mkdtempSync(join(tmpdir(), 'escola-')); let n = 0;
try {
  for (const { f, id, b } of fila) {
    const sha = createHash('sha256').update(b).digest('hex'), meta = JSON.stringify({ type: 'video/mp4', tam: b.length, sha });
    console.log(`${++n} de ${fila.length}  ${f}  ${(b.length / 1048576).toFixed(1)} MB`);
    if (mostra) continue;
    wrangler('put', `${id}.mp4`, '--path', join(pasta, f), '--metadata', meta);
    lista[id] = Math.floor(Date.now() / 1000) + (JA_TINHA.includes(id) && !local ? ESPERA : 0);
    writeFileSync(join(tmp, 'lista.json'), JSON.stringify(lista)); // a lista sobe a cada vídeo: se a internet cair no meio, o que já subiu vale
    wrangler('put', 'lista.json', '--path', join(tmp, 'lista.json'));
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
console.log(mostra ? 'Só mostrei. Nada foi enviado.' : `Pronto: ${n} ${n === 1 ? 'vídeo enviado' : 'vídeos enviados'}. Em até 5 minutos as aulas aparecem em vídeo no painel; as que trocaram de vídeo, em cerca de 1 hora.`);
