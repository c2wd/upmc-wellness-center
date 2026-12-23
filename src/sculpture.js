import {
  BufferAttribute, BufferGeometry, Color, DataTexture, FloatType, GLSL3, Group, Mesh,
  PerspectiveCamera, RGBAFormat, RawShaderMaterial, Scene, WebGLRenderer,
} from 'three';
import { N, SHAPES, shapeData } from './shapes.js';

const RADIAL = 9;
const RADII = [0.062, 0.05, 0.03, 0.036, 0.075, 0.032];

const vertexShader = /* glsl */ `
precision highp float;
precision highp sampler2D;
in float aIndex;
in float aAngle;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform mat3 normalMatrix;
uniform sampler2D uPos, uNor;
uniform float uMorph, uTime, uSpin, uRadii[6];
out vec3 vN;
out vec3 vV;
out float vT;
const float LAST = ${N - 1}.0;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

vec3 move(vec3 p, int s) {
  if (s == 1) p.z += 0.2 * sin(p.x * 1.9 + uTime * 1.5) + 0.12 * sin(p.y * 2.6 - uTime * 1.1 + p.x);
  else if (s == 3) p.xy = rot(uSpin) * p.xy;
  else if (s == 4) p.x *= 0.92 + 0.16 * sin(uTime * 1.1);
  else if (s == 5) { float b = 1.0 + 0.06 * sin(uTime * 0.9); p *= vec3(b, b, 2.0 - b); }
  return p;
}
float blend(int i) {
  float f = fract(uMorph), t = float(i) / LAST;
  return smoothstep(0.0, 1.0, clamp(f * 1.6 - t * 0.6, 0.0, 1.0));
}
vec3 centre(int i) {
  i = clamp(i, 0, ${N - 1});
  int a = int(floor(uMorph)), b = min(a + 1, ${SHAPES.length - 1});
  return mix(move(texelFetch(uPos, ivec2(i, a), 0).xyz, a), move(texelFetch(uPos, ivec2(i, b), 0).xyz, b), blend(i));
}
void main() {
  int i = int(aIndex + 0.5);
  int a = int(floor(uMorph)), b = min(a + 1, ${SHAPES.length - 1});
  vec3 na = texelFetch(uNor, ivec2(i, a), 0).xyz, nb = texelFetch(uNor, ivec2(i, b), 0).xyz;
  if (a == 3) na.xy = rot(uSpin) * na.xy;
  if (b == 3) nb.xy = rot(uSpin) * nb.xy;
  float k = blend(i);
  vec3 c = centre(i);
  vec3 t = normalize(centre(i + 1) - centre(i - 1) + 1e-6);
  vec3 n = mix(na, nb, k);
  n -= dot(n, t) * t;
  if (dot(n, n) < 1e-3) n = cross(t, vec3(0.31, 0.9, 0.2));
  n = normalize(n);
  vec3 dir = cos(aAngle) * n + sin(aAngle) * cross(t, n);
  float along = aIndex / LAST;
  float cap = smoothstep(0.0, 0.003, along) * smoothstep(0.0, 0.003, 1.0 - along);
  vec4 mv = modelViewMatrix * vec4(c + dir * mix(uRadii[a], uRadii[b], k) * cap, 1.0);
  vN = normalMatrix * dir;
  vV = -mv.xyz;
  vT = along;
  gl_Position = projectionMatrix * mv;
}`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec3 vN;
in vec3 vV;
in float vT;
uniform vec3 uBase, uShade, uGlow;
uniform float uDraw, uPulse;
out vec4 outColor;
void main() {
  if (vT > uDraw) discard;
  vec3 n = normalize(vN), v = normalize(vV), l = normalize(vec3(-0.45, 0.8, 0.55));
  float lit = smoothstep(-0.55, 0.9, dot(n, l));
  float spec = pow(max(dot(n, normalize(l + v)), 0.0), 42.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 c = mix(uShade, uBase, lit) + spec * 0.55 + rim * uBase * 0.25;
  // The walker: a bright head with a long fading trail behind it.
  float d = uPulse - vT;
  float trail = d > 0.0 ? exp(-d * 9.0) : 0.0;
  c = mix(c, uGlow * (0.72 + 0.38 * lit) + spec * 0.4, trail);
  outColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

let data;

function tube() {
  const index = new Float32Array(N * RADIAL), angle = new Float32Array(N * RADIAL), faces = new Uint16Array((N - 1) * RADIAL * 6);
  for (let i = 0, f = 0; i < N; i++) for (let r = 0; r < RADIAL; r++) {
    const v = i * RADIAL + r;
    index[v] = i;
    angle[v] = (r / RADIAL) * Math.PI * 2;
    if (i < N - 1) {
      const w = i * RADIAL + ((r + 1) % RADIAL);
      faces.set([v, w, v + RADIAL, w, w + RADIAL, v + RADIAL], f);
      f += 6;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('aIndex', new BufferAttribute(index, 1));
  g.setAttribute('aAngle', new BufferAttribute(angle, 1));
  g.setIndex(new BufferAttribute(faces, 1));
  return g;
}

const texture = (array) => {
  const t = new DataTexture(array, N, SHAPES.length, RGBAFormat, FloatType);
  t.needsUpdate = true;
  return t;
};

/**
 * One continuous line in 3D. Tween `state`; it renders itself while on screen.
 * x and y are offsets in fractions of the view; size is the fraction of the shorter view side it fills.
 */
export class Sculpture {
  constructor(host, state) {
    this.host = host;
    this.state = { morph: 0, draw: 1, pulse: 1, x: 0, y: 0, size: 0.8, rx: 0, ry: 0, rz: 0, base: '#C7B4E2', shade: '#4D104A', glow: '#CDDC29', ...state };
    this.pointer = { x: 0, y: 0 };
    this.sway = { x: 0, y: 0 };
    this.spin = 0;
    this.visible = false;
    data ??= shapeData();

    this.renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'sculpture';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);

    this.uniforms = {
      uPos: { value: texture(data.pos) }, uNor: { value: texture(data.nor) }, uRadii: { value: RADII },
      uMorph: { value: 0 }, uTime: { value: 0 }, uSpin: { value: 0 }, uDraw: { value: 1 }, uPulse: { value: 0 },
      uBase: { value: new Color() }, uShade: { value: new Color() }, uGlow: { value: new Color() },
    };
    const mesh = new Mesh(tube(), new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: this.uniforms }));
    mesh.frustumCulled = false;
    this.group = new Group().add(mesh);
    this.scene = new Scene().add(this.group);
    this.camera = new PerspectiveCamera(32, 1, 0.1, 60);
    this.camera.position.z = 10;

    this.resizer = new ResizeObserver(() => { this.resize(); this.render(0, 0); });
    this.resizer.observe(host);
    this.watcher = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; });
    this.watcher.observe(host);
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 2 : 1.6));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewH = 2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.z;
    this.viewW = this.viewH * this.camera.aspect;
  }

  render(time, dt) {
    const s = this.state, u = this.uniforms;
    this.sway.x += (this.pointer.x - this.sway.x) * Math.min(1, dt * 3);
    this.sway.y += (this.pointer.y - this.sway.y) * Math.min(1, dt * 3);
    this.spin -= dt * 1.4;
    u.uMorph.value = Math.min(s.morph, SHAPES.length - 1);
    u.uTime.value = time;
    u.uSpin.value = this.spin;
    u.uDraw.value = s.draw;
    u.uPulse.value = s.pulse;
    u.uBase.value.set(s.base);
    u.uShade.value.set(s.shade);
    u.uGlow.value.set(s.glow);
    this.group.scale.setScalar((Math.min(this.viewH, this.viewW) * s.size) / 4);
    this.group.position.set(s.x * this.viewW, s.y * this.viewH, 0);
    this.group.rotation.set(s.rx + this.sway.y * 0.14, s.ry + this.sway.x * 0.2, s.rz);
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.resizer.disconnect();
    this.watcher.disconnect();
    this.uniforms.uPos.value.dispose();
    this.uniforms.uNor.value.dispose();
    this.group.children[0].geometry.dispose();
    this.group.children[0].material.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
