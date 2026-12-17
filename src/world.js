// Le monde 3D : une seule scène, des briques qui changent de forme.
// Chaque matériau écrit R = luminosité, G = accent. La couleur vient du filtre final (post.js).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

THREE.ColorManagement.enabled = false;

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const U = {
  uTime: { value: 0 }, uFogL: { value: 0 }, uFogD: { value: 0.012 }, uSky: { value: 0 },
  uKey: { value: v3(0, 1, 0) }, uKeyI: { value: 1 }, uAmb: { value: 0.1 }, uWin: { value: 0.3 },
  uBeat: { value: 0 }, uPlay: { value: 0 }, uS: { value: 0 }, uHalo: { value: 0 }, uWave: { value: 0 },
  uRo: { value: v3() }, uRd: { value: v3(0, 0, -1) }, uPush: { value: 0 },
  uRain: { value: 1 }, uDust: { value: 0 }, uDisc: { value: v3(0, 0.3, -1) }, uDiscR: { value: 0.1 }, uDiscL: { value: 0 },
  uLamp: { value: 1 },
};

const FOG = /* glsl */`
  uniform float uFogL, uFogD;
  void fog(inout float l, inout float a, float d){
    float f = 1. - exp(-pow(d*uFogD, 1.7));
    l = mix(l, uFogL, f); a *= 1. - f;
  }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
`;
const mat = (vertexShader, fragmentShader, extra = {}) => {
  const { uniforms = {}, ...rest } = extra;
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader, fragmentShader, ...rest });
};

let seed = 93100;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function buildWorld() {
  const scene = new THREE.Scene();
  const R = {};

  // Ciel
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), mat(/* glsl */`
    varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  FOG + /* glsl */`
    uniform float uSky, uTime, uDiscR, uDiscL; uniform vec3 uDisc; varying vec3 vD;
    void main(){
      vec3 d = normalize(vD);
      float l = mix(uFogL, uSky, smoothstep(0., .6, abs(d.y)));
      vec2 q = d.xz/(abs(d.y)+.22)*1.7;
      float c = vnoise(q+uTime*.02)*.6 + vnoise(q*2.3-uTime*.03)*.4;
      l += (c-.5)*.16*smoothstep(.02,.35,abs(d.y));
      float g = acos(clamp(dot(d, normalize(uDisc)),-1.,1.));
      float disc = 1.-smoothstep(uDiscR*.97, uDiscR, g);
      l = mix(l, 1., disc*uDiscL);
      l += uDiscL*.35*exp(-g/uDiscR*.7);
      gl_FragColor = vec4(l, 0., 0., 1.);
    }`, { side: THREE.BackSide, depthWrite: false }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); R.sky = sky;

  // Ville : barres et tours autour de la place, un boulevard laissé libre vers la caméra
  const slots = [];
  for (let tries = 0; slots.length < 230 && tries < 9000; tries++) {
    const a = rnd() * Math.PI * 2, r = 44 + Math.pow(rnd(), 0.8) * 190;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const bar = rnd() < 0.4;
    const w = bar ? 22 + rnd() * 22 : 9 + rnd() * 6, d = bar ? 8 + rnd() * 3 : 9 + rnd() * 5;
    const turn = rnd() < 0.5;
    const sx = turn ? d : w, sz = turn ? w : d;
    if (Math.abs(x) - sx / 2 < 25 && z > -20) continue;
    if (Math.hypot(x, z) - Math.max(sx, sz) / 2 < 38) continue;
    if (slots.some((s) => Math.abs(s.x - x) < (s.sx + sx) / 2 + 3 && Math.abs(s.z - z) < (s.sz + sz) / 2 + 3)) continue;
    slots.push({ x, z, sx, sz, h: bar ? 10 + rnd() * 12 : 16 + rnd() * 30 });
  }
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(/* glsl */`
    varying vec3 vW, vN, vL; varying float vSeed;
    void main(){
      vec4 w = instanceMatrix*vec4(position,1.); vW = w.xyz; vN = normal;
      vec3 s = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]); vL = (position+.5)*s;
      vSeed = fract(instanceMatrix[3][0]*.137+instanceMatrix[3][2]*.071);
      gl_Position = projectionMatrix*viewMatrix*w;
    }`, FOG + /* glsl */`
    uniform vec3 uKey; uniform float uKeyI,uAmb,uWin,uTime; varying vec3 vW,vN,vL; varying float vSeed;
    void main(){
      float l = uAmb*.8 + uKeyI*.55*max(dot(vN,uKey),0.); float a = 0.;
      if (abs(vN.y) < .5) {
        float u = abs(vN.x) > .5 ? vL.z : vL.x;
        vec2 g = vec2(u/1.5, vL.y/1.7), id = floor(g), f = fract(g);
        float win = step(.2,f.x)*step(f.x,.8)*step(.28,f.y)*step(f.y,.82);
        float h = hash(id+vSeed*91.+vN.xz*7.);
        float on = step(1.-uWin, h);
        on *= step(.02, fract(h*57.+floor(uTime*.5+h*9.)*.137));
        l *= 1. - win*.55; l += win*on*.35; a = win*on*(.45+.55*fract(h*13.));
        l *= .8+.2*step(.06,f.y);
      }
      fog(l,a,distance(vW,cameraPosition));
      gl_FragColor = vec4(l,a,0.,1.);
    }`), slots.length);
  const m4 = new THREE.Matrix4();
  slots.forEach((s, i) => { m4.makeScale(s.sx, s.h, s.sz).setPosition(s.x, s.h / 2, s.z); city.setMatrixAt(i, m4); });
  city.frustumCulled = false; scene.add(city); R.city = city;

  // Lampadaires
  const lamps = [];
  for (let z = 14; z < 120; z += 15) for (const s of [-1, 1]) lamps.push([s * 17, z]);
  for (let i = 0; i < 10; i++) { const a = Math.PI + (i / 9) * Math.PI; lamps.push([Math.cos(a) * 32, Math.sin(a) * 32]); }
  const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 7, 0.16), mat(/* glsl */`
    varying vec3 vW; void main(){ vec4 w = instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  FOG + /* glsl */`varying vec3 vW; uniform float uAmb; void main(){ float l=uAmb*.4,a=0.; fog(l,a,distance(vW,cameraPosition)); gl_FragColor=vec4(l,a,0.,1.);} `), lamps.length);
  lamps.forEach(([x, z], i) => { m4.makeScale(1, 1, 1).setPosition(x, 3.5, z); post.setMatrixAt(i, m4); });
  post.frustumCulled = false; scene.add(post);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(([x, z]) => [x, 7.1, z]), 3));
  const glow = new THREE.Points(glowGeo, mat(/* glsl */`
    uniform float uFogD; varying float vF; uniform float uPx;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); float d=-mv.z; vF = exp(-pow(d*uFogD,1.7));
      gl_Position = projectionMatrix*mv; gl_PointSize = min(uPx*5.5/max(d,1.), uPx*.5); }`, /* glsl */`
    uniform float uLamp; varying float vF;
    void main(){ float r = length(gl_PointCoord-.5)*2.; float g = pow(max(1.-r,0.),2.6)*.55 + smoothstep(.16,.08,r);
      g *= vF*uLamp; gl_FragColor = vec4(g*.7, g, 0., 1.); }`,
  { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, uniforms: { uPx: { value: 500 } } }));
  glow.frustumCulled = false; scene.add(glow); R.glow = glow;

  // Les 1 764 briques. 42 × 42 = 21 anneaux carrés = une pyramide de 21 étages.
  const N = 1764, S = 0.8;
  const aT = [], aC = [], aR = [], aD = [], aSeed = [], aS2 = [];
  const floor = [];
  for (let i = 0; i < 14; i++) { floor.push([i, 0]); floor.push([i, 9]); }
  for (let j = 1; j < 9; j++) { floor.push([0, j]); floor.push([13, j]); }   // 44 briques par étage
  for (let k = 0; k < N; k++) {
    const col = k % 42, row = Math.floor(k / 42);
    aC.push((col - 20.5) * S, (row - 20.5) * S);
    const ring = Math.max(Math.abs(col - 20.5), Math.abs(row - 20.5)) - 0.5;  // 0 au centre, 20 au bord
    aR.push(ring / 20);
    const f = Math.floor(k / 44), c = floor[k % 44];
    if (f < 40) aT.push((c[0] - 6.5) * 1.06, 0.45 + f * 0.92, (c[1] - 4.5) * 1.06);
    else aT.push(-2 + (k % 4) * 1.06, 0.45 + 40 * 0.92, 0);
    const ang = Math.atan2(row - 20.5, col - 20.5), q = ring / 20;
    const rr = q < 0.7 ? q / 0.7 : 1 - ((q - 0.7) / 0.3) * 0.44;
    const yy = q < 0.7 ? -0.92 * (1 - q / 0.7) : ((q - 0.7) / 0.3) * 0.42;
    aD.push(Math.cos(ang) * rr * 11.6, 18 + yy * 11.6, Math.sin(ang) * rr * 11.6);
    aSeed.push(rnd()); aS2.push(Math.random(), Math.random());
  }
  const bg = new THREE.InstancedBufferGeometry();
  const box = new THREE.BoxGeometry(1, 1, 1);
  bg.index = box.index; bg.setAttribute('position', box.attributes.position);
  bg.setAttribute('normal', box.attributes.normal); bg.setAttribute('uv', box.attributes.uv);
  const at = (n, a, s) => bg.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
  at('aT', aT, 3); at('aC', aC, 2); at('aR', aR, 1); at('aD', aD, 3); at('aSeed', aSeed, 1); at('aS2', aS2, 2);
  bg.instanceCount = N;
  const bricks = new THREE.Mesh(bg, mat(/* glsl */`
    attribute vec3 aT, aD; attribute vec2 aC, aS2; attribute float aR, aSeed;
    uniform float uS,uTime,uHalo,uWave,uBeat,uPlay,uPush,uWin; uniform vec3 uRo,uRd;
    varying vec3 vW,vN; varying vec2 vUv; varying float vA,vLit;
    const float PI = 3.14159265;
    float ease(float i, float d){ float t = clamp((uS-i-d*.5)/.5,0.,1.); return t*t*(3.-2.*t); }
    vec3 rot(vec3 p, float a, float b){ float c=cos(a),s=sin(a); p.xz=mat2(c,-s,s,c)*p.xz; c=cos(b); s=sin(b); p.xy=mat2(c,-s,s,c)*p.xy; return p; }
    void main(){
      float row = clamp(aC.y/33.6+.5,0.,1.);
      float e1 = ease(0., 1.-row), e2 = ease(1., aR), e3 = ease(2., aSeed), e4 = ease(3., aSeed*.6+row*.4);
      // carré debout -> il se couche et ses anneaux montent : c'est la pyramide
      float ang = (1.-e2)*PI*.5, lift = (1.-aR)*20.*.86*e2;
      float relief = sin(length(aC)*.55-uTime*1.4)*.5*uWave*(1.-e2);
      vec3 q = vec3(aC.x, lift*cos(ang)+aC.y*sin(ang)+mix(18.6,.45,e2), -aC.y*cos(ang)+lift*sin(ang)+relief);
      vec3 p = mix(aT, q, e1);
      vec3 dia = aD; float w = uTime*.12; dia.xz = mat2(cos(w),-sin(w),sin(w),cos(w))*dia.xz;
      float rr = 15.5+pow(aS2.y,1.8)*13., th = aS2.x*6.2832+uTime*2.2/rr;
      vec3 halo = vec3(cos(th)*rr, 18.+(fract(aSeed*29.)-.5)*1.4+cos(th)*rr*.2+sin(th)*rr*.3, sin(th)*rr);
      dia = mix(dia, halo, uHalo);
      p = mix(p, dia, e3); p = mix(p, aT, e4);
      // en vol, les briques s'écartent
      float fl = sin(PI*e1)*.8+sin(PI*e3)+sin(PI*e4);
      vec3 dir = normalize(vec3(fract(aSeed*17.)-.5, fract(aSeed*23.)-.35, fract(aSeed*31.)-.5)+1e-3);
      p += dir*fl*(5.+9.*fract(aSeed*5.));
      float size = mix(.94,.74,e1); size = mix(size,.82,e2); size = mix(size, mix(.6,.16+.3*fract(aSeed*3.),uHalo), e3); size = mix(size,.94,e4);
      float spin = fl*(fract(aSeed*11.)-.5)*9. + e3*(1.-e4)*(uTime*.5+aSeed*20.);
      // le curseur repousse les briques vers toi
      vec3 rel = p-uRo; float dr = length(cross(rel,uRd)); float push = exp(-dr*dr/7.)*uPush;
      p -= uRd*push*3.2;
      float onWave = (1.-e3)*e1;
      float wv = fract(uTime*.16)*1.5-.1; float ringGlow = smoothstep(.09,0.,abs(aR-wv))*.8;
      float beatGlow = smoothstep(.16,0.,abs(aR-(1.-uBeat)*1.15))*uPlay;
      float tower = (1.-e1)+e4;
      vLit = step(1.-uWin, fract(aSeed*97.))*tower;
      vA = max(max(ringGlow*(1.-uPlay),beatGlow)*onWave, push*.9);
      vA = max(vA, vLit*(.5+.5*fract(aSeed*41.))*(1.-uPlay*.75*(1.-uBeat)*step(.35,fract(aSeed*61.))));
      vec4 wp = vec4(p+rot(position*size,spin,spin*.7),1.);
      vW = wp.xyz; vN = rot(normal,spin,spin*.7); vUv = uv;
      gl_Position = projectionMatrix*viewMatrix*wp;
    }`, FOG + /* glsl */`
    uniform vec3 uKey; uniform float uKeyI,uAmb; varying vec3 vW,vN; varying vec2 vUv; varying float vA,vLit;
    void main(){
      vec3 n = normalize(vN), v = normalize(cameraPosition-vW);
      float l = uAmb + uKeyI*max(dot(n,uKey),0.) + .12*uKeyI*max(n.y,0.);
      l += .22*pow(1.-max(dot(n,v),0.),3.);
      vec2 e = abs(vUv-.5); float a = vA;
      float pane = step(e.x,.3)*step(e.y,.32);
      a *= mix(1., pane, step(.01,vLit)); l += a*.3;
      fog(l,a,distance(vW,cameraPosition));
      gl_FragColor = vec4(l,a,0.,1.);
    }`));
  bricks.frustumCulled = false; scene.add(bricks); R.bricks = bricks;

  // Le diamant noir
  const pts = [];
  const circle = (n, r, y, off) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * Math.PI * 2; pts.push(v3(Math.cos(a) * r, y, Math.sin(a) * r)); } };
  circle(8, 0.56, 0.42, 0); circle(8, 0.85, 0.25, 0.5); circle(16, 1, 0, 0); circle(8, 0.55, -0.49, 0.5); pts.push(v3(0, -0.94, 0));
  const dia = new THREE.Mesh(new ConvexGeometry(pts), mat(/* glsl */`
    varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  FOG + /* glsl */`
    varying vec3 vW,vN; uniform float uTime,uBeat,uPlay,uStar;
    float env(vec3 r){ float a = sin(r.x*4.1+r.y*6.3+.6)*sin(r.z*3.7-r.y*4.9+1.3); return smoothstep(.5,.54,a); }
    void main(){
      vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
      float nv = max(dot(n,v),0.);
      vec3 rf = reflect(-v,n), rr = refract(-v,n,.42);
      rr = reflect(rr, normalize(vec3(sign(rr.x)*.6,.55,sign(rr.z)*.6)));
      float l = .015 + env(rf)*.9 + env(rr.zyx*1.7)*.34 + (1.-env(rr))*env(rr.yzx*2.6)*.16;
      l += .3*pow(1.-nv,5.);
      float a = smoothstep(.965,1.,dot(rf,normalize(vec3(sin(uTime*.4)*.6,.6,.7))))*(.8+uBeat*uPlay*.6);
      a += env(rr.yxz*2.3)*uBeat*uPlay*.7;
      l = mix(l,1.,uStar); a = max(a,uStar);
      if (uStar < .5) fog(l,a,distance(vW,cameraPosition)*.12);
      gl_FragColor = vec4(l,a,0.,1.);
    }`, { uniforms: { uStar: { value: 0 } } }));
  scene.add(dia); R.dia = dia;

  // Silhouette de dos, capuche : volontairement anonyme
  const half = [[0, 1.8], [0.07, 1.79], [0.125, 1.73], [0.145, 1.64], [0.125, 1.545], [0.2, 1.495], [0.28, 1.44], [0.325, 1.33], [0.355, 1.12], [0.345, 0.99], [0.29, 0.87], [0.245, 0.83], [0.23, 0.78], [0.235, 0.6], [0.215, 0.4], [0.185, 0.15], [0.2, 0.09], [0.225, 0.03], [0.2, 0], [0.075, 0], [0.07, 0.1], [0.075, 0.4], [0.035, 0.72]];
  const P = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.8); shape.splineThru(P(half.slice(1)));
  shape.lineTo(-0.035, 0.72); shape.splineThru(P(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]))); shape.lineTo(0, 1.8);
  for (const s of [1, -1]) {
    const h = new THREE.Path(); h.moveTo(s * 0.215, 1.22); h.lineTo(s * 0.262, 1.1); h.lineTo(s * 0.25, 0.99); h.lineTo(s * 0.222, 1.0); h.closePath(); shape.holes.push(h);
  }
  const fig = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.035, bevelSegments: 4, curveSegments: 6 }), mat(/* glsl */`
    varying vec3 vW,vN; varying float vY; uniform float uTime; void main(){ vec3 p=position; vY=p.y; p.x*=1.+.008*sin(uTime*1.4)*smoothstep(.9,1.4,p.y);
      vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  FOG + /* glsl */`
    varying vec3 vW,vN; varying float vY; uniform float uFade;
    void main(){ vec3 n=normalize(vN);
      float l = .01 + .95*pow(max(dot(n,normalize(vec3(.95,.35,-.1))),0.),1.6) + .4*pow(max(dot(n,normalize(vec3(-.95,.5,-.1))),0.),2.);
      l += .05*step(.5,n.z)*vnoise(vW.xy*9.); float a = .55*pow(max(n.x,0.),5.);
      if (hash(floor(gl_FragCoord.xy*.5)) > uFade) discard;
      fog(l,a,distance(vW,cameraPosition)); gl_FragColor=vec4(l,a,0.,1.); }`, { uniforms: { uFade: { value: 1 } } }));
  fig.position.set(2.55, 0, 27); scene.add(fig); R.fig = fig;

  // Pluie et poussière, toujours autour de la caméra
  const rp = [], rs = [];
  for (let i = 0; i < 1500; i++) { const x = rnd(), y = rnd(), z = rnd(); rp.push(x, y, z, x, y, z); rs.push(0, 1); }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('aE', new THREE.Float32BufferAttribute(rs, 1));
  const rain = new THREE.LineSegments(rg, mat(/* glsl */`
    attribute float aE; uniform float uTime; varying float vE;
    void main(){ vec3 b=vec3(46.,30.,46.); vec3 p=position*b; p.y-=uTime*34.; p.x+=uTime*3.;
      vec3 o=cameraPosition-b*.5; p=o+mod(p-o,b); p.y+=aE*1.1; p.x-=aE*.1; vE=aE;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`
    uniform float uRain; varying float vE; void main(){ gl_FragColor=vec4(.34*uRain*vE,0.,0.,1.); }`,
  { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  rain.frustumCulled = false; scene.add(rain); R.rain = rain;
  const dp = []; for (let i = 0; i < 700; i++) dp.push(rnd(), rnd(), rnd());
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, mat(/* glsl */`
    uniform float uTime,uPx; varying float vT; void main(){ vec3 b=vec3(70.,40.,70.); vec3 p=position*b+vec3(sin(uTime*.3+position.y*30.),uTime*.9,cos(uTime*.2+position.x*30.));
      vec3 o=cameraPosition-b*.5; p=o+mod(p-o,b); vec4 mv=viewMatrix*vec4(p,1.); vT=fract(position.x*91.);
      gl_Position=projectionMatrix*mv; gl_PointSize=clamp(uPx*.16/max(-mv.z,1.),1.,9.); }`, /* glsl */`
    uniform float uDust; varying float vT; void main(){ if(length(gl_PointCoord-.5)>.5) discard; gl_FragColor=vec4(.35*uDust,step(.6,vT)*uDust,0.,1.); }`,
  { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, uniforms: { uPx: R.glow.material.uniforms.uPx } }));
  dust.frustumCulled = false; scene.add(dust); R.dust = dust;

  // Sol mouillé : vrai reflet + ronds de pluie
  const ground = new Reflector(new THREE.PlaneGeometry(700, 700), {
    textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.003,
    shader: {
      name: 'sol', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: /* glsl */`uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW;
        void main(){ vR=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: FOG + /* glsl */`uniform sampler2D tDiffuse; uniform float uTime,uRain,uAmb,uKeyI; uniform vec3 uKey; varying vec4 vR; varying vec3 vW;
        float drops(vec2 p){ vec2 i=floor(p), f=fract(p)-.5; float h=hash(i), t=fract(uTime*.9+h); float r=length(f+(h-.5)*.4); return sin((r-t*.5)*50.)*smoothstep(.07,0.,abs(r-t*.45))*(1.-t); }
        void main(){
          float d = distance(vW,cameraPosition);
          float puddle = smoothstep(.35,.65,vnoise(vW.xz*.16));
          vec2 rip = vec2(vnoise(vW.xz*1.3+uTime*.5)-.5, vnoise(vW.zx*1.1-uTime*.4)-.5)*.02;
          float dr = (drops(vW.xz*1.1)+drops(vW.zx*1.7+5.))*uRain*smoothstep(45.,6.,d);
          vec2 uv = vR.xy/vR.w + rip + dr*.012;
          vec4 r = texture2D(tDiffuse, uv);
          vec2 g = abs(fract(vW.xz/4.)-.5); float joint = step(.485,max(g.x,g.y));
          float l = uAmb*.35 + uKeyI*.12*max(uKey.y,0.) - joint*.05 + dr*.1;
          float k = mix(.32,.8,puddle);
          l += r.r*k; float a = r.g*k;
          fog(l,a,d); gl_FragColor=vec4(l,a,0.,1.); }`,
    },
  });
  Object.assign(ground.material.uniforms, U);
  ground.rotation.x = -Math.PI / 2; scene.add(ground); R.ground = ground;
  return { scene, R };
}
