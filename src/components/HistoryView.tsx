import { useMemo, useState } from 'react';
import { Download, FolderOpen, Search, Trash2 } from 'lucide-react';
import { generateCatalogDesign } from '../embroidery/patternGenerators';
import { base64ToArrayBuffer, parseEmbroideryFile } from '../embroidery/parsers';
import {
  exportEmbroideryFormat,
  getMimeType,
  sanitizeBaseName,
  triggerDownload,
} from '../embroidery/writers';
import type { Translations } from '../i18n/translations';
import type { EmbroideryDesign, HistoryEntry } from '../types/embroidery';

interface HistoryViewProps {
  t: Translations;
  entries: HistoryEntry[];
  onOpenDesign: (design: EmbroideryDesign, fileName: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onGoConverter: () => void;
  onToast: (message: string) => void;
}

export function HistoryView({
  t,
  entries,
  onOpenDesign,
  onDeleteEntry,
  onClearAll,
  onGoConverter,
  onToast,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.fileName.toLowerCase().includes(q) ||
        e.sourceFormat.toLowerCase().includes(q) ||
        e.targetFormat.toLowerCase().includes(q)
    );
  }, [entries, query]);

  const reconstructDesign = (entry: HistoryEntry): EmbroideryDesign | null => {
    if (entry.catalogGeneratorKey) {
      const d = generateCatalogDesign(entry.catalogGeneratorKey);
      if (entry.savedColors && entry.savedColors.length >= d.colors.length) {
        d.colors = entry.savedColors.map((c) => ({ ...c }));
      }
      return d;
    }
    if (entry.dstPayloadBase64) {
      try {
        const buf = base64ToArrayBuffer(entry.dstPayloadBase64);
        const d = parseEmbroideryFile(buf, `${entry.fileName}.dst`);
        d.name = entry.fileName;
        d.sourceFormat = entry.sourceFormat;
        if (entry.savedColors && entry.savedColors.length > 0) {
          d.colors = entry.savedColors.map((c) => ({ ...c }));
        }
        return d;
      } catch {
        return null;
      }
    }
    return null;
  };

  const handleRedownload = (entry: HistoryEntry) => {
    const d = reconstructDesign(entry);
    if (!d) {
      onToast(t.history.unavailablePayload);
      return;
    }
    const bytes = exportEmbroideryFormat(d, entry.targetFormat);
    const outName = `${sanitizeBaseName(entry.fileName)}.${entry.targetFormat.toLowerCase()}`;
    triggerDownload(bytes, outName, getMimeType(entry.targetFormat));
    onToast(`${t.toast.downloaded}: ${outName}`);
  };

  const handleReopen = (entry: HistoryEntry) => {
    const d = reconstructDesign(entry);
    if (!d) {
      onToast(t.history.unavailablePayload);
      return;
    }
    onOpenDesign(d, `${sanitizeBaseName(entry.fileName)}.${entry.sourceFormat.toLowerCase()}`);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
            {t.history.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-600 max-w-2xl">
            {t.history.subtitle}
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="relative w-60">
              <Search className="w-4 h-4 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.history.searchPlaceholder}
                className="w-full h-9 ps-9 pe-3 text-xs rounded-lg border border-zinc-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
              />
            </div>
            <button
              type="button"
              onClick={onClearAll}
              className="px-3.5 h-9 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:text-red-700 hover:border-red-200 whitespace-nowrap cursor-pointer"
            >
              {t.history.clearAll}
            </button>
          </div>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="mt-8 py-20 px-6 bg-white border border-zinc-200 rounded-xl text-center">
          <h2 className="font-display text-2xl font-medium text-zinc-900">
            {t.history.emptyTitle}
          </h2>
          <p className="mt-2 text-sm text-zinc-500 max-w-md mx-auto">
            {t.history.emptyBody}
          </p>
          <button
            type="button"
            onClick={onGoConverter}
            className="mt-6 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            {t.history.startConverting}
          </button>
        </div>
      ) : (
        <div className="mt-6 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-600">
                  <th className="py-3 px-4 text-start">{t.history.colFile}</th>
                  <th className="py-3 px-4 text-start">{t.history.colRoute}</th>
                  <th className="py-3 px-4 text-end">{t.history.colSize}</th>
                  <th className="py-3 px-4 text-end">{t.history.colStitches}</th>
                  <th className="py-3 px-4 text-start">{t.history.colTransforms}</th>
                  <th className="py-3 px-4 text-start">{t.history.colDate}</th>
                  <th className="py-3 px-4 text-end">{t.history.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filtered.map((entry) => {
                  const hasData = Boolean(entry.catalogGeneratorKey || entry.dstPayloadBase64);
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-zinc-50/60 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-zinc-900 whitespace-nowrap">
                        {entry.fileName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-zinc-700 whitespace-nowrap">
                        {entry.sourceFormat} → {entry.targetFormat}
                      </td>
                      <td className="py-3 px-4 text-end font-mono text-xs tabular-nums text-zinc-700 whitespace-nowrap">
                        {entry.widthMm.toFixed(1)} × {entry.heightMm.toFixed(1)}
                      </td>
                      <td className="py-3 px-4 text-end font-mono text-xs tabular-nums text-zinc-700 whitespace-nowrap">
                        {entry.stitchCount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500 whitespace-nowrap">
                        {entry.transformsSummary}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-zinc-500 whitespace-nowrap">
                        {new Date(entry.timestamp).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {hasData && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRedownload(entry)}
                                title={t.history.redownload}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                {t.history.redownload}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReopen(entry)}
                                title={t.history.reopen}
                                className="p-1.5 text-zinc-600 hover:text-[#1E3A8A] rounded-md hover:bg-zinc-100 cursor-pointer"
                              >
                                <FolderOpen className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            aria-label={t.history.delete}
                            className="p-1.5 text-zinc-400 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
