// Le ruban et ses six disques. Chaque pochette est un mur de 1 764 briques (42 × 42), comme la tour.
// Rendu dans une image à part : alpha 1 = couleur nette, alpha 0,5 = tramé avec les encres du chapitre.
import * as THREE from 'three';
import { U } from './world.js';

export const DISCS = [
  { t: 'TELEGRAM', an: 2022, album: 1670097185, txt: 'Un EP sorti le 3 juin 2022. Il porte le nom de l’appli où ses morceaux circulaient déjà.' },
  { t: 'CARRÉ', an: 2023, album: 1677620113, txt: 'Son premier album studio, en mars 2023.' },
  { t: 'TELEGRAM 2', an: 2023, album: 1707807239, txt: 'La suite de l’EP, six mois après Carré.' },
  { t: 'PYRAMIDE', an: 2024, album: 1771383375, txt: 'Février 2024, avec Damso, Hamza, SDM et Aya Nakamura.' },
  { t: 'PYRAMIDE 2', an: 2024, album: 1773773201, txt: 'Octobre 2024, porté par le single Pétunias.' },
  { t: 'DIAMANT NOIR', an: 2025, album: 1810779084, txt: 'Avril 2025. Son dernier album.' },
];
const N = DISCS.length, GAP = 17, H = 58, SIZE = 10;
export const discX = (r) => (r - (N - 1) / 2) * GAP;
export const RIBBON_Y = H;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (t) => t * t * (3 - 2 * t);

const hsl = (h, s, l) => { const f = (n) => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const css = (c) => '#' + c.map((x) => Math.round(clamp(x) * 255).toString(16).padStart(2, '0')).join('');
// Les 5 encres du décor sont tirées de la pochette elle-même
const inks = (h, s) => {
  const v = [hsl(h, s * 0.75, 0.06), hsl(h, s * 0.85, 0.22), hsl(h, s * 0.8, 0.55), hsl(h, s * 0.6, 0.93), hsl((h + 0.09) % 1, Math.min(1, s + 0.3), 0.66)];
  return { palv: v, ink: css(v[3]), paper: css(v[0]) };
};
const inksFrom = (img) => {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data; let x = 0, y = 0, sw = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, M = Math.max(r, gg, b), m = Math.min(r, gg, b), C = M - m; if (C < 0.02) continue;
    const h = (M === r ? ((gg - b) / C + 6) % 6 : M === gg ? (b - r) / C + 2 : (r - gg) / C + 4) / 6 * Math.PI * 2, w = C * C;
    x += Math.cos(h) * w; y += Math.sin(h) * w; sw += C; sum++;
  }
  return inks((Math.atan2(y, x) / (Math.PI * 2) + 1) % 1, clamp(0.25 + (sw / 1024) * 2.4, 0.25, 0.85));
};

export function buildRibbon() {
  const scene = new THREE.Scene(), covers = [];
  const uInk = { value: new THREE.Vector3(1, 1, 1) }, uBack = { value: new THREE.Vector3() };

  // Géométrie partagée : 42 × 42 briques
  const geo = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1);
  geo.index = box.index; geo.setAttribute('position', box.attributes.position); geo.setAttribute('normal', box.attributes.normal);
  const aC = [], aS = []; for (let j = 0; j < 42; j++) for (let i = 0; i < 42; i++) { aC.push(i - 20.5, j - 20.5); aS.push(Math.random(), Math.random(), Math.random(), Math.random()); }
  geo.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(aC), 2)); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(aS), 4)); geo.instanceCount = 1764;
  const vertexShader = /* glsl */`
    attribute vec2 aC; attribute vec4 aS; uniform float uA,uC,uTime,uBeat,uPlay,uPush,uBend; uniform vec3 uRo,uRd;
    varying vec2 vT; varying vec3 vN; varying float vCol,vG;
    vec3 rot(vec3 p,float a,float b){ float c=cos(a),s=sin(a); p.xz=mat2(c,-s,s,c)*p.xz; c=cos(b); s=sin(b); p.xy=mat2(c,-s,s,c)*p.xy; return p; }
    void main(){
      const float S = ${(SIZE / 42).toFixed(5)};
      float k = clamp(uA*1.6-aS.x*.6,0.,1.); k = k*k*(3.-2.*k); float o = 1.-k;
      float ring = max(abs(aC.x),abs(aC.y))/20.5;
      vec3 p = vec3(aC*S,0.); p.z -= uBend*p.x*p.x*.05;
      p += (aS.xyz-.5)*vec3(15.,13.,17.)*o; p.y += sin(uTime*.6+aS.w*6.28)*.6*o;
      float wave = smoothstep(.09,0.,abs(ring-(1.-uBeat)*1.3))*uPlay*uA; p.z += wave*.4;
      vec3 w0 = (modelMatrix*vec4(p,1.)).xyz, rel = w0-uRo; float dr = length(cross(rel,uRd)), push = exp(-dr*dr*.55)*uPush*k;
      float spin = o*(aS.y-.5)*12.+o*uTime*.8;
      vec3 q = rot(position*S*mix(.4,.992,k)*vec3(1.,1.,1.6),spin,spin*.6);
      vec4 w = modelMatrix*vec4(p+q,1.); w.xyz -= uRd*push*1.5;
      vT = (aC+20.5+position.xy+.5)/42.; vN = normalize(mat3(modelMatrix)*rot(normal,spin,spin*.6)); vCol = step(aS.w*.96+.02,uC); vG = wave*.09+push*.1;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`;
  const fragmentShader = /* glsl */`
    uniform sampler2D map; uniform float uHas; varying vec2 vT; varying vec3 vN; varying float vCol,vG;
    void main(){ vec3 c = uHas>.5 ? texture2D(map,vT).rgb : vec3(.25+.5*step(.5,fract(max(abs(vT.x-.5),abs(vT.y-.5))*10.)));
      float s = .42+.58*smoothstep(.1,.9,vN.z); gl_FragColor = vec4(c*s+vG, mix(.5,1.,vCol)); }`;

  DISCS.forEach((d, j) => {
    d.pal = inks([0.6, 0.02, 0.5, 0.11, 0.08, 0.62][j], 0.5);
    const u = { uA: { value: 0 }, uC: { value: 0 }, uBend: { value: 0 }, map: { value: null }, uHas: { value: 0 } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uTime: U.uTime, uBeat: U.uBeat, uPlay: U.uPlay, uPush: U.uPush, uRo: U.uRo, uRd: U.uRd, ...u } }));
    m.frustumCulled = false; scene.add(m); covers.push({ m, u });
  });

  // Deux rubans torsadés : ils passent derrière chaque pochette et devant entre deux
  const tex = new THREE.CanvasTexture(document.createElement('canvas')); tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 8;
  const write = () => {
    const c = tex.image, g = c.getContext('2d'), F = '900 92px Archivo', words = ['WERENOI', ...DISCS.map((d) => `${d.t} ${d.an}`)]; g.font = F;
    const pad = 46, star = 44, w = words.map((s) => g.measureText(s).width + pad * 2 + star); c.width = Math.ceil(w.reduce((a, b) => a + b, 0)); c.height = 128;
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 128); g.fillStyle = '#fff'; g.font = F; g.textBaseline = 'middle'; let x = 0;
    words.forEach((s, i) => { g.fillText(s, x + pad, 69); const cx = x + w[i] - star / 2, r = star / 2; g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = k % 2 ? r * 0.3 : r; g.lineTo(cx + Math.cos(a) * q, 64 + Math.sin(a) * q); } g.fill(); x += w[i]; });
    tex.needsUpdate = true; return c.width / 128;
  };
  const ratio = write(), W = 1.5, SEG = 900, X0 = -78, X1 = 78;
  const strip = (ph, amp) => {
    const P = (x) => new THREE.Vector3(x, H + amp * Math.sin(x * 0.17 + ph) + 0.7 * Math.sin(x * 0.41 + ph * 2), -2.1 - 3 * Math.cos(((x - discX(0)) / GAP) * Math.PI * 2 + ph * 0.25));
    const pos = [], uv = [], nor = [], idx = []; let len = 0, prev = P(X0);
    for (let i = 0; i <= SEG; i++) {
      const x = X0 + ((X1 - X0) * i) / SEG, p = P(x), t = P(x + 0.05).sub(p).normalize(); len += p.distanceTo(prev); prev = p;
      const a = 0.75 * Math.sin(x * 0.21 + ph) + 0.35 * Math.sin(x * 0.083), side = new THREE.Vector3(0, Math.cos(a), Math.sin(a)); side.addScaledVector(t, -side.dot(t)).normalize();
      const n = t.clone().cross(side);
      for (const s of [-1, 1]) { const v = p.clone().addScaledVector(side, (s * W) / 2); pos.push(v.x, v.y, v.z); uv.push(len / (W * ratio), (s + 1) / 2); nor.push(n.x, n.y, n.z); }
      if (i) { const b = i * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: tex }, uOff: { value: 0 }, uTime: U.uTime, uBeat: U.uBeat, uPlay: U.uPlay, uInk, uBack },
      vertexShader: /* glsl */`varying vec2 vUv; varying vec3 vN,vW; uniform float uTime,uBeat,uPlay; void main(){ vUv=uv; vN=normal; vec3 p=position; p.y+=.22*sin(p.x*.5+uTime*1.1)+.1*sin(p.x*2.2-uTime*3.)*uBeat*uPlay; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vN,vW; uniform sampler2D map; uniform float uOff; uniform vec3 uInk,uBack;
        void main(){ vec3 v=normalize(cameraPosition-vW); bool back=dot(vN,v)<0.; vec2 u=vUv; if(back) u.x=-u.x; u.x+=back?-uOff:uOff;
          float t=texture2D(map,u).r; float e=step(.03,vUv.y)*step(vUv.y,.97); float s=.6+.4*abs(dot(vN,v));
          gl_FragColor=vec4(mix(uInk,mix(uBack,uInk,t),e)*s,1.); }` }));
    m.frustumCulled = false; scene.add(m); return m;
  };
  const strips = [strip(0.4, 2.7), strip(3.4, 3.1)];
  let run = 0;
  return {
    scene, covers,
    load(j, url) {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => { const t = new THREE.Texture(img); t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; covers[j].u.map.value = t; covers[j].u.uHas.value = 1; try { DISCS[j].pal = inksFrom(img); } catch { /* on garde les encres par défaut */ } };
      img.src = url;
    },
    // r : disque en face (fractionnaire), away : 0 sur le ruban, vers -1 / +1 quand on arrive ou repart
    update(r, away, t, dt, vel, mx, my, pal) {
      covers.forEach(({ m, u }, j) => {
        const dr = j - r - away * 1.2, a = Math.abs(dr); m.visible = a < 1.9;
        u.uA.value = ss(clamp((1.5 - a) / 1.0)); u.uC.value = clamp((0.4 - a) / 0.3); u.uBend.value = clamp(a * 1.1 + vel, 0, 1);
        m.position.set(discX(j), H + Math.sin(j * 1.9) * 0.5 + Math.sin(t * 0.8 + j) * 0.18, -5 * Math.min(a, 1.6));
        m.rotation.set(-my * 0.12, clamp(-dr * 0.75, -1, 1) + mx * 0.16 + Math.sin(t * 0.5 + j * 2) * 0.05, Math.sin(j * 2.3) * 0.05);
      });
      run += dt * (0.012 + vel * 0.12); strips[0].material.uniforms.uOff.value = run; strips[1].material.uniforms.uOff.value = -run * 1.3;
      uInk.value.fromArray(pal[3]); uBack.value.fromArray(pal[0]);
    },
  };
}
