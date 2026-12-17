// Moteur sonore. Extraits officiels d'Apple Music (30 s), lus en direct : aucun fichier n'est stocké ici.
// Chaque morceau passe par un filtre passe-bas : loin = étouffé (« dans la pièce d'à côté »), près = clair.
export const TRACKS = {
  solitaire: [1670099491, 'Solitaire'], carre: [1677622185, 'Chemin d’or'], pyramide: [1771385242, 'Chemin de diamant'], diamant: [1810779106, 'Poney'],
  d0: [1670098847, 'Jamal'], d1: [1677620766, 'Laboratoire'], d2: [1707807608, 'Tu connais'], d3: [1771383805, 'Pyramide (feat. Damso)'], d4: [1773773436, 'Pétunias'], d5: [1810779414, 'Triple V'],
};
const API = 'https://itunes.apple.com/lookup?country=FR&';
export const lookup = async (q) => { const r = await fetch(API + q); if (!r.ok) throw new Error('Apple ' + r.status); return (await r.json()).results; };
export const info = lookup('id=' + Object.values(TRACKS).map((t) => t[0]).join(',')).then((l) => new Map(l.map((x) => [x.trackId, x])));
info.catch(() => {});

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const SHUT = 430, OPEN = 19000;
let ctx = null, bus, conv, ana, master, rain, bins, hit = 0, lastHit = 0, peak = 0.4, low = 0.1, total = 0;
const T = {}; // morceaux déjà branchés
const solo = { el: null, g: null, name: null, cb: null };

const chain = (url, loop) => {
  const el = new Audio(); el.crossOrigin = 'anonymous'; el.loop = loop; el.preload = 'auto'; el.src = url;
  const g = ctx.createGain(); g.gain.value = 0; const src = ctx.createMediaElementSource(el);
  return { el, g, src };
};
const branch = (key) => {
  const t = (T[key] = { wait: true, v: 0, idle: 0 });
  info.then((m) => {
    const d = m.get(TRACKS[key][0]); if (!d?.previewUrl) return;
    Object.assign(t, chain(d.previewUrl, true));
    t.f1 = ctx.createBiquadFilter(); t.f2 = ctx.createBiquadFilter(); t.pan = ctx.createStereoPanner(); t.wet = ctx.createGain();
    for (const f of [t.f1, t.f2]) { f.type = 'lowpass'; f.frequency.value = SHUT; f.Q.value = 0.9; }
    t.wet.gain.value = 0;
    t.src.connect(t.f1).connect(t.f2).connect(t.g).connect(t.pan).connect(bus); t.pan.connect(t.wet).connect(conv); t.wait = false;
  }).catch(() => {});
  return t;
};

export const audio = {
  on: false, now: null, bands: [0, 0, 0, 0, 0],
  get soloName() { return solo.name; },
  // À appeler pendant un clic : les navigateurs interdisent le son avant.
  init() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext(); bus = ctx.createDynamicsCompressor(); bus.threshold.value = -14; bus.ratio.value = 3;
    ana = ctx.createAnalyser(); ana.fftSize = 1024; ana.smoothingTimeConstant = 0.55; bins = new Uint8Array(ana.frequencyBinCount);
    master = ctx.createGain(); master.gain.value = 0.9; bus.connect(ana).connect(master).connect(ctx.destination);
    // Réverbération d'une cage d'escalier, fabriquée avec du bruit qui s'éteint
    const n = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    conv = ctx.createConvolver(); conv.buffer = ir; conv.connect(bus);
    // Pluie : du bruit filtré, rien d'enregistré
    const rb = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = rb.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.96 + w * 0.04; d[i] = w * 0.16 + b * 0.9 + (Math.random() < 0.0006 ? w * 0.9 : 0); } }
    const rs = ctx.createBufferSource(), hp = ctx.createBiquadFilter(); rs.buffer = rb; rs.loop = true; hp.type = 'highpass'; hp.frequency.value = 500;
    rain = ctx.createGain(); rain.gain.value = 0; rs.connect(hp).connect(rain).connect(master); rs.start();
  },
  set(on) { this.on = on; if (on) this.init(); },
  hush(h) { if (ctx) h ? ctx.suspend() : ctx.resume(); },

  // want : { clé: [volume 0-1, ouverture du filtre 0-1, position gauche-droite] }, appelé à chaque image
  update(want, rainV, dt) {
    if (!ctx) return;
    const t0 = ctx.currentTime, mute = !this.on || solo.el;
    let best = 0.12, name = null; total = 0;
    for (const key in TRACKS) {
      const w = want[key], v = w && !mute ? w[0] : 0, ready = w && w[0] > 0 && this.on;
      let t = T[key]; if (!t) { if (!ready) continue; t = branch(key); }
      if (t.wait) continue;
      const open = w ? w[1] : 0;
      if (v > 0.01) { t.idle = 0; if (t.el.paused) t.el.play().catch(() => {}); } else if (!t.el.paused && (t.idle += dt) > 1.2) t.el.pause();
      const fq = SHUT * Math.pow(OPEN / SHUT, open);
      t.f1.frequency.setTargetAtTime(fq, t0, 0.09); t.f2.frequency.setTargetAtTime(fq, t0, 0.09);
      t.g.gain.setTargetAtTime(v * (1 + 0.5 * (1 - open)), t0, 0.1); // étouffé = moins d'énergie, on compense un peu
      t.wet.gain.setTargetAtTime((1 - open) * 0.32, t0, 0.15); t.pan.pan.setTargetAtTime(clamp(w ? w[2] || 0 : 0, -1, 1), t0, 0.1);
      total = Math.max(total, v); if (v > best) { best = v; name = TRACKS[key][1]; }
    }
    if (solo.el) total = 1;
    rain.gain.setTargetAtTime(this.on && !solo.el ? rainV * 0.1 : 0, t0, 0.3);
    this.now = solo.name || name;
    // Analyse réelle du son : c'est elle qui fait battre le décor
    ana.getByteFrequencyData(bins);
    const e = (bins[1] + bins[2] + bins[3]) / 765;
    peak = Math.max(e, peak - dt * 0.06, 0.2); low = Math.min(e, low + dt * 0.1);
    const k = (e - low) / (peak - low + 0.06); hit *= Math.exp(-3.6 * dt);
    if (k > 0.74 && t0 - lastHit > 0.24 && total > 0.05) { hit = 1; lastHit = t0; }
    [[1, 4], [4, 10], [10, 26], [26, 70], [70, 180]].forEach(([a, b], i) => { let s = 0; for (let j = a; j < b; j++) s += bins[j]; this.bands[i] = clamp(Math.pow(s / (b - a) / 255 * (0.94 + i * 0.1), 2.2)); });
  },
  beat() { return { on: total > 0.05 ? Math.min(1, total * 1.4) : 0, hit }; },

  // Écoute d'un titre précis depuis la liste d'un disque
  play(url, name, cb) {
    this.init(); this.stop(); const c = chain(url, false); c.src.connect(c.g).connect(bus);
    c.g.gain.setTargetAtTime(1, ctx.currentTime, 0.08); Object.assign(solo, { el: c.el, g: c.g, name, cb });
    c.el.onended = () => this.stop(); c.el.play().catch(() => this.stop()); cb(true);
  },
  stop() {
    if (!solo.el) return; const { el, g, cb } = solo; Object.assign(solo, { el: null, g: null, name: null, cb: null });
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => { el.pause(); g.disconnect(); }, 500); cb?.(false);
  },
  _debug: () => ({ ctx, T, master, ana, solo }),
};
