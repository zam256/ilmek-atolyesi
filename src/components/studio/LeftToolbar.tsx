import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import {
  ArrowDownLeft,
  ArrowDownRight,
  CircleDot,
  Eraser,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Hand,
  LayoutGrid,
  Maximize2,
  MoveUpRight,
  PaintBucket,
  Pen,
  Pipette,
  Redo2,
  RefreshCw,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import type { AlphaTool, NormalTool } from '../../types/bracelet';

interface LeftToolbarProps {
  onFitView: () => void;
}

function KnotGlyph({ kind }: { kind: 'FK' | 'BK' | 'FBK' | 'BFK' }) {
  if (kind === 'FK') {
    return <ArrowDownRight className="h-4 w-4" strokeWidth={2.4} />;
  }
  if (kind === 'BK') {
    return <ArrowDownLeft className="h-4 w-4" strokeWidth={2.4} />;
  }
  if (kind === 'FBK') {
    // Bent right-then-left arrow (Sağa-Sola / Forward-Backward)
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
        <path
          d="M7 5L16.5 11.5L9.5 17.5"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 12.5V17.5H14.5"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  // Bent left-then-right arrow (Sola-Sağa / Backward-Forward)
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
      <path
        d="M17 5L7.5 11.5L14.5 17.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 12.5V17.5H9.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface ToolButtonProps {
  active?: boolean;
  accent?: 'amber' | 'petrol';
  disabled?: boolean;
  title: string;
  label?: string;
  onClick: () => void;
  children: ReactNode;
}

function ToolButton({
  active = false,
  accent = 'amber',
  disabled = false,
  title,
  label,
  onClick,
  children,
}: ToolButtonProps) {
  const activeStyle =
    accent === 'petrol'
      ? {
          backgroundColor: 'var(--petrol)',
          color: 'var(--petrol-text-on)',
          borderColor: 'var(--petrol-border)',
          boxShadow: 'var(--shadow-sm)',
        }
      : {
          backgroundColor: 'var(--amber)',
          color: 'var(--amber-ink)',
          borderColor: 'var(--border-amber)',
          boxShadow: 'var(--shadow-sm)',
        };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className="focus-ring flex h-9 w-9 cursor-pointer flex-col items-center justify-center rounded-lg border transition-all hover:bg-[var(--elevated-hover)] disabled:cursor-not-allowed disabled:opacity-35"
      style={
        active
          ? activeStyle
          : {
              borderColor: 'transparent',
              color: 'var(--text)',
            }
      }
    >
      {children}
      {label ? (
        <span className="font-mono-num -mt-0.5 text-[8px] font-semibold leading-none tracking-tight opacity-85">
          {label}
        </span>
      ) : null}
    </button>
  );
}

function Divider() {
  return (
    <div
      className="mx-auto my-0.5 h-px w-6"
      style={{ backgroundColor: 'var(--border-strong)' }}
      aria-hidden="true"
    />
  );
}

const ALPHA_TOOLS: Array<{ id: AlphaTool; title: string; icon: typeof Pen }> = [
  { id: 'pen', title: 'Kalem', icon: Pen },
  { id: 'eraser', title: 'Silgi (Zemin İpi)', icon: Eraser },
  { id: 'fill', title: 'Boya Kovası', icon: PaintBucket },
  { id: 'eyedropper', title: 'Damlalık', icon: Pipette },
];

const NORMAL_KNOT_TOOLS: Array<{ id: NormalTool; title: string; badge?: string; kind?: 'FK' | 'BK' | 'FBK' | 'BFK' }> = [
  { id: 'FK', title: 'FK — Sağa İleri Düğüm (↘)', badge: 'FK', kind: 'FK' },
  { id: 'BK', title: 'BK — Sola Geri Düğüm (↙)', badge: 'BK', kind: 'BK' },
  { id: 'FBK', title: 'FBK — Sağa-Sola Düğüm', badge: 'FBK', kind: 'FBK' },
  { id: 'BFK', title: 'BFK — Sola-Sağa Düğüm', badge: 'BFK', kind: 'BFK' },
  { id: 'rotate', title: 'Döndür (FK → BK → FBK → BFK)' },
];

export function LeftToolbar({ onFitView }: LeftToolbarProps) {
  const patternType = useProjectStore((s) => s.project.patternType);
  const alphaTool = useProjectStore((s) => s.alphaTool);
  const normalTool = useProjectStore((s) => s.normalTool);
  const normalEditorStyle = useProjectStore((s) => s.normalEditorStyle);
  const normalPixelTool = useProjectStore((s) => s.normalPixelTool);
  const normalMismatchesCount = useProjectStore((s) => s.normalMismatches.length);
  const mirrorH = useProjectStore((s) => s.mirrorH);
  const mirrorV = useProjectStore((s) => s.mirrorV);
  const showArrows = useProjectStore((s) => s.showArrows);
  const showGrid = useProjectStore((s) => s.showGrid);
  const realisticView = useProjectStore((s) => s.realisticView);
  const alphaDiagramStyle = useProjectStore((s) => s.alphaDiagramStyle);
  const showLivePreview = useProjectStore((s) => s.showLivePreview);

  const setAlphaTool = useProjectStore((s) => s.setAlphaTool);
  const setNormalTool = useProjectStore((s) => s.setNormalTool);
  const setNormalPixelTool = useProjectStore((s) => s.setNormalPixelTool);
  const toggleNormalEditorStyle = useProjectStore((s) => s.toggleNormalEditorStyle);
  const autoSolveNormalPixels = useProjectStore((s) => s.autoSolveNormalPixels);
  const setMirrorH = useProjectStore((s) => s.setMirrorH);
  const setMirrorV = useProjectStore((s) => s.setMirrorV);
  const setShowArrows = useProjectStore((s) => s.setShowArrows);
  const setShowGrid = useProjectStore((s) => s.setShowGrid);
  const setRealisticView = useProjectStore((s) => s.setRealisticView);
  const toggleAlphaDiagramStyle = useProjectStore((s) => s.toggleAlphaDiagramStyle);
  const toggleShowLivePreview = useProjectStore((s) => s.toggleShowLivePreview);

  const canUndo = useStore(useProjectStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useProjectStore.temporal, (s) => s.futureStates.length > 0);
  const undo = useStore(useProjectStore.temporal, (s) => s.undo);
  const redo = useStore(useProjectStore.temporal, (s) => s.redo);

  const isNormalPixelMode = patternType === 'normal' && normalEditorStyle === 'pixels';
  const isPanActive =
    (patternType === 'alpha' && alphaTool === 'pan') ||
    (isNormalPixelMode && normalPixelTool === 'pan') ||
    (patternType === 'normal' && normalEditorStyle === 'knots' && normalTool === 'pan');

  return (
    <aside
      aria-label="Çizim araç çubuğu"
      className="glass-panel absolute top-3 left-3 z-20 flex max-h-[calc(100%-1.5rem)] flex-col items-center gap-1 overflow-y-auto rounded-2xl p-1.5"
      style={{
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      {/* Mode-specific tools */}
      {patternType === 'alpha' ? (
        ALPHA_TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <ToolButton
              key={tool.id}
              active={alphaTool === tool.id}
              accent="amber"
              title={tool.title}
              onClick={() => setAlphaTool(tool.id)}
            >
              <Icon className="h-4 w-4" />
            </ToolButton>
          );
        })
      ) : isNormalPixelMode ? (
        <>
          <ToolButton
            active={normalPixelTool === 'pen'}
            accent="amber"
            title="Kalem (Baklava Karo Boya)"
            onClick={() => setNormalPixelTool('pen')}
          >
            <Pen className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            active={normalPixelTool === 'eyedropper'}
            accent="amber"
            title="Damlalık (Renk Al)"
            onClick={() => setNormalPixelTool('eyedropper')}
          >
            <Pipette className="h-4 w-4" />
          </ToolButton>
          <div className="relative">
            <ToolButton
              active={normalMismatchesCount > 0}
              accent="petrol"
              title={
                normalMismatchesCount > 0
                  ? `Otomatik Çöz — İp sırasını ve düğümleri optimize et (${normalMismatchesCount} uyumsuz)`
                  : 'Otomatik Çöz — İp sırasını ve düğümleri optimize et'
              }
              onClick={autoSolveNormalPixels}
            >
              <Wand2 className="h-4 w-4" />
            </ToolButton>
            {normalMismatchesCount > 0 && (
              <span
                className="font-mono-num pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none"
                style={{
                  backgroundColor: 'var(--danger)',
                  color: '#FDFBF4',
                }}
              >
                {normalMismatchesCount > 99 ? '99+' : normalMismatchesCount}
              </span>
            )}
          </div>
        </>
      ) : (
        NORMAL_KNOT_TOOLS.map((tool) => (
          <ToolButton
            key={tool.id}
            active={normalTool === tool.id}
            accent="petrol"
            title={tool.title}
            label={tool.badge}
            onClick={() => setNormalTool(tool.id)}
          >
            {tool.kind ? (
              <KnotGlyph kind={tool.kind} />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </ToolButton>
        ))
      )}

      <Divider />

      {/* Pan */}
      <ToolButton
        active={isPanActive}
        accent={patternType === 'normal' && !isNormalPixelMode ? 'petrol' : 'amber'}
        title="Kaydır (El Aracı / Boşluk + Sürükle)"
        onClick={() => {
          if (patternType === 'alpha') {
            setAlphaTool(alphaTool === 'pan' ? 'pen' : 'pan');
          } else if (isNormalPixelMode) {
            setNormalPixelTool(normalPixelTool === 'pan' ? 'pen' : 'pan');
          } else {
            setNormalTool(normalTool === 'pan' ? 'rotate' : 'pan');
          }
        }}
      >
        <Hand className="h-4 w-4" />
      </ToolButton>

      {/* Symmetry mirrors */}
      <ToolButton
        active={mirrorH}
        accent="amber"
        title="Yatay Ayna"
        onClick={() => setMirrorH(!mirrorH)}
      >
        <FlipHorizontal2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        active={mirrorV}
        accent="amber"
        title="Dikey Ayna"
        onClick={() => setMirrorV(!mirrorV)}
      >
        <FlipVertical2 className="h-4 w-4" />
      </ToolButton>

      <Divider />

      {/* View toggles */}
      {patternType === 'alpha' ? (
        <ToolButton
          active={alphaDiagramStyle === 'knots'}
          accent="amber"
          title={
            alphaDiagramStyle === 'knots'
              ? 'Düğüm Şablonu (Piksel Izgaraya Geç)'
              : 'Piksel Izgara (Düğüm Şablonuna Geç)'
          }
          onClick={toggleAlphaDiagramStyle}
        >
          {alphaDiagramStyle === 'knots' ? (
            <CircleDot className="h-4 w-4" />
          ) : (
            <LayoutGrid className="h-4 w-4" />
          )}
        </ToolButton>
      ) : (
        <ToolButton
          active={normalEditorStyle === 'pixels'}
          accent={normalEditorStyle === 'pixels' ? 'amber' : 'petrol'}
          title={
            normalEditorStyle === 'pixels'
              ? 'Çapraz Baklava Editör (Düğüm Şablonuna Geç)'
              : 'Düğüm Şablonu (Çapraz Baklava Editöre Geç)'
          }
          onClick={toggleNormalEditorStyle}
        >
          {normalEditorStyle === 'pixels' ? (
            <LayoutGrid className="h-4 w-4" />
          ) : (
            <CircleDot className="h-4 w-4" />
          )}
        </ToolButton>
      )}
      <ToolButton
        active={showArrows}
        accent="petrol"
        title="Okları Göster / Gizle"
        onClick={() => setShowArrows(!showArrows)}
      >
        <MoveUpRight className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        active={showGrid}
        accent="petrol"
        title="Izgarayı Göster / Gizle"
        onClick={() => setShowGrid(!showGrid)}
      >
        <Grid3x3 className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        active={realisticView}
        accent="amber"
        title="Gerçekçi İp Görünümü"
        onClick={() => setRealisticView(!realisticView)}
      >
        <Sparkles className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        active={showLivePreview}
        accent="petrol"
        title={showLivePreview ? 'Canlı Önizlemeyi Gizle' : 'Canlı Önizlemeyi Göster'}
        onClick={toggleShowLivePreview}
      >
        <Eye className="h-4 w-4" />
      </ToolButton>

      <Divider />

      {/* Quick undo/redo & fit */}
      <ToolButton
        disabled={!canUndo}
        title="Geri Al (Ctrl+Z)"
        onClick={() => undo()}
      >
        <Undo2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        disabled={!canRedo}
        title="İleri Al (Ctrl+Shift+Z)"
        onClick={() => redo()}
      >
        <Redo2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton title="Sığdır" onClick={onFitView}>
        <Maximize2 className="h-4 w-4" />
      </ToolButton>
    </aside>
  );
}
