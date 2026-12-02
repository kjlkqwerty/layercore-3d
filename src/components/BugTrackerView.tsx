import { useState } from 'react'
import { Bug, CheckCircle2, ClipboardCheck, Trash2 } from 'lucide-react'
import type { BugReport, BugSeverity, BugStatus } from '../types'

interface BugTrackerViewProps {
  bugs: BugReport[]
  onCreateBug: (payload: {
    title: string
    module: string
    severity: BugSeverity
    description: string
    reporter: string
  }) => Promise<BugReport>
  onChangeStatus: (bugId: string, status: BugStatus) => Promise<void>
  onClaimBug: (bugId: string) => Promise<void>
  onDeleteBug: (bugId: string) => Promise<void>
}

const STATUS_STYLE: Record<BugStatus, string> = {
  Новий: 'bg-sky-500/15 text-sky-400',
  'В роботі': 'bg-orange-500/15 text-orange-400',
  Вирішено: 'bg-emerald-500/15 text-emerald-500',
}

export function BugTrackerView({
  bugs,
  onCreateBug,
  onChangeStatus,
  onClaimBug,
  onDeleteBug,
}: BugTrackerViewProps) {
  const [title, setTitle] = useState('')
  const [module, setModule] = useState('Форма замовлень')
  const [severity, setSeverity] = useState<BugSeverity>('Середня')
  const [reporter, setReporter] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const created = await onCreateBug({
        title: title.trim(),
        module,
        severity,
        description: description.trim(),
        reporter: reporter.trim() || 'Користувач',
      })

      setNotice(`Помилку ${created.id} збережено!`)
      setTitle('')
      setDescription('')
      setTimeout(() => setNotice(null), 4000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти помилку.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--lc-accent)]">
          Контроль якості ПЗ
        </span>
        <h2 className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[var(--lc-text)]">
          Помилки в ПЗ
        </h2>
        <p className="mt-1 text-sm text-[var(--lc-text-muted)]">
          Вхідні баг-репорти від користувачів, зміна статусів та зняття задач.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-500 animate-pop-in">
          <CheckCircle2 className="h-4 w-4" />
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-500 animate-pop-in">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="lc-card lg:col-span-5 rounded-2xl p-5 space-y-3.5"
        >
          <h3 className="text-sm font-bold text-[var(--lc-text)] flex items-center gap-2">
            <Bug className="h-4 w-4 text-rose-500" />
            Додати помилку
          </h3>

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
                <option value="Бот-помічник">Бот-помічник</option>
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
              Автор
            </label>
            <input
              type="text"
              value={reporter}
              onChange={(e) => setReporter(e.target.value)}
              placeholder="Опціонально"
              className="lc-input w-full rounded-xl px-3 py-2 text-xs"
            />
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
              placeholder="Що саме працює неправильно..."
              className="lc-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="lc-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Надсилання...' : 'Зберегти помилку'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-[var(--lc-text)]">
            Вхідні помилки ({bugs.length})
          </h3>
          {bugs.length === 0 && (
            <div className="lc-card rounded-2xl p-6 text-center text-xs text-[var(--lc-text-muted)]">
              Відкритих помилок немає.
            </div>
          )}
          {bugs.map((bug) => (
            <article
              key={bug.id}
              className="lc-card lc-card-interactive rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--lc-text)]">
                      {bug.id}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[bug.status]}`}
                    >
                      {bug.status}
                    </span>
                    <span className="rounded bg-[var(--lc-surface-2)] border border-[var(--lc-border)] px-2 py-0.5 text-[11px] text-[var(--lc-text-muted)]">
                      {bug.module}
                    </span>
                    <span className="text-[11px] text-[var(--lc-text-subtle)]">
                      • {bug.severity}
                    </span>
                    {bug.assignedTo && (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-500">
                        Взяв: {bug.assignedTo}
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-[var(--lc-text)]">{bug.title}</h4>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onClaimBug(bug.id)}
                    className="lc-btn-ghost inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    Взяти собі
                  </button>
                  <select
                    value={bug.status}
                    onChange={(e) => void onChangeStatus(bug.id, e.target.value as BugStatus)}
                    className="lc-input rounded-lg px-2 py-1 text-[11px]"
                  >
                    <option value="Новий">Новий</option>
                    <option value="В роботі">В роботі</option>
                    <option value="Вирішено">Вирішено</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void onDeleteBug(bug.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Забрати
                  </button>
                </div>
              </div>

              <p className="text-xs text-[var(--lc-text-muted)]">{bug.description}</p>
              <p className="text-[11px] text-[var(--lc-text-subtle)]">
                Від: {bug.reporter} • {bug.createdAt}
              </p>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
