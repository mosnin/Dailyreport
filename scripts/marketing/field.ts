import { mountField } from "../../components/field/renderer";

// Loaded with the licensed site's client entry. Keep the hero journal untouched.
const canvas = document.querySelector<HTMLCanvasElement>("#start .rq-field");
if (canvas) {
  const dispose = mountField(canvas);
  window.addEventListener("pagehide", event => { if (!event.persisted) dispose(); });
}
