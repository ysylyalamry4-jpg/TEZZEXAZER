import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  FolderArchive,
  Grid,
  Lock,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Trash2,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CATALOG_ITEMS } from '../data/catalog';
import { generateCatalogDesign } from '../embroidery/patternGenerators';
import { parseEmbroideryFile } from '../embroidery/parsers';
import { ATELIER_THREAD_SWATCHES } from '../embroidery/threadPalettes';
import {
  applyTransforms,
  checkHoopFit,
  computeAverageStitchSpacingMm,
  getDefaultTransforms,
  summarizeTransforms,
} from '../embroidery/transforms';
import {
  bytesToBase64,
  downloadBatchZip,
  exportEmbroideryFormat,
  getMimeType,
  sanitizeBaseName,
  triggerDownload,
} from '../embroidery/writers';
import type { Translations } from '../i18n/translations';
import {
  type BatchQueueItem,
  EXPORT_FORMATS,
  type ExportFormat,
  type HistoryEntry,
  type HoopSize,
  type Locale,
  STANDARD_HOOPS,
  SUPPORTED_INPUT_EXTENSIONS,
  type ThreadColor,
  type TransformState,
} from '../types/embroidery';
import { StitchCanvas } from './StitchCanvas';

interface ConverterStudioProps {
  t: Translations;
  locale: Locale;
  queue: BatchQueueItem[];
  setQueue: React.Dispatch<React.SetStateAction<BatchQueueItem[]>>;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  onAddHistory: (entries: HistoryEntry[]) => void;
  onToast: (message: string) => void;
}

export function ConverterStudio({
  t,
  locale,
  queue,
  setQueue,
  activeId,
  setActiveId,
  onAddHistory,
  onToast,
}: ConverterStudioProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'transform' | 'threads' | 'export'>('transform');

  // Simulator controls
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(3);
  const [playbackIndex, setPlaybackIndex] = useState<number | undefined>(undefined);
  const [showJumps, setShowJumps] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [selectedHoop, setSelectedHoop] = useState<HoopSize | null>(STANDARD_HOOPS[0]);
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [hiddenColors, setHiddenColors] = useState<Set<number>>(new Set());
  const [activeSwatchStop, setActiveSwatchStop] = useState<number | null>(null);
  const [isBundlingZip, setIsBundlingZip] = useState(false);

  const activeItem = useMemo(
    () => queue.find((item) => item.id === activeId) ?? queue[0] ?? null,
    [queue, activeId]
  );

  // Reset transient canvas state when switching active design
  useEffect(() => {
    setIsPlaying(false);
    setPlaybackIndex(undefined);
    setHiddenColors(new Set());
    setActiveSwatchStop(null);
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  }, [activeItem?.id]);

  // Animation loop for live stitch simulator
  useEffect(() => {
    if (!isPlaying || !activeItem) return;
    const total = activeItem.currentDesign.stitches.length;
    if (total === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setPlaybackIndex(total);
      setIsPlaying(false);
      return;
    }

    let rafId = 0;
    const stepPerFrame = Math.max(2, Math.round(playbackSpeed * 7));

    const tick = () => {
      setPlaybackIndex((prev) => {
        const current = prev === undefined || prev >= total ? 0 : prev;
        const next = current + stepPerFrame;
        if (next >= total) {
          setIsPlaying(false);
          return total;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeItem, playbackSpeed]);

  const handleFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const added: BatchQueueItem[] = [];
    const errors: string[] = [];

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!SUPPORTED_INPUT_EXTENSIONS.includes(ext)) {
        errors.push(`${file.name} (.${ext || '?'})`);
        continue;
      }
      try {
        const buffer = await file.arrayBuffer();
        const design = parseEmbroideryFile(buffer, file.name);
        const transforms = getDefaultTransforms();
        const colors = design.colors.map((c) => ({ ...c }));
        const item: BatchQueueItem = {
          id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name,
          fileSize: file.size,
          originalDesign: design,
          currentDesign: applyTransforms(design, transforms, colors),
          transforms,
          colorOverrides: colors,
          targetFormats: [design.sourceFormat === 'DST' ? 'PES' : 'DST'],
          status: 'ready',
        };
        added.push(item);
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : t.converter.parseError}`
        );
      }
    }

    if (errors.length > 0) {
      setUploadError(`${t.converter.parseError}: ${errors.join(' · ')}`);
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
      setActiveId(added[0].id);
    }
  };

  const handleLoadSample = () => {
    setUploadError(null);
    const sample = CATALOG_ITEMS[0];
    const design = generateCatalogDesign(sample.generatorKey);
    const transforms = getDefaultTransforms();
    const colors = design.colors.map((c) => ({ ...c }));
    const item: BatchQueueItem = {
      id: `q_sample_${Date.now().toString(36)}`,
      fileName: `${sample.slug}.pes`,
      fileSize: design.stitches.length * 3,
      originalDesign: design,
      currentDesign: applyTransforms(design, transforms, colors),
      transforms,
      colorOverrides: colors,
      targetFormats: ['DST', 'PES'],
      status: 'ready',
    };
    setQueue((prev) => [...prev, item]);
    setActiveId(item.id);
    onToast(`${t.toast.loadedStudio}: ${sample.title[locale]}`);
  };

  const updateActiveItem = (updater: (item: BatchQueueItem) => BatchQueueItem) => {
    if (!activeItem) return;
    setQueue((prev) => prev.map((it) => (it.id === activeItem.id ? updater(it) : it)));
  };

  const updateTransforms = (patch: Partial<TransformState>) => {
    updateActiveItem((it) => {
      const nextTransforms = { ...it.transforms, ...patch };
      return {
        ...it,
        transforms: nextTransforms,
        currentDesign: applyTransforms(it.originalDesign, nextTransforms, it.colorOverrides),
      };
    });
  };

  const updateColor = (idx: number, nextColor: ThreadColor) => {
    updateActiveItem((it) => {
      const nextColors = it.colorOverrides.map((c, i) => (i === idx ? { ...nextColor } : c));
      return {
        ...it,
        colorOverrides: nextColors,
        currentDesign: applyTransforms(it.originalDesign, it.transforms, nextColors),
      };
    });
  };

  const resetColors = () => {
    updateActiveItem((it) => {
      const origColors = it.originalDesign.colors.map((c) => ({ ...c }));
      return {
        ...it,
        colorOverrides: origColors,
        currentDesign: applyTransforms(it.originalDesign, it.transforms, origColors),
      };
    });
  };

  const toggleFormat = (fmt: ExportFormat) => {
    updateActiveItem((it) => {
      const exists = it.targetFormats.includes(fmt);
      const next = exists
        ? it.targetFormats.length > 1
          ? it.targetFormats.filter((f) => f !== fmt)
          : it.targetFormats
        : [...it.targetFormats, fmt];
      return { ...it, targetFormats: next };
    });
  };

  const applyFormatsToAll = () => {
    if (!activeItem) return;
    const formats = [...activeItem.targetFormats];
    setQueue((prev) => prev.map((it) => ({ ...it, targetFormats: formats })));
    onToast(`${formats.join(', ')} → ${queue.length} ${t.converter.filesCount}`);
  };

  const recordHistoryForItem = (item: BatchQueueItem, fmt: ExportFormat): HistoryEntry => {
    let dstPayloadBase64: string | undefined;
    try {
      const dstBytes = exportEmbroideryFormat(item.currentDesign, 'DST');
      if (dstBytes.length <= 160000) {
        dstPayloadBase64 = bytesToBase64(dstBytes);
      }
    } catch {
      dstPayloadBase64 = undefined;
    }

    return {
      id: `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      fileName: item.currentDesign.name,
      sourceFormat: item.originalDesign.sourceFormat,
      targetFormat: fmt,
      widthMm: item.currentDesign.bounds.widthMm,
      heightMm: item.currentDesign.bounds.heightMm,
      stitchCount: item.currentDesign.stitchCount,
      colorCount: item.currentDesign.colors.length,
      transformsSummary: summarizeTransforms(item.transforms),
      dstPayloadBase64,
      savedColors: item.currentDesign.colors.map((c) => ({ ...c })),
    };
  };

  const handleDownloadActive = () => {
    if (!activeItem) return;
    const fmt = activeItem.targetFormats[0] ?? 'DST';
    const bytes = exportEmbroideryFormat(activeItem.currentDesign, fmt);
    const outName = `${sanitizeBaseName(activeItem.currentDesign.name)}.${fmt.toLowerCase()}`;
    triggerDownload(bytes, outName, getMimeType(fmt));
    onAddHistory([recordHistoryForItem(activeItem, fmt)]);
    setQueue((prev) =>
      prev.map((it) => (it.id === activeItem.id ? { ...it, status: 'done' } : it))
    );
    onToast(`${t.toast.downloaded}: ${outName}`);
  };

  const handleBatchZip = async () => {
    if (queue.length === 0) return;
    setIsBundlingZip(true);
    try {
      await downloadBatchZip(
        queue.map((it) => ({
          design: it.currentDesign,
          formats: it.targetFormats.length > 0 ? it.targetFormats : ['DST'],
        })),
        'FilAtelier_converted_batch.zip'
      );
      const historyEntries: HistoryEntry[] = [];
      for (const it of queue) {
        for (const fmt of it.targetFormats.length > 0 ? it.targetFormats : (['DST'] as ExportFormat[])) {
          historyEntries.push(recordHistoryForItem(it, fmt));
        }
      }
      onAddHistory(historyEntries);
      setQueue((prev) => prev.map((it) => ({ ...it, status: 'done' })));
      onToast(t.toast.zipReady);
    } finally {
      setIsBundlingZip(false);
    }
  };

  const handleRemoveQueueItem = (id: string) => {
    setQueue((prev) => {
      const next = prev.filter((it) => it.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleTogglePlay = () => {
    if (!activeItem) return;
    const total = activeItem.currentDesign.stitches.length;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (playbackIndex === undefined || playbackIndex >= total) {
        setPlaybackIndex(0);
      }
      setIsPlaying(true);
    }
  };

  const handleTargetWidthChange = (mmStr: string) => {
    if (!activeItem) return;
    const mm = parseFloat(mmStr);
    if (!Number.isFinite(mm) || mm < 5 || mm > 500) return;
    const origW = Math.max(1, activeItem.originalDesign.bounds.widthMm);
    const nextScaleX = mm / origW;
    updateTransforms({
      scaleX: nextScaleX,
      scaleY: activeItem.transforms.aspectLocked ? nextScaleX : activeItem.transforms.scaleY,
    });
  };

  const handleTargetHeightChange = (mmStr: string) => {
    if (!activeItem) return;
    const mm = parseFloat(mmStr);
    if (!Number.isFinite(mm) || mm < 5 || mm > 500) return;
    const origH = Math.max(1, activeItem.originalDesign.bounds.heightMm);
    const nextScaleY = mm / origH;
    updateTransforms({
      scaleY: nextScaleY,
      scaleX: activeItem.transforms.aspectLocked ? nextScaleY : activeItem.transforms.scaleX,
    });
  };

  const hoopFit = useMemo(() => {
    if (!activeItem || !selectedHoop) return null;
    return checkHoopFit(activeItem.currentDesign.bounds, selectedHoop);
  }, [activeItem, selectedHoop]);

  const avgSpacingMm = useMemo(() => {
    if (!activeItem) return 0;
    return computeAverageStitchSpacingMm(activeItem.currentDesign.stitches);
  }, [activeItem]);

  const totalStitches = activeItem?.currentDesign.stitches.length ?? 0;
  const displayProgress = playbackIndex ?? totalStitches;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in">
      {/* Studio Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 text-balance">
            {t.converter.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-600 max-w-2xl">
            {t.converter.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pes,.dst,.jef,.exp,.vp3,.pec,.xxx"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {t.converter.browseFiles}
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.converter.loadSample}
          </button>
        </div>
      </div>

      {/* Inline Drop Error */}
      {uploadError && (
        <div className="mt-4 flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {uploadError}
          </span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-xs font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Dropzone Empty State */}
      {!activeItem ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
          }}
          className={`mt-8 rounded-xl border-2 border-dashed p-12 sm:p-20 text-center transition-colors ${
            isDragging
              ? 'border-[#1E3A8A] bg-[#EFF6FF]'
              : 'border-zinc-300 bg-white hover:border-zinc-400'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-xl bg-zinc-100 flex items-center justify-center text-[#1E3A8A]">
            <Upload className="w-6 h-6" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-medium text-zinc-900">
            {t.converter.dropTitle}
          </h2>
          <p className="mt-2 text-sm text-zinc-500 max-w-md mx-auto">
            {t.converter.dropHint}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              {t.converter.browseFiles}
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
            >
              {t.converter.loadSample}
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
          }}
          className={`mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start ${
            isDragging ? 'ring-2 ring-[#1E3A8A] rounded-xl' : ''
          }`}
        >
          {/* Left Column: Batch Queue + Stats + Canvas */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {/* Compact Batch Queue Bar */}
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-zinc-100">
                <div className="text-sm font-medium text-zinc-900">
                  {t.converter.batchQueue}{' '}
                  <span className="text-zinc-500 font-mono tabular-nums text-xs">
                    · {queue.length} {t.converter.filesCount}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-medium text-[#1E3A8A] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + {t.converter.addMore}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQueue([]);
                      setActiveId(null);
                    }}
                    className="text-zinc-500 hover:text-red-700 whitespace-nowrap cursor-pointer"
                  >
                    {t.converter.clearQueue}
                  </button>
                </div>
              </div>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {queue.map((item) => {
                  const isActive = item.id === activeItem.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setActiveId(item.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setActiveId(item.id);
                      }}
                      className={`group flex items-center gap-3 px-3 py-2 rounded-lg border shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#1E3A8A] bg-[#EFF6FF]/60 text-zinc-900'
                          : 'border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate max-w-[140px]">
                          {item.currentDesign.name}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-zinc-500">
                          {item.originalDesign.sourceFormat} → {item.targetFormats.join('/')}
                          {item.status === 'done' && (
                            <span className="ms-1.5 text-emerald-700 font-sans font-medium">
                              ✓
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveQueueItem(item.id);
                        }}
                        aria-label={t.bag.remove}
                        className="p-1 text-zinc-400 hover:text-red-600 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Key Metrics Strip (unboxed tabular figures) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-5 py-3.5 bg-white border border-zinc-200 rounded-xl">
              <div>
                <div className="text-xs text-zinc-500">{t.converter.stats.dimensions}</div>
                <div className="mt-0.5 text-sm font-mono font-medium tabular-nums text-zinc-900">
                  {activeItem.currentDesign.bounds.widthMm.toFixed(1)} ×{' '}
                  {activeItem.currentDesign.bounds.heightMm.toFixed(1)} mm
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">{t.converter.stats.stitches}</div>
                <div className="mt-0.5 text-sm font-mono font-medium tabular-nums text-zinc-900">
                  {activeItem.currentDesign.stitchCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">{t.converter.stats.jumps}</div>
                <div className="mt-0.5 text-sm font-mono font-medium tabular-nums text-zinc-900">
                  {activeItem.currentDesign.jumpCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">{t.converter.stats.colors}</div>
                <div className="mt-0.5 text-sm font-mono font-medium tabular-nums text-zinc-900">
                  {activeItem.currentDesign.colors.length}
                </div>
              </div>
            </div>

            {/* Interactive Stitch Simulator Canvas Card */}
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col">
              {/* Canvas Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-zinc-200 bg-zinc-50/70">
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-zinc-500 whitespace-nowrap">
                    {t.converter.canvas.hoop}
                  </label>
                  <select
                    value={selectedHoop?.id ?? 'none'}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedHoop(
                        val === 'none'
                          ? null
                          : STANDARD_HOOPS.find((h) => h.id === val) ?? null
                      );
                    }}
                    className="h-8 px-2 text-xs font-mono rounded-md border border-zinc-300 bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
                  >
                    <option value="none">{t.converter.canvas.noHoop}</option>
                    {STANDARD_HOOPS.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                  {hoopFit && (
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        hoopFit.fits
                          ? 'text-emerald-700'
                          : hoopFit.rotatedFits
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      ·{' '}
                      {hoopFit.fits
                        ? t.converter.canvas.fitsHoop
                        : hoopFit.rotatedFits
                        ? t.converter.canvas.rotatedFits
                        : t.converter.canvas.exceedsHoop}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowJumps((v) => !v)}
                    className={`px-2.5 h-8 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      showJumps
                        ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {t.converter.canvas.jumps}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGrid((v) => !v)}
                    aria-label={t.converter.canvas.grid}
                    className={`inline-flex items-center gap-1 px-2.5 h-8 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      showGrid
                        ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" />
                    {t.converter.canvas.grid}
                  </button>
                  <div className="h-4 w-px bg-zinc-200 mx-0.5" />
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.4, Number((z / 1.2).toFixed(2))))}
                    aria-label={t.converter.canvas.zoomOut}
                    className="p-1.5 h-8 w-8 flex items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-600 w-10 text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(6, Number((z * 1.2).toFixed(2))))}
                    aria-label={t.converter.canvas.zoomIn}
                    className="p-1.5 h-8 w-8 flex items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPanOffset({ x: 0, y: 0 });
                    }}
                    aria-label={t.converter.canvas.fit}
                    className="p-1.5 h-8 w-8 flex items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Canvas Area */}
              <div className="h-[420px] sm:h-[460px] w-full">
                <StitchCanvas
                  design={activeItem.currentDesign}
                  playbackLimit={playbackIndex}
                  showJumps={showJumps}
                  showGrid={showGrid}
                  selectedHoop={selectedHoop}
                  hiddenColors={hiddenColors}
                  zoom={zoom}
                  panOffset={panOffset}
                  onPanChange={setPanOffset}
                  onZoomChange={setZoom}
                />
              </div>

              {/* Simulator Timeline Bar */}
              <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-t border-zinc-200 bg-zinc-50/70">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[#1E3A8A] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? t.converter.canvas.pause : t.converter.canvas.play}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlaybackIndex(0);
                  }}
                  aria-label={t.converter.canvas.reset}
                  className="p-2 h-9 w-9 flex items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <div className="flex-1 min-w-[140px] flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, totalStitches)}
                    value={displayProgress}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setPlaybackIndex(Number(e.target.value));
                    }}
                    className="w-full accent-[#1E3A8A] cursor-pointer"
                    aria-label={t.converter.canvas.stitchProgress}
                  />
                  <span className="text-xs font-mono tabular-nums text-zinc-600 whitespace-nowrap">
                    {displayProgress.toLocaleString()} / {totalStitches.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs shrink-0">
                  <span className="text-zinc-500">{t.converter.canvas.speed}</span>
                  {[1, 3, 6, 10].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setPlaybackSpeed(s)}
                      className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                        playbackSpeed === s
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Inspector Tabs (Transform / Threads / Export) */}
          <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col">
            {/* Segmented Tab Switcher */}
            <div className="grid grid-cols-3 border-b border-zinc-200 bg-zinc-50/70 p-1 gap-1">
              {(['transform', 'threads', 'export'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setInspectorTab(tab)}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    inspectorTab === tab
                      ? 'bg-white text-zinc-900 shadow-xs border border-zinc-200/80'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {t.converter.tabs[tab]}
                </button>
              ))}
            </div>

            <div className="p-5 flex flex-col gap-5">
              {/* TAB: TRANSFORM */}
              {inspectorTab === 'transform' && (
                <>
                  {/* Rotation */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-zinc-700">
                        {t.converter.transform.rotation}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-zinc-500">
                        {((activeItem.transforms.rotationDeg % 360) + 360) % 360}°
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateTransforms({ rotationDeg: activeItem.transforms.rotationDeg - 90 })
                        }
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t.converter.transform.rotateLeft}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTransforms({ rotationDeg: activeItem.transforms.rotationDeg + 90 })
                        }
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        {t.converter.transform.rotateRight}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={activeItem.transforms.rotationDeg}
                      onChange={(e) => updateTransforms({ rotationDeg: Number(e.target.value) })}
                      className="mt-3 w-full accent-[#1E3A8A] cursor-pointer"
                    />
                  </div>

                  {/* Mirror */}
                  <div className="pt-4 border-t border-zinc-100 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateTransforms({ mirrorX: !activeItem.transforms.mirrorX })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        activeItem.transforms.mirrorX
                          ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                      }`}
                    >
                      <FlipHorizontal className="w-3.5 h-3.5" />
                      {t.converter.transform.flipHorizontal}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTransforms({ mirrorY: !activeItem.transforms.mirrorY })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        activeItem.transforms.mirrorY
                          ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                      }`}
                    >
                      <FlipVertical className="w-3.5 h-3.5" />
                      {t.converter.transform.flipVertical}
                    </button>
                  </div>

                  {/* Resize & Scale */}
                  <div className="pt-4 border-t border-zinc-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-700">
                        {t.converter.transform.resize}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateTransforms({ aspectLocked: !activeItem.transforms.aspectLocked })
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-zinc-600 hover:text-zinc-900 cursor-pointer"
                      >
                        {activeItem.transforms.aspectLocked ? (
                          <Lock className="w-3 h-3 text-[#1E3A8A]" />
                        ) : (
                          <Unlock className="w-3 h-3" />
                        )}
                        {t.converter.transform.lockAspect}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-zinc-500 mb-1">
                          {t.converter.transform.widthMm}
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={500}
                          step={1}
                          value={Number(activeItem.currentDesign.bounds.widthMm.toFixed(1))}
                          onChange={(e) => handleTargetWidthChange(e.target.value)}
                          className="w-full h-9 px-2.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-500 mb-1">
                          {t.converter.transform.heightMm}
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={500}
                          step={1}
                          value={Number(activeItem.currentDesign.bounds.heightMm.toFixed(1))}
                          onChange={(e) => handleTargetHeightChange(e.target.value)}
                          className="w-full h-9 px-2.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-1">
                        <span>{t.converter.transform.scalePercent}</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(activeItem.transforms.scaleX * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={200}
                        step={5}
                        value={Math.round(activeItem.transforms.scaleX * 100)}
                        onChange={(e) => {
                          const s = Number(e.target.value) / 100;
                          updateTransforms({
                            scaleX: s,
                            scaleY: activeItem.transforms.aspectLocked
                              ? s
                              : activeItem.transforms.scaleY,
                          });
                        }}
                        className="w-full accent-[#1E3A8A] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Stitch Density */}
                  <div className="pt-4 border-t border-zinc-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-700">
                        {t.converter.transform.density}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                          {Math.round((activeItem.transforms.density ?? 1) * 100)}%
                          {avgSpacingMm > 0
                            ? ` · ${avgSpacingMm.toFixed(2)} mm ${t.converter.transform.avgSpacing}`
                            : ''}
                        </span>
                        {Math.abs((activeItem.transforms.density ?? 1) - 1) > 0.005 && (
                          <button
                            type="button"
                            onClick={() => updateTransforms({ density: 1 })}
                            className="text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                          >
                            100%
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      step={5}
                      value={Math.round((activeItem.transforms.density ?? 1) * 100)}
                      onChange={(e) => updateTransforms({ density: Number(e.target.value) / 100 })}
                      aria-label={t.converter.transform.density}
                      className="w-full accent-[#1E3A8A] cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>{t.converter.transform.densityWider}</span>
                      <span>{t.converter.transform.densityTighter}</span>
                    </div>
                  </div>

                  {/* Center Origin & Reset */}
                  <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeItem.transforms.centerOrigin}
                        onChange={(e) => updateTransforms({ centerOrigin: e.target.checked })}
                        className="rounded accent-[#1E3A8A]"
                      />
                      {t.converter.transform.centerOrigin}
                    </label>
                    <button
                      type="button"
                      onClick={() => updateTransforms(getDefaultTransforms())}
                      className="text-xs font-medium text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
                    >
                      {t.converter.transform.resetAll}
                    </button>
                  </div>
                </>
              )}

              {/* TAB: THREADS */}
              {inspectorTab === 'threads' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium text-zinc-900">
                        {t.converter.threads.title}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {t.converter.threads.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg max-h-[300px] overflow-y-auto">
                    {activeItem.currentDesign.colors.map((color, idx) => {
                      const isHidden = hiddenColors.has(idx);
                      const isExpanded = activeSwatchStop === idx;
                      return (
                        <div key={idx} className="p-3 bg-white">
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveSwatchStop(isExpanded ? null : idx)
                              }
                              className="flex items-center gap-3 min-w-0 text-start cursor-pointer"
                            >
                              <span
                                className="w-6 h-6 rounded-md border border-zinc-300 shrink-0"
                                style={{ backgroundColor: color.hex }}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-zinc-900 truncate">
                                  {t.converter.threads.colorStop} {idx + 1} · {color.name}
                                </div>
                                <div className="text-[11px] font-mono text-zinc-500">
                                  {color.brand} #{color.code} · {color.hex}
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHiddenColors((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(idx)) next.delete(idx);
                                  else next.add(idx);
                                  return next;
                                });
                              }}
                              aria-label={
                                isHidden
                                  ? t.converter.threads.showLayer
                                  : t.converter.threads.hideLayer
                              }
                              className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded cursor-pointer"
                            >
                              {isHidden ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="mt-3 pt-3 border-t border-zinc-100 grid grid-cols-8 gap-1.5">
                              {ATELIER_THREAD_SWATCHES.map((sw) => (
                                <button
                                  key={`${sw.brand}-${sw.code}`}
                                  type="button"
                                  title={`${sw.name} (#${sw.code})`}
                                  onClick={() => {
                                    updateColor(idx, sw);
                                    setActiveSwatchStop(null);
                                  }}
                                  className={`w-full aspect-square rounded border cursor-pointer transition-transform hover:scale-110 ${
                                    sw.hex.toUpperCase() === color.hex.toUpperCase()
                                      ? 'border-zinc-900 ring-1 ring-zinc-900'
                                      : 'border-zinc-200'
                                  }`}
                                  style={{ backgroundColor: sw.hex }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={resetColors}
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
                  >
                    {t.converter.threads.resetColors}
                  </button>
                </div>
              )}

              {/* TAB: EXPORT */}
              {inspectorTab === 'export' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-700">
                      {t.converter.export.targetFormats}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveItem((it) => ({
                          ...it,
                          targetFormats: [...EXPORT_FORMATS],
                        }))
                      }
                      className="text-[11px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      {t.converter.export.selectAll}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {EXPORT_FORMATS.map((fmt) => {
                      const selected = activeItem.targetFormats.includes(fmt);
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => toggleFormat(fmt)}
                          className={`inline-flex items-center justify-center gap-1 py-2 px-2.5 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                              : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                          {fmt}
                        </button>
                      );
                    })}
                  </div>

                  {queue.length > 1 && (
                    <button
                      type="button"
                      onClick={applyFormatsToAll}
                      className="text-xs font-medium text-zinc-600 hover:text-zinc-900 underline cursor-pointer"
                    >
                      {t.converter.export.applyToAll}
                    </button>
                  )}

                  <div className="pt-4 border-t border-zinc-100 space-y-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadActive}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      {t.converter.export.singleDownload} ({activeItem.targetFormats[0]})
                    </button>
                    <button
                      type="button"
                      disabled={isBundlingZip}
                      onClick={handleBatchZip}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <FolderArchive className="w-4 h-4" />
                      {isBundlingZip
                        ? t.converter.export.exporting
                        : `${t.converter.export.batchZip} (${queue.length})`}
                    </button>
                  </div>

                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    {t.converter.export.savedNotice}
                  </p>
                </div>
              )}

              {/* Persistent quick export footer on Transform/Threads tabs so primary action stays obvious */}
              {inspectorTab !== 'export' && (
                <div className="pt-4 border-t border-zinc-200 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadActive}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {activeItem.targetFormats[0]}
                  </button>
                  <button
                    type="button"
                    disabled={isBundlingZip}
                    onClick={handleBatchZip}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FolderArchive className="w-3.5 h-3.5" />
                    ZIP
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
