import { useState } from 'react';
import { CheckCircle2, Download, FolderArchive, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  downloadBatchZip,
  exportEmbroideryFormat,
  getMimeType,
  sanitizeBaseName,
  triggerDownload,
} from '../embroidery/writers';
import type { Translations } from '../i18n/translations';
import {
  type CartItem,
  type CatalogItem,
  type EmbroideryDesign,
  EXPORT_FORMATS,
  type ExportFormat,
  type Locale,
  type OrderReceipt,
} from '../types/embroidery';

interface BagDrawerProps {
  isOpen: boolean;
  t: Translations;
  locale: Locale;
  items: CartItem[];
  catalogItems: CatalogItem[];
  catalogDesigns: Record<string, EmbroideryDesign>;
  receipt: OrderReceipt | null;
  onClose: () => void;
  onUpdateFormat: (catalogId: string, format: ExportFormat) => void;
  onRemoveItem: (catalogId: string) => void;
  onCheckout: (email: string) => void;
  onResetReceipt: () => void;
  onBrowseCatalog: () => void;
  onToast: (message: string) => void;
}

export function BagDrawer({
  isOpen,
  t,
  locale,
  items,
  catalogItems,
  catalogDesigns,
  receipt,
  onClose,
  onUpdateFormat,
  onRemoveItem,
  onCheckout,
  onResetReceipt,
  onBrowseCatalog,
  onToast,
}: BagDrawerProps) {
  const [email, setEmail] = useState('');
  const [isZipping, setIsZipping] = useState(false);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, ci) => {
    const found = catalogItems.find((c) => c.id === ci.catalogId);
    return sum + (found?.price ?? 0);
  }, 0);

  const handleDownloadSingle = (catalogId: string, format: ExportFormat) => {
    const item = catalogItems.find((c) => c.id === catalogId);
    if (!item) return;
    const design = catalogDesigns[item.generatorKey];
    const bytes = exportEmbroideryFormat(design, format);
    const outName = `${sanitizeBaseName(design.name)}.${format.toLowerCase()}`;
    triggerDownload(bytes, outName, getMimeType(format));
    onToast(`${t.toast.downloaded}: ${outName}`);
  };

  const handleDownloadReceiptZip = async () => {
    if (!receipt) return;
    setIsZipping(true);
    try {
      const entries = receipt.items
        .map((ri) => {
          const item = catalogItems.find((c) => c.id === ri.catalogId);
          if (!item) return null;
          return {
            design: catalogDesigns[item.generatorKey],
            formats: [ri.format],
          };
        })
        .filter(Boolean) as Array<{ design: EmbroideryDesign; formats: ExportFormat[] }>;
      await downloadBatchZip(entries, `FilAtelier_${receipt.orderNumber}.zip`);
      onToast(t.toast.zipReady);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md h-full bg-white border-s border-zinc-200 shadow-2xl flex flex-col animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <h2 className="font-display text-xl font-semibold text-zinc-900">
            {t.bag.title}
            {!receipt && items.length > 0 && (
              <span className="ms-2 text-sm font-mono text-zinc-500">({items.length})</span>
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Post-Order Receipt View */}
        {receipt ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {t.bag.orderConfirmed}
              </div>
              <div className="mt-1 text-xs font-mono">
                {t.bag.orderNumber} #{receipt.orderNumber} · ${receipt.total.toFixed(2)}
              </div>
            </div>

            <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-xl overflow-hidden">
              {receipt.items.map((ri) => {
                const item = catalogItems.find((c) => c.id === ri.catalogId);
                if (!item) return null;
                return (
                  <div
                    key={ri.catalogId}
                    className="p-4 bg-white flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-zinc-900 truncate">
                        {item.title[locale]}
                      </div>
                      <div className="text-xs font-mono text-zinc-500">{ri.format}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadSingle(ri.catalogId, ri.format)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t.bag.downloadNow}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={isZipping}
              onClick={handleDownloadReceiptZip}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-60"
            >
              <FolderArchive className="w-4 h-4" />
              {t.bag.downloadAllZip}
            </button>

            <button
              type="button"
              onClick={() => {
                onResetReceipt();
                onBrowseCatalog();
                onClose();
              }}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-lg border border-zinc-300 text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              {t.bag.continueShopping}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-zinc-900">
              {t.bag.emptyTitle}
            </h3>
            <p className="mt-1.5 text-sm text-zinc-500 max-w-xs">
              {t.bag.emptyBody}
            </p>
            <button
              type="button"
              onClick={() => {
                onBrowseCatalog();
                onClose();
              }}
              className="mt-6 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              {t.bag.browseCatalog}
            </button>
          </div>
        ) : (
          <>
            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 px-6">
              {items.map((ci) => {
                const item = catalogItems.find((c) => c.id === ci.catalogId);
                if (!item) return null;
                return (
                  <div key={ci.catalogId} className="py-4 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-900 truncate">
                          {item.title[locale]}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {t.catalog.categories[item.category]}
                        </div>
                      </div>
                      <div className="text-sm font-mono font-medium tabular-nums text-zinc-900 shrink-0">
                        ${item.price.toFixed(2)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-zinc-500">{t.bag.formatLabel}</span>
                        <select
                          value={ci.format}
                          onChange={(e) =>
                            onUpdateFormat(ci.catalogId, e.target.value as ExportFormat)
                          }
                          className="h-7 px-2 font-mono text-xs rounded border border-zinc-300 bg-white text-zinc-800"
                        >
                          {EXPORT_FORMATS.map((fmt) => (
                            <option key={fmt} value={fmt}>
                              {fmt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(ci.catalogId)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {t.bag.remove}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Checkout Module */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCheckout(email.trim() || 'atelier@local.demo');
              }}
              className="border-t border-zinc-200 p-6 bg-zinc-50/70 space-y-4"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-600">{t.bag.subtotal}</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-zinc-900">
                  ${subtotal.toFixed(2)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t.bag.emailLabel}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.bag.emailPlaceholder}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                {t.bag.checkoutButton}
              </button>

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                {t.bag.demoNote}
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
