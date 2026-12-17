// Chaque titre prend la forme de ce qu'il nomme : lettres étirées une à une dans des rectangles.
const gap = 0.012, WIDE = { I: 0.42, M: 1.2, W: 1.3, ' ': 0.3 };
const row = (txt, x, w, rect) => {
  const n = txt.length, ws = [...txt].map((c) => WIDE[c] || 1), u = (w - gap * (n - 1)) / ws.reduce((a, b) => a + b, 0);
  let at = x;
  return [...txt].map((c, i) => { const cw = ws[i] * u, out = [c, at, cw, ...rect(i, n)]; at += cw + gap; return out; }).filter((p) => p[0] !== ' ');
};
// r : largeur/hauteur du dessin [écran large, téléphone] — l : [lettre, x, largeur, y, hauteur, ancrage]
const SHAPES = {
  WERENOI: { r: [6.2, 2.6], l: () => row('WERENOI', 0, 1, () => [0, 1, 'b']) },
  MONTREUIL: { r: [5, 4.6], l: () => row('MONTREUIL', 0, 1, () => [0, 1, 'b']) },
  'CARRÉ': { r: [1, 1], l: () => [...row('CAR', 0, 1, () => [0, 0.494, 'b']), ...row('RÉ', 0, 1, () => [0.506, 0.494, 't'])] },
  PYRAMIDE: { r: [3.7, 2.1], l: () => row('PYRAMIDE', 0, 1, (i, n) => { const h = [0.28, 0.52, 0.76, 1][Math.min(i, n - 1 - i)]; return [1 - h, h, 'b']; }) },
  'DIAMANT NOIR': { r: [1.22, 1.22], l: () => [
    ...row('DIAMANT', 0, 1, (i) => { const h = [0.17, 0.3, 0.42, 0.49][Math.min(i, 6 - i)]; return [0.494 - h, h, 'b']; }),
    ...row('NOIR', 0.15, 0.7, (i) => { const h = [0.3, 0.494][Math.min(i, 3 - i)]; return [0.506, h, 't']; })] },
};

const line = (txt) => ({ r: [12, 9], l: () => row(txt, 0, 1, () => [0, 1, 'b']) }); // une simple ligne, étirée par le CSS

export function drawTitles() {
  const c = document.createElement('canvas').getContext('2d');
  const draw = () => document.querySelectorAll('.title').forEach((el) => {
    const flat = 'flat' in el.dataset, s = flat ? line(el.dataset.t) : SHAPES[el.dataset.t]; if (!s) return;
    const r = s.r[innerWidth / innerHeight < 0.85 ? 1 : 0], H = 1000, W = H * r;
    if (!flat) el.style.aspectRatio = r;
    const parts = s.l().map(([ch, x, w, y, h, o]) => {
      c.font = '900 200px Archivo'; const m = c.measureText(ch);
      const l = -m.actualBoundingBoxLeft, rr = m.actualBoundingBoxRight, up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent;
      const sx = (w * W) / (rr - l), sy = (h * H) / (up + dn);
      return { ch, tf: `translate(${x * W - l * sx} ${y * H + up * sy}) scale(${sx} ${sy})`, or: `${(x + w / 2) * W} ${(o === 'b' ? y + h : y) * H}` };
    });
    const known = el.querySelector('svg');
    if (known) {
      known.setAttribute('viewBox', `0 0 ${W} ${H}`);
      known.querySelectorAll('g').forEach((g, i) => { g.dataset.svgOrigin = parts[i].or; g.firstChild.setAttribute('transform', parts[i].tf); });
      return;
    }
    if (/^H\d/.test(el.tagName)) el.setAttribute('aria-label', el.dataset.t);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" preserveAspectRatio="none">${parts.map((p) => `<g data-svg-origin="${p.or}"><text transform="${p.tf}">${p.ch}</text></g>`).join('')}</svg>`;
  });
  draw(); addEventListener('resize', draw);
}
