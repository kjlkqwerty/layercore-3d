import { useState } from 'react'
import { CheckCircle2, KeyRound, Shield, User, X } from 'lucide-react'
import { api } from '../api/client'
import type { AuthUser } from '../types'

interface ProfileModalProps {
  user: AuthUser
  onUpdated: (user: AuthUser) => void
  onClose: () => void
}

export function ProfileModal({ user, onUpdated, onClose }: ProfileModalProps) {
  const [name, setName] = useState(user.name)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    setSavedNotice(null)
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        ...(newPassword ? { currentPassword, newPassword } : {}),
      })
      onUpdated(res.user)
      setCurrentPassword('')
      setNewPassword('')
      setSavedNotice('Профіль успішно оновлено!')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося оновити профіль.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="lc-card animate-pop-in w-full max-w-md rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--lc-accent-soft)] text-[var(--lc-accent)]">
              {user.role === 'admin' ? <Shield className="h-4 w-4" /> : <User className="h-4 w-4" />}
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--lc-text)]">
                Профіль акаунта
              </h3>
              <p className="font-mono text-[11px] text-[var(--lc-text-muted)]">
                @{user.username} • {user.role === 'admin' ? 'Адміністратор' : 'Користувач'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--lc-text-muted)] hover:bg-[var(--lc-surface-2)] hover:text-[var(--lc-text)] cursor-pointer"
            aria-label="Закрити"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-500 animate-pop-in">
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-500 animate-pop-in">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
              Відображуване ім’я
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="lc-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="border-t border-[var(--lc-border)] pt-4 space-y-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--lc-text-muted)]">
              <KeyRound className="h-3.5 w-3.5 text-[var(--lc-accent)]" />
              Зміна пароля (опціонально)
            </p>
            <div>
              <label className="block text-xs font-medium text-[var(--lc-text-muted)] mb-1">
                Поточний пароль
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Введіть поточний пароль"
                autoComplete="current-password"
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--lc-text-muted)] mb-1">
                Новий пароль
              </label>
              <input
                type="password"
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Мінімум 4 символи"
                autoComplete="new-password"
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="lc-btn-ghost flex-1 rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
            >
              Закрити
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="lc-btn-primary flex-1 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Збереження...' : 'Зберегти'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
