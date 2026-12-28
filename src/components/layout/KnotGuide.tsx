import { useEffect, useRef, useState } from 'react';
import { BookOpen, X } from 'lucide-react';

const preferenceKey = 'ilmek.knotGuide.hideOnStartup';

function readPreference() {
  try {
    return localStorage.getItem(preferenceKey);
  } catch {
    return null;
  }
}

export function KnotGuide() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [initialPreference] = useState(readPreference);
  const [open, setOpen] = useState(initialPreference !== 'true');
  const [hideOnStartup, setHideOnStartup] = useState(initialPreference !== 'false');
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  useEffect(() => {
    try {
      localStorage.setItem(preferenceKey, String(hideOnStartup));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [hideOnStartup]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="3B Düğüm Rehberi"
        title="3B Düğüm Rehberi"
        onClick={() => setOpen(true)}
        className="focus-ring flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-amber)] bg-[var(--amber-surface)] px-2 text-xs font-semibold hover:bg-[var(--elevated-hover)]"
      >
        <BookOpen className="h-4 w-4 text-[var(--amber)]" />
        <span className="hidden xl:inline">Rehber</span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="knot-guide-title"
        onClose={() => setOpen(false)}
        onKeyDown={(event) => event.stopPropagation()}
        onKeyUp={(event) => event.stopPropagation()}
        className="fixed inset-0 m-auto h-[min(96dvh,960px)] w-[min(97vw,1480px)] max-w-none max-h-none overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)] text-[var(--text)] shadow-2xl open:flex open:flex-col backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border)] px-4 py-2">
          <BookOpen className="h-5 w-5 text-[var(--amber)]" />
          <h2 id="knot-guide-title" className="font-display text-sm font-bold">3B Düğüm Rehberi</h2>
          {saveFailed && <span role="alert" className="text-xs">Açılış tercihi kaydedilemedi.</span>}
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={hideOnStartup}
              onChange={(event) => setHideOnStartup(event.target.checked)}
              className="h-4 w-4 accent-[var(--amber)]"
            />
            Açılışta bir daha gösterme
          </label>
          <button
            type="button"
            aria-label="Rehberi kapat"
            title="Rehberi kapat (Esc)"
            onClick={() => dialog.current?.close()}
            className="focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-[var(--elevated-hover)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {open && (
          <iframe
            title="Normal düğüm animasyonu"
            src="/dugum-rehberi/index.html"
            className="min-h-0 w-full flex-1 border-0"
          />
        )}
      </dialog>
    </>
  );
}
