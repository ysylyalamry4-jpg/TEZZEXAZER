import { useEffect, useState } from 'react';
import { ExternalLink, SlidersHorizontal, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type {
  CatalogItem,
  EmbroideryDesign,
  ExportFormat,
  Locale,
} from '../types/embroidery';
import { StitchCanvas } from './StitchCanvas';

interface ProductDetailModalProps {
  item: CatalogItem | null;
  design: EmbroideryDesign | null;
  t: Translations;
  locale: Locale;
  isInBag: boolean;
  onClose: () => void;
  onAddToBag: (item: CatalogItem, format: ExportFormat) => void;
  onOpenInConverter: (item: CatalogItem) => void;
}

export function ProductDetailModal({
  item,
  design,
  t,
  locale,
  isInBag,
  onClose,
  onAddToBag,
  onOpenInConverter,
}: ProductDetailModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('PES');
  const [viewMode, setViewMode] = useState<'photo' | 'stitches'>('photo');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!item) return;
    setSelectedFormat(item.recommendedFormats[0] ?? 'PES');
    setViewMode(item.imageUrl ? 'photo' : 'stitches');
    setImgFailed(false);
  }, [item]);

  if (!item || !design) return null;

  const canShowPhoto = Boolean(item.imageUrl) && !imgFailed;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white border border-zinc-200 rounded-xl shadow-xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Gallery Panel */}
          <div className="md:col-span-6 bg-zinc-50 border-b md:border-b-0 md:border-e border-zinc-200 p-5 flex flex-col gap-4">
            <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden border border-zinc-200 bg-white">
              {viewMode === 'photo' && canShowPhoto ? (
                <img
                  src={item.imageUrl}
                  alt={item.title[locale]}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    setImgFailed(true);
                    setViewMode('stitches');
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <StitchCanvas design={design} compact backgroundColor="#FFFFFF" />
              )}
            </div>

            {canShowPhoto && (
              <div className="flex items-center gap-1.5 p-1 rounded-lg bg-zinc-200/70 self-start">
                <button
                  type="button"
                  onClick={() => setViewMode('photo')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'photo'
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {t.catalog.studioPhoto}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('stitches')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'stitches'
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {t.catalog.liveStitches}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {design.colors.map((c, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-600"
                >
                  <span
                    className="w-3 h-3 rounded-sm border border-zinc-300"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="md:col-span-6 p-6 flex flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-500">
                  {t.catalog.categories[item.category]}
                </div>
                <h2 className="mt-1 font-display text-2xl font-semibold text-zinc-900">
                  {item.title[locale]}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 text-xl font-mono font-semibold tabular-nums text-zinc-900">
              ${item.price.toFixed(2)}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-zinc-600">
              {item.description[locale]}
            </p>

            {/* Technical Specs */}
            <div className="mt-5 grid grid-cols-3 gap-3 py-3 border-y border-zinc-200 text-xs">
              <div>
                <div className="text-zinc-500">{t.converter.stats.dimensions}</div>
                <div className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900">
                  {design.bounds.widthMm.toFixed(0)} × {design.bounds.heightMm.toFixed(0)} mm
                </div>
              </div>
              <div>
                <div className="text-zinc-500">{t.converter.stats.stitches}</div>
                <div className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900">
                  {design.stitchCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">{t.converter.stats.colors}</div>
                <div className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900">
                  {design.colors.length}
                </div>
              </div>
            </div>

            {/* Recommended Hoops */}
            <div className="mt-4">
              <div className="text-xs font-medium text-zinc-700">
                {t.catalog.hoopCompatibility}
              </div>
              <div className="mt-1 text-xs font-mono text-zinc-600">
                {item.compatibleHoops.join(' · ')}
              </div>
            </div>

            {/* Primary Format Selector */}
            <div className="mt-5">
              <div className="text-xs font-medium text-zinc-700 mb-2">
                {t.catalog.chooseFormat}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {item.recommendedFormats.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setSelectedFormat(fmt)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer ${
                      selectedFormat === fmt
                        ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-6 pt-4 border-t border-zinc-100 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onAddToBag(item, selectedFormat);
                  onClose();
                }}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                {isInBag ? t.catalog.addedToBag : t.catalog.addToBag} — ${item.price.toFixed(2)} ({selectedFormat})
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenInConverter(item);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                {t.catalog.openInConverter}
              </button>
            </div>

            <p className="mt-4 text-[11px] text-zinc-500 leading-relaxed">
              {t.catalog.instantDownloadNote}
            </p>
            {item.sourceUrl && item.sourceUrl.startsWith('https://') && (
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline self-start"
              >
                {t.importer.openOriginal}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
