import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface ThemedSelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  accent?: 'amber' | 'petrol';
  swatchColor?: string;
}

interface ThemedSelectProps<T extends string> {
  ariaLabel: string;
  value: T | '';
  options: ReadonlyArray<ThemedSelectOption<T>>;
  onChange: (value: T) => void;
  placeholder?: string;
  showDot?: boolean;
  disabled?: boolean;
  portalContainer?: HTMLElement | null;
  className?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  minWidth: number;
  openUp: boolean;
}

export function ThemedSelect<T extends string>({
  ariaLabel,
  value,
  options,
  onChange,
  placeholder = 'Seçin',
  showDot,
  disabled = false,
  portalContainer,
  className = '',
}: ThemedSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(() =>
    Math.max(0, options.findIndex((o) => o.value === value)),
  );
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const hasSwatches = options.some((o) => o.swatchColor !== undefined);
  const shouldShowDot = !hasSwatches && (showDot ?? options.some((o) => o.accent !== undefined));
  const selectedOption = options.find((o) => o.value === value);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const rowHeight = options.some((o) => o.description) ? 50 : 36;
    const estimatedHeight = Math.min(280, options.length * rowHeight + 12);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const menuWidth = Math.max(rect.width, 168);
    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    const top = openUp ? Math.max(8, rect.top - 6) : Math.min(window.innerHeight - 8, rect.bottom + 6);
    setCoords({ top, left, minWidth: menuWidth, openUp });
  }, [options]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };
    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      closeMenu(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, closeMenu]);

  useEffect(() => {
    if (!open) return;
    setHighlightedIndex(Math.max(0, options.findIndex((o) => o.value === value)));
  }, [open, value, options]);

  const commit = (next: T) => {
    onChange(next);
    closeMenu(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setHighlightedIndex((i) => (i + 1) % options.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setHighlightedIndex((i) => (i - 1 + options.length) % options.length);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) setOpen(true);
      else {
        const picked = options[highlightedIndex];
        if (picked) commit(picked.value);
      }
      return;
    }
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
      return;
    }
    if (e.key === 'Tab' && open) {
      closeMenu(false);
    }
  };

  const dotColor = (accent?: 'amber' | 'petrol') =>
    accent === 'petrol' ? 'var(--petrol-ink)' : 'var(--amber)';

  const portalTarget = portalContainer ?? document.body;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`themed-select-trigger focus-ring ${className}`}
        data-open={open ? 'true' : 'false'}
      >
        {selectedOption?.swatchColor && (
          <span
            className="themed-select-swatch"
            aria-hidden="true"
            style={{ backgroundColor: selectedOption.swatchColor }}
          />
        )}
        {shouldShowDot && selectedOption && (
          <span
            className="themed-select-dot"
            aria-hidden="true"
            style={{ backgroundColor: dotColor(selectedOption.accent) }}
          />
        )}
        <span className="min-w-0 flex-1 truncate text-left">
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`themed-select-chevron shrink-0 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="themed-select-menu"
            style={{
              top: coords.top,
              left: coords.left,
              minWidth: coords.minWidth,
              transform: coords.openUp ? 'translateY(-100%)' : undefined,
            }}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              const isPetrol = opt.accent === 'petrol';
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commit(opt.value)}
                  className="themed-select-option"
                  data-selected={isSelected ? 'true' : 'false'}
                  data-highlighted={isHighlighted ? 'true' : 'false'}
                  data-accent={isPetrol ? 'petrol' : 'amber'}
                >
                  {opt.swatchColor && (
                    <span
                      className="themed-select-swatch shrink-0"
                      aria-hidden="true"
                      style={{ backgroundColor: opt.swatchColor }}
                    />
                  )}
                  {shouldShowDot && (
                    <span
                      className="themed-select-dot shrink-0"
                      aria-hidden="true"
                      style={{ backgroundColor: dotColor(opt.accent) }}
                    />
                  )}
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-xs font-semibold leading-tight">{opt.label}</span>
                    {opt.description && (
                      <span
                        className="mt-0.5 block text-[11px] leading-tight"
                        style={{ color: 'var(--muted)' }}
                      >
                        {opt.description}
                      </span>
                    )}
                  </span>
                  {isSelected && <Check size={14} className="shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>,
          portalTarget,
        )}
    </>
  );
}
