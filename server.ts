import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import JSZip from 'jszip';
import { createExtractorFromData } from 'node-unrar-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_CATEGORIES = ['botanical', 'geometric', 'monogram', 'emblems', 'borders'] as const;
const ALLOWED_FORMATS = ['PES', 'DST', 'JEF', 'EXP', 'VP3', 'PEC', 'SVG'] as const;
const ALLOWED_GENERATORS = [
  'olive_crest',
  'moroccan_star',
  'laurel_wreath',
  'swallow_emblem',
  'compass_rose',
  'botanical_sprig',
  'art_deco_arch',
  'atelier_knot',
  'floral_corner',
] as const;

type AllowedCategory = (typeof ALLOWED_CATEGORIES)[number];
type AllowedFormat = (typeof ALLOWED_FORMATS)[number];
type AllowedGenerator = (typeof ALLOWED_GENERATORS)[number];

interface NormalizedImportedItem {
  externalId: string;
  title: { en: string; fr: string; ar: string };
  subtitle: { en: string; fr: string; ar: string };
  description: { en: string; fr: string; ar: string };
  price: number;
  currency: string;
  category: AllowedCategory;
  compatibleHoops: string[];
  recommendedFormats: AllowedFormat[];
  generatorKey: AllowedGenerator;
  imageUrl?: string;
  sourceUrl?: string;
}

function validateEtsyUrl(raw: unknown): { ok: true; url: URL; kind: 'shop' | 'listing'; identifier: string } | { ok: false; error: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'Please provide an Etsy shop or listing URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, error: 'Invalid URL format. Paste a full link starting with https://www.etsy.com/...' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only HTTP/HTTPS Etsy links are supported.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'etsy.com' && host !== 'www.etsy.com' && !host.endsWith('.etsy.com')) {
    return { ok: false, error: 'Only Etsy URLs (etsy.com) are accepted.' };
  }

  // Always force canonical HTTPS and strip fragments/tracking params
  parsed.protocol = 'https:';
  parsed.hash = '';
  const cleanUrl = new URL(`https://www.etsy.com${parsed.pathname}`);

  const shopMatch = cleanUrl.pathname.match(/\/shop\/([a-zA-Z0-9_-]+)/);
  if (shopMatch) {
    return { ok: true, url: cleanUrl, kind: 'shop', identifier: shopMatch[1] };
  }

  const listingMatch = cleanUrl.pathname.match(/\/listing\/(\d+)/);
  if (listingMatch) {
    return { ok: true, url: cleanUrl, kind: 'listing', identifier: listingMatch[1] };
  }

  return { ok: false, error: 'Paste a specific Etsy shop URL (/shop/Name) or listing URL (/listing/123456/...).' };
}

function sanitizeImageUrl(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return undefined;
    const h = u.hostname.toLowerCase();
    if (h.endsWith('.etsystatic.com') || h === 'etsystatic.com') {
      return u.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function sanitizeEtsySourceUrl(url: unknown, fallback: string): string {
  if (typeof url !== 'string' || !url.trim()) return fallback;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return fallback;
    const h = u.hostname.toLowerCase();
    if (h === 'etsy.com' || h === 'www.etsy.com' || h.endsWith('.etsy.com')) {
      return u.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function extractFirstJsonObject(text: string): unknown {
  const trimmed = text.trim();
  // Try direct parse
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences if present
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // continue
      }
    }
    // Extract outer braces
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Could not parse structured response from importer.');
  }
}

function pickGeneratorKey(category: AllowedCategory, text: string): AllowedGenerator {
  const lower = text.toLowerCase();
  if (lower.includes('compass') || lower.includes('navigation') || lower.includes('rose')) return 'compass_rose';
  if (lower.includes('star') || lower.includes('zellige') || lower.includes('morocc') || lower.includes('mandala') || lower.includes('geometric')) return 'moroccan_star';
  if (lower.includes('wreath') || lower.includes('laurel') || lower.includes('monogram') || lower.includes('initial')) return 'laurel_wreath';
  if (lower.includes('bird') || lower.includes('swallow') || lower.includes('eagle') || lower.includes('animal')) return 'swallow_emblem';
  if (lower.includes('corner') || lower.includes('border') || lower.includes('frame') || lower.includes('table')) return 'floral_corner';
  if (lower.includes('arch') || lower.includes('deco') || lower.includes('sun')) return 'art_deco_arch';
  if (lower.includes('knot') || lower.includes('celtic') || lower.includes('logo') || lower.includes('crest')) return 'atelier_knot';
  if (lower.includes('eucalyptus') || lower.includes('sprig') || lower.includes('stem') || lower.includes('lavender')) return 'botanical_sprig';

  switch (category) {
    case 'geometric':
      return 'moroccan_star';
    case 'monogram':
      return 'laurel_wreath';
    case 'emblems':
      return 'swallow_emblem';
    case 'borders':
      return 'floral_corner';
    default:
      return 'olive_crest';
  }
}

function normalizeImportedList(rawItems: unknown, fallbackUrl: string): NormalizedImportedItem[] {
  if (!Array.isArray(rawItems)) return [];
  const out: NormalizedImportedItem[] = [];

  for (let i = 0; i < rawItems.length && i < 24; i++) {
    const r = rawItems[i] as Record<string, unknown>;
    if (!r || typeof r !== 'object') continue;

    const rawTitleEn = typeof r.titleEn === 'string' ? r.titleEn.trim() : typeof r.title === 'string' ? r.title.trim() : '';
    if (!rawTitleEn) continue;

    const rawCat = typeof r.category === 'string' ? r.category.toLowerCase().trim() : 'botanical';
    const category: AllowedCategory = (ALLOWED_CATEGORIES as readonly string[]).includes(rawCat)
      ? (rawCat as AllowedCategory)
      : 'botanical';

    const priceNum = Number(r.price);
    const price = Number.isFinite(priceNum) && priceNum >= 0 && priceNum <= 999 ? Number(priceNum.toFixed(2)) : 6.5;

    const currency = typeof r.currency === 'string' && r.currency.trim() ? r.currency.trim().toUpperCase().slice(0, 4) : 'USD';

    const titleEn = rawTitleEn.slice(0, 120);
    const titleFr = typeof r.titleFr === 'string' && r.titleFr.trim() ? r.titleFr.trim().slice(0, 120) : titleEn;
    const titleAr = typeof r.titleAr === 'string' && r.titleAr.trim() ? r.titleAr.trim().slice(0, 120) : titleEn;

    const subEn = typeof r.subtitleEn === 'string' && r.subtitleEn.trim()
      ? r.subtitleEn.trim().slice(0, 160)
      : 'Imported embroidery listing ready for stitch preview & conversion';
    const subFr = typeof r.subtitleFr === 'string' && r.subtitleFr.trim() ? r.subtitleFr.trim().slice(0, 160) : subEn;
    const subAr = typeof r.subtitleAr === 'string' && r.subtitleAr.trim() ? r.subtitleAr.trim().slice(0, 160) : subEn;

    const descEn = typeof r.descriptionEn === 'string' && r.descriptionEn.trim()
      ? r.descriptionEn.trim().slice(0, 500)
      : subEn;
    const descFr = typeof r.descriptionFr === 'string' && r.descriptionFr.trim() ? r.descriptionFr.trim().slice(0, 500) : descEn;
    const descAr = typeof r.descriptionAr === 'string' && r.descriptionAr.trim() ? r.descriptionAr.trim().slice(0, 500) : descEn;

    const rawHoops = Array.isArray(r.compatibleHoops)
      ? r.compatibleHoops.filter((h): h is string => typeof h === 'string' && h.trim().length > 0).slice(0, 4)
      : [];
    const compatibleHoops = rawHoops.length > 0 ? rawHoops : ['100×100 mm', '130×180 mm'];

    const rawFormats = Array.isArray(r.recommendedFormats)
      ? r.recommendedFormats
          .filter((f): f is string => typeof f === 'string')
          .map((f) => f.toUpperCase().replace('.', '').trim())
          .filter((f): f is AllowedFormat => (ALLOWED_FORMATS as readonly string[]).includes(f))
      : [];
    const recommendedFormats: AllowedFormat[] = rawFormats.length > 0 ? rawFormats.slice(0, 5) : ['PES', 'DST', 'JEF', 'EXP', 'VP3'];

    const rawGen = typeof r.generatorKey === 'string' ? r.generatorKey.trim() : '';
    const generatorKey: AllowedGenerator = (ALLOWED_GENERATORS as readonly string[]).includes(rawGen)
      ? (rawGen as AllowedGenerator)
      : pickGeneratorKey(category, `${titleEn} ${descEn}`);

    out.push({
      externalId: `imp_${i}_${Date.now().toString(36)}`,
      title: { en: titleEn, fr: titleFr, ar: titleAr },
      subtitle: { en: subEn, fr: subFr, ar: subAr },
      description: { en: descEn, fr: descFr, ar: descAr },
      price,
      currency,
      category,
      compatibleHoops,
      recommendedFormats,
      generatorKey,
      imageUrl: sanitizeImageUrl(r.imageUrl),
      sourceUrl: sanitizeEtsySourceUrl(r.sourceUrl, fallbackUrl),
    });
  }

  return out;
}

function extractCitationSources(steps: unknown): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  if (!Array.isArray(steps)) return sources;

  for (const step of steps) {
    const s = step as { type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> };
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              try {
                const parsed = new URL(ann.url);
                if (parsed.protocol === 'https:') {
                  seen.add(ann.url);
                  sources.push({ url: ann.url, title: ann.title });
                }
              } catch {
                // ignore malformed citation URLs
              }
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 12);
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Endpoint 1: Import products from a public Etsy shop or listing URL via Gemini Search + URL grounding
  app.post('/api/etsy/import', async (req: Request, res: Response) => {
    const validation = validateEtsyUrl(req.body?.url);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'The import service is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets, or use the Etsy CSV upload tab.',
      });
      return;
    }

    const { url, kind, identifier } = validation;
    const cleanUrlStr = url.toString();

    const prompt =
      kind === 'shop'
        ? `Find up to 12 real public machine embroidery product listings from the Etsy shop "${identifier}" at ${cleanUrlStr}. Search Google specifically for site:etsy.com/listing "${identifier}" and the shop page ${cleanUrlStr}. Return ONLY real listings you actually find grounded in the page or search results—do NOT invent fake product listings. If the shop cannot be accessed or has no public listings visible, return {"shopName": "${identifier}", "items": [], "note": "brief reason"}.`
        : `Extract the product details for the Etsy listing at ${cleanUrlStr} (listing ID ${identifier}). Search Google for the exact listing if direct access is blocked. Return ONLY real details grounded in the page or search results—do NOT invent fake products. If unavailable, return {"shopName": "", "items": [], "note": "brief reason"}.`;

    const systemInstruction = `You are a structured product catalog importer for an embroidery storefront called FilAtelier.
Always respond with valid JSON ONLY (no markdown prose outside JSON) matching this exact shape:
{
  "shopName": "string",
  "note": "optional brief note",
  "items": [
    {
      "titleEn": "concise English title",
      "titleFr": "natural French translation",
      "titleAr": "natural Arabic translation",
      "subtitleEn": "short 1-line summary in English",
      "subtitleFr": "short 1-line summary in French",
      "subtitleAr": "short 1-line summary in Arabic",
      "descriptionEn": "concise product description in English (1-2 sentences)",
      "descriptionFr": "concise product description in French (1-2 sentences)",
      "descriptionAr": "concise product description in Arabic (1-2 sentences)",
      "price": 6.5,
      "currency": "USD",
      "category": "botanical | geometric | monogram | emblems | borders",
      "compatibleHoops": ["100×100 mm", "130×180 mm"],
      "recommendedFormats": ["PES", "DST", "JEF", "EXP", "VP3"],
      "generatorKey": "olive_crest | moroccan_star | laurel_wreath | swallow_emblem | compass_rose | botanical_sprig | art_deco_arch | atelier_knot | floral_corner",
      "imageUrl": "https://i.etsystatic.com/... only if explicitly seen in page/search results, otherwise empty string",
      "sourceUrl": "exact https://www.etsy.com/listing/... URL if known"
    }
  ]
}
Never fabricate listings, prices, or image URLs. Leave imageUrl empty unless a real i.etsystatic.com URL appears directly in the source.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        tools: [{ type: 'google_search' }, { type: 'url_context' }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        store: false,
      });

      const rawText = interaction.output_text ?? '{}';
      let parsed: Record<string, unknown> = {};
      try {
        parsed = extractFirstJsonObject(rawText) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error: 'Could not read structured listings from that Etsy page. Etsy may be restricting public preview—try uploading your EtsyListingsDownload.csv file instead.',
        });
        return;
      }

      const items = normalizeImportedList(parsed.items, cleanUrlStr);
      const sources = extractCitationSources(interaction.steps);
      const shopName = typeof parsed.shopName === 'string' && parsed.shopName.trim()
        ? parsed.shopName.trim().slice(0, 80)
        : identifier;
      const note = typeof parsed.note === 'string' ? parsed.note.trim().slice(0, 240) : '';

      res.json({
        shopName,
        sourceUrl: cleanUrlStr,
        kind,
        items,
        sources,
        note,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upstream import error';
      console.error('[/api/etsy/import] error:', message);
      if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(502).json({
          error: 'The import key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Import quota reached temporarily. Please wait a moment or upload an Etsy CSV export.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to fetch listings from that Etsy URL right now. You can upload your EtsyListingsDownload.csv file for instant 100% bulk import.',
      });
    }
  });

  // Endpoint 2: Auto-translate & enrich parsed CSV rows into EN/FR/AR storefront metadata
  app.post('/api/etsy/localize', async (req: Request, res: Response) => {
    const rawRows = req.body?.items;
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      res.status(400).json({ error: 'No items provided to localize.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Translation service unavailable. Items can still be published in English.' });
      return;
    }

    const safeRows = rawRows.slice(0, 40).map((row: Record<string, unknown>, idx: number) => ({
      idx,
      title: typeof row?.title === 'string' ? row.title.slice(0, 140) : '',
      description: typeof row?.description === 'string' ? row.description.slice(0, 320) : '',
      tags: typeof row?.tags === 'string' ? row.tags.slice(0, 180) : '',
    }));

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: JSON.stringify(safeRows),
        system_instruction: `For each embroidery product row, return concise, polished storefront metadata in English, French, and Arabic, plus the best matching category and generatorKey. Return JSON ONLY:
{
  "results": [
    {
      "idx": 0,
      "titleEn": "...", "titleFr": "...", "titleAr": "...",
      "subtitleEn": "...", "subtitleFr": "...", "subtitleAr": "...",
      "category": "botanical | geometric | monogram | emblems | borders",
      "generatorKey": "olive_crest | moroccan_star | laurel_wreath | swallow_emblem | compass_rose | botanical_sprig | art_deco_arch | atelier_knot | floral_corner"
    }
  ]
}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const parsed = extractFirstJsonObject(interaction.output_text ?? '{}') as { results?: unknown[] };
      res.json({ results: Array.isArray(parsed.results) ? parsed.results : [] });
    } catch (err) {
      console.error('[/api/etsy/localize] error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Auto-translation failed; you can still publish items as-is.' });
    }
  });

  // Endpoint 3: Rewrite extracted Etsy products into original, ready-to-list Etsy SEO packages
  app.post('/api/etsy/rewrite', async (req: Request, res: Response) => {
    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      res.status(400).json({ error: 'No items provided to rewrite.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Rewrite service unavailable right now. Please check your Gemini API key in Settings > Secrets.' });
      return;
    }

    const brandName = typeof req.body?.brandName === 'string' ? req.body.brandName.trim().slice(0, 60) : '';
    const markupRaw = Number(req.body?.priceMarkupPct);
    const priceMarkupPct = Number.isFinite(markupRaw) ? Math.min(200, Math.max(-80, markupRaw)) : 0;

    const safeItems = rawItems.slice(0, 12).map((row: Record<string, unknown>, idx: number) => ({
      idx,
      originalTitle: typeof row?.title === 'string' ? row.title.slice(0, 150) : '',
      originalDescription: typeof row?.description === 'string' ? row.description.slice(0, 380) : '',
      originalPrice: Number.isFinite(Number(row?.price)) ? Number(Number(row.price).toFixed(2)) : 6.5,
      competitorShop: typeof row?.shopName === 'string' ? row.shopName.slice(0, 60) : '',
      hoops: Array.isArray(row?.hoops) ? row.hoops.filter((h): h is string => typeof h === 'string').slice(0, 5) : ['100×100 mm', '130×180 mm'],
      formats: Array.isArray(row?.formats) ? row.formats.filter((f): f is string => typeof f === 'string').slice(0, 6) : ['PES', 'DST', 'JEF', 'EXP', 'VP3'],
    }));

    const brandInstruction = brandName
      ? `When mentioning a shop name, use "${brandName}". Never mention any competitor shop name.`
      : 'Never mention any competitor shop name or original seller branding.';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: JSON.stringify(safeItems),
        system_instruction: `You are an expert Etsy SEO specialist and machine embroidery product copywriter.
For each input product, rewrite it completely into a fresh, ORIGINAL, ready-to-publish Etsy listing.
${brandInstruction}

Strict Etsy rules for every item:
1. "title": Completely rewritten, high-converting Etsy SEO title. Maximum 140 characters. Natural comma/pipe phrasing, no trademarked brand names, no competitor shop names.
2. "tags": EXACTLY 13 unique lowercase Etsy search tags. EACH tag MUST be 20 characters or fewer (spaces count!). No duplicates, no punctuation.
3. "description": Well-structured, original plain-text Etsy description (no markdown asterisks or raw HTML). Include:
   - Catchy 2-sentence opening hook
   - WHAT YOU RECEIVE section (digital machine embroidery files, formats list)
   - HOOP SIZES section
   - HOW IT WORKS (instant digital download, unzip, load to machine)
   - CARE & NOTE (digital product only, test stitch recommended)
4. "redesignBrief": 1-2 short, practical sentences suggesting how the seller can visually redesign the motif (color palette, stitch texture, framing, or added lettering) so their listing is genuinely unique.
5. "category": One of "botanical", "geometric", "monogram", "emblems", "borders".
6. "generatorKey": Best matching stitch base from "olive_crest", "moroccan_star", "laurel_wreath", "swallow_emblem", "compass_rose", "botanical_sprig", "art_deco_arch", "atelier_knot", "floral_corner".

Return JSON ONLY:
{
  "results": [
    {
      "idx": 0,
      "title": "...",
      "tags": ["tag 1", "tag 2"],
      "description": "...",
      "redesignBrief": "...",
      "category": "botanical",
      "generatorKey": "olive_crest"
    }
  ]
}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const parsed = extractFirstJsonObject(interaction.output_text ?? '{}') as { results?: unknown[] };
      const rawResults = Array.isArray(parsed.results) ? parsed.results : [];

      const sanitized = rawResults.map((r: unknown, fallbackIdx: number) => {
        const obj = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        const idx = typeof obj.idx === 'number' && obj.idx >= 0 && obj.idx < safeItems.length ? obj.idx : fallbackIdx;
        const src = safeItems[idx];

        let title = typeof obj.title === 'string' ? obj.title.trim() : src.originalTitle;
        if (src.competitorShop) {
          title = title.replace(new RegExp(src.competitorShop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '').trim();
        }
        title = title.replace(/\s+/g, ' ').slice(0, 140);

        const seenTags = new Set<string>();
        const tags: string[] = [];
        if (Array.isArray(obj.tags)) {
          for (const t of obj.tags) {
            if (typeof t !== 'string') continue;
            const clean = t
              .toLowerCase()
              .replace(/[^a-z0-9\s-]/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 20)
              .trim();
            if (clean && !seenTags.has(clean)) {
              seenTags.add(clean);
              tags.push(clean);
            }
            if (tags.length >= 13) break;
          }
        }

        let description = typeof obj.description === 'string' ? obj.description.trim().slice(0, 3500) : '';
        if (src.competitorShop && description) {
          description = description.replace(new RegExp(src.competitorShop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), brandName || 'our studio');
        }

        const redesignBrief = typeof obj.redesignBrief === 'string' ? obj.redesignBrief.trim().slice(0, 400) : '';

        const rawCat = typeof obj.category === 'string' ? obj.category.toLowerCase().trim() : 'botanical';
        const category: AllowedCategory = (ALLOWED_CATEGORIES as readonly string[]).includes(rawCat)
          ? (rawCat as AllowedCategory)
          : 'botanical';

        const rawGen = typeof obj.generatorKey === 'string' ? obj.generatorKey.trim() : '';
        const generatorKey: AllowedGenerator = (ALLOWED_GENERATORS as readonly string[]).includes(rawGen)
          ? (rawGen as AllowedGenerator)
          : pickGeneratorKey(category, `${title} ${description}`);

        const adjustedPrice = Math.max(0.99, Number((src.originalPrice * (1 + priceMarkupPct / 100)).toFixed(2)));

        return {
          idx,
          title,
          tags,
          description,
          redesignBrief,
          price: adjustedPrice,
          category,
          generatorKey,
        };
      });

      res.json({ results: sanitized });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upstream rewrite error';
      console.error('[/api/etsy/rewrite] error:', message);
      if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(502).json({ error: 'The Gemini API key appears invalid or lacks permission. Check Settings > Secrets.' });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ error: 'Quota reached temporarily. Wait a moment and retry this batch.' });
        return;
      }
      res.status(502).json({ error: 'Could not rewrite these listings right now. Try a smaller selection or retry shortly.' });
    }
  });

  // --- Shared Google Drive public library endpoints (GOOD_DESIGNS) ---
  const DEFAULT_DRIVE_FOLDER_ID = '1TQqIsciOfNB6gW_zZq6CMYyQXblrumcF'; // GOOD_DESIGNS
  const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,80}$/;
  const EMBROIDERY_EXTS = ['pes', 'dst', 'jef', 'exp', 'vp3', 'pec', 'xxx'];
  const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
  const FORMAT_PRIORITY = ['pes', 'dst', 'jef', 'exp', 'vp3', 'pec', 'xxx'];

  function decodeHtmlEntities(str: string): string {
    return str
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }

  function sanitizeDownloadName(raw: string): string {
    return raw.replace(/[^a-zA-Z0-9._\- ]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'design.bin';
  }

  const DRIVE_BROWSE_TTL_MS = 15 * 60 * 1000;
  const DRIVE_BROWSE_MAX_ENTRIES = 60;
  const DRIVE_UNPACK_TTL_MS = 20 * 60 * 1000;
  const DRIVE_UNPACK_MAX_ENTRIES = 16;

  interface CachedBrowse {
    ts: number;
    payload: {
      folderId: string;
      folders: Array<{ id: string; name: string }>;
      files: Array<{ id: string; name: string; ext: string; isArchive: boolean; isEmbroidery: boolean }>;
    };
  }
  interface CachedUnpack {
    ts: number;
    payload: {
      sourceName: string;
      previewImage?: string;
      embroideryFiles: Array<{ name: string; ext: string; size: number; base64: string }>;
      allFileNames: string[];
    };
  }

  const driveBrowseCache = new Map<string, CachedBrowse>();
  const driveUnpackCache = new Map<string, CachedUnpack>();

  function setLruCache<T>(map: Map<string, T>, key: string, value: T, maxEntries: number) {
    if (map.has(key)) map.delete(key);
    map.set(key, value);
    while (map.size > maxEntries) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }

  // Browse a public Google Drive folder via embeddedfolderview (strictly drive.google.com only)
  app.get('/api/drive/browse', async (req: Request, res: Response) => {
    const rawId = typeof req.query.folderId === 'string' && req.query.folderId.trim()
      ? req.query.folderId.trim()
      : DEFAULT_DRIVE_FOLDER_ID;
    const forceRefresh = req.query.refresh === '1';
    if (!DRIVE_ID_RE.test(rawId)) {
      res.status(400).json({ error: 'Invalid Drive folder ID.' });
      return;
    }

    if (!forceRefresh) {
      const hit = driveBrowseCache.get(rawId);
      if (hit && Date.now() - hit.ts < DRIVE_BROWSE_TTL_MS) {
        res.setHeader('X-Cache', 'HIT');
        res.json(hit.payload);
        return;
      }
    }

    try {
      const target = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(rawId)}#list`;
      const upstream = await fetch(target, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        redirect: 'follow',
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `Could not read Google Drive folder (HTTP ${upstream.status}).` });
        return;
      }
      const html = await upstream.text();
      const folders: Array<{ id: string; name: string }> = [];
      const files: Array<{ id: string; name: string; ext: string; isArchive: boolean; isEmbroidery: boolean }> = [];
      const seen = new Set<string>();

      const entryRe = /href="(https:\/\/drive\.google\.com\/[^"]+)"[^>]*>[\s\S]*?class="flip-entry-title"[^>]*>([^<]+)</g;
      let match: RegExpExecArray | null;
      while ((match = entryRe.exec(html)) !== null) {
        const href = match[1];
        const name = decodeHtmlEntities(match[2].trim());
        const folderMatch = href.match(/\/folders\/([a-zA-Z0-9_-]{10,80})/);
        if (folderMatch) {
          const id = folderMatch[1];
          if (!seen.has(`f:${id}`)) {
            seen.add(`f:${id}`);
            folders.push({ id, name });
          }
          continue;
        }
        const fileMatch = href.match(/\/d\/([a-zA-Z0-9_-]{10,80})/);
        if (fileMatch) {
          const id = fileMatch[1];
          if (!seen.has(`d:${id}`)) {
            seen.add(`d:${id}`);
            const extMatch = name.match(/\.([a-zA-Z0-9]{2,5})$/);
            const ext = extMatch ? extMatch[1].toLowerCase() : '';
            files.push({
              id,
              name,
              ext,
              isArchive: ext === 'rar' || ext === 'zip',
              isEmbroidery: EMBROIDERY_EXTS.includes(ext),
            });
          }
        }
      }

      const payload = { folderId: rawId, folders, files };
      setLruCache(driveBrowseCache, rawId, { ts: Date.now(), payload }, DRIVE_BROWSE_MAX_ENTRIES);
      res.setHeader('X-Cache', 'MISS');
      res.json(payload);
    } catch (err) {
      console.error('[/api/drive/browse] error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Unable to load Google Drive folder right now.' });
    }
  });

  // Download a single public Drive file safely by validated ID
  app.get('/api/drive/file', async (req: Request, res: Response) => {
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    const rawName = typeof req.query.name === 'string' ? req.query.name : 'design.bin';
    if (!DRIVE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid Drive file ID.' });
      return;
    }

    try {
      const target = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
      const upstream = await fetch(target, { redirect: 'follow' });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Could not download file from Google Drive.' });
        return;
      }
      const lenHeader = Number(upstream.headers.get('content-length') || 0);
      if (lenHeader > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'File exceeds 25 MB limit.' });
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'File exceeds 25 MB limit.' });
        return;
      }
      const safeName = sanitizeDownloadName(rawName);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.send(buf);
    } catch (err) {
      console.error('[/api/drive/file] error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Failed to download Drive file.' });
    }
  });

  // Unpack a Drive .rar/.zip or direct embroidery file and return preview photo + real stitch files
  app.post('/api/drive/unpack', async (req: Request, res: Response) => {
    const id = typeof req.body?.fileId === 'string' ? req.body.fileId.trim() : '';
    const rawName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : 'design';
    if (!DRIVE_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid Drive file ID.' });
      return;
    }

    const cachedUnpack = driveUnpackCache.get(id);
    if (cachedUnpack && Date.now() - cachedUnpack.ts < DRIVE_UNPACK_TTL_MS) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cachedUnpack.payload);
      return;
    }

    const MAX_ARCHIVE_BYTES = 18 * 1024 * 1024;
    const MAX_UNPACKED_TOTAL = 30 * 1024 * 1024;

    try {
      const target = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
      const upstream = await fetch(target, { redirect: 'follow' });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Could not download file from Google Drive.' });
        return;
      }
      const rawBuf = Buffer.from(await upstream.arrayBuffer());
      if (rawBuf.length > MAX_ARCHIVE_BYTES) {
        res.status(413).json({ error: 'Archive is too large (max 18 MB). Download it directly instead.' });
        return;
      }

      const lowerName = rawName.toLowerCase();
      const rawExt = lowerName.match(/\.([a-z0-9]{2,5})$/)?.[1] ?? '';

      interface UnpackedBlob { name: string; ext: string; data: Uint8Array }
      const collected: UnpackedBlob[] = [];
      let totalBytes = 0;

      const pushSafe = (entryName: string, bytes: Uint8Array) => {
        if (collected.length >= 60) return;
        const base = entryName.split('/').pop()?.split('\\').pop() ?? entryName;
        if (!base || base.startsWith('._') || base.startsWith('__MACOSX')) return;
        if (totalBytes + bytes.length > MAX_UNPACKED_TOTAL) return;
        const ext = base.toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1] ?? '';
        totalBytes += bytes.length;
        collected.push({ name: base, ext, data: bytes });
      };

      const expandZipBuffer = async (zipBytes: Uint8Array) => {
        const zip = await JSZip.loadAsync(zipBytes);
        const entries = Object.values(zip.files);
        for (const entry of entries) {
          if (entry.dir) continue;
          const bytes = await entry.async('uint8array');
          if (bytes.length > 8 * 1024 * 1024) continue;
          pushSafe(entry.name, bytes);
        }
      };

      if (EMBROIDERY_EXTS.includes(rawExt)) {
        pushSafe(rawName, new Uint8Array(rawBuf));
      } else if (rawExt === 'zip') {
        await expandZipBuffer(new Uint8Array(rawBuf));
      } else if (rawExt === 'rar') {
        const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
        const extractor = await createExtractorFromData({ data: ab });
        const extracted = extractor.extract({});
        const nestedZips: Uint8Array[] = [];
        for (const file of extracted.files) {
          if (file.fileHeader.flags.directory || !file.extraction) continue;
          const fName = file.fileHeader.name;
          const fExt = fName.toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1] ?? '';
          if (fExt === 'zip' && file.extraction.length <= 15 * 1024 * 1024) {
            nestedZips.push(file.extraction);
          } else {
            pushSafe(fName, file.extraction);
          }
        }
        for (const nz of nestedZips.slice(0, 3)) {
          try {
            await expandZipBuffer(nz);
          } catch {
            // Skip unreadable nested archive gracefully
          }
        }
      } else {
        res.status(400).json({ error: 'Unsupported file type. Select a .rar, .zip, or embroidery stitch file.' });
        return;
      }

      // Pick best real preview photo
      let previewImage: string | undefined;
      const imageCandidates = collected
        .filter((f) => IMAGE_EXTS.includes(f.ext) && f.data.length > 2000 && f.data.length <= 2.5 * 1024 * 1024)
        .sort((a, b) => b.data.length - a.data.length);
      if (imageCandidates[0]) {
        const img = imageCandidates[0];
        const mime = img.ext === 'png' ? 'image/png' : img.ext === 'webp' ? 'image/webp' : 'image/jpeg';
        previewImage = `data:${mime};base64,${Buffer.from(img.data).toString('base64')}`;
      }

      // Pick unique/best embroidery files sorted by format priority
      const embCandidates = collected
        .filter((f) => EMBROIDERY_EXTS.includes(f.ext) && f.data.length > 100 && f.data.length <= 2.5 * 1024 * 1024)
        .sort((a, b) => {
          const pa = FORMAT_PRIORITY.indexOf(a.ext);
          const pb = FORMAT_PRIORITY.indexOf(b.ext);
          return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
        });

      const pickedFormats = new Set<string>();
      const embroideryFiles: Array<{ name: string; ext: string; size: number; base64: string }> = [];
      for (const f of embCandidates) {
        if (embroideryFiles.length >= 6) break;
        const key = `${f.ext}:${f.name.toLowerCase()}`;
        if (pickedFormats.has(key)) continue;
        // Prefer 1 file per extension first so user gets clean variety across machines
        if (pickedFormats.has(`ext:${f.ext}`) && embroideryFiles.length >= 3) continue;
        pickedFormats.add(key);
        pickedFormats.add(`ext:${f.ext}`);
        embroideryFiles.push({
          name: f.name,
          ext: f.ext,
          size: f.data.length,
          base64: Buffer.from(f.data).toString('base64'),
        });
      }

      const unpackPayload = {
        sourceName: rawName,
        previewImage,
        embroideryFiles,
        allFileNames: collected.map((c) => c.name).slice(0, 40),
      };
      setLruCache(driveUnpackCache, id, { ts: Date.now(), payload: unpackPayload }, DRIVE_UNPACK_MAX_ENTRIES);
      res.setHeader('X-Cache', 'MISS');
      res.json(unpackPayload);
    } catch (err) {
      console.error('[/api/drive/unpack] error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Could not unpack this Drive archive. Try downloading the file directly.' });
    }
  });

  // Strict etsystatic image proxy so 2000x2000 Etsy pack canvas export never hits CORS taint
  app.get('/api/image/etsy-proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid image URL.' });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:' || (host !== 'etsystatic.com' && !host.endsWith('.etsystatic.com'))) {
      res.status(403).json({ error: 'Only etsystatic.com images are allowed.' });
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        redirect: 'error',
      });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Image unavailable.' });
        return;
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        res.status(415).json({ error: 'Not an image response.' });
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 8 * 1024 * 1024) {
        res.status(413).json({ error: 'Image too large.' });
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).json({ error: 'Failed to load image.' });
    }
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FilAtelier server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
