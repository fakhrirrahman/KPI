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
    let lastFrameTime = 0;
    const FRAME_INTERVAL_MS = 33; // ~30fps cap for low CPU/GPU overhead
    let nodes: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
    }> = [];

    const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5);

    const drawFrame = (advance: boolean) => {
      const ratio = dpr();
      const maxDist = 130 * ratio;
      const maxDistSq = maxDist * maxDist;
      ctx.clearRect(0, 0, width, height);

      if (advance) {
        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > width) n.vx *= -1;
          if (n.y < 0 || n.y > height) n.vy *= -1;
        }
      }

      ctx.lineWidth = ratio * 0.8;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxDistSq) {
            const alpha = (1 - Math.sqrt(distSq) / maxDist) * 0.45;
            ctx.strokeStyle = `rgba(${color},${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      ctx.fillStyle = `rgba(${color},0.85)`;
      for (const n of nodes) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const ratio = dpr();
      width = cv.width = Math.max(1, cv.offsetWidth * ratio);
      height = cv.height = Math.max(1, cv.offsetHeight * ratio);
      const count = Math.round((width * height) / 42000 / ratio);
      const total = Math.min(42, Math.max(18, count));
      nodes = Array.from({ length: total }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.65 * ratio,
        vy: (Math.random() - 0.5) * 0.65 * ratio,
        r: (Math.random() * 1.8 + 0.8) * ratio,
      }));
      drawFrame(false);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const loop = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      if (now - lastFrameTime >= FRAME_INTERVAL_MS) {
        lastFrameTime = now;
        drawFrame(true);
      }
      raf = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!prefersReduced && !paused && !document.hidden && !raf) {
        lastFrameTime = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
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
