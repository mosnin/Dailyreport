import { motionOff } from "../../lib/motion-preference";

// Injected by build.mjs. The headless renderer and the SVG print use the
// original journal geometry and grid. No remote assets or runtime mesh work.
declare const JOURNAL_VIEWS: {
  cols: number;
  rows: number;
  turn: number;
  frames: string[];
};

type Placement = { x: number; y: number; height: number; turn: number };
type Layout = { handCenterY: number; handHeight: number };
type Options = { reducedMotion: boolean; layout: Layout };

function hardware(canvas: HTMLCanvasElement, attributes: WebGLContextAttributes) {
  try {
    const gl = canvas.getContext("webgl2", { ...attributes, failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    // Some browsers return an emulated context even with the caveat flag.
    // Decide locally and never save or transmit a renderer identifier.
    const details = gl.getExtension("WEBGL_debug_renderer_info");
    if (details && /swiftshader|llvmpipe|software rasterizer|softpipe|lavapipe/i.test(
      gl.getParameter(details.UNMASKED_RENDERER_WEBGL),
    )) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function createJournal(
  canvas: HTMLCanvasElement,
  options: Options,
  attributes: WebGLContextAttributes,
  full: (canvas: HTMLCanvasElement, options: Options) => object | null,
) {
  if (motionOff()) return null;
  if (hardware(canvas, attributes)) {
    const renderer = full(canvas, options);
    if (renderer) return renderer;
  }
  // A WebGL surface can't also have a 2D context. Keep the original element
  // for the theme to remove on unmount. Use its original placement controller.
  const surface = document.createElement("canvas");
  const brush = surface.getContext("2d");
  if (!brush) return null;
  const context = brush;
  canvas.style.display = "none";
  surface.className = "rq-journal-dots";
  surface.setAttribute("aria-hidden", "true");
  canvas.after(surface);
  const { cols, rows, turn, frames } = JOURNAL_VIEWS;
  const width = cols * 8, height = rows * 11;
  surface.width = width;
  surface.height = height;
  let layout = options.layout, frame = -1, still = options.reducedMotion;
  let position: Placement | null = null;
  function paint() {
    if (surface.isConnected === false) return;
    const next = !still && position ? position : {
      x: window.innerWidth / 2, y: layout.handCenterY, height: layout.handHeight, turn: 0,
    };
    const index = Math.round(Math.max(0, Math.min(next.turn / turn, 1)) * (frames.length - 1));
    if (index !== frame) {
      frame = index;
      const pixels = atob(frames[index]);
      context.clearRect(0, 0, width, height);
      context.fillStyle = "#fff";
      for (let i = 0; i < pixels.length; i++) {
        const alpha = pixels.charCodeAt(i);
        if (!alpha) continue;
        context.globalAlpha = alpha / 255;
        context.fillRect((i % cols) * 8, Math.floor(i / cols) * 11, 5.4, 7.5);
      }
    }
    // Move only on scroll or resize. At rest there's no animation callback.
    const scale = next.height / height;
    surface.style.transform = "translate3d(" + (next.x - width / 2) + "px," +
      (next.y - height / 2) + "px,0) scale(" + scale + ")";
  }
  paint();
  return {
    ready: Promise.resolve(),
    setLayout(value: Layout) { layout = value; paint(); },
    setPlacement(value: Placement | null) { position = value; paint(); },
    setReducedMotion(value: boolean) { still = value; paint(); },
    setTheme() {},
    startIntro() {},
    showPattern() {},
    showImmediately() {},
    destroy() { surface.remove(); },
  };
}
