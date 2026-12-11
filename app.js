/* Atelier musique — accueil et navigation entre sous-apps.
   Ajouter une sous-app : créer app-xxx.js qui appelle M.register({...}),
   l'ajouter dans index.html (balise <script>) et dans la liste CORE de sw.js. */
'use strict';
{
const $ = s => document.querySelector(s);
let cleanup = null, current = null;

M.toast = (t, ms = 2400) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); };

/* styles propres à chaque sous-app */
for (const a of M.apps) if (a.css) document.head.append(M.el('style', { text: a.css }));

function renderHub() {
  $('#tiles').replaceChildren(
    ...M.apps.map(a => {
      const best = a.badge ? a.badge() : '';
      const t = M.el('button', { class: 'tile', style: `background:${a.color}`, onclick: () => { location.hash = a.id; } },
        best ? M.el('span', { class: 'best', text: best }) : null,
        M.el('b', { text: a.title }), M.el('span', { text: a.desc }));
      if (a.icon) { const i = M.el('span', { class: 'ic' }); i.innerHTML = a.icon; t.prepend(i); } // icône = SVG fixe écrit dans le code
      return t;
    }),
    M.el('div', { class: 'tile soon' }, M.el('span', { text: 'D’autres exercices viendront ici' }))
  );
  document.querySelectorAll('#nota button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'fr') === M.prefs.fr));
}
document.querySelectorAll('#nota button').forEach(b => b.onclick = () => { M.prefs.fr = b.dataset.v === 'fr'; M.savePrefs(); renderHub(); });

async function route() {
  const id = location.hash.slice(1), app = M.apps.find(a => a.id === id);
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  $('#body').replaceChildren(); $('#topx').replaceChildren();
  current = app || null;
  if (!app) { $('#app').hidden = true; $('#hub').hidden = false; renderHub(); return; }
  $('#hub').hidden = true; $('#app').hidden = false; $('#apptitle').textContent = app.title;
  await M.ready;
  if (current !== app) return;
  cleanup = app.mount($('#body'), { top: $('#topx'), toast: M.toast }) || null;
}
$('#home').onclick = () => { location.hash = ''; };
addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
