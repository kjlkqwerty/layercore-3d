import { useMemo, useState } from 'react'
import { ArrowRight, Flame, Thermometer } from 'lucide-react'
import type { MaterialSpec, MaterialUseCase } from '../types'

interface MaterialSelectorViewProps {
  materials: MaterialSpec[]
  onSelectForOrder: (materialId: string) => void
}

const USE_CASES: { id: 'all' | MaterialUseCase; label: string }[] = [
  { id: 'all', label: 'Усі матеріали' },
  { id: 'prototype', label: 'Прототип / Корпус' },
  { id: 'mechanical', label: 'Міцна деталь' },
  { id: 'outdoor', label: 'Вулиця / Сонце' },
  { id: 'flexible', label: 'Гнучка деталь' },
]

const USE_CASE_BADGE: Record<MaterialUseCase, string> = {
  prototype: 'Прототип',
  mechanical: 'Міцний',
  outdoor: 'UV / Вулиця',
  flexible: 'Гнучкий',
}

export function MaterialSelectorView({
  materials,
  onSelectForOrder,
}: MaterialSelectorViewProps) {
  const [filter, setFilter] = useState<'all' | MaterialUseCase>('all')

  const visibleMaterials = useMemo(() => {
    if (filter === 'all') return materials
    return materials.filter((m) => m.useCases.includes(filter))
  }, [filter, materials])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--lc-accent)]">
            Специфікація філаментів
          </span>
          <h2 className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[var(--lc-text)]">
            Вибір пластику для 3D-друку
          </h2>
          <p className="mt-1 text-sm text-[var(--lc-text-muted)]">
            Порівняйте термостійкість, режими друку та вартість під вашу задачу.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {USE_CASES.map((uc) => (
            <button
              key={uc.id}
              type="button"
              onClick={() => setFilter(uc.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                filter === uc.id ? 'bg-[var(--lc-accent)] text-white' : 'lc-btn-ghost'
              }`}
            >
              {uc.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleMaterials.map((mat, idx) => {
          const heatPct = Math.min(100, Math.max(20, Math.round((mat.heatLimitC / 115) * 100)))
          return (
            <article
              key={mat.id}
              className={`group lc-card lc-card-interactive stagger-${Math.min(6, idx + 1)} flex flex-col justify-between rounded-2xl p-5 space-y-4`}
            >
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--lc-text-subtle)]">
                      FDM // 1.75mm
                    </span>
                    <h3 className="font-display text-lg font-semibold text-[var(--lc-text)]">
                      {mat.name}
                    </h3>
                  </div>
                  <div className="rounded-xl border border-[var(--lc-accent)]/25 bg-[var(--lc-accent-soft)] px-2.5 py-1 text-right">
                    <span className="font-mono text-sm font-bold text-[var(--lc-accent)]">
                      {mat.pricePerGramUah.toFixed(1)} ₴
                    </span>
                    <span className="block font-mono text-[9px] text-[var(--lc-text-muted)]">
                      за 1 грам
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {mat.useCases.map((uc) => (
                    <span
                      key={uc}
                      className="rounded-md border border-[var(--lc-border)] bg-[var(--lc-surface-2)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--lc-text-muted)]"
                    >
                      {USE_CASE_BADGE[uc]}
                    </span>
                  ))}
                </div>

                <p className="text-xs text-[var(--lc-text-muted)] leading-relaxed">{mat.summary}</p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--lc-text-muted)]">
                      <Flame className="h-3.5 w-3.5 text-[var(--lc-accent)]" />
                      Термостійкість
                    </span>
                    <span className="font-mono font-semibold text-[var(--lc-text)]">
                      до {mat.heatLimitC} °C
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lc-surface-2)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#ff7a4d] to-[#ff4f17] transition-all duration-500"
                      style={{ width: `${heatPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface-2)] p-3 text-xs">
                  <div>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--lc-text-subtle)]">
                      <Thermometer className="h-3 w-3" />
                      Сопло
                    </span>
                    <span className="font-mono font-semibold text-[var(--lc-text)]">
                      {mat.nozzleTemp}
                    </span>
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] text-[var(--lc-text-subtle)]">
                      Стіл
                    </span>
                    <span className="font-mono font-semibold text-[var(--lc-text)]">
                      {mat.bedTemp}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectForOrder(mat.id)}
                className="lc-btn-contrast flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
              >
                <span>Обрати для замовлення</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </article>
          )
        })}
      </div>
    </div>
  )
}
