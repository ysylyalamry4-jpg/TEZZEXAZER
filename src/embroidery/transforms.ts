import {
  type DesignBounds,
  type EmbroideryDesign,
  type HoopSize,
  StitchCommand,
  type StitchPoint,
  type ThreadColor,
  type TransformState,
} from '../types/embroidery';

export function getDefaultTransforms(): TransformState {
  return {
    rotationDeg: 0,
    mirrorX: false,
    mirrorY: false,
    scaleX: 1,
    scaleY: 1,
    aspectLocked: true,
    centerOrigin: true,
    density: 1,
  };
}

export function computeBounds(stitches: StitchPoint[]): DesignBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < stitches.length; i++) {
    const s = stitches[i];
    if (s.cmd === StitchCommand.END) continue;
    if (s.cmd === StitchCommand.NORMAL || s.cmd === StitchCommand.JUMP) {
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.y > maxY) maxY = s.y;
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 0;
    minY = 0;
    maxY = 0;
  }

  const widthUnits = Math.max(0, maxX - minX);
  const heightUnits = Math.max(0, maxY - minY);

  return {
    minX,
    maxX,
    minY,
    maxY,
    widthUnits,
    heightUnits,
    widthMm: Math.round(widthUnits) / 10,
    heightMm: Math.round(heightUnits) / 10,
  };
}

export function computeDesignStats(stitches: StitchPoint[]) {
  let stitchCount = 0;
  let jumpCount = 0;
  let trimCount = 0;
  let colorChangeCount = 0;

  for (let i = 0; i < stitches.length; i++) {
    const cmd = stitches[i].cmd;
    if (cmd === StitchCommand.NORMAL) stitchCount++;
    else if (cmd === StitchCommand.JUMP) jumpCount++;
    else if (cmd === StitchCommand.TRIM) trimCount++;
    else if (cmd === StitchCommand.COLOR_CHANGE) colorChangeCount++;
  }

  return { stitchCount, jumpCount, trimCount, colorChangeCount };
}

/** Average length in millimeters across contiguous NORMAL stitch segments */
export function computeAverageStitchSpacingMm(stitches: StitchPoint[]): number {
  let totalUnits = 0;
  let count = 0;
  let prev: StitchPoint | null = null;

  for (let i = 0; i < stitches.length; i++) {
    const pt = stitches[i];
    if (pt.cmd === StitchCommand.NORMAL) {
      if (prev && prev.colorIndex === pt.colorIndex) {
        const dx = pt.x - prev.x;
        const dy = pt.y - prev.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.1) {
          totalUnits += len;
          count++;
        }
      }
      prev = pt;
    } else if (pt.cmd !== StitchCommand.END) {
      prev = null;
    }
  }

  if (count === 0) return 0;
  return Math.round((totalUnits / count) * 10) / 100;
}

const MAX_STITCH_UNITS = 100; // 10.0 mm max single stitch length (safe for DST/PES/JEF/EXP/VP3)
const MIN_SUBDIV_SEG_UNITS = 6; // 0.6 mm minimum segment to subdivide
const MIN_SUB_SPACING_UNITS = 4; // 0.4 mm minimum resulting spacing after subdivision

function resampleNormalRun(run: StitchPoint[], density: number): StitchPoint[] {
  if (run.length <= 2) return run;

  // Increasing density (> 1): keep every original needle drop and subdivide segments
  if (density > 1) {
    const out: StitchPoint[] = [run[0]];
    let carry = 0;

    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1];
      const b = run[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);

      if (len >= MIN_SUBDIV_SEG_UNITS) {
        carry += density - 1;
        const maxExtra = Math.min(6, Math.max(0, Math.floor(len / MIN_SUB_SPACING_UNITS) - 1));
        const extra = Math.min(maxExtra, Math.floor(carry));
        if (extra > 0) {
          carry -= extra;
          for (let k = 1; k <= extra; k++) {
            const t = k / (extra + 1);
            out.push({
              x: Math.round(a.x + dx * t),
              y: Math.round(a.y + dy * t),
              cmd: StitchCommand.NORMAL,
              colorIndex: b.colorIndex,
            });
          }
        }
      }

      out.push(b);
    }

    return out;
  }

  // Decreasing density (< 1): thin stitches while keeping endpoints, sharp satin width, and safe max length
  const out: StitchPoint[] = [run[0]];
  let lastKept = run[0];
  let budget = 0;

  let i = 1;
  while (i < run.length - 1) {
    const curr = run[i];
    const distFromKept = Math.hypot(curr.x - lastKept.x, curr.y - lastKept.y);

    // Always keep stitch if skipping would exceed max machine stitch length
    if (distFromKept >= MAX_STITCH_UNITS) {
      out.push(curr);
      lastKept = curr;
      budget = Math.max(0, budget - 1);
      i++;
      continue;
    }

    // Detect sharp zigzag/satin reversal so opposing rails stay paired
    const prev = run[i - 1];
    const next = run[i + 1];
    const vx1 = curr.x - prev.x;
    const vy1 = curr.y - prev.y;
    const vx2 = next.x - curr.x;
    const vy2 = next.y - curr.y;
    const l1 = Math.hypot(vx1, vy1);
    const l2 = Math.hypot(vx2, vy2);
    const isReversal =
      l1 > 4 && l2 > 4 && (vx1 * vx2 + vy1 * vy2) / (l1 * l2) < -0.5;

    if (isReversal && i + 1 < run.length - 1) {
      budget += density;
      if (budget >= 1) {
        budget -= 1;
        out.push(curr, next);
        lastKept = next;
      } else {
        const pairDist = Math.hypot(next.x - lastKept.x, next.y - lastKept.y);
        if (pairDist >= MAX_STITCH_UNITS) {
          out.push(curr, next);
          lastKept = next;
        }
      }
      i += 2;
      continue;
    }

    budget += density;
    if (budget >= 1) {
      budget -= 1;
      out.push(curr);
      lastKept = curr;
    }
    i++;
  }

  out.push(run[run.length - 1]);
  return out;
}

/**
 * Adjusts embroidery stitch density/spacing without altering jumps, trims, or color changes.
 * density = 1 returns stitches unchanged.
 */
export function adjustStitchDensity(stitches: StitchPoint[], rawDensity: number): StitchPoint[] {
  const density = Math.min(2, Math.max(0.5, Number.isFinite(rawDensity) ? rawDensity : 1));
  if (Math.abs(density - 1) < 0.005) {
    return stitches;
  }

  const result: StitchPoint[] = [];
  let run: StitchPoint[] = [];

  const flushRun = () => {
    if (run.length > 0) {
      const resampled = resampleNormalRun(run, density);
      for (let i = 0; i < resampled.length; i++) {
        result.push(resampled[i]);
      }
      run = [];
    }
  };

  for (let i = 0; i < stitches.length; i++) {
    const pt = stitches[i];
    if (pt.cmd === StitchCommand.NORMAL) {
      if (run.length > 0 && run[0].colorIndex !== pt.colorIndex) {
        flushRun();
      }
      run.push(pt);
    } else {
      flushRun();
      result.push(pt);
    }
  }
  flushRun();

  return result;
}

export function applyTransforms(
  original: EmbroideryDesign,
  transforms: TransformState,
  colorOverrides?: ThreadColor[]
): EmbroideryDesign {
  const rad = (transforms.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const origCx = (original.bounds.minX + original.bounds.maxX) / 2;
  const origCy = (original.bounds.minY + original.bounds.maxY) / 2;

  const sx = transforms.mirrorX ? -transforms.scaleX : transforms.scaleX;
  const sy = transforms.mirrorY ? -transforms.scaleY : transforms.scaleY;

  const transformed: StitchPoint[] = original.stitches.map((pt) => {
    if (pt.cmd === StitchCommand.END) {
      return { ...pt };
    }
    const dx = (pt.x - origCx) * sx;
    const dy = (pt.y - origCy) * sy;
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;

    return {
      x: Math.round(transforms.centerOrigin ? rx : rx + origCx),
      y: Math.round(transforms.centerOrigin ? ry : ry + origCy),
      cmd: pt.cmd,
      colorIndex: pt.colorIndex,
    };
  });

  const bounds = computeBounds(transformed);

  if (transforms.centerOrigin) {
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    for (let i = 0; i < transformed.length; i++) {
      if (transformed[i].cmd !== StitchCommand.END) {
        transformed[i].x = Math.round(transformed[i].x - cx);
        transformed[i].y = Math.round(transformed[i].y - cy);
      }
    }
  }

  const densityAdjusted = adjustStitchDensity(transformed, transforms.density ?? 1);
  const finalBounds = computeBounds(densityAdjusted);
  const stats = computeDesignStats(densityAdjusted);

  return {
    ...original,
    stitches: densityAdjusted,
    colors:
      colorOverrides && colorOverrides.length >= original.colors.length
        ? colorOverrides.map((c) => ({ ...c }))
        : original.colors.map((c) => ({ ...c })),
    bounds: finalBounds,
    ...stats,
  };
}

export function summarizeTransforms(transforms: TransformState): string {
  const parts: string[] = [];
  const normRot = ((transforms.rotationDeg % 360) + 360) % 360;
  if (normRot !== 0) parts.push(`${normRot}°`);
  if (transforms.mirrorX) parts.push('Flip H');
  if (transforms.mirrorY) parts.push('Flip V');
  if (Math.abs(transforms.scaleX - 1) > 0.005 || Math.abs(transforms.scaleY - 1) > 0.005) {
    if (Math.abs(transforms.scaleX - transforms.scaleY) < 0.005) {
      parts.push(`${Math.round(transforms.scaleX * 100)}%`);
    } else {
      parts.push(`${Math.round(transforms.scaleX * 100)}×${Math.round(transforms.scaleY * 100)}%`);
    }
  }
  if (Math.abs((transforms.density ?? 1) - 1) > 0.005) {
    parts.push(`${Math.round(transforms.density * 100)}% density`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Original';
}

export function checkHoopFit(bounds: DesignBounds, hoop: HoopSize): { fits: boolean; rotatedFits: boolean } {
  const fits = bounds.widthMm <= hoop.widthMm && bounds.heightMm <= hoop.heightMm;
  const rotatedFits = bounds.heightMm <= hoop.widthMm && bounds.widthMm <= hoop.heightMm;
  return { fits, rotatedFits };
}
