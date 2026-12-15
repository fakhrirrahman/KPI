"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface NetworkCanvasProps {
  color?: string;
  className?: string;
  paused?: boolean;
}

export function NetworkCanvas({
  color = "255,255,255",
  className,
  paused = false,
}: NetworkCanvasProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let raf = 0;
    let nodes: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
    }> = [];

    const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

    const drawFrame = (advance: boolean) => {
      const ratio = dpr();
      const maxDist = 140 * ratio;
      ctx.clearRect(0, 0, width, height);

      if (advance) {
        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > width) n.vx *= -1;
          if (n.y < 0 || n.y > height) n.vy *= -1;
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < maxDist) {
            ctx.strokeStyle = `rgba(${color},${(1 - dist / maxDist) * 0.45})`;
            ctx.lineWidth = ratio * 0.8;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const n of nodes) {
        ctx.fillStyle = `rgba(${color},0.85)`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const ratio = dpr();
      width = cv.width = Math.max(1, cv.offsetWidth * ratio);
      height = cv.height = Math.max(1, cv.offsetHeight * ratio);
      const count = Math.round((width * height) / 26000 / ratio);
      const total = Math.min(95, Math.max(28, count));
      nodes = Array.from({ length: total }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35 * ratio,
        vy: (Math.random() - 0.5) * 0.35 * ratio,
        r: (Math.random() * 1.8 + 0.8) * ratio,
      }));
      drawFrame(false);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    if (!prefersReduced && !paused) {
      const loop = () => {
        drawFrame(true);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [color, paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 size-full",
        className
      )}
    />
  );
}
