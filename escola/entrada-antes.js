/* A entrada da Escola: decide, antes de a página aparecer, se ela abre e de que jeito.
   cheia: a primeira vez neste aparelho. A pessoa gira a chave e a câmera atravessa a casa até a página.
   curta: nas outras vezes, uns 3 segundos, sozinha: a chave entra, gira, e a luz da porta abre a página.
   Aparece uma vez por visita, só para quem abre pelo Início: um link para uma aula vai direto para a aula.
   Quem pediu menos movimento no aparelho, ou está economizando dados, também vai direto. */
(d => {
  try {
    const h = location.hash, c = navigator.connection, lenta = !!c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const viu = sessionStorage.getItem('escola-chave:entrou'), conhece = localStorage.getItem('escola-chave:conhece');
    if (h !== '#entrada' && (viu || lenta || (h && h !== '#inicio'))) return;
    d.classList.add('entrando'); if (conhece && h !== '#entrada') d.classList.add('curta');
  } catch (e) { d.classList.remove('entrando', 'curta'); }
})(document.documentElement);
