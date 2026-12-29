// One set of parametric surfaces for both the animated journal and its static print.
// The two sides of the spread bow at the binding. Every leaf has a top, a bottom,
// and four edges, so the stack remains visible when the reader turns the book.
export function journal() {
  const positions = [],
    colors = [],
    indices = [];
  function grid(width, height, point, tint, reverse = false) {
    const start = positions.length / 3;
    for (let row = 0; row <= height; row++) {
      for (let col = 0; col <= width; col++) {
        const u = col / width,
          v = row / height;
        positions.push(...point(u, v));
        const tone = typeof tint === "function" ? tint(u, v) : tint;
        colors.push(tone, tone, tone);
        if (col === width || row === height) continue;
        const a = start + row * (width + 1) + col,
          b = a + 1,
          c = a + width + 1,
          d = c + 1;
        indices.push(...(reverse ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
  }
  function page(side, u, v, layer, lift = 0) {
    const base = layer === 0;
    const corner = Math.max(0, Math.abs(2 * v - 1) - 0.88);
    const extent = (base ? 1.14 : 1.1 - layer * 0.016) - 3.4 * corner * corner;
    const ridge = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const x = side * (0.018 + extent * u);
    const y = (2 * v - 1) * (base ? 0.775 : 0.73) + 0.087 * ridge + 0.064 * u;
    const z =
      0.22 * ridge + layer * 0.048 - 0.09 + (side < 0 ? 0.05 : 0.11) * u + lift;
    return [x, y, z];
  }
  for (const side of [-1, 1]) {
    for (let level = 0; level < 4; level++) {
      const thickness = level ? 0.031 : 0.045;
      const sheet = (u, v, d = 0) => page(side, u, v, level, d);
      grid(
        56,
        34,
        (u, v) => sheet(u, v),
        level === 3 ? (u) => 0.45 + Math.min(u * 4, 0.53) : level ? 0.62 : 0.17,
        side < 0,
      );
      grid(56, 12, (u, v) => sheet(u, v, -thickness), 0.23, side > 0);
      for (const end of [0, 1]) {
        grid(
          56,
          1,
          (u, v) => sheet(u, end, (v - 1) * thickness),
          level ? 0.52 : 0.24,
          side < 0 !== !!end,
        );
        grid(
          1,
          34,
          (u, v) => sheet(end, v, (u - 1) * thickness),
          level ? 0.62 : 0.15,
          side > 0 !== !!end,
        );
      }
    }
    // Ink follows the curvature of the paper. The right page holds a weekly chart.
    const ink = (x1, y1, x2, y2, tone = 0.001) =>
      grid(
        24,
        2,
        (u, v) => page(side, x1 + (x2 - x1) * u, y1 + (y2 - y1) * v, 3, 0.005),
        tone,
        side < 0,
      );
    ink(0.16, 0.795, 0.83, 0.867);
    if (side < 0) {
      for (const [y, w] of [
        [0.67, 0.56],
        [0.55, 0.67],
        [0.43, 0.46],
        [0.31, 0.61],
        [0.19, 0.39],
      ])
        ink(0.83 - w, y, 0.83, y + 0.054);
    } else {
      [0.16, 0.28, 0.22, 0.39, 0.53].forEach((h, i) =>
        ink(0.16 + i * 0.142, 0.16, 0.257 + i * 0.142, 0.16 + h),
      );
    }
  }
  // A bookmark projects below the binding, ending in a shallow V.
  grid(
    10,
    8,
    (u, v) => [
      0.12 + u * 0.141,
      -0.995 + v * 0.54 + (1 - v) * (1 - Math.abs(2 * u - 1)) * 0.085,
      0.066 + 0.08 * v,
    ],
    0.62,
  );
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}

// The WebGL renderer can be unavailable in a web view. Rasterize the same mesh
// onto the theme's dot grid so loading and reduced-capability displays agree.
const cols = 76, rows = 46;
function rasterize(mesh, turn = 0) {
  const { positions: p, colors: c, indices: faces } = mesh;
  const ct = Math.cos(turn), st = Math.sin(turn);
  const cells = new Map();
  const v = (i) => {
    const x = p[i * 3] * ct + p[i * 3 + 2] * st,
      y = p[i * 3 + 1],
      z = p[i * 3 + 2] * ct - p[i * 3] * st;
    return [
      cols / 2 + 30 * (x + z * 0.17 + y * 0.055),
      rows * 0.45 - 22 * (y + z * 0.19 - x * 0.055),
      z - 0.17 * x - 0.19 * y,
      c[i * 3],
    ];
  };
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, d] = [v(faces[i]), v(faces[i + 1]), v(faces[i + 2])];
    const area = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]);
    if (Math.abs(area) < 1e-6) continue;
    for (
      let x = Math.ceil(Math.min(a[0], b[0], d[0]));
      x <= Math.max(a[0], b[0], d[0]);
      x++
    )
      for (
        let y = Math.ceil(Math.min(a[1], b[1], d[1]));
        y <= Math.max(a[1], b[1], d[1]);
        y++
      ) {
        const u =
          ((b[1] - d[1]) * (x - d[0]) + (d[0] - b[0]) * (y - d[1])) / area;
        const w =
          ((d[1] - a[1]) * (x - d[0]) + (a[0] - d[0]) * (y - d[1])) / area;
        if (u < 0 || w < 0 || u + w > 1) continue;
        const z = u * a[2] + w * b[2] + (1 - u - w) * d[2],
          key = x + "," + y;
        if (!cells.has(key) || cells.get(key).z < z)
          cells.set(key, { x, y, z, tone: a[3] });
      }
  }
  const dots = new Uint8Array(cols * rows);
  for (const { x, y, z, tone } of cells.values()) {
    if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
    const opacity = Math.max(0.09, Math.min(1, tone * (0.71 + z * 0.75)));
    dots[y * cols + x] = Math.round(opacity * 255);
  }
  return dots;
}

export function journalPrint() {
  const dots = [];
  rasterize(journal()).forEach((alpha, index) => {
    if (!alpha) return;
    const x = index % cols, y = Math.floor(index / cols);
    dots.push(`<rect x="${x * 8}" y="${y * 11}" width="5.4" height="7.5" opacity="${(alpha / 255).toFixed(2)}"/>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" fill="#fff" viewBox="0 0 ${cols * 8} ${rows * 11}">${dots.join("")}</svg>`;
}

// Project the very same pages at the angles used by the theme. Software
// renderers can use this tiny depth-tested atlas instead of running a fluid
// simulation or reprojecting the mesh on the main thread on each scroll.
export function journalFrames() {
  const mesh = journal();
  const views = 17, turn = -0.42;
  const frames = Array.from({ length: views }, (_, i) =>
    Buffer.from(rasterize(mesh, turn * i / (views - 1))).toString("base64"),
  );
  return { cols, rows, turn, frames };
}
