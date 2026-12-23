import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Download,
  FileArchive,
  Folder,
  FolderPlus,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { parseEmbroideryFile } from '../embroidery/parsers';
import { bytesToBase64, exportEmbroideryFormat } from '../embroidery/writers';
import type { Translations } from '../i18n/translations';
import type {
  CatalogCategory,
  EmbroideryDesign,
  ExportFormat,
  SavedEtsyListing,
} from '../types/embroidery';

const ROOT_DRIVE_FOLDER = { id: '1TQqIsciOfNB6gW_zZq6CMYyQXblrumcF', name: 'GOOD_DESIGNS' };

interface DriveFolder {
  id: string;
  name: string;
}

interface DriveFile {
  id: string;
  name: string;
  ext: string;
  isArchive: boolean;
  isEmbroidery: boolean;
}

interface DriveBatchEntry {
  listing: SavedEtsyListing;
  realDesign: EmbroideryDesign | null;
}

interface DriveBrowserViewProps {
  t: Translations;
  existingDriveIds?: Set<string>;
  onAddListingWithDesign: (listing: SavedEtsyListing, realDesign: EmbroideryDesign | null) => void;
  onAddListingsBatch?: (entries: DriveBatchEntry[]) => void;
  onOpenDesignInConverter: (design: EmbroideryDesign, fileName: string) => void;
  onToast: (message: string) => void;
  onViewLibrary: () => void;
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function prettifyFileName(name: string): string {
  return name
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+\d{2}$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function guessCategoryFromPath(folderName: string, fileName: string): Exclude<CatalogCategory, 'all'> {
  const lower = `${folderName} ${fileName}`.toLowerCase();
  if (lower.includes('alphabet') || lower.includes('letter') || lower.includes('number') || lower.includes('monogram')) {
    return 'monogram';
  }
  if (lower.includes('badge') || lower.includes('patch') || lower.includes('crest') || lower.includes('shield')) {
    return 'emblems';
  }
  if (lower.includes('frame') || lower.includes('border') || lower.includes('applique')) {
    return 'borders';
  }
  if (lower.includes('star') || lower.includes('geo')) {
    return 'geometric';
  }
  return 'botanical';
}

function buildInstantEtsyMetadata(
  niceTitle: string,
  folderName: string,
  category: Exclude<CatalogCategory, 'all'>,
  parsedDesign: EmbroideryDesign | null
): { title: string; tags: string[]; description: string } {
  const cleanTitle = niceTitle.replace(/\s+/g, ' ').trim();
  const title = `${cleanTitle} Machine Embroidery Design | Instant Download PES DST JEF EXP VP3`.slice(0, 140);

  const rawWords = `${cleanTitle} ${folderName}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'good', 'designs', 'other', 'top', 'potential'].includes(w));

  const candidateTags = [
    ...rawWords.slice(0, 4).map((w) => `${w} embroidery`.slice(0, 20).trim()),
    ...rawWords.slice(0, 2),
    'embroidery design',
    'machine embroidery',
    'instant download',
    'pes dst jef exp vp3',
    'digital embroidery',
    `${category} design`.slice(0, 20).trim(),
    'diy embroidery file',
    'embroidery pattern',
    'hoop embroidery',
    'craft stitch file',
    'stitch file bundle',
  ];

  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of candidateTags) {
    const clean = raw.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      tags.push(clean);
    }
    if (tags.length >= 13) break;
  }

  const sizeBlock = parsedDesign
    ? `- Exact Size: ${parsedDesign.bounds.widthMm.toFixed(1)} × ${parsedDesign.bounds.heightMm.toFixed(1)} mm (${(parsedDesign.bounds.widthMm / 25.4).toFixed(2)}" × ${(parsedDesign.bounds.heightMm / 25.4).toFixed(2)}")\n- Total Stitches: ${parsedDesign.stitchCount.toLocaleString()}\n- Thread Color Stops: ${parsedDesign.colors.length}\n`
    : '';

  const description = [
    `${cleanTitle} — clean, ready-to-stitch machine embroidery design (${folderName}).`,
    '',
    'WHAT YOU RECEIVE:',
    '- Instant digital download ZIP containing all major machine formats',
    '- Formats: PES, DST, JEF, EXP, VP3, PEC, SVG',
    sizeBlock.trimEnd(),
    '',
    'COMPATIBLE MACHINES:',
    'Brother, BabyLock, Janome, Elna, Bernina, Melco, Tajima, Pfaff & Husqvarna Viking.',
    '',
    'HOW IT WORKS:',
    '1. Complete your order on Etsy',
    '2. Download the ZIP archive from your Etsy Purchases page',
    '3. Extract and pick the file format for your machine',
    '4. Always run a quick test stitch on scrap fabric first',
    '',
    'NOTE: This is a digital embroidery file only — no physical item will be shipped.',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return { title, tags, description };
}

export function DriveBrowserView({
  existingDriveIds,
  onAddListingWithDesign,
  onAddListingsBatch,
  onOpenDesignInConverter,
  onToast,
  onViewLibrary,
}: DriveBrowserViewProps) {
  const folderCacheRef = useRef<Map<string, { folders: DriveFolder[]; files: DriveFile[] }>>(new Map());
  const [breadcrumbs, setBreadcrumbs] = useState<DriveFolder[]>([ROOT_DRIVE_FOLDER]);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [lastBatchMsg, setLastBatchMsg] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const currentFolder = breadcrumbs[breadcrumbs.length - 1];

  const loadFolder = async (folderId: string, forceRefresh = false) => {
    setErrorMsg(null);
    setSelectedIds(new Set());

    if (!forceRefresh) {
      const cached = folderCacheRef.current.get(folderId);
      if (cached) {
        setFolders(cached.folders);
        setFiles(cached.files);
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(true);
    try {
      const url = `/api/drive/browse?folderId=${encodeURIComponent(folderId)}${forceRefresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(typeof data?.error === 'string' ? data.error : 'Could not load Drive folder.');
        return;
      }
      const nextFolders = Array.isArray(data?.folders) ? (data.folders as DriveFolder[]) : [];
      const nextFiles = Array.isArray(data?.files) ? (data.files as DriveFile[]) : [];
      folderCacheRef.current.set(folderId, { folders: nextFolders, files: nextFiles });
      setFolders(nextFolders);
      setFiles(nextFiles);
    } catch {
      setErrorMsg('Network error loading Google Drive folder.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFolder(currentFolder.id);
  }, [currentFolder.id]);

  const filteredFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? folders.filter((f) => f.name.toLowerCase().includes(q)) : folders;
  }, [folders, search]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? files.filter((f) => f.name.toLowerCase().includes(q)) : files;
  }, [files, search]);

  const selectableFiles = useMemo(
    () => filteredFiles.filter((f) => f.isArchive || f.isEmbroidery),
    [filteredFiles]
  );

  const allSelectableChecked =
    selectableFiles.length > 0 && selectableFiles.every((f) => selectedIds.has(f.id));

  const unpackAndParse = async (file: DriveFile) => {
    const res = await fetch('/api/drive/unpack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileId: file.id, fileName: file.name }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(typeof data?.error === 'string' ? data.error : 'Could not unpack archive.');
    }

    const embFiles = Array.isArray(data?.embroideryFiles) ? data.embroideryFiles : [];
    let parsedDesign: EmbroideryDesign | null = null;
    let pickedFileName = file.name;

    for (const ef of embFiles) {
      try {
        const ab = base64ToArrayBuffer(ef.base64);
        parsedDesign = parseEmbroideryFile(ab, ef.name);
        pickedFileName = ef.name;
        break;
      } catch {
        // try next format inside archive
      }
    }

    const previewImage =
      typeof data?.previewImage === 'string' && data.previewImage.startsWith('data:image/')
        ? data.previewImage
        : undefined;

    return {
      parsedDesign,
      pickedFileName,
      previewImage,
    };
  };

  const buildEntryFromFile = async (file: DriveFile): Promise<DriveBatchEntry> => {
    const { parsedDesign, pickedFileName, previewImage } = await unpackAndParse(file);
    const niceTitle = prettifyFileName(file.name);
    const category = guessCategoryFromPath(currentFolder.name, file.name);
    const formats: ExportFormat[] = ['PES', 'DST', 'JEF', 'EXP', 'VP3'];
    const { title, tags, description } = buildInstantEtsyMetadata(
      niceTitle,
      currentFolder.name,
      category,
      parsedDesign
    );

    let attachedDstBase64: string | undefined;
    if (parsedDesign) {
      try {
        const dstBytes = exportEmbroideryFormat(parsedDesign, 'DST');
        if (dstBytes.length <= 120000) attachedDstBase64 = bytesToBase64(dstBytes);
      } catch {
        attachedDstBase64 = undefined;
      }
    }

    const now = Date.now();
    const listing: SavedEtsyListing = {
      id: `drv_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
      status: 'ready',
      originalTitle: file.name,
      originalPrice: 5.5,
      title,
      tags,
      description,
      price: 5.5,
      category,
      compatibleHoops:
        parsedDesign && parsedDesign.bounds.widthMm <= 100 && parsedDesign.bounds.heightMm <= 100
          ? ['100×100 mm', '130×180 mm']
          : ['130×180 mm', '160×260 mm'],
      formats,
      generatorKey: 'olive_crest',
      colorTheme: 'classic',
      attachedFileName: parsedDesign ? pickedFileName : undefined,
      attachedStitchCount: parsedDesign?.stitchCount,
      attachedWidthMm: parsedDesign?.bounds.widthMm,
      attachedHeightMm: parsedDesign?.bounds.heightMm,
      attachedDstBase64,
      driveFileId: file.id,
      realPreviewDataUrl: previewImage,
    };

    return { listing, realDesign: parsedDesign };
  };

  const commitBatchEntries = (entries: DriveBatchEntry[], fileIds: string[]) => {
    if (entries.length === 0) return;
    if (onAddListingsBatch) {
      onAddListingsBatch(entries);
    } else {
      for (const e of entries) onAddListingWithDesign(e.listing, e.realDesign);
    }
    setAddedIds((prev) => {
      const next = new Set(prev);
      fileIds.forEach((fid) => next.add(fid));
      return next;
    });
  };

  const handleAddSingle = async (file: DriveFile) => {
    setBusyFileId(file.id);
    setErrorMsg(null);
    setLastBatchMsg(null);
    try {
      const entry = await buildEntryFromFile(file);
      commitBatchEntries([entry], [file.id]);
      const msg = entry.realDesign
        ? `Added ${entry.listing.attachedFileName} (${entry.realDesign.stitchCount.toLocaleString()} stitches)`
        : `Added ${prettifyFileName(file.name)}`;
      setLastBatchMsg(msg);
      onToast(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to prepare design from Drive.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleBatchAdd = async () => {
    const targets = selectableFiles.filter((f) => selectedIds.has(f.id));
    if (targets.length === 0) return;

    setErrorMsg(null);
    setLastBatchMsg(null);
    setBatchProgress({ done: 0, total: targets.length });

    const CONCURRENCY = 3;
    const collected: DriveBatchEntry[] = [];
    const succeededIds: string[] = [];
    let failedCount = 0;
    let completed = 0;

    let cursor = 0;
    const worker = async () => {
      while (cursor < targets.length) {
        const myIndex = cursor++;
        const file = targets[myIndex];
        try {
          const entry = await buildEntryFromFile(file);
          collected.push(entry);
          succeededIds.push(file.id);
        } catch {
          failedCount++;
        } finally {
          completed++;
          setBatchProgress({ done: completed, total: targets.length });
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, () => worker()));
      commitBatchEntries(collected, succeededIds);
      setSelectedIds(new Set());
      const msg =
        failedCount > 0
          ? `Added ${collected.length} designs to My Library (${failedCount} skipped)`
          : `Added ${collected.length} real designs to My Library`;
      setLastBatchMsg(msg);
      onToast(msg);
    } finally {
      setBatchProgress(null);
    }
  };

  const handleOpenInConverter = async (file: DriveFile) => {
    setBusyFileId(file.id);
    setErrorMsg(null);
    try {
      const { parsedDesign, pickedFileName } = await unpackAndParse(file);
      if (!parsedDesign) {
        setErrorMsg('No readable .PES/.DST/.JEF/.EXP/.VP3 stitch file found inside this archive.');
        return;
      }
      onOpenDesignInConverter(parsedDesign, pickedFileName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to open Drive file.');
    } finally {
      setBusyFileId(null);
    }
  };

  const toggleFile = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableFiles.map((f) => f.id)));
    }
  };

  const isBusyAnything = Boolean(busyFileId) || Boolean(batchProgress);

  return (
    <div className="mt-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-zinc-200 bg-zinc-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {breadcrumbs.map((b, idx) => (
            <div key={b.id} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />}
              <button
                type="button"
                onClick={() => setBreadcrumbs((prev) => prev.slice(0, idx + 1))}
                className={`font-medium cursor-pointer ${
                  idx === breadcrumbs.length - 1
                    ? 'text-zinc-900 font-semibold'
                    : 'text-[#1E3A8A] hover:underline'
                }`}
              >
                {b.name}
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter designs..."
              className="w-full h-8 ps-8 pe-3 text-xs rounded-md border border-zinc-300 bg-white focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <button
            type="button"
            onClick={() => loadFolder(currentFolder.id, true)}
            className="p-1.5 h-8 w-8 flex items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            title="Refresh folder from Drive"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Batch Action Bar */}
      {selectableFiles.length > 0 && !isLoading && (
        <div className="px-4 sm:px-5 py-2.5 border-b border-zinc-200 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allSelectableChecked}
              onChange={toggleSelectAll}
              disabled={isBusyAnything}
              className="rounded accent-[#1E3A8A] cursor-pointer"
            />
            <span>
              Select all ({selectableFiles.length})
              {selectedIds.size > 0 && (
                <span className="ms-1.5 font-mono text-[#1E3A8A]">· {selectedIds.size} selected</span>
              )}
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.size === 0 || isBusyAnything}
              onClick={handleBatchAdd}
              className="inline-flex items-center gap-1.5 px-3.5 h-8 text-xs font-medium rounded-md bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-50"
            >
              {batchProgress ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FolderPlus className="w-3.5 h-3.5" />
              )}
              {batchProgress
                ? `Adding ${batchProgress.done} / ${batchProgress.total}...`
                : `Add Selected (${selectedIds.size})`}
            </button>
          </div>
        </div>
      )}

      {lastBatchMsg && (
        <div className="m-4 mb-0 px-4 py-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Check className="w-3.5 h-3.5 text-emerald-700" />
            {lastBatchMsg}
          </span>
          <button
            type="button"
            onClick={onViewLibrary}
            className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
          >
            Open My Library →
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="m-4 mb-0 px-4 py-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="p-12 flex flex-col items-center justify-center text-zinc-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#1E3A8A]" />
          Loading {currentFolder.name}...
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Subfolders */}
          {filteredFolders.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredFolders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setBreadcrumbs((prev) => [...prev, folder]);
                  }}
                  className="flex items-center gap-3 p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/60 hover:bg-[#EFF6FF] hover:border-[#1E3A8A]/40 text-start transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-zinc-200 flex items-center justify-center text-[#1E3A8A] shrink-0">
                    <Folder className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-zinc-900 truncate">{folder.name}</div>
                    <div className="text-[11px] text-zinc-500">Google Drive Collection</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {/* Files */}
          {filteredFiles.length > 0 && (
            <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden">
              {filteredFiles.map((file) => {
                const isBusy = busyFileId === file.id;
                const canUnpack = file.isArchive || file.isEmbroidery;
                const isChecked = selectedIds.has(file.id);
                const isAdded = addedIds.has(file.id) || (existingDriveIds?.has(file.id) ?? false);
                const dlUrl = `/api/drive/file?id=${encodeURIComponent(file.id)}&name=${encodeURIComponent(file.name)}`;

                return (
                  <div
                    key={file.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isChecked ? 'bg-[#EFF6FF]/60' : 'bg-white hover:bg-zinc-50/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {canUnpack ? (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isBusyAnything}
                          onChange={() => toggleFile(file.id)}
                          aria-label={`Select ${file.name}`}
                          className="rounded accent-[#1E3A8A] cursor-pointer shrink-0"
                        />
                      ) : (
                        <span className="w-4 shrink-0" />
                      )}
                      <div className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-700 shrink-0">
                        {file.isEmbroidery ? (
                          <Sparkles className="w-4 h-4 text-[#1E3A8A]" />
                        ) : (
                          <FileArchive className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-medium text-zinc-900 truncate">{file.name}</span>
                          {isAdded && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              Added
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono uppercase text-zinc-500">
                          {file.ext || 'file'} · Google Drive
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canUnpack && (
                        <>
                          <button
                            type="button"
                            disabled={isBusyAnything}
                            onClick={() => handleOpenInConverter(file)}
                            className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-md border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Wrench className="w-3.5 h-3.5" />
                            )}
                            Converter
                          </button>
                          <button
                            type="button"
                            disabled={isBusyAnything}
                            onClick={() => handleAddSingle(file)}
                            className="inline-flex items-center gap-1.5 px-3.5 h-8 text-xs font-medium rounded-md bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FolderPlus className="w-3.5 h-3.5" />
                            )}
                            Add
                          </button>
                        </>
                      )}
                      <a
                        href={dlUrl}
                        download={file.name}
                        className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-medium rounded-md border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
                        title="Download original file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filteredFolders.length === 0 && filteredFiles.length === 0 && (
            <div className="p-8 text-center text-sm text-zinc-500">
              No matching designs in this folder.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
