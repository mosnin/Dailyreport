/// <reference types="@webgpu/types" />
import { motionOff, observeMotion } from "../../lib/motion-preference";
import { FIELD_SHADER, RARITY_SHADER } from "./field-shader";

const CELL = 1.14930797 * 6;
const MAX_CELLS = 23_000;
const FRAME_MS = 1000 / 24;

type Renderer = {
  draw(seconds: number, w: number, h: number): Promise<void>;
  dispose(): void;
};

async function gpu(canvas: HTMLCanvasElement, signal: AbortSignal, lost: () => void): Promise<Renderer> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "low-power" });
  if (!adapter) throw Error("WebGPU is unavailable");
  signal.throwIfAborted();
  const device = await adapter.requestDevice();
  let scene: GPUTexture | undefined;
  let postGroup: GPUBindGroup | undefined;
  let result: GPUTexture | undefined;
  let readback: GPUBuffer | undefined;
  let pixels: ImageData | undefined;
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    signal.removeEventListener("abort", dispose);
    scene?.destroy();
    result?.destroy();
    readback?.destroy();
    device.destroy();
  }
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", dispose, { once:true });
    const format: GPUTextureFormat = "rgba8unorm";
    async function pipeline(code: string, output: GPUTextureFormat) {
      const shaderModule = device.createShaderModule({ code });
      return device.createRenderPipelineAsync({
        layout:"auto",
        vertex:{ module:shaderModule, entryPoint:"vertexMain" },
        fragment:{ module:shaderModule, entryPoint:"fragmentMain", targets:[{ format:output }] },
        primitive:{ topology:"triangle-list" },
      });
    }
    const [field, post] = await Promise.all([
      pipeline(FIELD_SHADER, "rgba8unorm"), pipeline(RARITY_SHADER, format),
    ]);
    signal.throwIfAborted();
    const uniforms = device.createBuffer({ size:16, usage:GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const fieldGroup = device.createBindGroup({
      layout:field.getBindGroupLayout(0), entries:[{ binding:0, resource:{ buffer:uniforms } }],
    });
    // The output is a small pixel grid. Use a standard canvas for the final
    // composite so the pixelated CSS mask also works with software adapters.
    const target = canvas.getContext("2d");
    if (!target) throw Error("Canvas is unavailable");
    void device.lost.then(() => { if (!disposed) lost(); }, () => { if (!disposed) lost(); });
    device.addEventListener("uncapturederror", e => {
      e.preventDefault();
      if (!disposed) lost();
    });
    const data = new Float32Array(4);
    return {
      dispose,
      async draw(seconds, width, height) {
        if (disposed) return;
        const bytesPerRow = Math.ceil(width * 4 / 256) * 256;
        if (!scene || scene.width !== width * 2 || scene.height !== height * 2) {
          scene?.destroy();
          result?.destroy();
          readback?.destroy();
          result = device.createTexture({
            size:[width,height], format, usage:GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
          });
          readback = device.createBuffer({
            size:bytesPerRow * height, usage:GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
          });
          pixels = target.createImageData(width,height);
          scene = device.createTexture({
            size:[width * 2, height * 2], format:"rgba8unorm",
            usage:GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
          });
          postGroup = device.createBindGroup({
            layout:post.getBindGroupLayout(0), entries:[{ binding:0, resource:scene.createView() }],
          });
        }
        data.set([width * 2,height * 2,seconds,0]);
        device.queue.writeBuffer(uniforms,0,data);
        const encoder = device.createCommandEncoder();
        function paint(view: GPUTextureView, pipeline: GPURenderPipeline, group: GPUBindGroup) {
          const pass = encoder.beginRenderPass({ colorAttachments:[{ view, loadOp:"clear", storeOp:"store" }] });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0,group);
          pass.draw(3);
          pass.end();
        }
        paint(scene.createView(),field,fieldGroup);
        if (!result || !readback || !pixels || !postGroup) return;
        paint(result.createView(),post,postGroup);
        encoder.copyTextureToBuffer({ texture:result },{ buffer:readback, bytesPerRow },[width,height]);
        device.queue.submit([encoder.finish()]);
        await readback.mapAsync(GPUMapMode.READ);
        if (disposed) return;
        const frame = new Uint8Array(readback.getMappedRange());
        for (let y = 0; y < height; y++) {
          const offset = y * bytesPerRow;
          pixels.data.set(frame.subarray(offset, offset + width * 4), y * width * 4);
        }
        readback.unmap();
        target.putImageData(pixels,0,0);
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

// One still frame of the same fold for devices without a WebGPU adapter.
// This path samples luminance directly so it does not animate on the CPU.
function still(canvas: HTMLCanvasElement, width: number, height: number, time: number) {
  const w = width, h = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { sin, cos, sqrt } = Math;
  const pixels = ctx.createImageData(w,h);
  const ct = cos(.829487324), st = sin(.829487324), cf = cos(2.12666011), sf = sin(2.12666011);
  const t = time * .399649948 + 61.6846504;
  const breath = (-sin(time * .494610518 * 1.5) + sin(time * .494610518 + 1)) * .25 + .5;
  const zoom = 1.12273371 - breath * .0964510366;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = ((x + .5 - w * .5) / h - .195164338) * zoom;
    const v = ((.5 * h - y - .5) / h + .59105742) * zoom;
    let a = ct * u - st * v, b = st * u + ct * v;
    let ink = 0;
    for (let i = 1; i <= 82; i++) {
      a -= sin(b * .546435952 + t + i * .007) * .149450868;
      b -= sin(a * 2.34833622 - t + i * .02) * .0311441757;
      const next = (cf * a - .966510773 * b) * .956981301;
      b = (sf * a + cf * b) * .956981301;
      a = next;
      const sx = (a - .337413937 - breath * .1) * 2.06256986;
      const sy = (b + .0416799039) * .207075253;
      const radius = sqrt(a * a + b * b);
      const k = sin(i * .217172801 + t * 1.2 + radius * 1.59840095) * .5 + .5;
      const tint = (.631875992 + .233571306 * k) ** 3;
      ink += .00205194042 / (sx * sx + sy * sy + .00242040306) *
        (.25 + breath * .4) * tint * 2 ** (-radius * .411748707);
    }
    const mapped = ink * (2.51 * ink + .03) / (ink * (2.43 * ink + .59) + .14);
    const p = Math.min(1,Math.max(0,(mapped ** .92 - .055) / .835));
    const l = p * p * (3 - 2 * p);
    const index = 4 * (y * w + x);
    pixels.data[index] = 249 * l;
    pixels.data[index + 1] = 255 * l;
    pixels.data[index + 2] = 229 * l;
    pixels.data[index + 3] = 255;
  }
  ctx.putImageData(pixels,0,0);
}

export function mountField(canvas: HTMLCanvasElement) {
  const controller = new AbortController();
  let stopped = motionOff();
  let visible = false, pending = false, useStill = false;
  let frame = 0, last = 0, elapsed = 0;
  let drawing = false;
  let stillSize = "";
  let renderer: Renderer | undefined;
  let deviceRequest: AbortController | undefined;
  const active = () => visible && !controller.signal.aborted && !document.hidden && canvas.clientWidth > 0 && canvas.clientHeight > 0;
  function fallback() {
    renderer?.dispose();
    renderer = undefined;
    useStill = true;
    refresh();
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    frame = active() ? requestAnimationFrame(render) : 0;
  }
  function render(now: number) {
    frame = 0;
    if (!active() || drawing) return;
    if (!renderer && !useStill) {
      if (pending) return;
      if (!navigator.gpu || stopped) useStill = true;
      else {
        pending = true;
        // Switching to Still can happen before the adapter responds.
        // A late device must never replace a static frame or restart motion.
        const request = new AbortController();
        deviceRequest = request;
        gpu(canvas, request.signal, fallback).then(created => {
          if (request.signal.aborted) created.dispose();
          else renderer = created;
        }).catch(() => {
          if (!request.signal.aborted) useStill = true;
        }).finally(() => {
          if (deviceRequest !== request) return;
          pending = false;
          refresh();
        });
        return;
      }
    }
    if (last && now - last < FRAME_MS - 1) {
      frame = requestAnimationFrame(render);
      return;
    }
    if (last) elapsed += Math.min(.1,(now - last) / 1000);
    last = now;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const cell = Math.max(CELL,Math.sqrt(width * height / (useStill ? 9500 : MAX_CELLS)));
    const w = Math.max(1,Math.round(width / cell)), h = Math.max(1,Math.round(height / cell));
    if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
    if (useStill) {
      const size = w + "x" + h;
      if (size !== stillSize) {
        stillSize = size;
        still(canvas,w,h,elapsed);
        canvas.dataset.field = "still";
      }
      return;
    }
    try {
      const owner = renderer;
      if (!owner) return;
      drawing = true;
      // Limit work to a single frame in flight even on low-power adapters.
      void owner.draw(elapsed,w,h).then(() => {
        drawing = false;
        if (controller.signal.aborted) return;
        if (owner !== renderer) { refresh(); return; }
        if (canvas.dataset.field !== "webgpu") {
          canvas.dataset.field = "webgpu";
        }
        if (!stopped && active()) frame = requestAnimationFrame(render);
      }, () => {
        drawing = false;
        if (renderer === owner) fallback();
        else refresh();
      });
    } catch {
      drawing = false;
      fallback();
    }
  }
  function preference() {
    if (motionOff() === stopped) return;
    stopped = !stopped;
    deviceRequest?.abort();
    deviceRequest = undefined;
    pending = false;
    renderer?.dispose();
    renderer = undefined;
    useStill = false;
    stillSize = "";
    refresh();
  }
  const resize = new ResizeObserver(refresh);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  resize.observe(canvas);
  observer.observe(canvas);
  const unsubscribe = observeMotion(preference);
  document.addEventListener("visibilitychange",refresh);
  return () => {
    controller.abort();
    deviceRequest?.abort();
    deviceRequest = undefined;
    cancelAnimationFrame(frame);
    resize.disconnect();
    observer.disconnect();
    unsubscribe();
    document.removeEventListener("visibilitychange",refresh);
    renderer?.dispose();
  };
}
