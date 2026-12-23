import type { CatalogCategory, CatalogItem, ExportFormat } from '../types/embroidery';

export interface ParsedEtsyHtmlItem {
  listingId?: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  category: Exclude<CatalogCategory, 'all'>;
  generatorKey: CatalogItem['generatorKey'];
  compatibleHoops: string[];
  recommendedFormats: ExportFormat[];
  imageUrl?: string;
  sourceUrl?: string;
  shopName?: string;
}

export interface EtsyHtmlParseResult {
  shopName?: string;
  items: ParsedEtsyHtmlItem[];
  method: 'json-ld' | 'dom-cards' | 'meta' | 'mixed' | 'none';
}

function cleanText(input: string | null | undefined, maxLen = 400): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().replace(/\\u002F/gi, '/').replace(/\\\//g, '/');
  if (!trimmed) return undefined;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return undefined;
    const h = u.hostname.toLowerCase();
    if (h === 'etsystatic.com' || h.endsWith('.etsystatic.com')) {
      return u.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function sanitizeListingUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const u = trimmed.startsWith('/') ? new URL(`https://www.etsy.com${trimmed}`) : new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
    const h = u.hostname.toLowerCase();
    if (h !== 'etsy.com' && h !== 'www.etsy.com' && !h.endsWith('.etsy.com')) return undefined;
    const m = u.pathname.match(/\/listing\/(\d+)/);
    if (m) {
      return `https://www.etsy.com/listing/${m[1]}`;
    }
    return `https://www.etsy.com${u.pathname}`;
  } catch {
    return undefined;
  }
}

function extractListingIdFromUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const m = url.match(/\/listing\/(\d+)/);
  return m ? m[1] : undefined;
}

function parsePriceValue(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 && raw <= 9999) {
    return Number(raw.toFixed(2));
  }
  if (typeof raw !== 'string') return 0;
  // Handle "12.50", "12,50", "USD 12.50", "$12.50", "€9,90"
  const m = raw.replace(/\s/g, '').match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!m) return 0;
  const normalized = m[1].replace(',', '.');
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num >= 0 && num <= 9999 ? Number(num.toFixed(2)) : 0;
}

function pickBestSrcFromSrcset(srcset: string | null): string | undefined {
  if (!srcset) return undefined;
  const candidates = srcset.split(',').map((c) => c.trim().split(/\s+/)[0]).filter(Boolean);
  for (let i = candidates.length - 1; i >= 0; i--) {
    const safe = sanitizeImageUrl(candidates[i]);
    if (safe) return safe;
  }
  return undefined;
}

export function guessEmbroideryMeta(text: string): {
  category: Exclude<CatalogCategory, 'all'>;
  generatorKey: CatalogItem['generatorKey'];
} {
  const lower = text.toLowerCase();
  if (lower.includes('compass') || lower.includes('navigation') || lower.includes('rose des vents')) {
    return { category: 'geometric', generatorKey: 'compass_rose' };
  }
  if (
    lower.includes('star') ||
    lower.includes('zellige') ||
    lower.includes('mandala') ||
    lower.includes('geometric') ||
    lower.includes('morocc')
  ) {
    return { category: 'geometric', generatorKey: 'moroccan_star' };
  }
  if (
    lower.includes('wreath') ||
    lower.includes('monogram') ||
    lower.includes('initial') ||
    lower.includes('laurel') ||
    lower.includes('letter')
  ) {
    return { category: 'monogram', generatorKey: 'laurel_wreath' };
  }
  if (
    lower.includes('bird') ||
    lower.includes('swallow') ||
    lower.includes('eagle') ||
    lower.includes('animal') ||
    lower.includes('emblem') ||
    lower.includes('logo')
  ) {
    return { category: 'emblems', generatorKey: 'swallow_emblem' };
  }
  if (
    lower.includes('corner') ||
    lower.includes('border') ||
    lower.includes('table') ||
    lower.includes('frame')
  ) {
    return { category: 'borders', generatorKey: 'floral_corner' };
  }
  if (lower.includes('arch') || lower.includes('deco') || lower.includes('sun')) {
    return { category: 'borders', generatorKey: 'art_deco_arch' };
  }
  if (lower.includes('knot') || lower.includes('celtic') || lower.includes('infinity')) {
    return { category: 'emblems', generatorKey: 'atelier_knot' };
  }
  if (
    lower.includes('eucalyptus') ||
    lower.includes('sprig') ||
    lower.includes('stem') ||
    lower.includes('lavender')
  ) {
    return { category: 'botanical', generatorKey: 'botanical_sprig' };
  }
  return { category: 'botanical', generatorKey: 'olive_crest' };
}

function detectFormatsFromText(text: string): ExportFormat[] {
  const upper = text.toUpperCase();
  const found: ExportFormat[] = [];
  for (const fmt of ['PES', 'DST', 'JEF', 'EXP', 'VP3', 'PEC', 'SVG'] as ExportFormat[]) {
    if (new RegExp(`\\b${fmt}\\b`).test(upper)) {
      found.push(fmt);
    }
  }
  return found.length > 0 ? found : ['PES', 'DST', 'JEF', 'EXP', 'VP3'];
}

function detectHoopsFromText(text: string): string[] {
  const hoops: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/4\s*[x×]\s*4|100\s*[x×]\s*100/i, '100×100 mm'],
    [/5\s*[x×]\s*7|130\s*[x×]\s*180/i, '130×180 mm'],
    [/6\s*[x×]\s*10|160\s*[x×]\s*260/i, '160×260 mm'],
    [/8\s*[x×]\s*12|200\s*[x×]\s*300/i, '200×300 mm'],
  ];
  for (const [rx, label] of patterns) {
    if (rx.test(text)) hoops.push(label);
  }
  return hoops.length > 0 ? hoops : ['100×100 mm', '130×180 mm'];
}

function extractShopName(doc: Document): string | undefined {
  // Prefer JSON-LD Organization name (exact Etsy shop name)
  const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script.textContent?.trim() ?? '{}') as Record<string, unknown>;
      if (typeof parsed['@type'] === 'string' && parsed['@type'].toLowerCase() === 'organization' && typeof parsed.name === 'string') {
        return cleanText(parsed.name, 60);
      }
    } catch {
      // ignore
    }
  }

  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '';
  const shopMatch = canonical.match(/\/shop\/([a-zA-Z0-9_-]+)/);
  if (shopMatch) return shopMatch[1];

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? '';
  const byMatch = ogTitle.match(/^\s*([^|\-–—]+?)\s*(?:\||-\s*Etsy|–\s*Etsy)/i);
  if (byMatch && byMatch[1].trim().length <= 60) {
    return byMatch[1].trim();
  }
  return undefined;
}

function extractFromJsonLd(doc: Document): ParsedEtsyHtmlItem[] {
  const results: ParsedEtsyHtmlItem[] = [];
  const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));

  const handleProduct = (obj: Record<string, unknown>) => {
    const rawName = typeof obj.name === 'string' ? obj.name : '';
    const title = cleanText(rawName, 120);
    if (!title || title.length < 3) return;

    const description = cleanText(
      typeof obj.description === 'string' ? obj.description : '',
      420
    );

    // Image can be string, array of strings, or ImageObject(s)
    let imageUrl: string | undefined;
    const rawImg = obj.image;
    if (typeof rawImg === 'string') {
      imageUrl = sanitizeImageUrl(rawImg);
    } else if (Array.isArray(rawImg) && rawImg.length > 0) {
      const first = rawImg[0];
      if (typeof first === 'string') imageUrl = sanitizeImageUrl(first);
      else if (first && typeof first === 'object') {
        imageUrl = sanitizeImageUrl((first as Record<string, unknown>).contentURL ?? (first as Record<string, unknown>).url);
      }
    } else if (rawImg && typeof rawImg === 'object') {
      imageUrl = sanitizeImageUrl((rawImg as Record<string, unknown>).contentURL ?? (rawImg as Record<string, unknown>).url);
    }

    // Offers can be object or array
    let price = 0;
    let currency = 'USD';
    const rawOffers = obj.offers;
    const offerObj = Array.isArray(rawOffers)
      ? (rawOffers[0] as Record<string, unknown> | undefined)
      : (rawOffers as Record<string, unknown> | undefined);
    if (offerObj && typeof offerObj === 'object') {
      price = parsePriceValue(offerObj.price ?? offerObj.lowPrice);
      if (typeof offerObj.priceCurrency === 'string' && offerObj.priceCurrency.trim()) {
        currency = offerObj.priceCurrency.trim().toUpperCase();
      }
    }

    const sourceUrl = sanitizeListingUrl(obj.url ?? (offerObj?.url as string | undefined));
    const listingId = extractListingIdFromUrl(sourceUrl);
    const brandObj = obj.brand as { name?: unknown } | undefined;
    const brandName = typeof brandObj?.name === 'string' ? cleanText(brandObj.name, 60) : undefined;
    const { category, generatorKey } = guessEmbroideryMeta(`${title} ${description}`);

    results.push({
      listingId,
      title,
      description: description || title,
      price: price > 0 ? price : 6.5,
      currency,
      category,
      generatorKey,
      compatibleHoops: detectHoopsFromText(`${title} ${description}`),
      recommendedFormats: detectFormatsFromText(`${title} ${description}`),
      imageUrl,
      sourceUrl,
      shopName: brandName,
    });
  };

  const walk = (node: unknown) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const type = typeof obj['@type'] === 'string' ? obj['@type'].toLowerCase() : '';

    if (type === 'product') {
      handleProduct(obj);
      return;
    }
    if (Array.isArray(obj.itemListElement)) {
      for (const el of obj.itemListElement) {
        if (el && typeof el === 'object') {
          const item = (el as Record<string, unknown>).item ?? el;
          walk(item);
        }
      }
    }
    if (Array.isArray(obj['@graph'])) {
      walk(obj['@graph']);
    }
    if (Array.isArray(obj.hasOfferCatalog)) {
      walk(obj.hasOfferCatalog);
    } else if (obj.hasOfferCatalog && typeof obj.hasOfferCatalog === 'object') {
      walk(obj.hasOfferCatalog);
    }
  };

  for (const script of scripts) {
    const raw = script.textContent?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      walk(parsed);
    } catch {
      // Ignore invalid JSON-LD blocks
    }
  }

  return results;
}

function extractFromDomCards(doc: Document): ParsedEtsyHtmlItem[] {
  const results: ParsedEtsyHtmlItem[] = [];
  const cardSet = new Set<Element>();

  // Priority selectors for Etsy listing cards
  doc
    .querySelectorAll('[data-listing-id], .v2-listing-card, .js-merch-stash-check-listing, li[data-palette-listing-id]')
    .forEach((el) => cardSet.add(el));

  // Fallback: anchors linking directly to /listing/<id>
  if (cardSet.size === 0) {
    doc.querySelectorAll('a[href*="/listing/"]').forEach((a) => {
      const container = a.closest('li, article, div[data-listing-id]') ?? a;
      cardSet.add(container);
    });
  }

  for (const el of cardSet) {
    if (results.length >= 48) break;

    const attrId =
      el.getAttribute('data-listing-id') ||
      el.getAttribute('data-palette-listing-id') ||
      el.querySelector('[data-listing-id]')?.getAttribute('data-listing-id') ||
      undefined;

    const linkEl = el.matches('a[href*="/listing/"]')
      ? el
      : el.querySelector('a[href*="/listing/"]');
    const href = linkEl?.getAttribute('href') ?? undefined;
    const sourceUrl = sanitizeListingUrl(href) ?? (attrId ? `https://www.etsy.com/listing/${attrId}` : undefined);
    const listingId = attrId || extractListingIdFromUrl(sourceUrl);

    // Title extraction
    const titleEl = el.querySelector(
      'h3, h2, .v2-listing-card__title, [data-listing-card-v2] h3'
    );
    const rawTitle =
      titleEl?.textContent ||
      linkEl?.getAttribute('title') ||
      linkEl?.getAttribute('aria-label') ||
      el.querySelector('img')?.getAttribute('alt') ||
      '';
    const title = cleanText(rawTitle, 120);
    if (!title || title.length < 4) continue;

    // Ignore obvious UI chrome links
    if (/^(skip to|sign in|add to cart|favorite|shop home|view shop)$/i.test(title)) continue;

    // Image & descriptive alt extraction
    const imgEl = el.querySelector('img');
    const imageUrl =
      sanitizeImageUrl(imgEl?.getAttribute('src')) ||
      sanitizeImageUrl(imgEl?.getAttribute('data-src')) ||
      sanitizeImageUrl(imgEl?.getAttribute('data-lazy-src')) ||
      pickBestSrcFromSrcset(imgEl?.getAttribute('srcset') ?? null) ||
      pickBestSrcFromSrcset(imgEl?.getAttribute('data-srcset') ?? null);
    const imgAlt = cleanText(imgEl?.getAttribute('alt'), 340);
    const cleanDesc = imgAlt.replace(/^May include:\s*/i, '').trim();

    // Price extraction
    const priceEl = el.querySelector('.currency-value, [data-buy-box-region="price"], .wt-text-title-01');
    let price = parsePriceValue(priceEl?.textContent ?? '');
    if (price === 0) {
      const text = el.textContent ?? '';
      const pm = text.match(/[$€£]\s*(\d+(?:[.,]\d{1,2})?)/);
      if (pm) price = parsePriceValue(pm[1]);
    }
    const currencyText = el.querySelector('.currency-symbol')?.textContent?.trim() ?? '$';
    const currency = currencyText.includes('€') ? 'EUR' : currencyText.includes('£') ? 'GBP' : 'USD';

    const { category, generatorKey } = guessEmbroideryMeta(`${title} ${cleanDesc}`);

    results.push({
      listingId,
      title,
      description: cleanDesc.length > title.length ? cleanDesc : title,
      price: price > 0 ? price : 6.5,
      currency,
      category,
      generatorKey,
      compatibleHoops: detectHoopsFromText(`${title} ${cleanDesc}`),
      recommendedFormats: detectFormatsFromText(`${title} ${cleanDesc}`),
      imageUrl,
      sourceUrl,
    });
  }

  return results;
}

function extractFromMetaTags(doc: Document): ParsedEtsyHtmlItem[] {
  const getMeta = (selector: string) => doc.querySelector(selector)?.getAttribute('content')?.trim() ?? '';

  const ogTitle = getMeta('meta[property="og:title"]') || doc.title || '';
  const cleanedTitle = cleanText(ogTitle.replace(/\s*[-|–]\s*Etsy.*$/i, ''), 120);
  if (!cleanedTitle || cleanedTitle.length < 4) return [];

  const desc = cleanText(
    getMeta('meta[property="og:description"]') || getMeta('meta[name="description"]'),
    420
  );
  const imageUrl = sanitizeImageUrl(
    getMeta('meta[property="og:image"]') || getMeta('meta[name="twitter:image"]')
  );
  const sourceUrl = sanitizeListingUrl(
    getMeta('meta[property="og:url"]') || doc.querySelector('link[rel="canonical"]')?.getAttribute('href')
  );
  const price = parsePriceValue(
    getMeta('meta[property="product:price:amount"]') || getMeta('meta[property="og:price:amount"]')
  );
  const currency = (
    getMeta('meta[property="product:price:currency"]') ||
    getMeta('meta[property="og:price:currency"]') ||
    'USD'
  ).toUpperCase();

  const { category, generatorKey } = guessEmbroideryMeta(`${cleanedTitle} ${desc}`);

  return [
    {
      listingId: extractListingIdFromUrl(sourceUrl),
      title: cleanedTitle,
      description: desc || cleanedTitle,
      price: price > 0 ? price : 6.5,
      currency,
      category,
      generatorKey,
      compatibleHoops: detectHoopsFromText(`${cleanedTitle} ${desc}`),
      recommendedFormats: detectFormatsFromText(`${cleanedTitle} ${desc}`),
      imageUrl,
      sourceUrl,
    },
  ];
}

function mergeAndDedupe(groups: ParsedEtsyHtmlItem[][]): ParsedEtsyHtmlItem[] {
  const byKey = new Map<string, ParsedEtsyHtmlItem>();

  for (const group of groups) {
    for (const item of group) {
      const key = item.listingId
        ? `id:${item.listingId}`
        : `t:${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40)}`;
      if (!key || key === 't:') continue;

      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, item);
      } else {
        // Enrich existing entry with any missing fields
        byKey.set(key, {
          ...existing,
          imageUrl: existing.imageUrl || item.imageUrl,
          sourceUrl: existing.sourceUrl || item.sourceUrl,
          description:
            item.description.length > existing.description.length
              ? item.description
              : existing.description,
          price: existing.price !== 6.5 ? existing.price : item.price,
        });
      }
    }
  }

  return Array.from(byKey.values()).slice(0, 48);
}

/**
 * Safely parses raw Etsy shop or listing HTML source code entirely in the browser
 * using an inert DOMParser document (no scripts execute).
 */
export function parseEtsyHtmlSource(rawHtml: string): EtsyHtmlParseResult {
  const trimmed = rawHtml.trim();
  if (!trimmed) {
    return { items: [], method: 'none' };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'text/html');
  const shopName = extractShopName(doc);

  const jsonLdItems = extractFromJsonLd(doc);
  const domItems = extractFromDomCards(doc);
  const metaItems = jsonLdItems.length === 0 && domItems.length === 0 ? extractFromMetaTags(doc) : [];

  const merged = mergeAndDedupe([jsonLdItems, domItems, metaItems]).map((it) => ({
    ...it,
    shopName: it.shopName || shopName,
  }));

  let method: EtsyHtmlParseResult['method'] = 'none';
  if (jsonLdItems.length > 0 && domItems.length > 0) method = 'mixed';
  else if (jsonLdItems.length > 0) method = 'json-ld';
  else if (domItems.length > 0) method = 'dom-cards';
  else if (metaItems.length > 0) method = 'meta';

  return { shopName, items: merged, method };
}
