// Generate the original Applied IQ welcome illustration once at build time.
// Keep the wireframe paths out of both the HTML and the React server payload.
export const dynamic = "force-static";

function point(t: number, s: number) {
  const radius = 156 + 61 * Math.cos(s) + 16 * Math.cos(3 * t + s);
  const x = radius * Math.cos(t);
  const y = radius * Math.sin(t);
  const z = 78 * Math.sin(s) + 68 * Math.sin(2 * t);
  return [(310 + x * 0.93 - y * 0.32).toFixed(1), (300 + (0.32 * x + 0.93 * y) * 0.71 - z * 0.87).toFixed(1)];
}

export function GET() {
  const lines = Array.from({ length: 156 }, (_, i) => {
    const t = (2 * Math.PI * i) / 156;
    const points = Array.from({ length: 73 }, (_, j) => point(t, (j * Math.PI) / 36).join(","));
    const bold = i % 13 === 0;
    const opacity = (0.5 + 0.32 * Math.sin(t * 3)).toFixed(4);
    return `<path d="M${points.join(" ")}Z" fill="none" stroke="${bold ? "#fff" : "#bebebe"}" opacity="${opacity}" stroke-width="${bold ? 1.6 : 1.05}"/>`;
  });
  const dots = [[0.5, 2], [2.9, 5.8], [4.4, 2.9], [5.6, 0], [1.45, 0.7]].map(([t, s]) => {
    const [x, y] = point(t, s);
    return `<circle cx="${x}" cy="${y}" r="10" fill="#f4f4f4" stroke="#000" stroke-width="4"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 600">${lines.join("")}${dots.join("")}</svg>`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
