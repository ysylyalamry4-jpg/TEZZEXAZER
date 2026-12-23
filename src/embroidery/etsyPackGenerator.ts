import JSZip from 'jszip';
import {
  type EmbroideryDesign,
  type ExportFormat,
  type SavedEtsyListing,
  StitchCommand,
} from '../types/embroidery';
import { exportEmbroideryFormat, sanitizeBaseName, triggerDownload } from './writers';

const SIZE = 2000;

export interface GeneratedSlide {
  fileName: string;
  label: string;
  blob: Blob;
  previewUrl: string;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function resolveSafePhoto(listing: SavedEtsyListing): Promise<HTMLImageElement | null> {
  if (listing.realPreviewDataUrl && listing.realPreviewDataUrl.startsWith('data:image/')) {
    const img = await loadHtmlImage(listing.realPreviewDataUrl);
    if (img) return img;
  }
  if (listing.imageUrl && listing.imageUrl.startsWith('https://')) {
    try {
      const proxyUrl = `/api/image/etsy-proxy?url=${encodeURIComponent(listing.imageUrl)}`;
      const res = await fetch(proxyUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await loadHtmlImage(objUrl);
      URL.revokeObjectURL(objUrl);
      return img;
    } catch {
      return null;
    }
  }
  return null;
}

function createCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

const linenPatternCache: Partial<Record<'warm' | 'light', CanvasPattern | null>> = {};

function getLinenPattern(ctx: CanvasRenderingContext2D, tone: 'warm' | 'light'): CanvasPattern | null {
  if (tone in linenPatternCache) return linenPatternCache[tone] ?? null;
  const tile = document.createElement('canvas');
  tile.width = 16;
  tile.height = 16;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  tctx.fillStyle = tone === 'warm' ? '#F6F3EC' : '#FAFAF9';
  tctx.fillRect(0, 0, 16, 16);
  tctx.strokeStyle = tone === 'warm' ? 'rgba(130, 118, 98, 0.05)' : 'rgba(24, 24, 27, 0.028)';
  tctx.lineWidth = 1;
  tctx.beginPath();
  tctx.moveTo(0.5, 0);
  tctx.lineTo(0.5, 16);
  tctx.moveTo(0, 0.5);
  tctx.lineTo(16, 0.5);
  tctx.stroke();
  const pat = ctx.createPattern(tile, 'repeat');
  linenPatternCache[tone] = pat;
  return pat;
}

function drawLinenBackground(ctx: CanvasRenderingContext2D, tone: 'warm' | 'light' = 'warm') {
  const pat = getLinenPattern(ctx, tone);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, SIZE, SIZE);
    return;
  }
  ctx.fillStyle = tone === 'warm' ? '#F6F3EC' : '#FAFAF9';
  ctx.fillRect(0, 0, SIZE, SIZE);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.trim().split(/\s+/);
  let line = '';
  const lines: string[] = [];
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 4) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -3)}...`;
  }
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, cx, startY + idx * lineHeight);
  });
  return startY + lines.length * lineHeight;
}

function drawEmbroideryOnCanvas(
  ctx: CanvasRenderingContext2D,
  design: EmbroideryDesign,
  cx: number,
  cy: number,
  boxSize: number,
  zoomFactor = 1
) {
  const b = design.bounds;
  const dw = Math.max(10, b.widthUnits);
  const dh = Math.max(10, b.heightUnits);
  const scale = (boxSize / Math.max(dw, dh)) * zoomFactor;
  const midX = (b.minX + b.maxX) / 2;
  const midY = (b.minY + b.maxY) / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const baseWidth = Math.max(2.2, Math.min(8, scale * 2.2));
  let prev: { x: number; y: number } | null = null;
  let activeColor = -1;
  let shadowPath: Path2D | null = null;
  let threadPath: Path2D | null = null;

  const flush = () => {
    if (!shadowPath || !threadPath || activeColor < 0) return;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = baseWidth + 1.2;
    ctx.stroke(shadowPath);

    ctx.strokeStyle = design.colors[activeColor]?.hex ?? '#18181B';
    ctx.lineWidth = baseWidth;
    ctx.stroke(threadPath);

    shadowPath = null;
    threadPath = null;
    activeColor = -1;
  };

  for (let i = 0; i < design.stitches.length; i++) {
    const pt = design.stitches[i];
    if (pt.cmd === StitchCommand.NORMAL) {
      const sx = cx + (pt.x - midX) * scale;
      const sy = cy + (pt.y - midY) * scale;
      if (prev && activeColor === pt.colorIndex) {
        shadowPath!.moveTo(prev.x + 1.2, prev.y + 1.4);
        shadowPath!.lineTo(sx + 1.2, sy + 1.4);
        threadPath!.moveTo(prev.x, prev.y);
        threadPath!.lineTo(sx, sy);
      } else if (prev && activeColor !== pt.colorIndex) {
        flush();
        activeColor = pt.colorIndex;
        shadowPath = new Path2D();
        threadPath = new Path2D();
        shadowPath.moveTo(prev.x + 1.2, prev.y + 1.4);
        shadowPath.lineTo(sx + 1.2, sy + 1.4);
        threadPath.moveTo(prev.x, prev.y);
        threadPath.lineTo(sx, sy);
      } else if (activeColor !== pt.colorIndex) {
        flush();
        activeColor = pt.colorIndex;
        shadowPath = new Path2D();
        threadPath = new Path2D();
      }
      prev = { x: sx, y: sy };
    } else if (pt.cmd !== StitchCommand.END) {
      prev = null;
    }
  }
  flush();
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1
) {
  const ir = img.width / Math.max(1, img.height);
  const br = w / Math.max(1, h);
  let sw = img.width;
  let sh = img.height;
  if (ir > br) {
    sw = img.height * br;
  } else {
    sh = img.width / br;
  }
  sw /= zoom;
  sh /= zoom;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
}

function shortCleanTitle(raw: string): string {
  const split = raw.split(/[|,—–]/)[0]?.trim() || raw.trim();
  return split.length > 56 ? `${split.slice(0, 53)}...` : split;
}

export async function generateFiveEtsyImages(
  listing: SavedEtsyListing,
  realDesign: EmbroideryDesign | null
): Promise<GeneratedSlide[]> {
  const photo = await resolveSafePhoto(listing);
  const headline = shortCleanTitle(listing.title);
  const formats = (listing.formats.length > 0 ? listing.formats : ['PES', 'DST', 'JEF', 'EXP', 'VP3']).slice(0, 6);
  const slides: GeneratedSlide[] = [];

  // ---------- SLIDE 1: HERO MAIN (2000 x 2000) ----------
  {
    const [c, ctx] = createCanvas();
    drawLinenBackground(ctx, 'warm');

    // Soft elevated gallery frame
    const frameX = 140;
    const frameY = 120;
    const frameW = 1720;
    const frameH = 1420;
    ctx.save();
    ctx.shadowColor = 'rgba(24, 24, 27, 0.10)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    roundRectPath(ctx, frameX, frameY, frameW, frameH, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, frameX, frameY, frameW, frameH, 42);
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Clip inner artwork area
    ctx.save();
    roundRectPath(ctx, frameX + 26, frameY + 26, frameW - 52, frameH - 52, 28);
    ctx.clip();
    if (realDesign) {
      // Crisp woven cream backing inside wooden hoop look
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(frameX + 26, frameY + 26, frameW - 52, frameH - 52);

      // Subtle embroidery hoop ring
      ctx.beginPath();
      ctx.arc(SIZE / 2, frameY + frameH / 2, 580, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 34;
      ctx.strokeStyle = '#D4B483';
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#B89563';
      ctx.stroke();

      drawEmbroideryOnCanvas(ctx, realDesign, SIZE / 2, frameY + frameH / 2, 860, 1);
    } else if (photo) {
      drawCoverImage(ctx, photo, frameX + 26, frameY + 26, frameW - 52, frameH - 52, 1);
    } else {
      ctx.fillStyle = '#F4F4F5';
      ctx.fillRect(frameX + 26, frameY + 26, frameW - 52, frameH - 52);
      ctx.fillStyle = '#71717A';
      ctx.font = '600 44px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Attach a stitch file or photo', SIZE / 2, frameY + frameH / 2);
    }
    ctx.restore();

    // Editorial bottom caption bar
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('MACHINE EMBROIDERY DESIGN  ·  INSTANT DOWNLOAD', SIZE / 2, 1650);

    ctx.fillStyle = '#18181B';
    ctx.font = '600 68px Georgia, "Times New Roman", serif';
    drawWrappedText(ctx, headline, SIZE / 2, 1750, 1660, 76, 1);

    ctx.fillStyle = '#52525B';
    ctx.font = '500 34px "IBM Plex Mono", ui-monospace, monospace';
    const meta = realDesign
      ? `${formats.join(' · ')}   |   ${realDesign.bounds.widthMm.toFixed(1)} × ${realDesign.bounds.heightMm.toFixed(1)} mm`
      : `${formats.join(' · ')}   |   ${listing.compatibleHoops.slice(0, 2).join(' · ')}`;
    ctx.fillText(meta, SIZE / 2, 1855);

    const blob = await canvasToBlob(c);
    slides.push({
      fileName: '01_hero_main_2000x2000.png',
      label: '01 · Hero Main',
      blob,
      previewUrl: URL.createObjectURL(blob),
    });
  }

  // ---------- SLIDE 2: MACRO DETAIL CLOSE-UP (2000 x 2000) ----------
  {
    const [c, ctx] = createCanvas();
    drawLinenBackground(ctx, 'light');

    const pad = 110;
    const box = SIZE - pad * 2;
    ctx.save();
    ctx.shadowColor = 'rgba(24, 24, 27, 0.08)';
    ctx.shadowBlur = 36;
    roundRectPath(ctx, pad, pad, box, box - 170, 38);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, pad + 24, pad + 24, box - 48, box - 218, 24);
    ctx.clip();
    if (realDesign) {
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(pad + 24, pad + 24, box - 48, box - 218);
      drawEmbroideryOnCanvas(ctx, realDesign, SIZE / 2, pad + (box - 170) / 2, 1400, 1.85);
    } else if (photo) {
      drawCoverImage(ctx, photo, pad + 24, pad + 24, box - 48, box - 218, 1.8);
    } else {
      ctx.fillStyle = '#F4F4F5';
      ctx.fillRect(pad + 24, pad + 24, box - 48, box - 218);
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#18181B';
    ctx.font = '600 54px Georgia, "Times New Roman", serif';
    ctx.fillText('Close-Up Stitch Detail', SIZE / 2, 1810);

    ctx.fillStyle = '#71717A';
    ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      realDesign
        ? `${realDesign.stitchCount.toLocaleString()} crisp stitches  ·  ${realDesign.colors.length} thread color stops`
        : 'High-resolution embroidery finish preview',
      SIZE / 2,
      1875
    );

    const blob = await canvasToBlob(c);
    slides.push({
      fileName: '02_detail_closeup_2000x2000.png',
      label: '02 · Detail Close-Up',
      blob,
      previewUrl: URL.createObjectURL(blob),
    });
  }

  // ---------- SLIDE 3: FORMATS INCLUDED (2000 x 2000) ----------
  {
    const [c, ctx] = createCanvas();
    drawLinenBackground(ctx, 'warm');

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('DIGITAL EMBROIDERY BUNDLE', SIZE / 2, 190);

    ctx.fillStyle = '#18181B';
    ctx.font = '600 94px Georgia, "Times New Roman", serif';
    ctx.fillText('What’s Included', SIZE / 2, 310);

    ctx.fillStyle = '#52525B';
    ctx.font = '400 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Ready for all major home & commercial embroidery machines', SIZE / 2, 390);

    const formatRows: Array<{ code: ExportFormat | string; brands: string }> = [
      { code: 'PES', brands: 'Brother · BabyLock · Deco' },
      { code: 'DST', brands: 'Tajima · Commercial Multi-Head' },
      { code: 'JEF', brands: 'Janome · Elna · Kenmore' },
      { code: 'EXP', brands: 'Melco · Bernina' },
      { code: 'VP3', brands: 'Husqvarna Viking · Pfaff' },
      { code: 'PEC', brands: 'Brother Compact Series' },
    ];

    const colW = 790;
    const rowH = 310;
    const gapX = 80;
    const gapY = 60;
    const startX = (SIZE - (colW * 2 + gapX)) / 2;
    const startY = 500;

    formatRows.forEach((f, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = startX + col * (colW + gapX);
      const y = startY + row * (rowH + gapY);

      ctx.save();
      ctx.shadowColor = 'rgba(24, 24, 27, 0.05)';
      ctx.shadowBlur = 24;
      roundRectPath(ctx, x, y, colW, rowH, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      roundRectPath(ctx, x, y, colW, rowH, 28);
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Cobalt left accent bar
      roundRectPath(ctx, x + 28, y + 70, 14, rowH - 140, 7);
      ctx.fillStyle = '#1E3A8A';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#18181B';
      ctx.font = '700 84px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(`.${f.code}`, x + 84, y + 150);

      ctx.fillStyle = '#52525B';
      ctx.font = '500 34px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(f.brands, x + 84, y + 225);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#71717A';
    ctx.font = '500 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('All files delivered inside one cleanly organized ZIP folder', SIZE / 2, 1790);

    const blob = await canvasToBlob(c);
    slides.push({
      fileName: '03_formats_included_2000x2000.png',
      label: '03 · Formats Included',
      blob,
      previewUrl: URL.createObjectURL(blob),
    });
  }

  // ---------- SLIDE 4: SIZE, STITCH SPECS & HOOPS (2000 x 2000) ----------
  {
    const [c, ctx] = createCanvas();
    drawLinenBackground(ctx, 'light');

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('SPECIFICATIONS & HOOP GUIDE', SIZE / 2, 190);

    ctx.fillStyle = '#18181B';
    ctx.font = '600 88px Georgia, "Times New Roman", serif';
    ctx.fillText('Design Specs', SIZE / 2, 305);

    // Center white card
    const cx = 180;
    const cy = 400;
    const cw = 1640;
    const ch = 1280;
    roundRectPath(ctx, cx, cy, cw, ch, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 4;
    ctx.stroke();

    const widthMm = realDesign?.bounds.widthMm ?? 0;
    const heightMm = realDesign?.bounds.heightMm ?? 0;
    const widthIn = widthMm / 25.4;
    const heightIn = heightMm / 25.4;

    const specs: Array<[string, string]> = realDesign
      ? [
          ['Dimensions (mm)', `${widthMm.toFixed(1)} × ${heightMm.toFixed(1)} mm`],
          ['Dimensions (in)', `${widthIn.toFixed(2)}" × ${heightIn.toFixed(2)}"`],
          ['Total Stitches', realDesign.stitchCount.toLocaleString()],
          ['Thread Color Stops', `${realDesign.colors.length} colors`],
          ['Jump Stitches', realDesign.jumpCount.toLocaleString()],
          ['Recommended Hoops', listing.compatibleHoops.join('  ·  ')],
        ]
      : [
          ['Product Type', 'Digital Machine Embroidery File'],
          ['Included Formats', formats.join(' · ')],
          ['Compatible Hoops', listing.compatibleHoops.join('  ·  ')],
          ['Delivery', 'Instant ZIP Download'],
          ['Category', listing.category.charAt(0).toUpperCase() + listing.category.slice(1)],
          ['Usage Tip', 'Always run a quick test stitch first'],
        ];

    specs.forEach(([k, v], idx) => {
      const y = cy + 145 + idx * 140;
      if (idx > 0) {
        ctx.strokeStyle = '#F4F4F5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 80, y - 78);
        ctx.lineTo(cx + cw - 80, y - 78);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#71717A';
      ctx.font = '500 38px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(k, cx + 90, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#18181B';
      ctx.font = '600 42px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(v, cx + cw - 90, y);
    });

    // Thread swatches strip if real design attached
    if (realDesign && realDesign.colors.length > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#71717A';
      ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Thread Color Sequence', SIZE / 2, 1465);

      const shown = realDesign.colors.slice(0, 10);
      const swSize = 86;
      const swGap = 24;
      const totalSwW = shown.length * swSize + (shown.length - 1) * swGap;
      const swStart = (SIZE - totalSwW) / 2;
      shown.forEach((col, i) => {
        const sx = swStart + i * (swSize + swGap);
        ctx.beginPath();
        ctx.arc(sx + swSize / 2, 1555, swSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = col.hex;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#E4E4E7';
        ctx.stroke();
      });
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#52525B';
    ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Tested and ready for smooth stitching on linen, cotton & apparel', SIZE / 2, 1810);

    const blob = await canvasToBlob(c);
    slides.push({
      fileName: '04_sizes_specs_2000x2000.png',
      label: '04 · Specs & Hoops',
      blob,
      previewUrl: URL.createObjectURL(blob),
    });
  }

  // ---------- SLIDE 5: HOW IT WORKS (2000 x 2000) ----------
  {
    const [c, ctx] = createCanvas();
    drawLinenBackground(ctx, 'warm');

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('INSTANT DIGITAL DOWNLOAD', SIZE / 2, 210);

    ctx.fillStyle = '#18181B';
    ctx.font = '600 92px Georgia, "Times New Roman", serif';
    ctx.fillText('How It Works', SIZE / 2, 330);

    const steps = [
      ['01', 'Complete Your Order', 'Purchase securely through Etsy checkout. No waiting for shipping.'],
      ['02', 'Download Your ZIP', 'Access your embroidery files immediately from your Etsy Purchases page.'],
      ['03', 'Extract & Pick Format', 'Unzip the archive and choose the format matching your machine (PES, DST, JEF…).'],
      ['04', 'Transfer & Stitch', 'Load onto USB or software, hoop your fabric, and start stitching!'],
    ];

    steps.forEach(([num, title, desc], idx) => {
      const y = 470 + idx * 310;
      roundRectPath(ctx, 180, y, 1640, 250, 32);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(315, y + 125, 68, 0, Math.PI * 2);
      ctx.fillStyle = '#1E3A8A';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 46px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(num, 315, y + 141);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#18181B';
      ctx.font = '600 48px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(title, 430, y + 105);

      ctx.fillStyle = '#52525B';
      ctx.font = '400 34px "Plus Jakarta Sans", system-ui, sans-serif';
      drawWrappedText(ctx, desc, 430, y + 168, 1280, 44, 2);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#71717A';
    ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Digital files only — no physical product will be shipped', SIZE / 2, 1825);

    const blob = await canvasToBlob(c);
    slides.push({
      fileName: '05_how_it_works_2000x2000.png',
      label: '05 · How It Works',
      blob,
      previewUrl: URL.createObjectURL(blob),
    });
  }

  return slides;
}

export async function downloadEtsyImagesZip(
  listing: SavedEtsyListing,
  realDesign: EmbroideryDesign | null
): Promise<number> {
  const slides = await generateFiveEtsyImages(listing, realDesign);
  const zip = new JSZip();
  for (const s of slides) {
    zip.file(s.fileName, s.blob);
    URL.revokeObjectURL(s.previewUrl);
  }
  const out = await zip.generateAsync({ type: 'uint8array' });
  const slug = sanitizeBaseName(listing.title.slice(0, 40));
  triggerDownload(out, `${slug}_5_images_2000x2000.zip`, 'application/zip');
  return slides.length;
}

export async function downloadFullEtsyPackZip(
  listing: SavedEtsyListing,
  realDesign: EmbroideryDesign | null
): Promise<{ images: number; stitchFiles: number }> {
  const zip = new JSZip();
  const slug = sanitizeBaseName(listing.title.slice(0, 40));

  // 1) 5 Etsy images at 2000x2000 px
  const slides = await generateFiveEtsyImages(listing, realDesign);
  const imgFolder = zip.folder('images_2000x2000');
  for (const s of slides) {
    imgFolder?.file(s.fileName, s.blob);
    URL.revokeObjectURL(s.previewUrl);
  }

  // 2) Real embroidery files (ONLY when a real design is attached — never fake!)
  let stitchFiles = 0;
  if (realDesign) {
    const fileFolder = zip.folder('embroidery_files');
    const outFormats: ExportFormat[] = ['PES', 'DST', 'JEF', 'EXP', 'VP3', 'PEC', 'SVG'];
    for (const fmt of outFormats) {
      try {
        const bytes = exportEmbroideryFormat(realDesign, fmt);
        fileFolder?.file(`${slug}.${fmt.toLowerCase()}`, bytes);
        stitchFiles++;
      } catch {
        // skip unsupported format gracefully
      }
    }
  }

  // 3) Ready-to-copy Etsy listing copy text file
  const infoText = formatListingInfoText(listing);
  zip.file('ETSY_LISTING_INFO.txt', infoText);

  const out = await zip.generateAsync({ type: 'uint8array' });
  triggerDownload(out, `${slug}_ETSY_COMPLETE_PACK.zip`, 'application/zip');
  return { images: slides.length, stitchFiles };
}

function formatListingInfoText(listing: SavedEtsyListing): string {
  return [
    `TITLE (${listing.title.length}/140):`,
    listing.title,
    '',
    `PRICE: $${listing.price.toFixed(2)}`,
    `CATEGORY: ${listing.category}`,
    `HOOPS: ${listing.compatibleHoops.join(', ')}`,
    '',
    `TAGS (${listing.tags.length}/13):`,
    listing.tags.join(', '),
    '',
    'DESCRIPTION:',
    listing.description,
    '',
    listing.redesignBrief ? `REDESIGN NOTES:\n${listing.redesignBrief}\n` : '',
  ].join('\n');
}

export async function downloadAllEtsyPacksZip(
  items: Array<{ listing: SavedEtsyListing; design: EmbroideryDesign | null }>,
  onProgress?: (done: number, total: number) => void
): Promise<{ packs: number; totalImages: number; totalStitchFiles: number }> {
  const master = new JSZip();
  const outFormats: ExportFormat[] = ['PES', 'DST', 'JEF', 'EXP', 'VP3', 'PEC', 'SVG'];
  let totalImages = 0;
  let totalStitchFiles = 0;

  for (let i = 0; i < items.length; i++) {
    const { listing, design } = items[i];
    const idxPrefix = String(i + 1).padStart(2, '0');
    const slug = sanitizeBaseName(listing.title.slice(0, 36));
    const folder = master.folder(`${idxPrefix}_${slug}`);

    const slides = await generateFiveEtsyImages(listing, design);
    const imgFolder = folder?.folder('images_2000x2000');
    for (const s of slides) {
      imgFolder?.file(s.fileName, s.blob);
      URL.revokeObjectURL(s.previewUrl);
      totalImages++;
    }

    if (design) {
      const fileFolder = folder?.folder('embroidery_files');
      for (const fmt of outFormats) {
        try {
          const bytes = exportEmbroideryFormat(design, fmt);
          fileFolder?.file(`${slug}.${fmt.toLowerCase()}`, bytes);
          totalStitchFiles++;
        } catch {
          // skip unsupported format gracefully
        }
      }
    }

    folder?.file('ETSY_LISTING_INFO.txt', formatListingInfoText(listing));
    onProgress?.(i + 1, items.length);
  }

  const out = await master.generateAsync({ type: 'uint8array' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(out, `ETSY_ALL_PACKS_${items.length}_${dateStamp}.zip`, 'application/zip');
  return { packs: items.length, totalImages, totalStitchFiles };
}
