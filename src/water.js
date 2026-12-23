import { GLSL3, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, Scene, TextureLoader, Vector2, Vector4, WebGLRenderer } from 'three';

const DROPS = 8;
const LIFE = 2.6;

const vertexShader = /* glsl */ `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFrom, uTo;
uniform vec4 uFitFrom, uFitTo;      // cover-fit scale (xy) and offset (zw)
uniform vec4 uDrops[${DROPS}];      // x, y, age, strength
uniform float uProgress, uTime, uAspect;

vec3 photo(sampler2D map, vec4 fit, vec2 uv, float zoom) {
  uv = (uv - 0.5) * zoom + 0.5;
  return texture(map, clamp(uv, 0.0, 1.0) * fit.xy + fit.zw).rgb;
}

void main() {
  vec2 shift = vec2(0.0);
  float light = 0.0;

  // Rings spreading from the pointer.
  for (int i = 0; i < ${DROPS}; i++) {
    vec4 drop = uDrops[i];
    if (drop.w <= 0.0) continue;
    vec2 away = (vUv - drop.xy) * vec2(uAspect, 1.0);
    float r = length(away), reach = drop.z * 0.26;
    float ring = sin((r - reach) * 62.0) * exp(-pow((r - reach) * 9.0, 2.0)) * exp(-drop.z * 1.7) * drop.w;
    shift += away / (r + 1e-3) * ring * 0.008;
    light += ring * 0.1;
  }

  // A sheet of water crossing on the diagonal. The bend stays slight and close to the
  // edge: these are photos of people, and a stronger one distorts faces.
  float p = uProgress, active_ = smoothstep(0.0, 0.12, p) * smoothstep(1.0, 0.88, p);
  vec2 dir = normalize(vec2(1.0, 0.42));
  float across = dot(vUv, dir) / (dir.x + dir.y);
  across += 0.035 * sin(vUv.y * 7.0 + uTime * 1.3) + 0.018 * sin(vUv.y * 17.0 - uTime * 2.1);
  float front = mix(-0.3, 1.3, p), d = across - front;
  float band = exp(-pow(d / 0.075, 2.0)) * active_;
  float wave = sin(d * 85.0) * band;
  shift += dir * wave * 0.0065 + vec2(-dir.y, dir.x) * band * 0.003 * sin(vUv.y * 24.0 + uTime * 2.0);
  light += wave * 0.07 + band * 0.1;

  vec3 a = photo(uFrom, uFitFrom, vUv + shift, 1.0 - 0.05 * p);
  vec3 b = photo(uTo, uFitTo, vUv + shift, 0.93 + 0.07 * p);
  float arrived = p <= 0.0 ? 0.0 : p >= 1.0 ? 1.0 : 1.0 - smoothstep(-0.05, 0.05, d);
  outColor = vec4(mix(a, b, arrived) + light, 1.0);
}`;

/**
 * Shows a stack of photos as one water surface. Set `position` to blend:
 * 0 is the first photo, 1 the second, 1.4 is 40% of the way from second to third.
 */
export class Water {
  static async create(host, images) {
    const loader = new TextureLoader();
    // Taken from the page's own images, so photos are swapped in the editor.
    const textures = await Promise.all(images.map((img) => loader.loadAsync(img.currentSrc || img.src)));
    return new Water(host, images, textures);
  }

  constructor(host, images, textures) {
    this.host = host;
    this.images = images;
    this.position = 0;
    this.pair = null; // [from, to] blends any two photos by `mix` instead of `position`
    this.mix = 0;
    this.drops = Array.from({ length: DROPS }, () => new Vector4(0, 0, 0, 0));
    this.last = new Vector2(-1, -1);
    this.visible = false;
    this.dirty = true;
    this.textures = textures.map((t) => { t.minFilter = LinearFilter; t.generateMipmaps = false; return t; });

    this.renderer = new WebGLRenderer({ antialias: false });
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'water';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.canvas);
    host.classList.add('has-water');

    this.uniforms = {
      uFrom: { value: null }, uTo: { value: null }, uFitFrom: { value: new Vector4() }, uFitTo: { value: new Vector4() },
      uDrops: { value: this.drops }, uProgress: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
    };
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: this.uniforms }));
    this.scene = new Scene().add(this.mesh);
    this.camera = new OrthographicCamera(-1, 1, 1, -1, -1, 1);

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.watcher = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.dirty = true; });
    this.watcher.observe(host);
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setSize(w, h, false);
    this.uniforms.uAspect.value = w / h;
    // Same result as object-fit: cover with each image's own object-position.
    this.fits = this.textures.map(({ image }, i) => {
      const ratio = w / h / (image.width / image.height), sx = Math.min(1, ratio), sy = Math.min(1, 1 / ratio);
      const [fx, fy] = getComputedStyle(this.images[i]).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      return new Vector4(sx, sy, (1 - sx) * fx, (1 - sy) * (1 - fy));
    });
    this.dirty = true;
    this.render(0, 0);
  }

  /** Client coordinates; drops are spaced out so slow movement stays calm. */
  touch(x, y) {
    const box = this.host.getBoundingClientRect();
    const u = (x - box.left) / box.width, v = 1 - (y - box.top) / box.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    if (Math.hypot((u - this.last.x) * this.uniforms.uAspect.value, v - this.last.y) < 0.09) return;
    this.last.set(u, v);
    this.drops.reduce((a, b) => (b.w <= 0 || b.z > a.z ? b : a)).set(u, v, 0, 1);
  }

  render(time, dt) {
    let rippling = false;
    this.drops.forEach((d) => {
      if (d.w <= 0) return;
      d.z += dt;
      if (d.z > LIFE) d.w = 0;
      rippling = true;
    });
    const end = this.textures.length - 1, at = Math.min(Math.max(this.position, 0), end), i = this.pair ? this.pair[0] : Math.min(Math.floor(at), Math.max(end - 1, 0));
    const p = this.pair ? this.mix : at - i, moving = p > 0 && p < 1;
    if (!rippling && !moving && !this.dirty && at === this.drawn) return;
    this.dirty = rippling;
    this.drawn = at;
    const u = this.uniforms, j = this.pair ? this.pair[1] : Math.min(i + 1, end);
    u.uFrom.value = this.textures[i];
    u.uTo.value = this.textures[j];
    u.uFitFrom.value = this.fits[i];
    u.uFitTo.value = this.fits[j];
    u.uProgress.value = p;
    u.uTime.value = time;
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.resizer.disconnect();
    this.watcher.disconnect();
    this.textures.forEach((t) => t.dispose());
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.host.classList.remove('has-water');
  }
}
