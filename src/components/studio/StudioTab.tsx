import { useCallback, useEffect, useState, useRef } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { Check, Minus, Palette, Plus, SlidersHorizontal } from 'lucide-react';
import { ProjectBar } from '../layout/TopBar';
import { ColorPalettePicker } from './ColorPalettePicker';
import { StudioTools } from './StudioTools';
import { LeftToolbar } from './LeftToolbar';
import { TopStringBar } from './TopStringBar';
import { StudioCanvas, type StudioCanvasHandle } from './StudioCanvas';
import { LivePreviewPanel } from './LivePreviewPanel';
import { RightInspector } from './RightInspector';

function ThreadCount() {
  const type = useProjectStore(s => s.project.patternType);
  const count = useProjectStore(s => s.project.patternType === 'alpha'
    ? s.project.alpha?.cols : s.project.normal?.stringCount);
  const max = type === 'alpha' ? 48 : 24;
  if (count == null) return null;

  function resize(value: number) {
    const { project, resizeAlpha, resizeNormal } = useProjectStore.getState();
    if (!Number.isInteger(value) || value < 4 || value > max) return;
    if (project.patternType === 'alpha' && project.alpha && value !== project.alpha.cols) {
      resizeAlpha(value, project.alpha.rows);
    } else if (project.patternType === 'normal' && project.normal && value !== project.normal.stringCount) {
      resizeNormal(value, project.normal.rows);
    }
  }

  return <div className="thread-count">
    <label htmlFor="thread-count">İp sayısı <span>4–{max}</span></label>
    <div>
      <button aria-label="İp sayısını azalt" disabled={count <= 4}
        onClick={() => resize(count - 1)}><Minus size={17}/></button>
      <input key={type + count} id="thread-count" type="number" min={4} max={max}
        required defaultValue={count}
        onKeyDown={e => {
          if (e.key === 'Escape') e.currentTarget.value = String(count);
          if (e.key === 'Enter' && e.currentTarget.reportValidity()) e.currentTarget.blur();
        }}
        onBlur={e => {
          if (e.currentTarget.validity.valid) resize(e.currentTarget.valueAsNumber);
          else e.currentTarget.value = String(count);
        }}/>
      <button aria-label="İp sayısını artır" disabled={count >= max}
        onClick={() => resize(count + 1)}><Plus size={17}/></button>
    </div>
  </div>;
}

export function StudioTab() {
  const patternType = useProjectStore((s) => s.project.patternType);
  const showLivePreview = useProjectStore((s) => s.showLivePreview);
  const [settings, setSettings] = useState(false);
  const palette = useProjectStore(s => s.project.palette);
  const active = useProjectStore(s => s.activeColorId);
  const select = useProjectStore(s => s.setActiveColorId);
  const addSwatch = useProjectStore(s => s.addSwatch);
  const updateSwatch = useProjectStore(s => s.updateSwatch);
  const removeSwatch = useProjectStore(s => s.removeSwatch);
  const [picker, setPicker] = useState<
    | { mode: 'add'; anchorRect: DOMRect }
    | { mode: 'edit'; colorId: string; anchorRect: DOMRect }
    | null
  >(null);
  const canvasRef = useRef<StudioCanvasHandle>(null);
  const didMountRef = useRef(false);

  // Ref-based bridge for 60 FPS hover string tracing from TopStringBar -> StudioCanvas
  // ZERO React re-renders inside StudioTab or StudioCanvas on hover!
  const externalHoverStringRef = useRef<number | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);

  const handleHoverString = useCallback((index: number | null) => {
    externalHoverStringRef.current = index;
    wakeLoopRef.current?.();
  }, []);

  const handleFitView = useCallback(() => {
    canvasRef.current?.fitView();
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const id = requestAnimationFrame(() => {
      canvasRef.current?.fitView();
    });
    return () => cancelAnimationFrame(id);
  }, [showLivePreview, settings]);

  return (
    <div className="flow-editor">
      {settings ? <RightInspector onClose={() => setSettings(false)} /> :
        <aside className="thread-list">
          <ThreadCount />
          <div className="thread-list-head">
            <h2>İp renkleri</h2>
            <button
              type="button"
              aria-label="Yeni renk ekle"
              title="Özel renk ekle"
              className="thread-add-btn focus-ring"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setPicker((prev) => (prev?.mode === 'add' ? null : { mode: 'add', anchorRect: rect }));
              }}
            >
              <Plus size={14} />
              <span>Renk</span>
            </button>
          </div>
          <div className="thread-options">
            {palette.map(color => (
              <div key={color.id} className="thread-row" data-active={active === color.id ? 'true' : 'false'}>
                <button
                  type="button"
                  aria-pressed={active === color.id}
                  onClick={() => select(color.id)}
                  title={color.name + ' · ' + color.hex}
                >
                  <i style={{ background: color.hex }} />
                  <span className="truncate">{color.name}</span>
                  {active === color.id && <Check size={15} className="ml-auto shrink-0" />}
                </button>
                <button
                  type="button"
                  className="thread-edit-btn focus-ring"
                  aria-label={`${color.name} rengini düzenle`}
                  aria-expanded={picker?.mode === 'edit' && picker.colorId === color.id}
                  title="Rengi düzenle"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setPicker((prev) =>
                      prev?.mode === 'edit' && prev.colorId === color.id
                        ? null
                        : { mode: 'edit', colorId: color.id, anchorRect: rect },
                    );
                  }}
                >
                  <Palette size={18} />
                </button>
              </div>
            ))}
          </div>
          {picker?.mode === 'add' && (
            <ColorPalettePicker
              mode="add"
              initialHex={palette.find((c) => c.id === active)?.hex ?? '#F2A900'}
              anchorRect={picker.anchorRect}
              onClose={() => setPicker(null)}
              onConfirm={(hex, name) => {
                addSwatch({ hex, name });
              }}
            />
          )}
          {picker?.mode === 'edit' && (() => {
            const target = palette.find((c) => c.id === picker.colorId);
            if (!target) return null;
            return (
              <ColorPalettePicker
                key={target.id}
                mode="edit"
                initialHex={target.hex}
                initialName={target.name}
                anchorRect={picker.anchorRect}
                canDelete={palette.length > 2}
                onClose={() => setPicker(null)}
                onLiveChange={(hex, name) => {
                  updateSwatch(target.id, { hex, name });
                }}
                onDelete={() => removeSwatch(target.id)}
              />
            );
          })()}
          <StudioTools />
          <button className="flow-btn" onClick={() => setSettings(true)}><SlidersHorizontal size={16}/>Desen ayarları</button>
        </aside>}
      {/* Main workspace column */}
      <div className="drawing-area flex min-w-0 flex-1 flex-col overflow-hidden">
        <ProjectBar />
        {patternType === 'normal' && (
          <TopStringBar onHoverString={handleHoverString} />
        )}

        <div className="relative min-h-0 flex-1 overflow-hidden">
          <LeftToolbar onFitView={handleFitView} />
          <StudioCanvas
            ref={canvasRef}
            externalHoverStringRef={externalHoverStringRef}
            wakeLoopRef={wakeLoopRef}
          />
        </div>
      </div>

      {/* Inline live realistic bracelet preview */}
      {showLivePreview && <LivePreviewPanel />}


    </div>
  );
}
