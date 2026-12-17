// Filtre final : la luminosité devient 4 encres + 1 accent, tramées en gros pixels (Bayer 4x4).
import * as THREE from 'three';
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.scale = 0.7;
    const rt = (depth) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: depth, type: THREE.UnsignedByteType });
    this.main = rt(true); this.b1 = rt(false); this.b2 = rt(false); this.ov = rt(true); this.ov.texture.minFilter = this.ov.texture.magFilter = THREE.NearestFilter;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.blur = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, hi: { value: 0 } }, vertexShader: VERT,
      fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float hi;
        vec4 s(vec2 u){ vec4 c=texture2D(t,u); return hi>.5 ? vec4(max(c.r-.82,0.)*1.2, c.g*c.g, 0.,1.) : c; }
        void main(){ vec4 c=s(vUv)*.2; for(int i=1;i<6;i++){ float f=float(i); float w=.4*exp(-f*f*.11)*.42; c+=(s(vUv+d*f*1.6)+s(vUv-d*f*1.6))*w; } gl_FragColor=c; }` });
    const C = () => ({ value: new THREE.Vector3() });
    this.u = { t: { value: null }, tb: { value: null }, res: { value: new THREE.Vector2(1, 1) }, cell: { value: 3 }, mouse: { value: new THREE.Vector2(-999, -999) }, lens: { value: 0 }, to: { value: this.ov.texture }, ov: { value: 0 },
      tear: { value: 0 }, time: { value: 0 }, c0: C(), c1: C(), c2: C(), c3: C(), ca: C() };
    this.fin = new THREE.ShaderMaterial({ depthTest: false, uniforms: this.u, vertexShader: VERT, fragmentShader: /* glsl */`
      uniform sampler2D t,tb,to; uniform vec2 res,mouse; uniform float ov,cell,lens,tear,time; uniform vec3 c0,c1,c2,c3,ca;
      float b2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
      float bayer(vec2 a){ return b2(a*.5)*.25+b2(a)+.03125; }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 px = gl_FragCoord.xy; float big = cell*10.;
        // loupe : autour du curseur la trame devient trois fois plus fine
        vec2 bc = (floor(px/big)+.5)*big; float inL = step(distance(bc,mouse), lens);
        float c = mix(cell, max(1.,floor(cell/3.+.5)), inL);
        vec2 id = floor(px/c); vec2 q = (id+.5)*c;
        float band = floor(q.y/(cell*9.)); float off = (h(vec2(band,floor(time*18.)))-.5)*tear*res.x*step(.55,h(vec2(band*1.7,floor(time*12.)))); q.x += off;
        vec2 uv = q/res; vec4 s = texture2D(t,uv), g = texture2D(tb,uv);
        float l = clamp(s.r + g.r*.5,0.,.999), a = clamp(s.g + g.g*.8,0.,1.);
        vec4 o = vec4(0.);
        if (ov > .5) { // pochettes et ruban : tramés de loin, en couleur de près (ou sous la loupe)
          o = texture2D(to,(px+vec2(off,0.))/res); vec4 oq = texture2D(to,uv);
          if (oq.a > .25) { l = clamp(dot(oq.rgb,vec3(.3,.59,.11))*1.08,0.,.999); a = 0.; }
        }
        float th = bayer(id); float v = l*3.; float lv = floor(v)+step(th,fract(v));
        vec3 col = lv<.5?c0:lv<1.5?c1:lv<2.5?c2:c3;
        if (a > th*.92+.06) col = ca;
        if (o.a > mix(.75,.25,inL)) col = o.rgb;
        gl_FragColor = vec4(col,1.);
      }` });
  }
  size(w, h, pr) {
    this.u.res.value.set(Math.floor(w * pr), Math.floor(h * pr));
    const k = Math.min(1, 1100 / w) * this.scale * (w < 700 ? 1.3 : 1);
    const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
    this.main.setSize(W, H); this.b1.setSize(W >> 2, H >> 2); this.b2.setSize(W >> 2, H >> 2); this.h = H;
    const R = this.u.res.value, z = Math.min(1, 1600 / R.x) * Math.min(1, this.scale / 0.7 + 0.15); this.ov.setSize(Math.round(R.x * z), Math.round(R.y * z));
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, over) {
    this.u.ov.value = over ? 1 : 0;
    if (over) { this.r.setClearColor(0, 0); this.r.setRenderTarget(this.ov); this.r.render(over, camera); }
    this.r.setRenderTarget(this.main); this.r.render(scene, camera);
    const b = this.blur.uniforms;
    b.t.value = this.main.texture; b.hi.value = 1; b.d.value.set(1 / this.b1.width, 0); this.pass(this.blur, this.b1);
    b.t.value = this.b1.texture; b.hi.value = 0; b.d.value.set(0, 1 / this.b1.height); this.pass(this.blur, this.b2);
    this.u.t.value = this.main.texture; this.u.tb.value = this.b2.texture; this.pass(this.fin, null);
  }
}
