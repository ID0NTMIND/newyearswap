import { useEffect, useRef } from 'react';

type Flake = {
  x: number;
  y: number;
  size: number;
  speed: number;
  sway: number;
  phase: number;
  alpha: number;
};

export function Snow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let running = false;

    const draw = () => {
      context.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        context.fillStyle = `rgba(224, 236, 255, ${flake.alpha})`;
        context.fillRect(Math.round(flake.x), Math.round(flake.y), flake.size, flake.size);
      }
    };

    const loop = () => {
      for (const flake of flakes) {
        flake.y += flake.speed;
        flake.x += Math.sin(flake.phase) * flake.sway * 0.12;
        flake.phase += 0.01;
        if (flake.y > height + 6) {
          flake.y = -6;
          flake.x = Math.random() * width;
        }
        if (flake.x < -6) flake.x = width + 6;
        if (flake.x > width + 6) flake.x = -6;
      }
      draw();
      frame = window.requestAnimationFrame(loop);
    };

    const resize = () => {
      if (running) {
        window.cancelAnimationFrame(frame);
        running = false;
      }

      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.max(24, Math.min(90, Math.round((width * height) / 24000)));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() < 0.72 ? 2 : 3,
        speed: 0.18 + Math.random() * 0.5,
        sway: 0.3 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.18 + Math.random() * 0.5,
      }));

      draw();
      if (!reducedMotion) {
        running = true;
        frame = window.requestAnimationFrame(loop);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
      if (running) window.cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} className="snow" aria-hidden="true" />;
}
