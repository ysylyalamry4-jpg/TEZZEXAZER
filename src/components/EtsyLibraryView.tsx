import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Package,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  applyColorThemeToDesign,
  COLOR_THEME_OPTIONS,
} from '../embroidery/colorThemes';
import {
  downloadAllEtsyPacksZip,
  downloadEtsyImagesZip,
  downloadFullEtsyPackZip,
  type GeneratedSlide,
  generateFiveEtsyImages,
} from '../embroidery/etsyPackGenerator';
import { parseEmbroideryFile } from '../embroidery/parsers';
import { bytesToBase64, exportEmbroideryFormat } from '../embroidery/writers';
import type { Translations } from '../i18n/translations';
import {
  type CatalogCategory,
  type CatalogItem,
  type ColorThemeId,
  type EmbroideryDesign,
  type EtsyListingStatus,
  type Locale,
  type SavedEtsyListing,
  SUPPORTED_INPUT_EXTENSIONS,
} from '../types/embroidery';
import { StitchCanvas } from './StitchCanvas';

interface EtsyLibraryViewProps {
  t: Translations;
  locale: Locale;
  listings: SavedEtsyListing[];
  realDesigns: Record<string, EmbroideryDesign>;
  onAttachRealDesign: (listingId: string, design: EmbroideryDesign, fileName: string, dstBase64?: string) => void;
  onUpdateListing: (id: string, patch: Partial<SavedEtsyListing>) => void;
  onDeleteListing: (id: string) => void;
  onMergeListings: (incoming: SavedEtsyListing[]) => void;
  onClearAll: () => void;
  onGoImport: (tab?: 'html' | 'drive') => void;
  onOpenInConverter: (listing: SavedEtsyListing) => void;
  onToast: (message: string) => void;
}

const CATEGORY_OPTIONS: Array<Exclude<CatalogCategory, 'all'>> = [
  'botanical',
  'geometric',
  'monogram',
  'emblems',
  'borders',
];

function csvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function EtsyLibraryView({
  t,
  listings,
  realDesigns,
  onAttachRealDesign,
  onUpdateListing,
  onDeleteListing,
  onMergeListings,
  onClearAll,
  onGoImport,
  onOpenInConverter,
  onToast,
}: EtsyLibraryViewProps) {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const attachInputRef = useRef<HTMLInputElement>(null);
  const [attachTargetId, setAttachTargetId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EtsyListingStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<CatalogCategory>('all');
  const [previewMode, setPreviewMode] = useState<Record<string, 'real' | 'photo'>>({});
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [newTagDraft, setNewTagDraft] = useState<Record<string, string>>({});
  const [rewritingId, setRewritingId] = useState<string | null>(null);
  const [batchRewriteProgress, setBatchRewriteProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchPackProgress, setBatchPackProgress] = useState<{ done: number; total: number } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyPackId, setBusyPackId] = useState<string | null>(null);

  // 5-Image 2000x2000 preview modal state
  const [modalListingTitle, setModalListingTitle] = useState('');
  const [modalSlides, setModalSlides] = useState<GeneratedSlide[] | null>(null);
  const [isGeneratingSlides, setIsGeneratingSlides] = useState(false);

  const closeSlidesModal = () => {
    if (modalSlides) {
      modalSlides.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    }
    setModalSlides(null);
    setModalListingTitle('');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((tg) => tg.toLowerCase().includes(q)) ||
        (item.redesignBrief ?? '').toLowerCase().includes(q) ||
        (item.attachedFileName ?? '').toLowerCase().includes(q)
      );
    });
  }, [listings, search, statusFilter, categoryFilter]);

  const counts = useMemo(() => {
    const c = { all: listings.length, draft: 0, ready: 0, listed: 0 };
    for (const it of listings) c[it.status]++;
    return c;
  }, [listings]);

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast(`${t.library.copied}: ${label}`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      onToast('Clipboard unavailable');
    }
  };

  const handleAttachFileSelected = async (file: File) => {
    if (!attachTargetId) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!SUPPORTED_INPUT_EXTENSIONS.includes(ext)) {
      onToast(`Unsupported file (.${ext}). Use PES, DST, JEF, EXP, VP3, PEC, or XXX.`);
      return;
    }
    try {
      const ab = await file.arrayBuffer();
      const parsed = parseEmbroideryFile(ab, file.name);
      let dstBase64: string | undefined;
      try {
        const dstBytes = exportEmbroideryFormat(parsed, 'DST');
        if (dstBytes.length <= 120000) dstBase64 = bytesToBase64(dstBytes);
      } catch {
        dstBase64 = undefined;
      }
      onAttachRealDesign(attachTargetId, parsed, file.name, dstBase64);
      setPreviewMode((prev) => ({ ...prev, [attachTargetId]: 'real' }));
      onToast(`Attached real stitch file: ${file.name} (${parsed.stitchCount.toLocaleString()} stitches)`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not parse stitch file.');
    } finally {
      setAttachTargetId(null);
    }
  };

  const handlePreviewFiveImages = async (item: SavedEtsyListing) => {
    setIsGeneratingSlides(true);
    setModalListingTitle(item.title);
    try {
      const rawReal = realDesigns[item.id] ?? null;
      const themed = rawReal ? applyColorThemeToDesign(rawReal, item.colorTheme) : null;
      const slides = await generateFiveEtsyImages(item, themed);
      setModalSlides(slides);
    } catch {
      onToast('Could not generate 2000×2000 image previews.');
      setModalListingTitle('');
    } finally {
      setIsGeneratingSlides(false);
    }
  };

  const handleDownloadFiveImages = async (item: SavedEtsyListing) => {
    setBusyPackId(`img_${item.id}`);
    try {
      const rawReal = realDesigns[item.id] ?? null;
      const themed = rawReal ? applyColorThemeToDesign(rawReal, item.colorTheme) : null;
      await downloadEtsyImagesZip(item, themed);
      onToast('Downloaded 5 images (2000×2000 px ZIP)');
    } catch {
      onToast('Failed to export images ZIP.');
    } finally {
      setBusyPackId(null);
    }
  };

  const handleDownloadCompletePack = async (item: SavedEtsyListing) => {
    setBusyPackId(`pack_${item.id}`);
    try {
      const rawReal = realDesigns[item.id] ?? null;
      const themed = rawReal ? applyColorThemeToDesign(rawReal, item.colorTheme) : null;
      const { stitchFiles } = await downloadFullEtsyPackZip(item, themed);
      onToast(
        stitchFiles > 0
          ? `Downloaded complete pack: 5 images (2000px) + ${stitchFiles} stitch files`
          : 'Downloaded pack: 5 images (2000px) + Etsy listing text'
      );
    } catch {
      onToast('Failed to build complete Etsy ZIP.');
    } finally {
      setBusyPackId(null);
    }
  };

  const handleDownloadAllPacks = async () => {
    const targets = filtered.length > 0 ? filtered : listings;
    if (targets.length === 0) return;
    setBatchPackProgress({ done: 0, total: targets.length });
    try {
      const bundle = targets.map((item) => {
        const rawReal = realDesigns[item.id] ?? null;
        const themed = rawReal ? applyColorThemeToDesign(rawReal, item.colorTheme) : null;
        return { listing: item, design: themed };
      });
      const { packs, totalImages, totalStitchFiles } = await downloadAllEtsyPacksZip(
        bundle,
        (done, total) => setBatchPackProgress({ done, total })
      );
      onToast(
        totalStitchFiles > 0
          ? `Downloaded ${packs} packs (${totalImages} PNGs + ${totalStitchFiles} stitch files)`
          : `Downloaded ${packs} packs (${totalImages} PNGs @ 2000×2000 px)`
      );
    } catch {
      onToast('Failed to generate combined ZIP.');
    } finally {
      setBatchPackProgress(null);
    }
  };

  const handleBatchRewriteAll = async () => {
    const drafts = filtered.filter((it) => it.status === 'draft');
    const targets = drafts.length > 0 ? drafts : filtered;
    if (targets.length === 0) return;

    const CHUNK_SIZE = 8;
    setBatchRewriteProgress({ done: 0, total: targets.length });
    let updatedCount = 0;

    try {
      for (let start = 0; start < targets.length; start += CHUNK_SIZE) {
        const slice = targets.slice(start, start + CHUNK_SIZE);
        const res = await fetch('/api/etsy/rewrite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            priceMarkupPct: 0,
            items: slice.map((l) => ({
              title: l.originalTitle || l.title,
              description: l.description,
              price: l.price,
              shopName: l.originalShopName ?? '',
              hoops: l.compatibleHoops,
              formats: l.formats,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          onToast(typeof data?.error === 'string' ? data.error : 'Batch rewrite paused.');
          break;
        }
        const results = Array.isArray(data?.results) ? data.results : [];
        slice.forEach((listing, localIdx) => {
          const r = results.find((x: Record<string, unknown>) => x.idx === localIdx) as
            | Record<string, unknown>
            | undefined;
          if (!r) return;
          onUpdateListing(listing.id, {
            title: typeof r.title === 'string' && r.title.trim() ? r.title : listing.title,
            tags: Array.isArray(r.tags) && r.tags.length > 0 ? (r.tags as string[]) : listing.tags,
            description:
              typeof r.description === 'string' && r.description.trim()
                ? r.description
                : listing.description,
            redesignBrief:
              typeof r.redesignBrief === 'string' ? r.redesignBrief : listing.redesignBrief,
            category: CATEGORY_OPTIONS.includes(r.category as Exclude<CatalogCategory, 'all'>)
              ? (r.category as Exclude<CatalogCategory, 'all'>)
              : listing.category,
            status: 'ready',
          });
          updatedCount++;
        });
        setBatchRewriteProgress({
          done: Math.min(targets.length, start + slice.length),
          total: targets.length,
        });
      }
      if (updatedCount > 0) {
        onToast(`AI polished ${updatedCount} listings for Etsy`);
      }
    } catch {
      onToast('Could not reach rewrite service.');
    } finally {
      setBatchRewriteProgress(null);
    }
  };

  const handleAddTag = (listing: SavedEtsyListing) => {
    const raw = (newTagDraft[listing.id] ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 20)
      .trim();
    if (!raw || listing.tags.length >= 13) return;
    if (!listing.tags.includes(raw)) {
      onUpdateListing(listing.id, { tags: [...listing.tags, raw] });
    }
    setNewTagDraft((prev) => ({ ...prev, [listing.id]: '' }));
  };

  const handleRemoveTag = (listing: SavedEtsyListing, tagToRemove: string) => {
    onUpdateListing(listing.id, {
      tags: listing.tags.filter((tg) => tg !== tagToRemove),
    });
  };

  const handleRewriteSingle = async (listing: SavedEtsyListing) => {
    setRewritingId(listing.id);
    try {
      const res = await fetch('/api/etsy/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              title: listing.originalTitle || listing.title,
              description: listing.description,
              price: listing.price,
              shopName: listing.originalShopName ?? '',
              hoops: listing.compatibleHoops,
              formats: listing.formats,
            },
          ],
          priceMarkupPct: 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(typeof data?.error === 'string' ? data.error : 'Rewrite failed.');
        return;
      }
      const rewritten = Array.isArray(data?.results) ? data.results[0] : null;
      if (!rewritten) return;
      onUpdateListing(listing.id, {
        title: rewritten.title || listing.title,
        tags: Array.isArray(rewritten.tags) && rewritten.tags.length > 0 ? rewritten.tags : listing.tags,
        description: rewritten.description || listing.description,
        redesignBrief: rewritten.redesignBrief || listing.redesignBrief,
        category: CATEGORY_OPTIONS.includes(rewritten.category) ? rewritten.category : listing.category,
        status: 'ready',
      });
      onToast(t.library.rewrittenOne);
    } catch {
      onToast('Could not reach rewrite service.');
    } finally {
      setRewritingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Title',
      'Description',
      'Price',
      'Tags',
      'Category',
      'Status',
      'Formats',
      'Hoops',
      'Attached File',
      'Original URL',
    ];
    const rows = listings.map((it) => [
      csvCell(it.title),
      csvCell(it.description),
      csvCell(it.price.toFixed(2)),
      csvCell(it.tags.join(', ')),
      csvCell(it.category),
      csvCell(it.status),
      csvCell(it.formats.join(' / ')),
      csvCell(it.compatibleHoops.join(' / ')),
      csvCell(it.attachedFileName ?? ''),
      csvCell(it.originalSourceUrl ?? ''),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    downloadTextFile(
      `\uFEFF${csv}`,
      `etsy_ready_listings_${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8'
    );
    onToast(t.library.exportedCsv);
  };

  const handleExportBackupJson = () => {
    const compact = listings.map((l) => ({ ...l, realPreviewDataUrl: undefined }));
    downloadTextFile(
      JSON.stringify(compact, null, 2),
      `etsy_library_backup_${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    onToast(t.library.exportedJson);
  };

  const handleRestoreBackupJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        onToast(t.library.invalidBackup);
        return;
      }
      const valid: SavedEtsyListing[] = parsed
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && typeof x.title === 'string'))
        .map((x, idx) => ({
          id: typeof x.id === 'string' ? x.id : `rest_${Date.now()}_${idx}`,
          createdAt: typeof x.createdAt === 'number' ? x.createdAt : Date.now(),
          updatedAt: Date.now(),
          status: x.status === 'ready' || x.status === 'listed' ? x.status : 'draft',
          originalTitle: typeof x.originalTitle === 'string' ? x.originalTitle : String(x.title),
          originalSourceUrl: typeof x.originalSourceUrl === 'string' ? x.originalSourceUrl : undefined,
          originalShopName: typeof x.originalShopName === 'string' ? x.originalShopName : undefined,
          originalPrice: Number.isFinite(Number(x.originalPrice)) ? Number(x.originalPrice) : 6.5,
          imageUrl: typeof x.imageUrl === 'string' && x.imageUrl.startsWith('https://') ? x.imageUrl : undefined,
          title: String(x.title).slice(0, 140),
          tags: Array.isArray(x.tags) ? x.tags.filter((tg): tg is string => typeof tg === 'string').slice(0, 13) : [],
          description: typeof x.description === 'string' ? x.description : '',
          price: Number.isFinite(Number(x.price)) ? Number(x.price) : 6.5,
          category: CATEGORY_OPTIONS.includes(x.category as Exclude<CatalogCategory, 'all'>)
            ? (x.category as Exclude<CatalogCategory, 'all'>)
            : 'botanical',
          compatibleHoops: Array.isArray(x.compatibleHoops)
            ? x.compatibleHoops.filter((h): h is string => typeof h === 'string')
            : ['100×100 mm', '130×180 mm'],
          formats: Array.isArray(x.formats)
            ? (x.formats as SavedEtsyListing['formats'])
            : ['PES', 'DST', 'JEF', 'EXP', 'VP3'],
          generatorKey: (typeof x.generatorKey === 'string' ? x.generatorKey : 'olive_crest') as CatalogItem['generatorKey'],
          redesignBrief: typeof x.redesignBrief === 'string' ? x.redesignBrief : undefined,
          colorTheme: COLOR_THEME_OPTIONS.some((c) => c.id === x.colorTheme)
            ? (x.colorTheme as ColorThemeId)
            : 'classic',
          attachedFileName: typeof x.attachedFileName === 'string' ? x.attachedFileName : undefined,
          attachedStitchCount: typeof x.attachedStitchCount === 'number' ? x.attachedStitchCount : undefined,
          attachedWidthMm: typeof x.attachedWidthMm === 'number' ? x.attachedWidthMm : undefined,
          attachedHeightMm: typeof x.attachedHeightMm === 'number' ? x.attachedHeightMm : undefined,
          attachedDstBase64: typeof x.attachedDstBase64 === 'string' ? x.attachedDstBase64 : undefined,
          driveFileId: typeof x.driveFileId === 'string' ? x.driveFileId : undefined,
        }));

      if (valid.length === 0) {
        onToast(t.library.invalidBackup);
        return;
      }
      onMergeListings(valid);
      onToast(`${t.library.restoredCount}: ${valid.length}`);
    } catch {
      onToast(t.library.invalidBackup);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in">
      {/* Hidden shared file input for attaching real stitch files to any card */}
      <input
        ref={attachInputRef}
        type="file"
        accept=".pes,.dst,.jef,.exp,.vp3,.pec,.xxx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleAttachFileSelected(f);
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="pb-6 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
            {t.library.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-600 max-w-2xl">
            {t.library.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onGoImport('drive')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
          >
            <HardDrive className="w-3.5 h-3.5 text-[#1E3A8A]" />
            Drive Designs
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleRestoreBackupJson(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {t.library.restoreBackup}
          </button>
          {listings.length > 0 && (
            <>
              <button
                type="button"
                disabled={Boolean(batchPackProgress)}
                onClick={handleDownloadAllPacks}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {batchPackProgress ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Package className="w-3.5 h-3.5" />
                )}
                {batchPackProgress
                  ? `Packing ${batchPackProgress.done} / ${batchPackProgress.total}...`
                  : `All Packs ZIP (${filtered.length})`}
              </button>
              <button
                type="button"
                disabled={Boolean(batchRewriteProgress) || Boolean(rewritingId)}
                onClick={handleBatchRewriteAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {batchRewriteProgress ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#1E3A8A]" />
                )}
                {batchRewriteProgress
                  ? `Rewriting ${batchRewriteProgress.done} / ${batchRewriteProgress.total}...`
                  : 'AI Rewrite All'}
              </button>
              <button
                type="button"
                onClick={handleExportBackupJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t.library.saveBackup}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t.library.exportCsv}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onGoImport('html')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.library.prepareMore}
          </button>
        </div>
      </div>

      {/* Empty State */}
      {listings.length === 0 ? (
        <div className="mt-8 bg-white border border-zinc-200 rounded-xl p-12 sm:p-16 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-zinc-100 flex items-center justify-center text-[#1E3A8A]">
            <FolderOpen className="w-6 h-6" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-medium text-zinc-900">
            {t.library.emptyTitle}
          </h2>
          <p className="mt-2 text-sm text-zinc-500 max-w-md mx-auto">
            {t.library.emptyBody}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onGoImport('drive')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              <HardDrive className="w-4 h-4" />
              Browse Google Drive Designs
            </button>
            <button
              type="button"
              onClick={() => onGoImport('html')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {t.library.goToStudio}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg border border-zinc-200">
              {(['all', 'draft', 'ready', 'listed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap tabular-nums cursor-pointer transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {t.library.statuses[st]} ({counts[st]})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.library.searchPlaceholder}
                  className="w-full h-9 ps-8 pe-3 text-xs rounded-lg border border-zinc-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as CatalogCategory)}
                className="h-9 px-2.5 text-xs rounded-lg border border-zinc-300 bg-white text-zinc-800"
              >
                <option value="all">{t.catalog.allCategories}</option>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {t.catalog.categories[c]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onClearAll}
                className="px-3 h-9 text-xs font-medium text-zinc-500 hover:text-red-700 whitespace-nowrap cursor-pointer"
              >
                {t.library.clearAll}
              </button>
            </div>
          </div>

          <p className="mt-3 text-xs text-zinc-500">{t.library.localStorageNote}</p>

          {/* Listings */}
          <div className="mt-4 space-y-5">
            {filtered.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center text-sm text-zinc-500">
                {t.catalog.noResults}
              </div>
            ) : (
              filtered.map((item) => {
                const realDesign = realDesigns[item.id] ?? null;
                const themedRealDesign = realDesign
                  ? applyColorThemeToDesign(realDesign, item.colorTheme)
                  : null;
                const bestPhoto =
                  item.realPreviewDataUrl ||
                  (item.imageUrl && !failedImages.has(item.id) ? item.imageUrl : undefined);

                // NEVER substitute an unrelated fake olive crest template!
                // Default to REAL stitches if attached; otherwise show the REAL photo.
                const defaultMode: 'real' | 'photo' = themedRealDesign
                  ? 'real'
                  : 'photo';
                const activeMode = previewMode[item.id] ?? defaultMode;
                const showRealCanvas = activeMode === 'real' && Boolean(themedRealDesign);
                const showPhoto = !showRealCanvas && Boolean(bestPhoto);
                const isRewriting = rewritingId === item.id;
                const isImgBusy = busyPackId === `img_${item.id}`;
                const isPackBusy = busyPackId === `pack_${item.id}`;

                const allFormattedText = `TITLE:\n${item.title}\n\nPRICE:\n$${item.price.toFixed(2)}\n\nTAGS (${item.tags.length}):\n${item.tags.join(', ')}\n\nDESCRIPTION:\n${item.description}`;

                return (
                  <article
                    key={item.id}
                    className="bg-white border border-zinc-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
                  >
                    {/* Left column: REAL Preview + Attach Real File + 5×2000px Download Pack */}
                    <div className="lg:col-span-4 bg-zinc-50/70 border-b lg:border-b-0 lg:border-e border-zinc-200 p-4 flex flex-col gap-3">
                      <div className="relative aspect-square rounded-lg border border-zinc-200 overflow-hidden bg-white">
                        {showRealCanvas && themedRealDesign ? (
                          <StitchCanvas design={themedRealDesign} compact />
                        ) : showPhoto && bestPhoto ? (
                          <img
                            src={bestPhoto}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => new Set(prev).add(item.id))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-zinc-400">
                            <Paperclip className="w-7 h-7 mb-2" />
                            <span className="text-xs">No stitch file or photo yet</span>
                          </div>
                        )}
                      </div>

                      {/* Toggle between Real Stitches and Real Photo when both exist */}
                      {themedRealDesign && bestPhoto && (
                        <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-200/70 rounded-lg text-[11px] font-medium">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewMode((prev) => ({ ...prev, [item.id]: 'real' }))
                            }
                            className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-md cursor-pointer ${
                              activeMode === 'real'
                                ? 'bg-white text-zinc-900 shadow-xs'
                                : 'text-zinc-600 hover:text-zinc-900'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" />
                            Real Stitches
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewMode((prev) => ({ ...prev, [item.id]: 'photo' }))
                            }
                            className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-md cursor-pointer ${
                              activeMode === 'photo'
                                ? 'bg-white text-zinc-900 shadow-xs'
                                : 'text-zinc-600 hover:text-zinc-900'
                            }`}
                          >
                            <ImageIcon className="w-3 h-3" />
                            {t.library.previewOriginal}
                          </button>
                        </div>
                      )}

                      {/* Honest Real Stitch File Status + Attach Button */}
                      <div className="p-2.5 rounded-lg border border-zinc-200 bg-white space-y-2">
                        {themedRealDesign ? (
                          <div className="text-[11px] text-emerald-800">
                            <div className="font-semibold truncate">
                              Real file: {item.attachedFileName || themedRealDesign.name}
                            </div>
                            <div className="font-mono tabular-nums text-zinc-500 mt-0.5">
                              {themedRealDesign.bounds.widthMm.toFixed(1)} × {themedRealDesign.bounds.heightMm.toFixed(1)} mm ·{' '}
                              {themedRealDesign.stitchCount.toLocaleString()} stitches · {themedRealDesign.colors.length} colors
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-800">
                            Photo only — attach your real <span className="font-mono">.PES / .DST / .JEF</span> file so exports match 100%.
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAttachTargetId(item.id);
                            attachInputRef.current?.click();
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-zinc-300 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                        >
                          <Paperclip className="w-3 h-3" />
                          {themedRealDesign ? 'Replace Real Stitch File' : 'Attach Real Stitch File'}
                        </button>
                      </div>

                      {/* Color Palette (ONLY shown when a real stitch design is attached) */}
                      {themedRealDesign && (
                        <div>
                          <div className="text-[11px] text-zinc-500 mb-1.5">
                            {t.library.colorTheme}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {COLOR_THEME_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                title={opt.label}
                                onClick={() => {
                                  onUpdateListing(item.id, { colorTheme: opt.id });
                                  setPreviewMode((prev) => ({ ...prev, [item.id]: 'real' }));
                                }}
                                className={`inline-flex items-center gap-0.5 p-1 rounded-md border cursor-pointer ${
                                  item.colorTheme === opt.id
                                    ? 'border-[#1E3A8A] bg-white ring-1 ring-[#1E3A8A]'
                                    : 'border-zinc-200 bg-white hover:border-zinc-300'
                                }`}
                              >
                                {opt.swatches.map((hex) => (
                                  <span
                                    key={hex}
                                    className="w-3 h-3 rounded-sm"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* ETSY DOWNLOAD PACK: 5 x 2000x2000px Images + Real Files ZIP */}
                      <div className="pt-2 border-t border-zinc-200 space-y-2 mt-auto">
                        <button
                          type="button"
                          disabled={isPackBusy}
                          onClick={() => handleDownloadCompletePack(item)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-60"
                        >
                          {isPackBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Package className="w-3.5 h-3.5" />
                          )}
                          Download Full Pack (5× 2000px{themedRealDesign ? ' + Files' : ''})
                        </button>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewFiveImages(item)}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 cursor-pointer"
                          >
                            <ImageIcon className="w-3 h-3" />
                            Preview 5
                          </button>
                          <button
                            type="button"
                            disabled={isImgBusy}
                            onClick={() => handleDownloadFiveImages(item)}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 cursor-pointer disabled:opacity-60"
                          >
                            {isImgBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            5 PNGs ZIP
                          </button>
                        </div>
                        <div className="flex gap-1.5">
                          {themedRealDesign && (
                            <button
                              type="button"
                              onClick={() => onOpenInConverter(item)}
                              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer"
                            >
                              {t.library.openConverter}
                            </button>
                          )}
                          {item.originalSourceUrl && (
                            <a
                              href={item.originalSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                              title={t.library.viewReference}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right column: Ready-to-Publish Etsy Fields */}
                    <div className="lg:col-span-8 p-5 space-y-4">
                      {/* Top Action Row */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={item.status}
                            onChange={(e) =>
                              onUpdateListing(item.id, {
                                status: e.target.value as EtsyListingStatus,
                              })
                            }
                            aria-label={t.library.statusLabel}
                            className={`h-8 px-2.5 text-xs font-medium rounded-md border ${
                              item.status === 'ready'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : item.status === 'listed'
                                ? 'border-blue-200 bg-blue-50 text-[#1E3A8A]'
                                : 'border-zinc-300 bg-zinc-50 text-zinc-700'
                            }`}
                          >
                            <option value="draft">{t.library.statuses.draft}</option>
                            <option value="ready">{t.library.statuses.ready}</option>
                            <option value="listed">{t.library.statuses.listed}</option>
                          </select>

                          <div className="inline-flex items-center gap-1">
                            <span className="text-xs text-zinc-500">$</span>
                            <input
                              type="number"
                              min={0.5}
                              max={999}
                              step={0.5}
                              value={item.price}
                              onChange={(e) =>
                                onUpdateListing(item.id, {
                                  price: Math.max(0.5, parseFloat(e.target.value) || 0.5),
                                })
                              }
                              className="w-20 h-8 px-2 text-xs font-mono tabular-nums rounded-md border border-zinc-300 bg-white"
                            />
                          </div>

                          <select
                            value={item.category}
                            onChange={(e) =>
                              onUpdateListing(item.id, {
                                category: e.target.value as Exclude<CatalogCategory, 'all'>,
                              })
                            }
                            className="h-8 px-2 text-xs rounded-md border border-zinc-300 bg-white"
                          >
                            {CATEGORY_OPTIONS.map((c) => (
                              <option key={c} value={c}>
                                {t.catalog.categories[c]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isRewriting}
                            onClick={() => handleRewriteSingle(item)}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-md border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 cursor-pointer disabled:opacity-60"
                          >
                            {isRewriting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            {t.library.rewriteBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(`all_${item.id}`, allFormattedText, t.library.copyAll)
                            }
                            className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-md bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer"
                          >
                            {copiedKey === `all_${item.id}` ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {t.library.copyAll}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteListing(item.id)}
                            aria-label={t.bag.remove}
                            className="p-1.5 h-8 w-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Title Field */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="text-xs font-medium text-zinc-700">
                            {t.library.titleField}{' '}
                            <span
                              className={`font-mono tabular-nums text-[11px] ms-1 ${
                                item.title.length > 140 ? 'text-red-600' : 'text-zinc-400'
                              }`}
                            >
                              {item.title.length} / 140
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(`title_${item.id}`, item.title, t.library.titleField)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                          >
                            {copiedKey === `title_${item.id}` ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {t.library.copy}
                          </button>
                        </div>
                        <input
                          type="text"
                          maxLength={140}
                          value={item.title}
                          onChange={(e) => onUpdateListing(item.id, { title: e.target.value })}
                          className="w-full h-9 px-3 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                        />
                      </div>

                      {/* 13 Etsy Tags */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-zinc-700">
                            {t.library.tagsField}{' '}
                            <span className="font-mono tabular-nums text-[11px] text-zinc-400 ms-1">
                              {item.tags.length} / 13
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `tags_${item.id}`,
                                item.tags.join(', '),
                                t.library.tagsField
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                          >
                            {copiedKey === `tags_${item.id}` ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {t.library.copyTags}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {item.tags.map((tg) => (
                            <span
                              key={tg}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded-md bg-zinc-100 border border-zinc-200 text-zinc-800"
                            >
                              {tg}
                              <button
                                type="button"
                                onClick={() => handleRemoveTag(item, tg)}
                                className="text-zinc-400 hover:text-red-600 cursor-pointer"
                                aria-label={`Remove ${tg}`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                          {item.tags.length < 13 && (
                            <div className="inline-flex items-center">
                              <input
                                type="text"
                                maxLength={20}
                                value={newTagDraft[item.id] ?? ''}
                                onChange={(e) =>
                                  setNewTagDraft((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddTag(item);
                                  }
                                }}
                                placeholder={t.library.addTagPlaceholder}
                                className="h-7 w-36 px-2 text-[11px] font-mono rounded-s-md border border-zinc-300 bg-white focus:outline-none focus:border-[#1E3A8A]"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddTag(item)}
                                className="h-7 px-2 text-[11px] font-medium rounded-e-md border border-s-0 border-zinc-300 bg-zinc-50 hover:bg-zinc-100 cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Description Field */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="text-xs font-medium text-zinc-700">
                            {t.library.descField}
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `desc_${item.id}`,
                                item.description,
                                t.library.descField
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                          >
                            {copiedKey === `desc_${item.id}` ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {t.library.copy}
                          </button>
                        </div>
                        <textarea
                          rows={6}
                          value={item.description}
                          onChange={(e) =>
                            onUpdateListing(item.id, { description: e.target.value })
                          }
                          className="w-full p-3 text-xs leading-relaxed rounded-lg border border-zinc-300 bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] resize-y"
                        />
                      </div>

                      {item.redesignBrief && (
                        <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
                          <span className="font-semibold text-zinc-800">{t.library.redesignTip}: </span>
                          {item.redesignBrief}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </>
      )}

      {/* 5 × 2000×2000px Preview Modal */}
      {(isGeneratingSlides || modalSlides) && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeSlidesModal}
        >
          <div
            className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-zinc-900 truncate">
                  5 Etsy Images · 2000 × 2000 px
                </h2>
                <p className="text-xs text-zinc-500 truncate">{modalListingTitle}</p>
              </div>
              <button
                type="button"
                onClick={closeSlidesModal}
                className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {isGeneratingSlides ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-zinc-600 text-sm">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1E3A8A]" />
                  Rendering 5 square PNGs at 2000 × 2000 px...
                </div>
              ) : (
                modalSlides && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {modalSlides.map((slide) => (
                      <div
                        key={slide.fileName}
                        className="border border-zinc-200 rounded-xl overflow-hidden bg-zinc-50 flex flex-col"
                      >
                        <img
                          src={slide.previewUrl}
                          alt={slide.label}
                          className="w-full aspect-square object-cover bg-white"
                        />
                        <div className="p-2.5 flex items-center justify-between gap-2 bg-white border-t border-zinc-200">
                          <span className="text-xs font-medium text-zinc-800 truncate">
                            {slide.label}
                          </span>
                          <a
                            href={slide.previewUrl}
                            download={slide.fileName}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-[#1E3A8A] text-white hover:bg-[#1E40AF] shrink-0"
                          >
                            <Download className="w-3 h-3" />
                            PNG
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
