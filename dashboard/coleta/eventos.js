// Os nomes de evento, iguais em tudo (site, painel, vendas). Nome fora daqui não entra no banco.
export const DO_SITE = ['visita', 'clique_principal', 'clique_whatsapp', 'checkout'];
// do painel e das vendas, escritos só pelo servidor: cadastro, login, imovel_cadastrado, calendario_conectado, reserva_criada
export const FERRAMENTAS = ['inicio', 'calendario', 'reservas', 'assistente', 'tarefas', 'financeiro', 'modelo3d', 'ajustes', 'vendas', 'escola'];

const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
export const limpo = txt;
export const diaDe = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10); // Brasília

/* De onde a pessoa veio. A UTM manda; sem ela, o endereço de onde veio e o aplicativo aberto.
   fbclid sozinho NÃO é anúncio: o Instagram e o Facebook põem em todo link, pago ou não. */
export function origemDe({ utm_source = '', utm_medium = '', gclid = false, ind = false, ref = '', app = '' } = {}) {
  const f = String(utm_source).toLowerCase(), m = String(utm_medium).toLowerCase(), r = String(ref).toLowerCase();
  if (/^(anuncio|anuncios|ads?|cpc|cpm|ppc|paid.*|pago|patrocinado)$/.test(m) || gclid === true) return 'anuncio';
  if (ind === true) return 'indicacao';
  const casa = t => (/(^|\.)(instagram\.com)$|^(ig|instagram)$/.test(t) ? 'instagram' : /(^|\.)(facebook\.com|fb\.com|fb\.me)$|^(fb|facebook)$/.test(t) ? 'facebook'
    : /(^|\.)olx\.com\.br$|^olx$/.test(t) ? 'olx' : /(^|\.)(whatsapp\.com|wa\.me)$|^(whatsapp|wa|zap)$/.test(t) ? 'whatsapp' : /(^|\.)google\.[a-z.]{2,6}$|^google$/.test(t) ? 'google' : '');
  if (f) return casa(f) || 'outros';
  return casa(r) || (app === 'instagram' || app === 'facebook' ? app : '') || (r ? 'outros' : 'direto');
}
