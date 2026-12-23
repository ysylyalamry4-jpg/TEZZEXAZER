import {
  type CatalogItem,
  type EmbroideryDesign,
  StitchCommand,
  type StitchPoint,
  type ThreadColor,
} from '../types/embroidery';
import { computeBounds, computeDesignStats } from './transforms';

class StitchBuilder {
  stitches: StitchPoint[] = [];
  colors: ThreadColor[] = [];
  private colorIndex = -1;
  private lastX = 0;
  private lastY = 0;

  startColor(color: ThreadColor) {
    this.colors.push(color);
    this.colorIndex++;
    if (this.colorIndex > 0) {
      this.stitches.push({
        x: Math.round(this.lastX),
        y: Math.round(this.lastY),
        cmd: StitchCommand.COLOR_CHANGE,
        colorIndex: this.colorIndex,
      });
    }
  }

  jumpTo(x: number, y: number) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    this.stitches.push({
      x: rx,
      y: ry,
      cmd: StitchCommand.JUMP,
      colorIndex: Math.max(0, this.colorIndex),
    });
    this.lastX = rx;
    this.lastY = ry;
  }

  stitchTo(x: number, y: number) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    this.stitches.push({
      x: rx,
      y: ry,
      cmd: StitchCommand.NORMAL,
      colorIndex: Math.max(0, this.colorIndex),
    });
    this.lastX = rx;
    this.lastY = ry;
  }

  /** Draws a running path subdivided to realistic machine stitch lengths (~2.2mm = 22 units) */
  runPath(points: Array<[number, number]>, maxStep = 22, jumpFirst = true) {
    if (points.length === 0) return;
    if (jumpFirst) this.jumpTo(points[0][0], points[0][1]);
    else this.stitchTo(points[0][0], points[0][1]);

    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / maxStep));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        this.stitchTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      }
    }
  }

  /** Draws a raised satin border along a polyline */
  satinPath(points: Array<[number, number]>, widthUnits = 16, density = 6) {
    if (points.length < 2) return;
    let first = true;
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      if (segLen < 1) continue;
      const nx = (-(y1 - y0) / segLen) * (widthUnits / 2);
      const ny = ((x1 - x0) / segLen) * (widthUnits / 2);
      const steps = Math.max(2, Math.ceil(segLen / density));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        if (first) {
          this.jumpTo(px + nx, py + ny);
          first = false;
        } else {
          this.stitchTo(px + nx, py + ny);
        }
        this.stitchTo(px - nx, py - ny);
      }
    }
  }

  /** Draws a filled satin leaf between two endpoints */
  satinLeaf(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    maxWidth = 48,
    stepDensity = 6
  ) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;
    const nx = -dy / len;
    const ny = dx / len;
    const steps = Math.max(6, Math.ceil(len / stepDensity));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = Math.sin(t * Math.PI) * maxWidth;
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;
      const p1x = cx + nx * (w / 2);
      const p1y = cy + ny * (w / 2);
      const p2x = cx - nx * (w / 2);
      const p2y = cy - ny * (w / 2);
      if (i === 0) this.jumpTo(cx, cy);
      else {
        this.stitchTo(p1x, p1y);
        this.stitchTo(p2x, p2y);
      }
    }
    this.runPath([[x0, y0], [x1, y1]], 18, false);
  }

  satinEllipse(cx: number, cy: number, rx: number, ry: number, steps = 40, width = 18) {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    this.satinPath(pts, width, 10);
  }

  build(name: string, idPrefix: string): EmbroideryDesign {
    this.stitches.push({
      x: Math.round(this.lastX),
      y: Math.round(this.lastY),
      cmd: StitchCommand.END,
      colorIndex: Math.max(0, this.colorIndex),
    });

    const rawBounds = computeBounds(this.stitches);
    const cx = (rawBounds.minX + rawBounds.maxX) / 2;
    const cy = (rawBounds.minY + rawBounds.maxY) / 2;
    for (let i = 0; i < this.stitches.length; i++) {
      if (this.stitches[i].cmd !== StitchCommand.END) {
        this.stitches[i].x = Math.round(this.stitches[i].x - cx);
        this.stitches[i].y = Math.round(this.stitches[i].y - cy);
      }
    }

    const bounds = computeBounds(this.stitches);
    const stats = computeDesignStats(this.stitches);
    return {
      id: `cat_${idPrefix}`,
      name,
      sourceFormat: 'PES',
      stitches: this.stitches,
      colors: this.colors,
      bounds,
      ...stats,
    };
  }
}

function generateOliveCrest(): EmbroideryDesign {
  const b = new StitchBuilder();
  const sage: ThreadColor = { hex: '#4F6F52', name: 'Olive Sage', brand: 'Madeira', code: '1251' };
  const indigo: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };
  const silver: ThreadColor = { hex: '#94A3B8', name: 'Silver Thread', brand: 'Madeira', code: '1011' };

  b.startColor(sage);
  const ringPts: Array<[number, number]> = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ringPts.push([Math.cos(a) * 430, Math.sin(a) * 430]);
  }
  b.satinPath(ringPts, 24, 14);

  // Sage leaves
  b.satinLeaf(-120, 120, -240, -10, 88, 9);
  b.satinLeaf(-20, 20, -150, -160, 84, 9);
  b.satinLeaf(40, -40, 170, -190, 88, 9);
  b.satinLeaf(80, 90, 260, -10, 84, 9);
  b.satinLeaf(-80, 190, -200, 220, 74, 9);
  b.satinLeaf(30, 170, 200, 210, 78, 9);

  b.startColor(indigo);
  const innerRing: Array<[number, number]> = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    innerRing.push([Math.cos(a) * 392, Math.sin(a) * 392]);
  }
  b.satinPath(innerRing, 14, 14);

  // Main stem
  b.satinPath(
    [
      [-90, 290],
      [-50, 150],
      [0, 30],
      [60, -110],
      [120, -260],
    ],
    14,
    12
  );
  // Indigo accent leaves
  b.satinLeaf(-60, 100, -10, -210, 76, 9);
  b.satinLeaf(10, 50, 230, -110, 82, 9);
  b.satinLeaf(-20, 140, 160, 110, 78, 9);
  b.satinLeaf(-110, 20, -270, 100, 72, 9);

  // Olives
  b.satinLeaf(-65, -20, -10, -90, 54, 7);
  b.satinLeaf(80, 10, 130, -50, 52, 7);
  b.satinLeaf(-40, 160, 20, 115, 48, 7);

  b.startColor(silver);
  b.satinEllipse(-36, -56, 12, 8, 10, 8);
  b.satinEllipse(105, -22, 12, 8, 10, 8);

  return b.build('Olive Branch Crest', 'olive_crest');
}

function generateMoroccanStar(): EmbroideryDesign {
  const b = new StitchBuilder();
  const navy: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };
  const cobalt: ThreadColor = { hex: '#2563EB', name: 'Cobalt Thread', brand: 'Madeira', code: '1076' };
  const silver: ThreadColor = { hex: '#94A3B8', name: 'Silver Thread', brand: 'Madeira', code: '1011' };

  const starPoly = (radius: number, rotation = 0): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 4; i++) {
      const a = rotation + (i / 4) * Math.PI * 2;
      pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    return pts;
  };

  b.startColor(navy);
  b.satinPath(starPoly(450, 0), 34, 12);
  b.satinPath(starPoly(450, Math.PI / 4), 34, 12);

  b.startColor(silver);
  b.satinPath(starPoly(360, 0), 26, 12);
  b.satinPath(starPoly(360, Math.PI / 4), 26, 12);

  b.startColor(cobalt);
  b.satinPath(starPoly(270, 0), 22, 11);
  b.satinPath(starPoly(270, Math.PI / 4), 22, 11);

  b.startColor(navy);
  b.satinPath(starPoly(180, 0), 18, 10);
  b.satinPath(starPoly(180, Math.PI / 4), 18, 10);

  // Center rosette rays
  b.startColor(silver);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.satinLeaf(0, 0, Math.cos(a) * 115, Math.sin(a) * 115, 26, 8);
  }
  b.startColor(navy);
  b.satinEllipse(0, 0, 32, 32, 18, 18);

  return b.build('Zellige Eight-Point Star', 'moroccan_star');
}

function generateLaurelWreath(): EmbroideryDesign {
  const b = new StitchBuilder();
  const charcoal: ThreadColor = { hex: '#18181B', name: 'Charcoal Ink', brand: 'Madeira', code: '1000' };
  const indigo: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };
  const pearl: ThreadColor = { hex: '#A1A1AA', name: 'Pearl Silver', brand: 'Madeira', code: '1011' };

  const rx = 420;
  const ry = 350;

  const drawHalf = (sign: number) => {
    const stemPts: Array<[number, number]> = [];
    const pairs = 11;
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * 0.55 - (i / 24) * Math.PI * 0.92;
      stemPts.push([Math.cos(a) * rx * sign, Math.sin(a) * ry]);
    }
    b.startColor(charcoal);
    b.satinPath(stemPts, 10, 12);

    for (let i = 1; i <= pairs; i++) {
      const t = i / (pairs + 0.5);
      const a = Math.PI * 0.52 - t * Math.PI * 0.86;
      const sx = Math.cos(a) * rx * sign;
      const sy = Math.sin(a) * ry;
      const scale = 1 - Math.abs(t - 0.45) * 0.35;
      const len = 105 * scale;
      const outA = a - 0.55;
      const inA = a + 0.45;
      if (i % 3 === 0) {
        b.startColor(pearl);
      } else if (i % 2 === 0) {
        b.startColor(indigo);
      } else {
        b.startColor(charcoal);
      }
      b.satinLeaf(sx, sy, sx + Math.cos(outA) * len * sign, sy + Math.sin(outA) * len, 42 * scale, 9);
      b.satinLeaf(sx, sy, sx + Math.cos(inA) * len * 0.88 * sign, sy + Math.sin(inA) * len * 0.88, 38 * scale, 9);
    }
  };

  drawHalf(1);
  drawHalf(-1);

  return b.build('Atelier Laurel Wreath', 'laurel_wreath');
}

function generateSwallowEmblem(): EmbroideryDesign {
  const b = new StitchBuilder();
  const navy: ThreadColor = { hex: '#1E293B', name: 'Midnight Navy', brand: 'Madeira', code: '1242' };
  const slate: ThreadColor = { hex: '#475569', name: 'Steel Blue', brand: 'Madeira', code: '1041' };
  const silver: ThreadColor = { hex: '#CBD5E1', name: 'Soft Silver', brand: 'Madeira', code: '1011' };

  b.startColor(slate);
  // Left wing feathers
  b.satinLeaf(40, -20, -340, -240, 110, 9);
  b.satinLeaf(20, 10, -260, -130, 82, 9);
  b.satinLeaf(0, 30, -170, -50, 68, 9);
  // Lower wing
  b.satinLeaf(80, 60, -240, 310, 110, 9);
  b.satinLeaf(70, 50, -150, 220, 80, 9);

  b.startColor(navy);
  // Body & head
  b.satinLeaf(-130, 10, 270, -40, 115, 8);
  b.satinEllipse(255, -35, 58, 48, 22, 26);
  // Beak
  b.satinLeaf(295, -40, 370, -30, 24, 6);
  // Forked tail
  b.satinLeaf(-100, 15, -410, 20, 40, 8);
  b.satinLeaf(-100, 25, -370, 150, 38, 8);
  // Wing outlines
  b.satinPath(
    [
      [40, -25],
      [-110, -160],
      [-340, -240],
      [-230, -120],
      [-110, -35],
    ],
    14,
    12
  );
  b.satinPath(
    [
      [90, 55],
      [-60, 190],
      [-240, 310],
      [-150, 160],
      [0, 55],
    ],
    14,
    12
  );

  b.startColor(silver);
  // Belly highlight & eye
  b.satinLeaf(60, 25, 220, -10, 34, 8);
  b.satinEllipse(272, -45, 10, 8, 8, 6);

  return b.build('Classic Flying Swallow', 'swallow_emblem');
}

function generateCompassRose(): EmbroideryDesign {
  const b = new StitchBuilder();
  const indigo: ThreadColor = { hex: '#1E3A8A', name: 'Prussian Indigo', brand: 'Madeira', code: '1134' };
  const steel: ThreadColor = { hex: '#64748B', name: 'Steel Slate', brand: 'Madeira', code: '1243' };

  b.startColor(steel);
  // Outer and inner degree rings
  b.satinEllipse(0, 0, 310, 310, 64, 10);
  b.satinEllipse(0, 0, 265, 265, 64, 8);
  // Tick marks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    b.runPath([
      [Math.cos(a) * 265, Math.sin(a) * 265],
      [Math.cos(a) * 310, Math.sin(a) * 310],
    ]);
  }
  // Delicate floral arc leaves
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (i % 4 === 0) continue;
    b.satinLeaf(
      Math.cos(a) * 340,
      Math.sin(a) * 340,
      Math.cos(a + 0.22) * 410,
      Math.sin(a + 0.22) * 410,
      26,
      8
    );
  }
  // Diagonal secondary points
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    b.satinLeaf(0, 0, Math.cos(a) * 250, Math.sin(a) * 250, 52, 8);
  }

  b.startColor(indigo);
  // Cardinal main points
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.satinLeaf(0, 0, Math.cos(a) * 430, Math.sin(a) * 430, 82, 8);
  }
  b.satinEllipse(0, 0, 36, 36, 18, 22);

  return b.build('Botanical Compass Rose', 'compass_rose');
}

function generateBotanicalSprig(): EmbroideryDesign {
  const b = new StitchBuilder();
  const sage: ThreadColor = { hex: '#4F6F52', name: 'Eucalyptus', brand: 'Madeira', code: '1251' };
  const indigo: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };

  b.startColor(sage);
  b.satinPath(
    [
      [-10, 440],
      [-30, 220],
      [15, 0],
      [-15, -210],
      [10, -430],
    ],
    14,
    12
  );
  const pairs: Array<[number, number, number, number]> = [
    [-12, 290, -190, 190],
    [-10, 250, 165, 165],
    [-20, 120, -210, 10],
    [10, 80, 210, -20],
    [10, -80, -175, -190],
    [0, -120, 185, -220],
    [-10, -270, -120, -370],
    [5, -290, 130, -380],
  ];
  for (const [x0, y0, x1, y1] of pairs) {
    b.satinLeaf(x0, y0, x1, y1, 68, 8);
  }

  b.startColor(indigo);
  b.satinLeaf(10, -410, 10, -520, 46, 7);
  b.satinEllipse(-120, 110, 18, 18, 12, 12);
  b.satinEllipse(110, -40, 18, 18, 12, 12);
  b.satinEllipse(-80, -230, 16, 16, 12, 12);
  b.satinEllipse(85, 215, 16, 16, 12, 12);

  return b.build('Linen Eucalyptus Sprig', 'botanical_sprig');
}

function generateArtDecoArch(): EmbroideryDesign {
  const b = new StitchBuilder();
  const indigo: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };
  const gold: ThreadColor = { hex: '#B45309', name: 'Antique Gold', brand: 'Madeira', code: '1024' };

  const makeArch = (r: number, h: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [[-r, h], [-r, -h * 0.1]];
    for (let i = 0; i <= 28; i++) {
      const a = Math.PI + (i / 28) * Math.PI;
      pts.push([Math.cos(a) * r, -h * 0.1 + Math.sin(a) * r]);
    }
    pts.push([r, h], [-r, h]);
    return pts;
  };

  b.startColor(indigo);
  b.satinPath(makeArch(340, 420), 20, 14);
  b.satinPath(makeArch(270, 360), 14, 14);
  b.satinPath(makeArch(190, 300), 12, 14);

  b.startColor(gold);
  // Fan rays inside arch
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    b.runPath([
      [0, 300],
      [Math.cos(a) * 185, -30 + Math.sin(a) * 185],
    ]);
  }
  b.satinEllipse(0, 300, 44, 44, 20, 18);

  return b.build('Art Deco Sunburst Arch', 'art_deco_arch');
}

function generateAtelierKnot(): EmbroideryDesign {
  const b = new StitchBuilder();
  const navy: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };
  const silver: ThreadColor = { hex: '#94A3B8', name: 'Silver Mist', brand: 'Madeira', code: '1011' };

  b.startColor(navy);
  const loopPts: Array<[number, number]> = [];
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * Math.PI * 2;
    const x = Math.sin(t) * 260 + Math.sin(2 * t) * 120;
    const y = Math.cos(t) * 260 - Math.cos(2 * t) * 120;
    loopPts.push([x, y]);
  }
  b.satinPath(loopPts, 28, 12);

  b.startColor(silver);
  const innerPts: Array<[number, number]> = [];
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * Math.PI * 2;
    const x = Math.sin(t) * 190 + Math.sin(2 * t) * 90;
    const y = Math.cos(t) * 190 - Math.cos(2 * t) * 90;
    innerPts.push([x, y]);
  }
  b.runPath(innerPts, 18);

  return b.build('Triquetra Atelier Knot', 'atelier_knot');
}

function generateFloralCorner(): EmbroideryDesign {
  const b = new StitchBuilder();
  const sage: ThreadColor = { hex: '#4F6F52', name: 'Olive Sage', brand: 'Madeira', code: '1251' };
  const indigo: ThreadColor = { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' };
  const slate: ThreadColor = { hex: '#64748B', name: 'Steel Blue', brand: 'Madeira', code: '1243' };

  b.startColor(sage);
  b.satinPath([[-320, 320], [-320, -100], [-250, -250], [-100, -320], [320, -320]], 12, 12);
  b.satinLeaf(-320, 120, -200, 30, 56, 8);
  b.satinLeaf(-320, 0, -400, -110, 54, 8);
  b.satinLeaf(120, -320, 30, -200, 56, 8);
  b.satinLeaf(0, -320, -110, -400, 54, 8);

  b.startColor(indigo);
  // Corner blossom petals
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.satinLeaf(-245, -245, -245 + Math.cos(a) * 120, -245 + Math.sin(a) * 120, 52, 8);
  }

  b.startColor(slate);
  b.satinEllipse(-245, -245, 28, 28, 14, 16);
  b.satinLeaf(-320, 260, -240, 200, 42, 8);
  b.satinLeaf(260, -320, 200, -240, 42, 8);

  return b.build('Heirloom Floral Corner', 'floral_corner');
}

export function generateCatalogDesign(key: CatalogItem['generatorKey']): EmbroideryDesign {
  switch (key) {
    case 'olive_crest':
      return generateOliveCrest();
    case 'moroccan_star':
      return generateMoroccanStar();
    case 'laurel_wreath':
      return generateLaurelWreath();
    case 'swallow_emblem':
      return generateSwallowEmblem();
    case 'compass_rose':
      return generateCompassRose();
    case 'botanical_sprig':
      return generateBotanicalSprig();
    case 'art_deco_arch':
      return generateArtDecoArch();
    case 'atelier_knot':
      return generateAtelierKnot();
    case 'floral_corner':
      return generateFloralCorner();
  }
}
