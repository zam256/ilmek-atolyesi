import { KnotGuide } from './KnotGuide';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import {
  AlertCircle,
  Download,
  Eye,
  FolderKanban,
  ImagePlus,
  WandSparkles,
  Loader2,
  Moon,
  Palette,
  Redo2,
  Ruler,
  Sun,
  Undo2,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import type { PatternType } from '../../types/bracelet';

export type PrimaryWorkspaceId = 'studio' | 'preview' | 'sizing' | 'photo' | 'generator';

interface TopBarProps {
  /** Underlying workspace kept mounted while Kütüphane or Dışa Aktar overlay is open */
  activeWorkspace?: PrimaryWorkspaceId;
}

const WORKSPACE_TABS: Array<{
  id: PrimaryWorkspaceId;
  label: string;
  shortLabel: string;
  shortcut: string;
  tooltip: string;
  icon: typeof Palette;
}> = [
  {
    id: 'studio',
    label: 'Stüdyo',
    shortLabel: 'Stüdyo',
    shortcut: '1',
    tooltip: 'Stüdyo — Çiz & Gör çalışma alanı (Kısayol: 1)',
    icon: Palette,
  },
  {
    id: 'preview',
    label: 'Tam Şablon',
    shortLabel: 'Şablon',
    shortcut: '2',
    tooltip: 'Tam Şablon — Teknik diyagram ve gerçekçi bileklik önizlemesi (Kısayol: 2)',
    icon: Eye,
  },
  {
    id: 'sizing',
    label: 'Bilek & Kesim',
    shortLabel: 'Kesim',
    shortcut: '3',
    tooltip: 'Bilek Ölçüsü & İp Kesim Hesaplayıcı (Kısayol: 3)',
    icon: Ruler,
  },
  {
    id: 'photo',
    label: 'Fotoğraftan',
    shortLabel: 'Fotoğraf',
    shortcut: '6',
    tooltip: 'Fotoğraftan Alpha şablonu oluştur (Kısayol: 6)',
    icon: ImagePlus,
  },
  {
    id: 'generator',
    label: 'Desen Üret',
    shortLabel: 'Üret',
    shortcut: '7',
    tooltip: 'Otomatik desen üretici (Kısayol: 7)',
    icon: WandSparkles,
  },
];

export function TopBar({ activeWorkspace }: TopBarProps) {
  const projectTitle = useProjectStore((s) => s.project.title);
  const patternType = useProjectStore((s) => s.project.patternType);
  const activeTab = useProjectStore((s) => s.activeTab);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const theme = useProjectStore((s) => s.theme);

  const setProjectTitle = useProjectStore((s) => s.setProjectTitle);
  const setPatternType = useProjectStore((s) => s.setPatternType);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const toggleTheme = useProjectStore((s) => s.toggleTheme);
  const saveNow = useProjectStore((s) => s.saveNow);

  const canUndo = useStore(useProjectStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useProjectStore.temporal, (s) => s.futureStates.length > 0);
  const undo = useStore(useProjectStore.temporal, (s) => s.undo);
  const redo = useStore(useProjectStore.temporal, (s) => s.redo);

  const [draftTitle, setDraftTitle] = useState(projectTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  const isOverlayOpen = activeTab === 'library' || activeTab === 'export';
  const resolvedWorkspace: PrimaryWorkspaceId =
    !isOverlayOpen
      ? activeTab
      : (activeWorkspace ?? 'studio');

  useEffect(() => {
    if (!isEditingTitle) {
      setDraftTitle(projectTitle);
    }
  }, [projectTitle, isEditingTitle]);

  const commitTitle = () => {
    setIsEditingTitle(false);
    const cleaned = draftTitle.trim();
    if (!cleaned) {
      setDraftTitle(projectTitle);
      return;
    }
    if (cleaned !== projectTitle) {
      setProjectTitle(cleaned);
    }
  };

  const handleModeSwitch = (mode: PatternType) => {
    if (mode !== patternType) {
      setPatternType(mode);
    }
  };

  const handleToggleOverlay = (overlay: 'library' | 'export') => {
    if (activeTab === overlay) {
      setActiveTab(resolvedWorkspace);
    } else {
      setActiveTab(overlay);
    }
  };

  const saveLabel =
    saveStatus === 'saving'
      ? 'Değişiklikler kaydediliyor...'
      : saveStatus === 'error'
        ? 'Kayıt hatası — tekrar denemek için tıklayın'
        : 'Otomatik kaydedildi (şimdi kaydet)';

  const creating = resolvedWorkspace === 'photo' || resolvedWorkspace === 'generator';
  const isLibraryOpen = activeTab === 'library';
  const isExportOpen = activeTab === 'export';

  return (
    <header
      className="relative z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b px-3 lg:px-4"
      style={{
        backgroundColor: 'var(--glass-bg)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderColor: 'var(--glass-border)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Left: Brand mark + wide readable editable title + Alpha | Normal switcher */}
      <div className="flex min-w-0 items-center gap-2 lg:gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          title="İlmek Atölyesi — Stüdyo çalışma alanına dön"
          className="focus-ring flex shrink-0 cursor-pointer items-center gap-2 rounded-lg py-0.5 pr-1 transition-opacity hover:opacity-90"
        >
          <div
            className="flex h-7.5 w-7.5 items-center justify-center rounded-lg border"
            style={{
              background:
                'linear-gradient(135deg, var(--amber-surface-strong), var(--petrol-surface))',
              borderColor: 'var(--border-amber)',
            }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
              <path
                d="M5 6.5L12 13.5L19 6.5"
                stroke="var(--amber)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5 12.5L12 19.5L19 12.5"
                stroke="var(--petrol-ink)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="13.5" r="2" fill="var(--text-bright)" />
            </svg>
          </div>
          <span
            className="font-display hidden text-[14px] font-semibold tracking-tight min-[1700px]:inline"
            style={{ color: 'var(--text-bright)' }}
          >
            İlmek Atölyesi
          </span>
        </button>

        <span
          className="hidden h-4 w-px shrink-0 lg:inline-block"
          style={{ backgroundColor: 'var(--border-strong)' }}
          aria-hidden="true"
        />

        {resolvedWorkspace === 'photo' && (
          <span className="truncate text-sm font-semibold text-[var(--amber-text)]">Yeni Alpha şablonu</span>
        )}
        <div hidden={creating} className="min-w-0 max-w-[240px] w-[164px] lg:w-[180px] xl:w-[232px]">
          <input
            type="text"
            value={draftTitle}
            onFocus={() => setIsEditingTitle(true)}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                setDraftTitle(projectTitle);
                setIsEditingTitle(false);
                e.currentTarget.blur();
              }
            }}
            aria-label="Proje adı"
            title={`${projectTitle} — düzenlemek için tıklayın`}
            className="focus-ring w-full truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-[13px] font-medium transition-colors hover:border-[var(--border)] hover:bg-[var(--elevated)] focus:border-[var(--border-amber)] focus:bg-[var(--elevated)]"
            style={{ color: 'var(--text-bright)' }}
          />
        </div>

        {/* Crisp Alpha | Normal segmented pill switcher */}
        <div
          className={`hidden shrink-0 items-center rounded-full border p-0.5 ${creating ? '' : 'sm:flex'}`}
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border)',
          }}
          role="group"
          aria-label="Şablon modu"
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('alpha')}
            className="focus-ring cursor-pointer rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold leading-5 transition-all"
            style={
              patternType === 'alpha'
                ? {
                    backgroundColor: 'var(--amber)',
                    color: 'var(--amber-ink)',
                    boxShadow: 'var(--shadow-sm)',
                  }
                : {
                    color: 'var(--muted)',
                  }
            }
            aria-pressed={patternType === 'alpha'}
            title="Alpha (Düz / Piksel) modu"
          >
            Alpha
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('normal')}
            className="focus-ring cursor-pointer rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold leading-5 transition-all"
            style={
              patternType === 'normal'
                ? {
                    backgroundColor: 'var(--petrol)',
                    color: 'var(--petrol-text-on)',
                    boxShadow: 'var(--shadow-sm)',
                  }
                : {
                    color: 'var(--muted)',
                  }
            }
            aria-pressed={patternType === 'normal'}
            title="Normal (Çapraz Düğüm) modu"
          >
            Normal
          </button>
        </div>
      </div>

      {/* Workspace tabs */}
      <nav
        className="flex shrink-0 items-center gap-0.5 rounded-full border p-0.5"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border)',
        }}
        aria-label="Çalışma alanları"
      >
        {WORKSPACE_TABS.map((ws) => {
          const Icon = ws.icon;
          const isDirectActive = activeTab === ws.id;
          const isUnderlyingActive = isOverlayOpen && resolvedWorkspace === ws.id;
          const accentColor =
            patternType === 'normal' ? 'var(--petrol-ink)' : 'var(--amber)';

          return (
            <button
              key={ws.id}
              type="button"
              onClick={() => setActiveTab(ws.id)}
              title={ws.tooltip}
              aria-current={isDirectActive ? 'page' : undefined}
              className="focus-ring flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all xl:px-3"
              style={
                isDirectActive
                  ? {
                      backgroundColor: 'var(--panel)',
                      color: 'var(--text-bright)',
                      boxShadow: 'var(--shadow-sm)',
                      border: '1px solid var(--border-strong)',
                    }
                  : isUnderlyingActive
                    ? {
                        backgroundColor: 'var(--elevated)',
                        color: 'var(--text)',
                        border: '1px solid var(--border)',
                      }
                    : {
                        color: 'var(--muted)',
                        border: '1px solid transparent',
                      }
              }
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0"
                style={{
                  color: isDirectActive || isUnderlyingActive ? accentColor : 'currentColor',
                }}
              />
              <span className="hidden xl:inline">{ws.label}</span>
              <span className="inline xl:hidden">{ws.shortLabel}</span>
              <kbd
                className="font-mono-num hidden rounded-full px-1.5 text-[10px] leading-4 min-[1700px]:inline"
                style={{
                  backgroundColor: isDirectActive ? 'var(--elevated)' : 'var(--panel)',
                  color: 'var(--muted-soft)',
                  border: '1px solid var(--border)',
                }}
              >
                {ws.shortcut}
              </kbd>
            </button>
          );
        })}
      </nav>

      {/* Right: Overlay drawers (Kütüphane, Dışa Aktar) + Undo/Redo + Save dot + Theme */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Kütüphane overlay trigger (4) */}
        <button
          type="button"
          onClick={() => handleToggleOverlay('library')}
          title="Kütüphane panelini aç/kapat (Kısayol: 4)"
          aria-pressed={isLibraryOpen}
          aria-expanded={isLibraryOpen}
          className="focus-ring flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-all hover:bg-[var(--elevated-hover)] lg:px-2.5"
          style={
            isLibraryOpen
              ? {
                  backgroundColor: 'var(--amber-surface-strong)',
                  borderColor: 'var(--border-amber)',
                  color: 'var(--text-bright)',
                  boxShadow: 'var(--shadow-sm)',
                }
              : {
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }
          }
        >
          <FolderKanban
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: isLibraryOpen ? 'var(--amber-text)' : 'var(--muted)' }}
          />
          <span className="hidden 2xl:inline">Kütüphane</span>
        </button>

        {/* Dışa Aktar overlay trigger (5) */}
        <button
          type="button"
          onClick={() => handleToggleOverlay('export')}
          title="Dışa Aktar panelini aç/kapat (Kısayol: 5)"
          aria-pressed={isExportOpen}
          aria-expanded={isExportOpen}
          className="focus-ring flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-all hover:border-[var(--petrol)] lg:px-2.5"
          style={
            isExportOpen
              ? {
                  backgroundColor: 'var(--petrol)',
                  borderColor: 'var(--petrol-border)',
                  color: 'var(--petrol-text-on)',
                  boxShadow: 'var(--shadow-sm)',
                }
              : {
                  backgroundColor: 'var(--petrol-surface)',
                  borderColor: 'var(--petrol-border)',
                  color: 'var(--petrol-ink)',
                }
          }
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden 2xl:inline">Dışa Aktar</span>
        </button>

        <span
          className="hidden h-4 w-px shrink-0 sm:inline-block"
          style={{ backgroundColor: 'var(--border-strong)' }}
          aria-hidden="true"
        />

        {/* Compact Undo / Redo */}
        <div
          className="flex items-center gap-0.5 rounded-lg border p-0.5"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            onClick={() => undo()}
            disabled={!canUndo}
            title="Geri Al (Ctrl+Z)"
            aria-label="Geri Al"
            className="focus-ring flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--elevated-hover)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => redo()}
            disabled={!canRedo}
            title="İleri Al (Ctrl+Shift+Z)"
            aria-label="İleri Al"
            className="focus-ring flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--elevated-hover)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Subtle Save status dot with hover tooltip */}
        <button
          type="button"
          onClick={() => void saveNow()}
          title={saveLabel}
          aria-label={saveLabel}
          aria-live="polite"
          className="focus-ring group relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:bg-[var(--elevated-hover)]"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor:
              saveStatus === 'error'
                ? 'var(--danger)'
                : saveStatus === 'saving'
                  ? 'var(--border-amber)'
                  : 'var(--border)',
          }}
        >
          {saveStatus === 'saving' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--amber)' }} />
          ) : saveStatus === 'error' ? (
            <AlertCircle className="h-3.5 w-3.5" style={{ color: 'var(--danger)' }} />
          ) : (
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: 'var(--success)',
                boxShadow: '0 0 0 3px var(--success-surface)',
              }}
              aria-hidden="true"
            />
          )}
          <span
            role="tooltip"
            className="pointer-events-none absolute right-0 top-full z-50 mt-2 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            style={{
              backgroundColor: 'var(--panel)',
              color: 'var(--text-bright)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            {saveStatus === 'saving'
              ? 'Kaydediliyor...'
              : saveStatus === 'error'
                ? 'Kayıt hatası — tekrar dene'
                : 'Kaydedildi'}
          </span>
        </button>

        <KnotGuide />

        {/* Dark / Light theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          title={
            theme === 'dark'
              ? 'Açık Kehribar temasına geç'
              : 'Koyu Kehribar temasına geç'
          }
          aria-label={theme === 'dark' ? 'Açık Kehribar' : 'Koyu Kehribar'}
          className="focus-ring flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors hover:bg-[var(--elevated-hover)] xl:px-2.5"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--amber)' }} />
              <span className="hidden 2xl:inline">Açık Kehribar</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--petrol-ink)' }} />
              <span className="hidden 2xl:inline">Koyu Kehribar</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
