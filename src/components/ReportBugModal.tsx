import { useState } from 'react'
import { Bug, CheckCircle2, X } from 'lucide-react'
import type { BugReport, BugSeverity } from '../types'

interface ReportBugModalProps {
  defaultReporter: string
  onSubmitBug: (payload: {
    title: string
    module: string
    severity: BugSeverity
    description: string
    reporter: string
  }) => Promise<BugReport>
  onClose: () => void
}

export function ReportBugModal({
  defaultReporter,
  onSubmitBug,
  onClose,
}: ReportBugModalProps) {
  const [title, setTitle] = useState('')
  const [module, setModule] = useState('Форма замовлень')
  const [severity, setSeverity] = useState<BugSeverity>('Середня')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const created = await onSubmitBug({
        title: title.trim(),
        module,
        severity,
        description: description.trim(),
        reporter: defaultReporter,
      })
      setCreatedId(created.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося надіслати помилку.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="lc-card animate-pop-in w-full max-w-md rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--lc-text)] flex items-center gap-2">
            <Bug className="h-4 w-4 text-[var(--lc-accent)]" />
            Повідомити про помилку в ПЗ
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--lc-text-muted)] hover:bg-[var(--lc-surface-2)] hover:text-[var(--lc-text)] cursor-pointer"
            aria-label="Закрити"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdId ? (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--lc-text)]">
                Повідомлення {createdId} надіслано
              </p>
              <p className="text-xs text-[var(--lc-text-muted)]">
                Заявку передано адміністратору на опрацювання.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="lc-btn-primary rounded-xl px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Закрити
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Суть помилки *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Не відкривається форма замовлення"
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  Модуль ПЗ
                </label>
                <select
                  value={module}
                  onChange={(e) => setModule(e.target.value)}
                  className="lc-input w-full rounded-xl px-2.5 py-2 text-xs"
                >
                  <option value="Форма замовлень">Форма замовлень</option>
                  <option value="Підбір пластику">Підбір пластику</option>
                  <option value="Слайсер / Завантаження">Слайсер / Завантаження</option>
                  <option value="Чат-помічник">Чат-помічник</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  Важливість
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as BugSeverity)}
                  className="lc-input w-full rounded-xl px-2.5 py-2 text-xs"
                >
                  <option value="Висока">Висока</option>
                  <option value="Середня">Середня</option>
                  <option value="Низька">Низька</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Опис *
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Опишіть, що саме працює неправильно..."
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="lc-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Надсилання...' : 'Надіслати адміністратору'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
