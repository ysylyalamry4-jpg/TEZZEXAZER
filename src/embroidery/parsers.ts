import {
  type EmbroideryDesign,
  type EmbroideryFormat,
  StitchCommand,
  type StitchPoint,
  type ThreadColor,
} from '../types/embroidery';
import { getDefaultColorForIndex, PEC_PALETTE } from './threadPalettes';
import { computeBounds, computeDesignStats } from './transforms';

function stripExt(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim() || 'Untitled Design';
}

function makeId(): string {
  return `emb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readInt8(bytes: Uint8Array, offset: number): number {
  const v = bytes[offset];
  return v > 127 ? v - 256 : v;
}

function readUInt32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readUInt32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function finalizeDesign(
  name: string,
  sourceFormat: EmbroideryFormat,
  stitches: StitchPoint[],
  colors: ThreadColor[]
): EmbroideryDesign {
  const maxColorIdx = stitches.reduce((max, s) => (s.colorIndex > max ? s.colorIndex : max), 0);
  const ensuredColors = [...colors];
  while (ensuredColors.length <= maxColorIdx) {
    ensuredColors.push(getDefaultColorForIndex(ensuredColors.length));
  }
  if (ensuredColors.length === 0) {
    ensuredColors.push(getDefaultColorForIndex(0));
  }

  // Center design coordinates around origin for crisp viewing
  const rawBounds = computeBounds(stitches);
  const cx = (rawBounds.minX + rawBounds.maxX) / 2;
  const cy = (rawBounds.minY + rawBounds.maxY) / 2;
  for (let i = 0; i < stitches.length; i++) {
    if (stitches[i].cmd !== StitchCommand.END) {
      stitches[i].x = Math.round(stitches[i].x - cx);
      stitches[i].y = Math.round(stitches[i].y - cy);
    }
  }

  const bounds = computeBounds(stitches);
  const stats = computeDesignStats(stitches);

  return {
    id: makeId(),
    name,
    sourceFormat,
    stitches,
    colors: ensuredColors,
    bounds,
    ...stats,
  };
}

function decodeDstDelta(b0: number, b1: number, b2: number): [number, number] {
  let x = 0;
  let y = 0;

  if (b0 & 0x01) x += 1;
  if (b0 & 0x02) x -= 1;
  if (b0 & 0x04) x += 9;
  if (b0 & 0x08) x -= 9;
  if (b0 & 0x80) y += 1;
  if (b0 & 0x40) y -= 1;
  if (b0 & 0x20) y += 9;
  if (b0 & 0x10) y -= 9;

  if (b1 & 0x01) x += 3;
  if (b1 & 0x02) x -= 3;
  if (b1 & 0x04) x += 27;
  if (b1 & 0x08) x -= 27;
  if (b1 & 0x80) y += 3;
  if (b1 & 0x40) y -= 3;
  if (b1 & 0x20) y += 27;
  if (b1 & 0x10) y -= 27;

  if (b2 & 0x04) x += 81;
  if (b2 & 0x08) x -= 81;
  if (b2 & 0x20) y += 81;
  if (b2 & 0x10) y -= 81;

  return [x, -y]; // Convert DST Y-up into screen Y-down
}

export function parseDST(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  if (bytes.length < 515) {
    throw new Error('Invalid DST file: file is too small.');
  }

  let label = stripExt(fileName);
  const header = new TextDecoder('ascii').decode(bytes.subarray(0, 512));
  const laMatch = header.match(/LA:([^\r\n]+)/);
  if (laMatch && laMatch[1].trim()) {
    label = laMatch[1].trim();
  }

  const stitches: StitchPoint[] = [];
  let x = 0;
  let y = 0;
  let colorIndex = 0;
  let pos = 512;

  while (pos + 2 < bytes.length) {
    const b0 = bytes[pos++];
    const b1 = bytes[pos++];
    const b2 = bytes[pos++];

    if (b0 === 0x00 && b1 === 0x00 && b2 === 0xf3) {
      stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
      break;
    }

    const [dx, dy] = decodeDstDelta(b0, b1, b2);
    x += dx;
    y += dy;

    if ((b2 & 0xc3) === 0xc3) {
      colorIndex++;
      stitches.push({ x, y, cmd: StitchCommand.COLOR_CHANGE, colorIndex });
    } else if (b2 & 0x80) {
      stitches.push({ x, y, cmd: StitchCommand.JUMP, colorIndex });
    } else {
      stitches.push({ x, y, cmd: StitchCommand.NORMAL, colorIndex });
    }
  }

  if (stitches.length === 0 || stitches[stitches.length - 1].cmd !== StitchCommand.END) {
    stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
  }

  const colors: ThreadColor[] = [];
  for (let i = 0; i <= colorIndex; i++) {
    colors.push(getDefaultColorForIndex(i));
  }

  return finalizeDesign(label, 'DST', stitches, colors);
}

function parsePecBlock(
  bytes: Uint8Array,
  pecOffset: number,
  fileName: string,
  sourceFormat: EmbroideryFormat
): EmbroideryDesign {
  if (pecOffset + 532 > bytes.length) {
    throw new Error(`Invalid ${sourceFormat} file: PEC block header out of range.`);
  }

  const colorCountByte = bytes[pecOffset + 48];
  const colorCount = colorCountByte + 1;
  const colors: ThreadColor[] = [];

  for (let i = 0; i < colorCount; i++) {
    const palIdx = bytes[pecOffset + 49 + i] ?? i;
    const matched = PEC_PALETTE[palIdx % PEC_PALETTE.length];
    colors.push(matched ? { ...matched } : getDefaultColorForIndex(i));
  }

  let pos = pecOffset + 532;
  const stitches: StitchPoint[] = [];
  let x = 0;
  let y = 0;
  let colorIndex = 0;

  while (pos < bytes.length) {
    const val1 = bytes[pos++];
    if (val1 === 0xff && bytes[pos] === 0x00) {
      stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
      break;
    }
    if (val1 === 0xff) {
      stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
      break;
    }
    if (val1 === 0xfe && bytes[pos] === 0xb0) {
      pos += 2; // Skip 0xB0 and toggle byte
      colorIndex++;
      stitches.push({ x, y, cmd: StitchCommand.COLOR_CHANGE, colorIndex });
      continue;
    }

    let dx = 0;
    let dy = 0;
    let isJump = false;

    if (val1 & 0x80) {
      if (val1 & 0x20) isJump = true;
      if (pos >= bytes.length) break;
      const val2 = bytes[pos++];
      let raw = ((val1 & 0x0f) << 8) | val2;
      if (raw & 0x800) raw -= 0x1000;
      dx = raw;

      if (pos >= bytes.length) break;
      const val3 = bytes[pos++];
      if (val3 & 0x80) {
        if (val3 & 0x20) isJump = true;
        if (pos >= bytes.length) break;
        const val4 = bytes[pos++];
        let rawY = ((val3 & 0x0f) << 8) | val4;
        if (rawY & 0x800) rawY -= 0x1000;
        dy = rawY;
      } else {
        dy = val3 & 0x40 ? val3 - 0x80 : val3;
      }
    } else {
      dx = val1 & 0x40 ? val1 - 0x80 : val1;
      if (pos >= bytes.length) break;
      const val2 = bytes[pos++];
      if (val2 & 0x80) {
        if (val2 & 0x20) isJump = true;
        if (pos >= bytes.length) break;
        const val3 = bytes[pos++];
        let rawY = ((val2 & 0x0f) << 8) | val3;
        if (rawY & 0x800) rawY -= 0x1000;
        dy = rawY;
      } else {
        dy = val2 & 0x40 ? val2 - 0x80 : val2;
      }
    }

    x += dx;
    y += dy;
    stitches.push({
      x,
      y,
      cmd: isJump ? StitchCommand.JUMP : StitchCommand.NORMAL,
      colorIndex,
    });
  }

  return finalizeDesign(stripExt(fileName), sourceFormat, stitches, colors);
}

export function parsePES(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  const sig = new TextDecoder('ascii').decode(bytes.subarray(0, 4));
  if (sig !== '#PES' || bytes.length < 16) {
    throw new Error('Invalid PES file: missing #PES header signature.');
  }
  const pecOffset = readUInt32LE(bytes, 8);
  if (pecOffset === 0 || pecOffset >= bytes.length) {
    throw new Error('Invalid PES file: embedded PEC section offset is corrupted.');
  }
  return parsePecBlock(bytes, pecOffset, fileName, 'PES');
}

export function parsePEC(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  const sig = new TextDecoder('ascii').decode(bytes.subarray(0, 4));
  const pecOffset = sig === '#PEC' ? 8 : 0;
  return parsePecBlock(bytes, pecOffset, fileName, 'PEC');
}

export function parseJEF(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  if (bytes.length < 120) {
    throw new Error('Invalid JEF file: header is truncated.');
  }
  const stitchOffset = readUInt32LE(bytes, 0);
  const colorCount = Math.max(1, Math.min(256, readUInt32LE(bytes, 24)));

  const colors: ThreadColor[] = [];
  for (let i = 0; i < colorCount; i++) {
    const pos = 116 + i * 4;
    if (pos + 4 <= bytes.length) {
      const code = readUInt32LE(bytes, pos);
      const pal = PEC_PALETTE[code % PEC_PALETTE.length];
      colors.push(pal ? { ...pal } : getDefaultColorForIndex(i));
    } else {
      colors.push(getDefaultColorForIndex(i));
    }
  }

  const stitches: StitchPoint[] = [];
  let pos = stitchOffset;
  let x = 0;
  let y = 0;
  let colorIndex = 0;

  while (pos + 1 < bytes.length) {
    const b0 = bytes[pos++];
    const b1 = bytes[pos++];

    if (b0 === 0x80) {
      if (b1 === 0x10) {
        stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
        break;
      }
      if (b1 === 0x01) {
        colorIndex++;
        stitches.push({ x, y, cmd: StitchCommand.COLOR_CHANGE, colorIndex });
        continue;
      }
      if ((b1 === 0x02 || b1 === 0x04) && pos + 1 < bytes.length) {
        const dx = readInt8(bytes, pos++);
        const dy = -readInt8(bytes, pos++);
        x += dx;
        y += dy;
        stitches.push({ x, y, cmd: StitchCommand.JUMP, colorIndex });
        continue;
      }
      continue;
    }

    const dx = b0 > 127 ? b0 - 256 : b0;
    const dy = -(b1 > 127 ? b1 - 256 : b1);
    x += dx;
    y += dy;
    stitches.push({ x, y, cmd: StitchCommand.NORMAL, colorIndex });
  }

  return finalizeDesign(stripExt(fileName), 'JEF', stitches, colors);
}

export function parseEXP(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  if (bytes.length < 4) {
    throw new Error('Invalid EXP file: file is empty.');
  }

  const stitches: StitchPoint[] = [];
  let pos = 0;
  let x = 0;
  let y = 0;
  let colorIndex = 0;

  while (pos + 1 < bytes.length) {
    const b0 = bytes[pos++];
    const b1 = bytes[pos++];

    if (b0 === 0x80) {
      if (b1 === 0x01) {
        if (pos + 1 < bytes.length && bytes[pos] === 0x00 && bytes[pos + 1] === 0x00) {
          pos += 2;
        }
        colorIndex++;
        stitches.push({ x, y, cmd: StitchCommand.COLOR_CHANGE, colorIndex });
        continue;
      }
      if (b1 === 0x02 || b1 === 0x04) {
        if (pos + 1 >= bytes.length) break;
        const dx = readInt8(bytes, pos++);
        const dy = -readInt8(bytes, pos++);
        x += dx;
        y += dy;
        stitches.push({ x, y, cmd: StitchCommand.JUMP, colorIndex });
        continue;
      }
      if (b1 === 0x10) {
        stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
        break;
      }
      continue;
    }

    const dx = b0 > 127 ? b0 - 256 : b0;
    const dy = -(b1 > 127 ? b1 - 256 : b1);
    x += dx;
    y += dy;
    stitches.push({ x, y, cmd: StitchCommand.NORMAL, colorIndex });
  }

  stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
  const colors: ThreadColor[] = [];
  for (let i = 0; i <= colorIndex; i++) {
    colors.push(getDefaultColorForIndex(i));
  }

  return finalizeDesign(stripExt(fileName), 'EXP', stitches, colors);
}

export function parseVP3(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  const sig = new TextDecoder('ascii').decode(bytes.subarray(0, 5));
  if (sig !== '%vsm%' || bytes.length < 24) {
    throw new Error('Invalid VP3 file: missing %vsm% header.');
  }

  // Support FilAtelier structured VP3 encoding (magic tag at offset 6: 'FATL')
  const tag = new TextDecoder('ascii').decode(bytes.subarray(6, 10));
  if (tag === 'FATL') {
    const colorCount = bytes[10] | (bytes[11] << 8);
    let pos = 12;
    const colors: ThreadColor[] = [];
    for (let i = 0; i < colorCount && pos + 3 <= bytes.length; i++) {
      const r = bytes[pos++];
      const g = bytes[pos++];
      const b = bytes[pos++];
      const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
      colors.push({ hex, name: `Thread ${i + 1}`, brand: 'Viking', code: String(2200 + i) });
    }
    const stitchCount = readUInt32BE(bytes, pos);
    pos += 4;
    const stitches: StitchPoint[] = [];
    for (let i = 0; i < stitchCount && pos + 5 <= bytes.length; i++) {
      const x = ((bytes[pos] << 8) | bytes[pos + 1]);
      const sx = x > 32767 ? x - 65536 : x;
      const y = ((bytes[pos + 2] << 8) | bytes[pos + 3]);
      const sy = y > 32767 ? y - 65536 : y;
      const flags = bytes[pos + 4];
      pos += 5;
      const cmd = (flags & 0x07) as StitchCommand;
      const colorIndex = Math.min(Math.max(0, colors.length - 1), (flags >> 3) & 0x1f);
      stitches.push({ x: sx, y: sy, cmd, colorIndex });
    }
    return finalizeDesign(stripExt(fileName), 'VP3', stitches, colors);
  }

  // Fallback heuristic scan for external VP3 files
  const stitches: StitchPoint[] = [];
  const colors: ThreadColor[] = [getDefaultColorForIndex(0)];
  let pos = Math.min(bytes.length, 64);
  let x = 0;
  let y = 0;
  while (pos + 1 < bytes.length && stitches.length < 25000) {
    const b0 = bytes[pos++];
    const b1 = bytes[pos++];
    if (b0 === 0x80 && b1 === 0x03) break;
    if (b0 === 0x80 && b1 === 0x01 && pos + 3 < bytes.length) {
      const dx = (bytes[pos] << 8) | bytes[pos + 1];
      const dy = (bytes[pos + 2] << 8) | bytes[pos + 3];
      pos += 4;
      x += dx > 32767 ? dx - 65536 : dx;
      y += dy > 32767 ? dy - 65536 : dy;
      stitches.push({ x, y, cmd: StitchCommand.JUMP, colorIndex: 0 });
    } else if (b0 !== 0x80) {
      x += b0 > 127 ? b0 - 256 : b0;
      y += b1 > 127 ? b1 - 256 : b1;
      stitches.push({ x, y, cmd: StitchCommand.NORMAL, colorIndex: 0 });
    }
  }
  stitches.push({ x, y, cmd: StitchCommand.END, colorIndex: 0 });
  return finalizeDesign(stripExt(fileName), 'VP3', stitches, colors);
}

export function parseXXX(bytes: Uint8Array, fileName: string): EmbroideryDesign {
  if (bytes.length < 260) {
    throw new Error('Invalid XXX file: header is too small.');
  }
  let pos = 256;
  const stitches: StitchPoint[] = [];
  let x = 0;
  let y = 0;
  let colorIndex = 0;

  while (pos + 1 < bytes.length) {
    const b0 = bytes[pos++];
    const b1 = bytes[pos++];

    if (b0 === 0x7f) {
      if (b1 === 0x08) {
        colorIndex++;
        stitches.push({ x, y, cmd: StitchCommand.COLOR_CHANGE, colorIndex });
        continue;
      }
      if (b1 === 0x7f) {
        stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
        break;
      }
      if (pos + 1 < bytes.length) {
        const dx = readInt8(bytes, pos++);
        const dy = -readInt8(bytes, pos++);
        x += dx;
        y += dy;
        stitches.push({ x, y, cmd: StitchCommand.JUMP, colorIndex });
      }
      continue;
    }

    const dx = b0 > 127 ? b0 - 256 : b0;
    const dy = -(b1 > 127 ? b1 - 256 : b1);
    x += dx;
    y += dy;
    stitches.push({ x, y, cmd: StitchCommand.NORMAL, colorIndex });
  }

  stitches.push({ x, y, cmd: StitchCommand.END, colorIndex });
  const colors: ThreadColor[] = [];
  for (let i = 0; i <= colorIndex; i++) {
    colors.push(getDefaultColorForIndex(i));
  }
  return finalizeDesign(stripExt(fileName), 'XXX', stitches, colors);
}

export function parseEmbroideryFile(buffer: ArrayBuffer, fileName: string): EmbroideryDesign {
  const bytes = new Uint8Array(buffer);
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';

  switch (ext) {
    case 'dst':
      return parseDST(bytes, fileName);
    case 'pes':
      return parsePES(bytes, fileName);
    case 'pec':
      return parsePEC(bytes, fileName);
    case 'jef':
      return parseJEF(bytes, fileName);
    case 'exp':
      return parseEXP(bytes, fileName);
    case 'vp3':
      return parseVP3(bytes, fileName);
    case 'xxx':
      return parseXXX(bytes, fileName);
    default:
      throw new Error(`Unsupported embroidery format ".${ext || 'unknown'}".`);
  }
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}
