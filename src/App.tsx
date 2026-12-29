import React, { useCallback, useEffect, useState } from 'react';
import { Lightbulb, Download, FolderKanban, Sparkles, X } from 'lucide-react';
import { registerThumbnailGenerator, useProjectStore } from './store/useProjectStore';
import { generateThumbnailDataUrl } from './core/canvasRenderer';
import { StartPage } from './components/layout/StartPage';
import './flow.css';
import { TopBar, type PrimaryWorkspaceId } from './components/layout/TopBar';
import { GeneratorTab } from './components/generator/GeneratorTab';
import { PhotoTab } from './components/photo/PhotoTab';
import { StudioTab } from './components/studio/StudioTab';
import { PatternPreviewTab } from './components/preview/PatternPreviewTab';
import { WristCalculatorTab } from './components/sizing/WristCalculatorTab';
import { LibraryTab } from './components/library/LibraryTab';
import { ExportStudio } from './components/export/ExportStudio';
import type { StudioTabId, ThemeMode } from './types/bracelet';

// Register thumbnail generator once before store initialization
registerThumbnailGenerator(generateThumbnailDataUrl);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

const TAB_KEYS: Record<string, StudioTabId> = {
  '1': 'studio',
  '2': 'preview',
  '3': 'sizing',
  '4': 'library',
  '5': 'export',
  '6': 'photo',
  '7': 'generator',
};

interface WorkspaceOverlayDrawerProps {
  kind: 'library' | 'export';
  theme: ThemeMode;
  returnWorkspace: PrimaryWorkspaceId;
  onClose: () => void;
}

function WorkspaceOverlayDrawer({
  kind,
  theme,
  returnWorkspace,
  onClose,
}: WorkspaceOverlayDrawerProps): React.ReactElement {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const isLibrary = kind === 'library';
  const Icon = isLibrary ? FolderKanban : Download;
  const title = isLibrary ? 'Projelerim' : 'Dışa Aktarma Stüdyosu';
  const subtitle = isLibrary
    ? 'Kayıtlı projelerinizi açın, canlı örmeye devam edin veya yeni şablon başlatın'
    : 'PNG, SVG ve PDF · Tek desen veya desen kitapçığı';
  const returnLabel = {
    home: 'Desen seçimine dön',
    photo: 'Fotoğrafa Dön',
    generator: 'Desen Üreticiye Dön',
    preview: 'Tam Şablona Dön',
    sizing: 'Bilek & Kesime Dön',
    studio: 'Stüdyoya Dön',
  }[returnWorkspace];

  const scrimColor =
    theme === 'dark' ? 'rgba(18, 15, 12, 0.56)' : 'rgba(54, 29, 0, 0.24)';
  const panelSurface =
    theme === 'dark' ? 'rgba(27, 24, 21, 0.93)' : 'rgba(253, 251, 244, 0.94)';

  return (
    <div
      className="absolute inset-0 z-40 flex justify-end overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-overlay-title"
    >
      {/* Frosted warm backdrop — click outside to return immediately to live canvas */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 transition-opacity duration-200"
        style={{
          backgroundColor: scrimColor,
          backdropFilter: 'blur(5px)',
          WebkitBackdropFilter: 'blur(5px)',
          opacity: entered ? 1 : 0,
        }}
      />

      {/* Glassmorphic slide-over panel */}
      <aside
        className={`relative z-10 flex h-full flex-col overflow-hidden border-l rounded-l-2xl transition-all duration-200 ease-out ${
          isLibrary ? 'w-[min(92vw,1140px)]' : 'w-[min(94vw,1260px)]'
        }`}
        style={{
          backgroundColor: panelSurface,
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-lg)',
          opacity: entered ? 1 : 0,
          transform: entered ? 'translateX(0)' : 'translateX(20px)',
        }}
      >
        {/* Drawer header bar */}
        <div
          className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4 md:px-6"
          style={{
            backgroundColor: 'var(--glass-bg)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
              style={
                isLibrary
                  ? {
                      backgroundColor: 'var(--amber-surface)',
                      borderColor: 'var(--border-amber)',
                      color: 'var(--amber-text)',
                    }
                  : {
                      backgroundColor: 'var(--petrol-surface)',
                      borderColor: 'var(--petrol-border)',
                      color: 'var(--petrol-ink)',
                    }
              }
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <h2
                id="workspace-overlay-title"
                className="font-display truncate text-sm font-semibold tracking-tight"
                style={{ color: 'var(--text-bright)' }}
              >
                {title}
              </h2>
              <p
                className="hidden truncate text-[11px] sm:block"
                style={{ color: 'var(--muted)' }}
              >
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="focus-ring hidden cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--elevated-hover)] sm:flex"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
              title={`${returnLabel} (Esc)`}
            >
              <span>{returnLabel}</span>
              <kbd
                className="font-mono-num rounded px-1 text-[10px]"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--muted-soft)',
                  border: '1px solid var(--border)',
                }}
              >
                Esc
              </kbd>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Paneli kapat"
              title="Kapat (Esc)"
              className="focus-ring flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:bg-[var(--elevated-hover)]"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable drawer content */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {isLibrary ? <LibraryTab /> : <ExportStudio />}
        </div>
      </aside>
    </div>
  );
}

function EditorHint() {
  const normal = useProjectStore(s => s.project.patternType === 'normal');
  const knots = useProjectStore(s => s.normalEditorStyle === 'knots');
  const tip = normal && knots
    ? 'Düğümü döndürmek için sağ tıkla.'
    : 'Soldan renk seç ve sürükleyerek boya.' + (normal ? ' Sağ tıkla renk al.' : '');
  return <span>{tip} Boşluk ve sürükleme ile kaydır, tekerlekle yakınlaştır.</span>;
}

export function App(): React.ReactElement {
  const isInitialized = useProjectStore((s) => s.isInitialized);
  const initialize = useProjectStore((s) => s.initialize);
  const projectId = useProjectStore(s => s.project.id);
  const activeTab = useProjectStore((s) => s.activeTab);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const theme = useProjectStore((s) => s.theme);
  const errorMessage = useProjectStore((s) => s.errorMessage);
  const clearError = useProjectStore((s) => s.clearError);

  const [lastWorkspace, setLastWorkspace] = useState<PrimaryWorkspaceId>('home');

  const isOverlayOpen = activeTab === 'library' || activeTab === 'export';
  const currentWorkspace: PrimaryWorkspaceId =
    activeTab !== 'library' && activeTab !== 'export'
      ? activeTab
      : lastWorkspace;

  // Remember the active primary workspace so overlays return cleanly without remounting
  useEffect(() => {
    if (activeTab !== 'library' && activeTab !== 'export') {
      setLastWorkspace(activeTab);
    }
  }, [activeTab]);

  const closeOverlay = useCallback(() => {
    setActiveTab(currentWorkspace);
  }, [setActiveTab, currentWorkspace]);

  // Sync theme attribute on document root
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Ensure thumbnail generator stays registered and hydrate Dexie database
  useEffect(() => {
    registerThumbnailGenerator(generateThumbnailDataUrl);
    void initialize();
  }, [initialize]);

  useEffect(() => {
    let closing = false;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const state = useProjectStore.getState();
      if (!state.isDirty) return;
      event.preventDefault();
      event.returnValue = true;
      if (!window.ilmekDesktop?.isDesktop || closing) return;
      closing = true;
      void state.saveNow().then(() => {
        closing = false;
        const latest = useProjectStore.getState();
        if (!latest.isDirty) {
          window.close();
        } else if (latest.saveStatus === 'error' &&
          window.confirm('Kayıt başarısız. Son değişiklikleri kaybetmeyi kabul edip çıkmak istiyor musunuz?')) {
          window.removeEventListener('beforeunload', beforeUnload);
          window.close();
        }
      });
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  // Global keyboard shortcuts (Undo/Redo + 1-4 navigation + Esc to close overlay)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOverlayOpen) {
        if (isEditableTarget(e.target)) {
          (e.target as HTMLElement).blur();
        }
        e.preventDefault();
        closeOverlay();
        return;
      }

      if (isEditableTarget(e.target)) return;

      const isMod = e.ctrlKey || e.metaKey;
      if (isMod) {
        if (isOverlayOpen || currentWorkspace === 'home' || currentWorkspace === 'photo' || currentWorkspace === 'generator') return;
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          useProjectStore.temporal.getState().undo();
          return;
        }
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          useProjectStore.temporal.getState().redo();
          return;
        }
        return;
      }

      if (!e.altKey) {
        const targetTab = TAB_KEYS[e.key];
        if (targetTab) {
          e.preventDefault();
          setActiveTab(targetTab);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveTab, isOverlayOpen, closeOverlay, currentWorkspace]);

  if (!isInitialized) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-4 px-6"
        style={{
          background:
            theme === 'light'
              ? 'radial-gradient(circle at 50% 42%, rgba(242, 169, 0, 0.16), var(--bg) 68%)'
              : 'radial-gradient(circle at 50% 42%, rgba(242, 169, 0, 0.12), var(--bg) 68%)',
          color: 'var(--text)',
        }}
      >
        <div
          className="flex h-14 w-14 items-center justify-center rounded-2xl border"
          style={{
            backgroundColor: 'var(--panel)',
            borderColor: 'var(--border-amber)',
            boxShadow: 'var(--shadow-amber)',
          }}
        >
          <Sparkles className="h-7 w-7 animate-pulse-soft" style={{ color: 'var(--amber)' }} />
        </div>
        <div className="text-center">
          <h1
            className="font-display text-lg font-bold tracking-tight"
            style={{ color: 'var(--text-bright)' }}
          >
            İlmek Atölyesi
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            Örnek şablonlar ve stüdyo hazırlanıyor...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <TopBar activeWorkspace={currentWorkspace} />

      {errorMessage && (
        <div
          role="alert"
          className="mx-4 mt-2 flex items-center justify-between gap-3 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-surface)] px-4 py-2 text-xs text-[var(--danger)]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Hata mesajını kapat"
            className="cursor-pointer rounded p-0.5 hover:bg-[var(--danger)]/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* Live primary workspace stays mounted while Kütüphane / Dışa Aktar overlays open */}
        {currentWorkspace === 'home' ? <StartPage /> : currentWorkspace === 'studio' ? (
          <StudioTab key={projectId} />
        ) : currentWorkspace === 'preview' ? (
          <PatternPreviewTab key={projectId} />
        ) : currentWorkspace === 'sizing' ? (
          <WristCalculatorTab />
        ) : null}
        <div hidden={currentWorkspace !== 'photo'} className="h-full">
          <PhotoTab />
        </div>

        {currentWorkspace === 'generator' && <GeneratorTab />}

        {isOverlayOpen && (
          <WorkspaceOverlayDrawer
            kind={activeTab}
            theme={theme}
            returnWorkspace={currentWorkspace}
            onClose={closeOverlay}
          />
        )}
      </main>
      {!isOverlayOpen && (currentWorkspace === 'home' || currentWorkspace === 'studio') &&
        <footer className="flow-tip"><Lightbulb size={19}/>
          {currentWorkspace === 'home'
            ? 'Hazır desenler yeni proje olarak açılır. Kayıtlı projelerin ve canlı örme ilerlemen otomatik saklanır.'
            : <EditorHint />}
        </footer>}
    </div>
  );
}

export default App;
