import { useEffect, useRef } from "react";
import { reducedMotion } from "./ui";

/*
 * The mark, repeated without end. Circles laid over circles make a grid of petals, one
 * to a cell, turned every other way. Rings pass through them now and then, the way a
 * change reaches every reader, and the petals near the pointer light up.
 */

/** One petal's cell, in CSS pixels. Four cells make a mark. */
const CELL = 52;
const REST = 0.055;

/** The petal in one cell: two arcs of radius CELL, centered on opposite corners. */
function petal(slash: boolean) {
  const p = new Path2D();
  if (slash) {
    p.arc(0, 0, CELL, 0, Math.PI / 2);
    p.arc(CELL, CELL, CELL, Math.PI, Math.PI * 1.5);
  } else {
    p.arc(CELL, 0, CELL, Math.PI / 2, Math.PI);
    p.arc(0, CELL, CELL, Math.PI * 1.5, Math.PI * 2);
  }
  p.closePath();
  return p;
}

type Ring = { x: number; y: number; at: number };

export function Lattice({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = reducedMotion();
    const shapes = [petal(true), petal(false)];
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    let glow = new Float32Array(0);
    let rings: Ring[] = [];
    let next = 0;
    let frame = 0;
    let before = 0;
    const pointer = { x: -1e4, y: -1e4 };

    const draw = (now: number) => {
      const dt = Math.min(64, now - before);
      before = now;
      if (!still && now > next) {
        next = now + 2600 + Math.random() * 1800;
        rings = [
          ...rings.filter((r) => now - r.at < 6000),
          { x: cols * (0.45 + Math.random() * 0.55), y: rows * Math.random(), at: now },
        ];
      }
      const fade = Math.exp(-dt / 420);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#fff";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const near = Math.hypot(x + 0.5 - pointer.x, y + 0.5 - pointer.y);
          glow[i] = Math.max(glow[i] * fade, near < 3.4 ? (1 - near / 3.4) ** 1.6 * 0.95 : 0);
          let light = REST + glow[i];
          for (const r of rings) {
            const t = (now - r.at) / 1000;
            const off = Math.hypot(x + 0.5 - r.x, y + 0.5 - r.y) - t * 5.5;
            light += Math.exp(-off * off * 0.55) * 0.3 * Math.max(0, 1 - t / 5);
          }
          ctx.globalAlpha = Math.min(1, light);
          ctx.setTransform(dpr, 0, 0, dpr, x * CELL * dpr, y * CELL * dpr);
          ctx.fill(shapes[(x + y) % 2]);
        }
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      glow = new Float32Array(cols * rows);
      if (still) draw(0);
    };

    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = (e.clientX - box.left) / CELL;
      pointer.y = (e.clientY - box.top) / CELL;
    };

    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    if (still) return () => ro.disconnect();

    // Draws only while it's on screen.
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        before = performance.now();
        frame = requestAnimationFrame(draw);
      }
    });
    io.observe(canvas);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
