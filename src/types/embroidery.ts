export type Locale = 'en' | 'fr' | 'ar';

export type EmbroideryFormat = 'PES' | 'DST' | 'JEF' | 'EXP' | 'VP3' | 'PEC' | 'XXX' | 'SVG';

export type ExportFormat = 'PES' | 'DST' | 'JEF' | 'EXP' | 'VP3' | 'PEC' | 'SVG';

export const EXPORT_FORMATS: ExportFormat[] = ['PES', 'DST', 'JEF', 'EXP', 'VP3', 'PEC', 'SVG'];

export const SUPPORTED_INPUT_EXTENSIONS = ['pes', 'dst', 'jef', 'exp', 'vp3', 'pec', 'xxx'];

export enum StitchCommand {
  NORMAL = 0,
  JUMP = 1,
  TRIM = 2,
  COLOR_CHANGE = 3,
  END = 4,
}

export interface StitchPoint {
  /** Coordinate in 0.1 mm units (10 units = 1 mm) */
  x: number;
  /** Coordinate in 0.1 mm units (10 units = 1 mm), Y-down screen or converted cleanly */
  y: number;
  cmd: StitchCommand;
  colorIndex: number;
}

export interface ThreadColor {
  hex: string;
  name: string;
  brand: string;
  code: string;
}

export interface DesignBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  widthUnits: number;
  heightUnits: number;
  widthMm: number;
  heightMm: number;
}

export interface EmbroideryDesign {
  id: string;
  name: string;
  sourceFormat: EmbroideryFormat;
  stitches: StitchPoint[];
  colors: ThreadColor[];
  bounds: DesignBounds;
  stitchCount: number;
  jumpCount: number;
  trimCount: number;
  colorChangeCount: number;
}

export interface TransformState {
  rotationDeg: number;
  mirrorX: boolean;
  mirrorY: boolean;
  scaleX: number;
  scaleY: number;
  aspectLocked: boolean;
  centerOrigin: boolean;
  /** Stitch density multiplier: 1 = original (100%), <1 = wider spacing, >1 = tighter spacing */
  density: number;
}

export interface HoopSize {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
  machines: string;
}

export const STANDARD_HOOPS: HoopSize[] = [
  { id: '100x100', label: '100 × 100 mm', widthMm: 100, heightMm: 100, machines: 'Brother / BabyLock' },
  { id: '130x180', label: '130 × 180 mm', widthMm: 130, heightMm: 180, machines: 'Brother / Janome' },
  { id: '160x260', label: '160 × 260 mm', widthMm: 160, heightMm: 260, machines: 'Brother / Pfaff' },
  { id: '200x300', label: '200 × 300 mm', widthMm: 200, heightMm: 300, machines: 'Tajima / Commercial' },
];

export interface BatchQueueItem {
  id: string;
  fileName: string;
  fileSize: number;
  originalDesign: EmbroideryDesign;
  currentDesign: EmbroideryDesign;
  transforms: TransformState;
  colorOverrides: ThreadColor[];
  targetFormats: ExportFormat[];
  status: 'ready' | 'converting' | 'done' | 'error';
  errorMessage?: string;
}

export type CatalogCategory = 'all' | 'botanical' | 'geometric' | 'monogram' | 'emblems' | 'borders';

export interface LocalizedText {
  en: string;
  fr: string;
  ar: string;
}

export interface CatalogItem {
  id: string;
  slug: string;
  category: Exclude<CatalogCategory, 'all'>;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  price: number;
  imageUrl?: string;
  compatibleHoops: string[];
  recommendedFormats: ExportFormat[];
  generatorKey:
    | 'olive_crest'
    | 'moroccan_star'
    | 'laurel_wreath'
    | 'swallow_emblem'
    | 'compass_rose'
    | 'botanical_sprig'
    | 'art_deco_arch'
    | 'atelier_knot'
    | 'floral_corner';
  isFeatured: boolean;
  sourceUrl?: string;
  isImported?: boolean;
  shopName?: string;
}

export interface CartItem {
  catalogId: string;
  format: ExportFormat;
  addedAt: number;
}

export interface OrderReceipt {
  orderNumber: string;
  createdAt: number;
  email: string;
  items: CartItem[];
  total: number;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  fileName: string;
  sourceFormat: EmbroideryFormat;
  targetFormat: ExportFormat;
  widthMm: number;
  heightMm: number;
  stitchCount: number;
  colorCount: number;
  transformsSummary: string;
  /** Stored compactly when generated from catalog or small enough for instant local re-download */
  catalogGeneratorKey?: CatalogItem['generatorKey'];
  /** Compact base64-encoded DST payload for instant re-open / re-download of uploaded files */
  dstPayloadBase64?: string;
  /** Saved palette so re-opening preserves custom colors */
  savedColors?: ThreadColor[];
}

export type EtsyListingStatus = 'draft' | 'ready' | 'listed';

export type ColorThemeId = 'classic' | 'terracotta' | 'ocean' | 'sage' | 'midnight' | 'rose';

export interface SavedEtsyListing {
  id: string;
  createdAt: number;
  updatedAt: number;
  status: EtsyListingStatus;
  originalTitle: string;
  originalSourceUrl?: string;
  originalShopName?: string;
  originalPrice: number;
  imageUrl?: string;
  /** Ready-to-publish rewritten Etsy listing fields */
  title: string;
  tags: string[];
  description: string;
  price: number;
  category: Exclude<CatalogCategory, 'all'>;
  compatibleHoops: string[];
  formats: ExportFormat[];
  generatorKey: CatalogItem['generatorKey'];
  redesignBrief?: string;
  colorTheme: ColorThemeId;
  /** Optional real embroidery file metadata attached from user upload or Google Drive */
  attachedFileName?: string;
  attachedStitchCount?: number;
  attachedWidthMm?: number;
  attachedHeightMm?: number;
  /** Compact DST base64 copy persisted when small enough for localStorage */
  attachedDstBase64?: string;
  /** Original Drive file ID when imported from the shared Google Drive library */
  driveFileId?: string;
  /** Real extracted preview photo (kept in memory/data URL when small) */
  realPreviewDataUrl?: string;
}

export type ActiveView = 'home' | 'converter' | 'import' | 'library' | 'history' | 'formats';
