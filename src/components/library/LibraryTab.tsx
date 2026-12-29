import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileUp,
  FolderOpen,
  Grid,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { BraceletProject, PatternType } from '../../types/bracelet';
import { getProjectWeavingSummary } from '../../core/weavingProgress';
import { useProjectStore } from '../../store/useProjectStore';
import { generateThumbnailDataUrl } from '../../core/canvasRenderer';

type FilterMode = 'all' | PatternType;

function formatRelativeTimeTr(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'Az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} sa önce`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'Dün';
  if (diffDay < 7) return `${diffDay} gün önce`;
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleDateString('tr-TR');
  }
}

function getDimensionsLabel(project: BraceletProject): string {
  if (project.patternType === 'alpha' && project.alpha) {
    return `${project.alpha.cols} × ${project.alpha.rows}`;
  }
  if (project.patternType === 'normal' && project.normal) {
    return `${project.normal.stringCount} İp · ${project.normal.rows} Satır`;
  }
  return '—';
}

export const LibraryTab: React.FC = () => {
  const projectsList = useProjectStore((s) => s.projectsList);
  const activeProjectId = useProjectStore((s) => s.project.id);
  const openProject = useProjectStore((s) => s.openProject);
  const createNewProject = useProjectStore((s) => s.createNewProject);
  const duplicateProjectById = useProjectStore((s) => s.duplicateProjectById);
  const deleteProjectById = useProjectStore((s) => s.deleteProjectById);
  const importProjectFromJson = useProjectStore((s) => s.importProjectFromJson);

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [lazyThumbs, setLazyThumbs] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auto-cancel inline delete confirmation after 4.5s
  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = window.setTimeout(() => setConfirmDeleteId(null), 4500);
    return () => window.clearTimeout(timer);
  }, [confirmDeleteId]);

  // Lazily generate thumbnails for projects without stored thumbnailDataUrl
  useEffect(() => {
    let cancelled = false;
    const pending = projectsList.filter((p) => {
      const key = `${p.id}:${p.updatedAt}`;
      return !p.thumbnailDataUrl && !lazyThumbs[key];
    });
    if (pending.length === 0) return;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      for (const item of pending) {
        const key = `${item.id}:${item.updatedAt}`;
        try {
          updates[key] = generateThumbnailDataUrl(item, 220);
        } catch {
          // Ignore thumbnail errors for individual items
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setLazyThumbs((prev) => ({ ...prev, ...updates }));
      }
    }, 30);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [projectsList, lazyThumbs]);

  const filteredProjects = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('tr-TR');
    return projectsList.filter((proj) => {
      if (filterMode !== 'all' && proj.patternType !== filterMode) return false;
      if (!normalized) return true;
      return proj.title.toLocaleLowerCase('tr-TR').includes(normalized);
    });
  }, [projectsList, query, filterMode]);

  const counts = useMemo(() => {
    let alpha = 0;
    let normal = 0;
    for (const p of projectsList) {
      if (p.patternType === 'alpha') alpha += 1;
      else normal += 1;
    }
    return { all: projectsList.length, alpha, normal };
  }, [projectsList]);

  const handleOpen = useCallback(
    async (id: string, tab: 'studio' | 'preview' = 'studio') => {
      await openProject(id, tab);
    },
    [openProject],
  );

  const handleCreate = useCallback(
    async (type: PatternType) => {
      setIsBusy(true);
      try {
        const created = await createNewProject(type);
        showToast('success', `"${created.title}" taslak olarak açıldı. Kaydetmek için Kaydet’e basın.`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Yeni şablon oluşturulamadı.');
      } finally {
        setIsBusy(false);
      }
    },
    [createNewProject, showToast],
  );

  const handleDuplicate = useCallback(
    async (proj: BraceletProject) => {
      setIsBusy(true);
      try {
        const copy = await duplicateProjectById(proj.id);
        if (copy) {
          showToast('success', `"${copy.title}" kopyalandı.`);
        }
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Şablon çoğaltılamadı.');
      } finally {
        setIsBusy(false);
      }
    },
    [duplicateProjectById, showToast],
  );

  const handleDeleteConfirmed = useCallback(
    async (proj: BraceletProject) => {
      setConfirmDeleteId(null);
      setIsBusy(true);
      try {
        await deleteProjectById(proj.id);
        showToast('success', `"${proj.title}" silindi.`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Şablon silinemedi.');
      } finally {
        setIsBusy(false);
      }
    },
    [deleteProjectById, showToast],
  );

  const handleImportChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setIsBusy(true);
      try {
        if (file.size > 5 * 1024 * 1024) {
          throw new Error('JSON dosyası çok büyük (en fazla 5 MB desteklenir).');
        }
        const text = await file.text();
        const imported = await importProjectFromJson(text);
        showToast('success', `"${imported.title}" içe aktarıldı.`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'JSON dosyası içe aktarılamadı.');
      } finally {
        setIsBusy(false);
      }
    },
    [importProjectFromJson, showToast],
  );

  const resetFilters = () => {
    setQuery('');
    setFilterMode('all');
  };

  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-4 pb-8 pt-3 md:px-6">
      {/* Hidden JSON File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportChange(e)}
        className="hidden"
      />

      {/* Top Glassmorphic Toolbar */}
      <div className="glass-panel sticky top-0 z-20 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Şablon ara..."
              className="focus-ring w-56 sm:w-64 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] pl-9 pr-8 py-1.5 text-xs text-[var(--text-bright)] placeholder:text-[var(--muted-soft)] focus:border-[var(--border-amber)]"
            />
            {query && (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => setQuery('')}
                className="absolute right-2 rounded p-0.5 text-[var(--muted)] hover:text-[var(--text-bright)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Mode Filter Pills */}
          <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border)]">
            {(
              [
                { id: 'all', label: `Tümü (${counts.all})` },
                { id: 'alpha', label: `Alpha (${counts.alpha})` },
                { id: 'normal', label: `Normal (${counts.normal})` },
              ] as Array<{ id: FilterMode; label: string }>
            ).map((opt) => {
              const active = filterMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterMode(opt.id)}
                  className={`focus-ring rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? opt.id === 'normal'
                        ? 'bg-[var(--petrol)] text-[var(--petrol-text-on)]'
                        : 'bg-[var(--amber)] text-[var(--amber-ink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text-bright)] hover:bg-[var(--elevated)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Creation & Import Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleCreate('alpha')}
            className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--amber)] hover:bg-[var(--amber-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] shadow-[var(--shadow-sm)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Yeni Alpha</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleCreate('normal')}
            className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--petrol)] hover:bg-[var(--petrol-hover)] border border-[var(--petrol-border)] px-3 py-1.5 text-xs font-semibold text-[var(--petrol-text-on)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Yeni Normal</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--elevated)] hover:bg-[var(--elevated-hover)] border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--text-bright)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <FileUp className="h-3.5 w-3.5 text-[var(--amber-text)]" />
            <span>JSON İçe Aktar</span>
          </button>
        </div>
      </div>

      {/* Header Summary */}
      <div className="mb-4 flex items-center justify-between px-1">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text-bright)]">
            Kayıtlı Projelerim
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Kaydet butonuna bastığınız projeler bu cihazda güvenle saklanır.
          </p>
        </div>
        <span className="font-mono-num rounded-full bg-[var(--elevated)] border border-[var(--border)] px-3 py-1 text-[11px] font-medium text-[var(--muted)]">
          {filteredProjects.length} şablon gösteriliyor
        </span>
      </div>

      {/* Empty Search / Filter State */}
      {filteredProjects.length === 0 ? (
        <div className="glass-panel mx-auto my-10 flex max-w-md flex-col items-center rounded-2xl px-8 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--amber-surface)] border border-[var(--border-amber)] text-[var(--amber-text)]">
            <Grid className="h-6 w-6" />
          </div>
          <h3 className="font-display text-sm font-semibold text-[var(--text-bright)]">
            Eşleşen şablon bulunamadı
          </h3>
          <p className="mt-1.5 text-xs text-[var(--muted)]">
            Arama terimini değiştirebilir, filtreyi temizleyebilir veya yeni bir bileklik şablonu
            oluşturabilirsiniz.
          </p>
          <div className="mt-5 flex items-center gap-2">
            {(query || filterMode !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="focus-ring rounded-xl bg-[var(--elevated)] hover:bg-[var(--elevated-hover)] border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-bright)] cursor-pointer"
              >
                Filtreleri Temizle
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCreate('normal')}
              className="focus-ring rounded-xl bg-[var(--amber)] hover:bg-[var(--amber-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--amber-ink)] cursor-pointer"
            >
              Yeni Normal Oluştur
            </button>
          </div>
        </div>
      ) : (
        /* Modern Card Gallery */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filteredProjects.map((proj) => {
            const isActive = proj.id === activeProjectId;
            const thumbKey = `${proj.id}:${proj.updatedAt}`;
            const thumbSrc = proj.thumbnailDataUrl || lazyThumbs[thumbKey];
            const isConfirmingDelete = confirmDeleteId === proj.id;
            const summary = getProjectWeavingSummary(proj);
            const isInProgress = Boolean(summary && summary.isStarted && !summary.isCompleted);
            const maxDots = 7;
            const visibleSwatches = proj.palette.slice(0, maxDots);
            const overflowCount = Math.max(0, proj.palette.length - maxDots);

            return (
              <article
                key={proj.id}
                className={`glass-panel group flex flex-col overflow-hidden rounded-2xl transition-all hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)] ${
                  isActive ? 'ring-1 ring-[var(--amber)] border-[var(--border-amber)]' : ''
                }`}
              >
                {/* Thumbnail Preview */}
                <button
                  type="button"
                  onClick={() => void handleOpen(proj.id)}
                  className="canvas-backdrop relative flex h-44 w-full items-center justify-center overflow-hidden border-b border-[var(--border)] p-3 cursor-pointer"
                  aria-label={`${proj.title} şablonunu stüdyoda aç`}
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={proj.title}
                      className="max-h-full max-w-full rounded-lg object-contain shadow-[var(--shadow-md)] transition-transform duration-200 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[var(--muted-soft)]">
                      <Sparkles className="h-6 w-6 animate-pulse-soft" />
                      <span className="text-[11px]">Önizleme hazırlanıyor...</span>
                    </div>
                  )}

                  {/* Pattern Mode Badge */}
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border backdrop-blur-sm ${
                      proj.patternType === 'alpha'
                        ? 'bg-[var(--amber-surface)] text-[var(--amber-text)] border-[var(--border-amber)]'
                        : 'bg-[var(--petrol-surface)] text-[var(--petrol-ink)] border-[var(--petrol-border)]'
                    }`}
                  >
                    {proj.patternType === 'alpha' ? 'Alpha' : 'Normal'}
                  </span>

                  {/* Active Badge */}
                  {isActive && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[var(--amber)] px-2 py-0.5 text-[10px] font-bold text-[var(--amber-ink)] shadow-[var(--shadow-sm)]">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Aktif</span>
                    </span>
                  )}
                </button>

                {/* Card Metadata */}
                <div className="flex flex-1 flex-col p-3.5">
                  <h3
                    className="font-display truncate text-sm font-semibold text-[var(--text-bright)]"
                    title={proj.title}
                  >
                    {proj.title}
                  </h3>

                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                    <span className="font-mono-num font-medium">{getDimensionsLabel(proj)}</span>
                    <span>{formatRelativeTimeTr(proj.updatedAt)}</span>
                  </div>

                  {/* Color Swatch Dots */}
                  <div className="mt-3 flex items-center gap-1.5">
                    {visibleSwatches.map((sw) => (
                      <span
                        key={sw.id}
                        title={`${sw.name}${sw.code ? ` (${sw.code})` : ''}`}
                        className="h-3.5 w-3.5 rounded-full border border-[var(--border-strong)] shadow-xs"
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                    {overflowCount > 0 && (
                      <span className="font-mono-num text-[10px] font-semibold text-[var(--muted)]">
                        +{overflowCount}
                      </span>
                    )}
                    <span className="ml-auto font-mono-num text-[10px] text-[var(--muted-soft)]">
                      {proj.palette.length} renk
                    </span>
                  </div>

                  {/* Weaving Progress */}
                  {summary && summary.isStarted && (
                    <div className="mt-3 space-y-1">
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--elevated)]">
                        <div
                          className="h-full rounded-full bg-[var(--amber)]"
                          style={{ width: `${summary.percent}%` }}
                        />
                      </div>
                      <p
                        className="font-mono-num text-[10px]"
                        style={{
                          color: summary.isCompleted ? 'var(--petrol-ink)' : 'var(--amber-text)',
                        }}
                      >
                        {summary.isCompleted
                          ? 'Örme tamamlandı ✓'
                          : `Örülüyor · %${summary.percent} (${summary.done}/${summary.total})${summary.fullLength ? ' · Tam Boy' : ''}`}
                      </p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 border-t border-[var(--border)] pt-3">
                    {isConfirmingDelete ? (
                      <div className="flex w-full items-center justify-between gap-1.5 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger)]/40 px-2.5 py-1.5">
                        <span className="text-[11px] font-semibold text-[var(--danger)]">
                          Silinsin mi?
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteConfirmed(proj)}
                            className="focus-ring rounded-lg bg-[var(--danger)] px-2.5 py-0.5 text-[11px] font-semibold text-[#FDFBF4] cursor-pointer"
                          >
                            Evet
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="focus-ring rounded-lg bg-[var(--elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)] cursor-pointer"
                          >
                            İptal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleOpen(proj.id, 'preview')}
                            className={`focus-ring flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2 text-xs font-semibold transition-colors cursor-pointer ${
                              isInProgress
                                ? 'bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] hover:brightness-105'
                                : 'bg-[var(--petrol-surface)] hover:bg-[var(--petrol)] hover:text-[var(--petrol-text-on)] border-[var(--petrol-border)] text-[var(--petrol-ink)]'
                            }`}
                          >
                            <ListChecks className="h-3.5 w-3.5 shrink-0" />
                            <span>{isInProgress ? 'Devam Et' : 'Canlı Ör'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleOpen(proj.id, 'studio')}
                            className="focus-ring flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--amber-surface)] hover:bg-[var(--amber-surface-strong)] border border-[var(--border-amber)] px-2 text-xs font-semibold text-[var(--amber-text)] transition-colors cursor-pointer"
                            title="Stüdyoda düzenle"
                          >
                            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                            <span>Düzenle</span>
                          </button>
                        </div>

                        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDuplicate(proj)}
                            className="focus-ring flex h-7 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[var(--elevated)] hover:bg-[var(--elevated-hover)] border border-[var(--border)] px-2 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text-bright)] transition-colors cursor-pointer"
                          >
                            <Copy className="h-3 w-3 shrink-0" />
                            <span>Çoğalt</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(proj.id)}
                            className="focus-ring flex h-7 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[var(--elevated)] hover:bg-[var(--danger-surface)] border border-[var(--border)] hover:border-[var(--danger)]/40 px-2 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3 shrink-0" />
                            <span>Sil</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`glass-elevated fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium shadow-[var(--shadow-lg)] ${
            toast.kind === 'success'
              ? 'border-[var(--petrol-border)] text-[var(--text-bright)]'
              : 'border-[var(--danger)] text-[var(--danger)]'
          }`}
        >
          <CheckCircle2
            className={`h-4 w-4 ${
              toast.kind === 'success' ? 'text-[var(--petrol-ink)]' : 'text-[var(--danger)]'
            }`}
          />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};
