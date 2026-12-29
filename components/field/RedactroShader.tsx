"use client";

import { useEffect, useRef } from "react";
import { mountField } from "./renderer";

export function RedactroShader() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (canvas) return mountField(canvas);
  }, []);
  return <canvas className="rq-field" ref={ref} aria-hidden="true" />;
}
