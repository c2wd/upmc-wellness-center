// Two-colour photographs that spread into one another like ink. Colours run from `dark` to `light`
// only, so text that is readable on both ends is readable over any part of any photo.
import { Color, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, Vector2, WebGLRenderer } from 'three';

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D a, b;
uniform vec2 size, aSize, bSize, aFocus, bFocus, origin;
uniform vec3 aDark, aLight, bDark, bLight;
uniform float p;
vec2 cover(vec2 uv, vec2 image, vec2 focus) {
  float s = size.x / size.y, i = image.x / image.y;
  vec2 k = s > i ? vec2(1., i / s) : vec2(s / i, 1.);
  return uv * k + (1. - k) * focus;
}
float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 v) {
  vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 v) { return noise(v) * .55 + noise(v * 2.1 + 7.) * .28 + noise(v * 4.7 + 3.) * .17; }
vec3 tone(sampler2D t, vec2 uv, vec3 dark, vec3 light) {
  float g = dot(texture2D(t, uv).rgb, vec3(.3, .59, .11));
  return mix(dark, light, smoothstep(.04, .92, g));
}
void main() {
  vec3 from = tone(a, cover(vUv, aSize, aFocus), aDark, aLight);
  if (p <= 0.) { gl_FragColor = vec4(from, 1.); return; }
  vec2 ratio = vec2(size.x / size.y, 1.);
  vec2 v = (vUv - origin) * ratio;
  float reach = length(ratio) + .7;
  float edge = p * reach - length(v) - cloud(v * 3.2) * .62;
  float wet = smoothstep(0., .012, edge);
  vec2 pull = normalize(v + 1e-4) * .05 * (1. - smoothstep(0., .5, edge));
  vec3 to = tone(b, cover(vUv - pull, bSize, bFocus), bDark, bLight);
  to = mix(bDark, to, smoothstep(0., .16, edge));
  gl_FragColor = vec4(mix(from, to, wet), 1.);
}`;

export class Ink {
  static async create(host, first) {
    const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
    const ink = new Ink(host, renderer);
    try { ink.set('a', first, await ink.load(first)); } catch (e) { ink.destroy(); throw e; }
    host.append(renderer.domElement);
    ink.resize();
    return ink;
  }
  constructor(host, renderer) {
    this.host = host; this.renderer = renderer; this.cache = new Map(); this.loader = new TextureLoader();
    const v = () => ({ value: new Vector2(0.5, 0.5) }), c = () => ({ value: new Color() });
    this.u = { a: { value: null }, b: { value: null }, size: v(), aSize: v(), bSize: v(), aFocus: v(), bFocus: v(), origin: v(), aDark: c(), aLight: c(), bDark: c(), bLight: c(), p: { value: 0 } };
    this.material = new ShaderMaterial({ uniforms: this.u, fragmentShader: FRAGMENT, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false });
    this.geometry = new PlaneGeometry(2, 2);
    this.scene = new Scene().add(new Mesh(this.geometry, this.material));
    this.camera = new OrthographicCamera();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
  }
  load({ src }) {
    if (!this.cache.has(src)) this.cache.set(src, this.loader.loadAsync(src).then((t) => { t.generateMipmaps = false; t.minFilter = LinearFilter; return t; }));
    return this.cache.get(src);
  }
  set(slot, look, texture) {
    const { u } = this;
    u[slot].value = texture;
    u[`${slot}Size`].value.set(texture.image.width, texture.image.height);
    u[`${slot}Focus`].value.set(look.focus[0], 1 - look.focus[1]);
    // Raw sRGB values in, raw values out: no colour management in between.
    u[`${slot}Dark`].value.setStyle(look.dark, '');
    u[`${slot}Light`].value.setStyle(look.light, '');
  }
  async prepare(look, x, y) { this.set('b', look, await this.load(look)); this.u.origin.value.set(x, 1 - y); }
  get progress() { return this.u.p.value; }
  set progress(v) { this.u.p.value = v; this.render(); }
  settle(look) { return this.load(look).then((t) => { this.set('a', look, t); this.progress = 0; }); }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(w, h, false);
    this.u.size.value.set(w, h);
    this.render();
  }
  render() { if (this.u.a.value) this.renderer.render(this.scene, this.camera); }
  destroy() { this.observer.disconnect(); this.geometry.dispose(); this.material.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
