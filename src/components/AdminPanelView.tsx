import { useMemo, useState } from 'react'
import {
  BarChart3,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Layers,
  PackagePlus,
  Plus,
  Save,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import { api } from '../api/client'
import type {
  AuthUser,
  BugReport,
  BugStatus,
  MaterialSpec,
  MaterialUseCase,
  OrderStatus,
  PrintOrder,
  UserRole,
} from '../types'

interface AdminPanelViewProps {
  currentUser: AuthUser
  materials: MaterialSpec[]
  orders: PrintOrder[]
  bugs: BugReport[]
  users: AuthUser[]
  onChangeOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>
  onDeleteOrder: (orderId: string) => Promise<void>
  onChangeBugStatus: (bugId: string, status: BugStatus) => Promise<void>
  onClaimBug: (bugId: string) => Promise<void>
  onDeleteBug: (bugId: string) => Promise<void>
  onChangeUserRole: (userId: string, role: UserRole) => Promise<void>
  onCreateMaterial: (payload: {
    name: string
    pricePerGramUah: number
    nozzleTemp: string
    bedTemp: string
    heatLimitC: number
    useCases: MaterialUseCase[]
    summary: string
  }) => Promise<MaterialSpec>
  onUpdateMaterial: (id: string, patch: Partial<Omit<MaterialSpec, 'id'>>) => Promise<MaterialSpec>
  onDeleteMaterial: (id: string) => Promise<void>
}

type AdminSection = 'orders' | 'bugs' | 'materials' | 'users'

const ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  Новий: 'bg-zinc-500/15 text-[var(--lc-text-muted)]',
  'В роботі': 'bg-orange-500/15 text-orange-400',
  Готово: 'bg-emerald-500/15 text-emerald-500',
}

const BUG_STATUS_STYLE: Record<BugStatus, string> = {
  Новий: 'bg-sky-500/15 text-sky-400',
  'В роботі': 'bg-orange-500/15 text-orange-400',
  Вирішено: 'bg-emerald-500/15 text-emerald-500',
}

const USE_CASE_LABELS: { id: MaterialUseCase; label: string }[] = [
  { id: 'prototype', label: 'Прототип' },
  { id: 'mechanical', label: 'Міцна деталь' },
  { id: 'outdoor', label: 'Вулиця / UV' },
  { id: 'flexible', label: 'Гнучка' },
]

function downloadCsv(filename: string, headers: string[], rows: (string | number | undefined)[][]) {
  const escapeCell = (val: string | number | undefined) => {
    const str = String(val ?? '')
    return /[",;\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
  }
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\r\n',
  )
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function AdminPanelView({
  currentUser,
  materials,
  orders,
  bugs,
  users,
  onChangeOrderStatus,
  onDeleteOrder,
  onChangeBugStatus,
  onClaimBug,
  onDeleteBug,
  onChangeUserRole,
  onCreateMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
}: AdminPanelViewProps) {
  const [section, setSection] = useState<AdminSection>('orders')
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all')
  const [orderQuery, setOrderQuery] = useState('')
  const [bugFilter, setBugFilter] = useState<'all' | BugStatus>('all')
  const [bugQuery, setBugQuery] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})
  const [nozzleDrafts, setNozzleDrafts] = useState<Record<string, string>>({})
  const [bedDrafts, setBedDrafts] = useState<Record<string, string>>({})

  const [newMatName, setNewMatName] = useState('')
  const [newMatPrice, setNewMatPrice] = useState('4.5')
  const [newMatNozzle, setNewMatNozzle] = useState('220–235 °C')
  const [newMatBed, setNewMatBed] = useState('65 °C')
  const [newMatHeat, setNewMatHeat] = useState('70')
  const [newMatSummary, setNewMatSummary] = useState('')
  const [newMatUseCases, setNewMatUseCases] = useState<MaterialUseCase[]>(['mechanical'])

  const openOrders = orders.filter((o) => o.status !== 'Готово').length
  const totalRevenue = orders.reduce((sum, o) => sum + o.totalPriceUah, 0)
  const openBugs = bugs.filter((b) => b.status !== 'Вирішено').length
  const highBugs = bugs.filter((b) => b.severity === 'Висока' && b.status !== 'Вирішено').length

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase()
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false
      if (!q) return true
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.contact.toLowerCase().includes(q) ||
        o.partName.toLowerCase().includes(q) ||
        o.fileName.toLowerCase().includes(q)
      )
    })
  }, [orders, orderFilter, orderQuery])

  const filteredBugs = useMemo(() => {
    const q = bugQuery.trim().toLowerCase()
    return bugs.filter((b) => {
      if (bugFilter !== 'all' && b.status !== bugFilter) return false
      if (!q) return true
      return (
        b.id.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.module.toLowerCase().includes(q) ||
        b.reporter.toLowerCase().includes(q) ||
        (b.assignedTo ?? '').toLowerCase().includes(q)
      )
    })
  }, [bugs, bugFilter, bugQuery])

  const materialBreakdown = useMemo(() => {
    const byMat = new Map<string, { name: string; count: number; revenue: number }>()
    for (const m of materials) {
      byMat.set(m.id, { name: m.name, count: 0, revenue: 0 })
    }
    for (const o of orders) {
      const entry = byMat.get(o.materialId) ?? { name: o.materialId, count: 0, revenue: 0 }
      entry.count += 1
      entry.revenue += o.totalPriceUah
      byMat.set(o.materialId, entry)
    }
    const list = [...byMat.values()].sort((a, b) => b.revenue - a.revenue)
    const maxRev = Math.max(1, ...list.map((i) => i.revenue))
    return list.map((item) => ({
      ...item,
      pct: Math.round((item.revenue / maxRev) * 100),
    }))
  }, [materials, orders])

  const statusBreakdown = useMemo(() => {
    const total = Math.max(1, orders.length)
    const statuses: { status: OrderStatus; colorClass: string }[] = [
      { status: 'Новий', colorClass: 'bg-zinc-400' },
      { status: 'В роботі', colorClass: 'bg-[#ff4f17]' },
      { status: 'Готово', colorClass: 'bg-emerald-500' },
    ]
    return statuses.map((s) => {
      const count = orders.filter((o) => o.status === s.status).length
      const revenue = orders
        .filter((o) => o.status === s.status)
        .reduce((sum, o) => sum + o.totalPriceUah, 0)
      return { ...s, count, revenue, pct: Math.round((count / total) * 100) }
    })
  }, [orders])

  const exportOrdersCsv = () => {
    const matMap = new Map(materials.map((m) => [m.id, m.name]))
    downloadCsv(
      `layercore-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID',
        'Дата',
        'Статус',
        'Замовник',
        'Контакт',
        'Деталь',
        'Файл',
        'Пластик',
        'Колір',
        'Заповнення %',
        'Вага (г)',
        'Кількість',
        'Знижка %',
        'Сума (₴)',
        'Коментар',
      ],
      filteredOrders.map((o) => [
        o.id,
        o.createdAt,
        o.status,
        o.customerName,
        o.contact,
        o.partName,
        o.fileName,
        matMap.get(o.materialId) ?? o.materialId,
        o.color ?? '',
        o.infillPercent ?? '',
        o.estimatedGrams,
        o.quantity,
        o.discountPercent ?? 0,
        o.totalPriceUah,
        o.notes ?? '',
      ]),
    )
    notify(`Експортовано ${filteredOrders.length} замовлень у CSV.`)
  }

  const exportBugsCsv = () => {
    downloadCsv(
      `layercore-bugs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Дата', 'Статус', 'Важливість', 'Модуль', 'Заголовок', 'Опис', 'Автор', 'Відповідальний'],
      filteredBugs.map((b) => [
        b.id,
        b.createdAt,
        b.status,
        b.severity,
        b.module,
        b.title,
        b.description,
        b.reporter,
        b.assignedTo ?? '',
      ]),
    )
    notify(`Експортовано ${filteredBugs.length} помилок у CSV.`)
  }

  const notify = (msg: string) => {
    setError(null)
    setFeedback(msg)
    setTimeout(() => setFeedback(null), 3000)
  }

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    try {
      setError(null)
      await fn()
      notify(successMsg)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка виконання дії.')
    }
  }

  const toggleNewUseCase = (uc: MaterialUseCase) => {
    setNewMatUseCases((prev) =>
      prev.includes(uc) ? (prev.length > 1 ? prev.filter((item) => item !== uc) : prev) : [...prev, uc],
    )
  }

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault()
    await runAction(async () => {
      await onCreateMaterial({
        name: newMatName.trim(),
        pricePerGramUah: Number(newMatPrice),
        nozzleTemp: newMatNozzle.trim(),
        bedTemp: newMatBed.trim(),
        heatLimitC: Number(newMatHeat),
        useCases: newMatUseCases,
        summary: newMatSummary.trim(),
      })
      setNewMatName('')
      setNewMatSummary('')
    }, `Матеріал «${newMatName.trim()}» додано.`)
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--lc-accent)]">
          Admin Control Center
        </span>
        <h2 className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[var(--lc-text)]">
          Панель адміністратора
        </h2>
        <p className="mt-1 text-sm text-[var(--lc-text-muted)]">
          Керування замовленнями, вхідними помилками, матеріалами та ролями користувачів.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-500 animate-pop-in">
          <CheckCircle2 className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-500 animate-pop-in">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lc-card stagger-1 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--lc-text-muted)]">
            <span>Активні замовлення</span>
            <PackagePlus className="h-4 w-4 text-[var(--lc-accent)]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold font-mono text-[var(--lc-text)]">
            {openOrders}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--lc-text-subtle)]">
            Усього: {orders.length} ({totalRevenue} ₴)
          </p>
        </div>

        <div className="lc-card stagger-2 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--lc-text-muted)]">
            <span>Відкриті баги ПЗ</span>
            <Bug className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold font-mono text-[var(--lc-text)]">
            {openBugs}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--lc-text-subtle)]">
            Висока важливість: {highBugs}
          </p>
        </div>

        <div className="lc-card stagger-3 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--lc-text-muted)]">
            <span>Користувачі</span>
            <Users className="h-4 w-4 text-[var(--lc-text-muted)]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold font-mono text-[var(--lc-text)]">
            {users.length}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--lc-text-subtle)]">
            Адмінів: {users.filter((u) => u.role === 'admin').length}
          </p>
        </div>

        <div className="lc-card stagger-4 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[var(--lc-text-muted)]">
            <span>Матеріали</span>
            <Layers className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold font-mono text-[var(--lc-text)]">
            {materials.length}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--lc-text-subtle)]">У каталозі</p>
        </div>
      </section>

      {/* Visual Breakdown Charts */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="lc-card rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[var(--lc-text)] flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[var(--lc-accent)]" />
              Виручка за матеріалами
            </h3>
            <span className="font-mono text-[11px] text-[var(--lc-text-muted)]">
              {totalRevenue} ₴
            </span>
          </div>
          <div className="space-y-2.5">
            {materialBreakdown.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--lc-text)]">{item.name}</span>
                  <span className="font-mono text-[var(--lc-text-muted)]">
                    {item.count} зам. • {item.revenue} ₴
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lc-surface-2)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#ff7a4d] to-[#ff4f17] transition-all duration-500"
                    style={{ width: `${item.revenue > 0 ? Math.max(6, item.pct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lc-card rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[var(--lc-text)] flex items-center gap-2">
              <PackagePlus className="h-4 w-4 text-[var(--lc-accent)]" />
              Статуси замовлень
            </h3>
            <span className="font-mono text-[11px] text-[var(--lc-text-muted)]">
              {orders.length} шт
            </span>
          </div>
          <div className="space-y-3">
            {statusBreakdown.map((item) => (
              <div key={item.status} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--lc-text)]">{item.status}</span>
                  <span className="font-mono text-[var(--lc-text-muted)]">
                    {item.count} ({item.pct}%) • {item.revenue} ₴
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--lc-surface-2)]">
                  <div
                    className={`h-full rounded-full ${item.colorClass} transition-all duration-500`}
                    style={{ width: `${item.count > 0 ? Math.max(6, item.pct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-b border-[var(--lc-border)] pb-3">
        {(
          [
            { id: 'orders', label: `Замовлення (${orders.length})`, icon: PackagePlus },
            { id: 'bugs', label: `Помилки (${bugs.length})`, icon: Bug },
            { id: 'materials', label: `Матеріали (${materials.length})`, icon: Layers },
            { id: 'users', label: `Користувачі (${users.length})`, icon: Users },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon
          const active = section === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                active ? 'bg-[var(--lc-accent)] text-white' : 'lc-btn-ghost'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {section === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'Новий', 'В роботі', 'Готово'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                    orderFilter === st
                      ? 'bg-[var(--lc-accent)] text-white'
                      : 'lc-btn-ghost'
                  }`}
                >
                  {st === 'all' ? 'Усі' : st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--lc-text-subtle)]" />
                <input
                  type="text"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="Пошук по ID, клієнту, деталі..."
                  className="lc-input w-full rounded-xl py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={exportOrdersCsv}
                className="lc-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                Експорт CSV
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredOrders.length === 0 ? (
              <p className="lc-card rounded-2xl p-6 text-center text-xs text-[var(--lc-text-muted)]">
                Замовлень за цим фільтром немає.
              </p>
            ) : (
              filteredOrders.map((order) => {
                const mat = materials.find((m) => m.id === order.materialId)
                return (
                  <div
                    key={order.id}
                    className="lc-card rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--lc-text)]">
                          {order.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${ORDER_STATUS_STYLE[order.status]}`}
                        >
                          {order.status}
                        </span>
                        {order.discountPercent && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                            −{order.discountPercent}%
                          </span>
                        )}
                        <span className="text-[11px] text-[var(--lc-text-subtle)]">
                          {order.createdAt}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[var(--lc-text)]">{order.partName}</h4>
                      <p className="text-xs text-[var(--lc-text-muted)]">
                        {order.customerName} ({order.contact}) • {mat?.name ?? order.materialId}
                        {order.color ? ` (${order.color})` : ''}
                        {order.infillPercent ? ` • infill ${order.infillPercent}%` : ''} •{' '}
                        {order.estimatedGrams} г × {order.quantity} шт
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--lc-text-subtle)]">
                        <span className="font-mono">{order.fileName}</span>
                        {order.dimensionsMm && <span>• {order.dimensionsMm}</span>}
                        {order.storedFileName && (
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                () => api.downloadOrderFile(order.id, order.fileName),
                                `Файл ${order.fileName} завантажено.`,
                              )
                            }
                            className="lc-btn-ghost inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            Скачати файл
                          </button>
                        )}
                      </div>
                      {order.notes && (
                        <p className="rounded-lg bg-[var(--lc-surface-2)] border border-[var(--lc-border)] px-2.5 py-1 text-[11px] text-[var(--lc-text-muted)]">
                          Коментар: {order.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-bold text-[var(--lc-text)] mr-1">
                        {order.totalPriceUah} ₴
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          void runAction(
                            () => onChangeOrderStatus(order.id, e.target.value as OrderStatus),
                            `Статус замовлення ${order.id} оновлено.`,
                          )
                        }
                        className="lc-input rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="Новий">Новий</option>
                        <option value="В роботі">В роботі</option>
                        <option value="Готово">Готово</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            () => onDeleteOrder(order.id),
                            `Замовлення ${order.id} видалено.`,
                          )
                        }
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                        title="Видалити замовлення"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {section === 'bugs' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'Новий', 'В роботі', 'Вирішено'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBugFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                    bugFilter === st ? 'bg-[var(--lc-accent)] text-white' : 'lc-btn-ghost'
                  }`}
                >
                  {st === 'all' ? 'Усі' : st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--lc-text-subtle)]" />
                <input
                  type="text"
                  value={bugQuery}
                  onChange={(e) => setBugQuery(e.target.value)}
                  placeholder="Пошук по ID, модулю, опису..."
                  className="lc-input w-full rounded-xl py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={exportBugsCsv}
                className="lc-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                Експорт CSV
              </button>
            </div>
          </div>

          {filteredBugs.length === 0 ? (
            <p className="lc-card rounded-2xl p-6 text-center text-xs text-[var(--lc-text-muted)]">
              Помилок за цим фільтром немає.
            </p>
          ) : (
            filteredBugs.map((bug) => (
              <article key={bug.id} className="lc-card rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--lc-text)]">
                        {bug.id}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BUG_STATUS_STYLE[bug.status]}`}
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

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () => onClaimBug(bug.id),
                          `Помилку ${bug.id} взято в роботу.`,
                        )
                      }
                      className="lc-btn-ghost inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Взяти собі
                    </button>
                    <select
                      value={bug.status}
                      onChange={(e) =>
                        void runAction(
                          () => onChangeBugStatus(bug.id, e.target.value as BugStatus),
                          `Статус помилки ${bug.id} оновлено.`,
                        )
                      }
                      className="lc-input rounded-lg px-2 py-1.5 text-[11px]"
                    >
                      <option value="Новий">Новий</option>
                      <option value="В роботі">В роботі</option>
                      <option value="Вирішено">Вирішено</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () => onDeleteBug(bug.id),
                          `Помилку ${bug.id} прибрано.`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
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
            ))
          )}
        </div>
      )}

      {section === 'materials' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddMaterial}
            className="lc-card lg:col-span-5 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-[var(--lc-text)] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[var(--lc-accent)]" />
              Додати пластик
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  Назва *
                </label>
                <input
                  type="text"
                  required
                  value={newMatName}
                  onChange={(e) => setNewMatName(e.target.value)}
                  placeholder="PLA+ або PA12"
                  className="lc-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  Ціна (₴/г) *
                </label>
                <input
                  type="number"
                  required
                  step="0.1"
                  min="0.5"
                  value={newMatPrice}
                  onChange={(e) => setNewMatPrice(e.target.value)}
                  className="lc-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  Сопло
                </label>
                <input
                  type="text"
                  value={newMatNozzle}
                  onChange={(e) => setNewMatNozzle(e.target.value)}
                  className="lc-input w-full rounded-xl px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  Стіл
                </label>
                <input
                  type="text"
                  value={newMatBed}
                  onChange={(e) => setNewMatBed(e.target.value)}
                  className="lc-input w-full rounded-xl px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                  До °C
                </label>
                <input
                  type="number"
                  min="30"
                  max="250"
                  value={newMatHeat}
                  onChange={(e) => setNewMatHeat(e.target.value)}
                  className="lc-input w-full rounded-xl px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--lc-text)] mb-1.5">
                Призначення
              </span>
              <div className="flex flex-wrap gap-1.5">
                {USE_CASE_LABELS.map((uc) => {
                  const active = newMatUseCases.includes(uc.id)
                  return (
                    <button
                      key={uc.id}
                      type="button"
                      onClick={() => toggleNewUseCase(uc.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        active ? 'bg-[var(--lc-accent)] text-white' : 'lc-btn-ghost'
                      }`}
                    >
                      {uc.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Опис *
              </label>
              <textarea
                required
                rows={2}
                value={newMatSummary}
                onChange={(e) => setNewMatSummary(e.target.value)}
                placeholder="Властивості та сфера застосування..."
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="lc-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
            >
              Додати в каталог
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {materials.map((mat) => {
              const priceVal = priceDrafts[mat.id] ?? String(mat.pricePerGramUah)
              const nozzleVal = nozzleDrafts[mat.id] ?? mat.nozzleTemp
              const bedVal = bedDrafts[mat.id] ?? mat.bedTemp
              return (
                <div key={mat.id} className="lc-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-[var(--lc-text)]">{mat.name}</h4>
                      <p className="text-xs text-[var(--lc-text-muted)]">{mat.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () => onDeleteMaterial(mat.id),
                          `Матеріал ${mat.name} видалено.`,
                        )
                      }
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                      title="Видалити матеріал"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-4 items-end">
                    <div>
                      <label className="block text-[10px] text-[var(--lc-text-subtle)] mb-0.5">
                        Ціна (₴/г)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0.5"
                        value={priceVal}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({ ...prev, [mat.id]: e.target.value }))
                        }
                        className="lc-input w-full rounded-lg px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--lc-text-subtle)] mb-0.5">
                        Сопло
                      </label>
                      <input
                        type="text"
                        value={nozzleVal}
                        onChange={(e) =>
                          setNozzleDrafts((prev) => ({ ...prev, [mat.id]: e.target.value }))
                        }
                        className="lc-input w-full rounded-lg px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--lc-text-subtle)] mb-0.5">
                        Стіл
                      </label>
                      <input
                        type="text"
                        value={bedVal}
                        onChange={(e) =>
                          setBedDrafts((prev) => ({ ...prev, [mat.id]: e.target.value }))
                        }
                        className="lc-input w-full rounded-lg px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () =>
                            onUpdateMaterial(mat.id, {
                              pricePerGramUah: Number(priceVal),
                              nozzleTemp: nozzleVal,
                              bedTemp: bedVal,
                            }),
                          `Параметри ${mat.name} збережено.`,
                        )
                      }
                      className="lc-btn-contrast inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Зберегти
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {section === 'users' && (
        <div className="lc-card overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--lc-border)] bg-[var(--lc-surface-2)] text-[var(--lc-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Ім’я</th>
                <th className="px-4 py-3 font-semibold">Логін</th>
                <th className="px-4 py-3 font-semibold">Дата</th>
                <th className="px-4 py-3 font-semibold">Роль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--lc-border)]">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-mono text-[var(--lc-text-subtle)]">{u.id}</td>
                    <td className="px-4 py-3 font-semibold text-[var(--lc-text)]">
                      {u.name}{' '}
                      {isSelf && <span className="text-[11px] text-[var(--lc-accent)]">(Ви)</span>}
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--lc-text-muted)]">
                      @{u.username}
                    </td>
                    <td className="px-4 py-3 text-[var(--lc-text-subtle)]">{u.createdAt}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          void runAction(
                            () => onChangeUserRole(u.id, e.target.value as UserRole),
                            `Роль користувача ${u.name} змінено.`,
                          )
                        }
                        className="lc-input rounded-lg px-2.5 py-1 text-xs disabled:opacity-50"
                      >
                        <option value="user">Користувач</option>
                        <option value="admin">Адміністратор</option>
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
