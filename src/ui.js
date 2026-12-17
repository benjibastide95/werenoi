// Interface : choix du son à l'entrée, bouton son, liste des disques, fenêtre des titres.
import { audio, lookup, TRACKS } from './audio.js';
import { DISCS } from './ribbon.js';

const $ = (s, r = document) => r.querySelector(s);
const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

export function initUI({ enter, goDisc, pause }) {
  // Entrée
  const gate = $('#seuil');
  const go = (son) => { enter(son); gate.classList.add('parti'); setTimeout(() => { gate.hidden = true; }, 700); };
  $('#avec').addEventListener('click', () => go(true)); $('#sans').addEventListener('click', () => go(false));

  // Bouton son, avec un vrai niveau sonore
  const son = $('#son'), bars = [...son.querySelectorAll('i')], label = $('#son span'); let shown = null;
  son.addEventListener('click', () => { audio.stop(); audio.set(!audio.on); });

  // Les six disques : la ligne active s'étire, les autres restent écrasées
  const ol = $('#disques'), rows = DISCS.map((d, j) => {
    const li = make('li'), b = make('button'), t = make('span', 'title'), y = make('span', 'an', d.an);
    t.dataset.t = d.t; t.dataset.flat = ''; b.setAttribute('aria-label', `${d.t}, ${d.an}`); b.append(t, y); li.append(b); ol.append(li);
    b.addEventListener('click', () => goDisc(j)); return b;
  });
  let disc = -1;
  const txt = $('#infos p'), heard = $('#infos b'), mot = $('#infos span');

  // Tous les titres d'un disque, chacun écoutable
  const dlg = $('#titres'), list = $('#titres ol'), cache = new Map();
  let opened = 0;
  const open = async (j) => {
    const d = DISCS[j], mine = ++opened; $('#titres h2').textContent = `${d.t}, ${d.an}`; list.replaceChildren(make('li', 'vide', 'Je charge les titres…')); dlg.showModal(); pause(true);
    try {
      if (!cache.has(j)) cache.set(j, (await lookup(`id=${d.album}&entity=song`)).filter((x) => x.wrapperType === 'track' && x.previewUrl));
      if (mine !== opened) return;
      list.replaceChildren(...cache.get(j).map((s) => {
        const li = make('li'), b = make('button'); b.append(make('i'), make('span', '', s.trackName)); b.setAttribute('aria-pressed', 'false'); li.append(b);
        b.addEventListener('click', () => (b.getAttribute('aria-pressed') === 'true' ? audio.stop() : audio.play(s.previewUrl, s.trackName, (x) => b.setAttribute('aria-pressed', x)))); return li;
      })); list.scrollTop = 0;
    } catch { if (mine === opened) list.replaceChildren(make('li', 'vide', 'Apple Music ne répond pas. Vérifie ta connexion, puis rouvre la liste.')); }
  };
  $('#voir').addEventListener('click', () => open(Math.max(0, disc)));
  $('#fermer').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { opened++; audio.stop(); pause(false); });

  return {
    frame(j, a) {
      if (j !== disc) {
        disc = j; rows.forEach((b, n) => (n === j ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
        txt.textContent = DISCS[j].txt; heard.textContent = TRACKS['d' + j][1];
      }
      const m = a.on ? 'En écoute' : 'Extrait'; if (mot.textContent !== m) mot.textContent = m;
      const live = a.on || a.soloName; bars.forEach((b, n) => { b.style.transform = `scaleY(${live ? Math.max(0.12, a.bands[n]) : 0.12})`; });
      const s = live ? a.now || 'Son activé' : 'Son coupé';
      if (s !== shown) { shown = s; label.textContent = s; son.setAttribute('aria-pressed', a.on); son.setAttribute('aria-label', a.on ? `Couper le son. ${s}` : 'Activer le son'); }
    },
  };
}
