import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { buildWorld, U } from './world.js';
import { Post } from './post.js';
import { drawTitles } from './titles.js';
import { audio, info, TRACKS } from './audio.js';
import { buildRibbon, DISCS, discX, RIBBON_Y } from './ribbon.js';
import { initUI } from './ui.js';

gsap.registerPlugin(ScrollTrigger);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (t) => t * t * (3 - 2 * t);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const HOLD = 0.5; // part de chaque scène épinglée où le décor reste posé avant de se transformer

// Un chapitre = une composition complète. shift décale le cadrage (part de l'écran).
const NIGHT = { pal: ['#0a0f2e', '#24348f', '#7f95ea', '#e6ecff', '#ffb347'], ink: '#e6ecff', paper: '#0a0f2e' };
const K = [
  { // 0 — seul sur la place
    cam: [3.3, 1.5, 32.4], at: [-0.4, 6.4, 0], fov: 46, shift: [0.1, 0.17], mshift: [0.02, 0.12], S: 0, halo: 0, wave: 0,
    fogL: 0.2, fogD: 0.0105, sky: 0.04, key: [-0.5, 0.45, 0.6], keyI: 0.3, amb: 0.1, win: 0.34, rain: 1, dust: 0, lamp: 1, disc: [-0.35, 0.42, -0.9], discR: 0.05, discL: 0, ...NIGHT },
  { // 1 — Montreuil
    cam: [-21, 5, 43], at: [0, 17, 0], fov: 50, shift: [0.17, 0], mshift: [0, 0.16], S: 0, halo: 0, wave: 0,
    fogL: 0.24, fogD: 0.0095, sky: 0.05, key: [-0.6, 0.4, 0.6], keyI: 0.42, amb: 0.12, win: 0.46, rain: 1, dust: 0, lamp: 1, disc: [-0.35, 0.42, -0.9], discR: 0.05, discL: 0, ...NIGHT },
  { // 2 — Carré
    cam: [-13, 13, 54], at: [0, 18.2, 0], fov: 44, shift: [0.2, 0], mshift: [0, 0.2], S: 1, halo: 0, wave: 1,
    fogL: 0.3, fogD: 0.0125, sky: 0.1, key: [-0.55, 0.45, 0.72], keyI: 0.62, amb: 0.12, win: 0.12, rain: 0.5, dust: 0, lamp: 0.5, disc: [0.2, 0.25, -1], discR: 0.3, discL: 0,
    pal: ['#22030a', '#a30f1f', '#ff4a36', '#ffd9c7', '#fff3ea'], ink: '#ffd9c7', paper: '#22030a' },
  { // 3 — Pyramide
    cam: [25, 12, 47], at: [0, 12.5, 0], fov: 44, shift: [0, 0.2], mshift: [0, 0.16], S: 2, halo: 0, wave: 0,
    fogL: 0.52, fogD: 0.0155, sky: 0.3, key: [0.75, 0.5, 0.25], keyI: 0.85, amb: 0.08, win: 0.05, rain: 0, dust: 1, lamp: 0.15, disc: [-0.46, 0.3, -0.86], discR: 0.2, discL: 1,
    pal: ['#2b1405', '#b05c0b', '#f6b12d', '#fff0c2', '#ffffff'], ink: '#2b1405', paper: '#fff0c2' },
  { // 4 — Diamant noir : la page bascule en clair
    cam: [-4, 14, 46], at: [0, 18, 0], fov: 42, shift: [-0.2, 0], mshift: [0, 0.2], S: 3, halo: 1, wave: 0,
    fogL: 0.93, fogD: 0.026, sky: 0.8, key: [0.4, 0.7, 0.6], keyI: 0.25, amb: 0.05, win: 0, rain: 0, dust: 0, lamp: 0, disc: [0, 0.3, -1], discR: 0.2, discL: 0,
    pal: ['#08090c', '#5d6672', '#c3cbd0', '#f2f4f3', '#3d6bff'], ink: '#08090c', paper: '#f2f4f3' },
  { // 5 — le ruban et les six disques : caméra et encres calculées en direct
    cam: [-42, 58, 24], at: [-42, 58, 0], fov: 40, shift: [0.17, 0], mshift: [0, 0.21], S: 3, halo: 1, wave: 0,
    fogL: 0.3, fogD: 0.0085, sky: 0.05, key: [-0.4, 0.6, 0.6], keyI: 0.35, amb: 0.08, win: 0.3, rain: 0, dust: 0.5, lamp: 1, disc: [0, 0.3, -1], discR: 0.2, discL: 0,
    pal: ['#0b0d14', '#1f2740', '#6f7fae', '#e9edf8', '#ffb347'], ink: '#e9edf8', paper: '#0b0d14' },
  { // 6 — l'aube, la place vide, une étoile de plus
    cam: [5, 2.2, 52], at: [0, 21, 0], fov: 54, shift: [0.13, 0.02], mshift: [0, 0.08], S: 4, halo: 0, wave: 0,
    fogL: 0.66, fogD: 0.0105, sky: 0.22, key: [0.7, 0.3, -0.5], keyI: 0.35, amb: 0.1, win: 0.94, rain: 0, dust: 0.35, lamp: 0.5, disc: [0.5, 0.02, -0.9], discR: 0.2, discL: 0.4,
    pal: ['#1c1d47', '#8d4a86', '#ff9d7a', '#ffe6c9', '#fff8e0'], ink: '#fff0dc', paper: '#1c1d47' },
];
K.forEach((k) => { k.palv = k.pal.map(hex); });

const root = document.documentElement;
const sections = $$('[data-ch]');
let lenis = null, vw = 0, vh = 0, anchors = [];
const measure = () => {
  anchors = sections.map((s) => { const top = s.offsetTop, pin = Math.max(0, s.offsetHeight - vh); return { top, hold: top + pin * (+s.dataset.hold || HOLD) }; });
};
const progress = (y) => { // valeur fractionnaire : 2.4 = 40 % du chemin entre Carré et Pyramide
  for (let i = anchors.length - 1; i >= 0; i--) {
    if (y < anchors[i].top) continue;
    if (i === anchors.length - 1 || y <= anchors[i].hold) return i;
    return i + clamp((y - anchors[i].hold) / (anchors[i + 1].top - anchors[i].hold));
  }
  return 0;
};
const RUB = 5, LAST = DISCS.length - 1;
const discAt = (y) => { // quel disque est en face ; on ralentit devant chacun
  const a = anchors[RUB], g = clamp((y - a.top) / (a.hold - a.top)) * LAST, n = Math.floor(g), f = g - n;
  return n + f - Math.sin(f * Math.PI * 2) / (Math.PI * 2) * 0.88;
};
const goDisc = (j) => goTo(RUB, (anchors[RUB].hold - anchors[RUB].top) * j / LAST);
const goTo = (i, plus = 0) => { const y = anchors[i].top + (i ? 4 : 0) + plus; lenis ? lenis.scrollTo(y, { duration: 2.2 }) : scrollTo(0, y); };

function initText() {
  drawTitles();
  if (calm) return;
  gsap.set($$('#accueil .title g'), { scaleY: 0 }); gsap.set('#accueil .note', { autoAlpha: 0 });
  sections.forEach((sec, i) => {
    const N = $$('.note,.reveal', sec);
    if (i === 0) {
      gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom 45%', scrub: true } })
        .fromTo($('.title', sec), { clipPath: 'inset(0% 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)', ease: 'power1.in', duration: 1 }, 0)
        .fromTo(N, { clipPath: 'inset(0 0% 0 0)' }, { clipPath: 'inset(0 100% 0 0)', duration: 0.4 }, 0);
      return;
    }
    const G = $$('h2.title g', sec), hold = +sec.dataset.hold || HOLD, rest = 1 - hold, last = i === sections.length - 1;
    const IN = 0.55, px = Math.max(0, sec.offsetHeight - vh) / vh, total = IN + px;
    const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top 55%', end: 'bottom bottom', scrub: 0.6 } });
    if (G.length) tl.fromTo(G, { scaleY: 0 }, { scaleY: 1, ease: 'power3.out', duration: IN * 0.75, stagger: { each: IN * 0.04, from: 'center' } }, IN * 0.1);
    tl.fromTo(N, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'power2.inOut', duration: IN * 0.5, stagger: IN * 0.12 }, IN * 0.45);
    if (!last) {
      const out = IN + px * (hold + rest * 0.2);
      tl.to(N, { clipPath: 'inset(0 0% 0 100%)', ease: 'power2.in', duration: px * rest * 0.35, stagger: 0.02 }, out);
      if (G.length) tl.to(G, { scaleY: 0, ease: 'power2.in', duration: px * rest * 0.4, stagger: { each: px * 0.012, from: 'edges' } }, out);
    }
    tl.set({}, {}, Math.max(total, tl.duration()));
  });
}

function initWorld() {
  const canvas = $('#monde');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const { scene, R } = buildWorld(), post = new Post(renderer), rib = buildRibbon();
  info.then((m) => DISCS.forEach((_, j) => { const a = m.get(TRACKS['d' + j][0])?.artworkUrl100; if (a) rib.load(j, a.replace('100x100', '600x600')); })).catch(() => {});
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 900);
  const mouse = { x: -999, y: -999, nx: 0, ny: 0, sx: 0, sy: 0, on: 0, seen: 0 };
  let pr = 1, p = null, last = 0, vel = 0, frames = 0, slow = 0.016, t = 0;

  const resize = () => {
    pr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(pr); renderer.setSize(vw, vh, false);
    post.size(vw, vh, pr); R.glow.material.uniforms.uPx.value = post.h;
  };
  if (fine) addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / vw * 2 - 1; mouse.ny = 1 - e.clientY / vh * 2; mouse.seen = performance.now();
  }, { passive: true });

  const pos = new THREE.Vector3(), at = new THREE.Vector3(), a3 = new THREE.Vector3(), ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  const num = (k, A, B, e) => lerp(A[k], B[k], e);
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  let cssKey = '', act = -1, r = null, want = {};

  const frame = (now) => {
    const raw = (now - last) / 1000, dt = Math.min(raw || 0.016, 1 / 20); last = now; if (!calm) t += dt;
    const y = window.scrollY, exact = progress(y);
    if (calm) p = Math.round(exact); else p = p === null ? exact : damp(p, exact, 7, dt);
    if (Math.abs(p - exact) < 1e-4) p = exact;
    vel = damp(vel, Math.min(Math.abs(lenis ? lenis.velocity : 0) / 90, 1), 8, dt);
    // Le ruban : on recule entre deux disques, on s'approche devant chacun
    const rx = discAt(y); r = r === null || calm ? (calm ? Math.round(rx) : rx) : damp(r, rx, 7, dt);
    const D0 = DISCS[Math.floor(r)], D1 = DISCS[Math.min(LAST, Math.floor(r) + 1)], df = ss(r % 1), kr = K[RUB], away = clamp(p - RUB, -1, 1);
    kr.cam[0] = kr.at[0] = discX(r); kr.cam[2] = 22.5 + 7 * Math.sin(Math.PI * r) ** 2; kr.cam[1] = kr.at[1] = RIBBON_Y;
    kr.palv = D0.pal.palv.map((c, n) => c.map((x, q) => lerp(x, D1.pal.palv[n][q], df)));
    { const s = df < 0.5 ? D0.pal : D1.pal; kr.ink = s.ink; kr.paper = s.paper; kr.pal[0] = s.paper; }
    const i = Math.min(Math.floor(p), K.length - 2), f = p - i, A = K[i], B = K[i + 1], e = ss(clamp(f));
    const mob = vw / vh < 0.85;

    // Caméra
    pos.fromArray(A.cam).lerp(a3.fromArray(B.cam), e); at.fromArray(A.at).lerp(a3.fromArray(B.at), e);
    const arc = Math.sin(Math.PI * e); pos.x += arc * (i % 2 ? -9 : 9) * (i ? 1 : 0.2); pos.y += arc * (i ? 5 : 1.5);
    const still = 1 - Math.max(0, 1 - Math.abs(away)) * 0.85; // devant le ruban, la caméra se calme
    pos.x += Math.sin(t * 0.11 + y / vh * 0.35) * (i === 0 ? 0.4 + 1.2 * e : 1.8) * still;
    mouse.sx = damp(mouse.sx, mouse.nx, 3, dt); mouse.sy = damp(mouse.sy, mouse.ny, 3, dt);
    pos.x += mouse.sx * (p < 0.5 ? 0.35 : 2.2); pos.y = Math.max(0.6, pos.y + mouse.sy * (p < 0.5 ? 0.12 : 1.2));
    if (mob) { pos.sub(at).multiplyScalar(lerp(1.02, 1.45, clamp(p * 2))).add(at); pos.y = Math.max(1, pos.y); }
    cam.position.copy(pos); cam.fov = num('fov', A, B, e) + (mob ? 8 : 0); cam.aspect = vw / vh;
    const sh = mob ? 'mshift' : 'shift';
    cam.setViewOffset(vw, vh, -lerp(A[sh][0], B[sh][0], e) * vw, lerp(A[sh][1], B[sh][1], e) * vh, vw, vh);
    cam.lookAt(at); cam.updateMatrixWorld();

    // État du monde
    // Le son suit la même distance que l'image
    want = {};
    const add = (k, w, pan = 0) => { const v = ss(clamp((w - 0.1) / 0.8)); if (w > 0) want[k] = [v, ss(clamp(w)), pan]; };
    if (p < 1) want.solitaire = [0.9, 0.62 * ss(clamp((p - 0.15) / 0.85)) + 0.38 * clamp((p - 0.75) / 0.25), 0]; else add('solitaire', 2 - p);
    add('carre', 1 - Math.abs(p - 2)); add('pyramide', 1 - Math.abs(p - 3)); add('diamant', 1 - Math.abs(p - 4));
    const near5 = 1 - Math.abs(away); if (near5 > 0) DISCS.forEach((_, j) => add('d' + j, (1 - Math.abs(r - j)) * near5, (j - r) * 1.1));
    if (!entered) want = {};
    audio.update(want, entered ? U.uRain.value * (p < 1 ? 1 : 0.7) : 0, dt);
    const beat = audio.beat();
    U.uTime.value = t; U.uBeat.value = beat.hit; U.uPlay.value = damp(U.uPlay.value, beat.on, 4, dt);
    const on = U.uPlay.value;
    U.uS.value = i === 0 ? 0 : num('S', A, B, clamp(f));
    U.uHalo.value = ss(clamp((num('halo', A, B, f) - 0.62) / 0.38)); U.uWave.value = num('wave', A, B, e);
    U.uFogL.value = num('fogL', A, B, e); U.uFogD.value = num('fogD', A, B, e) * (mob ? 0.8 : 1); U.uSky.value = num('sky', A, B, e);
    U.uKey.value.fromArray(A.key).lerp(a3.fromArray(B.key), e).normalize();
    U.uKeyI.value = num('keyI', A, B, e) * (1 + beat.hit * 0.12 * on); U.uAmb.value = num('amb', A, B, e);
    U.uWin.value = num('win', A, B, e); U.uRain.value = calm ? 0 : num('rain', A, B, e); U.uDust.value = num('dust', A, B, e); U.uLamp.value = num('lamp', A, B, e);
    U.uDisc.value.fromArray(A.disc).lerp(a3.fromArray(B.disc), e); U.uDiscR.value = num('discR', A, B, e); U.uDiscL.value = num('discL', A, B, e);
    R.rain.visible = U.uRain.value > 0.01; R.dust.visible = U.uDust.value > 0.01;
    R.fig.visible = p < 1.8; R.fig.material.uniforms.uFade.value = clamp((1.75 - p) / 0.5);
    R.fig.rotation.y = Math.atan2(pos.x - R.fig.position.x, pos.z - R.fig.position.z) * 0.8;
    // Le diamant plein naît à l'intérieur des briques, puis monte et devient une étoile
    const grow = i === 3 ? ss(clamp((f - 0.55) / 0.35)) : i >= 4 ? 1 : 0, up = i === 5 ? ss(clamp(f / 0.85)) : 0;
    R.dia.visible = grow > 0.01; R.dia.scale.setScalar(Math.max(0.001, 11 * grow * lerp(1, 0.13, up) * (1 + beat.hit * 0.025 * on)));
    R.dia.position.set(up * -13, lerp(18, 41, up) + Math.sin(t * 0.7) * 0.3, -up * 6); R.dia.rotation.set(0.1, t * 0.22 + p * 2.4, 0.06);
    R.dia.material.uniforms.uStar.value = ss(clamp((up - 0.6) / 0.4));

    // Curseur : pousse les briques et affine la trame
    mouse.on = damp(mouse.on, fine && mouse.seen && now - mouse.seen < 2500 ? 1 : 0, 4, dt);
    nd.set(mouse.nx, mouse.ny); ray.setFromCamera(nd, cam);
    U.uRo.value.copy(ray.ray.origin); U.uRd.value.copy(ray.ray.direction); U.uPush.value = mouse.on * clamp(p - 0.6);
    const u = post.u;
    u.mouse.value.set(mouse.x * pr, (vh - mouse.y) * pr); u.lens.value = mouse.on * 120 * pr; u.time.value = t; u.tear.value = vel * 0.05;
    const coarse = calm ? 0 : Math.round(Math.sin(Math.PI * clamp(f)) * 2.4); u.cell.value = Math.max(1, Math.round((3 + coarse) * pr));
    const mix3 = (a, b) => [0, 1, 2].map((n) => lerp(a[n], b[n], e));
    ['c0', 'c1', 'c2', 'c3', 'ca'].forEach((n, j) => u[n].value.fromArray(mix3(A.palv[j], B.palv[j])));
    const showRib = Math.abs(away) < 0.97;
    if (showRib) rib.update(r, away, t, dt, vel, mouse.sx, mouse.sy, A === kr || B === kr ? ['c0', 'c1', 'c2', 'c3'].map((n) => u[n].value.toArray()) : kr.palv);
    ui.frame(Math.round(r), audio, dt);
    const near = f < 0.5 ? A : B, key = near.ink + near.paper;
    if (key !== cssKey) { cssKey = key; root.style.setProperty('--ink', near.ink); root.style.setProperty('--paper', near.paper); root.style.setProperty('--deep', near.pal[0]); }
    const a = Math.round(exact);
    if (a !== act) { act = a; $$('#formes a').forEach((b, n) => (n === a ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'))); }

    post.render(scene, cam, showRib ? rib.scene : null);
    // Machine lente : on allège le rendu
    if (++frames > 60 && raw < 0.09) { slow = lerp(slow, raw, 0.05); if (slow > 0.042 && post.scale > 0.45 && frames % 90 === 0) { post.scale -= 0.12; resize(); } }
  };
  let run = true;
  renderer.setAnimationLoop((n) => { if (run) frame(n); });
  document.addEventListener('visibilitychange', () => { run = !document.hidden; last = performance.now(); audio.hush(document.hidden); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); run = false; root.classList.add('plat'); });
  window.__demo = { audio, rib, goTo, goDisc, anchors: () => anchors, want: () => want, get r() { return r; }, R, U, post, K, cam, renderer, get p() { return p; }, snap(y) { scrollTo(0, y); p = r = null; frame(performance.now()); }, get ms() { return slow * 1000; } };
  return resize;
}

let entered = false, ui = null;
const enter = (son) => {
  entered = true; audio.set(son); lenis?.start(); root.classList.remove('seuil');
  $('#accueil .note').textContent = son ? 'La musique vient de la tour. Avance, elle devient de plus en plus nette.' : 'De sa ville à son dernier album, un hommage en trois formes et six disques. Fais défiler.';
  if (!calm) { gsap.fromTo($$('#accueil .title g'), { scaleY: 0 }, { scaleY: 1, duration: 1.5, ease: 'expo.out', stagger: 0.07, delay: 0.35 }); gsap.to('#accueil .note', { autoAlpha: 1, duration: 0.5, delay: 1.1 }); }
};

async function start() {
  history.scrollRestoration = 'manual';
  await Promise.race([document.fonts.load('900 100px Archivo', 'WERENOIÉ'), new Promise((r) => setTimeout(r, 2500))]);
  vw = innerWidth; vh = innerHeight;
  let resizeWorld = () => {};
  ui = initUI({ enter, goDisc, pause: (x) => (x ? lenis?.stop() : lenis?.start()) });
  initText(); measure();
  try { resizeWorld = initWorld(); resizeWorld(); } catch (e) { console.error(e); root.classList.add('plat'); }
  if (!calm) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 }); lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((s) => lenis.raf(s * 1000)); gsap.ticker.lagSmoothing(0); lenis.stop();
  }
  addEventListener('resize', () => {
    if (!fine && innerWidth === vw) return;
    vw = innerWidth; vh = innerHeight; measure(); resizeWorld(); ScrollTrigger.refresh();
  });
  $$('#formes a').forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); goTo(i); }));
  $('#haut').addEventListener('click', (e) => { e.preventDefault(); goTo(0); });
  ScrollTrigger.refresh(); root.classList.add('pret');
}
start();
