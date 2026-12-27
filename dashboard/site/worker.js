/** Dashboard interno da Chave (Cloudflare Worker "chave-dashboard"). Só leitura: aqui não existe rota que grave. */
import { quemE } from './acesso.js';
import { montar } from './numeros.js';
import pagina from './pagina.html';

const FIXOS = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const ehDia = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export default {
  async fetch(req, env) {
    const email = await quemE(req, env), url = new URL(req.url);
    if (!email) return new Response('Acesso só para pessoas autorizadas.', { status: 403, headers: { ...FIXOS, 'content-type': 'text/plain; charset=utf-8' } });
    if (req.method !== 'GET') return new Response('Só leitura.', { status: 405, headers: FIXOS });
    if (url.pathname === '/api/dados') {
      const de = url.searchParams.get('de'), ate = url.searchParams.get('ate');
      if (!ehDia(de) || !ehDia(ate) || de > ate || Date.parse(ate) - Date.parse(de) > 400 * 864e5) return Response.json({ erro: 'Período inválido.' }, { status: 400, headers: FIXOS });
      try { return Response.json({ ...(await montar(env, de, ate)), email }, { headers: FIXOS }); }
      catch (e) { console.error(e); return Response.json({ erro: 'O banco não respondeu. Tente de novo em instantes.' }, { status: 500, headers: FIXOS }); }
    }
    if (url.pathname !== '/') return new Response('Não encontrado.', { status: 404, headers: FIXOS });
    const n = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    return new Response(pagina.replaceAll('__NONCE__', n), { headers: { ...FIXOS, 'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; script-src 'nonce-${n}'; style-src 'nonce-${n}' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` } });
  },
};
