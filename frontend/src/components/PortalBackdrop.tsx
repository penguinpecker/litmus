"use client";

import { useEffect, useRef } from "react";
import type { Verdict } from "@/lib/types";

interface PortalBackdropProps {
  mode: "idle" | "scanning" | Verdict;
}

const MODE_RGB: Record<PortalBackdropProps["mode"], [number, number, number]> = {
  idle: [148, 163, 184],
  scanning: [56, 189, 248],
  VERIFIED: [16, 185, 129],
  MANGLED: [245, 158, 11],
  REFUTED: [244, 63, 94],
  SYNTHETIC: [168, 85, 247],
  UNVERIFIED: [148, 163, 184],
};

export function PortalBackdrop({ mode }: PortalBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Smooth spring-lagged pointer target
    const pointer = { tx: width * 0.5, ty: height * 0.32, x: width * 0.5, y: height * 0.32 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    // Subtle orbital particles
    const particles = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2,
      radius: 130 + (i % 7) * 62 + Math.random() * 28,
      speed: (0.0007 + (i % 5) * 0.00025) * (i % 2 === 0 ? 1 : -1),
      size: 1 + (i % 3) * 0.55,
      alpha: 0.16 + (i % 4) * 0.08,
    }));

    const curRgb = [...MODE_RGB[modeRef.current]];
    let t = 0;

    const render = () => {
      const activeMode = modeRef.current;
      const targetRgb = MODE_RGB[activeMode];
      const scanning = activeMode === "scanning";

      // Smoothly interpolate portal chromatic state
      for (let i = 0; i < 3; i++) {
        curRgb[i] += (targetRgb[i] - curRgb[i]) * 0.045;
      }
      const [r, g, b] = curRgb.map(Math.round);

      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;

      const cx = width * 0.5 + (pointer.x - width * 0.5) * 0.04;
      const cy = Math.min(height * 0.34, 310) + (pointer.y - height * 0.34) * 0.03;

      ctx.clearRect(0, 0, width, height);

      // Ambient chromatic bloom
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width * 0.52, 520));
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${scanning ? 0.16 : 0.095})`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${scanning ? 0.05 : 0.028})`);
      grad.addColorStop(1, "rgba(7, 8, 11, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Concentric optical aperture rings
      const rings = [140, 235, 345, 470];
      rings.forEach((rad, idx) => {
        ctx.save();
        ctx.translate(cx, cy);
        const dir = idx % 2 === 0 ? 1 : -1;
        const speedMult = scanning ? 3.2 : 1;
        ctx.rotate(t * (0.0022 - idx * 0.00035) * dir * speedMult);

        ctx.beginPath();
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${scanning ? 0.18 - idx * 0.025 : 0.09 - idx * 0.015})`;
        ctx.lineWidth = idx === 0 ? 1.15 : 0.85;
        ctx.setLineDash(idx % 2 === 0 ? [3, 11] : [36, 22, 6, 22]);
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();

        // Precision calibration ticks on outer ring
        if (idx === 1) {
          ctx.setLineDash([]);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${scanning ? 0.34 : 0.16})`;
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (rad - 6), Math.sin(a) * (rad - 6));
            ctx.lineTo(Math.cos(a) * (rad + 6), Math.sin(a) * (rad + 6));
            ctx.stroke();
          }
        }
        ctx.restore();
      });

      // Radar sweep wedge during active scan
      if (scanning) {
        ctx.save();
        ctx.translate(cx, cy);
        const sweepAngle = t * 0.045;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 345, sweepAngle - 0.55, sweepAngle);
        ctx.closePath();
        const sweepGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 345);
        sweepGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.22)`);
        sweepGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = sweepGrad;
        ctx.fill();
        ctx.restore();
      }

      // Orbital particles
      particles.forEach((p) => {
        if (!reduced) {
          p.angle += p.speed * (scanning ? 3.8 : 1);
        }
        const px = cx + Math.cos(p.angle) * p.radius;
        const py = cy + Math.sin(p.angle) * p.radius * 0.74;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${scanning ? p.alpha * 1.6 : p.alpha})`;
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!reduced) {
        t += 1;
        rafId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
