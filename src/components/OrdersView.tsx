import { useMemo, useState } from 'react'
import { CheckCircle2, Download, PackagePlus, Trash2, Upload } from 'lucide-react'
import { api } from '../api/client'
import type { MaterialSpec, OrderStatus, PrintOrder } from '../types'
import { estimateFdmWeightGrams, parseStlBuffer, type StlAnalysis } from '../utils/stlParser'
import { StlPreview } from './StlPreview'

interface OrdersViewProps {
  isAdmin: boolean
  defaultCustomerName: string
  materials: MaterialSpec[]
  orders: PrintOrder[]
  initialMaterialId: string
  onCreateOrder: (payload: {
    customerName: string
    contact: string
    partName: string
    fileName?: string
    storedFileName?: string
    fileSizeBytes?: number
    dimensionsMm?: string
    materialId: string
    color?: string
    infillPercent?: number
    notes?: string
    estimatedGrams: number
    quantity: number
  }) => Promise<PrintOrder>
  onChangeStatus: (orderId: string, status: OrderStatus) => Promise<void>
  onDeleteOrder?: (orderId: string) => Promise<void>
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  Новий: 'bg-zinc-500/15 text-[var(--lc-text-muted)]',
  'В роботі': 'bg-orange-500/15 text-orange-400',
  Готово: 'bg-emerald-500/15 text-emerald-500',
}

const COLORS = ['Чорний', 'Білий', 'Сірий', 'Помаранчевий', 'Синій', 'Прозорий']
const INFILL_OPTIONS = [15, 20, 40, 60, 100]

function getDiscountPercent(quantity: number): number {
  if (quantity >= 51) return 20
  if (quantity >= 26) return 15
  if (quantity >= 10) return 10
  return 0
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`
}

export function OrdersView({
  isAdmin,
  defaultCustomerName,
  materials,
  orders,
  initialMaterialId,
  onCreateOrder,
  onChangeStatus,
  onDeleteOrder,
}: OrdersViewProps) {
  const [customerName, setCustomerName] = useState(defaultCustomerName)
  const [contact, setContact] = useState('')
  const [partName, setPartName] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState('')
  const [stlAnalysis, setStlAnalysis] = useState<StlAnalysis | null>(null)
  const [materialId, setMaterialId] = useState(initialMaterialId || materials[0]?.id || 'petg')
  const [color, setColor] = useState('Чорний')
  const [infillPercent, setInfillPercent] = useState(20)
  const [estimatedGrams, setEstimatedGrams] = useState(35)
  const [weightAutoCalculated, setWeightAutoCalculated] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === materialId) ?? materials[0],
    [materialId, materials],
  )

  const pricing = useMemo(() => {
    const setupFee = 50
    const rate = selectedMaterial?.pricePerGramUah ?? 3.8
    const discountPercent = getDiscountPercent(quantity)
    const rawMaterial = estimatedGrams * quantity * rate
    const withoutDiscount = Math.round(rawMaterial + setupFee)
    const totalPriceUah = Math.round(rawMaterial * (1 - discountPercent / 100) + setupFee)
    return { totalPriceUah, withoutDiscount, discountPercent }
  }, [estimatedGrams, quantity, selectedMaterial])

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return
    setSelectedFile(file)
    setFileName(file.name)
    if (!partName) {
      setPartName(file.name.replace(/\.[^/.]+$/, ''))
    }
    setError(null)

    if (file.name.toLowerCase().endsWith('.stl')) {
      const buffer = await file.arrayBuffer()
      const parsed = parseStlBuffer(buffer)
      setStlAnalysis(parsed)
      if (parsed) {
        const autoGrams = estimateFdmWeightGrams(
          parsed.volumeCm3,
          selectedMaterial?.id ?? materialId,
          infillPercent,
        )
        setEstimatedGrams(autoGrams)
        setWeightAutoCalculated(true)
      }
    } else {
      setStlAnalysis(null)
      setWeightAutoCalculated(false)
    }
  }

  const handleMaterialChange = (nextMatId: string) => {
    setMaterialId(nextMatId)
    if (stlAnalysis && weightAutoCalculated) {
      setEstimatedGrams(estimateFdmWeightGrams(stlAnalysis.volumeCm3, nextMatId, infillPercent))
    }
  }

  const handleInfillChange = (nextInfill: number) => {
    setInfillPercent(nextInfill)
    if (stlAnalysis && weightAutoCalculated) {
      setEstimatedGrams(
        estimateFdmWeightGrams(stlAnalysis.volumeCm3, selectedMaterial?.id ?? materialId, nextInfill),
      )
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      let storedFileName: string | undefined
      let fileSizeBytes: number | undefined
      let finalFileName = fileName || 'model.stl'

      if (selectedFile) {
        const uploaded = await api.uploadModelFile(selectedFile)
        storedFileName = uploaded.storedFileName
        fileSizeBytes = uploaded.sizeBytes
        finalFileName = uploaded.originalFileName
      }

      const dimensionsMm = stlAnalysis
        ? `${stlAnalysis.widthMm} × ${stlAnalysis.depthMm} × ${stlAnalysis.heightMm} мм`
        : undefined

      const created = await onCreateOrder({
        customerName: customerName.trim(),
        contact: contact.trim(),
        partName: partName.trim(),
        fileName: finalFileName,
        storedFileName,
        fileSizeBytes,
        dimensionsMm,
        materialId: selectedMaterial.id,
        color,
        infillPercent,
        notes: notes.trim() || undefined,
        estimatedGrams,
        quantity,
      })

      setNotice(`Замовлення ${created.id} успішно збережено!`)
      setCustomerName(defaultCustomerName)
      setContact('')
      setPartName('')
      setSelectedFile(null)
      setFileName('')
      setStlAnalysis(null)
      setWeightAutoCalculated(false)
      setNotes('')
      setQuantity(1)
      setTimeout(() => setNotice(null), 4000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося створити замовлення.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownload = async (order: PrintOrder) => {
    try {
      setError(null)
      await api.downloadOrderFile(order.id, order.fileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити 3D-файл.')
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--lc-accent)]">
          Виробничий калькулятор
        </span>
        <h2 className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[var(--lc-text)]">
          Замовлення на 3D-друк
        </h2>
        <p className="mt-1 text-sm text-[var(--lc-text-muted)]">
          Завантажте 3D-файл, оберіть пластик і параметри — вартість порахується автоматично.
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
            <PackagePlus className="h-4 w-4 text-[var(--lc-accent)]" />
            Нове замовлення
          </h3>

          <label className="group flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--lc-border)] bg-[var(--lc-surface-2)] p-4 text-center cursor-pointer transition hover:border-[var(--lc-accent)]">
            <Upload className="h-5 w-5 text-[var(--lc-text-subtle)] group-hover:text-[var(--lc-accent)] transition-colors mb-1" />
            <span className="text-xs font-semibold text-[var(--lc-text)] break-all">
              {fileName
                ? `${fileName} ${selectedFile ? `(${formatFileSize(selectedFile.size)})` : ''}`
                : 'Завантажити STL / STEP / OBJ / 3MF'}
            </span>
            <span className="text-[11px] text-[var(--lc-text-subtle)] mt-0.5">
              До 25 МБ • для STL є 3D-перегляд і автовага
            </span>
            <input
              type="file"
              accept=".stl,.step,.stp,.obj,.3mf"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0])
              }}
            />
          </label>

          {stlAnalysis && <StlPreview analysis={stlAnalysis} />}

          <div>
            <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
              Назва деталі *
            </label>
            <input
              type="text"
              required
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              placeholder="Кріплення корпусу"
              className="lc-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Ім’я / Компанія *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ваше ім’я"
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Контакт *
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="@telegram або email"
                className="lc-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Пластик
              </label>
              <select
                value={selectedMaterial?.id ?? materialId}
                onChange={(e) => handleMaterialChange(e.target.value)}
                className="lc-input w-full rounded-xl px-2.5 py-2 text-xs"
              >
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.pricePerGramUah} ₴/г)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Колір
              </label>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="lc-input w-full rounded-xl px-2.5 py-2 text-xs"
              >
                {COLORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Заповнення
              </label>
              <select
                value={infillPercent}
                onChange={(e) => handleInfillChange(Number(e.target.value))}
                className="lc-input w-full rounded-xl px-2.5 py-2 text-xs font-mono"
              >
                {INFILL_OPTIONS.map((pct) => (
                  <option key={pct} value={pct}>
                    {pct}%
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="flex items-center justify-between text-xs font-semibold text-[var(--lc-text)] mb-1">
                <span>Вага 1 шт (г)</span>
                {weightAutoCalculated && (
                  <span className="text-[10px] font-medium text-[var(--lc-accent)]">із STL</span>
                )}
              </label>
              <input
                type="number"
                min={5}
                max={2000}
                value={estimatedGrams}
                onChange={(e) => {
                  setEstimatedGrams(Math.max(5, Number(e.target.value)))
                  setWeightAutoCalculated(false)
                }}
                className="lc-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
                Кількість <span className="text-[10px] text-[var(--lc-text-subtle)]">(10+ знижка)</span>
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="lc-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--lc-text)] mb-1">
              Коментар (опціонально)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Посилені стінки, терміни, побажання..."
              className="lc-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[var(--lc-surface-2)] border border-[var(--lc-border)] px-4 py-3">
            <div>
              <span className="block text-xs text-[var(--lc-text-muted)]">Орієнтовна вартість</span>
              {pricing.discountPercent > 0 && (
                <span className="inline-block mt-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                  Знижка −{pricing.discountPercent}%
                </span>
              )}
            </div>
            <div className="text-right">
              {pricing.discountPercent > 0 && (
                <span className="block font-mono text-[11px] text-[var(--lc-text-subtle)] line-through">
                  {pricing.withoutDiscount} ₴
                </span>
              )}
              <span className="font-mono text-lg font-extrabold text-[var(--lc-accent)]">
                {pricing.totalPriceUah} ₴
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="lc-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Збереження...' : 'Відправити замовлення'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-[var(--lc-text)]">
            {isAdmin ? `Усі замовлення (${orders.length})` : `Мої замовлення (${orders.length})`}
          </h3>
          {orders.length === 0 && (
            <div className="lc-card rounded-2xl p-6 text-center text-xs text-[var(--lc-text-muted)]">
              {isAdmin
                ? 'Замовлень поки немає.'
                : 'У вас ще немає замовлень. Оформіть перше у формі зліва.'}
            </div>
          )}
          {orders.map((order) => {
            const mat = materials.find((m) => m.id === order.materialId)
            return (
              <div
                key={order.id}
                className="lc-card lc-card-interactive rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--lc-text)]">
                      {order.id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[order.status]}`}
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
                    {order.fileSizeBytes && <span>({formatFileSize(order.fileSizeBytes)})</span>}
                    {order.dimensionsMm && <span>• {order.dimensionsMm}</span>}
                    {order.storedFileName && (
                      <button
                        type="button"
                        onClick={() => void handleDownload(order)}
                        className="lc-btn-ghost inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        Скачати файл
                      </button>
                    )}
                  </div>
                  {order.notes && (
                    <p className="rounded-lg bg-[var(--lc-surface-2)] border border-[var(--lc-border)] px-2.5 py-1.5 text-[11px] text-[var(--lc-text-muted)]">
                      Коментар: {order.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 sm:flex-col sm:items-end shrink-0">
                  <span className="font-mono text-sm font-bold text-[var(--lc-text)]">
                    {order.totalPriceUah} ₴
                  </span>
                  {isAdmin ? (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={order.status}
                        onChange={(e) => void onChangeStatus(order.id, e.target.value as OrderStatus)}
                        className="lc-input rounded-lg px-2 py-1 text-[11px]"
                      >
                        <option value="Новий">Новий</option>
                        <option value="В роботі">В роботі</option>
                        <option value="Готово">Готово</option>
                      </select>
                      {onDeleteOrder && (
                        <button
                          type="button"
                          onClick={() => void onDeleteOrder(order.id)}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                          title="Видалити замовлення"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    order.status === 'Новий' &&
                    onDeleteOrder && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            setError(null)
                            await onDeleteOrder(order.id)
                            setNotice(`Замовлення ${order.id} скасовано.`)
                            setTimeout(() => setNotice(null), 3500)
                          } catch (err) {
                            setError(
                              err instanceof Error ? err.message : 'Не вдалося скасувати замовлення.',
                            )
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Скасувати
                      </button>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
