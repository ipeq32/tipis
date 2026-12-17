(() => {
  let tercih, bantKapali;
  try {
    tercih = localStorage.getItem('tipis-tema');
    bantKapali = localStorage.getItem('tipis-dil-bandi');
  } catch {}
  const sistem = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const kok = document.documentElement;
  kok.dataset.theme = ['light', 'dark'].includes(tercih) ? tercih : sistem;
  const dil = (navigator.languages?.[0] || navigator.language || 'tr').split('-')[0];
  if (!bantKapali && (dil === 'tr' ? 'tr' : 'en') !== kok.lang) kok.dataset.dilOner = '';
})();
