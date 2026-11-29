"use client";

import React, { useEffect, useRef, useState } from "react";

interface GlassIrisOrbProps {
  audioLevel?: number;
  isRecording?: boolean;
  onClick?: () => void;
  title?: string;
}

export function GlassIrisOrb({
  audioLevel = 0,
  isRecording = false,
  onClick,
  title = "Tap to speak with Bolke Voice Iris",
}: GlassIrisOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const levelRef = useRef(audioLevel);
  const recordingRef = useRef(isRecording);

  levelRef.current = audioLevel;
  recordingRef.current = isRecording;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 145;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const active = recordingRef.current;
      const lvl = Math.min(1, Math.max(0, levelRef.current / 100));
      const speed = active ? 0.042 + lvl * 0.04 : 0.016;
      phase += speed;

      const cx = size / 2;
      const cy = size / 2;
      const radius = 44 + (active ? lvl * 5 : Math.sin(phase * 1.1) * 1.4);

      ctx.clearRect(0, 0, size, size);

      // Ambient outer blue-violet halo inside radial mask
      const halo = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.25,
        cx,
        cy,
        radius * 1.45
      );
      halo.addColorStop(
        0,
        active ? "rgba(56, 189, 248, 0.45)" : "rgba(47, 107, 255, 0.32)"
      );
      halo.addColorStop(0.55, "rgba(90, 76, 245, 0.22)");
      halo.addColorStop(1, "rgba(14, 14, 14, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Clip inside crystal sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // Deep dark glass base
      const sphereBg = ctx.createRadialGradient(
        cx - radius * 0.25,
        cy - radius * 0.35,
        radius * 0.08,
        cx,
        cy,
        radius
      );
      sphereBg.addColorStop(0, "rgba(47, 107, 255, 0.28)");
      sphereBg.addColorStop(0.5, "rgba(19, 22, 42, 0.92)");
      sphereBg.addColorStop(1, "rgba(8, 10, 20, 0.98)");
      ctx.fillStyle = sphereBg;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // Swirling volumetric core filaments (4s seamless rotation feel)
      const ribbons = [
        {
          color: active ? "rgba(56, 189, 248, 0.72)" : "rgba(47, 107, 255, 0.65)",
          offset: 0,
          amp: 0.32,
          scale: 0.85,
        },
        {
          color: "rgba(90, 76, 245, 0.62)",
          offset: Math.PI * 0.66,
          amp: 0.36,
          scale: 0.78,
        },
        {
          color: "rgba(124, 72, 240, 0.48)",
          offset: Math.PI * 1.33,
          amp: 0.28,
          scale: 0.72,
        },
      ];

      for (const r of ribbons) {
        const px = cx + Math.cos(phase + r.offset) * radius * r.amp;
        const py = cy + Math.sin(phase * 1.2 + r.offset) * radius * r.amp;
        const grad = ctx.createRadialGradient(
          px,
          py,
          2,
          px,
          py,
          radius * r.scale
        );
        grad.addColorStop(0, r.color);
        grad.addColorStop(0.55, "rgba(67, 91, 248, 0.18)");
        grad.addColorStop(1, "rgba(14, 14, 14, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius * r.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bright electric core nucleus
      const nucleus = ctx.createRadialGradient(
        cx,
        cy,
        1,
        cx,
        cy,
        radius * (0.45 + lvl * 0.2)
      );
      nucleus.addColorStop(
        0,
        active ? "rgba(224, 242, 254, 0.92)" : "rgba(191, 219, 254, 0.72)"
      );
      nucleus.addColorStop(0.4, "rgba(47, 107, 255, 0.55)");
      nucleus.addColorStop(1, "rgba(90, 76, 245, 0)");
      ctx.fillStyle = nucleus;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Rotating top-left specular glass refraction arc
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      const arcStart = -Math.PI * 0.78 + Math.sin(phase * 0.5) * 0.14;
      ctx.arc(cx, cy, radius - 3, arcStart, arcStart + Math.PI * 0.42);
      ctx.stroke();

      // Secondary bottom-right violet rim refraction
      ctx.strokeStyle = "rgba(124, 72, 240, 0.52)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      const rimStart = Math.PI * 0.15 + Math.cos(phase * 0.5) * 0.12;
      ctx.arc(cx, cy, radius - 2.5, rimStart, rimStart + Math.PI * 0.36);
      ctx.stroke();

      ctx.restore();

      // Outer crystal glass rim
      ctx.strokeStyle = active
        ? "rgba(125, 211, 252, 0.55)"
        : "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="group relative mx-auto flex h-[145px] w-[145px] -my-[30.5px] items-center justify-center rounded-full focus:outline-none iris-orb-mask"
    >
      {/* Static Glass Still Plate (always present; sole layer in reduced motion) */}
      <span
        aria-hidden="true"
        className="absolute h-[88px] w-[88px] rounded-full border border-white/20 bg-[radial-gradient(circle_at_35%_30%,rgba(56,189,248,0.45),rgba(47,107,255,0.42)_38%,rgba(90,76,245,0.34)_68%,rgba(14,14,14,0.96)_100%)] shadow-[0_0_40px_rgba(47,107,255,0.45)] transition-transform duration-300 group-hover:scale-105"
      />
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="relative z-10 h-[145px] w-[145px] transition-transform duration-300 group-hover:scale-105"
        />
      )}
    </button>
  );
}
