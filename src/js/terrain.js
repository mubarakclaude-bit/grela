import { Color, Mesh, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';

/*
 * Live topographic terrain — the brand's contour pattern rendered as a real surface.
 * `setView(t)` blends between an oblique 3D view (t = 0) and the flat plan view
 * seen on the brand artwork (t = 1). The cursor presses ripples into the terrain.
 */

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec2 mod289(vec2 x){return x-floor(x*(1.0/289.0))*289.0;}
vec3 permute(vec3 x){return mod289(((x*34.0)+1.0)*x);}
float snoise(vec2 v){
  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod289(i);
  vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));
  vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);
  m=m*m;m=m*m;
  vec3 x=2.0*fract(p*C.www)-1.0;vec3 h=abs(x)-0.5;vec3 ox=floor(x+0.5);vec3 a0=x-ox;
  m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.0*dot(m,g);
}
float fbm(vec2 p){
  float v=0.0;float a=0.5;
  mat2 r=mat2(0.8,-0.6,0.6,0.8);
  for(int i=0;i<4;i++){v+=a*snoise(p);p=r*p*2.03+11.7;a*=0.5;}
  return v;
}
`;

const RIPPLES = 6;

const HEIGHT = /* glsl */ `
uniform float uTime;
uniform vec2 uDrift;
uniform vec2 uMouse;
uniform float uMouseAmt;
uniform vec3 uRipples[${RIPPLES}];
float terrain(vec2 p){
  vec2 q=p*0.085+uDrift;
  float h=fbm(q+vec2(0.0,uTime*0.004));
  h+=0.35*fbm(q*0.45-vec2(uTime*0.002,0.0));
  // cursor lifts a soft mound, like water pooling at an emitter
  float d=distance(p,uMouse);
  h+=uMouseAmt*0.55*exp(-d*d*0.08);
  for(int i=0;i<${RIPPLES};i++){
    vec3 r=uRipples[i];
    float age=uTime-r.z;
    if(age>0.0&&age<6.0){
      float rd=distance(p,r.xy);
      float front=age*2.6;
      h+=0.22*sin((rd-front)*2.2)*exp(-abs(rd-front)*0.9)*exp(-age*0.6);
    }
  }
  return h;
}
`;

const vertexShader = /* glsl */ `
${NOISE}
${HEIGHT}
uniform float uRelief;
varying float vH;
varying vec2 vP;
varying float vDepth;
void main(){
  vec3 pos=position;
  vec2 p=pos.xy;
  float h=terrain(p);
  vH=h;vP=p;
  pos.z+=h*uRelief;
  vec4 mv=modelViewMatrix*vec4(pos,1.0);
  vDepth=-mv.z;
  gl_Position=projectionMatrix*mv;
}
`;

const fragmentShader = /* glsl */ `
${NOISE}
${HEIGHT}
uniform vec3 uBg;
uniform vec3 uLine;
uniform vec3 uGold;
uniform float uTop;
uniform float uFogNear;
uniform float uFogFar;
uniform float uDensity;
varying float vH;
varying vec2 vP;
varying float vDepth;
float contour(float v,float w){
  float f=fract(v);
  float d=min(f,1.0-f);
  float fw=fwidth(v)*w;
  return 1.0-smoothstep(0.0,fw,d);
}
void main(){
  // per-pixel height keeps contour lines smooth at any mesh resolution
  float h=terrain(vP);
  float lv=h*uDensity;
  float minor=contour(lv,1.0);
  float major=contour(lv/5.0,1.8);
  float cursor=exp(-pow(distance(vP,uMouse),2.0)*0.05)*uMouseAmt;

  // oblique: luminous gold survey lines; plan: the quiet darker lines of the brand pattern
  vec3 obliqueLine=mix(uLine,uGold,0.55+0.45*major);
  vec3 planLine=mix(uLine,uGold,0.06+0.22*major+0.5*cursor);
  vec3 lineCol=mix(obliqueLine,planLine,uTop);
  float alpha=max(minor*mix(0.55,0.9,uTop),major*0.95);
  alpha*=mix(1.0,0.85,uTop);

  vec3 col=mix(uBg,lineCol,alpha);
  // faint elevation shading so the surface reads as land
  col+=vec3(0.018,0.022,0.014)*h*(1.0-uTop);
  col=mix(col,uGold,cursor*0.05);

  float fog=smoothstep(uFogNear,uFogFar,vDepth);
  col=mix(col,uBg,fog*(1.0-uTop));
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}
`;

export class Terrain {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.view = opts.view ?? 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(38, 1, 0.1, 200);

    const bg = new Color('#263828');
    this.renderer.setClearColor(bg, 1);

    this.uniforms = {
      uTime: { value: 0 },
      uDrift: { value: new Vector2(opts.seed ?? 3.1, 1.7) },
      uMouse: { value: new Vector2(999, 999) },
      uMouseAmt: { value: 0 },
      uRipples: { value: Array.from({ length: RIPPLES }, () => new Vector3(0, 0, -99)) },
      uRelief: { value: 1.6 },
      uBg: { value: bg },
      uLine: { value: new Color('#1a291d') },
      uGold: { value: new Color('#d4c48a') },
      uTop: { value: 0 },
      uFogNear: { value: 14 },
      uFogFar: { value: 38 },
      uDensity: { value: 4.2 },
    };

    const geo = new PlaneGeometry(90, 90, 360, 360);
    const mat = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms });
    this.mesh = new Mesh(geo, mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.scene.add(this.mesh);

    this.raycaster = new Raycaster();
    this.ground = new Plane(new Vector3(0, 1, 0), 0);
    this.pointer = new Vector2();
    this.hit = new Vector3();
    this.mouseTarget = 0;
    this.tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    this.rippleIndex = 0;
    this.lastRipple = 0;
    this.last = performance.now();
    this.visible = true;

    this.resize = this.resize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', (e) => this.onPointer(e), { passive: true });
    window.addEventListener('pointerdown', (e) => this.onPointer(e, true), { passive: true });
    document.addEventListener('visibilitychange', () => { this.visible = !document.hidden; });
    this.resize();
    this.setView(this.view);
    requestAnimationFrame(this.loop);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  onPointer(e, click = false) {
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    this.tilt.tx = this.pointer.x;
    this.tilt.ty = this.pointer.y;
    this.mouseTarget = 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.ground, this.hit)) return;
    // plane is rotated -90° about X, so world (x, z) maps to local (x, -z)
    const local = { x: this.hit.x, y: -this.hit.z };
    this.uniforms.uMouse.value.lerp(new Vector2(local.x, local.y), this.uniforms.uMouseAmt.value < 0.05 ? 1 : 0.35);
    const t = this.uniforms.uTime.value;
    if (click || t - this.lastRipple > 0.45) {
      this.lastRipple = t;
      this.uniforms.uRipples.value[this.rippleIndex].set(local.x, local.y, t);
      this.rippleIndex = (this.rippleIndex + 1) % RIPPLES;
    }
  }

  /** 0 = oblique terrain, 1 = flat plan (brand pattern). */
  setView(t) {
    this.view = Math.min(1, Math.max(0, t));
  }

  /** Terrain height readout for the HUD, approximated from the shader's mouse state. */
  get mouseLocal() { return this.uniforms.uMouse.value; }

  loop() {
    requestAnimationFrame(this.loop);
    if (!this.visible || this.covered) return;
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    const u = this.uniforms;
    u.uTime.value += this.reduced ? 0 : dt;
    u.uMouseAmt.value += (this.mouseTarget - u.uMouseAmt.value) * 0.04;
    this.tilt.x += (this.tilt.tx - this.tilt.x) * 0.04;
    this.tilt.y += (this.tilt.ty - this.tilt.y) * 0.04;

    const v = this.view;
    const e = v * v * (3 - 2 * v);
    u.uTop.value = e;
    u.uRelief.value = 1.7 * (1 - e) + 0.001;

    // oblique survey camera → overhead plan camera
    const drift = this.reduced ? 0 : u.uTime.value * 0.06;
    const ob = new Vector3(Math.sin(drift * 0.3) * 2 + this.tilt.x * 1.5, 5.2 + this.tilt.y * 0.6, 12.5);
    const top = new Vector3(0, 21, 0.001);
    this.camera.position.lerpVectors(ob, top, e);
    const look = new Vector3(this.tilt.x * 0.8 * (1 - e), 0, -4 * (1 - e));
    this.camera.lookAt(look);
    this.camera.fov = 38 - 6 * e;
    this.camera.updateProjectionMatrix();

    this.renderer.render(this.scene, this.camera);
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
