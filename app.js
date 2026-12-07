'use strict';
(() => {
  const entry = document.querySelector('#entry');
  const directory = document.querySelector('#directory');
  const back = document.querySelector('#back');
  const progress = document.querySelector('#progress');
  const params = new URLSearchParams(location.search);
  // Neither an entry flag nor a hidden control grants privileges.
  const unsupportedEntry = ['admin', 'user'].includes(params.get('avaEntry'));
  if (unsupportedEntry) {
    entry.replaceChildren();
    const title = document.createElement('h1');
    title.textContent = '此功能尚未啟用';
    entry.append(title);
  }
  document.querySelector('#basics')?.addEventListener('submit', event => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    entry.hidden = true;
    directory.hidden = false;
    back.hidden = false;
    progress.textContent = '2 / 5';
    directory.querySelector('h1').focus({preventScroll:true});
  });
  back.addEventListener('click', () => {
    directory.hidden = true;
    entry.hidden = false;
    back.hidden = true;
    progress.textContent = '';
  });
  document.querySelector('#admin').addEventListener('click', () => {
    document.querySelector('#admin-message').hidden = false;
  });
})();
