import { useMemo, useState } from 'react';
import { ArrowRight, Search, SlidersHorizontal } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/catalog';
import type { Translations } from '../i18n/translations';
import type {
  CatalogCategory,
  CatalogItem,
  EmbroideryDesign,
  Locale,
} from '../types/embroidery';
import { StitchCanvas } from './StitchCanvas';

interface StorefrontHomeProps {
  t: Translations;
  locale: Locale;
  catalogItems: CatalogItem[];
  catalogDesigns: Record<string, EmbroideryDesign>;
  bagIds: Set<string>;
  onOpenConverter: () => void;
  onInspectItem: (item: CatalogItem) => void;
  onCustomizeItem: (item: CatalogItem) => void;
  onQuickAddBag: (item: CatalogItem) => void;
}

const CATEGORIES: CatalogCategory[] = [
  'all',
  'botanical',
  'geometric',
  'monogram',
  'emblems',
  'borders',
];

export function StorefrontHome({
  t,
  locale,
  catalogItems,
  catalogDesigns,
  bagIds,
  onOpenConverter,
  onInspectItem,
  onCustomizeItem,
  onQuickAddBag,
}: StorefrontHomeProps) {
  const [category, setCategory] = useState<CatalogCategory>('all');
  const [query, setQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [heroFailed, setHeroFailed] = useState(false);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title[locale].toLowerCase().includes(q) ||
        item.title.en.toLowerCase().includes(q) ||
        item.subtitle[locale].toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.recommendedFormats.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [category, query, locale, catalogItems]);

  const scrollToCatalog = () => {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="animate-fade-in">
      {/* Editorial Split Hero */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#1E3A8A] tracking-wide">
              {t.hero.kicker}
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-zinc-900 text-balance">
              {t.hero.title}
            </h1>
            <p className="mt-5 text-base sm:text-[17px] leading-relaxed text-zinc-600 max-w-xl">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenConverter}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.hero.ctaConverter}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.hero.ctaCatalog}
              </button>
            </div>

            <p className="mt-7 text-xs font-mono text-zinc-500">
              {t.hero.supportedLine}
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full h-full min-h-[280px] sm:min-h-[380px] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
              {!heroFailed ? (
                <img
                  src={HERO_IMAGE_URL}
                  alt="Overhead view of a wooden embroidery hoop holding an indigo botanical motif with spools of thread and fine embroidery scissors"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <StitchCanvas design={catalogDesigns.olive_crest} />
              )}
            </div>
          </div>
        </div>

        {/* Clean 4-column Compatibility Strip below hero split */}
        <div className="mt-10 pt-6 border-t border-zinc-200 grid grid-cols-2 sm:grid-cols-4 gap-6">
          <div>
            <div className="text-sm font-mono font-semibold text-zinc-900">PES · PEC</div>
            <div className="mt-0.5 text-xs text-zinc-500">Brother · BabyLock · Bernina</div>
          </div>
          <div>
            <div className="text-sm font-mono font-semibold text-zinc-900">DST</div>
            <div className="mt-0.5 text-xs text-zinc-500">Tajima · Commercial Multi-Head</div>
          </div>
          <div>
            <div className="text-sm font-mono font-semibold text-zinc-900">JEF · EXP</div>
            <div className="mt-0.5 text-xs text-zinc-500">Janome · Elna · Melco</div>
          </div>
          <div>
            <div className="text-sm font-mono font-semibold text-zinc-900">VP3 · XXX</div>
            <div className="mt-0.5 text-xs text-zinc-500">Husqvarna Viking · Pfaff · Singer</div>
          </div>
        </div>
      </section>

      {/* Featured Catalog Grid */}
      <section
        id="catalog-section"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-zinc-200"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
              {t.catalog.title}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-zinc-600 max-w-2xl">
              {t.catalog.subtitle}
            </p>
          </div>
          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.catalog.searchPlaceholder}
              className="w-full h-10 ps-9 pe-3 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
            />
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            const label =
              cat === 'all' ? t.catalog.allCategories : t.catalog.categories[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* 3-Column Uniform Product Grid */}
        {filteredItems.length === 0 ? (
          <div className="mt-12 py-16 text-center bg-white border border-zinc-200 rounded-xl">
            <p className="text-sm text-zinc-600">{t.catalog.noResults}</p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              {t.catalog.clearSearch}
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filteredItems.map((item) => {
              const design = catalogDesigns[item.generatorKey];
              const inBag = bagIds.has(item.id);
              const showPhoto = item.imageUrl && !failedImages.has(item.id);

              return (
                <article
                  key={item.id}
                  className="group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                >
                  {/* Visual Media Slot (4:3 uniform) */}
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="relative w-full aspect-[4/3] bg-zinc-50 border-b border-zinc-100 overflow-hidden text-start cursor-pointer"
                  >
                    {showPhoto ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title[locale]}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => new Set(prev).add(item.id))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <StitchCanvas
                        design={design}
                        compact
                        backgroundColor="#F8F8F7"
                      />
                    )}
                  </button>

                  {/* Uniform Card Body */}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span className="truncate">
                        {t.catalog.categories[item.category]}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {design.stitchCount.toLocaleString()} {t.catalog.stitches}
                        </span>
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-3">
                      <h3 className="text-base font-semibold text-zinc-900 truncate">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item)}
                          className="hover:text-[#1E3A8A] transition-colors cursor-pointer text-start"
                        >
                          {item.title[locale]}
                        </button>
                      </h3>
                      <span className="text-[15px] font-mono font-medium tabular-nums text-zinc-900 shrink-0">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm text-zinc-600 line-clamp-2 flex-1">
                      {item.subtitle[locale]}
                    </p>

                    <div className="mt-3 text-[11px] font-mono tabular-nums text-zinc-500">
                      {design.bounds.widthMm.toFixed(0)} × {design.bounds.heightMm.toFixed(0)} mm
                      <span aria-hidden="true"> · </span>
                      {design.colors.length} {t.catalog.colors}
                      <span aria-hidden="true"> · </span>
                      {item.recommendedFormats.slice(0, 4).join('/')}
                    </div>

                    <div className="mt-4 pt-4 border-t border-zinc-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onQuickAddBag(item)}
                        className={`flex-1 py-2 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          inBag
                            ? 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                            : 'bg-[#1E3A8A] text-white hover:bg-[#1E40AF]'
                        }`}
                      >
                        {inBag ? t.catalog.addedToBag : t.catalog.addToBag}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCustomizeItem(item)}
                        title={t.catalog.quickConvert}
                        aria-label={t.catalog.quickConvert}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        {t.catalog.viewDetails}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Craftsmanship & Workflow Value Row */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-zinc-200">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900">
            {t.craftsmanship.title}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-zinc-600">
            {t.craftsmanship.subtitle}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          {t.craftsmanship.items.map((item) => (
            <div key={item.title} className="pt-4 border-t border-zinc-200">
              <h3 className="text-base font-semibold text-zinc-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
