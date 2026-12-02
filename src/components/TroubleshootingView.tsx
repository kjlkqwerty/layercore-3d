import { useMemo, useState } from 'react'
import { AlertTriangle, Search, Wrench } from 'lucide-react'
import type { TroubleshootCase } from '../types'

interface TroubleshootingViewProps {
  cases: TroubleshootCase[]
}

export function TroubleshootingView({ cases }: TroubleshootingViewProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return cases
    return cases.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.symptom.toLowerCase().includes(q) ||
        item.cause.toLowerCase().includes(q),
    )
  }, [cases, query])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--lc-accent)]">
            База діагностики
          </span>
          <h2 className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[var(--lc-text)]">
            Вирішення проблем 3D-друку
          </h2>
          <p className="mt-1 text-sm text-[var(--lc-text-muted)]">
            Знайдіть симптом і виконайте перевірені кроки калібрування.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--lc-text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук: warping, нитки, зсув..."
            className="lc-input w-full rounded-xl py-2.5 pl-10 pr-3.5 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="lc-card rounded-2xl p-8 text-center text-xs text-[var(--lc-text-muted)]">
          За запитом «{query}» нічого не знайдено. Спробуйте запитати в ШІ-помічника у правому нижньому куті.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item, idx) => (
            <article
              key={item.id}
              className={`lc-card lc-card-interactive stagger-${Math.min(6, idx + 1)} rounded-2xl p-5 space-y-4`}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--lc-accent)]/25 bg-[var(--lc-accent-soft)] text-[var(--lc-accent)]">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--lc-text-subtle)]">
                    CASE // 0{idx + 1}
                  </span>
                  <h3 className="text-sm font-bold text-[var(--lc-text)]">{item.title}</h3>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface-2)] p-3 text-xs">
                  <span className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-[var(--lc-text-subtle)] mb-1">
                    <AlertTriangle className="h-3 w-3 text-amber-500" />
                    Симптом
                  </span>
                  <p className="text-[var(--lc-text)] leading-relaxed">{item.symptom}</p>
                </div>
                <div className="rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface-2)] p-3 text-xs">
                  <span className="block font-mono text-[10px] font-semibold uppercase text-[var(--lc-text-subtle)] mb-1">
                    Причина
                  </span>
                  <p className="text-[var(--lc-text-muted)] leading-relaxed">{item.cause}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--lc-text-muted)]">
                  Порядок дій
                </p>
                <ol className="space-y-1.5">
                  {item.solution.map((step, sIdx) => (
                    <li
                      key={step}
                      className="flex items-start gap-2.5 rounded-lg bg-[var(--lc-surface-2)] px-3 py-2 text-xs text-[var(--lc-text)]"
                    >
                      <span className="font-mono text-[10px] font-bold text-[var(--lc-accent)] mt-0.5">
                        0{sIdx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
