import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, GripHorizontal, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { getSwatchLetter } from '../../data/palettes';

interface TopStringBarProps {
  onHoverString: (index: number | null) => void;
}

function contrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1F1710';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.56 ? '#1F1710' : '#FDFBF4';
}

export function TopStringBar({ onHoverString }: TopStringBarProps) {
  const normal = useProjectStore((s) => s.project.normal);
  const palette = useProjectStore((s) => s.project.palette);
  const setNormalStringColor = useProjectStore((s) => s.setNormalStringColor);
  const reorderNormalStrings = useProjectStore((s) => s.reorderNormalStrings);

  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [hoveredLocal, setHoveredLocal] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openIndex === null) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenIndex(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenIndex(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openIndex]);

  if (!normal) return null;

  const paletteMap = new Map(
    palette.map((swatch, idx) => [
      swatch.id,
      { ...swatch, letter: swatch.label ?? getSwatchLetter(idx) },
    ]),
  );

  const handleMove = (from: number, to: number) => {
    if (to < 0 || to >= normal.initialStrings.length || from === to) return;
    reorderNormalStrings(from, to);
    setOpenIndex(to);
  };

  return (
    <div
      ref={containerRef}
      className="relative z-20 flex shrink-0 items-center gap-3 border-b px-4 py-2"
      style={{
        backgroundColor: 'var(--glass-bg)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderColor: 'var(--glass-border)',
      }}
    >
      <div className="hidden shrink-0 flex-col sm:flex">
        <span
          className="font-display text-[11px] font-semibold tracking-wide uppercase"
          style={{ color: 'var(--petrol-ink)' }}
        >
          Başlangıç İpleri
        </span>
        <span className="text-[10px]" style={{ color: 'var(--muted-soft)' }}>
          Sürükle · Tıkla renk değiştir
        </span>
      </div>

      <div
        className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
        role="list"
        aria-label="Başlangıç ip sırası"
      >
        {normal.initialStrings.map((colorId, idx) => {
          const swatch = paletteMap.get(colorId) ?? {
            id: colorId,
            hex: '#F2A900',
            name: 'Bilinmeyen',
            letter: '?',
          };
          const fg = contrastText(swatch.hex);
          const isOpen = openIndex === idx;
          const isDragging = dragIndex === idx;
          const isDropTarget = dropIndex === idx && dragIndex !== null && dragIndex !== idx;
          const isHovered = hoveredLocal === idx;

          return (
            <div
              key={`${idx}-${colorId}`}
              className="relative shrink-0"
              role="listitem"
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dropIndex !== idx) setDropIndex(idx);
              }}
              onDragLeave={() => {
                if (dropIndex === idx) setDropIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const fromRaw = e.dataTransfer.getData('text/plain');
                const from = dragIndex ?? (fromRaw ? parseInt(fromRaw, 10) : NaN);
                if (!Number.isNaN(from) && from !== idx) {
                  reorderNormalStrings(from, idx);
                }
                setDragIndex(null);
                setDropIndex(null);
              }}
            >
              {isDropTarget && (
                <div
                  className="absolute -left-1 top-0 bottom-0 w-1 rounded-full"
                  style={{ backgroundColor: 'var(--amber)' }}
                />
              )}

              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  setDragIndex(idx);
                  setOpenIndex(null);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                onMouseEnter={() => {
                  setHoveredLocal(idx);
                  onHoverString(idx);
                }}
                onMouseLeave={() => {
                  setHoveredLocal(null);
                  onHoverString(null);
                }}
                onFocus={() => onHoverString(idx)}
                onBlur={() => onHoverString(null)}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                title={`İp ${idx + 1}: ${swatch.name} (${swatch.letter}) — Tıkla renk değiştir, sürükle sırala`}
                aria-expanded={isOpen}
                className="focus-ring group flex cursor-grab flex-col items-center gap-0.5 rounded-t-xl rounded-b-md border px-2.5 py-1.5 transition-all active:cursor-grabbing"
                style={{
                  backgroundColor: swatch.hex,
                  color: fg,
                  borderColor:
                    isOpen || isHovered ? 'var(--amber)' : 'rgba(31, 23, 16, 0.25)',
                  opacity: isDragging ? 0.45 : 1,
                  transform: isHovered || isOpen ? 'translateY(-2px) scale(1.04)' : 'none',
                  boxShadow:
                    isOpen || isHovered
                      ? '0 0 0 2px var(--amber-surface-strong), var(--shadow-sm)'
                      : 'var(--shadow-sm)',
                }}
              >
                <span className="font-mono-num text-[9px] leading-none opacity-75">
                  {idx + 1}
                </span>
                <span className="font-display text-xs font-bold leading-none">
                  {swatch.letter}
                </span>
                <GripHorizontal className="h-2.5 w-2.5 opacity-40 transition-opacity group-hover:opacity-80" />
              </button>

              {isOpen && (
                <div
                  className="glass-elevated absolute left-1/2 top-full z-50 mt-2 w-56 -translate-x-1/2 rounded-xl p-2.5"
                  style={{ boxShadow: 'var(--shadow-lg)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className="font-mono-num text-[11px] font-semibold"
                      style={{ color: 'var(--text-bright)' }}
                    >
                      İp {idx + 1} · {swatch.letter}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, idx - 1)}
                        title="Sola taşı"
                        className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border transition-colors hover:bg-[var(--elevated-hover)] disabled:cursor-not-allowed disabled:opacity-35"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === normal.initialStrings.length - 1}
                        onClick={() => handleMove(idx, idx + 1)}
                        title="Sağa taşı"
                        className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border transition-colors hover:bg-[var(--elevated-hover)] disabled:cursor-not-allowed disabled:opacity-35"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenIndex(null)}
                        title="Kapat"
                        className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--elevated-hover)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {palette.map((item, sIdx) => {
                      const letter = item.label ?? getSwatchLetter(sIdx);
                      const selected = item.id === colorId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setNormalStringColor(idx, item.id);
                            setOpenIndex(null);
                          }}
                          title={`${letter} — ${item.name} (${item.hex})`}
                          className="focus-ring flex h-9 cursor-pointer flex-col items-center justify-center rounded-lg border text-[11px] font-bold transition-transform hover:scale-105"
                          style={{
                            backgroundColor: item.hex,
                            color: contrastText(item.hex),
                            borderColor: selected
                              ? 'var(--amber)'
                              : 'rgba(31, 23, 16, 0.25)',
                            boxShadow: selected
                              ? '0 0 0 2px var(--amber-surface-strong)'
                              : 'none',
                          }}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div
        className="font-mono-num hidden shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium md:block"
        style={{
          backgroundColor: 'var(--petrol-surface)',
          borderColor: 'var(--petrol-border)',
          color: 'var(--petrol-ink)',
        }}
      >
        {normal.stringCount} ip · {normal.rows} satır
      </div>
    </div>
  );
}
