import React, { useEffect, useRef } from 'react';

interface Point {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  pinned: boolean;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface KineticGridProps {
  children?: React.ReactNode;
}

export const KineticGrid: React.FC<KineticGridProps> = ({ children }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ x: -1000, y: -1000, targetX: -1000, targetY: -1000 });
  const ripplesRef = useRef<Ripple[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let points: Point[] = [];
    let cols = 0;
    let rows = 0;
    const spacing = 45;
    const maxDistance = 140;
    const spring = 0.06;
    const friction = 0.85;

    const initGrid = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.scale(dpr, dpr);

      cols = Math.ceil(width / spacing) + 1;
      rows = Math.ceil(height / spacing) + 1;
      points = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * spacing;
          const y = r * spacing;
          const pinned = c === 0 || c === cols - 1 || r === 0 || r === rows - 1;
          points.push({
            x,
            y,
            originX: x,
            originY: y,
            vx: 0,
            vy: 0,
            pinned,
          });
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.targetX = e.clientX;
      mouseRef.current.targetY = e.clientY;
    };

    const handleMouseLeave = () => {
      mouseRef.current.targetX = -1000;
      mouseRef.current.targetY = -1000;
    };

    const handleClick = (e: MouseEvent) => {
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        radius: 0,
        maxRadius: 220,
        alpha: 0.5,
      });
    };

    window.addEventListener('resize', initGrid);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('click', handleClick);

    initGrid();

    const animate = () => {
      const mouse = mouseRef.current;
      mouse.x += (mouse.targetX - mouse.x) * 0.12;
      mouse.y += (mouse.targetY - mouse.y) * 0.12;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Process Ripples
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.radius += 6;
        rip.alpha -= 0.015;
        if (rip.alpha <= 0 || rip.radius >= rip.maxRadius) {
          ripples.splice(i, 1);
        } else {
          ctx.beginPath();
          ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${rip.alpha * 0.35})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Physics Update
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        if (pt.pinned) continue;

        // Mouse displacement
        const dx = mouse.x - pt.x;
        const dy = mouse.y - pt.y;
        const dist = Math.hypot(dx, dy);

        if (dist < maxDistance && dist > 0) {
          const force = (1 - dist / maxDistance) * 12;
          const angle = Math.atan2(dy, dx);
          pt.vx -= Math.cos(angle) * force;
          pt.vy -= Math.sin(angle) * force;
        }

        // Ripple force
        for (const rip of ripples) {
          const rdx = pt.x - rip.x;
          const rdy = pt.y - rip.y;
          const rdist = Math.hypot(rdx, rdy);
          if (Math.abs(rdist - rip.radius) < 25 && rdist > 0) {
            const rforce = (1 - Math.abs(rdist - rip.radius) / 25) * 4;
            const rangle = Math.atan2(rdy, rdx);
            pt.vx += Math.cos(rangle) * rforce;
            pt.vy += Math.sin(rangle) * rforce;
          }
        }

        // Spring return to origin
        const sx = (pt.originX - pt.x) * spring;
        const sy = (pt.originY - pt.y) * spring;
        pt.vx = (pt.vx + sx) * friction;
        pt.vy = (pt.vy + sy) * friction;

        pt.x += pt.vx;
        pt.y += pt.vy;
      }

      // Draw Grid Lines (Soft White)
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const pt = points[idx];

          if (c < cols - 1) {
            const rightPt = points[idx + 1];
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(rightPt.x, rightPt.y);
            ctx.stroke();
          }

          if (r < rows - 1) {
            const bottomPt = points[idx + cols];
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(bottomPt.x, bottomPt.y);
            ctx.stroke();
          }
        }
      }

      // Draw Grid Nodes (Soft White Low Opacity)
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        const dx = mouse.x - pt.x;
        const dy = mouse.y - pt.y;
        const dist = Math.hypot(dx, dy);

        let alpha = 0.18;
        let radius = 1.5;

        if (dist < maxDistance) {
          const proximity = 1 - dist / maxDistance;
          alpha = 0.18 + proximity * 0.45;
          radius = 1.5 + proximity * 1.5;
        }

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', initGrid);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 2,
          pointerEvents: 'none',
          background: 'transparent',
        }}
      />
      {children}
    </div>
  );
};
