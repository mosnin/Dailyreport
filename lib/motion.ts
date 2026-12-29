// Seconds, shared with the short control and panel timings in app/motion.css.
// A change of state never waits for a previous animation to finish.
export const ease = [0.2, 0.78, 0.24, 1] as const;
export const instant = { duration: 0 } as const;
export const feedback = { duration: 0.14, ease } as const;
export const settle = { duration: 0.2, ease } as const;
export const slide = { duration: 0.24, ease } as const;
export const press = { scale: 0.98, transition: { duration: 0.075 } } as const;

export function appear(still: boolean) {
  return {
    initial: still ? (false as const) : { opacity: 0.7, y: 4 },
    animate: { opacity: 1, y: 0 },
    transition: still ? instant : settle,
  };
}
