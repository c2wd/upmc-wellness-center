// Every shape is one unbroken centreline, resampled to N evenly spaced points,
// so any shape can morph into any other point by point.
export const N = 1600;
export const SHAPES = ['labyrinth', 'wave', 'dumbbell', 'wheel', 'spring', 'lotus'];
const { PI, sin, cos, sqrt, abs, hypot, asin } = Math;

/** Seven-circuit classical labyrinth, walked from the entrance (bottom) to the centre. */
export function labyrinthPath(R = 2) {
  const d = R / 9;
  const pts = [];
  const radius = (circuit) => R - (circuit - 1) * d;
  const gap = 2 * d;
  const line = (x0, y0, x1, y1, n = 40) => {
    for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0]);
  };
  const end = (c, side) => [side * gap, -sqrt(radius(c) ** 2 - gap ** 2)];
  // side: -1 starts left of the entrance axis, 1 starts right.
  const circuit = (c, side) => {
    const r = radius(c), off = asin(gap / r), sweep = 2 * PI - 2 * off;
    for (let i = 0; i <= 400; i++) {
      const a = -PI / 2 + side * (off + (sweep * i) / 400);
      pts.push([r * cos(a), r * sin(a), 0]);
    }
  };
  const turn = (from, to, side) => {
    const [x, y0] = end(from, side), [, y1] = end(to, side);
    const bulge = (abs(from - to) / 2) * d;
    for (let i = 1; i < 60; i++) {
      const a = (PI * i) / 60;
      pts.push([x - side * bulge * sin(a), (y0 + y1) / 2 + ((y0 - y1) / 2) * cos(a), 0]);
    }
  };
  const [sx, sy] = end(3, -1);
  line(0, -R - 1.6 * d, 0, sy - 0.8 * d);
  for (let i = 1; i < 30; i++) {
    const t = i / 30, u = 1 - t;
    pts.push([t * t * sx, u * u * (sy - 0.8 * d) + 2 * u * t * sy + t * t * sy, 0]);
  }
  let side = -1;
  const order = [3, 2, 1, 4, 7, 6, 5];
  order.forEach((c, i) => {
    circuit(c, side);
    side = -side;
    if (i < order.length - 1) turn(c, order[i + 1], side);
  });
  const [ex, ey] = end(5, side);
  for (let i = 1; i < 30; i++) {
    const t = i / 30, u = 1 - t;
    pts.push([u * u * ex, u * u * ey + 2 * u * t * ey + t * t * (ey + 0.8 * d), 0]);
  }
  line(0, ey + 0.8 * d, 0, 0);
  return pts;
}

const make = {
  labyrinth: () => labyrinthPath(2),
  wave() {
    const pts = [], rows = 9, gap = 0.44, half = 2.1;
    for (let r = 0; r < rows; r++) {
      const y = (r - (rows - 1) / 2) * gap, dir = r % 2 ? -1 : 1;
      for (let i = 0; i <= 160; i++) pts.push([dir * half * ((2 * i) / 160 - 1), y, 0]);
      if (r < rows - 1) for (let i = 1; i < 30; i++) {
        const a = -PI / 2 + (PI * i) / 30;
        pts.push([dir * (half + (gap / 2) * cos(a)), y + gap / 2 + (gap / 2) * sin(a), 0]);
      }
    }
    return pts;
  },
  dumbbell() {
    const pts = [], turns = 46, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i <= 9000; i++) {
      const u = i / 9000, x = -2.05 + 4.1 * u, m = abs(x);
      const r = 0.17 + 0.95 * step(0.86, 0.94, m) - 0.36 * step(1.34, 1.42, m) - 0.58 * step(1.78, 1.88, m);
      const a = u * turns * 2 * PI;
      pts.push([x, r * cos(a), r * sin(a)]);
    }
    return pts;
  },
  wheel() {
    const pts = [], R = 1.85, spokes = 18;
    for (let i = 0; i <= 1200; i++) {
      const a = (i / 1200) * 6 * PI;
      pts.push([R * cos(a), R * sin(a), 0.16 * cos(a / 3)]);
    }
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * 2 * PI, b = ((s + 1) / spokes) * 2 * PI, z = s % 2 ? 0.16 : -0.16;
      const P = [[R * cos(a), R * sin(a), 0], [0.26 * cos(a + 0.5), 0.26 * sin(a + 0.5), z], [0.26 * cos(b - 0.5), 0.26 * sin(b - 0.5), z], [R * cos(b), R * sin(b), 0]];
      for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++) pts.push(P[k].map((v, j) => v + ((P[k + 1][j] - v) * i) / 40));
    }
    return pts;
  },
  spring() {
    const pts = [], turns = 11;
    for (let i = 0; i <= 6000; i++) {
      const u = i / 6000, a = u * turns * 2 * PI, e = Math.min(1, Math.min(u, 1 - u) * 14);
      pts.push([-2 + 4 * u, 0.86 * e * cos(a), 0.86 * e * sin(a)]);
    }
    return pts;
  },
  lotus() {
    const pts = [];
    [[2.05, 0, 0], [1.6, 0.45, PI / 8], [1.05, 0.85, 0]].forEach(([R, lift, off]) => {
      for (let i = 0; i <= 3200; i++) {
        const a = (i / 3200) * 2 * PI, s = abs(sin(4 * a)) ** 0.75;
        pts.push([R * s * cos(a + off), R * s * sin(a + off), 0.12 + lift * s * s]);
      }
    });
    return pts;
  },
};

export function resample(pts, n = N) {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const total = len.at(-1), out = [];
  for (let i = 0, j = 1; i < n; i++) {
    const s = (total * i) / (n - 1);
    while (j < len.length - 1 && len[j] < s) j++;
    const f = (s - len[j - 1]) / (len[j] - len[j - 1] || 1);
    out.push(pts[j - 1].map((v, k) => v + (pts[j][k] - v) * f));
  }
  return out;
}

const smooth = (pts, passes) => {
  for (; passes > 0; passes--) pts = pts.map((p, i) => (i && i < pts.length - 1 ? p.map((v, k) => (pts[i - 1][k] + 2 * v + pts[i + 1][k]) / 4) : p));
  return pts;
};

/** Parallel-transported normals, so the tube never twists or collapses. */
function normals(pts) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let n = [0.05, 0.05, 1];
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let t = b.map((v, k) => v - a[k]);
    const l = hypot(...t) || 1;
    t = t.map((v) => v / l);
    const d = dot(n, t);
    const m = n.map((v, k) => v - d * t[k]);
    const ml = hypot(...m);
    if (ml > 1e-4) n = m.map((v) => v / ml);
    return n;
  });
}

/** Two N x SHAPES float textures' worth of data: positions and normals. */
export function shapeData() {
  const pos = new Float32Array(N * SHAPES.length * 4), nor = new Float32Array(pos.length);
  SHAPES.forEach((name, s) => {
    const pts = smooth(resample(make[name]()), name === 'labyrinth' ? 3 : 1);
    normals(pts).forEach((n, i) => {
      pos.set([...pts[i], 1], (s * N + i) * 4);
      nor.set([...n, 0], (s * N + i) * 4);
    });
  });
  return { pos, nor };
}
