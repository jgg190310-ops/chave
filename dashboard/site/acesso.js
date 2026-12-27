/* Quem entra. O Cloudflare Access pede o e-mail e a segunda etapa antes de o pedido chegar aqui; ainda assim, este servidor
   confere de novo a assinatura do passe, para quem é, a validade e se o e-mail está na lista. Faltou configurar: ninguém entra. */
const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const parte = s => JSON.parse(new TextDecoder().decode(deB64(s)));
let chaves = { de: '', em: 0, lista: [] };

async function chaveDe(equipe, kid) {
  const achar = () => chaves.de === equipe && chaves.lista.find(k => k.kid === kid);
  if (!achar() || Date.now() - chaves.em > 3600e3) {
    if (chaves.de === equipe && Date.now() - chaves.em < 30e3) return null; // chave desconhecida em sequência: não martela o Access
    const r = await fetch(`${equipe}/cdn-cgi/access/certs`);
    if (!r.ok) throw new Error('sem as chaves do Access');
    chaves = { de: equipe, em: Date.now(), lista: (await r.json()).keys || [] };
  }
  const j = achar();
  return j ? crypto.subtle.importKey('jwk', { kty: j.kty, n: j.n, e: j.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']) : null;
}

export async function quemE(req, env) {
  const equipe = String(env.EQUIPE || '').replace(/\/+$/, ''), pode = String(env.EMAILS_AUTORIZADOS || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
  if (!equipe || !env.PUBLICO || !pode.length) return null;
  const passe = req.headers.get('cf-access-jwt-assertion') || '', p = passe.split('.');
  if (p.length !== 3 || passe.length > 8192) return null;
  try {
    const cab = parte(p[0]), c = parte(p[1]), agora = Date.now() / 1000;
    if (cab.alg !== 'RS256' || c.iss !== equipe || ![].concat(c.aud).includes(env.PUBLICO)) return null;
    if (!(c.exp > agora) || (c.nbf && c.nbf > agora + 60)) return null;
    const k = await chaveDe(equipe, cab.kid);
    if (!k || !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, deB64(p[2]), new TextEncoder().encode(`${p[0]}.${p[1]}`)))) return null;
    const email = String(c.email || '').toLowerCase();
    return pode.includes(email) ? email : null;
  } catch (e) { return null; }
}
