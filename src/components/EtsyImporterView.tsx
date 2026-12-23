import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  ExternalLink,
  HardDrive,
  Languages,
  Link2,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { parseEtsyHtmlSource } from '../embroidery/etsyHtmlParser';
import type { Translations } from '../i18n/translations';
import type {
  CatalogCategory,
  CatalogItem,
  EmbroideryDesign,
  ExportFormat,
  Locale,
  SavedEtsyListing,
} from '../types/embroidery';
import { DriveBrowserView } from './DriveBrowserView';
import { StitchCanvas } from './StitchCanvas';

interface EtsyImporterViewProps {
  t: Translations;
  locale: Locale;
  catalogDesigns: Record<string, EmbroideryDesign>;
  importedItems: CatalogItem[];
  savedLibraryCount: number;
  onSaveToLibrary: (items: SavedEtsyListing[]) => void;
  existingDriveIds?: Set<string>;
  onAddDriveListing: (listing: SavedEtsyListing, realDesign: EmbroideryDesign | null) => void;
  onAddDriveListingsBatch?: (entries: Array<{ listing: SavedEtsyListing; realDesign: EmbroideryDesign | null }>) => void;
  onOpenDriveDesign: (design: EmbroideryDesign, fileName: string) => void;
  initialMode?: 'html' | 'drive' | 'url' | 'csv';
  onViewLibrary: () => void;
  onPublishItems: (items: CatalogItem[]) => void;
  onRemoveImported: (id: string) => void;
  onClearAllImported: () => void;
  onViewStorefront: () => void;
  onToast: (message: string) => void;
}

interface StagingItem {
  tempId: string;
  selected: boolean;
  title: { en: string; fr: string; ar: string };
  subtitle: { en: string; fr: string; ar: string };
  description: { en: string; fr: string; ar: string };
  price: number;
  category: Exclude<CatalogCategory, 'all'>;
  compatibleHoops: string[];
  recommendedFormats: ExportFormat[];
  generatorKey: CatalogItem['generatorKey'];
  imageUrl?: string;
  sourceUrl?: string;
  shopName?: string;
  rawTags?: string;
}

const CATEGORY_OPTIONS: Array<Exclude<CatalogCategory, 'all'>> = [
  'botanical',
  'geometric',
  'monogram',
  'emblems',
  'borders',
];

const GENERATOR_OPTIONS: Array<{ key: CatalogItem['generatorKey']; label: string }> = [
  { key: 'olive_crest', label: 'Olive Crest' },
  { key: 'moroccan_star', label: 'Zellige Star' },
  { key: 'laurel_wreath', label: 'Laurel Wreath' },
  { key: 'swallow_emblem', label: 'Flying Swallow' },
  { key: 'compass_rose', label: 'Compass Rose' },
  { key: 'botanical_sprig', label: 'Eucalyptus Sprig' },
  { key: 'art_deco_arch', label: 'Art Deco Arch' },
  { key: 'atelier_knot', label: 'Atelier Knot' },
  { key: 'floral_corner', label: 'Floral Corner' },
];

/** Minimal RFC-4180 CSV parser handling quotes, escaped quotes, and embedded newlines */
function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function guessCategoryAndGenerator(text: string): {
  category: Exclude<CatalogCategory, 'all'>;
  generatorKey: CatalogItem['generatorKey'];
} {
  const lower = text.toLowerCase();
  if (lower.includes('compass') || lower.includes('rose')) {
    return { category: 'geometric', generatorKey: 'compass_rose' };
  }
  if (lower.includes('star') || lower.includes('zellige') || lower.includes('mandala') || lower.includes('geometric')) {
    return { category: 'geometric', generatorKey: 'moroccan_star' };
  }
  if (lower.includes('wreath') || lower.includes('monogram') || lower.includes('initial') || lower.includes('laurel')) {
    return { category: 'monogram', generatorKey: 'laurel_wreath' };
  }
  if (lower.includes('bird') || lower.includes('swallow') || lower.includes('emblem') || lower.includes('logo')) {
    return { category: 'emblems', generatorKey: 'swallow_emblem' };
  }
  if (lower.includes('corner') || lower.includes('border') || lower.includes('frame') || lower.includes('table')) {
    return { category: 'borders', generatorKey: 'floral_corner' };
  }
  if (lower.includes('arch') || lower.includes('deco') || lower.includes('sun')) {
    return { category: 'borders', generatorKey: 'art_deco_arch' };
  }
  if (lower.includes('knot') || lower.includes('celtic')) {
    return { category: 'emblems', generatorKey: 'atelier_knot' };
  }
  if (lower.includes('eucalyptus') || lower.includes('sprig') || lower.includes('leaf') || lower.includes('stem')) {
    return { category: 'botanical', generatorKey: 'botanical_sprig' };
  }
  return { category: 'botanical', generatorKey: 'olive_crest' };
}

function isSafeHttpsImage(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function EtsyImporterView({
  t,
  locale,
  catalogDesigns,
  importedItems,
  savedLibraryCount,
  onSaveToLibrary,
  existingDriveIds,
  onAddDriveListing,
  onAddDriveListingsBatch,
  onOpenDriveDesign,
  initialMode = 'html',
  onViewLibrary,
  onPublishItems,
  onRemoveImported,
  onClearAllImported,
  onViewStorefront,
  onToast,
}: EtsyImporterViewProps) {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const htmlInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'html' | 'drive' | 'url' | 'csv'>(initialMode);
  const [etsyUrl, setEtsyUrl] = useState('');
  const [htmlSource, setHtmlSource] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLocalizing, setIsLocalizing] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewriteProgress, setRewriteProgress] = useState<{ done: number; total: number } | null>(null);
  const [brandName, setBrandName] = useState('');
  const [priceMarkupPct, setPriceMarkupPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noteMsg, setNoteMsg] = useState<string | null>(null);
  const [sources, setSources] = useState<Array<{ url: string; title?: string }>>([]);
  const [staging, setStaging] = useState<StagingItem[]>([]);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);

  const runHtmlExtraction = (rawHtml: string) => {
    setErrorMsg(null);
    setNoteMsg(null);
    setSources([]);

    if (!rawHtml.trim()) {
      setErrorMsg(t.importer.htmlNoItems);
      return;
    }

    const result = parseEtsyHtmlSource(rawHtml);
    if (result.items.length === 0) {
      setErrorMsg(t.importer.htmlNoItems);
      return;
    }

    const mapped: StagingItem[] = result.items.map((it, idx) => {
      const shortSub = it.description.slice(0, 100);
      return {
        tempId: `stg_html_${Date.now()}_${idx}`,
        selected: true,
        title: { en: it.title, fr: it.title, ar: it.title },
        subtitle: { en: shortSub, fr: shortSub, ar: shortSub },
        description: { en: it.description, fr: it.description, ar: it.description },
        price: it.price,
        category: it.category,
        compatibleHoops: it.compatibleHoops,
        recommendedFormats: it.recommendedFormats,
        generatorKey: it.generatorKey,
        imageUrl: it.imageUrl,
        sourceUrl: it.sourceUrl,
        shopName: it.shopName || result.shopName,
      };
    });

    setStaging((prev) => {
      const existingKeys = new Set(
        prev.map((p) => (p.sourceUrl || p.title.en.toLowerCase()).trim())
      );
      const fresh = mapped.filter(
        (m) => !existingKeys.has((m.sourceUrl || m.title.en.toLowerCase()).trim())
      );
      return [...prev, ...fresh];
    });
    setNoteMsg(
      `${t.importer.htmlExtractedBanner} (${mapped.length}${
        result.shopName ? ` · ${result.shopName}` : ''
      })`
    );
  };

  const handleHtmlFile = async (file: File) => {
    try {
      const text = await file.text();
      setHtmlSource(text);
      runHtmlExtraction(text);
    } catch {
      setErrorMsg(t.importer.htmlNoItems);
    }
  };

  const handleFetchFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoteMsg(null);
    setSources([]);

    const trimmed = etsyUrl.trim();
    if (!trimmed) {
      setErrorMsg('Please paste an Etsy shop or listing URL.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/etsy/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(typeof data?.error === 'string' ? data.error : 'Import failed.');
        return;
      }

      const incoming = Array.isArray(data?.items) ? data.items : [];
      if (Array.isArray(data?.sources)) {
        setSources(data.sources);
      }

      if (incoming.length === 0) {
        setNoteMsg(data?.note ? `${t.importer.noItemsFound} (${data.note})` : t.importer.noItemsFound);
        return;
      }

      const mapped: StagingItem[] = incoming.map((it: Record<string, unknown>, idx: number) => ({
        tempId: `stg_url_${Date.now()}_${idx}`,
        selected: true,
        title: (it.title as StagingItem['title']) ?? { en: 'Imported Design', fr: 'Motif importé', ar: 'تصميم مستورد' },
        subtitle: (it.subtitle as StagingItem['subtitle']) ?? { en: '', fr: '', ar: '' },
        description: (it.description as StagingItem['description']) ?? { en: '', fr: '', ar: '' },
        price: typeof it.price === 'number' ? it.price : 6.5,
        category: CATEGORY_OPTIONS.includes(it.category as Exclude<CatalogCategory, 'all'>)
          ? (it.category as Exclude<CatalogCategory, 'all'>)
          : 'botanical',
        compatibleHoops: Array.isArray(it.compatibleHoops)
          ? (it.compatibleHoops as string[])
          : ['100×100 mm', '130×180 mm'],
        recommendedFormats: Array.isArray(it.recommendedFormats)
          ? (it.recommendedFormats as ExportFormat[])
          : ['PES', 'DST', 'JEF', 'EXP', 'VP3'],
        generatorKey: GENERATOR_OPTIONS.some((g) => g.key === it.generatorKey)
          ? (it.generatorKey as CatalogItem['generatorKey'])
          : 'olive_crest',
        imageUrl: typeof it.imageUrl === 'string' && isSafeHttpsImage(it.imageUrl) ? it.imageUrl : undefined,
        sourceUrl: typeof it.sourceUrl === 'string' ? it.sourceUrl : undefined,
        shopName: typeof data?.shopName === 'string' ? data.shopName : undefined,
      }));

      setStaging(mapped);
    } catch {
      setErrorMsg('Network error while connecting to importer service.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCsvFile = async (file: File) => {
    setErrorMsg(null);
    setNoteMsg(null);
    setSources([]);

    try {
      const text = await file.text();
      const rows = parseCsv(text);
      if (rows.length < 2) {
        setErrorMsg('This CSV file appears to be empty.');
        return;
      }

      const headers = rows[0].map((h) => h.trim().toLowerCase());
      const findCol = (names: string[]) => headers.findIndex((h) => names.includes(h));

      const titleIdx = findCol(['title', 'name', 'listing_title']);
      const descIdx = findCol(['description', 'desc', 'summary']);
      const priceIdx = findCol(['price', 'amount']);
      const tagsIdx = findCol(['tags', 'materials', 'keywords']);
      const imgIdx = findCol(['image1', 'image_1', 'image', 'image_url']);
      const urlIdx = findCol(['url', 'listing_url', 'link']);

      if (titleIdx === -1) {
        setErrorMsg('Could not find a TITLE column. Please upload an EtsyListingsDownload.csv file.');
        return;
      }

      const mapped: StagingItem[] = [];
      for (let i = 1; i < rows.length && mapped.length < 40; i++) {
        const r = rows[i];
        const rawTitle = (r[titleIdx] ?? '').trim();
        if (!rawTitle) continue;
        const cleanTitle = rawTitle.slice(0, 110);
        const rawDesc = descIdx >= 0 ? (r[descIdx] ?? '').trim().replace(/\s+/g, ' ') : '';
        const rawTags = tagsIdx >= 0 ? (r[tagsIdx] ?? '').trim() : '';
        const rawPrice = priceIdx >= 0 ? parseFloat((r[priceIdx] ?? '').replace(/[^0-9.]/g, '')) : 6.5;
        const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? Number(rawPrice.toFixed(2)) : 6.5;
        const rawImg = imgIdx >= 0 ? (r[imgIdx] ?? '').trim() : '';
        const rawUrl = urlIdx >= 0 ? (r[urlIdx] ?? '').trim() : '';

        let safeSource: string | undefined;
        if (rawUrl) {
          try {
            const u = new URL(rawUrl);
            if (u.protocol === 'https:' && u.hostname.toLowerCase().endsWith('etsy.com')) {
              safeSource = u.toString();
            }
          } catch {
            safeSource = undefined;
          }
        }

        const { category, generatorKey } = guessCategoryAndGenerator(`${cleanTitle} ${rawTags} ${rawDesc}`);
        const shortSub = rawDesc ? rawDesc.slice(0, 95) : 'Imported from Etsy CSV catalog';

        mapped.push({
          tempId: `stg_csv_${Date.now()}_${i}`,
          selected: true,
          title: { en: cleanTitle, fr: cleanTitle, ar: cleanTitle },
          subtitle: { en: shortSub, fr: shortSub, ar: shortSub },
          description: {
            en: rawDesc.slice(0, 380) || shortSub,
            fr: rawDesc.slice(0, 380) || shortSub,
            ar: rawDesc.slice(0, 380) || shortSub,
          },
          price,
          category,
          compatibleHoops: ['100×100 mm', '130×180 mm'],
          recommendedFormats: ['PES', 'DST', 'JEF', 'EXP', 'VP3'],
          generatorKey,
          imageUrl: isSafeHttpsImage(rawImg) ? rawImg : undefined,
          sourceUrl: safeSource,
          shopName: file.name.replace(/\.csv$/i, ''),
          rawTags,
        });
      }

      if (mapped.length === 0) {
        setErrorMsg('No valid product rows found in that CSV.');
        return;
      }

      setStaging(mapped);
    } catch {
      setErrorMsg('Could not read the CSV file. Make sure it is a valid UTF-8 CSV export.');
    }
  };

  const handleAutoTranslate = async () => {
    if (staging.length === 0) return;
    setIsLocalizing(true);
    setErrorMsg(null);
    try {
      const payload = staging.slice(0, 40).map((it) => ({
        title: it.title.en,
        description: it.description.en,
        tags: it.rawTags ?? '',
      }));
      const res = await fetch('/api/etsy/localize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(typeof data?.error === 'string' ? data.error : 'Translation failed.');
        return;
      }
      const results = Array.isArray(data?.results) ? data.results : [];
      setStaging((prev) =>
        prev.map((item, idx) => {
          const match = results.find((r: Record<string, unknown>) => r.idx === idx) as
            | Record<string, string>
            | undefined;
          if (!match) return item;
          return {
            ...item,
            title: {
              en: match.titleEn || item.title.en,
              fr: match.titleFr || item.title.fr,
              ar: match.titleAr || item.title.ar,
            },
            subtitle: {
              en: match.subtitleEn || item.subtitle.en,
              fr: match.subtitleFr || item.subtitle.fr,
              ar: match.subtitleAr || item.subtitle.ar,
            },
            category: CATEGORY_OPTIONS.includes(match.category as Exclude<CatalogCategory, 'all'>)
              ? (match.category as Exclude<CatalogCategory, 'all'>)
              : item.category,
            generatorKey: GENERATOR_OPTIONS.some((g) => g.key === match.generatorKey)
              ? (match.generatorKey as CatalogItem['generatorKey'])
              : item.generatorKey,
          };
        })
      );
      onToast('EN / FR / AR updated');
    } catch {
      setErrorMsg('Could not reach translation service.');
    } finally {
      setIsLocalizing(false);
    }
  };

  const selectedCount = staging.filter((s) => s.selected).length;

  const handleSaveRawToLibrary = () => {
    const chosen = staging.filter((s) => s.selected);
    if (chosen.length === 0) return;
    const now = Date.now();
    const entries: SavedEtsyListing[] = chosen.map((s, idx) => {
      const adjustedPrice = Math.max(0.5, Number((s.price * (1 + priceMarkupPct / 100)).toFixed(2)));
      return {
        id: `lib_${now.toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        createdAt: now,
        updatedAt: now,
        status: 'draft',
        originalTitle: s.title.en,
        originalSourceUrl: s.sourceUrl,
        originalShopName: s.shopName,
        originalPrice: s.price,
        imageUrl: s.imageUrl,
        title: s.title.en.slice(0, 140),
        tags: [],
        description: s.description.en,
        price: adjustedPrice,
        category: s.category,
        compatibleHoops: s.compatibleHoops,
        formats: s.recommendedFormats,
        generatorKey: s.generatorKey,
        colorTheme: 'classic',
      };
    });
    onSaveToLibrary(entries);
    setStaging([]);
    onToast(`${t.library.savedToLibrary}: ${entries.length}`);
    onViewLibrary();
  };

  const handleRewriteAndSave = async () => {
    const chosen = staging.filter((s) => s.selected);
    if (chosen.length === 0) return;
    setIsRewriting(true);
    setErrorMsg(null);
    setRewriteProgress({ done: 0, total: chosen.length });

    const CHUNK_SIZE = 8;
    const now = Date.now();
    const prepared: SavedEtsyListing[] = [];

    try {
      for (let start = 0; start < chosen.length; start += CHUNK_SIZE) {
        const slice = chosen.slice(start, start + CHUNK_SIZE);
        const res = await fetch('/api/etsy/rewrite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brandName: brandName.trim(),
            priceMarkupPct,
            items: slice.map((s) => ({
              title: s.title.en,
              description: s.description.en,
              price: s.price,
              shopName: s.shopName ?? '',
              hoops: s.compatibleHoops,
              formats: s.recommendedFormats,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(typeof data?.error === 'string' ? data.error : 'Rewrite failed.');
          break;
        }
        const results = Array.isArray(data?.results) ? data.results : [];
        slice.forEach((s, localIdx) => {
          const r = results.find((x: Record<string, unknown>) => x.idx === localIdx) as
            | Record<string, unknown>
            | undefined;
          const adjustedPrice = Math.max(
            0.5,
            Number((s.price * (1 + priceMarkupPct / 100)).toFixed(2))
          );
          prepared.push({
            id: `lib_${now.toString(36)}_${start + localIdx}_${Math.random().toString(36).slice(2, 5)}`,
            createdAt: now,
            updatedAt: now,
            status: 'ready',
            originalTitle: s.title.en,
            originalSourceUrl: s.sourceUrl,
            originalShopName: s.shopName,
            originalPrice: s.price,
            imageUrl: s.imageUrl,
            title: typeof r?.title === 'string' && r.title.trim() ? r.title.slice(0, 140) : s.title.en.slice(0, 140),
            tags: Array.isArray(r?.tags) ? (r.tags as string[]).slice(0, 13) : [],
            description: typeof r?.description === 'string' && r.description.trim() ? r.description : s.description.en,
            price: typeof r?.price === 'number' && Number.isFinite(r.price) ? r.price : adjustedPrice,
            category: CATEGORY_OPTIONS.includes(r?.category as Exclude<CatalogCategory, 'all'>)
              ? (r?.category as Exclude<CatalogCategory, 'all'>)
              : s.category,
            compatibleHoops: s.compatibleHoops,
            formats: s.recommendedFormats,
            generatorKey: GENERATOR_OPTIONS.some((g) => g.key === r?.generatorKey)
              ? (r?.generatorKey as CatalogItem['generatorKey'])
              : s.generatorKey,
            redesignBrief: typeof r?.redesignBrief === 'string' ? r.redesignBrief : undefined,
            colorTheme: 'classic',
          });
        });
        setRewriteProgress({ done: Math.min(chosen.length, start + slice.length), total: chosen.length });
      }

      if (prepared.length > 0) {
        onSaveToLibrary(prepared);
        setStaging((prev) =>
          prev.filter((row) => !chosen.slice(0, prepared.length).some((c) => c.tempId === row.tempId))
        );
        onToast(`${t.library.savedToLibrary}: ${prepared.length}`);
        onViewLibrary();
      }
    } catch {
      setErrorMsg('Network error while preparing listings.');
      if (prepared.length > 0) {
        onSaveToLibrary(prepared);
        onToast(`${t.library.savedToLibrary}: ${prepared.length}`);
      }
    } finally {
      setIsRewriting(false);
      setRewriteProgress(null);
    }
  };

  const handlePublish = () => {
    const chosen = staging.filter((s) => s.selected);
    if (chosen.length === 0) return;
    const now = Date.now();
    const published: CatalogItem[] = chosen.map((s, idx) => ({
      id: `etsy_${now.toString(36)}_${idx}`,
      slug:
        s.title.en
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 48) || `etsy-design-${idx}`,
      category: s.category,
      title: s.title,
      subtitle: s.subtitle,
      description: s.description,
      price: s.price,
      imageUrl: s.imageUrl,
      compatibleHoops: s.compatibleHoops,
      recommendedFormats: s.recommendedFormats,
      generatorKey: s.generatorKey,
      isFeatured: true,
      sourceUrl: s.sourceUrl,
      isImported: true,
      shopName: s.shopName,
    }));

    onPublishItems(published);
    setStaging([]);
    onToast(`${t.toast.publishedItems}: ${published.length}`);
  };

  const updateStagingRow = (tempId: string, patch: Partial<StagingItem>) => {
    setStaging((prev) => prev.map((it) => (it.tempId === tempId ? { ...it, ...patch } : it)));
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
            {t.importer.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-600 max-w-2xl">
            {t.importer.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onViewLibrary}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            {t.importer.viewLibraryBtn} ({savedLibraryCount})
          </button>
          <button
            type="button"
            onClick={onViewStorefront}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.importer.viewStorefront}
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="mt-6 inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg border border-zinc-200">
        <button
          type="button"
          onClick={() => {
            setMode('html');
            setErrorMsg(null);
            setNoteMsg(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'html' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          {t.importer.tabHtml}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('drive');
            setErrorMsg(null);
            setNoteMsg(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'drive' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5" />
          Drive Designs
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('url');
            setErrorMsg(null);
            setNoteMsg(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'url' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          {t.importer.tabUrl}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('csv');
            setErrorMsg(null);
            setNoteMsg(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'csv' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          {t.importer.tabCsv}
        </button>
      </div>

      {/* Google Drive Public Designs Browser */}
      {mode === 'drive' && (
        <DriveBrowserView
          t={t}
          existingDriveIds={existingDriveIds}
          onAddListingWithDesign={onAddDriveListing}
          onAddListingsBatch={onAddDriveListingsBatch}
          onOpenDesignInConverter={onOpenDriveDesign}
          onToast={onToast}
          onViewLibrary={onViewLibrary}
        />
      )}

      {/* HTML Source Paste / Upload Panel */}
      {mode === 'html' && (
        <div className="mt-4 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="block text-sm font-medium text-zinc-900">
              {t.importer.htmlLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={htmlInputRef}
                type="file"
                accept=".html,.htm,text/html"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleHtmlFile(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => htmlInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {t.importer.htmlUploadFileBtn}
              </button>
            </div>
          </div>

          <p className="text-xs text-zinc-500 leading-relaxed">{t.importer.htmlSteps}</p>

          <textarea
            value={htmlSource}
            onChange={(e) => setHtmlSource(e.target.value)}
            placeholder={t.importer.htmlPlaceholder}
            rows={7}
            spellCheck={false}
            dir="ltr"
            className="w-full p-3.5 text-xs font-mono rounded-lg border border-zinc-300 bg-zinc-50/50 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] resize-y"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => runHtmlExtraction(htmlSource)}
              className="inline-flex items-center justify-center gap-2 px-6 h-10 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              <Code2 className="w-4 h-4" />
              {t.importer.htmlParseBtn}
            </button>
            {htmlSource && (
              <button
                type="button"
                onClick={() => {
                  setHtmlSource('');
                  setErrorMsg(null);
                  setNoteMsg(null);
                }}
                className="px-3 h-10 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                {t.importer.clearStaging}
              </button>
            )}
          </div>
        </div>
      )}

      {/* URL Importer Form */}
      {mode === 'url' && (
        <form
          onSubmit={handleFetchFromUrl}
          className="mt-4 bg-white border border-zinc-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-zinc-900 mb-1.5">
              {t.importer.urlLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={etsyUrl}
                onChange={(e) => setEtsyUrl(e.target.value)}
                placeholder={t.importer.urlPlaceholder}
                className="flex-1 h-11 px-3.5 text-sm font-mono rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 px-6 h-11 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {isLoading ? t.importer.fetchingBtn : t.importer.fetchBtn}
              </button>
            </div>
            <p className="mt-2 text-xs text-zinc-500">{t.importer.urlHint}</p>
          </div>
        </form>
      )}

      {/* CSV Bulk Uploader */}
      {mode === 'csv' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingCsv(true);
          }}
          onDragLeave={() => setIsDraggingCsv(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingCsv(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleCsvFile(f);
          }}
          className={`mt-4 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
            isDraggingCsv ? 'border-[#1E3A8A] bg-[#EFF6FF]' : 'border-zinc-300 bg-white hover:border-zinc-400'
          }`}
        >
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleCsvFile(f);
              e.target.value = '';
            }}
          />
          <div className="mx-auto w-11 h-11 rounded-xl bg-zinc-100 flex items-center justify-center text-[#1E3A8A]">
            <Upload className="w-5 h-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-900">
            {t.importer.csvDropTitle}
          </h2>
          <p className="mt-1 text-xs text-zinc-500">{t.importer.csvDropHint}</p>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="mt-5 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            {t.importer.csvChooseBtn}
          </button>
        </div>
      )}

      {/* Error / Info Alerts */}
      {errorMsg && (
        <div className="mt-4 flex items-center gap-2.5 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {noteMsg && (
        <div className="mt-4 px-4 py-3 rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-800 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>{noteMsg}</span>
          {mode === 'url' && (
            <button
              type="button"
              onClick={() => {
                setMode('html');
                setNoteMsg(null);
              }}
              className="text-xs font-semibold text-[#1E3A8A] underline shrink-0 cursor-pointer"
            >
              {t.importer.tabHtml}
            </button>
          )}
        </div>
      )}

      {/* Staging Review Area */}
      {staging.length > 0 && (
        <div className="mt-8 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-zinc-200 space-y-3 bg-zinc-50/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  {t.importer.stagingTitle}{' '}
                  <span className="text-xs font-mono font-normal text-zinc-500">
                    · {selectedCount} / {staging.length} {t.importer.selectedCount}
                  </span>
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const allSelected = selectedCount === staging.length;
                    setStaging((prev) => prev.map((it) => ({ ...it, selected: !allSelected })));
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                >
                  {selectedCount === staging.length ? t.importer.deselectAll : t.importer.selectAll}
                </button>
                <button
                  type="button"
                  onClick={() => setStaging([])}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-red-700 cursor-pointer"
                >
                  {t.importer.clearStaging}
                </button>
                <button
                  type="button"
                  disabled={selectedCount === 0 || isRewriting}
                  onClick={handlePublish}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 cursor-pointer disabled:opacity-50"
                >
                  {t.importer.publishBtn}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-zinc-200/80">
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder={t.importer.brandNamePlaceholder}
                maxLength={60}
                className="h-9 w-52 px-3 text-xs rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
              />
              <div className="inline-flex items-center gap-1.5 text-xs text-zinc-600">
                <span>{t.importer.priceAdjustLabel}</span>
                <select
                  value={priceMarkupPct}
                  onChange={(e) => setPriceMarkupPct(Number(e.target.value))}
                  className="h-9 px-2 text-xs font-mono rounded-lg border border-zinc-300 bg-white text-zinc-900"
                >
                  <option value={-20}>−20%</option>
                  <option value={-10}>−10%</option>
                  <option value={0}>0%</option>
                  <option value={10}>+10%</option>
                  <option value={20}>+20%</option>
                  <option value={30}>+30%</option>
                  <option value={50}>+50%</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 ms-auto">
                {(mode === 'csv' || mode === 'html') && (
                  <button
                    type="button"
                    disabled={isLocalizing || isRewriting}
                    onClick={handleAutoTranslate}
                    className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer disabled:opacity-60"
                  >
                    {isLocalizing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Languages className="w-3.5 h-3.5" />
                    )}
                    {isLocalizing ? t.importer.translatingBtn : t.importer.autoTranslateBtn}
                  </button>
                )}
                <button
                  type="button"
                  disabled={selectedCount === 0 || isRewriting}
                  onClick={handleSaveRawToLibrary}
                  className="px-3.5 h-9 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {t.importer.saveRawToLibraryBtn}
                </button>
                <button
                  type="button"
                  disabled={selectedCount === 0 || isRewriting}
                  onClick={handleRewriteAndSave}
                  className="inline-flex items-center gap-1.5 px-4 h-9 text-xs font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {isRewriting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  {isRewriting && rewriteProgress
                    ? `${t.importer.rewritingProgress} ${rewriteProgress.done} / ${rewriteProgress.total}...`
                    : `${t.importer.rewriteAndSaveBtn} (${selectedCount})`}
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/40 text-xs font-medium text-zinc-600">
                  <th className="py-3 px-4 text-start w-12">{t.importer.colInclude}</th>
                  <th className="py-3 px-3 w-20" />
                  <th className="py-3 px-3 text-start">{t.importer.colTitle}</th>
                  <th className="py-3 px-3 text-start">{t.importer.colCategory}</th>
                  <th className="py-3 px-3 text-start w-24">{t.importer.colPrice}</th>
                  <th className="py-3 px-3 text-start">{t.importer.colPattern}</th>
                  <th className="py-3 px-4 text-end">{t.importer.colSource}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {staging.map((row) => {
                  const showPhoto = row.imageUrl && !failedImages.has(row.tempId);
                  return (
                    <tr key={row.tempId} className="hover:bg-zinc-50/60">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) => updateStagingRow(row.tempId, { selected: e.target.checked })}
                          className="rounded accent-[#1E3A8A] cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="w-14 h-11 rounded border border-zinc-200 overflow-hidden bg-zinc-50">
                          {showPhoto ? (
                            <img
                              src={row.imageUrl}
                              alt={row.title[locale]}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => new Set(prev).add(row.tempId))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <StitchCanvas design={catalogDesigns[row.generatorKey]} compact />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 min-w-[220px]">
                        <input
                          type="text"
                          value={row.title[locale]}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, {
                              title: { ...row.title, [locale]: e.target.value },
                            })
                          }
                          className="w-full h-8 px-2 text-xs font-medium rounded border border-zinc-200 bg-white focus:outline-none focus:border-[#1E3A8A]"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={row.category}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, {
                              category: e.target.value as Exclude<CatalogCategory, 'all'>,
                            })
                          }
                          className="h-8 px-2 text-xs rounded border border-zinc-200 bg-white"
                        >
                          {CATEGORY_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {t.catalog.categories[c]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          max={999}
                          step={0.5}
                          value={row.price}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, {
                              price: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-20 h-8 px-2 text-xs font-mono tabular-nums rounded border border-zinc-200 bg-white"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={row.generatorKey}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, {
                              generatorKey: e.target.value as CatalogItem['generatorKey'],
                            })
                          }
                          className="h-8 px-2 text-xs rounded border border-zinc-200 bg-white"
                        >
                          {GENERATOR_OPTIONS.map((g) => (
                            <option key={g.key} value={g.key}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        {row.sourceUrl ? (
                          <a
                            href={row.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#1E3A8A] hover:underline"
                          >
                            {t.importer.openOriginal}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-zinc-400">CSV</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {sources.length > 0 && (
            <div className="px-5 py-3 border-t border-zinc-200 bg-zinc-50/50">
              <div className="text-[11px] font-medium text-zinc-500 mb-1.5">
                {t.importer.sourcesTitle}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#1E3A8A] hover:underline truncate max-w-[260px]"
                  >
                    {src.title || src.url}
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Already Published Imported Items Manager */}
      {importedItems.length > 0 && (
        <div className="mt-10 pt-8 border-t border-zinc-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-zinc-900">
                {t.importer.publishedTitle} ({importedItems.length})
              </h2>
              <p className="mt-1 text-sm text-zinc-600">{t.importer.publishedSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClearAllImported}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:text-red-700 hover:border-red-200 whitespace-nowrap cursor-pointer"
            >
              {t.importer.clearAllImported}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {importedItems.map((item) => {
              const showPhoto = item.imageUrl && !failedImages.has(item.id);
              return (
                <div
                  key={item.id}
                  className="bg-white border border-zinc-200 rounded-xl p-3 flex items-center gap-3"
                >
                  <div className="w-16 h-12 rounded-lg border border-zinc-200 overflow-hidden bg-zinc-50 shrink-0">
                    {showPhoto ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title[locale]}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => new Set(prev).add(item.id))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <StitchCanvas design={catalogDesigns[item.generatorKey]} compact />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-zinc-900 truncate">
                      {item.title[locale]}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-zinc-500">
                      ${item.price.toFixed(2)} · {t.catalog.categories[item.category]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveImported(item.id)}
                    aria-label={t.importer.removeImported}
                    className="p-1.5 text-zinc-400 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
