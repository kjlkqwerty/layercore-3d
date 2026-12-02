import { useState } from 'react'
import { ArrowRight, Box, Lock, LogIn, Moon, Sun, User, UserPlus } from 'lucide-react'
import { api, setAuthToken } from '../api/client'
import type { AuthUser } from '../types'
import { PrinterHeroVisual } from './PrinterHeroVisual'

interface AuthViewProps {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onAuthenticated: (user: AuthUser) => void
}

export function AuthView({ theme, onToggleTheme, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const res =
        mode === 'login'
          ? await api.login(username.trim(), password)
          : await api.register({
              username: username.trim(),
              name: name.trim(),
              password,
            })
      setAuthToken(res.token)
      onAuthenticated(res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка авторизації.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-8 sm:py-12">
      <button
        type="button"
        onClick={onToggleTheme}
        className="lc-btn-ghost fixed top-5 right-5 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
        aria-label="Перемкнути тему"
      >
        {theme === 'dark' ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">{theme === 'dark' ? 'Світла тема' : 'Темна тема'}</span>
      </button>

      <div className="w-full max-w-4xl grid overflow-hidden rounded-3xl border border-[var(--lc-border)] bg-[var(--lc-surface)] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.45)] lg:grid-cols-12 animate-view-enter">
        {/* Left Industrial Carbon Showcase */}
        <div className="lc-carbon-grid relative flex flex-col justify-between p-7 sm:p-9 text-white lg:col-span-6 border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff4f17] text-white shadow-[0_6px_20px_-4px_rgba(255,79,23,0.65)]">
                <Box className="h-5 w-5" />
              </div>
              <div>
                <span className="font-display block text-sm font-semibold tracking-tight text-white">
                  LAYERCORE 3D
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                  FDM Production Portal
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl sm:text-[26px] font-semibold leading-tight text-white">
                Точний 3D-друк під інженерні задачі
              </h1>
              <p className="text-xs sm:text-sm leading-relaxed text-zinc-400">
                Підбір промислових філаментів, автоаналіз STL-моделей, розрахунок тиражів і
                технічна підтримка в єдиному робочому просторі.
              </p>
            </div>

            <PrinterHeroVisual compact />
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[10px] text-zinc-500">
            <span>PLA / PETG / ABS / ASA / TPU</span>
            <span>KYIV • UA</span>
          </div>
        </div>

        {/* Right Theme-Adaptive Auth Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-10 bg-[var(--lc-surface)] lg:col-span-6">
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--lc-accent)]">
                {mode === 'login' ? 'Авторизація // 01' : 'Новий акаунт // 02'}
              </span>
              <h2 className="font-display mt-1 text-xl font-semibold text-[var(--lc-text)]">
                {mode === 'login' ? 'Увійти в портал' : 'Створити акаунт'}
              </h2>
            </div>

            <div className="grid grid-cols-2 rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface-2)] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[var(--lc-surface)] text-[var(--lc-text)] shadow-xs'
                    : 'text-[var(--lc-text-muted)] hover:text-[var(--lc-text)]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Вхід
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setError(null)
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[var(--lc-surface)] text-[var(--lc-text)] shadow-xs'
                    : 'text-[var(--lc-text-muted)] hover:text-[var(--lc-text)]'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Реєстрація
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-500 animate-pop-in">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1.5">
                  Логін
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--lc-text-subtle)]" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Напр. ivan_3d"
                    autoComplete="username"
                    className="lc-input w-full rounded-xl py-2.5 pl-10 pr-3.5 text-xs"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div className="animate-view-enter">
                  <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1.5">
                    Ваше ім’я
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Напр. Іван Петренко"
                    className="lc-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1.5">
                  Пароль
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--lc-text-subtle)]" />
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="lc-input w-full rounded-xl py-2.5 pl-10 pr-3.5 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="lc-btn-primary group flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Зачекайте...'
                    : mode === 'login'
                      ? 'Увійти в систему'
                      : 'Створити акаунт'}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
