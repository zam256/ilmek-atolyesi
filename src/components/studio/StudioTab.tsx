import { useCallback, useEffect, useRef } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { LeftToolbar } from './LeftToolbar';
import { TopStringBar } from './TopStringBar';
import { StudioCanvas, type StudioCanvasHandle } from './StudioCanvas';
import { LivePreviewPanel } from './LivePreviewPanel';
import { RightInspector } from './RightInspector';

export function StudioTab() {
  const patternType = useProjectStore((s) => s.project.patternType);
  const showLivePreview = useProjectStore((s) => s.showLivePreview);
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
  }, [showLivePreview]);

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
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

      {/* Collapsible right inspector */}
      <RightInspector />
    </div>
  );
}
