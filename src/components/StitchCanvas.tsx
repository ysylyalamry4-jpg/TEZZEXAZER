import { useEffect, useRef, useState } from 'react';
import {
  type EmbroideryDesign,
  type HoopSize,
  StitchCommand,
} from '../types/embroidery';

interface StitchCanvasProps {
  design: EmbroideryDesign;
  /** Render compact read-only thumbnail preview (no pan/zoom/hoop UI) */
  compact?: boolean;
  /** Maximum stitch index to draw (for live needle playback) */
  playbackLimit?: number;
  showJumps?: boolean;
  showGrid?: boolean;
  selectedHoop?: HoopSize | null;
  hiddenColors?: Set<number>;
  zoom?: number;
  panOffset?: { x: number; y: number };
  onPanChange?: (next: { x: number; y: number }) => void;
  onZoomChange?: (next: number) => void;
  backgroundColor?: string;
  className?: string;
}

export function StitchCanvas({
  design,
  compact = false,
  playbackLimit,
  showJumps = false,
  showGrid = true,
  selectedHoop = null,
  hiddenColors,
  zoom = 1,
  panOffset = { x: 0, y: 0 },
  onPanChange,
  onZoomChange,
  backgroundColor = '#FFFFFF',
  className = '',
}: StitchCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 400, height: 300 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const compactDotPatternRef = useRef<CanvasPattern | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(size.width * dpr));
    canvas.height = Math.max(1, Math.floor(size.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear canvas background
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, size.width, size.height);

    // Compute world extent including optional hoop
    const designW = Math.max(120, design.bounds.widthUnits);
    const designH = Math.max(120, design.bounds.heightUnits);
    const hoopW = selectedHoop ? selectedHoop.widthMm * 10 : 0;
    const hoopH = selectedHoop ? selectedHoop.heightMm * 10 : 0;
    const worldW = Math.max(designW, hoopW);
    const worldH = Math.max(designH, hoopH);

    const padFactor = compact ? 0.78 : 0.84;
    const baseScale = Math.min((size.width * padFactor) / worldW, (size.height * padFactor) / worldH);
    const scale = Math.max(0.05, baseScale * zoom);

    const centerX = (design.bounds.minX + design.bounds.maxX) / 2;
    const centerY = (design.bounds.minY + design.bounds.maxY) / 2;

    const originX = size.width / 2 + panOffset.x;
    const originY = size.height / 2 + panOffset.y;

    const toScreenX = (wx: number) => originX + (wx - (selectedHoop ? 0 : centerX)) * scale;
    const toScreenY = (wy: number) => originY + (wy - (selectedHoop ? 0 : centerY)) * scale;

    // Optional studio millimeter grid (every 10mm = 100 units)
    if (showGrid && !compact) {
      const stepUnits = 100;
      const stepPx = stepUnits * scale;
      if (stepPx >= 12) {
        ctx.strokeStyle = 'rgba(24, 24, 27, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();

        const startX = originX % stepPx;
        for (let x = startX; x < size.width; x += stepPx) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, size.height);
        }
        const startY = originY % stepPx;
        for (let y = startY; y < size.height; y += stepPx) {
          ctx.moveTo(0, y);
          ctx.lineTo(size.width, y);
        }
        ctx.stroke();
      }

      // Crosshair axes
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.12)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(originX, 0);
      ctx.lineTo(originX, size.height);
      ctx.moveTo(0, originY);
      ctx.lineTo(size.width, originY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Subtle cached linen dot texture for compact storefront previews
    if (compact) {
      if (!compactDotPatternRef.current) {
        const tile = document.createElement('canvas');
        tile.width = 12;
        tile.height = 12;
        const tctx = tile.getContext('2d');
        if (tctx) {
          tctx.fillStyle = 'rgba(24, 24, 27, 0.03)';
          tctx.fillRect(4, 4, 1, 1);
          compactDotPatternRef.current = ctx.createPattern(tile, 'repeat');
        }
      }
      if (compactDotPatternRef.current) {
        ctx.fillStyle = compactDotPatternRef.current;
        ctx.fillRect(0, 0, size.width, size.height);
      }
    }

    // Optional Hoop Overlay
    if (selectedHoop && !compact) {
      const halfW = (selectedHoop.widthMm * 10) / 2;
      const halfH = (selectedHoop.heightMm * 10) / 2;
      const hx = toScreenX(-halfW);
      const hy = toScreenY(-halfH);
      const hw = selectedHoop.widthMm * 10 * scale;
      const hh = selectedHoop.heightMm * 10 * scale;

      ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      const radius = Math.min(18, hw * 0.08, hh * 0.08);
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, hh, radius);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(30, 58, 138, 0.72)';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText(selectedHoop.label, hx + 8, hy + 16);
    }

    // Draw stitches batched by contiguous color runs (cuts ~20k draw calls down to ~6-12)
    const total = design.stitches.length;
    const limit = playbackLimit !== undefined ? Math.min(total, playbackLimit) : total;

    const strokeWidth = compact
      ? Math.max(0.85, Math.min(2.0, scale * 3.8))
      : Math.max(1.0, Math.min(2.8, scale * 3.2));
    const drawSheen = !compact && strokeWidth >= 1.7;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const jumpSegments: Array<[number, number, number, number]> = [];
    let lastPoint: { x: number; y: number } | null = null;
    let needlePos: { x: number; y: number; color: string } | null = null;

    let activeColorIdx = -1;
    let activePath: Path2D | null = null;

    const flushRun = () => {
      if (!activePath || activeColorIdx < 0) return;
      const colorHex = design.colors[activeColorIdx]?.hex ?? '#1E3A8A';
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = strokeWidth;
      ctx.stroke(activePath);

      if (drawSheen) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = strokeWidth * 0.35;
        ctx.stroke(activePath);
      }
      activePath = null;
      activeColorIdx = -1;
    };

    for (let i = 0; i < limit; i++) {
      const pt = design.stitches[i];
      if (pt.cmd === StitchCommand.END) {
        lastPoint = null;
        continue;
      }

      const isHidden = hiddenColors?.has(pt.colorIndex) ?? false;

      if (pt.cmd === StitchCommand.COLOR_CHANGE) {
        flushRun();
        lastPoint = null;
        continue;
      }

      const sx = toScreenX(pt.x);
      const sy = toScreenY(pt.y);

      if (pt.cmd === StitchCommand.JUMP || pt.cmd === StitchCommand.TRIM) {
        if (showJumps && !compact && !isHidden && lastPoint) {
          jumpSegments.push([lastPoint.x, lastPoint.y, sx, sy]);
        }
        lastPoint = { x: sx, y: sy };
        continue;
      }

      if (!isHidden && lastPoint) {
        if (activeColorIdx !== pt.colorIndex) {
          flushRun();
          activeColorIdx = pt.colorIndex;
          activePath = new Path2D();
        }
        activePath!.moveTo(lastPoint.x, lastPoint.y);
        activePath!.lineTo(sx, sy);
      }

      lastPoint = { x: sx, y: sy };
      if (!isHidden) {
        needlePos = {
          x: sx,
          y: sy,
          color: design.colors[pt.colorIndex]?.hex ?? '#1E3A8A',
        };
      }
    }

    flushRun();

    // Draw all jump connectors in a single batched pass
    if (jumpSegments.length > 0) {
      ctx.strokeStyle = 'rgba(113, 113, 122, 0.35)';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      for (let i = 0; i < jumpSegments.length; i++) {
        const seg = jumpSegments[i];
        ctx.moveTo(seg[0], seg[1]);
        ctx.lineTo(seg[2], seg[3]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active needle indicator while simulating
    if (!compact && playbackLimit !== undefined && playbackLimit < total && needlePos) {
      ctx.beginPath();
      ctx.arc(needlePos.x, needlePos.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 58, 138, 0.18)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(needlePos.x, needlePos.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1E3A8A';
      ctx.stroke();
    }
  }, [design, size, compact, playbackLimit, showJumps, showGrid, selectedHoop, hiddenColors, zoom, panOffset, backgroundColor]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compact || !onPanChange) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: panOffset.x,
      origY: panOffset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !onPanChange) return;
    onPanChange({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (compact || !onZoomChange) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    onZoomChange(Math.max(0.4, Math.min(6, Number((zoom * factor).toFixed(2)))));
  };

  return (
    <div ref={containerRef} className={`relative w-full h-full overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${compact ? '' : 'cursor-grab active:cursor-grabbing'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      />
    </div>
  );
}
