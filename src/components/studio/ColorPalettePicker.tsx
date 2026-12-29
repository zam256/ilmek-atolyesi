import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Palette, Trash2, X } from 'lucide-react';

const QUICK_THREAD_COLORS = [
  '#F6EBCB', '#E8D5B7', '#D4A574', '#8B5A2B', '#4D2A00', '#2B211A',
  '#F2A900', '#CC6F00', '#D96B4F', '#C84B31', '#9E2A2B', '#6B1D2A',
  '#F2B5D4', '#E85D75', '#B565A7', '#6C3B82', '#3B429F', '#2E6F9E',
  '#5FA8B8', '#1F5E6B', '#2A9D8F', '#5C8D5A', '#8AB17D', '#6C757D',
] as const;

interface Hsv {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeHex(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[0] + clean[0];
    const g = clean[1] + clean[1];
    const b = clean[2] + clean[2];
    return `#${r}${g}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean}`.toUpperCase();
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex) ?? '#F2A900';
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  return [r, g, b];
}

function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp >= 0 && hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = v - c;
  const toByte = (n: number) => Math.round(clamp((n + m) * 255, 0, 255)).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function suggestColorName(hex: string): string {
  const { h, s, v } = hexToHsv(hex);
  if (v < 0.16) return 'Koyu Kömür';
  if (s < 0.12) {
    if (v > 0.9) return 'Krem';
    if (v > 0.65) return 'Açık Gri';
    if (v > 0.35) return 'Gri';
    return 'Antrasit';
  }
  if (h < 12 || h >= 345) return v < 0.45 ? 'Bordo' : s < 0.5 ? 'Mercan' : 'Kırmızı';
  if (h < 28) return v < 0.48 ? 'Kahverengi' : 'Turuncu';
  if (h < 48) return v < 0.48 ? 'Espresso' : 'Kehribar';
  if (h < 68) return 'Sarı';
  if (h < 150) return v < 0.48 ? 'Zümrüt' : 'Yeşil';
  if (h < 182) return 'Turkuaz';
  if (h < 208) return v < 0.5 ? 'Petrol' : 'Gök Mavisi';
  if (h < 245) return v < 0.46 ? 'Lacivert' : 'Mavi';
  if (h < 292) return 'Mor';
  return v > 0.68 ? 'Pembe' : 'Mürdüm';
}

interface ColorPalettePickerProps {
  mode: 'add' | 'edit';
  initialHex: string;
  initialName?: string;
  anchorRect: DOMRect;
  canDelete?: boolean;
  hideNameInput?: boolean;
  portalContainer?: HTMLElement | null;
  onClose: () => void;
  onConfirm?: (hex: string, name: string) => void;
  onLiveChange?: (hex: string, name: string) => void;
  onDelete?: () => void;
}

export function ColorPalettePicker({
  mode,
  initialHex,
  initialName = '',
  anchorRect,
  canDelete = false,
  hideNameInput = false,
  portalContainer,
  onClose,
  onConfirm,
  onLiveChange,
  onDelete,
}: ColorPalettePickerProps) {
  const safeInit = normalizeHex(initialHex) ?? '#F2A900';
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(safeInit));
  const [hexDraft, setHexDraft] = useState(safeInit);
  const [nameDraft, setNameDraft] = useState(initialName || suggestColorName(safeInit));
  const [nameTouched, setNameTouched] = useState(Boolean(initialName));
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 80, left: 280 });

  const popoverRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);

  useLayoutEffect(() => {
    const popW = 264;
    const popH = 382;
    let left = anchorRect.right + 10;
    if (left + popW > window.innerWidth - 10) {
      left = Math.max(10, anchorRect.left - popW - 10);
    }
    let top = anchorRect.top;
    if (top + popH > window.innerHeight - 10) {
      top = Math.max(10, window.innerHeight - popH - 10);
    }
    setCoords({ top, left });
  }, [anchorRect]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (popoverRef.current?.contains(e.target as Node)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [onClose]);

  const applyColor = useCallback(
    (nextHsv: Hsv, explicitHex?: string) => {
      setHsv(nextHsv);
      const nextHex = explicitHex ?? hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
      setHexDraft(nextHex);
      const nextName = nameTouched ? nameDraft : suggestColorName(nextHex);
      if (!nameTouched) setNameDraft(nextName);
      if (mode === 'edit') {
        onLiveChange?.(nextHex, nextName.trim() || suggestColorName(nextHex));
      }
    },
    [mode, nameDraft, nameTouched, onLiveChange],
  );

  const updateSvFromPointer = (clientX: number, clientY: number) => {
    const box = svRef.current?.getBoundingClientRect();
    if (!box) return;
    const s = clamp((clientX - box.left) / box.width, 0, 1);
    const v = clamp(1 - (clientY - box.top) / box.height, 0, 1);
    applyColor({ ...hsv, s, v });
  };

  const updateHueFromPointer = (clientX: number) => {
    const box = hueRef.current?.getBoundingClientRect();
    if (!box) return;
    const h = clamp((clientX - box.left) / box.width, 0, 1) * 360;
    applyColor({ ...hsv, h });
  };

  const handleHexInput = (value: string) => {
    setHexDraft(value);
    const normalized = normalizeHex(value);
    if (normalized) {
      applyColor(hexToHsv(normalized), normalized);
    }
  };

  const handleNameInput = (value: string) => {
    setNameTouched(true);
    setNameDraft(value);
    if (mode === 'edit') {
      onLiveChange?.(currentHex, value.trim() || suggestColorName(currentHex));
    }
  };

  const handleSubmit = () => {
    const finalHex = normalizeHex(hexDraft) ?? currentHex;
    const finalName = nameDraft.trim() || suggestColorName(finalHex);
    onConfirm?.(finalHex, finalName);
    onClose();
  };

  const hueBase = hsvToHex(hsv.h, 1, 1);
  const portalTarget = portalContainer ?? document.body;

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={mode === 'add' ? 'Yeni renk seçici' : 'Renk düzenleyici'}
      className="color-picker-popover"
      style={{ top: coords.top, left: coords.left }}
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <span className="font-display text-xs font-semibold" style={{ color: 'var(--text-bright)' }}>
          {mode === 'add' ? 'Yeni İp Rengi' : 'Rengi Düzenle'}
        </span>
        <button
          type="button"
          aria-label="Renk seçiciyi kapat"
          onClick={onClose}
          className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--elevated-hover)]"
          style={{ color: 'var(--muted)' }}
        >
          <X size={14} />
        </button>
      </div>

      {/* 2D Saturation / Value area */}
      <div
        ref={svRef}
        className="cp-sv-area"
        style={{ backgroundColor: hueBase }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateSvFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons !== 1) return;
          updateSvFromPointer(e.clientX, e.clientY);
        }}
      >
        <span
          className="cp-sv-thumb"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: currentHex,
          }}
        />
      </div>

      {/* Hue bar */}
      <div
        ref={hueRef}
        className="cp-hue-bar"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateHueFromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons !== 1) return;
          updateHueFromPointer(e.clientX);
        }}
      >
        <span
          className="cp-hue-thumb"
          style={{ left: `${(hsv.h / 360) * 100}%`, backgroundColor: hueBase }}
        />
      </div>

      {/* Quick curated thread swatches */}
      <div className="cp-swatches" aria-label="Hızlı renkler">
        {QUICK_THREAD_COLORS.map((hex) => (
          <button
            key={hex}
            type="button"
            title={hex}
            aria-label={`Renk ${hex}`}
            onClick={() => applyColor(hexToHsv(hex), hex)}
            className={`cp-swatch-dot ${currentHex === hex ? 'is-active' : ''}`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>

      {/* Preview + HEX & optional Name inputs */}
      <div className="mt-2.5 flex items-center gap-2">
        <span
          className="h-9 w-9 shrink-0 rounded-lg border"
          style={{ backgroundColor: currentHex, borderColor: 'var(--border-strong)' }}
          aria-hidden="true"
        />
        <input
          type="text"
          aria-label="HEX renk kodu"
          value={hexDraft}
          maxLength={7}
          onChange={(e) => handleHexInput(e.target.value)}
          className={`cp-input font-mono-num uppercase ${hideNameInput ? 'min-w-0 flex-1' : 'w-24'}`}
          placeholder="#F2A900"
        />
        {!hideNameInput && (
          <input
            type="text"
            aria-label="Renk adı"
            value={nameDraft}
            maxLength={28}
            onChange={(e) => handleNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && mode === 'add') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            className="cp-input min-w-0 flex-1"
            placeholder="Renk adı"
          />
        )}
      </div>

      {/* Footer buttons */}
      <div className="mt-3 flex items-center gap-1.5">
        {mode === 'add' ? (
          <>
            <button
              type="button"
              onClick={handleSubmit}
              className="focus-ring flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--amber)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] hover:brightness-105"
            >
              <Check size={14} />
              <span>Palete ekle</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="focus-ring cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--elevated)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--elevated-hover)]"
              style={{ color: 'var(--text)' }}
            >
              İptal
            </button>
          </>
        ) : (
          <>
            {canDelete && onDelete && (
              <button
                type="button"
                aria-label="Rengi sil"
                onClick={() => {
                  onDelete();
                  onClose();
                }}
                className="focus-ring flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)] hover:brightness-105"
              >
                <Trash2 size={13} />
                <span>Sil</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="focus-ring ml-auto flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--amber)] px-3 py-1.5 text-xs font-semibold text-[var(--amber-ink)] hover:brightness-105"
            >
              <Check size={14} />
              <span>Tamam</span>
            </button>
          </>
        )}
      </div>
    </div>,
    portalTarget,
  );
}

interface ColorSwatchButtonProps {
  value: string;
  label?: string;
  nameValue?: string;
  ariaLabel: string;
  showHex?: boolean;
  hideNameInput?: boolean;
  portalContainer?: HTMLElement | null;
  className?: string;
  onChange: (hex: string, name: string) => void;
}

export function ColorSwatchButton({
  value,
  label,
  nameValue,
  ariaLabel,
  showHex = false,
  hideNameInput = true,
  portalContainer,
  className = '',
  onChange,
}: ColorSwatchButtonProps) {
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const safeHex = normalizeHex(value) ?? '#F2A900';

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        data-open={anchorRect ? 'true' : 'false'}
        title={`${ariaLabel} (${safeHex})`}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setAnchorRect((prev) => (prev ? null : rect));
        }}
        className={`color-swatch-btn focus-ring ${className}`}
      >
        <span className="color-swatch-btn-dot" style={{ backgroundColor: safeHex }} aria-hidden="true" />
        {(label || showHex) && (
          <span className="min-w-0 flex-1 truncate text-left">
            {label ?? safeHex}
            {label && showHex ? <small className="font-mono-num ml-1.5 opacity-70">{safeHex}</small> : null}
          </span>
        )}
        <Palette size={13} className="shrink-0 opacity-75" aria-hidden="true" />
      </button>

      {anchorRect && (
        <ColorPalettePicker
          mode="edit"
          initialHex={safeHex}
          initialName={nameValue}
          anchorRect={anchorRect}
          hideNameInput={hideNameInput}
          portalContainer={portalContainer}
          onClose={() => setAnchorRect(null)}
          onLiveChange={(hex, name) => onChange(hex, name)}
        />
      )}
    </>
  );
}
