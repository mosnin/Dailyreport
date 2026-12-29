import { motionOff, observeMotion } from "../../lib/motion-preference";
import { mountField } from "../../components/field/renderer";

export { createJournal } from "./journal-renderer";
export { motionOff, observeMotion };

export function start() {
  function sync() {
    document.documentElement.dataset.motion = motionOff() ? "still" : "full";
  }
  const unsubscribe = observeMotion(sync);
  sync();
  const canvas = document.querySelector<HTMLCanvasElement>("#start .rq-field");
  const dispose = canvas && mountField(canvas);
  window.addEventListener("pagehide", event => {
    if (!event.persisted) {
      unsubscribe();
      dispose?.();
    }
  });
}
