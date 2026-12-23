import { useEffect, useMemo, useRef, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { ConverterStudio } from './components/ConverterStudio';
import { EtsyImporterView } from './components/EtsyImporterView';
import { EtsyLibraryView } from './components/EtsyLibraryView';
import { FormatsView } from './components/FormatsView';
import { HistoryView } from './components/HistoryView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StorefrontHome } from './components/StorefrontHome';
import { CATALOG_ITEMS } from './data/catalog';
import { applyColorThemeToDesign } from './embroidery/colorThemes';
import { generateCatalogDesign } from './embroidery/patternGenerators';
import { parseEmbroideryFile } from './embroidery/parsers';
import { applyTransforms, getDefaultTransforms } from './embroidery/transforms';
import { base64ToBytes } from './embroidery/writers';
import { TRANSLATIONS } from './i18n/translations';
import type {
  ActiveView,
  BatchQueueItem,
  CartItem,
  CatalogItem,
  EmbroideryDesign,
  ExportFormat,
  HistoryEntry,
  Locale,
  OrderReceipt,
  SavedEtsyListing,
} from './types/embroidery';

const STORAGE_KEYS = {
  locale: 'filatelier_locale_v1',
  history: 'filatelier_history_v1',
  bag: 'filatelier_bag_v1',
  importedCatalog: 'filatelier_imported_catalog_v1',
  etsyLibrary: 'filatelier_etsy_library_v1',
  lastView: 'filatelier_last_view_v1',
};

const VALID_VIEWS: ActiveView[] = ['home', 'converter', 'import', 'library', 'history', 'formats'];

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.locale);
    return saved === 'fr' || saved === 'ar' ? saved : 'en';
  });
  const [view, setView] = useState<ActiveView>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.lastView) as ActiveView | null;
    return saved && VALID_VIEWS.includes(saved) ? saved : 'home';
  });
  const [queue, setQueue] = useState<BatchQueueItem[]>([]);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readJsonStorage<HistoryEntry[]>(STORAGE_KEYS.history, [])
  );
  const [bag, setBag] = useState<CartItem[]>(() =>
    readJsonStorage<CartItem[]>(STORAGE_KEYS.bag, [])
  );
  const [importedItems, setImportedItems] = useState<CatalogItem[]>(() =>
    readJsonStorage<CatalogItem[]>(STORAGE_KEYS.importedCatalog, [])
  );
  const [savedListings, setSavedListings] = useState<SavedEtsyListing[]>(() =>
    readJsonStorage<SavedEtsyListing[]>(STORAGE_KEYS.etsyLibrary, [])
  );
  const [studioInitialTab, setStudioInitialTab] = useState<'html' | 'drive' | 'url' | 'csv'>('html');
  const [realDesigns, setRealDesigns] = useState<Record<string, EmbroideryDesign>>(() => {
    const initial: Record<string, EmbroideryDesign> = {};
    const stored = readJsonStorage<SavedEtsyListing[]>(STORAGE_KEYS.etsyLibrary, []);
    for (const item of stored) {
      if (item.attachedDstBase64) {
        try {
          const bytes = base64ToBytes(item.attachedDstBase64);
          const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
          const parsed = parseEmbroideryFile(ab, item.attachedFileName || `${item.title.slice(0, 24)}.dst`);
          initial[item.id] = parsed;
        } catch {
          // ignore corrupted payload gracefully
        }
      }
    }
    return initial;
  });
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [inspectedItem, setInspectedItem] = useState<CatalogItem | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = TRANSLATIONS[locale];

  const allCatalogItems = useMemo(
    () => [...importedItems, ...CATALOG_ITEMS],
    [importedItems]
  );

  // Generate real stitch designs for all catalog entries once
  const catalogDesigns = useMemo<Record<string, EmbroideryDesign>>(() => {
    const map: Record<string, EmbroideryDesign> = {};
    for (const item of CATALOG_ITEMS) {
      map[item.generatorKey] = generateCatalogDesign(item.generatorKey);
    }
    return map;
  }, []);

  // Sync HTML dir/lang attributes for seamless Arabic RTL
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_KEYS.locale, locale);
  }, [locale]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.lastView, view);
    } catch {
      // ignore storage errors
    }
  }, [view]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(0, 60)));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bag, JSON.stringify(bag));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [bag]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.importedCatalog, JSON.stringify(importedItems));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [importedItems]);

  useEffect(() => {
    try {
      // Strip large ephemeral data URLs before persisting to localStorage
      const compact = savedListings.map((it) => ({
        ...it,
        realPreviewDataUrl:
          it.realPreviewDataUrl && it.realPreviewDataUrl.length < 180000
            ? it.realPreviewDataUrl
            : undefined,
      }));
      localStorage.setItem(STORAGE_KEYS.etsyLibrary, JSON.stringify(compact));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [savedListings]);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  const bagIds = useMemo(() => new Set(bag.map((b) => b.catalogId)), [bag]);
  const existingDriveIds = useMemo(() => {
    const set = new Set<string>();
    for (const it of savedListings) {
      if (it.driveFileId) set.add(it.driveFileId);
    }
    return set;
  }, [savedListings]);

  const handleAddToBag = (item: CatalogItem, format?: ExportFormat) => {
    const chosenFormat = format ?? item.recommendedFormats[0] ?? 'PES';
    setReceipt(null);
    setBag((prev) => {
      const existing = prev.find((b) => b.catalogId === item.id);
      if (existing) {
        return prev.map((b) =>
          b.catalogId === item.id ? { ...b, format: chosenFormat } : b
        );
      }
      return [...prev, { catalogId: item.id, format: chosenFormat, addedAt: Date.now() }];
    });
    showToast(`${t.toast.addedBag}: ${item.title[locale]}`);
  };

  const handleUpdateBagFormat = (catalogId: string, format: ExportFormat) => {
    setBag((prev) =>
      prev.map((b) => (b.catalogId === catalogId ? { ...b, format } : b))
    );
  };

  const handleRemoveBagItem = (catalogId: string) => {
    setBag((prev) => prev.filter((b) => b.catalogId !== catalogId));
  };

  const handleCheckout = (email: string) => {
    const total = bag.reduce((sum, ci) => {
      const found = allCatalogItems.find((c) => c.id === ci.catalogId);
      return sum + (found?.price ?? 0);
    }, 0);
    const orderNumber = `FA-${Math.floor(1000 + Math.random() * 9000)}`;
    const newReceipt: OrderReceipt = {
      orderNumber,
      createdAt: Date.now(),
      email,
      items: [...bag],
      total,
    };

    // Record purchased catalog items into local history so users can always re-download
    const historyAdditions: HistoryEntry[] = bag
      .map((ci) => {
        const item = allCatalogItems.find((c) => c.id === ci.catalogId);
        if (!item) return null;
        const d = catalogDesigns[item.generatorKey];
        return {
          id: `h_ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          fileName: item.title.en,
          sourceFormat: 'PES' as const,
          targetFormat: ci.format,
          widthMm: d.bounds.widthMm,
          heightMm: d.bounds.heightMm,
          stitchCount: d.stitchCount,
          colorCount: d.colors.length,
          transformsSummary: `Order #${orderNumber}`,
          catalogGeneratorKey: item.generatorKey,
          savedColors: d.colors.map((c) => ({ ...c })),
        };
      })
      .filter(Boolean) as HistoryEntry[];

    setHistory((prev) => [...historyAdditions, ...prev]);
    setReceipt(newReceipt);
    setBag([]);
  };

  const handleOpenCatalogInConverter = (item: CatalogItem) => {
    const design = catalogDesigns[item.generatorKey];
    const cloned: EmbroideryDesign = {
      ...design,
      id: `cat_open_${Date.now().toString(36)}`,
      name: item.title.en,
      stitches: design.stitches.map((s) => ({ ...s })),
      colors: design.colors.map((c) => ({ ...c })),
      bounds: { ...design.bounds },
    };
    const transforms = getDefaultTransforms();
    const qItem: BatchQueueItem = {
      id: `q_${Date.now().toString(36)}`,
      fileName: `${item.slug}.pes`,
      fileSize: cloned.stitches.length * 3,
      originalDesign: cloned,
      currentDesign: applyTransforms(cloned, transforms, cloned.colors),
      transforms,
      colorOverrides: cloned.colors.map((c) => ({ ...c })),
      targetFormats: [item.recommendedFormats[0] ?? 'DST', 'PES'].filter(
        (v, i, arr) => arr.indexOf(v) === i
      ) as ExportFormat[],
      status: 'ready',
    };
    setQueue((prev) => [...prev, qItem]);
    setActiveQueueId(qItem.id);
    setView('converter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`${t.toast.loadedStudio}: ${item.title[locale]}`);
  };

  const handleOpenHistoryDesign = (design: EmbroideryDesign, fileName: string) => {
    const transforms = getDefaultTransforms();
    const qItem: BatchQueueItem = {
      id: `q_hist_${Date.now().toString(36)}`,
      fileName,
      fileSize: design.stitches.length * 3,
      originalDesign: design,
      currentDesign: applyTransforms(design, transforms, design.colors),
      transforms,
      colorOverrides: design.colors.map((c) => ({ ...c })),
      targetFormats: [design.sourceFormat === 'DST' ? 'PES' : 'DST'],
      status: 'ready',
    };
    setQueue((prev) => [...prev, qItem]);
    setActiveQueueId(qItem.id);
    setView('converter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`${t.toast.loadedStudio}: ${design.name}`);
  };

  const handleOpenLibraryListingInConverter = (listing: SavedEtsyListing) => {
    const real = realDesigns[listing.id];
    const base = real ?? catalogDesigns[listing.generatorKey] ?? catalogDesigns.olive_crest;
    const themed = applyColorThemeToDesign(base, listing.colorTheme);
    const cloned: EmbroideryDesign = {
      ...themed,
      id: `lib_open_${Date.now().toString(36)}`,
      name: listing.title.slice(0, 64),
      stitches: themed.stitches.map((s) => ({ ...s })),
      colors: themed.colors.map((c) => ({ ...c })),
      bounds: { ...themed.bounds },
    };
    const transforms = getDefaultTransforms();
    const slug =
      listing.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 36) || 'etsy-design';
    const qItem: BatchQueueItem = {
      id: `q_lib_${Date.now().toString(36)}`,
      fileName: `${slug}.pes`,
      fileSize: cloned.stitches.length * 3,
      originalDesign: cloned,
      currentDesign: applyTransforms(cloned, transforms, cloned.colors),
      transforms,
      colorOverrides: cloned.colors.map((c) => ({ ...c })),
      targetFormats: (listing.formats.length > 0 ? listing.formats.slice(0, 3) : ['PES', 'DST']) as ExportFormat[],
      status: 'ready',
    };
    setQueue((prev) => [...prev, qItem]);
    setActiveQueueId(qItem.id);
    setView('converter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`${t.toast.loadedStudio}: ${listing.title.slice(0, 42)}`);
  };

  const navigate = (nextView: ActiveView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'home', label: t.nav.catalog },
    { id: 'converter', label: t.nav.converter },
    { id: 'import', label: t.nav.import },
    { id: 'library', label: `${t.nav.library}${savedListings.length > 0 ? ` (${savedListings.length})` : ''}` },
    { id: 'history', label: t.nav.history },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF9] text-[#18181B]">
      {/* Slim Utility Bar (keeps primary header strictly 3-zone) */}
      <div className="bg-zinc-100/90 border-b border-zinc-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between gap-4 text-[11px] text-zinc-600">
          <span className="truncate">{t.utility.tagline}</span>
          <div className="flex items-center gap-1 shrink-0" role="group" aria-label={t.utility.language}>
            {(['en', 'fr', 'ar'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`px-2 py-0.5 rounded font-mono uppercase transition-colors cursor-pointer whitespace-nowrap ${
                  locale === code
                    ? 'bg-white text-zinc-900 font-semibold border border-zinc-200'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display text-xl font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            FilAtelier
          </button>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((ni) => {
              const active = view === ni.id;
              return (
                <button
                  key={ni.id}
                  type="button"
                  onClick={() => navigate(ni.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#1E3A8A] text-zinc-900'
                      : 'border-transparent text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {ni.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsBagOpen(true)}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              {t.nav.bag} ({bag.length})
            </button>
          </div>
        </div>

        {/* Mobile inline view strip */}
        <nav className="flex md:hidden items-center justify-around border-t border-zinc-100 px-2 py-1.5 text-xs font-medium bg-white">
          {navItems.map((ni) => {
            const active = view === ni.id;
            return (
              <button
                key={ni.id}
                type="button"
                onClick={() => navigate(ni.id)}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer ${
                  active ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-500'
                }`}
              >
                {ni.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'home' && (
          <StorefrontHome
            t={t}
            locale={locale}
            catalogItems={allCatalogItems}
            catalogDesigns={catalogDesigns}
            bagIds={bagIds}
            onOpenConverter={() => navigate('converter')}
            onInspectItem={setInspectedItem}
            onCustomizeItem={handleOpenCatalogInConverter}
            onQuickAddBag={(item) => handleAddToBag(item)}
          />
        )}

        {view === 'converter' && (
          <ConverterStudio
            t={t}
            locale={locale}
            queue={queue}
            setQueue={setQueue}
            activeId={activeQueueId}
            setActiveId={setActiveQueueId}
            onAddHistory={(entries) => setHistory((prev) => [...entries, ...prev])}
            onToast={showToast}
          />
        )}

        {view === 'import' && (
          <EtsyImporterView
            key={`studio_${studioInitialTab}`}
            t={t}
            locale={locale}
            catalogDesigns={catalogDesigns}
            importedItems={importedItems}
            savedLibraryCount={savedListings.length}
            initialMode={studioInitialTab}
            onSaveToLibrary={(items) =>
              setSavedListings((prev) => [...items, ...prev])
            }
            existingDriveIds={existingDriveIds}
            onAddDriveListing={(listing, realDesign) => {
              setSavedListings((prev) => [listing, ...prev]);
              if (realDesign) {
                setRealDesigns((prev) => ({ ...prev, [listing.id]: realDesign }));
              }
            }}
            onAddDriveListingsBatch={(entries) => {
              if (entries.length === 0) return;
              setSavedListings((prev) => [...entries.map((e) => e.listing), ...prev]);
              setRealDesigns((prev) => {
                let changed = false;
                const next = { ...prev };
                for (const e of entries) {
                  if (e.realDesign) {
                    next[e.listing.id] = e.realDesign;
                    changed = true;
                  }
                }
                return changed ? next : prev;
              });
            }}
            onOpenDriveDesign={handleOpenHistoryDesign}
            onViewLibrary={() => navigate('library')}
            onPublishItems={(items) => setImportedItems((prev) => [...items, ...prev])}
            onRemoveImported={(id) => {
              setImportedItems((prev) => prev.filter((it) => it.id !== id));
              setBag((prev) => prev.filter((b) => b.catalogId !== id));
            }}
            onClearAllImported={() => {
              const removedIds = new Set(importedItems.map((it) => it.id));
              setImportedItems([]);
              setBag((prev) => prev.filter((b) => !removedIds.has(b.catalogId)));
            }}
            onViewStorefront={() => navigate('home')}
            onToast={showToast}
          />
        )}

        {view === 'library' && (
          <EtsyLibraryView
            t={t}
            locale={locale}
            listings={savedListings}
            realDesigns={realDesigns}
            onAttachRealDesign={(listingId, design, fileName, dstBase64) => {
              setRealDesigns((prev) => ({ ...prev, [listingId]: design }));
              setSavedListings((prev) =>
                prev.map((it) =>
                  it.id === listingId
                    ? {
                        ...it,
                        attachedFileName: fileName,
                        attachedStitchCount: design.stitchCount,
                        attachedWidthMm: design.bounds.widthMm,
                        attachedHeightMm: design.bounds.heightMm,
                        attachedDstBase64: dstBase64,
                        updatedAt: Date.now(),
                      }
                    : it
                )
              );
            }}
            onUpdateListing={(id, patch) =>
              setSavedListings((prev) =>
                prev.map((it) =>
                  it.id === id ? { ...it, ...patch, updatedAt: Date.now() } : it
                )
              )
            }
            onDeleteListing={(id) => {
              setSavedListings((prev) => prev.filter((it) => it.id !== id));
              setRealDesigns((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
              });
            }}
            onMergeListings={(incoming) =>
              setSavedListings((prev) => {
                const seen = new Set(prev.map((p) => p.id));
                const fresh = incoming.filter((inc) => !seen.has(inc.id));
                return [...fresh, ...prev];
              })
            }
            onClearAll={() => {
              setSavedListings([]);
              setRealDesigns({});
            }}
            onGoImport={(tab) => {
              setStudioInitialTab(tab ?? 'html');
              navigate('import');
            }}
            onOpenInConverter={handleOpenLibraryListingInConverter}
            onToast={showToast}
          />
        )}

        {view === 'history' && (
          <HistoryView
            t={t}
            entries={history}
            onOpenDesign={handleOpenHistoryDesign}
            onDeleteEntry={(id) => setHistory((prev) => prev.filter((e) => e.id !== id))}
            onClearAll={() => {
              setHistory([]);
              showToast(t.toast.clearedHistory);
            }}
            onGoConverter={() => navigate('converter')}
            onToast={showToast}
          />
        )}

        {view === 'formats' && (
          <FormatsView
            t={t}
            locale={locale}
            onGoConverter={() => navigate('converter')}
          />
        )}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-zinc-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div>
            <p>{t.footer.rights}</p>
            <p className="mt-1 font-mono text-[11px] text-zinc-400">{t.footer.note}</p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigate('formats')}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-900 underline underline-offset-4 cursor-pointer"
            >
              {t.nav.formats}
            </button>
            <div className="flex items-center gap-1">
              {(['en', 'fr', 'ar'] as Locale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`px-2 py-1 rounded font-mono uppercase cursor-pointer ${
                    locale === code
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      <ProductDetailModal
        item={inspectedItem}
        design={inspectedItem ? catalogDesigns[inspectedItem.generatorKey] : null}
        t={t}
        locale={locale}
        isInBag={inspectedItem ? bagIds.has(inspectedItem.id) : false}
        onClose={() => setInspectedItem(null)}
        onAddToBag={handleAddToBag}
        onOpenInConverter={handleOpenCatalogInConverter}
      />

      {/* Shopping Bag Drawer */}
      <BagDrawer
        isOpen={isBagOpen}
        t={t}
        locale={locale}
        items={bag}
        catalogItems={allCatalogItems}
        catalogDesigns={catalogDesigns}
        receipt={receipt}
        onClose={() => setIsBagOpen(false)}
        onUpdateFormat={handleUpdateBagFormat}
        onRemoveItem={handleRemoveBagItem}
        onCheckout={handleCheckout}
        onResetReceipt={() => setReceipt(null)}
        onBrowseCatalog={() => navigate('home')}
        onToast={showToast}
      />

      {/* Subtle Toast Confirmation */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 end-5 z-50 px-4 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-medium shadow-lg animate-fade-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
