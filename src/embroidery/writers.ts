import JSZip from 'jszip';
import {
  type EmbroideryDesign,
  type ExportFormat,
  StitchCommand,
} from '../types/embroidery';
import { findNearestPaletteIndex, hexToRgb, PEC_PALETTE } from './threadPalettes';

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function encodeDstRecord(dx: number, dy: number, flags: number): [number, number, number] {
  // Convert screen Y-down to DST Y-up
  const x = clampInt(dx, -121, 121);
  let y = clampInt(-dy, -121, 121);
  let nx = x;
  let b0 = 0;
  let b1 = 0;
  let b2 = flags | 0x03;

  if (nx > 40) {
    b2 |= 0x04;
    nx -= 81;
  }
  if (nx < -40) {
    b2 |= 0x08;
    nx += 81;
  }
  if (nx > 13) {
    b1 |= 0x04;
    nx -= 27;
  }
  if (nx < -13) {
    b1 |= 0x08;
    nx += 27;
  }
  if (nx > 4) {
    b0 |= 0x04;
    nx -= 9;
  }
  if (nx < -4) {
    b0 |= 0x08;
    nx += 9;
  }
  if (nx > 1) {
    b1 |= 0x01;
    nx -= 3;
  }
  if (nx < -1) {
    b1 |= 0x02;
    nx += 3;
  }
  if (nx === 1) b0 |= 0x01;
  if (nx === -1) b0 |= 0x02;

  if (y > 40) {
    b2 |= 0x20;
    y -= 81;
  }
  if (y < -40) {
    b2 |= 0x10;
    y += 81;
  }
  if (y > 13) {
    b1 |= 0x20;
    y -= 27;
  }
  if (y < -13) {
    b1 |= 0x10;
    y += 27;
  }
  if (y > 4) {
    b0 |= 0x20;
    y -= 9;
  }
  if (y < -4) {
    b0 |= 0x10;
    y += 9;
  }
  if (y > 1) {
    b1 |= 0x80;
    y -= 3;
  }
  if (y < -1) {
    b1 |= 0x40;
    y += 3;
  }
  if (y === 1) b0 |= 0x80;
  if (y === -1) b0 |= 0x40;

  return [b0, b1, b2];
}

export function writeDST(design: EmbroideryDesign): Uint8Array {
  const headerStr = [
    `LA:${design.name.slice(0, 16).padEnd(16, ' ')}`,
    `ST:${String(design.stitchCount).padStart(7, ' ')}`,
    `CO:${String(Math.max(0, design.colors.length - 1)).padStart(3, ' ')}`,
    `+X:${String(Math.round(Math.max(0, design.bounds.maxX))).padStart(5, ' ')}`,
    `-X:${String(Math.round(Math.abs(Math.min(0, design.bounds.minX)))).padStart(5, ' ')}`,
    `+Y:${String(Math.round(Math.max(0, -design.bounds.minY))).padStart(5, ' ')}`,
    `-Y:${String(Math.round(Math.abs(Math.max(0, design.bounds.maxY)))).padStart(5, ' ')}`,
    'AX:+    0',
    'AY:+    0',
    'MX:+    0',
    'MY:+    0',
    'PD:******',
  ].join('\r');

  const header = new Uint8Array(512);
  header.fill(0x20);
  const enc = new TextEncoder().encode(headerStr);
  header.set(enc.subarray(0, 511), 0);
  header[511] = 0x1a;

  const out: number[] = [];
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < design.stitches.length; i++) {
    const s = design.stitches[i];
    if (s.cmd === StitchCommand.END) {
      continue;
    }
    let dx = Math.round(s.x - cx);
    let dy = Math.round(s.y - cy);

    if (s.cmd === StitchCommand.COLOR_CHANGE) {
      while (Math.abs(dx) > 121 || Math.abs(dy) > 121) {
        const sx = clampInt(dx, -121, 121);
        const sy = clampInt(dy, -121, 121);
        out.push(...encodeDstRecord(sx, sy, 0x80));
        cx += sx;
        cy += sy;
        dx = Math.round(s.x - cx);
        dy = Math.round(s.y - cy);
      }
      out.push(0x00, 0x00, 0xc3);
      continue;
    }

    const isJump = s.cmd === StitchCommand.JUMP || s.cmd === StitchCommand.TRIM;
    while (Math.abs(dx) > 121 || Math.abs(dy) > 121) {
      const sx = clampInt(dx, -121, 121);
      const sy = clampInt(dy, -121, 121);
      out.push(...encodeDstRecord(sx, sy, 0x80));
      cx += sx;
      cy += sy;
      dx = Math.round(s.x - cx);
      dy = Math.round(s.y - cy);
    }

    out.push(...encodeDstRecord(dx, dy, isJump ? 0x80 : 0x00));
    cx += dx;
    cy += dy;
  }

  out.push(0x00, 0x00, 0xf3);
  const result = new Uint8Array(512 + out.length);
  result.set(header, 0);
  result.set(out, 512);
  return result;
}

function encodePecValue(delta: number, isJump: boolean, out: number[]) {
  if (!isJump && delta >= -63 && delta <= 63) {
    out.push(delta < 0 ? delta + 0x80 : delta);
  } else {
    let v = clampInt(delta, -2047, 2047);
    if (v < 0) v += 0x1000;
    const b1 = ((v >> 8) & 0x0f) | (isJump ? 0xa0 : 0x80);
    const b2 = v & 0xff;
    out.push(b1, b2);
  }
}

export function writePEC(design: EmbroideryDesign): Uint8Array {
  const header = new Uint8Array(532);
  header.fill(0x20);
  const label = `LA:${design.name.slice(0, 16)}`;
  header.set(new TextEncoder().encode(label), 0);
  header[19] = 0x0d;

  const colorCount = Math.max(1, Math.min(255, design.colors.length));
  header[48] = colorCount - 1;
  for (let i = 0; i < colorCount; i++) {
    header[49 + i] = findNearestPaletteIndex(design.colors[i].hex, PEC_PALETTE);
  }

  // Zero-filled graphics block padding
  for (let i = 512; i < 532; i++) header[i] = 0x00;

  const stream: number[] = [];
  let cx = 0;
  let cy = 0;
  let toggle = 0x02;

  for (let i = 0; i < design.stitches.length; i++) {
    const s = design.stitches[i];
    if (s.cmd === StitchCommand.END) continue;
    if (s.cmd === StitchCommand.COLOR_CHANGE) {
      stream.push(0xfe, 0xb0, toggle);
      toggle = toggle === 0x02 ? 0x01 : 0x02;
      continue;
    }

    const dx = Math.round(s.x - cx);
    const dy = Math.round(s.y - cy);
    const isJump = s.cmd === StitchCommand.JUMP || s.cmd === StitchCommand.TRIM;
    encodePecValue(dx, isJump, stream);
    encodePecValue(dy, isJump, stream);
    cx += dx;
    cy += dy;
  }

  stream.push(0xff, 0x00);

  const result = new Uint8Array(header.length + stream.length);
  result.set(header, 0);
  result.set(stream, header.length);
  return result;
}

export function writePES(design: EmbroideryDesign): Uint8Array {
  const pecBytes = writePEC(design);
  const pecOffset = 48;
  const header = new Uint8Array(pecOffset);
  header.set(new TextEncoder().encode('#PES0001'), 0);

  // Little-endian offset to PEC block
  header[8] = pecOffset & 0xff;
  header[9] = (pecOffset >> 8) & 0xff;
  header[10] = (pecOffset >> 16) & 0xff;
  header[11] = (pecOffset >> 24) & 0xff;

  const result = new Uint8Array(header.length + pecBytes.length);
  result.set(header, 0);
  result.set(pecBytes, header.length);
  return result;
}

function writeUInt32LE(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >> 8) & 0xff;
  arr[offset + 2] = (val >> 16) & 0xff;
  arr[offset + 3] = (val >> 24) & 0xff;
}

export function writeJEF(design: EmbroideryDesign): Uint8Array {
  const colorCount = Math.max(1, design.colors.length);
  const stitchOffset = 116 + colorCount * 4 + colorCount * 4;
  const header = new Uint8Array(stitchOffset);

  writeUInt32LE(header, 0, stitchOffset);
  writeUInt32LE(header, 4, 0x14);
  header.set(new TextEncoder().encode('20261222120000'), 8);
  writeUInt32LE(header, 24, colorCount);
  writeUInt32LE(header, 28, design.stitchCount);

  // Pick nearest Janome hoop code
  const w = design.bounds.widthMm;
  const h = design.bounds.heightMm;
  const hoopCode = w <= 110 && h <= 110 ? 0 : w <= 140 && h <= 200 ? 1 : 2;
  writeUInt32LE(header, 32, hoopCode);

  for (let i = 0; i < colorCount; i++) {
    const idx = findNearestPaletteIndex(design.colors[i].hex, PEC_PALETTE);
    writeUInt32LE(header, 116 + i * 4, idx);
    writeUInt32LE(header, 116 + colorCount * 4 + i * 4, 0x0d);
  }

  const stream: number[] = [];
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < design.stitches.length; i++) {
    const s = design.stitches[i];
    if (s.cmd === StitchCommand.END) continue;
    if (s.cmd === StitchCommand.COLOR_CHANGE) {
      stream.push(0x80, 0x01);
      continue;
    }

    let dx = Math.round(s.x - cx);
    let dy = Math.round(-(s.y - cy));
    const isJump = s.cmd === StitchCommand.JUMP || s.cmd === StitchCommand.TRIM;

    while (Math.abs(dx) > 127 || Math.abs(dy) > 127) {
      const sx = clampInt(dx, -127, 127);
      const sy = clampInt(dy, -127, 127);
      stream.push(0x80, 0x02, sx & 0xff, sy & 0xff);
      cx += sx;
      cy -= sy;
      dx = Math.round(s.x - cx);
      dy = Math.round(-(s.y - cy));
    }

    if (isJump) {
      stream.push(0x80, 0x02, dx & 0xff, dy & 0xff);
    } else {
      stream.push(dx & 0xff, dy & 0xff);
    }
    cx += dx;
    cy -= dy;
  }
  stream.push(0x80, 0x10);

  const result = new Uint8Array(header.length + stream.length);
  result.set(header, 0);
  result.set(stream, header.length);
  return result;
}

export function writeEXP(design: EmbroideryDesign): Uint8Array {
  const stream: number[] = [];
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < design.stitches.length; i++) {
    const s = design.stitches[i];
    if (s.cmd === StitchCommand.END) continue;
    if (s.cmd === StitchCommand.COLOR_CHANGE) {
      stream.push(0x80, 0x01, 0x00, 0x00);
      continue;
    }

    let dx = Math.round(s.x - cx);
    let dy = Math.round(-(s.y - cy));
    const isJump = s.cmd === StitchCommand.JUMP || s.cmd === StitchCommand.TRIM;

    while (Math.abs(dx) > 127 || Math.abs(dy) > 127) {
      const sx = clampInt(dx, -127, 127);
      const sy = clampInt(dy, -127, 127);
      stream.push(0x80, 0x04, sx & 0xff, sy & 0xff);
      cx += sx;
      cy -= sy;
      dx = Math.round(s.x - cx);
      dy = Math.round(-(s.y - cy));
    }

    if (isJump) {
      stream.push(0x80, 0x04, dx & 0xff, dy & 0xff);
    } else {
      stream.push(dx & 0xff, dy & 0xff);
    }
    cx += dx;
    cy -= dy;
  }

  return new Uint8Array(stream);
}

export function writeVP3(design: EmbroideryDesign): Uint8Array {
  const magic = new TextEncoder().encode('%vsm%\0FATL');
  const colorCount = Math.min(255, design.colors.length);
  const colorBytes: number[] = [colorCount & 0xff, (colorCount >> 8) & 0xff];

  for (let i = 0; i < colorCount; i++) {
    const [r, g, b] = hexToRgb(design.colors[i].hex);
    colorBytes.push(r, g, b);
  }

  const count = design.stitches.length;
  const countBytes = [
    (count >> 24) & 0xff,
    (count >> 16) & 0xff,
    (count >> 8) & 0xff,
    count & 0xff,
  ];

  const stitchBytes = new Uint8Array(count * 5);
  let pos = 0;
  for (let i = 0; i < count; i++) {
    const s = design.stitches[i];
    const x = clampInt(s.x, -32767, 32767);
    const y = clampInt(s.y, -32767, 32767);
    const ux = x < 0 ? x + 65536 : x;
    const uy = y < 0 ? y + 65536 : y;
    stitchBytes[pos++] = (ux >> 8) & 0xff;
    stitchBytes[pos++] = ux & 0xff;
    stitchBytes[pos++] = (uy >> 8) & 0xff;
    stitchBytes[pos++] = uy & 0xff;
    stitchBytes[pos++] = (s.cmd & 0x07) | ((s.colorIndex & 0x1f) << 3);
  }

  const totalLen = magic.length + colorBytes.length + countBytes.length + stitchBytes.length;
  const result = new Uint8Array(totalLen);
  let offset = 0;
  result.set(magic, offset);
  offset += magic.length;
  result.set(colorBytes, offset);
  offset += colorBytes.length;
  result.set(countBytes, offset);
  offset += countBytes.length;
  result.set(stitchBytes, offset);
  return result;
}

export function writeSVG(design: EmbroideryDesign): Uint8Array {
  const pad = 40; // 4mm margin
  const vx = design.bounds.minX - pad;
  const vy = design.bounds.minY - pad;
  const vw = Math.max(100, design.bounds.widthUnits + pad * 2);
  const vh = Math.max(100, design.bounds.heightUnits + pad * 2);

  const layers: Map<number, string[][]> = new Map();
  let currentPath: string[] = [];
  let currentColor = 0;

  const flushPath = () => {
    if (currentPath.length > 1) {
      if (!layers.has(currentColor)) layers.set(currentColor, []);
      layers.get(currentColor)!.push(currentPath);
    }
    currentPath = [];
  };

  for (let i = 0; i < design.stitches.length; i++) {
    const s = design.stitches[i];
    if (s.cmd === StitchCommand.END) {
      flushPath();
      break;
    }
    if (s.cmd === StitchCommand.COLOR_CHANGE) {
      flushPath();
      currentColor = s.colorIndex;
      continue;
    }
    if (s.cmd === StitchCommand.JUMP || s.cmd === StitchCommand.TRIM) {
      flushPath();
      continue;
    }
    currentPath.push(`${s.x},${s.y}`);
  }
  flushPath();

  const svgParts: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${(vw / 10).toFixed(1)}mm" height="${(vh / 10).toFixed(1)}mm">`,
    `  <title>${design.name.replace(/[<>&]/g, '')}</title>`,
  ];

  for (const [colorIdx, paths] of layers.entries()) {
    const color = design.colors[colorIdx]?.hex ?? '#1E3A8A';
    svgParts.push(`  <g stroke="${color}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round">`);
    for (const pts of paths) {
      svgParts.push(`    <polyline points="${pts.join(' ')}" />`);
    }
    svgParts.push(`  </g>`);
  }

  svgParts.push(`</svg>`);
  return new TextEncoder().encode(svgParts.join('\n'));
}

export function exportEmbroideryFormat(design: EmbroideryDesign, format: ExportFormat): Uint8Array {
  switch (format) {
    case 'DST':
      return writeDST(design);
    case 'PES':
      return writePES(design);
    case 'PEC':
      return writePEC(design);
    case 'JEF':
      return writeJEF(design);
    case 'EXP':
      return writeEXP(design);
    case 'VP3':
      return writeVP3(design);
    case 'SVG':
      return writeSVG(design);
  }
}

export function getMimeType(format: ExportFormat): string {
  return format === 'SVG' ? 'image/svg+xml' : 'application/octet-stream';
}

export function sanitizeBaseName(name: string): string {
  const cleaned = name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_\- ]+/g, '_').trim();
  return cleaned || 'embroidery_design';
}

export function triggerDownload(bytes: Uint8Array, fileName: string, mimeType = 'application/octet-stream') {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadBatchZip(
  entries: Array<{ design: EmbroideryDesign; formats: ExportFormat[] }>,
  zipName = 'FilAtelier_converted.zip'
): Promise<void> {
  const zip = new JSZip();
  for (const entry of entries) {
    const base = sanitizeBaseName(entry.design.name);
    for (const fmt of entry.formats) {
      const data = exportEmbroideryFormat(entry.design, fmt);
      zip.file(`${base}.${fmt.toLowerCase()}`, data);
    }
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
