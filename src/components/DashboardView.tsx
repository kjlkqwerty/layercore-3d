import { ArrowRight, ArrowUpRight, Bug, Layers, PackagePlus, Shield, Wrench } from 'lucide-react'
import type { BugReport, PrintOrder, TabId } from '../types'
import { PrinterHeroVisual } from './PrinterHeroVisual'

interface DashboardViewProps {
  isAdmin: boolean
  materialsCount: number
  orders: PrintOrder[]
  bugs: BugReport[]
  onNavigate: (tab: TabId) => void
  onOpenBugReport: () => void
}

export function DashboardView({
  isAdmin,
  materialsCount,
  orders,
  bugs,
  onNavigate,
  onOpenBugReport,
}: DashboardViewProps) {
  const openOrders = orders.filter((o) => o.status !== 'Готово').length
  const openBugs = bugs.filter((b) => b.status !== 'Вирішено').length

  const modules: {
    key: string
    code: string
    title: string
    desc: string
    icon: typeof Layers
    onClick: () => void
  }[] = [
    {
      key: 'materials',
      code: '01',
      title: 'Вибір пластику',
      desc: 'Підбір PLA, PETG, ABS, ASA або TPU під навантаження, температуру та умови експлуатації.',
      icon: Layers,
      onClick: () => onNavigate('materials'),
    },
    {
      key: 'troubleshooting',
      code: '02',
      title: 'Вирішення проблем друку',
      desc: 'Інженерна діагностика адгезії, павутиння, недоекструзії та зміщення шарів.',
      icon: Wrench,
      onClick: () => onNavigate('troubleshooting'),
    },
    {
      key: 'orders',
      code: '03',
      title: 'Прийом замовлень на деталі',
      desc: 'Завантаження 3D-файлу, інтерактивний STL-перегляд, авторозрахунок ваги та знижки на тираж.',
      icon: PackagePlus,
      onClick: () => onNavigate('orders'),
    },
    isAdmin
      ? {
          key: 'bugs',
          code: '04',
          title: 'Вхідні помилки в ПЗ',
          desc: 'Перегляд баг-репортів від користувачів, взяття в роботу, зміна статусів та зняття задач.',
          icon: Bug,
          onClick: () => onNavigate('bugs'),
        }
      : {
          key: 'report-bug',
          code: '04',
          title: 'Повідомити про помилку в ПЗ',
          desc: 'Знайшли збій на сайті чи в калькуляторі? Надішліть короткий опис команді розробки.',
          icon: Bug,
          onClick: onOpenBugReport,
        },
  ]

  return (
    <div className="space-y-7">
      {/* Asymmetric Industrial Hero */}
      <section className="lc-carbon-grid relative overflow-hidden rounded-3xl border border-[#262a34] p-6 sm:p-8 text-white shadow-[0_20px_50px_-24px_rgba(0,0,0,0.65)]">
        <div className="grid gap-7 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff4f17]" />
              FDM Production & Engineering Hub
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-white">
                Автоматизація 3D-друку
                <span className="text-[#ff4f17]"> без зайвих кроків</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
                Завантажуйте 3D-моделі з миттєвим розрахунком ваги, підбирайте промислові
                філаменти та отримуйте точні технічні підказки в одному інтерфейсі.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="lc-btn-primary group inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Замовити деталь
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('materials')}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 active:scale-[0.98] cursor-pointer"
              >
                Каталог пластиків
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#ff4f17]/40 bg-[#ff4f17]/15 px-4 py-2.5 text-xs font-semibold text-[#ff865f] transition hover:bg-[#ff4f17]/25 active:scale-[0.98] cursor-pointer"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Адмін-панель
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <PrinterHeroVisual />
          </div>
        </div>
      </section>

      {/* Admin-only Telemetry Metrics */}
      {isAdmin && (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="lc-card stagger-1 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--lc-text-muted)]">
                MTR // Каталог
              </span>
              <Layers className="h-4 w-4 text-[var(--lc-accent)]" />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-[var(--lc-text)]">
              {materialsCount}
            </p>
            <p className="mt-1 text-xs text-[var(--lc-text-muted)]">Доступно матеріалів</p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="lc-card lc-card-interactive stagger-2 rounded-2xl p-5 text-left cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--lc-text-muted)]">
                ORD // Черга
              </span>
              <PackagePlus className="h-4 w-4 text-[var(--lc-accent)]" />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-[var(--lc-text)]">
              {openOrders}
            </p>
            <p className="mt-1 text-xs text-[var(--lc-text-muted)]">Активні замовлення</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('bugs')}
            className="lc-card lc-card-interactive stagger-3 rounded-2xl p-5 text-left cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--lc-text-muted)]">
                BUG // Трекер
              </span>
              <Bug className="h-4 w-4 text-rose-500" />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-[var(--lc-text)]">
              {openBugs}
            </p>
            <p className="mt-1 text-xs text-[var(--lc-text-muted)]">Відкриті баги ПЗ</p>
          </button>
        </section>
      )}

      {/* Module Directory */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--lc-text-muted)]">
            Модулі платформи
          </span>
          <span className="font-mono text-[10px] text-[var(--lc-text-subtle)]">01 — 04</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {modules.map((item, idx) => {
            const Icon = item.icon
            const stagger = `stagger-${Math.min(6, idx + 1)}`
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`group lc-card lc-card-interactive ${stagger} relative overflow-hidden rounded-2xl p-5 text-left cursor-pointer`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface-2)] text-[var(--lc-text)] transition-colors duration-200 group-hover:border-transparent group-hover:bg-[var(--lc-accent)] group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] font-semibold text-[var(--lc-text-subtle)] group-hover:text-[var(--lc-accent)] transition-colors">
                        MODULE // {item.code}
                      </span>
                      <h3 className="text-sm font-bold text-[var(--lc-text)] group-hover:text-[var(--lc-accent)] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--lc-text-muted)] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--lc-text-subtle)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--lc-accent)]" />
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}
