// Prefer English on a first visit. An explicit link or a choice in the
// header wins over the stored preference, even with storage disabled.
(() => {
  const ko = document.documentElement.lang === 'ko';
  const current = ko ? 'ko' : 'en';
  const u = new URL(location.href);
  const value = u.searchParams.get('lang');
  const name = u.pathname.split('/').pop().replace(/(\.ko)?\.html$/, '') || 'index';
  if(!['index','history','features','kingsmere','guide','room-253'].includes(name)) return;
  const page = lang => name + (lang === 'ko' ? '.ko' : '') + '.html';
  let wanted = current;
  try {
    if (value === 'ko' || value === 'en') {
      wanted = value;
      localStorage.setItem('trr-language', value);
    } else if (!ko && localStorage.getItem('trr-language') === 'ko') wanted = 'ko';
    else if (ko) localStorage.setItem('trr-language', 'ko');
  } catch { if(value === 'ko' || value === 'en') wanted = value; }
  if (wanted !== current) {
    location.replace(page(wanted) + u.search + u.hash);
    return;
  }
  if (value === current) {
    u.searchParams.delete('lang');
    try { history.replaceState(null, '', u.href); } catch {}
  }
  document.addEventListener('DOMContentLoaded', () => {
    const selector = document.querySelector('.language');
    const other = ko ? 'en' : 'ko';
    const sync = () => {
      const params = new URLSearchParams(location.search);
      params.set('lang',other);
      selector.href = page(other) + '?' + params + location.hash;
    };
    sync();
    selector.addEventListener('click',sync);
    selector.addEventListener('focus',sync);
    selector.addEventListener('pointerenter',sync);
    window.addEventListener('hashchange',sync);
  });
})();
