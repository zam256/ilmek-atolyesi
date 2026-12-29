import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Eye,
  Layers,
  Ruler,
  Scissors,
} from 'lucide-react';
import type { KnotTensionPreset, YarnRequirement } from '../../types/bracelet';
import { getProjectSizing, useProjectStore } from '../../store/useProjectStore';
import {
  calculateFullLengthBraceletPlan,
  TENSION_PRESETS,
  TIE_ALLOWANCE_PRESETS,
  WRIST_SIZE_PRESETS,
} from '../../core/wristSizing';

const ROLE_META: Record<NonNullable<YarnRequirement['role']>, { label: string; className: string }> = {
  base: {
    label: 'Zemin',
    className: 'bg-[var(--elevated)] text-[var(--muted)] border border-[var(--border-strong)]',
  },
  motif: {
    label: 'Motif',
    className: 'bg-[var(--amber-surface)] text-[var(--amber-text)] border border-[var(--border-amber)]',
  },
  strand: {
    label: 'İp',
    className: 'bg-[var(--petrol-surface)] text-[var(--petrol-ink)] border border-[var(--petrol-border)]',
  },
};

export const WristCalculatorTab: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const setProjectSizing = useProjectStore((s) => s.setProjectSizing);
  const createFullLengthProject = useProjectStore((s) => s.createFullLengthProject);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const setPreviewFullLength = useProjectStore((s) => s.setPreviewFullLength);

  const [yarnTableTab, setYarnTableTab] = useState<'strands' | 'colors'>('strands');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const sizing = getProjectSizing(project);
  const fullLengthPlan = useMemo(
    () => calculateFullLengthBraceletPlan(project, sizing),
    [project, sizing],
  );

  const yarnRequirements = fullLengthPlan.colorTotals;
  const totalKnots = fullLengthPlan.totalKnots;
  const totalCm = fullLengthPlan.totalCm;
  const totalMeters = fullLengthPlan.totalMeters;
  const estimatedSkeins = fullLengthPlan.estimatedSkeins;

  const handlePreviewFullLength = useCallback(() => {
    setPreviewFullLength(true);
    setActiveTab('preview');
  }, [setPreviewFullLength, setActiveTab]);

  const handleCopyCutList = useCallback(async () => {
    const lines: string[] = [
      `${project.title} — Bilek Ölçüsü Kesim Listesi`,
      `Bilek: ${fullLengthPlan.wristCm} cm · Hedef: ${fullLengthPlan.targetRows} satır (~${fullLengthPlan.actualLengthCm} cm) · Bağlama payı: ${fullLengthPlan.tieAllowanceCm} cm · Sıklık: ${TENSION_PRESETS[fullLengthPlan.tension].label}`,
      '',
      ...fullLengthPlan.strandCuts.map((cut) => {
        const roleTag =
          cut.role === 'base'
            ? 'Çözgü'
            : cut.role === 'motif'
              ? 'Atkı'
              : 'İp';
        return `${roleTag} #${cut.strandNumber} (${cut.label} — ${cut.name}): ${cut.cutLengthCm} cm (katlı ${cut.foldedLoopCm} cm)`;
      }),
      '',
      `Toplam: ${fullLengthPlan.totalMeters.toFixed(2)} m (${fullLengthPlan.totalCm} cm) · ~${fullLengthPlan.estimatedSkeins} çile`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('success', 'Kesim listesi panoya kopyalandı.');
    } catch {
      showToast('error', 'Pano erişimi başarısız oldu.');
    }
  }, [project.title, fullLengthPlan, showToast]);

  const handleCreateFullLengthCopy = useCallback(async () => {
    try {
      const saved = await createFullLengthProject();
      if (saved) {
        setPreviewFullLength(false);
        showToast(
          'success',
          `Tam boy şablon stüdyoda açıldı (${fullLengthPlan.targetRows} satır). Projelerim’e eklemek için Kaydet’e basın.`,
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Tam boy proje oluşturulamadı.';
      showToast('error', message);
    }
  }, [createFullLengthProject, setPreviewFullLength, fullLengthPlan.targetRows, showToast]);

  return (
    <div className="relative h-full overflow-y-auto px-4 py-4 md:px-6">
      <div className="mx-auto max-w-[1360px]">
        <section className="glass-panel overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--amber-surface)] border border-[var(--border-amber)] text-[var(--amber-text)]">
                <Ruler className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-[var(--text-bright)]">
                  Bilek Ölçüsü & İp Kesim Hesaplayıcı
                </h2>
                <p className="text-[11px] text-[var(--muted)]">
                  Her ipin aktif/pasif düğüm yüküne göre ayrı kesim uzunluğu ve tam boy şablon hesabı (%5 güvenlik payı dahil).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1.5 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Renk</div>
                <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                  {yarnRequirements.length}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1.5 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
                  Tam Boy Düğüm
                </div>
                <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                  {totalKnots}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--amber-surface)] border border-[var(--border-amber)] px-3 py-1.5 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[var(--amber-text)]">
                  Toplam İp
                </div>
                <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                  {totalMeters.toFixed(2)} m
                  <span className="ml-1 text-[11px] font-normal text-[var(--muted)]">
                    ({Math.round(totalCm)} cm)
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-[var(--petrol-surface)] border border-[var(--petrol-border)] px-3 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-[var(--petrol-ink)]">
                  <Scissors className="h-3 w-3" />
                  <span>Tahmini Çile</span>
                </div>
                <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                  {estimatedSkeins} adet
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Sizing Controls */}
          <div className="grid gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 px-5 py-3.5 lg:grid-cols-[minmax(0,1.4fr)_auto_auto]">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Bilek Ölçüsü
                </span>
                <span className="font-mono-num rounded-md bg-[var(--amber-surface)] border border-[var(--border-amber)] px-2 py-0.5 text-xs font-bold text-[var(--amber-text)]">
                  {sizing.wristCm.toFixed(1).replace(/\.0$/, '')} cm
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={26}
                step={0.5}
                value={sizing.wristCm}
                onChange={(e) => setProjectSizing({ wristCm: Number(e.target.value) })}
                className="studio-range w-full"
                aria-label="Bilek ölçüsü (cm)"
              />
              <div className="flex flex-wrap gap-1.5">
                {WRIST_SIZE_PRESETS.map((preset) => {
                  const active = Math.abs(sizing.wristCm - preset.cm) < 0.01;
                  return (
                    <button
                      key={preset.cm}
                      type="button"
                      onClick={() => setProjectSizing({ wristCm: preset.cm })}
                      className={`focus-ring font-mono-num cursor-pointer rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--border-amber)]'
                          : 'bg-[var(--panel)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)]'
                      }`}
                    >
                      {preset.label} ({preset.cm})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Bağlama Payı
              </span>
              <div className="flex items-center gap-1 rounded-xl bg-[var(--panel)] p-1 border border-[var(--border)]">
                {TIE_ALLOWANCE_PRESETS.map((cm) => {
                  const active = sizing.tieAllowanceCm === cm;
                  return (
                    <button
                      key={cm}
                      type="button"
                      onClick={() => setProjectSizing({ tieAllowanceCm: cm })}
                      className={`focus-ring font-mono-num cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--petrol)] text-[var(--petrol-text-on)]'
                          : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                      }`}
                    >
                      {cm} cm
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Örgü Sıklığı
              </span>
              <div className="flex items-center gap-1 rounded-xl bg-[var(--panel)] p-1 border border-[var(--border)]">
                {(Object.keys(TENSION_PRESETS) as KnotTensionPreset[]).map((key) => {
                  const active = sizing.tension === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProjectSizing({ tension: key })}
                      className={`focus-ring cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--amber)] text-[var(--amber-ink)]'
                          : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                      }`}
                    >
                      {TENSION_PRESETS[key].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Full-Length Loop Breakdown & Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text)]">
              <span className="font-mono-num rounded-lg bg-[var(--elevated)] border border-[var(--border)] px-2.5 py-1 font-semibold text-[var(--text-bright)]">
                Hedef: {fullLengthPlan.targetRows} satır (~{fullLengthPlan.actualLengthCm} cm)
              </span>
              <span className="text-[var(--muted)]">
                Döngü:{' '}
                <strong className="font-mono-num text-[var(--text-bright)]">
                  {fullLengthPlan.fullRepeats} tam tekrar
                  {fullLengthPlan.remainderRows > 0
                    ? ` + ${fullLengthPlan.remainderRows} satır`
                    : ''}
                </strong>
                {' '}({fullLengthPlan.baseRows} satırlık şablondan)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewFullLength}
                className="focus-ring flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-bright)] transition-colors hover:bg-[var(--elevated-hover)] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 text-[var(--amber-text)]" />
                <span>Tam Boyu Önizle</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCreateFullLengthCopy()}
                className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--petrol)] hover:bg-[var(--petrol-hover)] border border-[var(--petrol-border)] px-3 py-1.5 text-xs font-semibold text-[var(--petrol-text-on)] transition-colors cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Tam Boy Kopya Oluştur</span>
              </button>
            </div>
          </div>

          {/* Table Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-2.5">
            <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setYarnTableTab('strands')}
                className={`focus-ring cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  yarnTableTab === 'strands'
                    ? 'bg-[var(--amber)] text-[var(--amber-ink)]'
                    : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                }`}
              >
                İp Bazlı Kesim (#1–#{fullLengthPlan.strandCuts.length})
              </button>
              <button
                type="button"
                onClick={() => setYarnTableTab('colors')}
                className={`focus-ring cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  yarnTableTab === 'colors'
                    ? 'bg-[var(--amber)] text-[var(--amber-ink)]'
                    : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                }`}
              >
                Renk Bazlı Toplam ({yarnRequirements.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyCutList()}
              className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--elevated)] hover:bg-[var(--elevated-hover)] border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-bright)] transition-colors cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-[var(--amber-text)]" />
              <span>Kesim Listesini Kopyala</span>
            </button>
          </div>

          {fullLengthPlan.strandCuts.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[var(--muted)]">
              Bu şablonda henüz hesaplanacak aktif ip verisi bulunmuyor.
            </div>
          ) : yarnTableTab === 'strands' ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/70 text-[11px] uppercase tracking-wide text-[var(--muted)]">
                    <th className="px-5 py-2.5 font-semibold">İp / Sütun</th>
                    <th className="px-4 py-2.5 font-semibold">Renk</th>
                    <th className="px-4 py-2.5 font-semibold">Rol</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Aktif Düğüm</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Kesim (cm)</th>
                    <th className="px-5 py-2.5 font-semibold text-right">Katlı Başlangıç (2x)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {fullLengthPlan.strandCuts.map((cut) => {
                    const roleInfo = ROLE_META[cut.role];
                    const slotLabel =
                      cut.role === 'base'
                        ? `Çözgü #${cut.strandNumber}`
                        : cut.role === 'motif'
                          ? `Atkı #${cut.strandNumber}`
                          : `İp #${cut.strandNumber}`;
                    return (
                      <tr
                        key={`${cut.role}-${cut.strandNumber}`}
                        className="transition-colors hover:bg-[var(--elevated)]/60"
                      >
                        <td className="font-mono-num px-5 py-2.5 font-semibold text-[var(--text-bright)]">
                          {slotLabel}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)]"
                              style={{ backgroundColor: cut.hex }}
                            >
                              <span className="rounded bg-[#161412]/55 px-1 text-[9.5px] font-bold text-[#FDFBF4]">
                                {cut.label}
                              </span>
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[var(--text-bright)]">
                                {cut.name}
                              </div>
                              <div className="font-mono-num text-[10.5px] text-[var(--muted)]">
                                {cut.code ? `${cut.code} · ` : ''}
                                {cut.hex}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${roleInfo.className}`}
                          >
                            {roleInfo.label}
                          </span>
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-right font-medium text-[var(--text)]">
                          {cut.activeKnots}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-right text-sm font-bold text-[var(--amber-text)]">
                          {cut.cutLengthCm} cm
                        </td>
                        <td className="font-mono-num px-5 py-2.5 text-right font-medium text-[var(--muted)]">
                          {cut.foldedLoopCm} cm
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/70 text-[11px] uppercase tracking-wide text-[var(--muted)]">
                    <th className="px-5 py-2.5 font-semibold">Renk</th>
                    <th className="px-4 py-2.5 font-semibold">Rol</th>
                    <th className="px-4 py-2.5 font-semibold text-right">İp Adedi</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Düğüm</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Toplam (cm)</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Toplam (m)</th>
                    <th className="px-5 py-2.5 font-semibold text-right">Çile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {yarnRequirements.map((item) => {
                    const roleInfo = item.role ? ROLE_META[item.role] : ROLE_META.strand;
                    const skeins = item.estimatedMeters > 0 ? Math.max(1, Math.ceil(item.estimatedMeters / 8)) : 0;
                    return (
                      <tr
                        key={item.colorId}
                        className="transition-colors hover:bg-[var(--elevated)]/60"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <span
                              className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] shadow-[var(--shadow-sm)]"
                              style={{
                                background: `linear-gradient(135deg, ${item.hex} 0%, ${item.hex} 72%, rgba(253, 251, 244, 0.22) 100%)`,
                              }}
                            >
                              <span className="rounded bg-[#161412]/55 px-1 text-[10px] font-bold text-[#FDFBF4] backdrop-blur-[2px]">
                                {item.label}
                              </span>
                            </span>
                            <div>
                              <div className="font-semibold text-[var(--text-bright)]">
                                {item.name}
                              </div>
                              <div className="font-mono-num text-[11px] text-[var(--muted)]">
                                {item.code ? `${item.code} · ` : ''}
                                {item.hex}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${roleInfo.className}`}
                          >
                            {roleInfo.label}
                          </span>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--text)]">
                          {item.strandCount}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--text)]">
                          {item.knotCount}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--text)]">
                          {Math.round(item.estimatedCm)} cm
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-semibold text-[var(--amber-text)]">
                          {item.estimatedMeters.toFixed(2)} m
                        </td>
                        <td className="font-mono-num px-5 py-3 text-right font-medium text-[var(--muted)]">
                          {skeins}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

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
          {toast.kind === 'success' ? (
            <Download className="h-4 w-4 text-[var(--petrol-ink)]" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};
